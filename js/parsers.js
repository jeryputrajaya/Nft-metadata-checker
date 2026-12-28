// Universal NFT link parser.
// Input: a marketplace URL, a manual "contract tokenId" pair, or a Solana mint.
// Output: { type, marketplace, chain, contract, tokenId, mint, sourceUrl }

import { normalizeChain } from './chains.js';

const EVM_ADDRESS = /0x[a-fA-F0-9]{40}/;
const SOLANA_MINT = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/;

function evm(marketplace, chain, contract, tokenId, sourceUrl) {
  return {
    type: 'evm',
    marketplace,
    chain: normalizeChain(chain),
    contract: contract.toLowerCase(),
    tokenId: String(tokenId),
    mint: null,
    sourceUrl,
  };
}

function solana(marketplace, mint, sourceUrl) {
  return {
    type: 'solana',
    marketplace,
    chain: 'solana',
    contract: null,
    tokenId: null,
    mint,
    sourceUrl,
  };
}

function segments(url) {
  return url.pathname.split('/').filter(Boolean).map(decodeURIComponent);
}

/** Find an EVM address segment and the numeric segment after it. */
function addressAndId(parts) {
  for (let i = 0; i < parts.length; i++) {
    const m = parts[i].match(EVM_ADDRESS);
    if (!m) continue;
    // Forms: 0xabc...:123 or 0xabc.../123
    const colon = parts[i].split(':');
    if (colon.length === 2 && /^\d+$/.test(colon[1])) return { contract: m[0], tokenId: colon[1], index: i };
    for (let j = i + 1; j < parts.length; j++) {
      if (/^\d+$/.test(parts[j])) return { contract: m[0], tokenId: parts[j], index: i };
    }
    return { contract: m[0], tokenId: null, index: i };
  }
  return null;
}

function findMint(parts) {
  return parts.find((p) => SOLANA_MINT.test(p) && !EVM_ADDRESS.test(p)) || null;
}

const HOST_PARSERS = [
  {
    hosts: ['opensea.io'],
    name: 'OpenSea',
    parse(url, parts) {
      // /assets/{chain}/{contract}/{id} or /item/{chain}/{contract}/{id}
      const found = addressAndId(parts);
      if (!found?.tokenId) return null;
      const chainPart = parts[found.index - 1];
      return evm(this.name, chainPart, found.contract, found.tokenId, url.href);
    },
  },
  {
    hosts: ['blur.io'],
    name: 'Blur',
    parse(url, parts) {
      const found = addressAndId(parts);
      return found?.tokenId ? evm(this.name, 'ethereum', found.contract, found.tokenId, url.href) : null;
    },
  },
  {
    hosts: ['looksrare.org'],
    name: 'LooksRare',
    parse(url, parts) {
      const found = addressAndId(parts);
      return found?.tokenId ? evm(this.name, 'ethereum', found.contract, found.tokenId, url.href) : null;
    },
  },
  {
    hosts: ['rarible.com'],
    name: 'Rarible',
    parse(url, parts) {
      // /token/{contract}:{id} or /token/{chain}/{contract}:{id}
      const found = addressAndId(parts);
      if (!found?.tokenId) return null;
      const chainPart = parts[found.index - 1];
      return evm(this.name, chainPart === 'token' ? 'ethereum' : chainPart, found.contract, found.tokenId, url.href);
    },
  },
  {
    hosts: ['magiceden.io', 'magiceden.us'],
    name: 'Magic Eden',
    parse(url, parts) {
      // EVM: /item-details/{chain}/{contract}/{id}; Solana: /item-details/{mint}
      const found = addressAndId(parts);
      if (found?.tokenId) return evm(this.name, parts[found.index - 1], found.contract, found.tokenId, url.href);
      const mint = findMint(parts);
      return mint ? solana(this.name, mint, url.href) : null;
    },
  },
  {
    hosts: ['tensor.trade'],
    name: 'Tensor',
    parse(url, parts) {
      const mint = findMint(parts);
      return mint ? solana(this.name, mint, url.href) : null;
    },
  },
  {
    hosts: ['element.market'],
    name: 'Element',
    parse(url, parts) {
      const found = addressAndId(parts);
      return found?.tokenId
        ? evm(this.name, parts[found.index - 1], found.contract, found.tokenId, url.href)
        : null;
    },
  },
  {
    hosts: ['x2y2.io'],
    name: 'X2Y2',
    parse(url, parts) {
      const found = addressAndId(parts);
      if (!found?.tokenId) return null;
      const chainPart = parts[found.index - 1];
      return evm(this.name, chainPart, found.contract, found.tokenId, url.href);
    },
  },
  {
    hosts: ['zora.co'],
    name: 'Zora',
    parse(url, parts) {
      // /collect/{chain}:{contract}/{id}
      const found = addressAndId(parts);
      if (!found?.tokenId) return null;
      const prefix = parts[found.index].split(':')[0];
      return evm(this.name, prefix || 'zora', found.contract, found.tokenId, url.href);
    },
  },
  {
    hosts: ['foundation.app'],
    name: 'Foundation',
    parse(url, parts) {
      const found = addressAndId(parts);
      return found?.tokenId ? evm(this.name, 'ethereum', found.contract, found.tokenId, url.href) : null;
    },
  },
  {
    hosts: ['tofunft.com'],
    name: 'TofuNFT',
    parse(url, parts) {
      const found = addressAndId(parts);
      return found?.tokenId
        ? evm(this.name, parts[found.index - 1], found.contract, found.tokenId, url.href)
        : null;
    },
  },
  {
    hosts: ['joepegs.com'],
    name: 'Joepegs',
    parse(url, parts) {
      const found = addressAndId(parts);
      return found?.tokenId
        ? evm(this.name, parts[found.index - 1] || 'avalanche', found.contract, found.tokenId, url.href)
        : null;
    },
  },
  {
    hosts: ['paintswap.finance', 'paintswap.io'],
    name: 'Paintswap',
    parse(url, parts) {
      const found = addressAndId(parts);
      return found?.tokenId ? evm(this.name, 'sonic', found.contract, found.tokenId, url.href) : null;
    },
  },
  {
    hosts: ['ebisusbay.com'],
    name: "Ebisu's Bay",
    parse(url, parts) {
      const found = addressAndId(parts);
      return found?.tokenId ? evm(this.name, 'cronos', found.contract, found.tokenId, url.href) : null;
    },
  },
  {
    hosts: ['marketplace.skymavis.com', 'skymavis.com'],
    name: 'Mavis Market',
    parse(url, parts) {
      const found = addressAndId(parts);
      return found?.tokenId ? evm(this.name, 'ronin', found.contract, found.tokenId, url.href) : null;
    },
  },
  {
    hosts: ['exchange.art'],
    name: 'Exchange.art',
    parse(url, parts) {
      const mint = findMint(parts);
      return mint ? solana(this.name, mint, url.href) : null;
    },
  },
  {
    hosts: ['hyperspace.xyz'],
    name: 'Hyperspace',
    parse(url, parts) {
      const mint = findMint(parts);
      return mint ? solana(this.name, mint, url.href) : null;
    },
  },
  {
    hosts: ['solanart.io'],
    name: 'Solanart',
    parse(url, parts) {
      const mint = findMint(parts);
      return mint ? solana(this.name, mint, url.href) : null;
    },
  },
];

