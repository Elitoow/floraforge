import test from 'node:test';
import assert from 'node:assert/strict';
import { createZip } from '../../src/io/zip.js';

function crc32(bytes) {
  let crc = 0xffffffff;
  for (const byte of bytes) { crc ^= byte; for (let bit = 0; bit < 8; bit += 1) crc = (crc >>> 1) ^ (0xedb88320 & -(crc & 1)); }
  return (crc ^ 0xffffffff) >>> 0;
}

test('store-only ZIP preserves filenames and payloads with valid checksums', () => {
  const bytes = Buffer.from(createZip([{ name: 'one.txt', data: 'alpha' }, { name: 'folder/two.json', data: '{"ok":true}' }]));
  let cursor = 0;
  const entries = [];
  while (bytes.readUInt32LE(cursor) === 0x04034b50) {
    const size = bytes.readUInt32LE(cursor + 18), nameLength = bytes.readUInt16LE(cursor + 26), extraLength = bytes.readUInt16LE(cursor + 28);
    const name = bytes.toString('utf8', cursor + 30, cursor + 30 + nameLength);
    const start = cursor + 30 + nameLength + extraLength;
    assert.equal(bytes.readUInt32LE(cursor + 14), crc32(bytes.subarray(start, start + size)));
    entries.push([name, bytes.toString('utf8', start, start + size)]);
    cursor = start + size;
  }
  assert.deepEqual(entries, [['one.txt', 'alpha'], ['folder/two.json', '{"ok":true}']]);
  assert.equal(bytes.readUInt32LE(cursor), 0x02014b50);
});
