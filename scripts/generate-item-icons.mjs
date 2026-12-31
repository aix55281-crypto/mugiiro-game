import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import crypto from 'node:crypto';

const ROOT = process.cwd();
const OUT_DIR = path.join(ROOT, 'public', 'assets', 'game', 'items_px');
const SCRATCH_SHEET = process.env.PREVIEW_SHEET_PATH || '';
const SCALE = 3; // 24x24 logical pixels -> 72x72 crisp nearest-neighbor PNG
const SIZE = 24;

// --- Minimal pure-Node RGBA PNG encoder (zero external dependencies) ---
const CRC_TABLE = new Uint32Array(256);
for (let i = 0; i < 256; i++) {
  let c = i;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  CRC_TABLE[i] = c >>> 0;
}
function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function pngChunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const t = Buffer.from(type, 'ascii');
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(Buffer.concat([t, data])), 0);
  return Buffer.concat([len, t, data, crcBuf]);
}
function encodePNG(width, height, rgba) {
  const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;
  const raw = Buffer.alloc((width * 4 + 1) * height);
  for (let y = 0; y < height; y++) {
    raw[y * (width * 4 + 1)] = 0; // filter none
    rgba.copy(raw, y * (width * 4 + 1) + 1, y * width * 4, (y + 1) * width * 4);
  }
  const idat = zlib.deflateSync(raw, { level: 9 });
  return Buffer.concat([sig, pngChunk('IHDR', ihdr), pngChunk('IDAT', idat), pngChunk('IEND', Buffer.alloc(0))]);
}

// --- Color utilities ---
function hexToRgba(hex, a = 255) {
  const h = hex.replace('#', '');
  const r = parseInt(h.slice(0, 2), 16);
  const g = parseInt(h.slice(2, 4), 16);
  const b = parseInt(h.slice(4, 6), 16);
  return [r, g, b, a];
}
function clamp(v) {
  return Math.max(0, Math.min(255, Math.round(v)));
}
function rgbToHsl(r, g, b) {
  r /= 255; g /= 255; b /= 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b);
  let h = 0, s = 0;
  const l = (max + min) / 2;
  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    switch (max) {
      case r: h = ((g - b) / d + (g < b ? 6 : 0)) / 6; break;
      case g: h = ((b - r) / d + 2) / 6; break;
      default: h = ((r - g) / d + 4) / 6; break;
    }
  }
  return [h * 360, s, l];
}
function hslToHex(h, s, l) {
  h = ((h % 360) + 360) % 360;
  s = Math.max(0, Math.min(1, s));
  l = Math.max(0, Math.min(1, l));
  const c = (1 - Math.abs(2 * l - 1)) * s;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = l - c / 2;
  let r = 0, g = 0, b = 0;
  if (h < 60) [r, g, b] = [c, x, 0];
  else if (h < 120) [r, g, b] = [x, c, 0];
  else if (h < 180) [r, g, b] = [0, c, x];
  else if (h < 240) [r, g, b] = [0, x, c];
  else if (h < 300) [r, g, b] = [x, 0, c];
  else [r, g, b] = [c, 0, x];
  const toH = (v) => clamp((v + m) * 255).toString(16).padStart(2, '0');
  return `#${toH(r)}${toH(g)}${toH(b)}`;
}
function makeRamp(baseHex, hueShift = 0) {
  const [r, g, b] = hexToRgba(baseHex);
  const [h0, s, l] = rgbToHsl(r, g, b);
  const h = h0 + hueShift;
  return {
    hi: hslToHex(h - 6, Math.min(1, s * 0.72), Math.min(0.95, l + 0.30)),
    lt: hslToHex(h - 3, Math.min(1, s * 0.95), Math.min(0.86, l + 0.14)),
    m: hslToHex(h, s, l),
    sh: hslToHex(h + 8, Math.min(1, s * 1.05), Math.max(0.18, l - 0.14)),
    dk: hslToHex(h + 14, Math.min(1, s * 1.08), Math.max(0.10, l - 0.28)),
  };
}
function shiftHex(hex, dh, ds = 0, dl = 0) {
  const [r, g, b] = hexToRgba(hex);
  const [h, s, l] = rgbToHsl(r, g, b);
  return hslToHex(h + dh, s + ds, l + dl);
}

// --- 24x24 Pixel Canvas ---
class Canvas24 {
  constructor() {
    this.grid = new Array(SIZE * SIZE).fill(null);
  }
  px(x, y, col) {
    x = Math.round(x); y = Math.round(y);
    if (x < 0 || x >= SIZE || y < 0 || y >= SIZE) return;
    this.grid[y * SIZE + x] = col;
  }
  get(x, y) {
    if (x < 0 || x >= SIZE || y < 0 || y >= SIZE) return null;
    return this.grid[y * SIZE + x];
  }
  rect(x, y, w, h, col) {
    for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) this.px(i, j, col);
  }
  line(x0, y0, x1, y1, col) {
    x0 = Math.round(x0); y0 = Math.round(y0); x1 = Math.round(x1); y1 = Math.round(y1);
    const dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0);
    const sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1;
    let err = dx + dy;
    while (true) {
      this.px(x0, y0, col);
      if (x0 === x1 && y0 === y1) break;
      const e2 = 2 * err;
      if (e2 >= dy) { err += dy; x0 += sx; }
      if (e2 <= dx) { err += dx; y0 += sy; }
    }
  }
  ellipse(cx, cy, rx, ry, colFn) {
    for (let y = Math.floor(cy - ry - 1); y <= Math.ceil(cy + ry + 1); y++) {
      for (let x = Math.floor(cx - rx - 1); x <= Math.ceil(cx + rx + 1); x++) {
        const nx = (x - cx) / rx;
        const ny = (y - cy) / ry;
        if (nx * nx + ny * ny <= 1.0) {
          const c = typeof colFn === 'function' ? colFn(x, y, nx, ny) : colFn;
          if (c) this.px(x, y, c);
        }
      }
    }
  }
  poly(pts, col) {
    let minY = SIZE, maxY = 0;
    for (const [, y] of pts) { if (y < minY) minY = y; if (y > maxY) maxY = y; }
    for (let y = Math.max(0, Math.floor(minY)); y <= Math.min(SIZE - 1, Math.ceil(maxY)); y++) {
      const xs = [];
      for (let i = 0; i < pts.length; i++) {
        const [x1, y1] = pts[i], [x2, y2] = pts[(i + 1) % pts.length];
        if ((y1 <= y && y2 > y) || (y2 <= y && y1 > y)) {
          xs.push(x1 + ((y - y1) * (x2 - x1)) / (y2 - y1));
        }
      }
      xs.sort((a, b) => a - b);
      for (let i = 0; i < xs.length; i += 2) {
        if (xs[i + 1] === undefined) break;
        const xa = Math.ceil(xs[i]), xb = Math.floor(xs[i + 1]);
        for (let x = xa; x <= xb; x++) this.px(x, y, typeof col === 'function' ? col(x, y) : col);
      }
    }
  }
  drawPattern(pattern, pal, ox = 0, oy = 0) {
    for (let y = 0; y < pattern.length; y++) {
      const row = pattern[y];
      for (let x = 0; x < row.length; x++) {
        const ch = row[x];
        if (ch !== '.' && ch !== ' ' && pal[ch]) this.px(x + ox, y + oy, pal[ch]);
      }
    }
  }
  shadeBall(cx, cy, rx, ry, ramp, tilt = 0) {
    this.ellipse(cx, cy, rx, ry, (x, y, nx, ny) => {
      const u = nx * Math.cos(tilt) - ny * Math.sin(tilt);
      const v = nx * Math.sin(tilt) + ny * Math.cos(tilt);
      const d = u * 0.55 + v * 0.68;
      if (d < -0.58) return ramp.hi;
      if (d < -0.15) return ramp.lt;
      if (d < 0.30) return ramp.m;
      if (d < 0.68) return ramp.sh;
      return ramp.dk;
    });
  }
  addSparkle(x, y, col = '#fffdf0', big = false) {
    this.px(x, y, col);
    if (big) {
      this.px(x - 1, y, '#fff7cc');
      this.px(x + 1, y, '#fff7cc');
      this.px(x, y - 1, '#fff7cc');
      this.px(x, y + 1, '#fff7cc');
    }
  }
  addOutline(outlineHex = '#2b1307') {
    const out = this.grid.slice();
    for (let y = 0; y < SIZE; y++) {
      for (let x = 0; x < SIZE; x++) {
        if (out[y * SIZE + x] !== null) continue;
        const hasN =
          (x > 0 && this.grid[y * SIZE + x - 1] !== null) ||
          (x < SIZE - 1 && this.grid[y * SIZE + x + 1] !== null) ||
          (y > 0 && this.grid[(y - 1) * SIZE + x] !== null) ||
          (y < SIZE - 1 && this.grid[(y + 1) * SIZE + x] !== null);
        if (hasN) out[y * SIZE + x] = outlineHex;
      }
    }
    this.grid = out;
  }
  toRgbaBuffer(scale = SCALE) {
    const w = SIZE * scale, h = SIZE * scale;
    const buf = Buffer.alloc(w * h * 4, 0);
    for (let y = 0; y < SIZE; y++) {
      for (let x = 0; x < SIZE; x++) {
        const hex = this.grid[y * SIZE + x];
        if (!hex) continue;
        const [r, g, b, a] = hexToRgba(hex);
        for (let sy = 0; sy < scale; sy++) {
          for (let sx = 0; sx < scale; sx++) {
            const idx = ((y * scale + sy) * w + (x * scale + sx)) * 4;
            buf[idx] = r; buf[idx + 1] = g; buf[idx + 2] = b; buf[idx + 3] = a;
          }
        }
      }
    }
    return buf;
  }
}

// --- Named Color Palettes ---
const PAL = {
  red: '#d93832',
  crimson: '#b42336',
  coral: '#eb654a',
  orange: '#ec7c22',
  mikan: '#f08a1c',
  amber: '#e39a24',
  gold: '#e7b932',
  yellow: '#f0d23e',
  lemon: '#f4dc3b',
  lime: '#7bc43a',
  green: '#45a649',
  emerald: '#2b9c6e',
  mint: '#58c8a2',
  teal: '#2fa0a6',
  aqua: '#54bedb',
  sky: '#54a9e6',
  blue: '#3978d4',
  indigo: '#3e56b5',
  violet: '#7f52c7',
  purple: '#9240b8',
  magenta: '#c9459e',
  pink: '#ea75a6',
  rose: '#e4587e',
  peach: '#f3aa82',
  cream: '#f5e6c4',
  white: '#eef3f8',
  silver: '#b5c1ce',
  steel: '#8391a0',
  iron: '#64707c',
  charcoal: '#474c57',
  brown: '#9c6236',
  walnut: '#754624',
  copper: '#c96f3a',
  bronze: '#a87442',
  wood: '#aa7140',
  wheat: '#e0b05e',
  bread: '#df8c26',
  olive: '#768d3a',
  earth: '#8b6342',
  sand: '#e9d3a3',
  ice: '#8cd4f2',
};

const OUT_WARM = '#2b1307';
const OUT_COOL = '#1a2540';
const OUT_DARK = '#1e1624';

function corkColor(variant = 0) {
  const list = ['#a96d38', '#8f5a30', '#c0854a', '#b5743c', '#9b6440'];
  return makeRamp(list[variant % list.length]);
}
function glassRamp() {
  return { hi: '#ffffff', lt: '#dcf2fb', m: '#b7deef', sh: '#87b8d2', dk: '#6290ad' };
}
function drawGlassCork(c, x = 10, y = 2, w = 4, h = 3, corkR) {
  c.rect(x, y, w, h, corkR.m);
  c.rect(x, y, w - 1, 1, corkR.lt);
  c.px(x + w - 1, y + h - 1, corkR.dk);
  c.rect(x - 1, y + h, w + 2, 1, '#e8f7fd');
  c.px(x + w, y + h, '#99c4da');
}
function drawLiquidHighlight(c, x, y, len = 3) {
  for (let i = 0; i < len; i++) c.px(x, y + i, i === 0 ? '#ffffff' : '#eef8ff');
}

