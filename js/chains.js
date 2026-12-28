// Chain configuration: public RPC endpoints only. No API keys anywhere.

export const CHAINS = {
  ethereum: {
    id: 'ethereum', name: 'Ethereum', chainId: 1, symbol: 'ETH',
    rpcs: ['https://ethereum-rpc.publicnode.com', 'https://eth.drpc.org', 'https://cloudflare-eth.com', 'https://rpc.mevblocker.io', 'https://1rpc.io/eth', 'https://eth.llamarpc.com'],
    explorer: 'https://etherscan.io', explorerName: 'Etherscan', openseaSlug: 'ethereum',
  },
  polygon: {
    id: 'polygon', name: 'Polygon', chainId: 137, symbol: 'POL',
    rpcs: ['https://polygon-bor-rpc.publicnode.com', 'https://polygon-rpc.com', 'https://rpc.ankr.com/polygon'],
    explorer: 'https://polygonscan.com', explorerName: 'PolygonScan', openseaSlug: 'matic',
  },
  bsc: {
    id: 'bsc', name: 'BNB Smart Chain', chainId: 56, symbol: 'BNB',
    rpcs: ['https://bsc-rpc.publicnode.com', 'https://bsc-dataseed.binance.org', 'https://rpc.ankr.com/bsc'],
    explorer: 'https://bscscan.com', explorerName: 'BscScan', openseaSlug: 'bsc',
  },
  arbitrum: {
    id: 'arbitrum', name: 'Arbitrum One', chainId: 42161, symbol: 'ETH',
    rpcs: ['https://arb1.arbitrum.io/rpc', 'https://arbitrum-one-rpc.publicnode.com'],
    explorer: 'https://arbiscan.io', explorerName: 'Arbiscan', openseaSlug: 'arbitrum',
  },
  optimism: {
    id: 'optimism', name: 'Optimism', chainId: 10, symbol: 'ETH',
    rpcs: ['https://mainnet.optimism.io', 'https://optimism-rpc.publicnode.com'],
    explorer: 'https://optimistic.etherscan.io', explorerName: 'Optimistic Etherscan', openseaSlug: 'optimism',
  },
  base: {
    id: 'base', name: 'Base', chainId: 8453, symbol: 'ETH',
    rpcs: ['https://mainnet.base.org', 'https://base-rpc.publicnode.com'],
    explorer: 'https://basescan.org', explorerName: 'BaseScan', openseaSlug: 'base',
  },
  avalanche: {
    id: 'avalanche', name: 'Avalanche C-Chain', chainId: 43114, symbol: 'AVAX',
    rpcs: ['https://api.avax.network/ext/bc/C/rpc', 'https://avalanche-c-chain-rpc.publicnode.com'],
    explorer: 'https://snowtrace.io', explorerName: 'Snowtrace', openseaSlug: 'avalanche',
  },
  zora: {
    id: 'zora', name: 'Zora Network', chainId: 7777777, symbol: 'ETH',
    rpcs: ['https://rpc.zora.energy'],
    explorer: 'https://explorer.zora.energy', explorerName: 'Zora Explorer', openseaSlug: 'zora',
  },
  monad: {
    id: 'monad', name: 'Monad', chainId: 143, symbol: 'MON',
    rpcs: ['https://rpc.monad.xyz'],
    explorer: 'https://monadexplorer.com', explorerName: 'Monad Explorer', openseaSlug: 'monad',
  },
  apechain: {
    id: 'apechain', name: 'ApeChain', chainId: 33139, symbol: 'APE',
    rpcs: ['https://rpc.apechain.com'],
    explorer: 'https://apescan.io', explorerName: 'ApeScan', openseaSlug: 'ape_chain',
  },
  ronin: {
    id: 'ronin', name: 'Ronin', chainId: 2020, symbol: 'RON',
    rpcs: ['https://api.roninchain.com/rpc'],
    explorer: 'https://app.roninchain.com', explorerName: 'Ronin Explorer', openseaSlug: 'ronin',
  },
  cronos: {
    id: 'cronos', name: 'Cronos', chainId: 25, symbol: 'CRO',
    rpcs: ['https://evm.cronos.org'],
    explorer: 'https://cronoscan.com', explorerName: 'Cronoscan', openseaSlug: 'cronos',
  },
  sonic: {
    id: 'sonic', name: 'Sonic', chainId: 146, symbol: 'S',
    rpcs: ['https://rpc.soniclabs.com'],
    explorer: 'https://sonicscan.org', explorerName: 'SonicScan', openseaSlug: 'sonic',
  },
};

