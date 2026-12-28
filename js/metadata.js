// Metadata fetching and normalisation: ipfs://, ar://, data:, https.
// IPFS reads try several public gateways. No API keys.

const IPFS_GATEWAYS = [
  'https://ipfs.io/ipfs/',
  'https://dweb.link/ipfs/',
  'https://cloudflare-ipfs.com/ipfs/',
  'https://gateway.pinata.cloud/ipfs/',
];

export function ipfsCandidates(uri) {
  const path = uri.replace(/^ipfs:\/\//, '').replace(/^ipfs\//, '');
  return IPFS_GATEWAYS.map((g) => g + path);
}

/** Resolve a metadata/media URI to browser-loadable candidate URLs. */
export function resolveUriCandidates(uri) {
  if (!uri || typeof uri !== 'string') return [];
  const value = uri.trim();
  if (value.startsWith('ipfs://') || value.startsWith('ipfs/')) return ipfsCandidates(value);
  if (value.startsWith('ar://')) return [`https://arweave.net/${value.slice(5)}`];
  if (value.startsWith('data:')) return [value];
  if (value.startsWith('http://') || value.startsWith('https://')) return [value];
  // Bare IPFS CID
  if (/^(Qm[1-9A-HJ-NP-Za-km-z]{44}|bafy[a-z0-9]{50,})/.test(value)) return ipfsCandidates(value);
  return [value];
}

async function fetchWithTimeout(url, timeoutMs = 15000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { signal: controller.signal, headers: { accept: 'application/json' } });
  } finally {
    clearTimeout(timer);
  }
}

function parseDataUri(uri) {
  const comma = uri.indexOf(',');
  if (comma === -1) throw new Error('Malformed data: URI in token URI.');
  const meta = uri.slice(5, comma);
  const payload = uri.slice(comma + 1);
  const text = meta.includes('base64')
    ? new TextDecoder().decode(Uint8Array.from(atob(payload), (c) => c.charCodeAt(0)))
    : decodeURIComponent(payload);
  return JSON.parse(text);
}

/** Fetch and parse metadata JSON, trying every gateway candidate. */
export async function fetchMetadata(tokenUri) {
  if (tokenUri.startsWith('data:')) {
    return { raw: parseDataUri(tokenUri), fetchedFrom: 'data: URI (on-chain)' };
  }
  const candidates = resolveUriCandidates(tokenUri);
  let lastError = null;
  for (const url of candidates) {
    try {
      const res = await fetchWithTimeout(url);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const raw = await res.json();
      return { raw, fetchedFrom: url };
    } catch (err) {
      lastError = err;
    }
  }
  throw new Error(
    `Metadata could not be loaded from ${tokenUri} (${lastError?.message || 'network error'}). ` +
    'The metadata host may be offline, blocking browser requests (CORS), or the link may be broken. ' +
    'The on-chain token URI above is still the authoritative pointer.',
  );
}

const SUSPICIOUS_EXTENSIONS = /\.(exe|scr|bat|cmd|msi|dmg|apk|zip|rar|js|html?)(\?|$)/i;

/** Normalise raw metadata into a display model with score + warnings. */
export function normalizeMetadata(raw) {
  const meta = raw && typeof raw === 'object' ? raw : {};
  const image = meta.image || meta.image_url || meta.imageUrl || null;
  const animation = meta.animation_url || meta.animationUrl || null;

  let attributes = [];
  if (Array.isArray(meta.attributes)) {
    attributes = meta.attributes
      .filter((a) => a && (a.trait_type !== undefined || a.value !== undefined))
      .map((a) => ({ trait: String(a.trait_type ?? 'Trait'), value: String(a.value ?? '') }));
  } else if (meta.properties && typeof meta.properties === 'object') {
    attributes = Object.entries(meta.properties)
      .filter(([, v]) => ['string', 'number'].includes(typeof v))
      .map(([k, v]) => ({ trait: k, value: String(v) }));
  }

  const fields = {
    name: Boolean(meta.name),
    description: Boolean(meta.description),
    image: Boolean(image),
    attributes: attributes.length > 0,
    externalUrl: Boolean(meta.external_url),
  };
  const score = Math.round((Object.values(fields).filter(Boolean).length / Object.keys(fields).length) * 100);

  const warnings = [];
  if (!fields.name) warnings.push('Metadata has no name.');
  if (!fields.image) warnings.push('Metadata has no image — marketplaces will show a blank tile.');
  if (!fields.description) warnings.push('Metadata has no description.');
  if (!fields.attributes) warnings.push('Metadata has no attributes/traits.');
  for (const [label, uri] of [['Image', image], ['Animation', animation], ['External link', meta.external_url]]) {
    if (!uri) continue;
    if (String(uri).startsWith('http://')) warnings.push(`${label} uses insecure http:// instead of https://.`);
    if (SUSPICIOUS_EXTENSIONS.test(String(uri))) {
      warnings.push(`${label} points to a suspicious file type — do not download or run it.`);
    }
  }
  if (image && String(image).startsWith('data:')) {
    warnings.push('Image is embedded as a data: URI (fully on-chain style).');
  }

  return {
    name: meta.name ? String(meta.name) : null,
    description: meta.description ? String(meta.description) : null,
    image,
    imageCandidates: resolveUriCandidates(image),
    animation,
    animationCandidates: resolveUriCandidates(animation),
    attributes,
    externalUrl: meta.external_url || null,
    score,
    warnings,
    raw: meta,
  };
}
