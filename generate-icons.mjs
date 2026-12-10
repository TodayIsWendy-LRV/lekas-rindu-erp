import fs from 'node:fs';
import zlib from 'node:zlib';

const crcTable = new Uint32Array(256);
for (let n = 0; n < 256; n++) {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  crcTable[n] = c >>> 0;
}
function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = crcTable[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function makeChunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, 'ascii');
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([len, typeBuf, data, crcBuf]);
}
function createIconPNG(size, outPath) {
  const raw = Buffer.alloc((size * 4 + 1) * size);
  for (let y = 0; y < size; y++) {
    const rowStart = y * (size * 4 + 1);
    raw[rowStart] = 0;
    for (let x = 0; x < size; x++) {
      const nx = x / size;
      const ny = y / size;
      let isWhite = false;
      const inBody = nx >= 0.2 && nx <= 0.8 && ny >= 0.34 && ny <= 0.74;
      const inTop = nx >= 0.38 && nx <= 0.62 && ny >= 0.25 && ny <= 0.35;
      if (inBody || inTop) isWhite = true;
      const dx = nx - 0.5;
      const dy = ny - 0.54;
      const dist = Math.sqrt(dx * dx + dy * dy);
      if (dist <= 0.135 && dist >= 0.075) isWhite = false;
      const fdx = nx - 0.7;
      const fdy = ny - 0.42;
      if (Math.sqrt(fdx * fdx + fdy * fdy) <= 0.025) isWhite = false;

      const idx = rowStart + 1 + x * 4;
      raw[idx] = isWhite ? 255 : 27;
      raw[idx + 1] = isWhite ? 255 : 54;
      raw[idx + 2] = isWhite ? 255 : 93;
      raw[idx + 3] = 255;
    }
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8;
  ihdr[9] = 6;
  const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const png = Buffer.concat([
    sig,
    makeChunk('IHDR', ihdr),
    makeChunk('IDAT', zlib.deflateSync(raw)),
    makeChunk('IEND', Buffer.alloc(0)),
  ]);
  fs.writeFileSync(outPath, png);
}

createIconPNG(192, 'public/icon-192.png');
createIconPNG(512, 'public/icon-512.png');
createIconPNG(180, 'public/apple-touch-icon.png');
console.log('Ikon PWA PNG berhasil dibuat di folder public/!');