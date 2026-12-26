// Loading data, and remembering progress in this browser.
const cache = {};

/** Fetch a JSON file once. */
export function load(name) {
  return cache[name] ??= fetch(`data/${name}.json`).then(r => {
    if (!r.ok) throw new Error(`data/${name}.json: ${r.status}`);
    return r.json();
  });
}

/** A material's name inside a sentence: Silicon -> silicon, GaAs and MoS₂ stay. */
export const inText = name => /^[A-Z][a-z]+\b/.test(name) && !/^[A-Z][a-z]?[A-Z₀-₉]/.test(name) ? name[0].toLowerCase() + name.slice(1) : name;

const KEY = 'band-structure-lab';
let state = {};
try { state = JSON.parse(localStorage.getItem(KEY)) || {}; } catch { /* storage is off */ }

export const recall = (k, fallback) => state[k] ?? fallback;
export function remember(k, v) {
  state[k] = v;
  try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { /* storage is off */ }
}
