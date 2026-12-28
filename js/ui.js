// Rendering helpers: result card, badges, attributes, links, history.

import { getChain, buildMarketplaceLinks, buildSolanaLinks } from './chains.js';

export function esc(value) {
  return String(value ?? '')
    .replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;').replaceAll("'", '&#39;');
}

export function shortAddress(address) {
  if (!address) return '—';
  return address.length > 14 ? `${address.slice(0, 8)}…${address.slice(-6)}` : address;
}

function copyButton(value, label = 'Copy') {
  return `<button type="button" class="copy-btn" data-copy="${esc(value)}" aria-label="${label} ${esc(value)}">${label}</button>`;
}

function mediaHtml(meta) {
  // Some fully on-chain NFTs carry an interactive HTML page in animation_url.
  // That is not a video and cannot play in a <video> element, so prefer the
  // still image whenever the animation is not an actual video file.
  const animation = meta?.animationCandidates?.[0] || '';
  const animationIsVideo = /\.(mp4|webm|mov)(\?|$)/i.test(animation)
    || /^data:video\//i.test(animation);
  const candidates = animationIsVideo ? meta.animationCandidates : meta?.imageCandidates || [];
  if (!candidates.length) {
    return '<div class="media media-empty" role="img" aria-label="No image in metadata">No image in metadata</div>';
  }
  const isVideo = animationIsVideo;
  const fallback = candidates.slice(1).join('|');
  if (isVideo) {
    return `<video class="media" controls muted loop playsinline poster="${esc(meta.imageCandidates[0] || '')}"
      src="${esc(candidates[0])}" data-fallbacks="${esc(fallback)}"></video>`;
  }
  return `<img class="media" alt="${esc(meta.name || 'NFT image')}" src="${esc(candidates[0])}"
    data-fallbacks="${esc(fallback)}" loading="lazy">`;
}

/** Attach gateway fallback behaviour to rendered media. */
export function wireMediaFallbacks(root) {
  root.querySelectorAll('[data-fallbacks]').forEach((el) => {
    // Fully on-chain images arrive as huge data: URIs. Some browsers refuse
    // to render very large data: URIs in an <img> attribute, so convert them
    // to a Blob URL, which renders reliably at any size.
    const src = el.getAttribute('src') || '';
    if (src.startsWith('data:')) {
      try {
        const comma = src.indexOf(',');
        const mime = src.slice(5, comma).replace(/;base64$/, '') || 'application/octet-stream';
        const isBase64 = src.slice(5, comma).includes('base64');
        const payload = src.slice(comma + 1);
        let bytes;
        if (isBase64) {
          const binary = atob(payload);
          bytes = new Uint8Array(binary.length);
          for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
        } else {
          bytes = new TextEncoder().encode(decodeURIComponent(payload));
        }
        if (mime.includes('svg')) {
          // Inline the SVG directly: some on-chain SVGs have only a viewBox
          // and no intrinsic size, so browsers refuse them as <img> sources.
          const svgText = new TextDecoder().decode(bytes);
          const holder = document.createElement('div');
          holder.className = 'media media-svg';
          holder.setAttribute('role', 'img');
          holder.innerHTML = svgText;
          const svg = holder.querySelector('svg');
          if (svg) {
            svg.setAttribute('width', '100%');
            svg.setAttribute('height', '100%');
            svg.style.display = 'block';
          }
          el.replaceWith(holder);
          return;
        }
        el.src = URL.createObjectURL(new Blob([bytes], { type: mime }));
      } catch {
        // Keep the original data: URI if conversion fails.
      }
    }
    el.addEventListener('error', () => {
      const rest = (el.dataset.fallbacks || '').split('|').filter(Boolean);
      if (rest.length) {
        el.dataset.fallbacks = rest.slice(1).join('|');
        el.src = rest[0];
      } else {
        el.outerHTML = '<div class="media media-empty" role="img" aria-label="Image failed to load">Image failed to load from every gateway</div>';
      }
    }, { once: false });
  });
}

function linkButtons(links) {
  return links
    .map((l) => `<a class="link-btn" href="${esc(l.url)}" target="_blank" rel="noopener noreferrer">${esc(l.name)} ↗</a>`)
    .join('');
}

