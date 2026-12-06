import { deflateSync } from "node:zlib";
import { mkdirSync, writeFileSync } from "node:fs";

const outputDirectory = new URL("../public/", import.meta.url);
mkdirSync(outputDirectory, { recursive: true });

const background = [17, 94, 89, 255];
const foreground = [255, 255, 255, 255];
const supersampling = 4;

function distanceToSegment(x, y, [x1, y1], [x2, y2]) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const lengthSquared = dx * dx + dy * dy;
  const projection =
    lengthSquared === 0
      ? 0
      : Math.max(0, Math.min(1, ((x - x1) * dx + (y - y1) * dy) / lengthSquared));
  return Math.hypot(x - (x1 + projection * dx), y - (y1 + projection * dy));
}

function isForeground(x, y) {
  const outline = [
    [[0.31, 0.26], [0.67, 0.26]],
    [[0.67, 0.26], [0.67, 0.72]],
    [[0.67, 0.72], [0.39, 0.72]],
    [[0.39, 0.72], [0.31, 0.64]],
    [[0.31, 0.64], [0.31, 0.26]],
    [[0.31, 0.64], [0.39, 0.72]],
    [[0.43, 0.43], [0.57, 0.43]],
    [[0.43, 0.53], [0.57, 0.53]],
    [[0.43, 0.63], [0.54, 0.63]],
  ];
  return outline.some(
    ([start, end]) => distanceToSegment(x, y, start, end) <= 0.018,
  );
}

function crc32(buffer) {
  let crc = 0xffffffff;
  for (const byte of buffer) {
    crc ^= byte;
    for (let bit = 0; bit < 8; bit += 1) {
      crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0);
    }
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function pngChunk(type, data) {
  const name = Buffer.from(type);
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length);
  const checksum = Buffer.alloc(4);
  checksum.writeUInt32BE(crc32(Buffer.concat([name, data])));
  return Buffer.concat([length, name, data, checksum]);
}

function createPng(size) {
  const pixels = Buffer.alloc(size * size * 4);
  const samples = supersampling * supersampling;

  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      let foregroundSamples = 0;
      for (let sampleY = 0; sampleY < supersampling; sampleY += 1) {
        for (let sampleX = 0; sampleX < supersampling; sampleX += 1) {
          const normalizedX = (x + (sampleX + 0.5) / supersampling) / size;
          const normalizedY = (y + (sampleY + 0.5) / supersampling) / size;
          if (isForeground(normalizedX, normalizedY)) foregroundSamples += 1;
        }
      }
      const color =
        foregroundSamples / samples >= 0.5 ? foreground : background;
      pixels.set(color, (y * size + x) * 4);
    }
  }

  const rows = Buffer.alloc(size * (size * 4 + 1));
  for (let y = 0; y < size; y += 1) {
    const rowStart = y * (size * 4 + 1);
    rows[rowStart] = 0;
    pixels.copy(rows, rowStart + 1, y * size * 4, (y + 1) * size * 4);
  }

  const header = Buffer.alloc(13);
  header.writeUInt32BE(size, 0);
  header.writeUInt32BE(size, 4);
  header[8] = 8;
  header[9] = 6;

  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    pngChunk("IHDR", header),
    pngChunk("IDAT", deflateSync(rows)),
    pngChunk("IEND", Buffer.alloc(0)),
  ]);
}

for (const [filename, size] of [
  ["pwa-192x192.png", 192],
  ["pwa-512x512.png", 512],
  ["apple-touch-icon.png", 180],
]) {
  writeFileSync(new URL(filename, outputDirectory), createPng(size));
}
