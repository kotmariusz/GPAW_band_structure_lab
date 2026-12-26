// Code with tappable lines: each line opens its explanation right below it.
import { NOTES } from './codegen.js';
import { highlight, esc } from './python.js';
import { copyText } from './save.js';

export const noteHtml = id => {
  const n = NOTES[id];
  return `<h4>${esc(n.t)}</h4><p>${esc(n.b)}</p>${n.w ? `<p class="w">${esc(n.w)}</p>` : ''}${n.d ? `<p><a href="${n.d[1]}">${esc(n.d[0])}</a></p>` : ''}`;
};

export class CodeView {
  constructor(host) {
    this.host = host;
    host.classList.add('codebox');
    host.innerHTML = `<div class="codebar"><code class="fn"></code><button class="btn cp">Copy</button></div><div class="lines"></div>`;
    this.box = host.querySelector('.lines');
    this.open = null;
    host.querySelector('.cp').onclick = e => copyText(this.text, e.currentTarget);
    this.box.addEventListener('click', e => {
      const b = e.target.closest('button.ln');
      if (b) this.toggle(+b.dataset.i);
    });
    new ResizeObserver(() => this.box.style.setProperty('--cw', this.box.clientWidth + 'px')).observe(this.box);
  }

  /** lines: [{s, n}] */
  set(name, lines) {
    if (this.name !== name) this.open = null;
    this.name = name; this.lines = lines;
    this.text = lines.map(l => l.s).join('\n') + '\n';
    this.host.querySelector('.fn').textContent = name;
    this.render();
  }

  toggle(i) {
    this.open = this.open === i ? null : i;
    this.render();
    this.box.querySelector(`[data-i="${i}"]`)?.focus({ preventScroll: true });
  }

  render() {
    this.box.innerHTML = this.lines.map((l, i) => {
      if (!l.n) return `<span class="ln">${highlight(l.s)}</span>`;
      const on = this.open === i;
      return `<button class="ln" data-i="${i}" aria-expanded="${on}">${highlight(l.s) || ' '}</button>` + (on ? `<div class="note">${noteHtml(l.n)}</div>` : '');
    }).join('');
  }
}
