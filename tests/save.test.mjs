import test from 'node:test';
import assert from 'node:assert/strict';
import { zip } from '../js/save.js';

test('zip file: names, texts and checksum', () => {
  const files = [{ name: 'si_gs.py', text: '123456789' }, { name: 'MoS₂.py', text: "print('Å')\n" }];
  const b = zip(files), v = new DataView(b.buffer), read = (i, n) => new TextDecoder().decode(b.slice(i, i + n));
  const end = b.length - 22;
  assert.equal(v.getUint32(end, true), 0x06054b50, 'end record');
  assert.equal(v.getUint16(end + 10, true), files.length);
  let at = v.getUint32(end + 16, true);
  for (const f of files) {
    assert.equal(v.getUint32(at, true), 0x02014b50, 'directory record');
    const n = v.getUint16(at + 28, true), size = v.getUint32(at + 24, true), start = v.getUint32(at + 42, true);
    assert.equal(v.getUint32(start, true), 0x04034b50, 'file record');
    assert.equal(read(at + 46, n), f.name);
    assert.equal(read(start + 30 + n, size), f.text);
    at += 46 + n;
  }
  assert.equal(v.getUint32(14, true), 0xcbf43926, 'CRC-32 of "123456789"');
});
