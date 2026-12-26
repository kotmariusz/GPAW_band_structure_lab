// Small helpers for Python code shown or typed in the app: colouring, and a parser
// that understands calls well enough to check a learner's answer. Pure functions.

const KEY = new Set('from import as for in if else elif def class return with print not and or None True False while try except lambda is'.split(' '));

export const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const TOKEN = /(#.*$)|('''[\s\S]*?'''|"""[\s\S]*?"""|f?'(?:[^'\\\n]|\\.)*'?|f?"(?:[^"\\\n]|\\.)*"?)|(\b\d[\d_]*\.?\d*(?:e[-+]?\d+)?\b|\B\.\d+\b)|([A-Za-z_]\w*)|(\s+)|(.)/gmu;

/** Split code into tokens: {t: 'com'|'str'|'num'|'key'|'fun'|'name'|'ws'|'op', s} */
export function tokens(code) {
  const out = [];
  for (const m of code.matchAll(TOKEN)) {
    const s = m[0];
    if (m[1]) out.push({ t: 'com', s });
    else if (m[2]) out.push({ t: 'str', s });
    else if (m[3]) out.push({ t: 'num', s });
    else if (m[4]) out.push({ t: KEY.has(s) ? 'key' : code[m.index + s.length] === '(' ? 'fun' : 'name', s });
    else if (m[5]) out.push({ t: 'ws', s });
    else out.push({ t: 'op', s });
  }
  return out;
}

export const highlight = code => tokens(code)
  .map(k => 'com str num key fun'.includes(k.t) && k.t !== 'op' ? `<i class="${k.t}">${esc(k.s)}</i>` : esc(k.s)).join('');

/** Code without comments; strings are kept. */
export const strip = code => tokens(code).filter(k => k.t !== 'com').map(k => k.s).join('');

const OPEN = { '(': ')', '[': ']', '{': '}' }, CLOSE = new Set([')', ']', '}']);

/** Split at top-level commas. */
export function splitArgs(src) {
  const parts = [];
  let cur = '', depth = 0;
  for (const k of tokens(src)) {
    if (k.t === 'com') continue;
    if (k.t === 'op' && OPEN[k.s]) depth++;
    if (k.t === 'op' && CLOSE.has(k.s)) depth--;
    if (k.t === 'op' && k.s === ',' && depth === 0) { parts.push(cur.trim()); cur = ''; }
    else cur += k.s;
  }
  if (cur.trim()) parts.push(cur.trim());
  return parts;
}

/** All calls name(...) in the code -> [{args: [...], kw: {...}, closed}] */
export function calls(code, name) {
  const ks = tokens(code), out = [];
  for (let i = 0; i < ks.length; i++) {
    if (ks[i].s !== name || (ks[i].t !== 'fun' && ks[i].t !== 'name')) continue;
    let j = i + 1;
    while (ks[j]?.t === 'ws') j++;
    if (ks[j]?.s !== '(') continue;
    let depth = 0, src = '', closed = false;
    for (; j < ks.length; j++) {
      const k = ks[j];
      if (k.t === 'op' && OPEN[k.s]) { depth++; if (depth === 1) continue; }
      if (k.t === 'op' && CLOSE.has(k.s) && --depth === 0) { closed = true; break; }
      src += k.s;
    }
    const args = [], kw = {};
    for (const p of splitArgs(src)) {
      const m = /^([A-Za-z_]\w*)\s*=(?!=)\s*([\s\S]*)$/.exec(p);
      if (m) kw[m[1]] = m[2].trim(); else args.push(p);
    }
    out.push({ args, kw, closed });
  }
  return out;
}

export const call = (code, name) => calls(code, name)[0] || null;

/** Literal value of simple Python expressions: numbers, strings, tuples, lists, dicts, True/False/None. */
export function literal(src) {
  if (src == null) return undefined;
  const ks = tokens(src).filter(k => k.t !== 'ws' && k.t !== 'com');
  let i = 0;
  const bad = {};
  const value = () => {
    const k = ks[i++];
    if (!k) throw bad;
    let v;
    if (k.t === 'num') v = parseFloat(k.s.replace(/_/g, ''));
    else if (k.t === 'str') v = k.s.replace(/^['"]+|['"]+$/g, '');
    else if (k.s === 'True') v = true;
    else if (k.s === 'False') v = false;
    else if (k.s === 'None') v = null;
    else if (k.s === '-') { v = value(); if (typeof v !== 'number') throw bad; return -v; }
    else if (k.s === '+') return value();
    else if (k.s === '(' || k.s === '[') {
      const end = OPEN[k.s]; v = [];
      let comma = false;
      while (ks[i] && ks[i].s !== end) { v.push(expr()); if (ks[i]?.s === ',') { i++; comma = true; } else break; }
      if (ks[i++]?.s !== end) throw bad;
      if (k.s === '(' && v.length === 1 && !comma) v = v[0];
    } else if (k.s === '{') {
      v = {};
      while (ks[i] && ks[i].s !== '}') {
        const key = value();
        if (ks[i++]?.s !== ':') throw bad;
        v[key] = expr();
        if (ks[i]?.s === ',') i++; else break;
      }
      if (ks[i++]?.s !== '}') throw bad;
    } else throw bad;
    return v;
  };
  const expr = () => {                       // a chain of + - * / between numbers, left to right with precedence
    let terms = [value()], ops = [];
    while (ks[i] && '+-*/'.includes(ks[i].s)) {
      const o = ks[i++].s, r = value();
      if (typeof r !== 'number' || typeof terms.at(-1) !== 'number') throw bad;
      if (o === '*') terms.push(terms.pop() * r);
      else if (o === '/') terms.push(terms.pop() / r);
      else { ops.push(o); terms.push(r); }
    }
    return ops.reduce((s, o, n) => o === '+' ? s + terms[n + 1] : s - terms[n + 1], terms[0]);
  };
  try {
    const v = expr();
    return i === ks.length ? v : undefined;
  } catch (e) {
    if (e === bad) return undefined;
    throw e;
  }
}

/** First bracket or quote that is never closed, or null. Helps with typing on a phone. */
export function unbalanced(code) {
  const stack = [];
  let line = 1;
  for (const k of tokens(code)) {
    if (k.t === 'str' && !/^f?('''[\s\S]*'''|"""[\s\S]*"""|'(?:[^'\\]|\\.)*'|"(?:[^"\\]|\\.)*")$/.test(k.s)) return { line, s: k.s[0], quote: true };
    if (k.t === 'op' && OPEN[k.s]) stack.push({ line, s: k.s });
    if (k.t === 'op' && CLOSE.has(k.s)) {
      const o = stack.pop();
      if (!o || OPEN[o.s] !== k.s) return { line, s: k.s };
    }
    line += (k.s.match(/\n/g) || []).length;
  }
  return stack.length ? stack.at(-1) : null;
}
