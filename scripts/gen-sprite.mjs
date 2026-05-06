// Generates public/sprites/player.png — a 64x32 two-frame sprite sheet.
// Frame 0 (left 32x32): green #4ade80. Frame 1 (right 32x32): cyan #60ddff.
// Pure Node.js, no external dependencies.
import { writeFileSync, mkdirSync } from 'fs';
import { deflateSync } from 'zlib';

function uint32BE(n) {
  const b = Buffer.allocUnsafe(4);
  b.writeUInt32BE(n, 0);
  return b;
}

function crc32(buf) {
  let crc = 0xffffffff;
  for (const byte of buf) {
    crc ^= byte;
    for (let i = 0; i < 8; i++) {
      crc = (crc & 1) ? (crc >>> 1) ^ 0xedb88320 : crc >>> 1;
    }
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function pngChunk(type, data) {
  const typeBytes = Buffer.from(type, 'ascii');
  const crcInput = Buffer.concat([typeBytes, data]);
  return Buffer.concat([uint32BE(data.length), typeBytes, data, uint32BE(crc32(crcInput))]);
}

function buildPng(w, h, rgbPixels) {
  const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);

  const ihdr = Buffer.allocUnsafe(13);
  ihdr.writeUInt32BE(w, 0);
  ihdr.writeUInt32BE(h, 4);
  ihdr[8] = 8;  // bit depth: 8
  ihdr[9] = 2;  // color type: RGB
  ihdr[10] = ihdr[11] = ihdr[12] = 0;

  const scanlines = Buffer.allocUnsafe(h * (1 + w * 3));
  for (let y = 0; y < h; y++) {
    const rowStart = y * (1 + w * 3);
    scanlines[rowStart] = 0; // filter: None
    for (let x = 0; x < w; x++) {
      const pi = (y * w + x) * 3;
      const si = rowStart + 1 + x * 3;
      scanlines[si]     = rgbPixels[pi];
      scanlines[si + 1] = rgbPixels[pi + 1];
      scanlines[si + 2] = rgbPixels[pi + 2];
    }
  }

  return Buffer.concat([
    sig,
    pngChunk('IHDR', ihdr),
    pngChunk('IDAT', deflateSync(scanlines)),
    pngChunk('IEND', Buffer.alloc(0)),
  ]);
}

const W = 64, H = 32;
const pixels = Buffer.allocUnsafe(W * H * 3);
for (let y = 0; y < H; y++) {
  for (let x = 0; x < W; x++) {
    const i = (y * W + x) * 3;
    if (x < 32) {
      pixels[i] = 0x4a; pixels[i + 1] = 0xde; pixels[i + 2] = 0x80; // frame 0: #4ade80
    } else {
      pixels[i] = 0x60; pixels[i + 1] = 0xdd; pixels[i + 2] = 0xff; // frame 1: #60ddff
    }
  }
}

mkdirSync('public/sprites', { recursive: true });
writeFileSync('public/sprites/player.png', buildPng(W, H, pixels));
console.log('Generated public/sprites/player.png (64x32, 2 frames: green + cyan)');