export const CHAIN_ALIASES = {
  eth: 'ethereum', ethereum: 'ethereum', mainnet: 'ethereum',
  matic: 'polygon', polygon: 'polygon', pol: 'polygon',
  bsc: 'bsc', bnb: 'bsc', 'bnb-chain': 'bsc', binance: 'bsc',
  arbitrum: 'arbitrum', arb: 'arbitrum', 'arbitrum-one': 'arbitrum', 'arbitrum-nova': 'arbitrum',
  optimism: 'optimism', op: 'optimism',
  base: 'base',
  avalanche: 'avalanche', avax: 'avalanche',
  zora: 'zora',
  monad: 'monad',
  apechain: 'apechain', ape_chain: 'apechain', ape: 'apechain',
  ronin: 'ronin',
  cronos: 'cronos', cro: 'cronos',
  sonic: 'sonic', fantom: 'sonic', ftm: 'sonic',
};

export function normalizeChain(value, fallback = 'ethereum') {
  if (!value) return fallback;
  const key = String(value).toLowerCase().trim();
  return CHAIN_ALIASES[key] || (CHAINS[key] ? key : fallback);
}

export function getChain(id) {
  return CHAINS[normalizeChain(id)] || CHAINS.ethereum;
}

/** Cross-marketplace + explorer links for an EVM NFT. */
export function buildMarketplaceLinks(chainId, contract, tokenId) {
  const chain = getChain(chainId);
  const links = [
    { name: 'OpenSea', url: `https://opensea.io/assets/${chain.openseaSlug}/${contract}/${tokenId}` },
    { name: 'Magic Eden', url: `https://magiceden.io/item-details/${chain.id}/${contract}/${tokenId}` },
    { name: 'Rarible', url: `https://rarible.com/token/${contract}:${tokenId}` },
    { name: 'Element', url: `https://element.market/assets/${chain.id}/${contract}/${tokenId}` },
    { name: chain.explorerName, url: `${chain.explorer}/token/${contract}?a=${tokenId}` },
  ];
  if (chain.id === 'ethereum') {
    links.splice(1, 0,
      { name: 'Blur', url: `https://blur.io/eth/asset/${contract}/${tokenId}` },
      { name: 'LooksRare', url: `https://looksrare.org/collections/${contract}/${tokenId}` },
      { name: 'X2Y2', url: `https://x2y2.io/eth/${contract}/${tokenId}` });
  }
  if (chain.id === 'bsc') {
    links.push({ name: 'TofuNFT', url: `https://tofunft.com/nft/bsc/${contract}/${tokenId}` });
  }
  if (chain.id === 'avalanche') {
    links.push({ name: 'Joepegs', url: `https://joepegs.com/item/avalanche/${contract}/${tokenId}` });
  }
  if (chain.id === 'ronin') {
    links.push({ name: 'Mavis Market', url: `https://marketplace.skymavis.com/collections/${contract}/${tokenId}` });
  }
  return links;
}

export function buildSolanaLinks(mint) {
  return [
    { name: 'Magic Eden', url: `https://magiceden.io/item-details/${mint}` },
    { name: 'Tensor', url: `https://www.tensor.trade/item/${mint}` },
    { name: 'Exchange.art', url: `https://exchange.art/single/${mint}` },
    { name: 'Solscan', url: `https://solscan.io/token/${mint}` },
    { name: 'Solana Explorer', url: `https://explorer.solana.com/address/${mint}` },
  ];
}