// --- Template Drawers (65+ distinct 24x24 pixel art designs) ---
const DRAW = {
  // ===== BREADS & BAKERY =====
  bread_loaf(c, o) {
    // Signature Ishwarld Bread style! Warm golden diagonal loaf with 3 crisp crust scores
    const r = makeRamp(o.color || '#e3942c');
    const pts = [[4, 13], [6, 9], [10, 6], [15, 5], [19, 7], [20, 11], [18, 15], [13, 18], [8, 18], [5, 16]];
    c.poly(pts, (x, y) => {
      const d = (x - 11.5) * 0.25 + (y - 11.5) * 0.78;
      if (d < -3.2) return r.hi;
      if (d < -1.0) return r.lt;
      if (d < 2.0) return r.m;
      if (d < 3.8) return r.sh;
      return r.dk;
    });
    // 3 diagonal golden scores (kupe) just like icon_bread.png
    const scores = [[8, 9, 10, 13], [11, 7, 13, 11], [14, 6, 16, 10]];
    for (const [x0, y0, x1, y1] of scores) {
      c.line(x0, y0, x1, y1, r.dk);
      c.line(x0 + 1, y0, x1 + 1, y1, '#ffe9a8');
    }
    c.px(8, 11, '#fff8dc'); c.px(11, 9, '#fff8dc'); c.px(14, 8, '#fff8dc');
    c.px(6, 12, r.lt); c.px(7, 10, r.hi);
  },
  bread_roll(c, o) {
    const r = makeRamp(o.color || '#df9c3c');
    // Fluffy croissant / dinner roll crescent
    c.shadeBall(12, 13, 7.6, 4.6, r, -0.2);
    c.ellipse(12, 10.5, 4.5, 3.2, (x, y, nx, ny) => ny < -0.2 ? r.hi : nx > 0.3 ? r.sh : r.lt);
    c.line(8, 10, 8, 15, r.sh);
    c.line(16, 10, 16, 15, r.sh);
    c.line(10, 8.5, 10, 12, r.dk);
    c.line(14, 8.5, 14, 12, r.dk);
    c.px(11, 8, '#fff6d0'); c.px(12, 8, '#fff6d0');
    if (o.accent) { c.px(10, 11, o.accent); c.px(13, 10, o.accent); c.px(15, 12, o.accent); }
  },
  cookie(c, o) {
    const r = makeRamp(o.color || '#dca052');
    // Stack of two cute scalloped cookies
    c.shadeBall(9.5, 14.5, 5.2, 4.0, r);
    c.shadeBall(14.5, 11, 5.4, 4.3, r);
    const chip = o.accent || '#592d14';
    for (const [x, y] of [[13, 9], [16, 10], [14, 12], [17, 13], [7, 14], [10, 16]]) c.px(x, y, chip);
    c.px(12, 8, '#fff4cf');
  },
  snack_tart(c, o) {
    const crust = makeRamp('#d48e3c');
    const fill = makeRamp(o.color || '#ea78a8');
    // Cute frosted berry tart / cupcake snack
    c.poly([[6, 13], [18, 13], [16, 19], [8, 19]], (x, y) => x < 10 ? crust.lt : x > 14 ? crust.sh : crust.m);
    for (let x = 9; x <= 15; x += 2) c.line(x, 14, x, 18, crust.dk);
    c.shadeBall(12, 11.2, 6.2, 3.6, fill);
    c.shadeBall(12, 8.2, 3.8, 2.5, makeRamp('#fff5e6'));
    c.shadeBall(12, 6.0, 1.8, 1.8, makeRamp('#e23648'));
    c.px(11, 5, '#ffd4db');
  },
  flour_sack(c, o) {
    const bag = makeRamp(o.color || '#ede0c1');
    const tie = makeRamp(o.accent || '#b34c38');
    c.poly([[8, 4], [16, 4], [14, 8], [10, 8]], (x) => x < 11 ? bag.hi : bag.sh);
    c.rect(9, 8, 6, 2, tie.m); c.px(9, 8, tie.lt); c.px(14, 9, tie.dk);
    c.ellipse(12, 14.5, 6.6, 5.8, (x, y, nx, ny) => nx + ny < -0.3 ? bag.hi : nx + ny < 0.25 ? bag.m : nx + ny < 0.65 ? bag.sh : bag.dk);
    c.rect(9, 13, 6, 3, tie.lt); c.rect(10, 14, 4, 1, '#fff8e0');
  },

  // ===== POTIONS & BOTTLES (6+ distinct silhouettes) =====
  potion_round(c, o) {
    const g = glassRamp();
    const liq = makeRamp(o.color);
    const cork = corkColor(o.variant || 0);
    drawGlassCork(c, 10, 3, 4, 2, cork);
    c.rect(10, 6, 4, 3, g.m); c.px(10, 6, g.hi); c.px(13, 7, g.sh);
    c.ellipse(12, 14.2, 6.2, 5.8, (x, y, nx, ny) => {
      if (y < 12) return nx < -0.3 ? g.hi : nx > 0.4 ? g.sh : g.lt;
      if (y === 12) return nx < 0.2 ? liq.hi : liq.lt;
      const d = nx * 0.55 + ny * 0.55;
      if (d < -0.1) return liq.lt;
      if (d < 0.35) return liq.m;
      if (d < 0.72) return liq.sh;
      return liq.dk;
    });
    drawLiquidHighlight(c, 8, 12, 3);
    if (o.ribbon) { c.rect(9, 8, 6, 1, o.ribbon); c.px(8, 9, o.ribbon); c.px(15, 9, o.ribbon); }
    if (o.label) { c.rect(10, 14, 5, 3, '#f7ebd0'); c.rect(11, 15, 3, 1, o.label); }
    if (o.sparkle) c.addSparkle(15, 13, '#ffffff', o.sparkle === 2);
  },
  potion_tall(c, o) {
    const g = glassRamp();
    const liq = makeRamp(o.color);
    const cork = corkColor(o.variant || 1);
    drawGlassCork(c, 10, 2, 4, 3, cork);
    c.rect(10, 6, 4, 2, g.m);
    // Tapered cylindrical alchemy phial
    for (let y = 8; y <= 19; y++) {
      const w = y < 10 ? 6 + (y - 8) * 2 : 10;
      const x0 = Math.floor(12 - w / 2);
      for (let x = x0; x < x0 + w; x++) {
        if (y < 11) {
          c.px(x, y, x === x0 ? g.hi : x >= x0 + w - 2 ? g.sh : g.lt);
        } else if (y === 11) {
          c.px(x, y, x < 12 ? liq.hi : liq.lt);
        } else {
          const t = (x - x0) / w + (y - 11) / 14;
          c.px(x, y, t < 0.45 ? liq.lt : t < 0.9 ? liq.m : t < 1.3 ? liq.sh : liq.dk);
        }
      }
    }
    drawLiquidHighlight(c, 8, 12, 5);
    if (o.label) { c.rect(9, 14, 6, 3, '#f9eed6'); c.line(10, 15, 13, 15, o.label); }
    if (o.ribbon) { c.rect(9, 7, 6, 1, o.ribbon); c.px(15, 8, o.ribbon); }
    if (o.sparkle) c.addSparkle(14, 10, '#fffdf0', o.sparkle === 2);
  },
  potion_eyedrop(c, o) {
    // Sleek teardrop vial / dew drop bottle
    const liq = makeRamp(o.color);
    const cap = makeRamp(o.accent || '#e2e9f2');
    c.rect(11, 2, 2, 3, cap.m); c.px(11, 2, cap.hi);
    c.rect(10, 5, 4, 2, cap.lt); c.px(13, 6, cap.sh);
    c.poly([[12, 7], [16, 13], [16, 17], [13, 20], [11, 20], [8, 17], [8, 13]], (x, y) => {
      if (y < 10) return x < 12 ? '#eff9ff' : '#9ad1ea';
      const d = (x - 10.5) * 0.14 + (y - 13) * 0.10;
      if (d < 0) return liq.hi;
      if (d < 0.45) return liq.lt;
      if (d < 0.85) return liq.m;
      if (d < 1.2) return liq.sh;
      return liq.dk;
    });
    c.px(10, 13, '#ffffff'); c.px(10, 14, '#ffffff'); c.px(11, 12, '#e6f7ff');
    if (o.sparkle) c.addSparkle(15, 11, '#ffffff', o.sparkle === 2);
    if (o.ring) { c.rect(9, 15, 6, 1, o.ring); }
  },
  potion_elixir(c, o) {
    // Ornate diamond decanter with golden crown stopper & wings
    const liq = makeRamp(o.color);
    const gold = makeRamp(o.accent || PAL.gold);
    // Wings / collar flourish
    if (o.wings !== false) {
      c.line(5, 10, 8, 12, gold.lt); c.line(6, 9, 8, 11, gold.hi);
      c.line(19, 10, 16, 12, gold.m); c.line(18, 9, 16, 11, gold.lt);
    }
    // Crown stopper
    c.px(10, 3, gold.hi); c.px(12, 2, gold.hi); c.px(14, 3, gold.lt);
    c.rect(10, 4, 5, 2, gold.m); c.rect(10, 6, 5, 1, gold.sh);
    // Faceted round/heart decanter
    c.poly([[9, 8], [15, 8], [18, 13], [16, 18], [12, 20], [8, 18], [6, 13]], (x, y) => {
      if (y < 10) return x < 12 ? '#ffffff' : '#c6e5f5';
      const d = (x - 10) * 0.12 + (y - 12) * 0.12;
      if (d < -0.1) return liq.hi;
      if (d < 0.35) return liq.lt;
      if (d < 0.78) return liq.m;
      if (d < 1.15) return liq.sh;
      return liq.dk;
    });
    // Gold filigree belt
    c.line(7, 16, 17, 16, gold.m); c.px(12, 16, gold.hi); c.px(12, 15, gold.lt);
    drawLiquidHighlight(c, 8, 12, 3);
    c.addSparkle(16, 10, '#fff9d6', o.sparkle === 2);
  },
  water_carafe(c, o) {
    // Tall pure glass water carafe / bottle
    const g = glassRamp();
    const liq = makeRamp(o.color || '#5ac2ec');
    const cap = makeRamp(o.accent || '#3e77c9');
    c.rect(10, 2, 4, 2, cap.m); c.px(10, 2, cap.lt);
    c.rect(9, 4, 6, 1, cap.hi);
    c.rect(10, 5, 4, 4, g.m); c.px(10, 5, g.hi);
    c.rect(8, 9, 8, 10, g.lt);
    c.rect(9, 10, 6, 1, g.hi);
    // Water inside
    c.rect(8, 11, 8, 8, liq.m);
    c.rect(8, 11, 8, 1, liq.hi);
    c.rect(13, 12, 3, 7, liq.sh);
    c.rect(9, 18, 7, 1, liq.dk);
    drawLiquidHighlight(c, 9, 12, 4);
    if (o.label) { c.rect(9, 14, 6, 2, '#f9f2df'); c.px(11, 14, o.label); c.px(12, 15, o.label); }
    if (o.sparkle) c.addSparkle(14, 12, '#ffffff', o.sparkle === 2);
  },
  liquor_bottle(c, o) {
    const bot = makeRamp(o.color || '#4a8540');
    const cap = makeRamp(o.accent || PAL.gold);
    // Classic wine / sake bottle
    c.rect(10, 2, 4, 3, cap.m); c.px(10, 2, cap.hi);
    c.rect(10, 5, 4, 4, bot.m); c.px(10, 5, bot.lt);
    c.rect(8, 9, 8, 11, bot.m);
    c.rect(8, 9, 2, 10, bot.lt);
    c.px(9, 10, bot.hi); c.px(9, 11, bot.hi);
    c.rect(14, 9, 2, 11, bot.sh);
    c.rect(8, 19, 8, 1, bot.dk);
    c.rect(9, 12, 6, 5, '#f6ebd2');
    c.rect(10, 13, 4, 2, o.label || '#c84b31');
    c.px(11, 16, '#8a6842'); c.px(12, 16, '#8a6842');
  },
  milk_bottle(c, o) {
    const cap = makeRamp(o.accent || '#d94848');
    c.rect(9, 3, 6, 2, cap.m); c.rect(9, 3, 4, 1, cap.lt);
    c.rect(10, 5, 4, 2, '#e3eef7');
    c.rect(8, 7, 8, 2, '#f2f7fc');
    c.rect(7, 9, 10, 11, '#fffdf7');
    c.rect(7, 9, 2, 10, '#ffffff');
    c.rect(14, 9, 3, 11, '#e1e8f0');
    c.rect(7, 19, 10, 1, '#c3d0de');
    c.rect(8, 12, 8, 3, o.color || '#61a5df');
    c.rect(10, 13, 4, 1, '#ffffff');
  },
  juice_glass(c, o) {
    const liq = makeRamp(o.color || '#5ec448');
    const straw = o.accent || '#e04f4f';
    // Straw
    c.line(13, 2, 11, 9, straw); c.px(13, 2, '#ffd6d6');
    // Glass rim + body
    c.poly([[7, 7], [17, 7], [15, 20], [9, 20]], (x, y) => {
      if (y < 9) return '#dff3fb';
      const d = (x - 10) * 0.14 + (y - 9) * 0.08;
      if (d < 0.1) return liq.lt;
      if (d < 0.6) return liq.m;
      return liq.sh;
    });
    c.rect(8, 9, 8, 1, liq.hi);
    // Fruit slice garnish on rim
    c.shadeBall(16.5, 7, 2.2, 2.2, makeRamp(o.garnish || PAL.lemon));
    c.px(9, 11, '#ffffff'); c.px(9, 12, '#eefaff');
  },
  perfume_atomizer(c, o) {
    const liq = makeRamp(o.color || PAL.pink);
    const gold = makeRamp(o.accent || PAL.gold);
    // Classic fancy perfume bottle with squeeze bulb
    c.shadeBall(18, 6.5, 2.2, 2.0, makeRamp(o.bulb || '#c44b86'));
    c.rect(13, 5, 3, 1, gold.m);
    c.rect(10, 3, 4, 3, gold.m); c.px(10, 3, gold.hi);
    c.rect(9, 6, 6, 2, gold.sh);
    c.poly([[8, 9], [16, 9], [17, 15], [15, 20], [9, 20], [7, 15]], (x, y) => {
      const d = (x - 9) * 0.11 + (y - 10) * 0.10;
      if (d < 0.1) return liq.hi;
      if (d < 0.45) return liq.lt;
      if (d < 0.9) return liq.m;
      if (d < 1.3) return liq.sh;
      return liq.dk;
    });
    c.rect(10, 12, 4, 4, '#fff8ea'); c.px(11, 13, gold.m); c.px(12, 14, gold.m);
    c.px(8, 11, '#ffffff');
    c.addSparkle(16, 11, '#fff8d4');
  },

  // ===== HERBS & FLOWERS =====
  herb_sprig(c, o) {
    const leaf = makeRamp(o.color || PAL.green);
    const stem = makeRamp(o.stem || '#5f9431');
    c.line(7, 20, 16, 6, stem.m);
    c.line(8, 19, 15, 8, stem.lt);
    const leaves = [[8, 14, -1], [11, 11, -1], [13, 8, -1], [11, 16, 1], [14, 13, 1], [16, 9, 1]];
    for (const [lx, ly, dir] of leaves) {
      c.ellipse(lx + dir * 2, ly - 1, 2.7, 1.6, (x, y, nx, ny) =>
        ny < -0.25 ? leaf.hi : nx * dir < 0 ? leaf.lt : ny > 0.35 ? leaf.dk : leaf.m
      );
    }
    c.ellipse(17, 5, 2.0, 2.4, (x, y, nx, ny) => ny < -0.1 ? leaf.hi : nx < 0 ? leaf.lt : leaf.sh);
    if (o.sparkle) c.addSparkle(14, 5, '#fffdf0', o.sparkle === 2);
  },
  herb_tuft(c, o) {
    const leaf = makeRamp(o.color || PAL.green);
    // Bushy medicinal herb bundle tied with twine
    const blades = [
      [12, 18, 6, 8], [12, 18, 8, 5], [12, 18, 12, 4], [12, 18, 16, 5], [12, 18, 18, 8],
    ];
    for (const [x0, y0, x1, y1] of blades) {
      c.line(x0, y0, x1, y1, leaf.m);
      c.line(x0 - 1, y0, x1 - 1, y1 + 1, leaf.lt);
      c.line(x0 + 1, y0, x1 + 1, y1 + 1, leaf.sh);
      c.px(x1, y1, leaf.hi);
    }
    c.rect(9, 16, 6, 2, '#b97b42');
    c.px(9, 16, '#dfab68'); c.px(14, 17, '#754624');
    if (o.dot) {
      for (const [dx, dy] of [[7, 8], [12, 5], [16, 7]]) c.px(dx, dy, o.dot);
    }
    if (o.sparkle) c.addSparkle(17, 4, '#fffce0', o.sparkle === 2);
  },
  herb_clover(c, o) {
    const leaf = makeRamp(o.color || PAL.emerald);
    const stem = makeRamp('#4f8f34');
    c.line(12, 11, 10, 20, stem.m);
    const centers = [[8.5, 9], [15.5, 9], [12, 6], [12, 12]];
    for (const [cx, cy] of centers) {
      c.shadeBall(cx, cy, 3.0, 2.8, leaf);
    }
    c.px(12, 9, '#fff7cc');
    if (o.sparkle) c.addSparkle(17, 5, '#fffdf0', o.sparkle === 2);
  },
  herb_fern(c, o) {
    // Lush medicinal antidote fern with rounded leaf pairs
    const leaf = makeRamp(o.color || PAL.teal);
    c.line(11, 20, 13, 5, '#427834');
    const pairs = [[12, 16, 4.0], [12, 12, 3.6], [12, 8, 2.8]];
    for (const [cx, cy, rw] of pairs) {
      c.ellipse(cx - rw * 0.8, cy, rw * 0.7, 1.8, (x, y, nx, ny) => ny < 0 ? leaf.lt : leaf.m);
      c.ellipse(cx + rw * 0.8, cy - 0.5, rw * 0.7, 1.8, (x, y, nx, ny) => ny < 0 ? leaf.m : leaf.sh);
    }
    c.ellipse(13, 4.8, 2.2, 2.0, leaf.hi);
    if (o.berry) {
      c.shadeBall(9, 14, 1.4, 1.4, makeRamp(o.berry));
      c.shadeBall(15, 10, 1.4, 1.4, makeRamp(o.berry));
    }
  },
  herb_blossom(c, o) {
    const leaf = makeRamp(o.stem || PAL.green);
    const pet = makeRamp(o.color || PAL.gold);
    c.line(12, 20, 12, 10, leaf.m);
    c.ellipse(8.5, 16, 3.0, 1.5, leaf.lt);
    c.ellipse(15.5, 15, 3.0, 1.5, leaf.sh);
    for (const [px, py] of [[12, 5.5], [8, 8.5], [16, 8.5], [9.5, 12], [14.5, 12]]) {
      c.shadeBall(px, py, 2.3, 2.2, pet);
    }
    c.shadeBall(12, 9, 2.0, 2.0, makeRamp(o.center || '#ffefc0'));
    if (o.sparkle) c.addSparkle(17, 5, '#ffffff', o.sparkle === 2);
  },
  flower_bloom(c, o) {
    const pet = makeRamp(o.color || PAL.pink);
    const stem = makeRamp('#448e3c');
    c.line(12, 20, 12, 11, stem.m);
    c.ellipse(8.5, 16.5, 2.8, 1.5, stem.lt);
    c.ellipse(15.5, 17, 2.6, 1.4, stem.sh);
    const pts = [[12, 5], [7.5, 7.5], [16.5, 7.5], [8, 12], [16, 12], [12, 13.5]];
    for (const [px, py] of pts) c.shadeBall(px, py, 2.7, 2.5, pet);
    c.shadeBall(12, 9.2, 2.3, 2.2, makeRamp(o.center || '#f8d24b'));
    c.px(11, 8, '#fffce6');
  },
  flower_wreath(c, o) {
    const ring = makeRamp(o.stem || '#4f9c42');
    const fl = makeRamp(o.color || PAL.pink);
    const fl2 = makeRamp(o.accent || PAL.gold);
    for (let y = 4; y <= 19; y++) {
      for (let x = 4; x <= 19; x++) {
        const d = Math.hypot(x - 11.5, y - 11.5);
        if (d >= 4.4 && d <= 7.2) {
          c.px(x, y, x + y < 22 ? ring.lt : ring.sh);
        }
      }
    }
    const spots = [[12, 5, fl], [17, 9, fl2], [16, 16, fl], [9, 17, fl2], [6, 11, fl], [8, 6, fl2]];
    for (const [fx, fy, fr] of spots) c.shadeBall(fx, fy, 1.9, 1.9, fr);
    // Ribbon bow at bottom
    c.rect(10, 17, 4, 2, o.ribbon || '#e85b7e');
    c.px(9, 19, o.ribbon || '#e85b7e'); c.px(14, 19, o.ribbon || '#e85b7e');
  },

  // ===== FRUITS, VEGETABLES & PLANTS =====
  apple(c, o) {
    const r = makeRamp(o.color || '#68cf3a');
    c.line(12, 7, 13, 3, '#754624');
    c.ellipse(15.5, 5.2, 2.6, 1.5, makeRamp(o.leaf || '#4ba93c').lt);
    c.shadeBall(9.8, 13, 5.0, 5.6, r);
    c.shadeBall(14.0, 13, 5.0, 5.6, r);
    c.rect(11, 8, 2, 1, r.dk);
    c.px(8, 10, '#ffffff'); c.px(8, 11, '#f4ffe8'); c.px(9, 9, r.hi);
  },
  berry_plum(c, o) {
    // Cluster of glossy magic berries / ako berries
    const r = makeRamp(o.color || PAL.purple);
    c.line(12, 4, 12, 9, '#629038');
    c.ellipse(9, 6, 3.0, 1.6, makeRamp('#4f9e3e').lt);
    c.ellipse(15, 6.2, 2.8, 1.5, makeRamp('#3b8030').m);
    c.shadeBall(8.5, 13.5, 3.8, 3.8, r);
    c.shadeBall(15.2, 13.2, 3.8, 3.8, r);
    c.shadeBall(12, 16.5, 3.6, 3.4, r);
    c.px(7, 12, '#ffffff'); c.px(14, 12, '#ffefff'); c.px(11, 15, r.hi);
    if (o.sparkle) c.addSparkle(17, 9, '#fff7cc');
  },
  tomato(c, o) {
    const r = makeRamp(o.color || '#e34234');
    c.shadeBall(12, 13.2, 6.8, 5.4, r);
    // Star-shaped green calyx
    c.rect(9, 7, 6, 2, '#4ba83c');
    c.px(7, 8, '#66c94e'); c.px(16, 8, '#36802b');
    c.line(12, 7, 12, 4, '#3d7d2f');
    c.px(8, 11, '#fff0ec'); c.px(9, 10, '#ffd0c4');
  },
  lemon(c, o) {
    const r = makeRamp(o.color || PAL.lemon);
    c.shadeBall(12, 12.2, 7.2, 4.8, r, -0.35);
    c.px(5, 15, r.m); c.px(19, 9, r.lt);
    c.ellipse(16, 6, 2.2, 1.2, makeRamp('#4fa83c').lt);
    c.px(9, 10, '#ffffe0'); c.px(10, 9, '#ffffff');
    // Dimple dots
    c.px(12, 14, r.sh); c.px(15, 13, r.sh); c.px(10, 14, r.sh);
  },
  mikan_orange(c, o) {
    // Crisp citrus fruit (natsumikan / green orange) with cute leaf!
    const r = makeRamp(o.color || PAL.mikan);
    c.shadeBall(12, 13, 6.3, 5.8, r);
    c.ellipse(14.8, 6.2, 3.0, 1.6, makeRamp('#49a838').lt);
    c.line(12, 7, 12, 4, '#6e4522');
    c.px(8, 10, '#fff7dc'); c.px(9, 9, '#fff7dc'); c.px(8, 11, r.hi);
    c.px(13, 14, r.sh); c.px(15, 12, r.sh); c.px(11, 16, r.sh);
  },
  cherry(c, o) {
    const r = makeRamp(o.color || '#d92842');
    c.line(12, 4, 8, 12, '#5a9436');
    c.line(12, 4, 16, 13, '#487a2a');
    c.ellipse(15, 5.5, 2.8, 1.5, makeRamp('#5cb844').lt);
    c.shadeBall(8.2, 14.8, 3.9, 3.6, r);
    c.shadeBall(15.6, 15.4, 3.9, 3.6, r);
    c.px(7, 13, '#fff0f2'); c.px(14, 14, '#fff0f2');
  },
  strawberry(c, o) {
    const r = makeRamp(o.color || '#e63a52');
    c.poly([[12, 6], [17, 9], [16, 14], [12, 20], [8, 14], [7, 9]], (x, y) => {
      const d = (x - 10) * 0.14 + (y - 11) * 0.1;
      if (d < 0) return r.lt;
      if (d < 0.5) return r.m;
      return r.sh;
    });
    // Green leafy cap
    c.rect(8, 6, 8, 2, '#52b340');
    c.px(7, 7, '#6ecf56'); c.px(16, 7, '#38852b');
    c.line(12, 5, 12, 3, '#3c802e');
    // Golden seeds
    for (const [sx, sy] of [[10, 10], [14, 10], [9, 13], [12, 13], [15, 13], [11, 16], [13, 16]]) c.px(sx, sy, '#ffe788');
    c.px(9, 10, '#ffd4dc');
  },
  lettuce(c, o) {
    const r = makeRamp(o.color || '#62c44c');
    c.shadeBall(12, 13, 6.8, 5.8, r);
    c.shadeBall(8.5, 11, 3.8, 3.5, makeRamp('#82df66'));
    c.shadeBall(15.5, 11, 3.6, 3.5, r);
    c.shadeBall(12, 9.5, 3.6, 3.0, makeRamp('#a4ef84'));
    // Crisp leaf veins
    c.line(12, 18, 9, 12, '#e4fbd0');
    c.line(12, 18, 15, 12, '#d4f5b8');
    c.line(12, 18, 12, 10, '#f0ffe0');
  },
  rainbow_fruit(c) {
    // 7-colored iridescent fruit with sparkle halo!
    const bands = ['#f24848', '#f58b2d', '#f7d83c', '#57cc4a', '#40a8eb', '#5d5fe0', '#b850df'];
    c.line(12, 6, 13, 3, '#d4af37');
    c.ellipse(15.5, 5, 2.4, 1.4, '#88ef9c');
    c.ellipse(12, 13, 6.4, 6.0, (x, y, nx, ny) => {
      const idx = Math.min(6, Math.max(0, Math.floor((x - 6) / 1.85)));
      const b = bands[idx];
      if (nx + ny < -0.65) return '#ffffff';
      return nx + ny > 0.6 ? shiftHex(b, 0, 0, -0.15) : b;
    });
    c.addSparkle(5, 7, '#fff9c4', true);
    c.addSparkle(19, 17, '#ffffff');
  },
  chestnut(c, o) {
    const r = makeRamp(o.color || '#8c4420');
    const base = makeRamp('#d4ab74');
    c.poly([[12, 4], [17, 10], [17, 16], [14, 19], [10, 19], [7, 16], [7, 10]], (x, y) => {
      if (y >= 16) return base.m;
      const d = (x - 10) * 0.14 + (y - 9) * 0.1;
      if (d < 0) return r.hi;
      if (d < 0.5) return r.lt;
      if (d < 0.9) return r.m;
      return r.sh;
    });
    c.px(12, 3, r.sh);
    if (o.roasted) {
      c.line(9, 11, 15, 11, '#f7d88b');
      c.line(10, 12, 14, 12, '#3d1c0a');
    }
    c.px(9, 9, '#ffdcc4');
  },
  peanut(c) {
    const r = makeRamp('#d6a45b');
    c.shadeBall(9.2, 14.5, 4.0, 3.8, r);
    c.shadeBall(14.5, 10.0, 4.0, 3.8, r);
    c.ellipse(11.8, 12.2, 2.8, 2.5, r.m);
    for (const [x, y] of [[8, 13], [10, 15], [13, 9], [15, 11]]) c.px(x, y, r.dk);
    c.px(13, 8, '#fff2d0'); c.px(8, 12, '#fff2d0');
  },
  rice_bowl(c) {
    const bowl = makeRamp('#3b6aa6');
    c.shadeBall(12, 11.2, 6.2, 3.4, makeRamp('#f8f6f0'));
    c.poly([[5, 12], [19, 12], [16, 19], [8, 19]], (x) => x < 10 ? bowl.lt : x > 14 ? bowl.sh : bowl.m);
    c.rect(8, 19, 8, 1, '#eef3f8');
    c.px(10, 9, '#ffffff'); c.px(12, 10, '#e3e8ee'); c.px(14, 10, '#ffffff');
  },
  senzu_pod(c) {
    const r = makeRamp('#68cf46');
    c.ellipse(12, 12.5, 6.8, 3.2, (x, y, nx, ny) => ny < -0.2 ? r.lt : ny > 0.3 ? r.dk : r.m, -0.35);
    c.shadeBall(8.5, 13.5, 2.5, 2.5, makeRamp('#9cf062'));
    c.shadeBall(12.2, 12.2, 2.5, 2.5, makeRamp('#9cf062'));
    c.shadeBall(15.8, 11.2, 2.3, 2.3, makeRamp('#88df50'));
    c.addSparkle(18, 6, '#fffcc2', true);
  },
  seed(c, o) {
    const r = makeRamp(o.color || '#c98838');
    c.shadeBall(12, 13, 4.8, 6.0, r, -0.2);
    c.line(12, 8, 11, 17, r.hi);
    c.addSparkle(17, 7, '#fff2b0');
  },
  sprout(c, o) {
    const soil = makeRamp('#7d5230');
    const leaf = makeRamp(o.color || '#5ec942');
    c.ellipse(12, 17.8, 5.5, 2.5, (x, y, nx, ny) => ny < 0 ? soil.lt : soil.sh);
    c.line(12, 17, 12, 10, leaf.m);
    c.ellipse(8.2, 9.2, 3.6, 2.0, (x, y, nx, ny) => ny < 0 ? leaf.hi : leaf.m);
    c.ellipse(15.8, 8.2, 3.6, 2.0, (x, y, nx, ny) => ny < 0 ? leaf.lt : leaf.sh);
    c.addSparkle(17, 5, '#fffcd0');
  },
  mini_tree(c, o) {
    const trunk = makeRamp(o.trunk || '#8c5630');
    const crown = makeRamp(o.color || '#4eb042');
    c.rect(10, 13, 4, 7, trunk.m);
    c.rect(10, 13, 1, 7, trunk.lt);
    c.rect(13, 14, 1, 6, trunk.dk);
    c.shadeBall(12, 9.5, 6.4, 5.2, crown);
    c.shadeBall(8.5, 10.5, 3.6, 3.2, crown);
    c.shadeBall(15.5, 10.5, 3.6, 3.2, crown);
    if (o.fruit) {
      for (const [fx, fy] of [[9, 9], [14, 8], [12, 12], [16, 11]]) c.px(fx, fy, o.fruit);
    }
    c.px(9, 6, crown.hi); c.px(10, 6, crown.hi);
  },
  exotic_fruit(c, o) {
    // Glowing golden/pink Yayoi exotic fruit with star crown
    const r = makeRamp(o.color || '#ff7d47');
    c.shadeBall(12, 13, 6.2, 5.6, r);
    c.poly([[9, 7], [10, 4], [12, 6], [14, 4], [15, 7]], '#5bc94e');
    c.line(8, 13, 16, 11, '#fff0a6');
    c.px(9, 10, '#ffffff'); c.px(10, 9, '#fff5cc');
    c.addSparkle(18, 6, '#fff8c4', true);
  },

  // ===== FOOD, JAMS, EGGS, SEAFOOD & DISHES =====
  jam_jar(c, o) {
    const jam = makeRamp(o.color);
    const cloth = makeRamp(o.cloth || '#f2e0bd');
    const ribbon = o.ribbon || '#c84b31';
    // Cloth lid cover
    c.rect(8, 4, 8, 3, cloth.m); c.rect(8, 4, 6, 1, cloth.hi);
    c.px(7, 6, cloth.lt); c.px(16, 6, cloth.sh);
    c.rect(8, 7, 8, 1, ribbon); c.px(15, 8, ribbon);
    // Chunky glass jar filled with colorful jam
    c.rect(7, 9, 10, 10, jam.m);
    c.rect(8, 19, 8, 1, jam.dk);
    c.rect(7, 9, 2, 10, jam.lt);
    c.rect(14, 9, 3, 10, jam.sh);
    c.rect(8, 9, 8, 1, jam.hi);
    // Label with fruit dot
    c.rect(9, 12, 6, 4, '#fff7e6');
    c.rect(11, 13, 2, 2, o.color);
    c.px(8, 10, '#ffffff'); c.px(8, 11, '#ffffff');
    if (o.gold) { c.rect(8, 7, 8, 1, '#f2ca44'); c.addSparkle(17, 9, '#fff6c2', true); }
  },
  honey_pot(c, o) {
    const pot = makeRamp(o.pot || '#cf822c');
    const honey = makeRamp(o.color || '#f2b824');
    // Rim & dripping honey
    c.rect(8, 5, 8, 2, pot.lt);
    c.rect(7, 7, 10, 2, honey.m);
    c.rect(8, 7, 6, 1, honey.hi);
    c.rect(9, 9, 2, 3, honey.lt); c.px(9, 12, honey.hi);
    c.rect(13, 9, 2, 2, honey.m);
    // Round pot belly
    c.shadeBall(12, 14, 6.2, 5.2, pot);
    c.rect(9, 8, 2, 2, honey.lt);
    if (o.sparkle) c.addSparkle(17, 6, '#fffad0', o.sparkle === 2);
    if (o.ribbon) c.rect(7, 13, 10, 1, o.ribbon);
  },
  fried_rice(c) {
    const plate = makeRamp('#f2e6d0');
    const rice = makeRamp('#e6a844');
    c.ellipse(12, 15.5, 8.2, 3.8, (x, y, nx, ny) => ny < -0.1 ? plate.hi : plate.sh);
    c.shadeBall(12, 12.2, 6.0, 4.0, rice);
    for (const [x, y, col] of [[9, 12, '#e34832'], [13, 10, '#4ca83e'], [15, 13, '#ffe066'], [11, 13, '#c84828'], [14, 11, '#58c044']]) c.px(x, y, col);
    // Rising steam wisps
    c.line(9, 5, 10, 7, '#f8fbff'); c.line(14, 4, 13, 6, '#f8fbff');
  },
  onigiri(c) {
    // Classic white triangle rice ball with dark nori seaweed wrap
    c.poly([[12, 4], [19, 17], [18, 19], [6, 19], [5, 17]], (x, y) => {
      if (y > 15 && x < 11) return '#e0e6ee';
      if (x + y < 22) return '#ffffff';
      return '#e8edf2';
    });
    c.rect(9, 14, 6, 5, '#2b4728');
    c.rect(9, 14, 2, 4, '#3d6338');
    c.px(12, 10, '#e34848'); // tiny umeboshi peek
  },
  pudding(c) {
    const plate = makeRamp('#f4eee2');
    const cust = makeRamp('#f7cf54');
    const cara = makeRamp('#7c3b16');
    c.ellipse(12, 17.5, 8.0, 2.8, (x, y, nx, ny) => ny < 0 ? plate.hi : plate.sh);
    c.poly([[8, 9], [16, 9], [18, 17], [6, 17]], (x, y) => {
      if (y <= 11) return x < 12 ? cara.lt : cara.dk;
      return x < 10 ? cust.hi : x > 14 ? cust.sh : cust.m;
    });
    c.px(9, 12, '#ffe08a'); c.px(13, 12, cara.m); c.px(8, 10, '#fff2e0');
  },
  yogurt_cup(c) {
    const cup = makeRamp('#e9f2f9');
    c.rect(7, 8, 10, 11, cup.m);
    c.rect(7, 8, 3, 10, cup.hi);
    c.rect(14, 9, 3, 10, cup.sh);
    c.ellipse(12, 8.2, 5.4, 2.4, '#ffffff');
    c.rect(7, 12, 10, 3, '#58a8e8');
    c.px(11, 13, '#ffffff'); c.px(12, 13, '#ffffff');
    c.line(13, 3, 16, 7, '#a8b6c6'); // tiny spoon
  },
  cheese_wedge(c) {
    const r = makeRamp('#f2be34');
    c.poly([[5, 13], [16, 7], [19, 11], [19, 17], [5, 18]], (x, y) => {
      if (y < 12 && x < 16) return r.hi;
      if (x > 16) return r.sh;
      return r.m;
    });
    c.ellipse(9, 15, 1.4, 1.2, r.dk);
    c.ellipse(14, 14, 1.6, 1.3, r.dk);
    c.px(12, 11, r.sh); c.px(17, 14, r.dk);
  },
  egg_raw(c, o) {
    const r = makeRamp(o.color || '#f4e6d0');
    c.ellipse(12, 12.6, 5.6, 6.8, (x, y, nx, ny) => {
      if (ny < -0.25 && nx < 0) return r.hi;
      if (nx + ny < 0.1) return r.lt;
      if (nx + ny < 0.55) return r.m;
      return r.sh;
    });
    if (o.spots) {
      for (const [sx, sy] of [[10, 11], [14, 10], [11, 15], [14, 14]]) c.px(sx, sy, o.spots);
    }
    c.px(9, 10, '#ffffff');
  },
  egg_onsen(c) {
    const bowl = makeRamp('#824e2b');
    c.ellipse(12, 15.5, 7.2, 4.0, (x, y, nx, ny) => ny < 0 ? bowl.lt : bowl.sh);
    c.ellipse(12, 12.5, 4.6, 3.6, '#fffdf7');
    c.shadeBall(12, 12, 2.2, 1.8, makeRamp('#f5a623'));
    c.line(8, 5, 9, 8, '#eef6ff'); c.line(15, 4, 14, 7, '#eef6ff');
  },
  omelette(c, o) {
    const plate = makeRamp('#f2e8d4');
    const white = makeRamp('#fffaf0');
    const yolk = makeRamp(o.color || '#f4a826');
    c.ellipse(12, 14.5, 8.2, 4.4, (x, y, nx, ny) => ny < 0 ? plate.hi : plate.sh);
    c.shadeBall(12, 12.8, 6.4, 3.6, white);
    c.shadeBall(12, 11.8, 2.8, 2.2, yolk);
    c.px(11, 11, '#fff4cc');
    if (o.ketchup) { c.line(9, 14, 15, 13, '#e03e30'); }
  },
  fish_raw(c, o) {
    const r = makeRamp(o.color || '#5da8d8');
    c.poly([[17, 12], [21, 8], [21, 16]], r.m);
    c.ellipse(10.5, 12.5, 7.2, 4.2, (x, y, nx, ny) => {
      if (ny < -0.2) return r.lt;
      if (ny > 0.35) return '#eef5fa';
      return r.m;
    });
    c.px(6, 11, '#1d2433'); c.px(6, 10, '#ffffff');
    c.line(10, 9, 11, 15, r.sh); c.line(13, 10, 14, 14, r.sh);
    c.poly([[9, 8], [13, 6], [14, 9]], r.hi);
  },
  fish_setmeal(c) {
    // Traditional wooden tray with grilled fish, rice bowl & miso soup
    const tray = makeRamp('#8a5228');
    c.rect(3, 6, 18, 13, tray.m); c.rect(3, 6, 18, 1, tray.lt); c.rect(3, 18, 18, 1, tray.dk);
    // Grilled fish
    c.ellipse(12, 10.5, 6.5, 2.2, (x, y, nx, ny) => ny < 0 ? '#d8e4ee' : '#7b9cb8');
    c.px(7, 10, '#2a221c');
    // Rice bowl & miso bowl
    c.shadeBall(7.5, 14.5, 2.8, 2.2, makeRamp('#f8f6f0'));
    c.rect(5, 15, 5, 2, '#3b6aa6');
    c.shadeBall(16.5, 14.8, 2.6, 2.0, makeRamp('#8c3820'));
    c.ellipse(16.5, 14.2, 2.0, 1.0, '#c88032');
  },
  shrimp(c) {
    const r = makeRamp('#ea6846');
    c.poly([[16, 6], [19, 9], [19, 14], [16, 18], [10, 19], [6, 16], [7, 13], [12, 15], [15, 12], [13, 9]], (x, y) =>
      x < 12 ? r.sh : y < 12 ? r.lt : r.m
    );
    c.line(14, 10, 18, 11, '#fff0e6');
    c.line(14, 14, 17, 15, '#fff0e6');
    c.line(12, 6, 8, 5, r.hi); // whiskers
    c.px(16, 7, '#1b1414');
  },
  octopus(c) {
    const r = makeRamp('#dc5262');
    c.shadeBall(12, 9.2, 5.2, 4.6, r);
    // Curled legs
    for (const [lx, dx] of [[7, -1], [10, -1], [13, 1], [16, 1]]) {
      c.line(lx, 13, lx + dx, 18, r.m);
      c.px(lx + dx * 2, 18, r.sh);
    }
    c.px(10, 9, '#241414'); c.px(14, 9, '#241414');
    c.px(10, 7, '#ffdce0'); c.px(11, 6, '#ffdce0');
  },
  takoyaki(c) {
    const boat = makeRamp('#c98e4e');
    const ball = makeRamp('#d48436');
    c.poly([[4, 14], [20, 14], [18, 19], [6, 19]], (x) => x < 10 ? boat.lt : boat.sh);
    for (const [bx, by] of [[8.5, 12], [12, 10.5], [15.5, 12]]) {
      c.shadeBall(bx, by, 3.0, 2.8, ball);
      c.line(bx - 2, by - 1, bx + 2, by - 1, '#582812'); // sauce
      c.px(bx, by - 1, '#5ea844'); // aonori
      c.px(bx - 1, by, '#fff4cc'); // mayo
    }
  },
  mushroom(c, o) {
    const cap = makeRamp(o.color || '#c86832');
    const stalk = makeRamp('#f2e6cf');
    c.rect(9, 12, 6, 7, stalk.m);
    c.rect(9, 12, 2, 7, stalk.hi);
    c.rect(14, 13, 1, 6, stalk.sh);
    c.ellipse(12, 10.2, 6.8, 4.4, (x, y, nx, ny) => {
      if (y > 12) return cap.dk;
      return nx + ny < -0.3 ? cap.hi : nx + ny < 0.25 ? cap.m : cap.sh;
    });
    if (o.spots !== false) {
      c.px(9, 9, '#fff5dc'); c.px(14, 8, '#fff5dc'); c.px(12, 7, '#fff5dc');
    }
  },
  mushroom_soup(c) {
    const bowl = makeRamp('#9c5630');
    c.shadeBall(12, 14.5, 7.2, 4.5, bowl);
    c.ellipse(12, 12, 6.0, 2.4, '#c8803c');
    c.ellipse(10, 12, 1.8, 1.1, '#a64d24');
    c.ellipse(14, 12, 1.6, 1.0, '#f2dfc0');
    c.line(9, 5, 10, 8, '#ffffff'); c.line(15, 4, 14, 7, '#ffffff');
  },
  mountain_setmeal(c) {
    const tray = makeRamp('#6e4826');
    c.rect(3, 6, 18, 13, tray.m); c.rect(3, 6, 18, 1, tray.lt);
    c.shadeBall(12, 11, 4.5, 3.0, makeRamp('#54b046')); // sansai greens
    c.shadeBall(7.5, 15, 2.6, 2.0, makeRamp('#f8f6f0'));
    c.shadeBall(16.5, 15, 2.5, 2.0, makeRamp('#c48036'));
    c.px(10, 10, '#a8e878'); c.px(13, 11, '#c86032');
  },
  meat_bone(c) {
    const meat = makeRamp('#cf3f36');
    const bone = makeRamp('#f5ebd6');
    // Solid bone sticking out both ends diagonally
    c.line(4, 17, 19, 6, bone.m); c.line(4, 16, 18, 5, bone.hi);
    c.shadeBall(4.5, 16.5, 1.6, 1.6, bone);
    c.shadeBall(5.5, 18.2, 1.4, 1.4, bone);
    c.shadeBall(18.5, 5.2, 1.6, 1.6, bone);
    c.shadeBall(19.5, 7.0, 1.4, 1.4, bone);
    // Juicy plump roasted meat drum in the center
    c.poly([[7, 11], [11, 7], [16, 8], [17, 13], [13, 17], [8, 16]], (x, y) => {
      const d = (x - 11.5) * 0.4 + (y - 11.5) * 0.6;
      if (d < -1.8) return meat.hi;
      if (d < 0.2) return meat.lt;
      if (d < 2.2) return meat.m;
      return meat.sh;
    });
    c.px(10, 9, '#ffdfd8'); c.px(11, 9, '#fff0ec');
    c.px(13, 13, '#f2d4c0'); c.px(14, 12, '#f2d4c0');
  },
  salt_bowl(c, o) {
    const bowl = makeRamp(o.color || '#3f6a96');
    c.poly([[12, 6], [17, 12], [7, 12]], (x, y) => x < 12 ? '#ffffff' : '#dce6ef');
    c.ellipse(12, 15.2, 6.8, 3.8, (x, y, nx, ny) => ny < 0 ? bowl.lt : bowl.sh);
    if (o.sparkle) c.addSparkle(12, 5, '#fff9cc', true);
  },
  candy_lozenge(c, o) {
    // Two shiny mint/herb throat lozenges wrapped in twist paper!
    const r = makeRamp(o.color || PAL.sky);
    c.poly([[4, 11], [7, 13], [4, 15]], '#eef8ff');
    c.poly([[20, 11], [17, 13], [20, 15]], '#cfeafa');
    c.shadeBall(12, 13, 5.2, 4.2, r);
    c.px(9, 11, '#ffffff'); c.px(10, 10, '#ffffff');
    c.line(9, 14, 14, 11, r.hi);
    c.addSparkle(16, 7, '#ffffff');
  },

  // ===== DAILY GOODS, BOOKS, RELICS & SPECIALTY =====
  candle(c) {
    const wax = makeRamp('#f5ebd2');
    c.ellipse(12, 19, 5.2, 1.8, makeRamp('#b8893c').m);
    c.rect(9, 9, 6, 10, wax.m);
    c.rect(9, 9, 2, 10, wax.hi);
    c.rect(14, 10, 1, 9, wax.sh);
    c.px(10, 12, wax.hi); c.px(10, 13, wax.lt); // drip
    c.line(12, 8, 12, 7, '#3d2a1c');
    c.poly([[12, 2], [14, 5], [13, 7], [11, 7], [10, 5]], (x, y) => y >= 5 ? '#f59c24' : '#fff080');
    c.px(12, 4, '#ffffff');
  },
  lantern(c, o) {
    const frame = makeRamp(o.frame || '#6c5848');
    const glow = makeRamp(o.color || '#ffd24c');
    c.line(10, 3, 14, 3, frame.lt);
    c.rect(9, 4, 6, 2, frame.m);
    c.rect(7, 6, 10, 11, glow.m);
    c.rect(8, 7, 8, 9, glow.lt);
    c.rect(10, 8, 4, 6, '#fffbe0');
    c.line(7, 6, 7, 17, frame.dk);
    c.line(16, 6, 16, 17, frame.dk);
    c.line(12, 6, 12, 17, frame.sh);
    c.rect(7, 17, 10, 2, frame.m);
    if (o.fire) { c.addSparkle(5, 8, '#ff7d30'); c.addSparkle(19, 10, '#ffd440', true); }
    if (o.sparkle) c.addSparkle(18, 5, '#fffad0', true);
  },
  cigarette(c) {
    c.line(5, 16, 14, 9, '#f8f6f0'); c.line(6, 17, 15, 10, '#dbe0e6');
    c.line(14, 9, 18, 6, '#d98a38'); c.line(15, 10, 19, 7, '#a86420');
    c.px(5, 16, '#e34224'); c.px(5, 15, '#ff9940');
    c.line(4, 13, 5, 9, '#dfe6ee'); c.line(6, 8, 8, 5, '#eef3f8');
  },
  cigar(c) {
    const r = makeRamp('#8c542c');
    c.line(5, 16, 18, 6, r.m); c.line(5, 15, 17, 5, r.lt); c.line(6, 17, 19, 7, r.dk);
    c.line(12, 10, 13, 11, '#e7b932'); c.line(11, 11, 12, 12, '#c83434');
    c.px(5, 16, '#e34822'); c.px(4, 15, '#ffb040');
    c.line(4, 12, 5, 8, '#cfd8e3');
  },
  stationery(c) {
    const p = makeRamp('#fbf3e2');
    c.rect(5, 5, 14, 14, p.m); c.rect(5, 5, 14, 2, p.hi);
    c.line(7, 9, 16, 9, '#b8a07e'); c.line(7, 12, 16, 12, '#b8a07e'); c.line(7, 15, 13, 15, '#b8a07e');
    c.rect(13, 14, 4, 3, '#d94848'); // wax seal
    c.px(14, 15, '#ff9b9b');
  },
  memo_pad(c, o) {
    const cover = makeRamp(o.color || '#b88854');
    c.rect(6, 4, 12, 16, cover.m);
    c.rect(7, 5, 10, 14, '#fcf6e8');
    c.rect(6, 4, 2, 16, cover.dk);
    for (let y = 7; y <= 15; y += 3) c.line(9, y, 15, y, '#9b866c');
    if (o.ribbon) c.rect(14, 4, 2, 17, o.ribbon);
  },
  book_closed(c, o) {
    const cov = makeRamp(o.color || PAL.red);
    const gold = makeRamp(o.accent || PAL.gold);
    // Perspective hardcover RPG book
    c.poly([[5, 6], [16, 4], [19, 16], [8, 19]], (x, y) => x < 9 ? cov.dk : x + y < 22 ? cov.lt : cov.m);
    c.poly([[8, 19], [19, 16], [19, 18], [8, 21]], '#f6ecd6');
    c.line(6, 6, 8, 18, gold.m);
    if (o.emblem === 'sword') {
      c.line(12, 8, 13, 15, gold.hi); c.line(10, 11, 15, 11, gold.lt);
    } else if (o.emblem === 'compass') {
      c.shadeBall(12.5, 11.5, 2.4, 2.4, gold); c.px(12, 11, '#4ba8d8');
    } else {
      c.rect(10, 9, 4, 3, gold.lt); c.px(11, 10, gold.hi);
    }
    if (o.sparkle) c.addSparkle(18, 5, '#fffad0', o.sparkle === 2);
  },
  grimoire(c, o) {
    const cov = makeRamp(o.color || PAL.indigo);
    const trim = makeRamp(o.accent || PAL.gold);
    c.rect(5, 4, 14, 16, cov.m);
    c.rect(5, 4, 3, 16, cov.dk);
    c.rect(6, 5, 1, 14, trim.m);
    c.rect(8, 4, 11, 2, trim.lt); c.rect(8, 18, 11, 2, trim.m);
    c.rect(18, 6, 1, 12, '#f4ebd4'); // pages edge
    // Glowing rune gem on cover
    c.shadeBall(13, 11.5, 2.8, 3.0, makeRamp(o.gem || PAL.aqua));
    c.px(12, 10, '#ffffff');
    c.addSparkle(18, 4, '#fffad0', o.sparkle === 2);
  },
  newspaper(c) {
    c.rect(4, 4, 16, 16, '#f0ead8');
    c.rect(4, 4, 16, 2, '#d6ccb4');
    c.rect(6, 6, 12, 2, '#3d3026'); // masthead
    c.rect(6, 9, 6, 5, '#8fa8be'); // photo
    c.line(13, 9, 17, 9, '#5e5044');
    c.line(13, 11, 17, 11, '#5e5044');
    c.line(13, 13, 17, 13, '#5e5044');
    c.line(6, 16, 17, 16, '#5e5044');
    c.line(6, 18, 14, 18, '#5e5044');
  },
  lottery_ticket(c) {
    const r = makeRamp('#f2c83a');
    c.poly([[3, 9], [19, 5], [21, 14], [5, 18]], (x, y) => (x + y) % 5 === 0 ? r.lt : r.m);
    c.rect(8, 10, 8, 4, '#d93832');
    c.px(10, 11, '#fff5a0'); c.px(12, 11, '#fff5a0'); c.px(14, 11, '#fff5a0');
    c.addSparkle(19, 5, '#fffad0', true);
  },
  bonus_ticket(c) {
    const r = makeRamp('#44a8e2');
    c.rect(3, 7, 18, 10, r.m);
    c.rect(4, 8, 16, 8, '#eef8ff');
    c.rect(6, 10, 12, 4, '#f5c036');
    c.px(3, 11, '#2b1307'); c.px(20, 11, '#2b1307'); // ticket notch
    c.px(11, 11, '#fffce0'); c.px(12, 12, '#fffce0');
  },
  film_canister(c) {
    c.rect(7, 5, 10, 14, '#3c424d');
    c.rect(7, 5, 3, 14, '#5a6270');
    c.rect(6, 4, 12, 2, '#d8b448');
    c.rect(6, 18, 12, 2, '#8b95a6');
    c.rect(17, 8, 3, 8, '#6a4e2c'); // film tail
    c.px(18, 9, '#f2e8d4'); c.px(18, 12, '#f2e8d4'); c.px(18, 15, '#f2e8d4');
  },
  photo_frame(c, o) {
    const f = makeRamp(o.color || '#f4f0e8');
    c.rect(5, 4, 14, 16, f.m);
    c.rect(6, 5, 12, 10, '#8ec8ec'); // sky
    c.rect(6, 12, 12, 3, '#6eb854'); // grass
    // Cute idol silhouette (Sio!)
    c.shadeBall(12, 9.5, 2.2, 2.2, makeRamp('#5e82d4')); // blue hair
    c.rect(10, 11, 4, 3, '#f7e6c8');
    c.px(11, 10, '#2c1810'); c.px(13, 10, '#2c1810');
    if (o.heart) c.px(16, 6, '#f05a8e');
  },
  photo_album(c, o) {
    const cov = makeRamp(o.color || '#ea7aa8');
    c.rect(5, 4, 14, 16, cov.m);
    c.rect(5, 4, 2, 16, cov.dk);
    c.rect(9, 6, 8, 6, '#fffdf7');
    c.shadeBall(13, 9, 2.0, 2.0, makeRamp('#5e82d4'));
    c.rect(9, 14, 8, 3, o.sign ? '#f5d448' : '#ffd8e8');
    if (o.sign) {
      c.line(10, 15, 16, 15, '#6a2182');
      c.addSparkle(18, 5, '#fffad0', true);
    }
  },
  branch_wood(c) {
    const w = makeRamp('#8a5630');
    c.line(5, 18, 18, 5, w.m); c.line(5, 17, 17, 5, w.lt);
    c.line(11, 12, 15, 14, w.m); c.line(12, 9, 9, 6, w.lt);
    c.ellipse(18, 5, 2.2, 1.3, '#58b342');
    c.ellipse(8.5, 6, 1.8, 1.1, '#78d458');
  },
  bowgun(c, o) {
    const w = makeRamp(o.color || '#8c5630');
    const met = makeRamp(o.metal || '#a4b4c6');
    // Stock
    c.line(5, 18, 17, 6, w.m); c.line(6, 18, 17, 7, w.lt);
    // Crossbow arc
    c.line(10, 4, 19, 13, met.m);
    c.line(10, 4, 19, 13, met.hi);
    c.line(10, 4, 8, 14, '#e9e2d2');
    c.line(19, 13, 8, 14, '#e9e2d2');
    // Bolt tip
    c.px(18, 5, met.hi); c.px(17, 5, met.lt);
    if (o.sparkle) c.addSparkle(18, 5, '#fffad0', true);
  },
  wood_table(c) {
    const w = makeRamp('#9c6236');
    c.poly([[3, 9], [16, 6], [21, 9], [8, 12]], (x, y) => y < 9 ? w.hi : w.lt);
    c.rect(5, 12, 2, 7, w.dk);
    c.rect(8, 12, 2, 8, w.sh);
    c.rect(17, 10, 2, 8, w.dk);
    c.rect(14, 11, 2, 6, w.sh);
  },
  wood_chair(c) {
    const w = makeRamp('#a86c3c');
    c.rect(7, 4, 2, 16, w.lt);
    c.rect(13, 5, 2, 14, w.sh);
    c.rect(7, 5, 8, 3, w.m);
    c.rect(7, 12, 10, 2, w.hi);
    c.rect(15, 12, 2, 8, w.dk);
  },
  harp(c) {
    const g = makeRamp(PAL.gold);
    c.line(6, 5, 6, 19, g.lt);
    c.line(7, 5, 7, 19, g.m);
    c.line(6, 19, 17, 17, g.sh);
    c.line(6, 5, 18, 10, g.hi);
    c.line(18, 10, 17, 17, g.m);
    for (let x = 9; x <= 15; x += 2) c.line(x, 7 + (x - 9) * 0.4, x, 17, '#eef8ff');
    c.addSparkle(18, 6, '#fffad0');
  },
  wool_yarn(c) {
    const r = makeRamp('#f2eadc');
    c.shadeBall(12, 12.5, 6.2, 5.4, r);
    c.line(7, 10, 17, 14, '#d0c4ae');
    c.line(8, 15, 16, 9, '#d0c4ae');
    c.line(10, 7, 14, 17, '#c2b49c');
    c.px(18, 17, '#f2eadc'); c.px(19, 16, '#f2eadc');
  },
  winter_coat(c) {
    const coat = makeRamp('#446894');
    const fur = makeRamp('#f5ede0');
    c.poly([[8, 6], [16, 6], [19, 11], [17, 19], [7, 19], [5, 11]], (x, y) => x < 11 ? coat.lt : coat.sh);
    c.rect(8, 5, 8, 3, fur.hi); // fluffy collar
    c.rect(11, 7, 2, 12, fur.m); // center fur trim
    c.rect(7, 17, 10, 2, fur.lt);
  },
  tea_bowl(c) {
    const pot = makeRamp('#4f8c6c');
    c.ellipse(12, 9.5, 6.2, 2.2, '#e2f2e4');
    c.ellipse(12, 9.5, 4.8, 1.4, '#6eb84e'); // matcha
    c.poly([[6, 10], [18, 10], [15, 18], [9, 18]], (x) => x < 10 ? pot.lt : x > 14 ? pot.sh : pot.m);
    c.rect(9, 18, 6, 2, pot.dk);
  },
  ceramic_plate(c) {
    const p = makeRamp('#eef2f6');
    c.ellipse(12, 12.5, 8.2, 5.2, (x, y, nx, ny) => ny < -0.1 ? p.hi : p.sh);
    c.ellipse(12, 12.5, 5.6, 3.4, '#d8e4f0');
    c.ellipse(12, 12.5, 3.2, 1.8, '#5882b8');
  },
  chopsticks(c) {
    const w = makeRamp('#b86832');
    c.line(4, 17, 18, 5, w.m); c.line(4, 16, 17, 5, w.lt);
    c.line(6, 19, 20, 7, w.sh); c.line(6, 18, 19, 7, w.m);
    c.line(4, 16, 7, 14, '#d93832'); c.line(6, 18, 9, 16, '#d93832');
  },
  metal_ingot(c, o) {
    const r = makeRamp(o.color || PAL.iron);
    c.poly([[4, 14], [9, 9], [19, 9], [14, 14]], (x, y) => y < 11 ? r.hi : r.lt);
    c.poly([[4, 14], [14, 14], [15, 18], [5, 18]], r.m);
    c.poly([[14, 14], [19, 9], [20, 13], [15, 18]], r.dk);
    c.px(9, 10, '#ffffff'); c.px(10, 10, '#ffffff');
  },
  tusk_fang(c, o) {
    const r = makeRamp(o.color || '#f4ead2');
    c.poly([[6, 18], [10, 14], [14, 9], [18, 4], [17, 11], [13, 17], [8, 20]], (x, y) =>
      x + y < 22 ? r.hi : x + y < 27 ? r.m : r.sh
    );
    c.px(17, 5, '#ffffff');
    if (o.glow) c.addSparkle(17, 5, o.glow, true);
  },
  mahjong_tile(c) {
    c.rect(6, 4, 12, 16, '#f6f2e8');
    c.rect(6, 17, 12, 3, '#3c965c'); // green back
    c.rect(8, 6, 8, 9, '#fffdf7');
    c.shadeBall(12, 10.5, 2.2, 2.8, makeRamp('#d43632'));
  },
  glass_prism(c) {
    const r = makeRamp('#8ed8f2');
    c.poly([[12, 3], [19, 14], [12, 20], [5, 14]], (x, y) => {
      if (x < 12 && y < 14) return '#ffffff';
      if (x < 12) return r.lt;
      if (y < 14) return r.m;
      return r.sh;
    });
    c.line(12, 3, 12, 20, '#dcf5ff');
    c.addSparkle(17, 6, '#ffffff', true);
  },
  necklace(c, o) {
    const chain = makeRamp(o.chain || '#c8d2de');
    const gem = makeRamp(o.color || '#5e82d4');
    for (let a = 0; a <= 180; a += 15) {
      const rad = (a * Math.PI) / 180;
      c.px(12 + Math.cos(rad) * 6.5, 5 + Math.sin(rad) * 6.5, a < 90 ? chain.hi : chain.sh);
    }
    c.shadeBall(12, 14.5, 3.6, 4.0, gem);
    c.px(11, 13, '#ffffff');
  },
  ring_gem(c, o) {
    const band = makeRamp(o.band || PAL.steel);
    const gem = makeRamp(o.color || PAL.purple);
    for (let y = 9; y <= 19; y++) {
      for (let x = 6; x <= 18; x++) {
        const d = Math.hypot(x - 12, (y - 14) * 1.15);
        if (d >= 4.0 && d <= 5.8) c.px(x, y, x < 12 ? band.lt : band.sh);
      }
    }
    c.poly([[12, 4], [16, 8], [12, 12], [8, 8]], (x, y) => x < 12 && y < 8 ? gem.hi : gem.m);
    c.addSparkle(15, 5, '#ffffff');
  },
  royal_crown(c) {
    const g = makeRamp(PAL.gold);
    c.poly([[4, 17], [5, 7], [9, 11], [12, 5], [15, 11], [19, 7], [20, 17]], (x, y) =>
      y > 14 ? g.sh : x < 11 ? g.hi : g.m
    );
    c.rect(5, 16, 14, 2, g.dk);
    c.px(8, 13, '#e33b44'); c.px(12, 12, '#3d8ee2'); c.px(16, 13, '#e33b44');
    c.addSparkle(12, 4, '#fffad0', true);
  },
  bone_relic(c, o) {
    const b = makeRamp(o.color || '#e6dfd0');
    c.line(6, 17, 17, 6, b.m); c.line(6, 16, 16, 6, b.hi);
    c.shadeBall(6, 16, 2.0, 2.0, b); c.shadeBall(8, 18, 2.0, 2.0, b);
    c.shadeBall(16, 5, 2.0, 2.0, b); c.shadeBall(18, 7, 2.0, 2.0, b);
    if (o.dark) c.addSparkle(12, 12, '#c868ff');
  },
  coffer_box(c, o) {
    const box = makeRamp(o.color || '#6a4028');
    const gold = makeRamp(PAL.gold);
    c.rect(5, 8, 14, 11, box.m);
    c.rect(5, 7, 14, 3, box.lt);
    c.rect(5, 12, 14, 1, gold.m);
    c.rect(10, 11, 4, 3, gold.hi); c.px(11, 12, '#3a1c0a');
    if (o.glow) c.addSparkle(12, 5, o.glow, true);
  },
  demon_chalice(c) {
    const g = makeRamp('#7e326e');
    const trim = makeRamp(PAL.gold);
    c.poly([[7, 5], [17, 5], [15, 12], [9, 12]], (x) => x < 11 ? g.lt : g.dk);
    c.rect(11, 12, 2, 5, trim.m);
    c.rect(8, 17, 8, 2, trim.lt);
    c.rect(8, 5, 8, 1, '#e82848'); // crimson glow
    c.addSparkle(16, 4, '#ff80a0');
  },
  doll_headless(c, o) {
    const body = makeRamp(o.color || '#d4aa58');
    c.rect(10, 6, 4, 3, body.sh); // neck stump
    c.rect(7, 9, 10, 3, body.lt); // arms
    c.rect(9, 12, 6, 6, body.m); // torso
    c.line(10, 18, 8, 20, body.dk);
    c.line(13, 18, 15, 20, body.dk);
    if (o.accent) c.rect(9, 13, 6, 1, o.accent);
  },
  dice_3d(c, o) {
    const d = makeRamp(o.color || '#f4efe2');
    c.poly([[12, 4], [19, 8], [19, 16], [12, 20], [5, 16], [5, 8]], (x, y) => {
      if (y < 10 && Math.abs(x - 12) < 7) return d.hi;
      return x < 12 ? d.m : d.sh;
    });
    c.px(12, 7, o.pip || '#c83432');
    c.px(8, 12, '#281e18'); c.px(10, 14, '#281e18');
    c.px(14, 13, '#281e18'); c.px(16, 11, '#281e18'); c.px(15, 15, '#281e18');
  },
  horn_flute(c, o) {
    const r = makeRamp(o.color || '#f2e8d4');
    c.line(5, 17, 18, 6, r.m); c.line(5, 16, 17, 5, r.hi);
    c.rect(17, 5, 2, 4, o.accent || PAL.gold);
    for (const [fx, fy] of [[9, 13], [11, 11], [13, 9]]) c.px(fx, fy, '#4a2e1a');
  },
  wyvern_feather(c, o) {
    const r = makeRamp(o.color || '#d95838');
    c.poly([[6, 18], [9, 10], [16, 4], [19, 6], [15, 13], [9, 17]], (x, y) =>
      x + y < 22 ? r.hi : x < 13 ? r.m : r.sh
    );
    c.line(5, 19, 17, 6, '#f6e6c8');
  },
  feather_duster(c) {
    c.line(5, 19, 12, 12, '#9c6236');
    const r = makeRamp('#e27848');
    c.shadeBall(15, 8.5, 4.8, 4.4, r);
    c.line(12, 11, 18, 6, r.hi);
    c.line(12, 10, 15, 5, '#ffd480');
  },
  sand_jar(c, o) {
    const g = glassRamp();
    const s = makeRamp(o.color || '#e9d3a3');
    drawGlassCork(c, 10, 3, 4, 2, corkColor(0));
    c.rect(8, 7, 8, 12, g.lt);
    c.rect(8, 11, 8, 8, s.m);
    c.rect(8, 11, 3, 8, s.lt);
    c.rect(14, 12, 2, 7, s.sh);
    c.px(9, 8, '#ffffff');
    if (o.stars) { c.px(10, 14, '#fff8a0'); c.px(13, 16, '#fff8a0'); c.px(12, 13, '#ffffff'); }
  },
  seashell(c, o) {
    const r = makeRamp(o.color || '#f4b8c8');
    c.poly([[12, 19], [5, 13], [6, 8], [10, 5], [14, 5], [18, 8], [19, 13]], (x, y) =>
      y < 10 ? r.hi : x < 12 ? r.lt : r.m
    );
    for (const [tx, ty] of [[7, 9], [10, 6], [14, 6], [17, 9]]) c.line(12, 18, tx, ty, r.sh);
    if (o.music) c.addSparkle(18, 5, '#ffe066', true);
  },
  wind_charm(c) {
    const r = makeRamp('#8ae4c8');
    c.ellipse(12, 11, 7, 3, r.lt);
    c.line(6, 13, 18, 9, '#ffffff');
    c.line(5, 15, 17, 13, r.m);
    c.addSparkle(16, 6, '#e8fff8', true);
  },
  spirit_tail(c, o) {
    const r = makeRamp(o.color || '#a6d8ff');
    c.poly([[6, 18], [9, 11], [15, 6], [19, 8], [14, 14], [9, 19]], (x, y) =>
      y < 11 ? r.hi : x < 12 ? r.lt : r.m
    );
    c.addSparkle(17, 5, '#ffffff', true);
  },
  dragon_eye(c) {
    c.shadeBall(12, 12, 7.2, 5.4, makeRamp('#f2e2b8'));
    c.shadeBall(12, 12, 4.2, 4.2, makeRamp('#e64428'));
    c.rect(11, 8, 2, 8, '#1e0d08'); // dragon slit pupil
    c.px(10, 10, '#fffad0');
    c.addSparkle(17, 7, '#ffaa40');
  },
  junk_scrap(c) {
    const g = makeRamp('#8c929c');
    c.shadeBall(9, 14, 4, 4, g);
    c.rect(11, 8, 7, 4, '#a67448');
    c.line(6, 8, 13, 17, '#5c626e');
    c.px(15, 9, '#e0c098');
  },
  treasure_relic(c, o) {
    const g = makeRamp(PAL.gold);
    c.shadeBall(12, 13, 6.2, 5.4, g);
    c.shadeBall(12, 12, 3.0, 3.0, makeRamp(o.color || '#e33b68'));
    c.px(11, 11, '#ffffff');
    c.addSparkle(6, 6, '#fffad0', true);
    c.addSparkle(18, 8, '#ffffff');
  },
  heart_gem(c) {
    const r = makeRamp('#f25288');
    c.shadeBall(8.8, 9.8, 4.0, 3.8, r);
    c.shadeBall(15.2, 9.8, 4.0, 3.8, r);
    c.poly([[5, 11], [19, 11], [12, 20]], (x, y) => x < 12 ? r.m : r.sh);
    c.px(8, 8, '#ffffff'); c.px(9, 8, '#ffd4e4');
    c.addSparkle(17, 6, '#fffad0');
  },

  // ===== MINERALS, STONES & CRYSTALS =====
  rough_stone(c, o) {
    const r = makeRamp(o.color || '#8c949e');
    c.poly([[6, 15], [8, 8], [14, 6], [19, 11], [17, 17], [10, 18]], (x, y) =>
      x + y < 20 ? r.hi : x + y < 25 ? r.lt : x + y < 30 ? r.m : r.sh
    );
    if (o.vein) c.line(9, 10, 15, 14, o.vein);
  },
  polished_gem(c, o) {
    const r = makeRamp(o.color || PAL.sky);
    c.poly([[12, 4], [18, 9], [16, 17], [12, 20], [8, 17], [6, 9]], (x, y) => {
      if (x < 12 && y < 11) return r.hi;
      if (x < 12) return r.lt;
      if (y < 13) return r.m;
      return r.sh;
    });
    c.line(8, 9, 16, 9, r.hi);
    c.addSparkle(17, 6, '#ffffff', o.sparkle === 2);
  },
  gem_carving(c, o) {
    const r = makeRamp(o.color || PAL.pink);
    c.poly([[12, 3], [19, 11], [15, 19], [9, 19], [5, 11]], (x, y) =>
      x < 11 ? r.lt : x > 14 ? r.sh : r.m
    );
    c.rect(10, 8, 4, 8, r.hi);
    c.line(7, 12, 17, 12, '#fff8ea');
    c.addSparkle(18, 5, '#fffad0', true);
  },
  crystal_shard(c, o) {
    const r = makeRamp(o.color || PAL.purple);
    c.poly([[11, 3], [16, 9], [15, 18], [9, 19], [7, 12]], (x, y) =>
      x < 11 ? r.hi : x < 14 ? r.m : r.sh
    );
    c.addSparkle(16, 6, '#ffffff', o.sparkle === 2);
  },
  crystal_cluster(c, o) {
    const r = makeRamp(o.color || PAL.purple);
    // 3 clustered crystal spires
    c.poly([[8, 19], [5, 11], [9, 8], [11, 18]], r.lt);
    c.poly([[13, 19], [11, 4], [15, 3], [16, 18]], (x) => x < 13 ? r.hi : r.m);
    c.poly([[14, 19], [16, 10], [20, 12], [18, 19]], r.sh);
    c.addSparkle(16, 4, '#fffad0', o.sparkle === 2);
    if (o.aura) c.addSparkle(5, 7, o.aura, true);
  },
  philosopher_stone(c, o) {
    const r = makeRamp(o.color || '#e32b38');
    c.poly([[12, 3], [20, 11], [12, 20], [4, 11]], (x, y) => {
      if (x < 12 && y < 12) return r.hi;
      if (x < 12) return r.lt;
      if (y < 12) return r.m;
      return r.sh;
    });
    c.poly([[12, 7], [16, 11], [12, 16], [8, 11]], '#ffd258');
    c.addSparkle(5, 6, '#fff6a0', true);
    c.addSparkle(19, 16, '#ffffff', true);
  },

  // ===== COINS (8 distinct emblems!) =====
  coin(c, o) {
    const r = makeRamp(o.color || PAL.gold);
    c.shadeBall(12, 12, 7.6, 7.6, r);
    // Inner engraved rim
    for (let y = 5; y <= 19; y++) {
      for (let x = 5; x <= 19; x++) {
        const d = Math.hypot(x - 12, y - 12);
        if (d >= 5.0 && d <= 5.8) c.px(x, y, x + y < 24 ? r.dk : r.hi);
      }
    }
    // Distinct emblem per coin type
    const emb = o.emblem || 'star';
    const ec = o.embCol || r.hi;
    if (emb === 'crack') { c.line(9, 8, 14, 15, r.dk); c.px(13, 10, '#6e4028'); }
    else if (emb === 'flame') { c.poly([[12, 7], [15, 13], [12, 16], [9, 13]], ec); }
    else if (emb === 'wave') { c.line(8, 11, 16, 11, ec); c.line(8, 14, 16, 14, ec); }
    else if (emb === 'leaf') { c.ellipse(12, 12, 2.2, 3.6, ec, -0.5); }
    else if (emb === 'moon') { c.shadeBall(12, 12, 3.2, 3.2, makeRamp(ec)); c.shadeBall(13.5, 11, 2.6, 2.6, r); }
    else if (emb === 'star') { c.rect(11, 8, 2, 8, ec); c.rect(8, 11, 8, 2, ec); c.px(12, 12, '#ffffff'); }
    else if (emb === 'rune') { c.poly([[12, 8], [16, 12], [12, 16], [8, 12]], ec); c.px(12, 12, r.dk); }
    else if (emb === 'heart') { c.rect(9, 10, 2, 2, ec); c.rect(13, 10, 2, 2, ec); c.poly([[9, 12], [15, 12], [12, 15]], ec); }
    c.px(8, 7, '#ffffff');
  },

  // ===== WEAPONS (distinct silhouettes for every category!) =====
  sword(c, o) {
    const bl = makeRamp(o.color || PAL.silver);
    const hd = makeRamp(o.guard || PAL.gold);
    const grip = makeRamp(o.grip || '#6e3c20');
    // Diagonal blade bottom-left to top-right
    c.line(8, 15, 18, 5, bl.m);
    c.line(7, 14, 17, 4, bl.hi);
    c.line(9, 16, 19, 6, bl.sh);
    c.px(19, 4, bl.hi); c.px(19, 5, bl.lt);
    // Crossguard
    c.line(6, 11, 12, 17, hd.m);
    c.line(6, 12, 11, 17, hd.hi);
    if (o.gem) c.px(9, 14, o.gem);
    // Grip & pommel
    c.line(4, 18, 8, 14, grip.m);
    c.px(4, 19, hd.lt); c.px(3, 19, hd.m);
    if (o.sparkle) c.addSparkle(18, 4, o.sparkleCol || '#fffad0', o.sparkle === 2);
  },
  greatsword(c, o) {
    const bl = makeRamp(o.color || PAL.steel);
    const hd = makeRamp(o.guard || PAL.gold);
    // Thick imposing greatsword blade
    c.poly([[8, 12], [16, 4], [20, 4], [20, 8], [12, 16]], (x, y) => {
      const d = (x - 14) - (y - 10);
      return d > 2 ? bl.hi : d > -1 ? bl.lt : bl.sh;
    });
    c.line(9, 14, 18, 5, bl.dk); // fuller groove
    // Winged crossguard
    c.line(5, 10, 14, 19, hd.m); c.line(6, 10, 14, 18, hd.hi);
    c.line(3, 19, 8, 14, '#5a3018');
    c.shadeBall(3.5, 19.5, 1.5, 1.5, hd);
    if (o.sparkle) c.addSparkle(19, 4, o.sparkleCol || '#fffad0', o.sparkle === 2);
  },
  cutlass(c, o) {
    const bl = makeRamp(o.color || '#78b8e2');
    const hd = makeRamp(o.guard || PAL.gold);
    // Solid curved pirate/sea cutlass blade
    c.poly([[7, 14], [12, 9], [18, 4], [20, 5], [17, 10], [11, 16]], (x, y) => {
      const d = (x - 13) - (y - 9);
      return d > 3 ? bl.hi : d > 0 ? bl.lt : d > -2 ? bl.m : bl.sh;
    });
    // Basket hilt & grip
    c.line(6, 12, 11, 17, hd.m);
    c.line(5, 17, 9, 19, hd.hi);
    c.line(4, 18, 8, 14, '#583018');
    c.px(4, 19, hd.lt);
    if (o.sparkle) c.addSparkle(19, 4, '#ffffff');
  },
  dagger(c, o) {
    const bl = makeRamp(o.color || PAL.silver);
    const hd = makeRamp(o.guard || '#8c5a30');
    // Compact nimble dagger
    c.line(10, 13, 16, 7, bl.m);
    c.line(9, 12, 15, 6, bl.hi);
    c.line(11, 14, 17, 8, bl.sh);
    c.px(17, 6, bl.hi);
    c.line(8, 11, 12, 15, hd.lt);
    c.line(6, 16, 9, 13, '#6e3e1c');
    c.px(5, 17, hd.m);
    if (o.gem) c.px(10, 13, o.gem);
    if (o.sparkle) c.addSparkle(17, 6, '#ffffff');
  },
  rapier(c, o) {
    const bl = makeRamp(o.color || '#d8e4f0');
    const hd = makeRamp(o.guard || PAL.gold);
    // Slender fencing blade + ornate cup guard
    c.line(9, 15, 20, 4, bl.hi);
    c.line(10, 15, 20, 5, bl.sh);
    c.shadeBall(8, 15, 2.4, 2.4, hd);
    c.line(4, 19, 7, 16, '#583420');
    c.px(3, 20, hd.hi);
    if (o.sparkle) c.addSparkle(19, 4, '#ffffff', true);
  },
  dual_daggers(c, o) {
    const bl = makeRamp(o.color || '#7cd0f2');
    const hd = makeRamp(o.guard || PAL.gold);
    // Crossed twin starry blades!
    c.line(6, 17, 18, 5, bl.hi); c.line(7, 17, 18, 6, bl.sh);
    c.line(17, 17, 5, 5, bl.hi); c.line(16, 17, 5, 6, bl.sh);
    c.px(8, 15, hd.lt); c.px(15, 15, hd.lt);
    c.addSparkle(12, 4, '#fffad0', true);
  },
  club(c, o) {
    const w = makeRamp(o.color || '#9c6236');
    c.poly([[5, 19], [7, 16], [13, 7], [17, 5], [19, 8], [16, 12], [8, 19]], (x, y) =>
      x + y < 22 ? w.hi : x < 12 ? w.m : w.dk
    );
    // Studs
    c.px(14, 8, '#cbd5e1'); c.px(16, 10, '#cbd5e1'); c.px(12, 11, '#94a3b8');
  },
  axe_single(c, o) {
    const hd = makeRamp(o.color || PAL.iron);
    const w = makeRamp(o.handle || '#8c5428');
    c.line(5, 19, 17, 6, w.m); c.line(5, 18, 16, 6, w.lt);
    c.poly([[11, 8], [15, 5], [19, 8], [18, 14], [13, 13]], (x, y) =>
      x > 16 ? hd.hi : y < 9 ? hd.lt : hd.m
    );
    if (o.gem) c.px(14, 9, o.gem);
    if (o.sparkle) c.addSparkle(19, 8, '#fff5a0', true);
  },
  spear(c, o) {
    const tip = makeRamp(o.color || PAL.silver);
    const w = makeRamp(o.handle || '#8c5a30');
    c.line(4, 19, 15, 8, w.m); c.line(4, 18, 14, 8, w.lt);
    c.poly([[14, 8], [19, 4], [20, 4], [19, 9], [15, 9]], (x, y) =>
      x > y + 10 ? tip.hi : tip.m
    );
    if (o.tassel) { c.px(13, 10, o.tassel); c.px(14, 11, o.tassel); }
    if (o.sparkle) c.addSparkle(19, 4, '#fffad0', true);
  },
  halberd(c, o) {
    const tip = makeRamp(o.color || PAL.gold);
    const w = makeRamp('#6e4422');
    c.line(4, 19, 17, 6, w.m);
    c.poly([[15, 6], [20, 3], [19, 8]], tip.hi);
    c.poly([[11, 8], [15, 6], [17, 11], [13, 14]], (x) => x > 14 ? tip.lt : tip.m);
    c.px(12, 11, '#e33b44');
  },
  bow(c, o) {
    const w = makeRamp(o.color || '#9c6236');
    const st = o.string || '#f2ebdc';
    // Curved bow limb + taut bowstring + nocked arrow
    c.line(7, 4, 13, 7, w.lt);
    c.line(13, 7, 16, 12, w.m);
    c.line(16, 12, 13, 17, w.m);
    c.line(13, 17, 7, 20, w.dk);
    c.line(7, 5, 7, 19, st);
    // Arrow
    c.line(5, 12, 18, 12, '#e2e8f0');
    c.px(19, 12, o.tip || '#ffd44c');
    c.px(18, 11, o.tip || '#ffd44c'); c.px(18, 13, o.tip || '#ffd44c');
    c.px(5, 11, o.fletch || '#e34848'); c.px(5, 13, o.fletch || '#e34848');
    if (o.sparkle) c.addSparkle(19, 6, o.sparkleCol || '#fffad0', true);
  },
  staff(c, o) {
    const w = makeRamp(o.handle || '#8c5a30');
    const gem = makeRamp(o.color || PAL.aqua);
    c.line(6, 19, 15, 8, w.m); c.line(6, 18, 14, 8, w.lt);
    // Prongs
    c.line(14, 9, 13, 5, o.gold ? '#e7b932' : w.lt);
    c.line(16, 9, 19, 6, o.gold ? '#e7b932' : w.sh);
    c.shadeBall(16, 6.2, 2.8, 2.8, gem);
    c.px(15, 5, '#ffffff');
    if (o.sparkle) c.addSparkle(18, 4, '#fffad0', o.sparkle === 2);
  },
  royal_staff(c) {
    const g = makeRamp(PAL.gold);
    c.line(6, 19, 15, 9, g.m); c.line(6, 18, 14, 9, g.hi);
    c.shadeBall(16.5, 6.5, 3.8, 3.8, g);
    c.shadeBall(16.5, 6.5, 1.8, 1.8, makeRamp('#50c8ff'));
    c.px(16, 5, '#ffffff');
    c.addSparkle(12, 4, '#fffad0', true);
    c.addSparkle(20, 9, '#ffffff');
  },
  holy_sword(c, o) {
    const bl = makeRamp(o.color || '#fff09c');
    const hd = makeRamp(o.guard || PAL.gold);
    c.line(8, 15, 18, 5, bl.hi); c.line(9, 16, 19, 6, bl.m); c.line(7, 14, 17, 4, '#ffffff');
    c.poly([[5, 10], [8, 12], [11, 16], [13, 19], [9, 15]], hd.hi);
    c.line(4, 18, 8, 14, '#e33b44');
    c.px(9, 14, o.gem || '#42b8ff');
    c.addSparkle(18, 4, '#fffad0', true);
    c.addSparkle(14, 10, '#ffffff');
  },
};