export const SUPPORTED_MARKETPLACES = HOST_PARSERS.map((p) => p.name);

/**
 * Parse any supported input.
 * @param {string} input URL, "contract tokenId", "contract:tokenId", or Solana mint
 * @param {string} [manualChain] chain to assume for manual contract input
 */
export function parseInput(input, manualChain = 'ethereum') {
  const text = String(input || '').trim();
  if (!text) throw new Error('Paste an NFT link, a contract + token ID, or a Solana mint address first.');

  // Manual EVM: 0x... 123 | 0x...:123 | 0x...,123
  const manual = text.match(/^(0x[a-fA-F0-9]{40})[\s:,#]+(\d+)$/);
  if (manual) return evm('Manual input', manualChain, manual[1], manual[2], null);

  // Bare Solana mint
  if (SOLANA_MINT.test(text) && !text.startsWith('0x')) return solana('Manual input', text, null);

  let url;
  try {
    url = new URL(text.startsWith('http') ? text : `https://${text}`);
  } catch {
    throw new Error('That does not look like a valid link. Paste a full marketplace URL, or a contract address with a token ID.');
  }

  const host = url.hostname.replace(/^www\./, '').toLowerCase();
  const parts = segments(url);

  for (const parser of HOST_PARSERS) {
    if (parser.hosts.some((h) => host === h || host.endsWith(`.${h}`))) {
      const result = parser.parse(url, parts);
      if (result) return result;
      throw new Error(
        `This ${parser.name} link does not contain a specific token. Open the individual NFT page on ${parser.name}, copy its link, and try again.`,
      );
    }
  }

  // Generic fallback: any URL containing a contract address and a token id.
  const found = addressAndId(parts);
  if (found?.tokenId) {
    const chainHint = parts.find((p) => normalizeChain(p, null) && p.length > 2);
    return evm(host, chainHint || manualChain, found.contract, found.tokenId, url.href);
  }
  const mint = findMint(parts);
  if (mint) return solana(host, mint, url.href);

  throw new Error(
    'Could not find a contract address and token ID in that link. Supported marketplaces include OpenSea, Blur, Magic Eden, Tensor, Rarible and more — or enter a contract address with a token ID manually.',
  );
}
