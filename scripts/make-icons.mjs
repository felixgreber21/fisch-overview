#!/usr/bin/env node
// Erzeugt die App-Icons (PNG + SVG) ohne Abhängigkeiten: einfacher Rasterizer mit 4×4-Supersampling.
// Motiv (eigene Gestaltung): stilisierter Fisch in Tintenblau über zwei Wellen in Waldgrün, Papiergrund.
import { writeFileSync, mkdirSync } from 'node:fs';
import { deflateSync } from 'node:zlib';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const OUT = join(dirname(fileURLToPath(import.meta.url)), '..', 'assets', 'icons');
mkdirSync(OUT, { recursive: true });

const PAPER = [243, 238, 227], BLUE = [29, 78, 137], GREEN = [44, 90, 55];

// Formen im Einheitsraster 0..100 (Mittelpunkt 50/50)
function shapes(scale = 1) {
  // scale < 1 → Motiv kleiner (für maskable Safe-Zone)
  const s = (v) => 50 + (v - 50) * scale;
  return [
    { t: 'ellipse', cx: s(46), cy: s(42), rx: 26 * scale, ry: 13 * scale, c: BLUE },
    { t: 'poly', pts: [[s(68), s(42)], [s(86), s(28)], [s(82), s(42)], [s(86), s(56)]], c: BLUE },
    { t: 'poly', pts: [[s(40), s(30)], [s(48), s(22)], [s(56), s(31)]], c: BLUE },
    { t: 'circle', cx: s(30), cy: s(39), r: 2.6 * scale, c: PAPER },
    { t: 'wave', y: s(66), amp: 3.2 * scale, x0: s(16), x1: s(84), w: 3.6 * scale, c: GREEN, period: 17 * scale },
    { t: 'wave', y: s(77), amp: 3.2 * scale, x0: s(24), x1: s(76), w: 3.6 * scale, c: GREEN, period: 17 * scale },
  ];
}

function inside(sh, x, y) {
  switch (sh.t) {
    case 'ellipse': return ((x - sh.cx) / sh.rx) ** 2 + ((y - sh.cy) / sh.ry) ** 2 <= 1;
    case 'circle': return (x - sh.cx) ** 2 + (y - sh.cy) ** 2 <= sh.r ** 2;
    case 'poly': {
      let c = false;
      const p = sh.pts;
      for (let i = 0, j = p.length - 1; i < p.length; j = i++) {
        if ((p[i][1] > y) !== (p[j][1] > y) && x < ((p[j][0] - p[i][0]) * (y - p[i][1])) / (p[j][1] - p[i][1]) + p[i][0]) c = !c;
      }
      return c;
    }
    case 'wave': {
      if (x < sh.x0 - sh.w / 2 || x > sh.x1 + sh.w / 2) return false;
      const cx = Math.min(sh.x1, Math.max(sh.x0, x));
      const wy = sh.y + sh.amp * Math.sin(((cx - sh.x0) / sh.period) * 2 * Math.PI);
      return Math.hypot(x - cx, y - wy) <= sh.w / 2 || Math.abs(y - wy) <= sh.w / 2 && x >= sh.x0 && x <= sh.x1;
    }
  }
  return false;
}

function inRoundRect(x, y, r) {
  const cx = Math.min(Math.max(x, r), 100 - r), cy = Math.min(Math.max(y, r), 100 - r);
  return (x - cx) ** 2 + (y - cy) ** 2 <= r * r;
}

function render(size, { maskable = false } = {}) {
  const shs = shapes(maskable ? 0.78 : 1);
  const px = Buffer.alloc(size * size * 4);
  const SS = 4;
  for (let j = 0; j < size; j++) {
    for (let i = 0; i < size; i++) {
      let r = 0, g = 0, b = 0, a = 0;
      for (let sj = 0; sj < SS; sj++) {
        for (let si = 0; si < SS; si++) {
          const x = ((i + (si + 0.5) / SS) / size) * 100;
          const y = ((j + (sj + 0.5) / SS) / size) * 100;
          if (!maskable && !inRoundRect(x, y, 22)) continue;
          let col = PAPER;
          for (const sh of shs) if (inside(sh, x, y)) col = sh.c;
          r += col[0]; g += col[1]; b += col[2]; a += 255;
        }
      }
      const n = SS * SS;
      const k = (j * size + i) * 4;
      const cov = a / n;
      px[k] = cov ? Math.round(r / (a / 255)) : 0;
      px[k + 1] = cov ? Math.round(g / (a / 255)) : 0;
      px[k + 2] = cov ? Math.round(b / (a / 255)) : 0;
      px[k + 3] = Math.round(cov);
    }
  }
  return png(size, size, px);
}

// --- minimaler PNG-Encoder ---
const CRC = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
const crc32 = (buf) => { let c = 0xffffffff; for (const b of buf) c = CRC[(c ^ b) & 0xff] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
function chunk(type, data) {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(td));
  return Buffer.concat([len, td, crc]);
}
function png(w, h, rgba) {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 6; ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0;
  const raw = Buffer.alloc((w * 4 + 1) * h);
  for (let y = 0; y < h; y++) { raw[y * (w * 4 + 1)] = 0; rgba.copy(raw, y * (w * 4 + 1) + 1, y * w * 4, (y + 1) * w * 4); }
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0))]);
}

writeFileSync(join(OUT, 'icon-192.png'), render(192));
writeFileSync(join(OUT, 'icon-512.png'), render(512));
writeFileSync(join(OUT, 'maskable-512.png'), render(512, { maskable: true }));
// Apple: volle Fläche (iOS rundet selbst)
writeFileSync(join(OUT, 'apple-touch-icon.png'), render(180, { maskable: true }));

const hex = (c) => '#' + c.map((v) => v.toString(16).padStart(2, '0')).join('');
const wavePath = (y, x0, x1) => {
  let d = `M${x0} ${y}`;
  for (let x = x0 + 1; x <= x1; x++) d += ` L${x} ${(y + 3.2 * Math.sin(((x - x0) / 17) * 2 * Math.PI)).toFixed(2)}`;
  return d;
};
const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect width="100" height="100" rx="22" fill="${hex(PAPER)}"/>
<ellipse cx="46" cy="42" rx="26" ry="13" fill="${hex(BLUE)}"/><path d="M68 42 86 28 82 42 86 56Z" fill="${hex(BLUE)}"/><path d="M40 30 48 22 56 31Z" fill="${hex(BLUE)}"/><circle cx="30" cy="39" r="2.6" fill="${hex(PAPER)}"/>
<path d="${wavePath(66, 16, 84)}" fill="none" stroke="${hex(GREEN)}" stroke-width="3.6" stroke-linecap="round"/><path d="${wavePath(77, 24, 76)}" fill="none" stroke="${hex(GREEN)}" stroke-width="3.6" stroke-linecap="round"/></svg>\n`;
writeFileSync(join(OUT, 'icon.svg'), svg);
console.log('Icons geschrieben nach', OUT);
