// Minimaler Leser für Cloud-Optimized GeoTIFFs (Sentinel-2 L2A auf AWS) – ohne Abhängigkeiten.
// Liest per HTTP-Range nur die eine Kachel, die das gewünschte Pixelfenster enthält.
// Unterstützt: klassisches TIFF (little endian), gekachelt, Deflate (8/32946), Predictor 1/2, 8/16 Bit.
import { inflateSync } from 'node:zlib';

const UA = 'fisch-app-vorarlberg/1.0 (nicht-kommerziell)';
const headerCache = new Map();

async function range(url, start, end) {
  const r = await fetch(url, { headers: { range: `bytes=${start}-${end}`, 'user-agent': UA } });
  if (r.status !== 206 && r.status !== 200) throw new Error(`COG ${r.status} ${url}`);
  return Buffer.from(await r.arrayBuffer());
}

const TYPE_SIZE = { 1: 1, 3: 2, 4: 4, 16: 8 };

/** Liest IFD0 (volle Auflösung). */
async function readHeader(url) {
  if (headerCache.has(url)) return headerCache.get(url);
  let buf = await range(url, 0, 65535);
  if (buf.readUInt16LE(0) !== 0x4949 || buf.readUInt16LE(2) !== 42) throw new Error('Kein little-endian Classic-TIFF');
  const ifd = buf.readUInt32LE(4);
  const n = buf.readUInt16LE(ifd);
  const tags = {};
  for (let i = 0; i < n; i++) {
    const p = ifd + 2 + i * 12;
    const tag = buf.readUInt16LE(p), type = buf.readUInt16LE(p + 2), count = buf.readUInt32LE(p + 4);
    const size = (TYPE_SIZE[type] || 1) * count;
    let data, base;
    if (size <= 4) { data = buf; base = p + 8; } else {
      const off = buf.readUInt32LE(p + 8);
      if (off + size > buf.length) { data = await range(url, off, off + size - 1); base = 0; } else { data = buf; base = off; }
    }
    const vals = [];
    const lim = Math.min(count, tag === 324 || tag === 325 ? count : 16);
    for (let k = 0; k < lim; k++) {
      const q = base + k * (TYPE_SIZE[type] || 1);
      vals.push(type === 3 ? data.readUInt16LE(q) : type === 4 ? data.readUInt32LE(q) : type === 1 ? data.readUInt8(q) : Number(data.readBigUInt64LE(q)));
    }
    tags[tag] = vals;
  }
  const h = {
    width: tags[256][0], height: tags[257][0], bits: tags[258][0], compression: tags[259]?.[0] ?? 1,
    predictor: tags[317]?.[0] ?? 1, tileW: tags[322]?.[0], tileH: tags[323]?.[0], offsets: tags[324], counts: tags[325],
  };
  if (!h.tileW) throw new Error('TIFF nicht gekachelt');
  if (![1, 8, 32946].includes(h.compression)) throw new Error(`Kompression ${h.compression} nicht unterstützt`);
  headerCache.set(url, h);
  return h;
}

/** Liefert die Werte eines Fensters (Mittelpunkt col,row; Radius r) als Zahlenarray (zeilenweise). */
export async function readWindow(url, col, row, r = 1) {
  const h = await readHeader(url);
  const tilesAcross = Math.ceil(h.width / h.tileW);
  const out = [];
  const tiles = new Map();
  for (let y = row - r; y <= row + r; y++) {
    for (let x = col - r; x <= col + r; x++) {
      if (x < 0 || y < 0 || x >= h.width || y >= h.height) { out.push(null); continue; }
      const tx = Math.floor(x / h.tileW), ty = Math.floor(y / h.tileH);
      const idx = ty * tilesAcross + tx;
      if (!tiles.has(idx)) tiles.set(idx, await decodeTile(url, h, idx));
      const t = tiles.get(idx);
      out.push(t[(y - ty * h.tileH) * h.tileW + (x - tx * h.tileW)]);
    }
  }
  return out;
}

async function decodeTile(url, h, idx) {
  const off = h.offsets[idx], len = h.counts[idx];
  if (!len) return new Uint16Array(h.tileW * h.tileH); // leere Kachel = nodata
  let raw = await range(url, off, off + len - 1);
  if (h.compression !== 1) raw = inflateSync(raw);
  const arr = h.bits === 16
    ? new Uint16Array(raw.buffer.slice(raw.byteOffset, raw.byteOffset + h.tileW * h.tileH * 2))
    : new Uint8Array(raw.buffer.slice(raw.byteOffset, raw.byteOffset + h.tileW * h.tileH));
  if (h.predictor === 2) {
    for (let y = 0; y < h.tileH; y++) {
      const base = y * h.tileW;
      for (let x = 1; x < h.tileW; x++) arr[base + x] = (arr[base + x] + arr[base + x - 1]) & (h.bits === 16 ? 0xffff : 0xff);
    }
  }
  return arr;
}

/** WGS84 → UTM (Nordhalbkugel), Standardformeln (Snyder 1987, USGS Professional Paper 1395). */
export function toUtm(lat, lon, zone) {
  const a = 6378137, f = 1 / 298.257223563, k0 = 0.9996;
  const e2 = f * (2 - f), ep2 = e2 / (1 - e2);
  const φ = (lat * Math.PI) / 180, λ = (lon * Math.PI) / 180, λ0 = (((zone - 1) * 6 - 180 + 3) * Math.PI) / 180;
  const N = a / Math.sqrt(1 - e2 * Math.sin(φ) ** 2);
  const T = Math.tan(φ) ** 2, C = ep2 * Math.cos(φ) ** 2, A = Math.cos(φ) * (λ - λ0);
  const M = a * ((1 - e2 / 4 - (3 * e2 ** 2) / 64 - (5 * e2 ** 3) / 256) * φ - ((3 * e2) / 8 + (3 * e2 ** 2) / 32 + (45 * e2 ** 3) / 1024) * Math.sin(2 * φ)
    + ((15 * e2 ** 2) / 256 + (45 * e2 ** 3) / 1024) * Math.sin(4 * φ) - ((35 * e2 ** 3) / 3072) * Math.sin(6 * φ));
  const x = k0 * N * (A + ((1 - T + C) * A ** 3) / 6 + ((5 - 18 * T + T ** 2 + 72 * C - 58 * ep2) * A ** 5) / 120) + 500000;
  const y = k0 * (M + N * Math.tan(φ) * (A ** 2 / 2 + ((5 - T + 9 * C + 4 * C ** 2) * A ** 4) / 24 + ((61 - 58 * T + T ** 2 + 600 * C - 330 * ep2) * A ** 6) / 720));
  return { x, y };
}
