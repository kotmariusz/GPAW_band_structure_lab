// Formulas. KaTeX sits in vendor/ and is loaded the first time a page shows one.
import { esc } from './python.js';

let ready;
const katex = () => ready ??= new Promise((ok, no) => {
  const css = Object.assign(document.createElement('link'), { rel: 'stylesheet', href: 'vendor/katex/katex.min.css' });
  const js = Object.assign(document.createElement('script'), { src: 'vendor/katex/katex.min.js', onload: () => ok(window.katex), onerror: no });
  document.head.append(css, js);
});

/**
 * m`E = mc^2` inside a sentence, M`...` on its own line. The source stays readable if KaTeX does not load.
 * A \\qquad in M`...` separates two formulas, which move below each other on a narrow screen.
 */
export const m = (s, ...v) => `<span data-tex>${esc(String.raw(s, ...v))}</span>`;
export const M = (s, ...v) => `<div class="eq">${String.raw(s, ...v).split('\\qquad').map(p => `<span data-tex="block">${esc(p.trim())}</span>`).join('')}</div>`;

/** Make a formula that is too wide for its place smaller, down to 62 %. After that it scrolls. */
const fit = new ResizeObserver(all => {
  for (const { target } of all) for (const part of target.children) {
    part.style.fontSize = '';
    const r = part.clientWidth / part.scrollWidth;
    if (r < 1) part.style.fontSize = `${Math.max(62, Math.floor(r * 98))}%`;
  }
});

export async function typeset(root) {
  const todo = [...root.querySelectorAll('[data-tex]:not([data-done])')];
  if (!todo.length) return;
  try {
    const k = await katex();
    for (const e of todo) {
      if (e.dataset.done) continue;
      e.dataset.done = 1;
      // a plain-height Å keeps the exponent of Å⁻¹ at its usual place
      k.render(e.textContent.replaceAll('\\text{Å}', '\\smash{\\text{Å}}'), e, { displayMode: e.dataset.tex === 'block', throwOnError: false, output: 'htmlAndMathml' });
    }
    await document.fonts.ready;
    root.querySelectorAll('.eq').forEach(e => fit.observe(e));
  } catch { /* the TeX source is shown instead */ }
}