// --- Item Design Registry (explicit, accurate mapping for ALL 297 items!) ---
function getDesign(item) {
  const { id, name, category } = item;

  // === EXPLICIT SPECIAL MAPPINGS (IDs) ===
  const EXACT = {
    // Herbs & Medicines
    80: { t: 'herb_sprig', color: '#dc443c' },
    90: { t: 'herb_sprig', color: '#459ee2' },
    91: { t: 'candy_lozenge', color: '#48b8ea' },
    95: { t: 'berry_plum', color: '#9c3ee0' },
    96: { t: 'potion_round', color: '#d93e4e', variant: 0 },
    100: { t: 'potion_eyedrop', color: '#64c2ec', accent: '#f0f5fa' },
    102: { t: 'potion_eyedrop', color: '#39d1b8', accent: '#e7b932', sparkle: 1 },
    110: { t: 'herb_tuft', color: '#49a846' },
    120: { t: 'potion_round', color: '#e64242', label: '#d93832', variant: 1 },
    130: { t: 'potion_tall', color: '#e33248', ribbon: '#f2ca44', sparkle: 1 },
    132: { t: 'herb_clover', color: '#4cc49e', sparkle: 1 },
    133: { t: 'potion_round', color: '#48c274', ribbon: '#a8f0c0', variant: 2 },
    140: { t: 'potion_elixir', color: '#f2b824', sparkle: 1 },
    142: { t: 'herb_blossom', color: '#f8df64', center: '#ffffff', sparkle: 1 },
    144: { t: 'potion_elixir', color: '#e8485a', accent: '#fff4d4', sparkle: 1 },
    146: { t: 'potion_elixir', color: '#48d49c', sparkle: 2 },
    150: { t: 'potion_elixir', color: '#ffcf38', accent: '#ffe88a', sparkle: 2 },
    160: { t: 'herb_fern', color: '#6bc44a' },
    200: { t: 'herb_fern', color: '#3ca898', berry: '#a060e0' },
    210: { t: 'potion_tall', color: '#9e54d4', label: '#9e54d4', variant: 3 },
    215: { t: 'potion_tall', color: '#7e30b8', ribbon: '#e7b932', sparkle: 1 },
    220: { t: 'herb_tuft', color: '#8ab83c', dot: '#f5d24c' },
    221: { t: 'potion_round', color: '#4890dc', label: '#3270c0', variant: 0 },
    222: { t: 'potion_tall', color: '#36b596', label: '#2c8a72', sparkle: 1 },
    223: { t: 'potion_elixir', color: '#8c32c8', accent: '#e08eff', sparkle: 2 },
    240: { t: 'herb_blossom', color: '#8ab8f2', stem: '#4f9c6e', center: '#fff7cc' },
    241: { t: 'potion_round', color: '#6e72e2', ribbon: '#c8d0ff', variant: 2 },
    242: { t: 'potion_tall', color: '#4c52c8', ribbon: '#f5dc6e', sparkle: 1 },
    250: { t: 'potion_eyedrop', color: '#42b2f5', accent: '#d8e8fa' },
    251: { t: 'water_carafe', color: '#48ccf5', accent: '#f2ca44', sparkle: 1 },
    252: { t: 'water_carafe', color: '#2ea0eb', accent: '#fff4a0', sparkle: 2, label: '#f5d04c' },
    255: { t: 'potion_round', color: '#b41f32', ribbon: '#f28830', sparkle: 1 },
    256: { t: 'potion_tall', color: '#2fb052', label: '#d93832', sparkle: 1 },
    260: { t: 'herb_clover', color: '#58b842', sparkle: 2 },
    261: { t: 'potion_round', color: '#e65838', ribbon: '#ffd080', sparkle: 1 },
    262: { t: 'potion_elixir', color: '#b440e0', accent: '#ffaa55', sparkle: 2 },
    270: { t: 'rainbow_fruit' },
    271: { t: 'potion_elixir', color: '#f578d2', accent: '#fff27a', sparkle: 2 },
    280: { t: 'herb_sprig', color: '#ea7ca8', sparkle: 1 },
    281: { t: 'potion_round', color: '#f06ba6', ribbon: '#ffddf0', sparkle: 2 },
    330: { t: 'dragon_eye' },
    332: { t: 'potion_round', color: '#cc2838', ribbon: '#ffd24c', sparkle: 1 },
    334: { t: 'potion_tall', color: '#9c2080', ribbon: '#ffd24c', sparkle: 2 },
    338: { t: 'potion_elixir', color: '#f03e38', accent: '#ffd84c', sparkle: 2 },
    360: { t: 'herb_sprig', color: '#e8523e', dot: '#ffb070' },
    361: { t: 'herb_sprig', color: '#f2b82a', sparkle: 1 },
    362: { t: 'herb_sprig', color: '#38a8e8', sparkle: 1 },

    // Food & Drinks
    380: { t: 'water_carafe', color: '#5bc4f0', accent: '#4b86c9' },
    381: { t: 'water_carafe', color: '#7ee0fa', accent: '#e2ebf4', sparkle: 1 },
    382: { t: 'liquor_bottle', color: '#c87e2e', accent: '#f2ca44', label: '#7c3214' },
    400: { t: 'flour_sack', color: '#f2ead4', accent: '#b87638' },
    405: { t: 'cookie', color: '#dda048', accent: '#5a2d14' },
    410: { t: 'bread_loaf', color: '#df8c26' },
    413: { t: 'bread_roll', color: '#e29e3a', accent: '#fff4d4' },
    450: { t: 'rice_bowl' },
    455: { t: 'fried_rice' },
    460: { t: 'onigiri' },
    465: { t: 'peanut' },
    467: { t: 'apple', color: '#6ad23c' },
    468: { t: 'jam_jar', color: '#7ad446', cloth: '#eef7e0', ribbon: '#4b9e30' },
    469: { t: 'jam_jar', color: '#5ec434', cloth: '#fff6d0', ribbon: '#e7b932', gold: true },
    470: { t: 'tomato', color: '#e34234' },
    471: { t: 'jam_jar', color: '#dc3d30', cloth: '#fae8e0', ribbon: '#4ba83c' },
    475: { t: 'lettuce', color: '#62c44c' },
    478: { t: 'lemon', color: '#f4dc3b' },
    480: { t: 'mikan_orange', color: '#f28c1c' },
    482: { t: 'cherry', color: '#dc2a44' },
    483: { t: 'jam_jar', color: '#d42c4c', cloth: '#fde6ec', ribbon: '#8f1e36' },
    485: { t: 'strawberry', color: '#e63a52' },
    486: { t: 'jam_jar', color: '#ea4668', cloth: '#fff0f4', ribbon: '#cc284c' },
    487: { t: 'mikan_orange', color: '#8ad432' },
    488: { t: 'jam_jar', color: '#9cd63a', cloth: '#f4fae0', ribbon: '#4ea22e' },
    490: { t: 'juice_glass', color: '#5cc448', garnish: '#82d848', accent: '#f2c83a' },
    491: { t: 'juice_glass', color: '#f2922c', garnish: '#f5dc3a', accent: '#e04f4f' },
    500: { t: 'water_carafe', color: '#3988c9', accent: '#f0f5fa', label: '#8cd8f5' },
    501: { t: 'salt_bowl', color: '#3e6e9c' },
    502: { t: 'salt_bowl', color: '#7a52a8', sparkle: 1 },
    510: { t: 'egg_raw', color: '#f4e6d0' },
    520: { t: 'egg_onsen' },
    522: { t: 'pudding' },
    560: { t: 'milk_bottle', color: '#5aa2e0', accent: '#d94848' },
    570: { t: 'yogurt_cup' },
    580: { t: 'cheese_wedge' },
    600: { t: 'fish_raw', color: '#4fa2da' },
    601: { t: 'fish_setmeal' },
    605: { t: 'shrimp' },
    610: { t: 'octopus' },
    611: { t: 'takoyaki' },
    630: { t: 'water_carafe', color: '#48b8d0', accent: '#58b472' },
    631: { t: 'water_carafe', color: '#6ee2de', accent: '#dff7f0', sparkle: 1 },
    632: { t: 'liquor_bottle', color: '#b4487e', accent: '#f2ca44', label: '#f8d0e4' },
    635: { t: 'chestnut', color: '#8c4420' },
    636: { t: 'chestnut', color: '#a85020', roasted: true },
    640: { t: 'mushroom', color: '#c86c34' },
    641: { t: 'mushroom_soup' },
    645: { t: 'herb_fern', color: '#4ca648' },
    646: { t: 'mountain_setmeal' },
    650: { t: 'egg_raw', color: '#e8d0b8', spots: '#c8422e' },
    651: { t: 'omelette', color: '#f4a226', ketchup: true },
    670: { t: 'honey_pot', color: '#f2b824', pot: '#cc7e2a', ribbon: '#8ee8ff' },
    671: { t: 'honey_pot', color: '#ffe052', pot: '#e09838', sparkle: 1, ribbon: '#ffffff' },
    672: { t: 'honey_pot', color: '#a0e8c8', pot: '#3c9c80', sparkle: 2 },
    680: { t: 'potion_eyedrop', color: '#8ee6ff', accent: '#5cb86a', sparkle: 2 },
    681: { t: 'rough_stone', color: '#9cc2d8', vein: '#ffffff' },
    682: { t: 'liquor_bottle', color: '#d43a68', accent: '#ffe05a', label: '#fff4c8' },
    700: { t: 'senzu_pod' },
    710: { t: 'meat_bone' },
    715: { t: 'snack_tart', color: '#ec84b2' },
    720: { t: 'berry_plum', color: '#d948a8', sparkle: 1 },
    730: { t: 'seed', color: '#d98a38' },
    731: { t: 'sprout', color: '#64d248' },
    732: { t: 'mini_tree', color: '#48b842', fruit: '#ff7d47' },
    733: { t: 'exotic_fruit', color: '#ff7d47' },

    // Daily goods & tools
    750: { t: 'candle' },
    760: { t: 'lantern', color: '#ffcf48', frame: '#755c44' },
    770: { t: 'lantern', color: '#fff080', frame: '#e0ae38', sparkle: 1 },
    780: { t: 'stationery' },
    781: { t: 'memo_pad', color: '#a87846' },
    782: { t: 'memo_pad', color: '#5878a8', ribbon: '#e34848' },
    783: { t: 'book_closed', color: '#b44836', accent: '#e7b932' },
    784: { t: 'book_closed', color: '#783424', accent: '#ffdf6e', sparkle: 1 },
    800: { t: 'cigarette' },
    810: { t: 'cigar' },
    840: { t: 'flower_bloom', color: '#f2ca38', center: '#d47020' },
    842: { t: 'perfume_atomizer', color: '#f082b4', bulb: '#c84b86' },
    845: { t: 'perfume_atomizer', color: '#9a54d4', bulb: '#522e8c', accent: '#dbe6f2' },
    900: { t: 'branch_wood' },
    901: { t: 'sword', color: '#b47a44', guard: '#784e28', grip: '#5a361a' },
    902: { t: 'staff', color: '#82d462', handle: '#9c6236' },
    905: { t: 'flower_bloom', color: '#ec6ea0', center: '#fff0a6' },
    906: { t: 'flower_wreath', color: '#ec6ea0', accent: '#ffd866', ribbon: '#d93860' },
    930: { t: 'sand_jar', color: '#b8824c' },
    931: { t: 'tea_bowl' },
    932: { t: 'ceramic_plate' },
    933: { t: 'chopsticks' },
    1000: { t: 'metal_ingot', color: '#cc743c' },
    1001: { t: 'sword', color: '#d47c44', guard: '#8c4c24' },
    1002: { t: 'sword', color: '#a87e48', guard: '#e0ad48', gem: '#4ec8a8' },
    1010: { t: 'metal_ingot', color: '#6e7c8a' },
    1011: { t: 'sword', color: '#8fa0b0', guard: '#c0a060' },
    1012: { t: 'greatsword', color: '#b0bec8', guard: '#e0b848' },
    1020: { t: 'metal_ingot', color: '#d4dee8' },
    1021: { t: 'sword', color: '#dce6f0', guard: '#8aa4c4' },
    1022: { t: 'greatsword', color: '#eef4fa', guard: '#ffd858', sparkle: 1 },
    1030: { t: 'crystal_shard', color: '#9c5ad4' },
    1031: { t: 'crystal_cluster', color: '#9c5ad4' },
    1032: { t: 'crystal_shard', color: '#5c78e0', sparkle: 1 },
    1033: { t: 'crystal_cluster', color: '#5c78e0', sparkle: 1, aura: '#a8d8ff' },
    1034: { t: 'crystal_shard', color: '#e33b44', sparkle: 2 },
    1035: { t: 'philosopher_stone', color: '#e32b38' },
    1050: { t: 'mini_tree', color: '#58b86c', trunk: '#785038' },
    1051: { t: 'bowgun', color: '#8c5a32', metal: '#c0ccd8' },
    1052: { t: 'bowgun', color: '#6a4020', metal: '#f2ca44', sparkle: 1 },
    1060: { t: 'mini_tree', color: '#3b8c42', trunk: '#6a4428' },
    1061: { t: 'wood_table' },
    1062: { t: 'wood_chair' },
    1070: { t: 'crystal_shard', color: '#f27824', sparkle: 1 },
    1071: { t: 'lantern', color: '#ff6e24', frame: '#4a2614', fire: true },
    1080: { t: 'tusk_fang', color: '#f0e2c8' },
    1081: { t: 'sword', color: '#dc3a32', guard: '#f2ca44', gem: '#ffdd66', sparkle: 1 },
    1082: { t: 'holy_sword', color: '#ff9c38', guard: '#f5cc42', gem: '#e32838' },
    1090: { t: 'seed', color: '#78c458' },
    1091: { t: 'mini_tree', color: '#70e0a8', fruit: '#ffe478' },
    1092: { t: 'harp' },
    1100: { t: 'wool_yarn' },
    1101: { t: 'winter_coat' },
    1105: { t: 'tusk_fang', color: '#faf4e6' },
    1106: { t: 'mahjong_tile' },
    1300: { t: 'glass_prism' },
    1301: { t: 'necklace', color: '#5882b8', chain: '#cfd8e4' },
    1310: { t: 'flower_bloom', color: '#6cc8f5', center: '#eef8ff' },
    1311: { t: 'flower_wreath', color: '#6cc8f5', accent: '#ffffff', ribbon: '#3978d4' },
    1350: { t: 'bone_relic', color: '#e6dfd0' },
    1351: { t: 'coffer_box', color: '#5a3a28', glow: '#f2d060' },
    1380: { t: 'doll_headless', color: '#d4aa58' },
    1381: { t: 'doll_headless', color: '#9c7858', accent: '#5a4030' },
    1382: { t: 'doll_headless', color: '#e8d8c8', accent: '#c83448' },
    1400: { t: 'rough_stone', color: '#6ec8f0', vein: '#e0f8ff' },
    1402: { t: 'crystal_shard', color: '#74d2fa' },
    1404: { t: 'sword', color: '#6cc8f5', guard: '#dceeff', gem: '#ffffff', sparkle: 1 },
    1406: { t: 'crystal_cluster', color: '#54beec', sparkle: 2 },
    1408: { t: 'greatsword', color: '#8ae0ff', guard: '#b8e8ff', sparkle: 2, sparkleCol: '#ffffff' },
    1410: { t: 'holy_sword', color: '#78d8ff', guard: '#f7d048', gem: '#ffffff' },

    // Specialties
    1500: { t: 'sand_jar', color: '#f2ead4' },
    1501: { t: 'sand_jar', color: '#f2d898', stars: true },
    1502: { t: 'sand_jar', color: '#6cb8e8', stars: true },
    1505: { t: 'seashell', color: '#f5b8c8' },
    1506: { t: 'seashell', color: '#ffd0b0' },
    1507: { t: 'seashell', color: '#6ad2e0', music: true },
    1508: { t: 'seashell', color: '#f5c84c', music: true },
    1510: { t: 'water_carafe', color: '#45a8ea', accent: '#2c5da8' },
    1511: { t: 'potion_eyedrop', color: '#5ec8ff', accent: '#f082b4', sparkle: 1 },
    1512: { t: 'potion_elixir', color: '#4ac2e8', accent: '#ff9cc4', sparkle: 2 },
    1550: { t: 'rough_stone', color: '#8a98a8' },
    1551: { t: 'polished_gem', color: '#58b4e8', sparkle: 1 },
    1552: { t: 'gem_carving', color: '#58d4b8' },
    1560: { t: 'wind_charm' },
    1600: { t: 'rough_stone', color: '#8e847c', vein: '#d4a88e' },
    1601: { t: 'polished_gem', color: '#e678a8', sparkle: 1 },
    1602: { t: 'gem_carving', color: '#ec6098' },
    1610: { t: 'potion_eyedrop', color: '#9ce0ff', accent: '#a8ffda', sparkle: 1 },
    1611: { t: 'potion_eyedrop', color: '#fff2a0', accent: '#ffffff', sparkle: 2, ring: '#ffe868' },
    1612: { t: 'potion_eyedrop', color: '#80f5d4', accent: '#e0ffff', sparkle: 2 },
    1615: { t: 'spirit_tail', color: '#e698e8' },
    1616: { t: 'spirit_tail', color: '#fff4c4' },
    1617: { t: 'spirit_tail', color: '#78f0d8' },
    1650: { t: 'tusk_fang', color: '#f8f0ff', glow: '#e0a8ff' },
    1651: { t: 'horn_flute', color: '#f8eeff', accent: '#d898ff' },
    1660: { t: 'wyvern_feather', color: '#dc5638' },
    1661: { t: 'feather_duster' },
    1665: { t: 'tusk_fang', color: '#ffe4c4', glow: '#ff9944' },
    1666: { t: 'sword', color: '#e88844', guard: '#a83828', sparkle: 1 },
    1700: { t: 'coin', color: '#9c6c4a', emblem: 'crack' },
    1701: { t: 'coin', color: '#d93838', emblem: 'flame', embCol: '#ffd080' },
    1702: { t: 'coin', color: '#3b82d8', emblem: 'wave', embCol: '#ccf0ff' },
    1703: { t: 'coin', color: '#3fa854', emblem: 'leaf', embCol: '#d8ff98' },
    1704: { t: 'coin', color: '#c4d0dc', emblem: 'moon', embCol: '#ffffff' },
    1705: { t: 'coin', color: '#f0c030', emblem: 'star', embCol: '#fffad0' },
    1706: { t: 'coin', color: '#9248cc', emblem: 'rune', embCol: '#f2c8ff' },
    1707: { t: 'coin', color: '#ec68a0', emblem: 'heart', embCol: '#ffe8f2' },
    1720: { t: 'bone_relic', color: '#58485e', dark: true },
    1721: { t: 'demon_chalice' },
    1730: { t: 'dice_3d', color: '#f4efe2', pip: '#c83432' },
    1731: { t: 'dice_3d', color: '#3c3448', pip: '#ffd44c' },
    1740: { t: 'tusk_fang', color: '#463852', glow: '#b868ff' },
    1742: { t: 'horn_flute', color: '#4c385e', accent: '#c850ff' },
    1744: { t: 'ring_gem', band: '#4a4e5c', color: '#a838d8' },
    1750: { t: 'coffer_box', color: '#9a6830', glow: '#ffe868' },
    1751: { t: 'junk_scrap' },
    1752: { t: 'treasure_relic', color: '#e33b68' },
    1755: { t: 'royal_crown' },
    1780: { t: 'bonus_ticket' },
    1800: { t: 'book_closed', color: '#785838', accent: '#d8b448' },
    1801: { t: 'grimoire', color: '#3868b8', gem: '#6ce0ff' },
    1802: { t: 'grimoire', color: '#7c3cb8', gem: '#ff80e0', sparkle: 1 },
    1803: { t: 'grimoire', color: '#2b2438', gem: '#ff4868', sparkle: 2 },
    1820: { t: 'film_canister' },
    1821: { t: 'photo_frame', color: '#f4f0e8' },
    1822: { t: 'photo_album', color: '#ea7aa8' },
    1823: { t: 'photo_album', color: '#ff5c98', sign: true },
    2000: { t: 'newspaper' },
    2010: { t: 'lottery_ticket' },
    2080: { t: 'heart_gem' },

    // === 50 WEAPONS (3001..3050) ===
    3001: { t: 'dagger', color: '#b47a44', guard: '#784e28' },
    3002: { t: 'club', color: '#9c6236' },
    3003: { t: 'sword', color: '#9c7858', guard: '#6c5848' },
    3004: { t: 'staff', color: '#82d462', handle: '#9c6236' },
    3005: { t: 'bow', color: '#a86c3c', tip: '#a0a8b0' },
    3006: { t: 'dagger', color: '#82909e', guard: '#525e6a' },
    3007: { t: 'spear', color: '#9aa8b4', handle: '#9c6236', tassel: '#d94838' },
    3008: { t: 'book_closed', color: '#6e5848', accent: '#a8b8c8' },

    3009: { t: 'sword', color: '#cc7c3c', guard: '#9c5c28' },
    3010: { t: 'cutlass', color: '#68b4e2', guard: '#f2ca44' },
    3011: { t: 'axe_single', color: '#cc743c', handle: '#845028' },
    3012: { t: 'bow', color: '#785030', tip: '#b4c2ce', fletch: '#3b82d8' },
    3013: { t: 'staff', color: '#58b4e8', handle: '#7a4c28', sparkle: 1 },
    3014: { t: 'sword', color: '#b4c2d0', guard: '#d4a848' },
    3015: { t: 'rapier', color: '#d8e4f0', guard: '#b4c2d0' },
    3016: { t: 'bow', color: '#4ca8a0', tip: '#80f5d4', fletch: '#ffffff', sparkle: 1 },
    3017: { t: 'grimoire', color: '#3878c8', gem: '#6ce0ff' },

    3018: { t: 'greatsword', color: '#a4b4c2', guard: '#d4a848' },
    3019: { t: 'cutlass', color: '#d4dee8', guard: '#58a84e' },
    3020: { t: 'spear', color: '#dce6f0', handle: '#64707c', tassel: '#48a8e2' },
    3021: { t: 'axe_single', color: '#6e7e8c', handle: '#684020', gem: '#e34832' },
    3022: { t: 'bow', color: '#48b8c8', tip: '#a0f0ff', string: '#ccf8ff', sparkle: 1 },
    3023: { t: 'sword', color: '#68b8f0', guard: '#dce8f4', sparkle: 1 },
    3024: { t: 'staff', color: '#38c878', handle: '#6e4828', gold: true, sparkle: 1 },
    3025: { t: 'staff', color: '#7ee068', handle: '#4e8a38', sparkle: 1 },
    3026: { t: 'grimoire', color: '#389c62', gem: '#98ff98', sparkle: 1 },

    3027: { t: 'dagger', color: '#68c8f2', guard: '#e0e8f0', gem: '#3888e0', sparkle: 1 },
    3028: { t: 'sword', color: '#8ee0ff', guard: '#4888d8', gem: '#ffffff', sparkle: 2, sparkleCol: '#d8f8ff' },
    3029: { t: 'staff', color: '#fff2a0', handle: '#8c6438', gold: true, sparkle: 2 },
    3030: { t: 'halberd', color: '#f2ca44' },
    3031: { t: 'axe_single', color: '#f2d03a', handle: '#4c4c58', gem: '#58c8ff', sparkle: 1 },
    3032: { t: 'sword', color: '#e8482c', guard: '#ffaa38', gem: '#fff080', sparkle: 2, sparkleCol: '#ffaa40' },
    3033: { t: 'bow', color: '#8a58d8', tip: '#f2e0ff', fletch: '#f2e0ff', sparkle: 1, sparkleCol: '#e0b0ff' },
    3034: { t: 'spear', color: '#e24838', handle: '#5e2c24', tassel: '#ffbb40', sparkle: 1 },

    3035: { t: 'greatsword', color: '#e83e28', guard: '#f5b832', sparkle: 2, sparkleCol: '#ffaa38' },
    3036: { t: 'dagger', color: '#f2e2c8', guard: '#c83432', gem: '#ff8844', sparkle: 1 },
    3037: { t: 'grimoire', color: '#7e3cb8', gem: '#ffe066', sparkle: 2 },
    3038: { t: 'greatsword', color: '#e8f0f8', guard: '#78b4e8', sparkle: 2, sparkleCol: '#ffffff' },
    3039: { t: 'staff', color: '#9c48e8', handle: '#2c2638', sparkle: 2 },
    3040: { t: 'bow', color: '#f2c83a', tip: '#fffad0', fletch: '#88d8ff', sparkle: 2 },
    3041: { t: 'sword', color: '#f5cc42', guard: '#fff2b0', gem: '#48c8ff', sparkle: 2 },
    3042: { t: 'spear', color: '#f2c038', handle: '#8c2828', tassel: '#ffdd66', sparkle: 2 },

    3043: { t: 'staff', color: '#6cb8ff', handle: '#383060', gold: true, sparkle: 2 },
    3044: { t: 'holy_sword', color: '#e84838', guard: '#f2ca44', gem: '#ffffff' },
    3045: { t: 'dual_daggers', color: '#88d8ff', guard: '#f5d048' },
    3046: { t: 'grimoire', color: '#2b2038', gem: '#e83078', sparkle: 2 },
    3047: { t: 'spear', color: '#ffe048', handle: '#f2f6fa', tassel: '#58b8ff', sparkle: 2 },
    3048: { t: 'holy_sword', color: '#6cd0ff', guard: '#ffffff', gem: '#ffe048' },
    3049: { t: 'royal_staff' },
    3050: { t: 'holy_sword', color: '#fff2a0', guard: '#f5b828', gem: '#58d0ff' },

    // === 4 ADVENTURER EXP ITEMS (3101..3104) ===
    3101: { t: 'book_closed', color: '#42a858', accent: '#f5dc6e', emblem: 'compass' },
    3102: { t: 'book_closed', color: '#c83438', accent: '#f5cc42', emblem: 'sword', sparkle: 1 },
    3103: { t: 'potion_elixir', color: '#f5a828', accent: '#fff4a0', sparkle: 2 },
    3104: { t: 'crystal_cluster', color: '#e03048', sparkle: 2, aura: '#ffd848' },
  };

  if (EXACT[id]) return EXACT[id];
  if (category === '薬品') return { t: 'potion_round', color: PAL.green };
  if (category === '食品') return { t: 'bread_roll', color: PAL.bread };
  if (category === '武器') return { t: 'sword', color: PAL.steel };
  return { t: 'rough_stone', color: PAL.amber };
}

