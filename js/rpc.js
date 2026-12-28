// Minimal JSON-RPC eth_call client with public-endpoint fallback. No API keys.

import { getChain } from './chains.js';

const SELECTORS = {
  tokenURI: '0xc87b56dd', // tokenURI(uint256) ERC721
  uri: '0x0e89341c', // uri(uint256) ERC1155
  ownerOf: '0x6352211e', // ownerOf(uint256)
  supportsInterface: '0x01ffc9a7', // supportsInterface(bytes4)
  name: '0x06fdde03', // name()
  symbol: '0x95d89b41', // symbol()
};

const INTERFACE_IDS = {
  erc721: '80ac58cd',
  erc1155: 'd9b67a26',
};

function encodeUint256(value) {
  return BigInt(value).toString(16).padStart(64, '0');
}

function encodeBytes4(hex) {
  return hex.padEnd(64, '0');
}

export function decodeAbiString(hex) {
  if (!hex || hex === '0x') return null;
  const data = hex.slice(2);
  if (data.length < 128) return null;
  const length = Number(BigInt(`0x${data.slice(64, 128)}`));
  const bytesHex = data.slice(128, 128 + length * 2);
  const bytes = new Uint8Array(length);
  for (let i = 0; i < length; i++) bytes[i] = parseInt(bytesHex.slice(i * 2, i * 2 + 2), 16);
  return new TextDecoder().decode(bytes);
}

export function decodeAbiAddress(hex) {
  if (!hex || hex.length < 42) return null;
  return `0x${hex.slice(-40)}`.toLowerCase();
}

async function fetchWithTimeout(url, options, timeoutMs = 30000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...options, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

/**
 * eth_call raced across all public RPCs in parallel: the first endpoint to
 * answer wins. Sequential fallback made slow networks wait through every
 * timeout in turn, which users experienced as a total failure.
 */
export async function ethCall(chainId, to, data) {
  const chain = getChain(chainId);
  const attempts = chain.rpcs.map(async (rpc) => {
    try {
      const res = await fetchWithTimeout(rpc, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          jsonrpc: '2.0', id: 1, method: 'eth_call',
          params: [{ to, data }, 'latest'],
        }),
      }, 20000);
      if (!res.ok) throw new Error(`RPC HTTP ${res.status}`);
      const json = await res.json();
      if (json.error) throw new Error(json.error.message || 'RPC error');
      if (typeof json.result === 'string') return json.result;
      throw new Error('Empty RPC result');
    } catch (err) {
      throw new Error(`${new URL(rpc).hostname}: ${err?.name || 'Error'} ${err?.message || ''}`.trim());
    }
  });
  try {
    return await Promise.any(attempts);
  } catch (err) {
    const failures = (err?.errors || []).map((e) => e.message);
    throw new Error(
      `All public ${chain.name} RPC endpoints failed. Details: ${failures.join(' | ')}`,
    );
  }
}

async function tryCall(chainId, to, data) {
  try {
    return await ethCall(chainId, to, data);
  } catch {
    return null;
  }
}

async function tryCallDetailed(chainId, to, data) {
  try {
    return { value: await ethCall(chainId, to, data), error: null };
  } catch (err) {
    return { value: null, error: err };
  }
}

/**
 * Read on-chain facts for an EVM NFT: standard, token URI, owner, collection name.
 * Individual reads may fail (e.g. ERC1155 has no ownerOf); failures are reported
 * as null instead of aborting the whole check.
 */
export async function fetchOnChain(chainId, contract, tokenId) {
  const idArg = encodeUint256(tokenId);

  // Try tokenURI first: some public RPCs rate-limit parallel calls, and
  // fully on-chain NFTs return very large data URIs that need a clean run.
  let standard = 'Unknown';
  const tokenUriCall = await tryCallDetailed(chainId, contract, SELECTORS.tokenURI + idArg);
  let tokenUri = decodeAbiString(tokenUriCall.value);
  if (tokenUri) standard = 'ERC721';
  if (!tokenUri) {
    const uri1155 = decodeAbiString(await tryCall(chainId, contract, SELECTORS.uri + idArg));
    if (uri1155) {
      standard = 'ERC1155';
      // ERC1155 {id} substitution: 64-char lowercase hex, no 0x prefix.
      tokenUri = uri1155.replace('{id}', encodeUint256(tokenId));
    }
  }
  if (!tokenUri) {
    const is721 = await tryCall(chainId, contract, SELECTORS.supportsInterface + encodeBytes4(INTERFACE_IDS.erc721));
    if (is721 && BigInt(is721) === 1n) standard = 'ERC721';
  }
  if (!tokenUri) {
    if (tokenUriCall.error) throw tokenUriCall.error;
    throw new Error(
      'This contract did not return a token URI. The token may not exist, the contract may not be an NFT contract, or it may be on a different network than the one detected.',
    );
  }

  const [ownerHex, nameHex, symbolHex] = await Promise.all([
    standard === 'ERC1155' ? Promise.resolve(null) : tryCall(chainId, contract, SELECTORS.ownerOf + idArg),
    tryCall(chainId, contract, SELECTORS.name),
    tryCall(chainId, contract, SELECTORS.symbol),
  ]);

  return {
    standard,
    tokenUri,
    owner: decodeAbiAddress(ownerHex),
    collectionName: decodeAbiString(nameHex),
    collectionSymbol: decodeAbiString(symbolHex),
  };
}

/** Solana mint facts from the public mainnet RPC (no API key). */
export async function fetchSolanaMint(mint) {
  const res = await fetchWithTimeout('https://api.mainnet-beta.solana.com', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      jsonrpc: '2.0', id: 1, method: 'getAccountInfo',
      params: [mint, { encoding: 'jsonParsed' }],
    }),
  });
  if (!res.ok) throw new Error(`Solana RPC HTTP ${res.status}`);
  const json = await res.json();
  const value = json?.result?.value;
  if (!value) throw new Error('This mint address was not found on Solana mainnet.');
  const info = value.data?.parsed?.info || {};
  return {
    ownerProgram: value.owner,
    supply: info.supply ?? null,
    decimals: info.decimals ?? null,
    mintAuthority: info.mintAuthority ?? null,
    freezeAuthority: info.freezeAuthority ?? null,
  };
}