export function renderEvmResult({ parsed, onChain, meta, fetchedFrom }) {
  const chain = getChain(parsed.chain);
  const links = buildMarketplaceLinks(parsed.chain, parsed.contract, parsed.tokenId);
  const title = meta?.name || onChain.collectionName || `Token #${parsed.tokenId}`;
  const attrs = meta?.attributes?.length
    ? `<div class="attrs">${meta.attributes.map((a) => `
        <div class="attr"><span class="attr-trait">${esc(a.trait)}</span><span class="attr-value">${esc(a.value)}</span></div>`).join('')}
      </div>`
    : '<p class="muted">No attributes in metadata.</p>';
  const warnings = meta?.warnings?.length
    ? `<div class="warnings" role="note"><h3>⚠ Metadata warnings</h3><ul>${meta.warnings.map((w) => `<li>${esc(w)}</li>`).join('')}</ul></div>`
    : '';

  return `
  <article class="result-card">
    <div class="badges">
      <span class="badge badge-market">${esc(parsed.marketplace)}</span>
      <span class="badge">${esc(chain.name)}</span>
      <span class="badge">${esc(onChain.standard)}</span>
      ${meta ? `<span class="badge badge-score">Metadata ${meta.score}% complete</span>` : ''}
    </div>
    <div class="result-grid">
      <div>${mediaHtml(meta)}</div>
      <div class="result-body">
        <h2>${esc(title)}</h2>
        ${meta?.description ? `<p class="desc">${esc(meta.description)}</p>` : ''}
        <dl class="facts">
          <div><dt>Contract</dt><dd><code>${esc(shortAddress(parsed.contract))}</code> ${copyButton(parsed.contract)}</dd></div>
          <div><dt>Token ID</dt><dd><code>${esc(parsed.tokenId)}</code> ${copyButton(parsed.tokenId)}</dd></div>
          ${onChain.collectionName ? `<div><dt>Collection</dt><dd>${esc(onChain.collectionName)}${onChain.collectionSymbol ? ` (${esc(onChain.collectionSymbol)})` : ''}</dd></div>` : ''}
          ${onChain.owner ? `<div><dt>Owner</dt><dd><code>${esc(shortAddress(onChain.owner))}</code> ${copyButton(onChain.owner)}</dd></div>` : ''}
          <div><dt>Token URI</dt><dd class="uri"><code>${esc(onChain.tokenUri)}</code> ${copyButton(onChain.tokenUri)}</dd></div>
          ${fetchedFrom ? `<div><dt>Metadata source</dt><dd class="uri"><code>${esc(fetchedFrom)}</code></dd></div>` : ''}
        </dl>
        <h3>Attributes</h3>
        ${attrs}
        ${warnings}
        <h3>View this NFT on</h3>
        <div class="links">${linkButtons(links)}</div>
        ${meta ? `<details class="raw"><summary>Raw metadata JSON</summary><pre>${esc(JSON.stringify(meta.raw, null, 2))}</pre></details>` : ''}
      </div>
    </div>
  </article>`;
}

export function renderSolanaResult({ parsed, mintInfo, mintError }) {
  const links = buildSolanaLinks(parsed.mint);
  const facts = mintInfo
    ? `<dl class="facts">
        <div><dt>Mint</dt><dd><code>${esc(shortAddress(parsed.mint))}</code> ${copyButton(parsed.mint)}</dd></div>
        ${mintInfo.supply !== null ? `<div><dt>Supply</dt><dd>${esc(mintInfo.supply)}</dd></div>` : ''}
        ${mintInfo.decimals !== null ? `<div><dt>Decimals</dt><dd>${esc(mintInfo.decimals)}</dd></div>` : ''}
        <div><dt>Token program</dt><dd><code>${esc(shortAddress(mintInfo.ownerProgram))}</code></dd></div>
        <div><dt>Mint authority</dt><dd>${mintInfo.mintAuthority ? `<code>${esc(shortAddress(mintInfo.mintAuthority))}</code>` : 'None (fixed supply)'}</dd></div>
      </dl>`
    : `<p class="muted">Mint details could not be read from the public Solana RPC${mintError ? `: ${esc(mintError)}` : ''}.</p>`;

  return `
  <article class="result-card">
    <div class="badges">
      <span class="badge badge-market">${esc(parsed.marketplace)}</span>
      <span class="badge">Solana</span>
    </div>
    <div class="result-body">
      <h2>Solana NFT</h2>
      ${facts}
      <p class="muted">Full Metaplex metadata (name, image, attributes) needs an indexer or API key,
      which this free, key-less tool deliberately does not embed. Use the marketplace and explorer
      links below to view the artwork and traits.</p>
      <h3>View this NFT on</h3>
      <div class="links">${linkButtons(links)}</div>
    </div>
  </article>`;
}

// --- History (localStorage) ---
const HISTORY_KEY = 'nft-metadata-checker-history';
const HISTORY_MAX = 8;

export function loadHistory() {
  try {
    return JSON.parse(localStorage.getItem(HISTORY_KEY)) || [];
  } catch {
    return [];
  }
}

export function saveHistory(entry) {
  const items = [entry, ...loadHistory().filter((h) => h.input !== entry.input)].slice(0, HISTORY_MAX);
  try {
    localStorage.setItem(HISTORY_KEY, JSON.stringify(items));
  } catch { /* storage unavailable: history is optional */ }
  return items;
}

export function renderHistory(items) {
  if (!items.length) return '';
  return `<section class="history" aria-label="Recent checks"><h2>Recent checks</h2><ul>${
    items.map((h) => `<li><button type="button" class="history-item" data-history="${esc(h.input)}">
      <span class="badge">${esc(h.marketplace)}</span> ${esc(h.label)}</button></li>`).join('')
  }</ul></section>`;
}