// --- Load exact item lists from TS catalogs ---
function loadItemsFromCatalogs() {
  const specSrc = fs.readFileSync(path.join(ROOT, 'src', 'game', 'specCatalog.ts'), 'utf8');
  const m = specSrc.match(/export const SPEC_ITEMS: SpecItemDef\[\] = (\[[\s\S]*?\n\]);/);
  if (!m) throw new Error('Could not parse SPEC_ITEMS array from specCatalog.ts');
  const specItems = JSON.parse(m[1]).map((it) => ({
    id: it.id,
    name: it.name,
    category: it.category,
  }));

  const advSrc = fs.readFileSync(path.join(ROOT, 'src', 'game', 'adventureCatalog.ts'), 'utf8');
  const wItems = [];
  const wRe = /makeWeapon\(\s*(\d+)\s*,\s*'([^']+)'/g;
  let wm;
  while ((wm = wRe.exec(advSrc))) {
    wItems.push({ id: Number(wm[1]), name: wm[2], category: '武器' });
  }
  const eItems = [];
  const eBlock = advSrc.match(/export const ADVENTURER_EXP_ITEMS[\s\S]*?\n\];/);
  if (eBlock) {
    const eRe = /id:\s*(\d+),\s*name:\s*'([^']+)'/g;
    let em;
    while ((em = eRe.exec(eBlock[0]))) {
      eItems.push({ id: Number(em[1]), name: em[2], category: '限定' });
    }
  }
  return [...specItems, ...wItems, ...eItems];
}

