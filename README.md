# NFT Metadata Checker

[![Tests](https://github.com/jeryputrajaya/Nft-metadata-checker/actions/workflows/test.yml/badge.svg)](https://github.com/jeryputrajaya/Nft-metadata-checker/actions/workflows/test.yml)

**Live demo:** https://jeryputrajaya.github.io/Nft-metadata-checker/

A universal NFT link resolver. Paste an NFT link from almost any marketplace and
instantly see **which marketplace it came from, which network it lives on, the
contract address and token ID** — then read the real on-chain data and full
metadata: image/video, description, attributes, owner, and a metadata
completeness score with safety warnings.

Free to use, no wallet connection, and **no API keys anywhere in the code** —
all reads go through public RPC endpoints and public IPFS gateways.

## Features

- **Universal link parsing** — recognises the marketplace, chain, contract and
  token ID from a pasted URL, with a generic fallback for unknown marketplaces.
- **On-chain reads** — detects ERC721 vs ERC1155 via `supportsInterface`, reads
  `tokenURI` / `uri` (with ERC1155 `{id}` substitution), owner, and collection
  name/symbol through public JSON-RPC endpoints with automatic fallback.
- **Metadata loading** — resolves `ipfs://`, `ar://`, `data:` and `https://`
  token URIs, trying several public IPFS gateways; media also falls back
  gateway-to-gateway if an image fails to load.
- **Metadata quality report** — completeness score plus warnings for missing
  fields, insecure `http://` media, and suspicious file types.
- **Cross-marketplace links** — jump from one NFT to OpenSea, Blur, Magic Eden,
  Rarible, Element and the chain explorer.
- **Solana support** — mint parsing plus mint account facts from the public
  Solana RPC and links to Magic Eden, Tensor, Exchange.art and Solscan.
- **Manual input** — `contract tokenId`, `contract:tokenId`, or a bare Solana mint.
- **Recent checks** history, copy buttons, raw metadata JSON viewer,
  responsive dark UI.

## Supported marketplaces

OpenSea · Blur · LooksRare · Rarible · Magic Eden (EVM + Solana) · Tensor ·
Element · X2Y2 · Zora · Foundation · TofuNFT · Joepegs · Paintswap ·
Ebisu's Bay · Mavis Market · Exchange.art · Hyperspace · Solanart

Supported EVM networks: Ethereum, Polygon, BNB Smart Chain, Arbitrum,
Optimism, Base, Avalanche, Zora, Monad, ApeChain, Ronin, Cronos and Sonic —
plus Solana.

## How to use

1. Open the site (GitHub Pages) or run it locally (below).
2. Paste an NFT link from any supported marketplace — or enter a contract
   address with a token ID and pick the network.
3. Press **Check NFT**. The tool recognises the link, reads the contract
   on-chain, loads the metadata, and renders the result.

## Architecture

Plain HTML/CSS/JavaScript ES modules — no build step, deployable as-is on
GitHub Pages.

```
index.html          semantic page shell
css/styles.css      dark, responsive design system
js/main.js          app orchestration (input → parse → chain → metadata → render)
js/parsers.js       marketplace URL parsers + manual input parsing
js/chains.js        chain config, public RPCs, marketplace/explorer link builders
js/rpc.js           JSON-RPC eth_call client (tokenURI, uri, ownerOf, …)
js/metadata.js      metadata fetch/normalise, IPFS gateway fallback, warnings
js/ui.js            result rendering, badges, attributes, history
tests/              parser tests (node:test)
```

## Security notes

- **No API keys** are embedded or required. A previous version of this tool
  shipped a third-party API key in public code; this rewrite removes that
  pattern entirely and reads only public endpoints.
- No wallet connection and no transactions — the tool is read-only.
- Pasted links are parsed locally; nothing is uploaded to a server.
- Metadata is untrusted input: it is rendered with HTML escaping, and
  suspicious media/external links are flagged instead of followed silently.

## Known limitations

- Some metadata hosts block browser requests (CORS) or go offline; the tool
  reports this honestly and still shows the authoritative on-chain token URI.
- Full Solana Metaplex metadata (name/image/attributes) normally needs an
  indexer or API key, so for Solana the tool shows mint facts and marketplace
  links rather than embedding a key.
- Public RPC endpoints can rate-limit; multiple endpoints per chain are tried
  automatically.

## Local development

```bash
# any static server works, for example:
npx serve .
# or
python3 -m http.server 8000
```

Run the parser tests:

```bash
node --test tests/parsers.test.mjs
```

## Author

**Jery Putra Jaya** — Informatics Engineering student, Universitas Bengkulu.
Interested in blockchain and cybersecurity.

## License

MIT
