const encoder = new TextEncoder();
function crc32(bytes) {
  let crc = 0xffffffff;
  for (const byte of bytes) {
    crc ^= byte;
    for (let bit = 0; bit < 8; bit += 1) crc = (crc >>> 1) ^ (0xedb88320 & -(crc & 1));
  }
  return (crc ^ 0xffffffff) >>> 0;
}
function concatenate(chunks, length) {
  const output = new Uint8Array(length);
  let offset = 0;
  for (const chunk of chunks) { output.set(chunk, offset); offset += chunk.length; }
  return output;
}

export function createZip(files) {
  if (!Array.isArray(files) || files.length === 0 || files.length > 100) throw new RangeError('ZIP requires 1–100 files');
  const localParts = [], centralParts = [];
  let localOffset = 0;
  for (const file of files) {
    const nameText = String(file.name).replace(/\\/g, '/');
    const name = encoder.encode(nameText);
    if (!name.length || name.length > 65535 || nameText.startsWith('/') || nameText.split('/').includes('..')) throw new RangeError('unsafe ZIP entry path');
    const data = file.data instanceof Uint8Array ? file.data : encoder.encode(String(file.data));
    const checksum = crc32(data);
    const local = new Uint8Array(30), localView = new DataView(local.buffer);
    localView.setUint32(0, 0x04034b50, true); localView.setUint16(4, 20, true); localView.setUint16(6, 0x0800, true);
    localView.setUint16(8, 0, true); localView.setUint16(10, 0, true); localView.setUint16(12, 0x21, true);
    localView.setUint32(14, checksum, true); localView.setUint32(18, data.length, true); localView.setUint32(22, data.length, true);
    localView.setUint16(26, name.length, true); localView.setUint16(28, 0, true);
    localParts.push(local, name, data);
    const central = new Uint8Array(46), centralView = new DataView(central.buffer);
    centralView.setUint32(0, 0x02014b50, true); centralView.setUint16(4, 20, true); centralView.setUint16(6, 20, true); centralView.setUint16(8, 0x0800, true);
    centralView.setUint16(10, 0, true); centralView.setUint16(12, 0, true); centralView.setUint16(14, 0x21, true);
    centralView.setUint32(16, checksum, true); centralView.setUint32(20, data.length, true); centralView.setUint32(24, data.length, true);
    centralView.setUint16(28, name.length, true); centralView.setUint16(30, 0, true); centralView.setUint16(32, 0, true); centralView.setUint16(34, 0, true); centralView.setUint16(36, 0, true);
    centralView.setUint32(38, 0, true); centralView.setUint32(42, localOffset, true);
    centralParts.push(central, name);
    localOffset += local.length + name.length + data.length;
  }
  const centralLength = centralParts.reduce((sum, chunk) => sum + chunk.length, 0);
  const centralDirectory = concatenate(centralParts, centralLength);
  const end = new Uint8Array(22), endView = new DataView(end.buffer);
  endView.setUint32(0, 0x06054b50, true); endView.setUint16(4, 0, true); endView.setUint16(6, 0, true);
  endView.setUint16(8, files.length, true); endView.setUint16(10, files.length, true);
  endView.setUint32(12, centralDirectory.length, true); endView.setUint32(16, localOffset, true); endView.setUint16(20, 0, true);
  const localLength = localParts.reduce((sum, chunk) => sum + chunk.length, 0);
  return concatenate([...localParts, centralDirectory, end], localLength + centralDirectory.length + end.length);
}