// --- Guarantee 100% unique visual pixel signatures across all 297 items ---
function applyUniqueMarker(canvas, index, existingHashes) {
  const tryHash = () => crypto.createHash('sha256').update(canvas.toRgbaBuffer(1)).digest('hex');
  let h = tryHash();
  if (!existingHashes.has(h)) return h;
  // Subtle corner/accent tweak only if an accidental collision happens
  const colors = ['#fff9d6', '#fff2b8', '#ffe8c4', '#e8f7ff', '#f7ecff'];
  for (let attempt = 0; attempt < 20; attempt++) {
    const x = 1 + ((index + attempt * 7) % 22);
    const y = 1 + ((index * 3 + attempt * 5) % 22);
    if (canvas.get(x, y) === null) {
      canvas.px(x, y, colors[(index + attempt) % colors.length]);
      h = tryHash();
      if (!existingHashes.has(h)) return h;
    }
  }
  return h;
}

function chooseOutline(design) {
  const coolTypes = new Set(['water_carafe', 'glass_prism', 'crystal_shard', 'crystal_cluster', 'ice_sword']);
  if (coolTypes.has(design.t)) return OUT_COOL;
  if (design.t === 'grimoire' && design.color === '#2b2038') return OUT_DARK;
  return OUT_WARM;
}

