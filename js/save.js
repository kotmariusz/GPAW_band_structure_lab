// Getting code out of the page: the clipboard, and a zip file with all scripts.

let saver;
/** Resolves to a function(filename, bytes) that offers a file, or to null where that is not possible. */
export function getSaver() {
  return saver ??= (async () => {
    if (window.claude?.use) {                          // the page runs as a Claude artifact
      const d = await window.claude.use('downloads');
      return d && ((filename, data) => d.save({ filename, data }));
    }
    return async (name, data) => {
      const a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob([data], { type: 'application/zip' }));
      a.download = name;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    };
  })().catch(() => null);
}

export async function copyText(text, btn) {
  const label = btn.dataset.label ??= btn.textContent;
  let ok = true;
  try {
    await navigator.clipboard.writeText(text);
  } catch {                                            // no permission: use the older way
    const t = document.createElement('textarea');
    t.value = text;
    t.readOnly = true;
    t.style.cssText = 'position:fixed;top:0;left:0;opacity:0';
    document.body.append(t);
    t.select();
    try { ok = document.execCommand('copy'); } catch { ok = false; }
    t.remove();
    btn.focus({ preventScroll: true });
  }
  btn.textContent = ok ? 'Copied' : 'Copying is blocked here';
  clearTimeout(btn.timer);
  btn.timer = setTimeout(() => { btn.textContent = label; }, 1600);
}

function crc32(bytes) {
  let c = ~0;
  for (const b of bytes) {
    c ^= b;
    for (let k = 0; k < 8; k++) c = c >>> 1 ^ (c & 1 ? 0xedb88320 : 0);
  }
  return ~c >>> 0;
}

/** A zip file without compression, enough for a few scripts. files: [{name, text}] */
export function zip(files, now = new Date()) {
  const enc = new TextEncoder(), body = [], dir = [];
  const u16 = n => [n & 255, n >> 8 & 255], u32 = n => [...u16(n), ...u16(n >>> 16)];
  const time = now.getHours() << 11 | now.getMinutes() << 5 | now.getSeconds() >> 1;
  const date = now.getFullYear() - 1980 << 9 | now.getMonth() + 1 << 5 | now.getDate();
  let at = 0;
  for (const f of files) {
    const name = enc.encode(f.name), data = enc.encode(f.text);
    // version, UTF-8 names, no compression, time, date, checksum, two sizes, name length, no extra field
    const head = [...u16(20), ...u16(0x800), ...u16(0), ...u16(time), ...u16(date), ...u32(crc32(data)), ...u32(data.length), ...u32(data.length), ...u16(name.length), ...u16(0)];
    body.push([0x50, 0x4b, 3, 4, ...head], name, data);
    dir.push([0x50, 0x4b, 1, 2, ...u16(20), ...head, ...u16(0), ...u16(0), ...u16(0), ...u32(0), ...u32(at)], name);
    at += 30 + name.length + data.length;
  }
  const size = dir.reduce((s, p) => s + p.length, 0);
  const all = [...body, ...dir, [0x50, 0x4b, 5, 6, ...u16(0), ...u16(0), ...u16(files.length), ...u16(files.length), ...u32(size), ...u32(at), ...u16(0)]];
  const out = new Uint8Array(all.reduce((s, p) => s + p.length, 0));
  let i = 0;
  for (const p of all) { out.set(p, i); i += p.length; }
  return out;
}
