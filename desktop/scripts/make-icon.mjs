import { deflateSync } from 'node:zlib';
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

function render(size) {
  const pixels = Buffer.alloc(size * size * 4);
  const scale = size / 256;
  const canvasSize = 256;
  const sample = size <= 64 ? 4 : 2;
  const accumulation = new Float64Array(size * size * 4);

  function polygon(x, y, points) {
    let inside = false;
    for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
      const [xi, yi] = points[i];
      const [xj, yj] = points[j];
      if (((yi > y) !== (yj > y)) && (x < (xj - xi) * (y - yi) / (yj - yi) + xi)) inside = !inside;
    }
    return inside;
  }
  const outer = [[42, 54], [88, 54], [126, 158], [166, 54], [214, 54], [146, 207], [110, 207]];
  const inner = [[88, 54], [166, 54], [126, 158]];
  const cut = [[104, 174], [148, 174], [137, 198], [115, 198]];

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      let r = 0, g = 0, b = 0, a = 0;
      for (let sy = 0; sy < sample; sy++) {
        for (let sx = 0; sx < sample; sx++) {
          const px = ((x + (sx + 0.5) / sample) / size) * canvasSize;
          const py = ((y + (sy + 0.5) / sample) / size) * canvasSize;
          const radius = 44;
          let rounded = px >= 8 && px <= 248 && py >= 8 && py <= 248;
          const corners = [
            [52, 52, px < 52 && py < 52],
            [204, 52, px > 204 && py < 52],
            [52, 204, px < 52 && py > 204],
            [204, 204, px > 204 && py > 204],
          ];
          for (const [cx, cy, inCorner] of corners) {
            if (inCorner) {
              const dx = px - cx, dy = py - cy;
              if (dx * dx + dy * dy > radius * radius) rounded = false;
            }
          }
          if (!rounded) continue;
          const inOuter = polygon(px, py, outer);
          const inInner = polygon(px, py, inner);
          const inCut = polygon(px, py, cut);
          const glow = Math.max(0, 1 - Math.hypot(px - 175, py - 65) / 260);
          let color = [14 + glow * 5, 30 + glow * 12, 32 + glow * 12];
          if (inOuter && !inCut) {
            const t = Math.max(0, Math.min(1, (py - 54) / 153));
            color = inInner ? [76, 202, 174] : [139 + t * 35, 226 - t * 15, 199 - t * 8];
            if (px > 155 && py < 120) color = [174, 244, 218];
          }
          r += color[0]; g += color[1]; b += color[2]; a += 1;
        }
      }
      const count = sample * sample;
      const i = (y * size + x) * 4;
      pixels[i] = Math.round(r / count);
      pixels[i + 1] = Math.round(g / count);
      pixels[i + 2] = Math.round(b / count);
      pixels[i + 3] = Math.round(a / count * 255);
    }
  }
  void scale;
  void accumulation;
  return pixels;
}

function crc32(buffer) {
  let crc = 0xffffffff;
  for (const byte of buffer) {
    crc ^= byte;
    for (let i = 0; i < 8; i++) crc = (crc >>> 1) ^ (0xedb88320 & -(crc & 1));
  }
  return (crc ^ 0xffffffff) >>> 0;
}
function chunk(type, data) {
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length);
  const typeBuffer = Buffer.from(type, 'ascii');
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(Buffer.concat([typeBuffer, data])));
  return Buffer.concat([length, typeBuffer, data, crc]);
}
function png(size, pixels) {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; ihdr[9] = 6;
  const stride = size * 4 + 1;
  const raw = Buffer.alloc(size * stride);
  for (let row = 0; row < size; row++) {
    raw[row * stride] = 0;
    pixels.copy(raw, row * stride + 1, row * size * 4, (row + 1) * size * 4);
  }
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr), chunk('IDAT', deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0)),
  ]);
}

const sizes = [16, 24, 32, 48, 64, 128, 256];
const images = sizes.map((size) => ({ size, data: png(size, render(size)) }));
const large = images.find((image) => image.size === 256).data;
await mkdir(path.join(root, 'build'), { recursive: true });
await writeFile(path.join(root, 'build', 'icon.png'), large);

const header = Buffer.alloc(6);
header.writeUInt16LE(0, 0); header.writeUInt16LE(1, 2); header.writeUInt16LE(images.length, 4);
let offset = 6 + images.length * 16;
const entries = [];
for (const image of images) {
  const entry = Buffer.alloc(16);
  entry[0] = image.size === 256 ? 0 : image.size;
  entry[1] = image.size === 256 ? 0 : image.size;
  entry[2] = 0; entry[3] = 0;
  entry.writeUInt16LE(1, 4); entry.writeUInt16LE(32, 6);
  entry.writeUInt32LE(image.data.length, 8); entry.writeUInt32LE(offset, 12);
  offset += image.data.length;
  entries.push(entry);
}
await writeFile(path.join(root, 'build', 'icon.ico'), Buffer.concat([header, ...entries, ...images.map((image) => image.data)]));
console.log(`已生成多尺寸图标：${sizes.join(', ')} px`);