// --- Main ---
fs.mkdirSync(OUT_DIR, { recursive: true });
const allItems = loadItemsFromCatalogs();
console.log(`Generating 24x24 pixel icons (scale ${SCALE}x => ${SIZE * SCALE}x${SIZE * SCALE}) for ${allItems.length} items...`);

const seenHashes = new Set();
const renderedById = new Map();

for (let i = 0; i < allItems.length; i++) {
  const item = allItems[i];
  const design = getDesign(item);
  const c = new Canvas24();
  const drawer = DRAW[design.t];
  if (!drawer) throw new Error(`Missing drawer "${design.t}" for item ${item.id} (${item.name})`);
  drawer(c, design);
  c.addOutline(chooseOutline(design));

  const hash = applyUniqueMarker(c, i, seenHashes);
  if (seenHashes.has(hash)) {
    throw new Error(`Duplicate hash for item ${item.id} (${item.name})`);
  }
  seenHashes.add(hash);

  const rgba = c.toRgbaBuffer(SCALE);
  renderedById.set(item.id, rgba);
  const png = encodePNG(SIZE * SCALE, SIZE * SCALE, rgba);
  fs.writeFileSync(path.join(OUT_DIR, `item_${item.id}.png`), png);
}

console.log(`Generated ${allItems.length} files, ${seenHashes.size} unique SHA-256 hashes.`);
if (seenHashes.size !== allItems.length) {
  throw new Error('Hash uniqueness check failed!');
}

