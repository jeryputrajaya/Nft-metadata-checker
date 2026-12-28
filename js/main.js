// App orchestration: input -> parse -> on-chain -> metadata -> render.

import { parseInput } from './parsers.js';
import { fetchOnChain, fetchSolanaMint } from './rpc.js';
import { fetchMetadata, normalizeMetadata } from './metadata.js';
import {
  renderEvmResult, renderSolanaResult, renderHistory,
  loadHistory, saveHistory, wireMediaFallbacks, esc,
} from './ui.js';

const form = document.querySelector('#check-form');
const input = document.querySelector('#nft-input');
const chainSelect = document.querySelector('#manual-chain');
const statusEl = document.querySelector('#status');
const resultEl = document.querySelector('#result');
const historyEl = document.querySelector('#history');
const submitBtn = document.querySelector('#submit-btn');

function setStatus(step, message) {
  statusEl.innerHTML = message
    ? `<ol class="steps">
        ${['Recognising link', 'Reading on-chain data', 'Loading metadata', 'Done']
          .map((label, i) => `<li class="${i < step ? 'done' : i === step ? 'active' : ''}">${label}</li>`).join('')}
      </ol><p class="status-msg" role="status">${esc(message)}</p>`
    : '';
}

function showError(err) {
  setStatus(0, '');
  resultEl.innerHTML = `<div class="error-card" role="alert"><h2>Could not complete this check</h2><p>${esc(err.message)}</p></div>`;
}

function refreshHistory() {
  historyEl.innerHTML = renderHistory(loadHistory());
}

async function runCheck(rawInput) {
  const manualChain = chainSelect.value;
  submitBtn.disabled = true;
  resultEl.innerHTML = '';
  try {
    setStatus(0, 'Recognising marketplace, network, contract and token ID…');
    const parsed = parseInput(rawInput, manualChain);

    if (parsed.type === 'solana') {
      setStatus(1, `Recognised a Solana mint from ${parsed.marketplace}. Reading mint account…`);
      let mintInfo = null;
      let mintError = null;
      try {
        mintInfo = await fetchSolanaMint(parsed.mint);
      } catch (err) {
        mintError = err.message;
      }
      resultEl.innerHTML = renderSolanaResult({ parsed, mintInfo, mintError });
      saveHistory({ input: rawInput, marketplace: parsed.marketplace, label: `Solana · ${parsed.mint.slice(0, 8)}…` });
    } else {
      setStatus(1, `Recognised ${parsed.marketplace} on ${parsed.chain}. Reading token URI from the contract…`);
      const onChain = await fetchOnChain(parsed.chain, parsed.contract, parsed.tokenId);

      setStatus(2, 'Loading metadata JSON…');
      let meta = null;
      let fetchedFrom = null;
      let metadataError = null;
      try {
        const fetched = await fetchMetadata(onChain.tokenUri);
        meta = normalizeMetadata(fetched.raw);
        fetchedFrom = fetched.fetchedFrom;
      } catch (err) {
        metadataError = err;
      }

      resultEl.innerHTML = renderEvmResult({ parsed, onChain, meta, fetchedFrom })
        + (metadataError
          ? `<div class="error-card" role="alert"><h2>Metadata could not be loaded</h2><p>${esc(metadataError.message)}</p></div>`
          : '');
      wireMediaFallbacks(resultEl);
      saveHistory({
        input: rawInput,
        marketplace: parsed.marketplace,
        label: `${meta?.name || `Token #${parsed.tokenId}`} · ${parsed.chain}`,
      });
    }
    setStatus(3, 'Done.');
    refreshHistory();
  } catch (err) {
    showError(err);
  } finally {
    submitBtn.disabled = false;
  }
}

form.addEventListener('submit', (event) => {
  event.preventDefault();
  runCheck(input.value);
});

document.querySelectorAll('[data-example]').forEach((btn) => {
  btn.addEventListener('click', () => {
    input.value = btn.dataset.example;
    runCheck(input.value);
  });
});

historyEl.addEventListener('click', (event) => {
  const btn = event.target.closest('[data-history]');
  if (!btn) return;
  input.value = btn.dataset.history;
  runCheck(input.value);
});

resultEl.addEventListener('click', async (event) => {
  const btn = event.target.closest('[data-copy]');
  if (!btn) return;
  try {
    await navigator.clipboard.writeText(btn.dataset.copy);
    const original = btn.textContent;
    btn.textContent = 'Copied ✓';
    setTimeout(() => { btn.textContent = original; }, 1500);
  } catch {
    btn.textContent = 'Copy failed';
  }
});

refreshHistory();
