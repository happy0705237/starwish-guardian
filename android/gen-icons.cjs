#!/usr/bin/env node
'use strict';
// 零依赖纯 Node 生成像素风星愿守护战应用图标 PNG 到 mipmap-* 目录
const fs = require('node:fs');
const path = require('node:path');
const zlib = require('node:zlib');

const resDir = path.join(__dirname, 'app', 'src', 'main', 'res');

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c ^= buf[i];
    for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (0xedb88320 & -(c & 1));
  }
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const t = Buffer.from(type, 'ascii');
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(Buffer.concat([t, data])), 0);
  return Buffer.concat([len, t, data, crc]);
}

function encodePng(width, height, rgba) {
  const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const stride = width * 4 + 1;
  const raw = Buffer.alloc(stride * height);
  for (let y = 0; y < height; y++) {
    raw[y * stride] = 0; // filter None
    rgba.copy(raw, y * stride + 1, y * width * 4, (y + 1) * width * 4);
  }
  const idat = zlib.deflateSync(raw, { level: 9 });
  return Buffer.concat([sig, chunk('IHDR', ihdr), chunk('IDAT', idat), chunk('IEND', Buffer.alloc(0))]);
}

// 16x16 pixel art emblem: twilight purple badge with bright golden wish star + pink/cyan sparkles
const PALETTE = {
  '.': [21, 19, 45, 255],    // deep night border
  'b': [50, 42, 92, 255],    // night indigo bg
  'm': [78, 61, 136, 255],   // mid violet glow
  'r': [152, 126, 206, 255], // inner rim
  'y': [255, 214, 96, 255],  // golden star
  'w': [255, 250, 212, 255], // star core highlight
  'o': [224, 132, 66, 255],  // star warm shadow
  'p': [255, 118, 168, 255], // Yuanyuan pink spark
  'c': [96, 214, 255, 255],  // dandan cyan spark
};

const ART = [
  '..rrrrrrrrrrrr..',
  '.rbbbbbbbbbbbbr.',
  'rbbpbbbbbbbbbbbr',
  'rbbbbbbmmbbbbcb.',
  'rbbbbbmyymbbbbbr',
  'rbbbbmmyymbbbbbr',
  'rbbmmmywwymmbbbr',
  'rbmyyywwwwyyymbr',
  'rbmooywwwwyoombr',
  'rbbmmmyyyymmbbbr',
  'rbbbbmyyoymbbbbr',
  'rbbbmyybbymbbbbr',
  'rbbmcybbbbpmbbbr',
  'rbbbbbbbbbbbbbbr',
  '.rbbbbbbbbbbbbr.',
  '..rrrrrrrrrrrr..',
];

function renderIcon(size, round = false) {
  const rgba = Buffer.alloc(size * size * 4);
  const half = size / 2;
  const r2 = (half - 0.5) * (half - 0.5);
  for (let y = 0; y < size; y++) {
    const ay = Math.min(15, Math.floor((y * 16) / size));
    for (let x = 0; x < size; x++) {
      const ax = Math.min(15, Math.floor((x * 16) / size));
      const idx = (y * size + x) * 4;
      if (round) {
        const dx = x + 0.5 - half;
        const dy = y + 0.5 - half;
        if (dx * dx + dy * dy > r2) {
          rgba[idx + 3] = 0;
          continue;
        }
      }
      const ch = ART[ay][ax] || 'b';
      const col = PALETTE[ch] || PALETTE.b;
      rgba[idx] = col[0];
      rgba[idx + 1] = col[1];
      rgba[idx + 2] = col[2];
      rgba[idx + 3] = col[3];
    }
  }
  return encodePng(size, size, rgba);
}

const densities = [
  ['mipmap-mdpi', 48],
  ['mipmap-hdpi', 72],
  ['mipmap-xhdpi', 96],
  ['mipmap-xxhdpi', 144],
  ['mipmap-xxxhdpi', 192],
];

for (const [folder, size] of densities) {
  const dir = path.join(resDir, folder);
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, 'ic_launcher.png'), renderIcon(size, false));
  fs.writeFileSync(path.join(dir, 'ic_launcher_round.png'), renderIcon(size, true));
}
console.log('Generated pixel launcher icons for', densities.length, 'densities.');