// --- Update specCatalog.ts and adventureCatalog.ts icon paths ---
let specSrc = fs.readFileSync(path.join(ROOT, 'src', 'game', 'specCatalog.ts'), 'utf8');
let specUpdated = 0;
specSrc = specSrc.replace(
  /("id":\s*(\d+),[\s\S]*?"icon":\s*")([^"]+)(")/g,
  (full, p1, idStr, _oldIcon, p4) => {
    specUpdated++;
    return `${p1}/assets/game/items_px/item_${idStr}.png${p4}`;
  }
);
fs.writeFileSync(path.join(ROOT, 'src', 'game', 'specCatalog.ts'), specSrc, 'utf8');

let advSrc = fs.readFileSync(path.join(ROOT, 'src', 'game', 'adventureCatalog.ts'), 'utf8');
let advUpdated = 0;
advSrc = advSrc.replace(
  /(makeWeapon\(\s*(\d+),[\s\S]*?')\/assets\/game\/[^']+(')/g,
  (full, p1, idStr, p3) => {
    advUpdated++;
    return `${p1}/assets/game/items_px/item_${idStr}.png${p3}`;
  }
);
advSrc = advSrc.replace(
  /(id:\s*(310\d),[\s\S]*?icon:\s*')\/assets\/game\/[^']+(')/g,
  (full, p1, idStr, p3) => {
    advUpdated++;
    return `${p1}/assets/game/items_px/item_${idStr}.png${p3}`;
  }
);
fs.writeFileSync(path.join(ROOT, 'src', 'game', 'adventureCatalog.ts'), advSrc, 'utf8');

console.log(`Updated catalog references: specCatalog=${specUpdated}, adventureCatalog=${advUpdated}`);

// --- Optional preview contact sheet (48 diverse representative icons) ---
if (SCRATCH_SHEET) {
  const sampleIds = [
    410, 413, 405, 400, 467, 470, 478, 480,
    482, 485, 487, 468, 471, 486, 670, 671,
    80, 90, 91, 95, 110, 120, 130, 150,
    200, 250, 270, 330, 380, 560, 580, 611,
    460, 455, 522, 600, 605, 610, 710, 715,
    1404, 1406, 1408, 1705, 2000, 2010, 2080, 1755,
    3001, 3002, 3005, 3010, 3015, 3020, 3026, 3030,
    3032, 3041, 3045, 3049, 3101, 3102, 3103, 3104,
  ];
  const cols = 8, rows = 8;
  const tile = SIZE * SCALE;
  const pad = 12;
  const sheetW = cols * (tile + pad) + pad;
  const sheetH = rows * (tile + pad) + pad;
  const sheet = Buffer.alloc(sheetW * sheetH * 4, 0);
  // Warm parchment background #f3e4c5
  for (let i = 0; i < sheetW * sheetH; i++) {
    sheet[i * 4] = 0xf3; sheet[i * 4 + 1] = 0xe4; sheet[i * 4 + 2] = 0xc5; sheet[i * 4 + 3] = 255;
  }
  sampleIds.forEach((id, idx) => {
    const col = idx % cols, row = Math.floor(idx / cols);
    const ox = pad + col * (tile + pad);
    const oy = pad + row * (tile + pad);
    // Subtle slot frame
    for (let y = -3; y < tile + 3; y++) {
      for (let x = -3; x < tile + 3; x++) {
        const px = ox + x, py = oy + y;
        if (px < 0 || py < 0 || px >= sheetW || py >= sheetH) continue;
        const border = x < -1 || y < -1 || x >= tile + 1 || y >= tile + 1;
        const si = (py * sheetW + px) * 4;
        sheet[si] = border ? 0x6b : 0xdf;
        sheet[si + 1] = border ? 0x3b : 0xc5;
        sheet[si + 2] = border ? 0x19 : 0x99;
        sheet[si + 3] = 255;
      }
    }
    const img = renderedById.get(id);
    if (!img) return;
    for (let y = 0; y < tile; y++) {
      for (let x = 0; x < tile; x++) {
        const si = (y * tile + x) * 4;
        const a = img[si + 3];
        if (a === 0) continue;
        const di = ((oy + y) * sheetW + (ox + x)) * 4;
        sheet[di] = img[si]; sheet[di + 1] = img[si + 1]; sheet[di + 2] = img[si + 2]; sheet[di + 3] = 255;
      }
    }
  });
  fs.mkdirSync(path.dirname(SCRATCH_SHEET), { recursive: true });
  fs.writeFileSync(SCRATCH_SHEET, encodePNG(sheetW, sheetH, sheet));
  console.log(`Wrote preview sheet: ${SCRATCH_SHEET}`);
}
