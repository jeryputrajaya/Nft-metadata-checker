import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseInput } from '../js/parsers.js';

const CONTRACT = '0xbc4ca0eda7647a8ab7c2061c2e118a18a936f13d';
const MINT = '7xKXtg2CW87d97TXJSDpbD5jBkheTqA83TZRuJosgAsU';

const evmCases = [
  ['OpenSea', `https://opensea.io/assets/ethereum/${CONTRACT}/1234`, 'ethereum'],
  ['OpenSea', `https://opensea.io/item/matic/${CONTRACT}/7`, 'polygon'],
  ['Blur', `https://blur.io/eth/asset/${CONTRACT}/1234`, 'ethereum'],
  ['LooksRare', `https://looksrare.org/collections/${CONTRACT}/1234`, 'ethereum'],
  ['Rarible', `https://rarible.com/token/${CONTRACT}:1234`, 'ethereum'],
  ['Rarible', `https://rarible.com/token/polygon/${CONTRACT}:7`, 'polygon'],
  ['Magic Eden', `https://magiceden.io/item-details/bsc/${CONTRACT}/9`, 'bsc'],
  ['Element', `https://element.market/assets/base/${CONTRACT}/3`, 'base'],
  ['X2Y2', `https://x2y2.io/eth/${CONTRACT}/1234`, 'ethereum'],
  ['Zora', `https://zora.co/collect/zora:${CONTRACT}/5`, 'zora'],
  ['Foundation', `https://foundation.app/mint/eth/${CONTRACT}/2`, 'ethereum'],
  ['TofuNFT', `https://tofunft.com/nft/bsc/${CONTRACT}/9`, 'bsc'],
  ['Joepegs', `https://joepegs.com/item/avalanche/${CONTRACT}/4`, 'avalanche'],
  ['Paintswap', `https://paintswap.finance/marketplace/assets/${CONTRACT}/6`, 'sonic'],
  ["Ebisu's Bay", `https://app.ebisusbay.com/collection/${CONTRACT}/nft/8`, 'cronos'],
  ['Mavis Market', `https://marketplace.skymavis.com/collections/${CONTRACT}/11`, 'ronin'],
];

for (const [marketplace, url, chain] of evmCases) {
  test(`parses ${marketplace} link (${url})`, () => {
    const result = parseInput(url);
    assert.equal(result.type, 'evm');
    assert.equal(result.marketplace, marketplace);
    assert.equal(result.chain, chain);
    assert.equal(result.contract, CONTRACT);
    assert.match(result.tokenId, /^\d+$/);
  });
}

const solanaCases = [
  ['Magic Eden', `https://magiceden.io/item-details/${MINT}`],
  ['Tensor', `https://www.tensor.trade/item/${MINT}`],
  ['Exchange.art', `https://exchange.art/single/${MINT}`],
  ['Hyperspace', `https://hyperspace.xyz/token/${MINT}`],
  ['Solanart', `https://solanart.io/nft/${MINT}`],
];

for (const [marketplace, url] of solanaCases) {
  test(`parses ${marketplace} Solana link`, () => {
    const result = parseInput(url);
    assert.equal(result.type, 'solana');
    assert.equal(result.marketplace, marketplace);
    assert.equal(result.mint, MINT);
  });
}

test('parses manual contract + token id with chosen chain', () => {
  const result = parseInput(`${CONTRACT} 42`, 'polygon');
  assert.equal(result.marketplace, 'Manual input');
  assert.equal(result.chain, 'polygon');
  assert.equal(result.tokenId, '42');
});

test('parses manual contract:tokenId', () => {
  const result = parseInput(`${CONTRACT}:42`);
  assert.equal(result.tokenId, '42');
  assert.equal(result.chain, 'ethereum');
});

test('parses bare Solana mint', () => {
  const result = parseInput(MINT);
  assert.equal(result.type, 'solana');
  assert.equal(result.mint, MINT);
});

test('generic fallback finds contract and id in unknown marketplace URL', () => {
  const result = parseInput(`https://example-market.xyz/nft/base/${CONTRACT}/77`);
  assert.equal(result.type, 'evm');
  assert.equal(result.chain, 'base');
  assert.equal(result.tokenId, '77');
});

test('rejects empty and nonsense input with a clear error', () => {
  assert.throws(() => parseInput(''), /Paste an NFT link/);
  assert.throws(() => parseInput('https://opensea.io/collection/boredapeyachtclub'), /does not contain a specific token/);
});
