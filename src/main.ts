// Living fishtank: detailed pixel-art life inside a modern, softly lit, layered aquarium.
// Pixel sprites live on a crisp mid layer; light, depth, glow and particles are drawn in full resolution.
import './style.css';
import { Ambient } from './music';

const app = document.querySelector<HTMLElement>('#app');
if (app === null) throw new Error('Missing #app in index.html');

// ---------- DOM ----------
const canvas = document.createElement('canvas');
const ctx = canvas.getContext('2d')!;
app.append(canvas);

const panel = document.createElement('header');
panel.className = 'panel';
panel.innerHTML = '<span class="title">Living Fishtank</span>';
const lampBtn = document.createElement('button');
lampBtn.type = 'button';
const sndBtn = document.createElement('button');
sndBtn.type = 'button';
panel.append(lampBtn, sndBtn);

const hint = document.createElement('p');
hint.className = 'hint';
hint.textContent = 'TAP THE WATER TO FEED  ·  ♪ MUSIC STARTS ON FIRST TAP';

const intro = document.createElement('div');
intro.className = 'intro';
intro.innerHTML = '<h1>LIVING FISHTANK</h1><p>a little world under glass</p><p class="blink">▶ tap to dive in</p>';

app.append(panel, hint, intro);

// ---------- helpers ----------
const rand = (a: number, b: number): number => a + Math.random() * (b - a);
const clamp = (v: number, a: number, b: number): number => Math.max(a, Math.min(b, v));
const TAU = Math.PI * 2;
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => (v + 0.5) / 16);
const bayer = (x: number, y: number): number => BAYER[(y & 3) * 4 + (x & 3)]!;
/** Pick a colour from a ramp with ordered dithering between neighbouring shades. */
function ramp(p: readonly string[], t: number, x: number, y: number): string {
  const v = clamp(t, 0, 0.9999) * (p.length - 1);
  const i = Math.floor(v);
  return v - i > bayer(x, y) ? p[Math.min(p.length - 1, i + 1)]! : p[i]!;
}
function hash(x: number, y: number): number {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return s - Math.floor(s);
}
function noise(x: number, y: number): number {
  const xi = Math.floor(x), yi = Math.floor(y);
  const xf = x - xi, yf = y - yi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  const a = hash(xi, yi), b = hash(xi + 1, yi), c = hash(xi, yi + 1), d = hash(xi + 1, yi + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.ceil(w));
  c.height = Math.max(1, Math.ceil(h));
  return [c, c.getContext('2d')!];
}

// ---------- pixel sprites ----------
// A pixel function returns a colour, '' for a see-through hole (no outline) or null for empty.
type PixFn = (px: number, py: number, x: number, y: number) => string | null;

function buildSprite(w: number, h: number, fn: PixFn, outline: string | null): HTMLCanvasElement {
  const grid: (string | null)[] = [];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) grid.push(fn(x + 0.5, y + 0.5, x, y));
  const at = (x: number, y: number): string | null =>
    x < 0 || y < 0 || x >= w || y >= h ? null : grid[y * w + x] ?? null;
  const [c, g] = makeCanvas(w + 2, h + 2);
  for (let y = -1; y <= h; y++) {
    for (let x = -1; x <= w; x++) {
      const v = at(x, y);
      if (v) {
        g.fillStyle = v;
        g.fillRect(x + 1, y + 1, 1, 1);
      } else if (v === null && outline) {
        if (at(x - 1, y) || at(x + 1, y) || at(x, y - 1) || at(x, y + 1)) {
          g.fillStyle = outline;
          g.fillRect(x + 1, y + 1, 1, 1);
        }
      }
    }
  }
  return c;
}

function flipped(src: HTMLCanvasElement): HTMLCanvasElement {
  const [c, g] = makeCanvas(src.width, src.height);
  g.scale(-1, 1);
  g.drawImage(src, -src.width, 0);
  return c;
}

type Species = 'tetra' | 'guppy' | 'goldie' | 'angel' | 'pleco';

interface SpriteDef { w: number; h: number; outline: (hue: number) => string; fn: (s: number, hue: number) => PixFn }

const EYE = (x: number, y: number, ex: number, ey: number, iris = '#0b0b12', ring = '#e8e4d4'): string | null => {
  const dx = x - ex, dy = y - ey;
  if (dx === 0 && dy === 0) return '#ffffff';
  if ((dx === 1 && dy === 0) || (dx === 0 && dy === 1) || (dx === 1 && dy === 1)) return iris;
  if (dx >= -1 && dx <= 2 && dy >= -1 && dy <= 2 && Math.abs(dx - 0.5) + Math.abs(dy - 0.5) < 2.5) return ring;
  return null;
};

const SPRITES: Record<Species, SpriteDef> = {
  tetra: {
    w: 24, h: 11, outline: () => '#10262e',
    fn: (s) => (px, py, x, y) => {
      const cx = 14.5, cy = 5.5, rx = 8.6;
      const back = clamp((cx - px) / rx, 0, 1);
      const ry = 3.5 * (1 - back * 0.42);
      const nx = (px - cx) / rx, ny = (py - cy) / ry;
      if (nx * nx + ny * ny <= 1) {
        if (x === 20 && y === 4) return '#ffffff';
        if ((x === 20 || x === 21) && (y === 4 || y === 5) ) return '#0b0b12';
        if (x === 19 && (y === 4 || y === 5)) return '#cfdcd8';
        if (ny < -0.52) return ramp(['#3f524e', '#5b716c', '#7b928c', '#9cb1aa'], (ny + 1) * 1.6 + nx * 0.2, x, y);
        if (ny < -0.02 && px > 6.5) {
          if (Math.abs(ny + 0.27) < 0.12) return nx > 0.45 ? '#7fe9ff' : '#c6fbff';
          return nx > 0.5 ? '#1c98d0' : '#2fe0ff';
        }
        if (ny > 0.18 && px < cx + 1.5) return ramp(['#9c1426', '#d42234', '#ff4d5e', '#ff8a8a'], 0.95 - ny * 0.7 + nx * 0.25, x, y);
        return ramp(['#9fb0b4', '#c6d4d8', '#e6eff1', '#ffffff'], 0.85 - ny * 0.6 + nx * 0.15, x, y);
      }
      const u = 6.4 - px;
      if (u > 0 && u < 6) {
        const off = s * u * 0.32;
        const spread = 0.7 + u * 0.72;
        const d = Math.abs(py - cy - off);
        if (d <= spread && !(u > 3.6 && d < (u - 3.6) * 0.9)) {
          if (u > 3.8 && (x + y) % 2) return '';
          return y % 2 ? '#cde3ea' : '#a5c3cc';
        }
      }
      if (py > cy + 2.6 && py < cy + 4.6 && px > 11 && px < 14.5 - (py - cy - 2.6) * 1.2) return (x + y) % 2 ? '#c2dae0' : '';
      if (py < cy - 2.8 && py > cy - 4.6 && px > 10 && px < 13 - (cy - 2.8 - py) * 0.8) return (x + y) % 2 ? '#b8cfd4' : '';
      return null;
    },
  },
  guppy: {
    w: 32, h: 17, outline: (h) => `hsl(${h}, 55%, 16%)`,
    fn: (s, hue) => {
      const tail = [`hsl(${hue}, 75%, 30%)`, `hsl(${hue}, 85%, 45%)`, `hsl(${hue + 18}, 95%, 58%)`, `hsl(${hue + 40}, 100%, 70%)`, `hsl(${hue + 60}, 100%, 84%)`];
      return (px, py, x, y) => {
        const cx = 22, cy = 8.5, rx = 7.6;
        const back = clamp((cx - px) / rx, 0, 1);
        const ry = 2.9 * (1 - back * 0.35);
        const nx = (px - cx) / rx, ny = (py - cy) / ry;
        if (nx * nx + ny * ny <= 1) {
          const e = EYE(x, y, 26, 7, '#0b0b12', '#dfe6e0');
          if (e) return e;
          if (nx < -0.25) return ramp(tail, 0.55 - ny * 0.25 + hash(x, y) * 0.2, x, y);
          if (ny < -0.3) return ramp(['#5d6d66', '#7d8f87', '#a2b2aa'], (ny + 1) * 1.4, x, y);
          return ramp(['#b5c4bd', '#d8e3dc', '#f4faf6'], 0.7 - ny * 0.4, x, y);
        }
        const u = 15.2 - px;
        if (u > 0 && u < 15) {
          const off = s * u * u * 0.022;
          const spread = 1.1 + u * 0.48;
          const dy = py - cy - off;
          const d = Math.abs(dy);
          const k = u > 11 ? (dy / spread) ** 2 + ((u - 11) / 3.6) ** 2 : 0;
          if (d <= spread && k <= 1) {
            if (u > 10 && (x + y) % 2) return '';
            if ((x * 3 + y * 5) % 11 === 0) return tail[0]!;
            const ray = Math.abs(Math.round(dy * 1.3)) % 3 === 0;
            return ramp(tail, 0.3 + u * 0.045 + (ray ? 0.18 : 0), x, y);
          }
        }
        // dorsal fin
        if (py < cy - 2 && py > cy - 6 && px > 13 + (cy - 2 - py) * 0.6 && px < 19 - (cy - 2 - py) * 0.9) {
          return (x + y) % 3 === 0 ? '' : ramp(tail, 0.6, x, y);
        }
        return null;
      };
    },
  },
  goldie: {
    w: 42, h: 28, outline: () => '#4c1404',
    fn: (s) => {
      const body = ['#6e1906', '#a8320a', '#d85414', '#f9771f', '#ff9d40', '#ffc26a', '#ffe5a8'];
      const fin = ['#c8460e', '#ff7a24', '#ffa850', '#ffd59a', '#fff1d4'];
      return (px, py, x, y) => {
        const cx = 27, cy = 14, rx = 10.5, ry = 8;
        const nx = (px - cx) / rx, ny = (py - cy) / ry;
        if (nx * nx + ny * ny <= 1) {
          const e = EYE(x, y, 32, 11, '#140606', '#ffe9c2');
          if (e) return e;
          if (x === Math.round(cx + rx) - 1 && y === cy + 1) return '#6e1906';
          if ((nx - 0.28) ** 2 + (ny + 0.55) ** 2 < 0.025) return '#fff6dc';
          let t = 0.5 + ny * 0.38 - nx * 0.04;
          if (Math.abs(nx - 0.44 + ny * ny * 0.22) < 0.05 && Math.abs(ny) < 0.8) t -= 0.22;
          if (nx < 0.4 && y % 2 === 0 && (x + (Math.floor(y / 2) % 2) * 2) % 4 === 0) t += 0.14;
          return ramp(body, t, x, y);
        }
        // tail: big forked fan, bending with the swim stroke
        const u = 18 - px;
        if (u > 0 && u < 17.5) {
          const off = s * u * u * 0.024;
          const spread = 2.4 + u * 0.7;
          const dy = py - cy - off;
          const d = Math.abs(dy);
          if (d <= spread && !(u > 8 && d < (u - 8) * 0.55)) {
            if (u > 11 && (x + y) % 2) return '';
            if (u > 14.5 && (x + y) % 3) return '';
            const ray = Math.floor(d / spread * 6 + u * 0.12) % 2;
            return ramp(fin, 0.2 + u * 0.04 + ray * 0.2, x, y);
          }
        }
        // dorsal
        const ax = cx - 3, ay = cy - ry - 5.5;
        if (px > cx - 9 && px < cx + 3 && py < cy - ry + 2 && py >= ay + Math.abs(px - ax) * 0.75) {
          if (py < ay + 2.5 && (x + y) % 2) return '';
          return ramp(fin, 0.25 + (cy - py) * 0.04 + (x % 2) * 0.15, x, y);
        }
        // pectoral + ventral fins
        if ((px - (cx + 1)) ** 2 / 10 + (py - (cy + 5)) ** 2 / 2 <= 1 && py > cy + 4) return (x + y) % 2 ? ramp(fin, 0.6, x, y) : '';
        if (py > cy + ry - 1 && py < cy + ry + 4 && px > cx - 6 && px < cx - 1 - (py - cy - ry) * 0.8) return (x + y) % 3 ? ramp(fin, 0.45, x, y) : '';
        return null;
      };
    },
  },
  angel: {
    w: 36, h: 52, outline: () => '#26241c',
    fn: (s) => {
      const body = ['#6f6a58', '#9c9680', '#c7c1a6', '#e6e0c8', '#f8f5e8', '#ffffff'];
      const fin = ['#8f886e', '#bcb596', '#e2dcc0', '#f8f4e4'];
      return (px, py, x, y) => {
        const cx = 22, cy = 26, rx = 9.8, ry = 10.8;
        const nx = (px - cx) / rx, ny = (py - cy) / ry;
        const inBody = Math.abs(nx) ** 1.7 + Math.abs(ny) ** 1.7 <= 1 && px < cx + rx * (1 - Math.abs(ny) * 0.6);
        const stripe = (bx: number): number => Math.abs(px - (bx + ny * ny * 1.4));
        if (inBody) {
          const e = EYE(x, y, 27, 22, '#160808', '#c8442c');
          if (e) return e;
          for (const bx of [26, 19.5, 13]) {
            const d = stripe(bx);
            if (d < 0.9) return '#2b2720';
            if (d < 1.6) return (x + y) % 2 ? '#2b2720' : '#6f6a58';
          }
          if ((x * 5 + y * 3) % 13 === 0) return '#cfe4f0';
          return ramp(body, 0.75 - ny * 0.25 - Math.abs(nx) * 0.15 + noise(x * 0.4, y * 0.4) * 0.15, x, y);
        }
        // dorsal and anal fins sweeping back into long points
        const ay = Math.abs(py - cy);
        if (ay > 5 && ay < 25.5) {
          const centre = cx - 1 - (ay - 5) * 0.72;
          const width = 3.6 - (ay - 5) * 0.12;
          if (Math.abs(px - centre) < width) {
            if (ay > 15 && (x + y) % 2) return '';
            for (const bx of [19.5, 13]) if (Math.abs(px - bx - (ay - 5) * -0.2) < 1) return '#4a453a';
            return ramp(fin, 0.8 - (ay - 5) * 0.03 + (y % 2) * 0.12, x, y);
          }
        }
        // ventral filaments
        if (py > cy + 7 && py < cy + 25 && Math.abs(px - (cx + 3 - (py - cy - 7) * 0.3)) < 0.6) return '#f0ead2';
        // tail
        const u = 13.5 - px;
        if (u > 0 && u < 10) {
          const off = s * u * 0.32;
          const spread = 2 + u * 0.85;
          const d = Math.abs(py - cy - off);
          if (d <= spread && !(u > 6 && d < (u - 6) * 0.9)) return (x + y) % 2 || u < 3 ? ramp(fin, 0.6, x, y) : '';
        }
        return null;
      };
    },
  },
  pleco: {
    w: 46, h: 16, outline: () => '#120c06',
    fn: (s) => {
      const body = ['#1e160c', '#2e2214', '#43331f', '#5c472c', '#76603c'];
      return (px, py, x, y) => {
        const cx = 27, cy = 9.5, rx = 17.5;
        const back = clamp((cx - px) / rx, 0, 1);
        const ry = 4.6 * (1 - back * 0.5);
        const nx = (px - cx) / rx, ny = (py - cy) / ry;
        if (nx * nx + ny * ny <= 1 && py < cy + 3.6) {
          if ((x === 39 || x === 40) && y === 6) return x === 39 ? '#e8d6a0' : '#0e0a06';
          const v = Math.sin(x * 0.9) * Math.sin(y * 1.3 + x * 0.45);
          if (v > 0.55) return '#c49a58';
          return ramp(body, 0.6 - ny * 0.25 + noise(x * 0.3, y * 0.5) * 0.3, x, y);
        }
        // sail fin
        if (px > cx - 7 && px < cx + 7 && py < cy - ry + 1.5 && py > cy - 10 + Math.abs(px - (cx - 2)) * 0.45) {
          if (Math.sin(x * 1.1 + y * 0.7) > 0.6) return '#a88448';
          return (x + y) % 5 === 0 ? '' : '#2e2214';
        }
        // pectoral fins
        if (py > cy + 2.5 && py < cy + 6 && px > cx + 3 && px < cx + 10 - (py - cy - 2.5) * 1.3) return (x + y) % 2 ? '#43331f' : '#76603c';
        const u = 10.5 - px;
        if (u > 0 && u < 10) {
          const off = s * u * 0.25;
          const spread = 1 + u * 0.6;
          const d = Math.abs(py - cy - off);
          if (d <= spread && !(u > 5 && d < (u - 5) * 0.8)) return Math.sin(u * 1.4) > 0.5 ? '#a88448' : '#2e2214';
        }
        return null;
      };
    },
  },
};

const FRAMES = [0, 0.55, 1, 0.55, 0, -0.55, -1, -0.55];
const spriteCache = new Map<string, HTMLCanvasElement>();
function fishSprite(sp: Species, frame: number, hue: number, left: boolean): HTMLCanvasElement {
  const key = `${sp}:${frame}:${hue}:${left ? 1 : 0}`;
  let s = spriteCache.get(key);
  if (!s) {
    if (left) {
      s = flipped(fishSprite(sp, frame, hue, false));
    } else {
      const def = SPRITES[sp];
      s = buildSprite(def.w, def.h, def.fn(FRAMES[frame % FRAMES.length]!, hue), def.outline(hue));
    }
    spriteCache.set(key, s);
  }
  return s;
}

const shell = ['#5c2a0c', '#8c4416', '#c0661e', '#e8903a', '#ffbe6a', '#ffe2a8'];
const snailSprites = [false, true].map((left) => {
  const s = buildSprite(22, 15, (px, py, x, y) => {
    const d = Math.hypot(px - 8.5, py - 6.5);
    if (d <= 6.2 && py < 12) {
      const a = Math.atan2(py - 6.5, px - 8.5);
      const band = (d * 0.85 + (a / TAU) * 1.7 + 10) % 1.7;
      let t = 0.75 - (py - 2) / 14 - (px - 3) / 28;
      if (band < 0.45) t -= 0.35;
      if (d < 1.2) t = 0.1;
      if ((px - 6.5) ** 2 + (py - 3.5) ** 2 < 2) return '#fff4d8';
      return ramp(shell, t, x, y);
    }
    const foot = ['#8a7a58', '#b6a47c', '#d8c8a0', '#efe2c0'];
    if (y >= 11 && y <= 13 && x >= 1 && x <= 20 - (y - 11)) return ramp(foot, 0.9 - (y - 11) * 0.3, x, y);
    if (y >= 8 && y <= 11 && x >= 15 && x <= 19) return ramp(foot, 0.7, x, y);
    if ((x === 19 && y === 7) || (x === 20 && y === 6) || (x === 21 && y === 5)) return '#c8b68c';
    if ((x === 17 && y === 7) || (x === 17 && y === 6) || (x === 18 && y === 5)) return '#c8b68c';
    if ((x === 21 && y === 4) || (x === 18 && y === 4)) return '#1a120a';
    return null;
  }, '#2a1a0c');
  return left ? flipped(s) : s;
});

const shrimpSprites = [0, 1].flatMap((frame) => [false, true].map((left) => {
  const pal = ['#6a0a12', '#a8141e', '#e0283a', '#ff5a60', '#ffa2a0'];
  const s = buildSprite(18, 10, (px, py, x, y) => {
    // curved body
    const arc = 5 - Math.sin((px / 15) * Math.PI) * 2.6;
    const thick = 2.2 * Math.sin(clamp((px - 1) / 14, 0, 1) * Math.PI) + 0.4;
    if (px > 1 && px < 15.5 && Math.abs(py - arc) < thick) {
      if (x === 13 && y === Math.round(arc) - 1) return '#0a0606';
      return ramp(pal, 0.75 - (py - arc) / thick * 0.35 + ((x % 3 === 0) ? -0.15 : 0), x, y);
    }
    if (px < 2.5 && py > 3 && py < 8) return (x + y) % 2 ? '#ff7a7a' : '';
    // legs
    if (y >= 7 && y <= 8 && x >= 5 && x <= 12 && (x + frame) % 2 === 0) return '#c81e2c';
    // antennae
    if (y === 2 && x >= 15) return '#e8606a';
    if (y === 3 && x === 15) return '#e8606a';
    if (y === 1 && x === 17) return '#e8606a';
    return null;
  }, '#3a0408');
  return left ? flipped(s) : s;
}));

function chestSprite(open: boolean): HTMLCanvasElement {
  const wood = ['#2a1406', '#46240c', '#6a3a16', '#8c5222', '#aa6c32'];
  const gold = ['#6a4608', '#a87414', '#e0a828', '#ffd650', '#fff4b8'];
  return buildSprite(40, 34, (px, py, x, y) => {
    const lidTop = open ? 0 : 8;
    // base box
    if (y >= 18 && y <= 33 && x >= 2 && x <= 37) {
      if (x >= 17 && x <= 22 && y >= 19 && y <= 25) {
        if ((x === 19 || x === 20) && y >= 21 && y <= 23) return '#0a0602';
        return ramp(gold, 0.85 - (y - 19) * 0.08, x, y);
      }
      if (x === 6 || x === 7 || x === 32 || x === 33 || y === 18 || y === 19) return ramp(gold, 0.75 - (y - 18) * 0.03 - (x % 2) * 0.1, x, y);
      if ((y - 18) % 5 === 0) return wood[0]!;
      return ramp(wood, 0.7 - (y - 18) * 0.025 + (noise(x * 0.5, y * 3) - 0.5) * 0.4, x, y);
    }
    if (open) {
      // treasure peeking out
      if (y >= 13 && y <= 17 && x >= 3 && x <= 36) {
        const hill = 13 + Math.abs(x - 20) * 0.18;
        if (y >= hill) {
          if ((x === 12 && y === 15) || (x === 27 && y === 14)) return '#38e6ff';
          if (x === 21 && y === 14) return '#ff4a8a';
          if ((x * 7 + y * 3) % 9 === 0) return '#fffbe0';
          return ramp(gold, 0.55 + Math.sin(x * 1.3 + y) * 0.25, x, y);
        }
      }
      // lid thrown back
      if (y >= 2 && y <= 12 && x >= 3 && x <= 36) {
        if (y >= 9) return ramp(['#1a0c04', '#2a1406'], (y - 9) / 3, x, y);
        if (x === 7 || x === 32) return ramp(gold, 0.6, x, y);
        return ramp(wood, 0.55 - (y - 2) * 0.03 + (noise(x * 0.5, y * 3) - 0.5) * 0.4, x, y);
      }
      return null;
    }
    // closed rounded lid
    const top = lidTop + ((px - 20) / 18) ** 2 * 6;
    if (y >= 8 && y <= 17 && x >= 2 && x <= 37 && py >= top) {
      if (x === 6 || x === 7 || x === 32 || x === 33 || y === 17) return ramp(gold, 0.8 - (y - 8) * 0.03 - (x % 2) * 0.1, x, y);
      if (py < top + 1.2) return wood[4]!;
      return ramp(wood, 0.75 - (y - 8) * 0.04 + (noise(x * 0.5, y * 3) - 0.5) * 0.4, x, y);
    }
    return null;
  }, '#140a02');
}
let chestClosed: HTMLCanvasElement;
let chestOpen: HTMLCanvasElement;

// ---------- pixel light sprites ----------
// Light, glow and bubbles live on the same pixel grid as everything else, built from dithered pixels.
function haloSprite(w: number, h: number, color: string): HTMLCanvasElement {
  const [c, g] = makeCanvas(w, h);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const d = ((x + 0.5 - w / 2) / (w / 2)) ** 2 + ((y + 0.5 - h / 2) / (h / 2)) ** 2;
      const v = 1 - d;
      if (v <= 0 || v < bayer(x, y) * 0.9) continue;
      g.fillStyle = v > 0.55 ? color : color.replace(/[\d.]+\)$/, '0.45)');
      g.fillRect(x, y, 1, 1);
    }
  }
  return c;
}
const HALO_CYAN = haloSprite(30, 14, 'rgba(80, 235, 255, 1)');
const HALO_GOLD = haloSprite(64, 40, 'rgba(255, 196, 80, 1)');
const HALO_WARM = haloSprite(26, 26, 'rgba(255, 170, 110, 1)');

const bubbleSprites = [1, 2, 3, 4].map((r) =>
  buildSprite(r * 2 + 1, r * 2 + 1, (px, py, x, y) => {
    const d = Math.hypot(px - (r + 0.5), py - (r + 0.5));
    if (r === 1) return d < 1.2 ? (x === 1 && y === 1 ? '#ffffff' : '#a8ecff') : null;
    if (x === r - 1 && y === r - 1) return '#ffffff';
    if (d > r - 0.75 && d <= r + 0.5) return y > r ? '#78d0ec' : '#c4f4ff';
    if (r >= 3 && (x + y) % 2 === 0 && d < r - 0.75) return 'rgba(190, 240, 255, 0.22)';
    return null;
  }, null),
);

function raySprite(w: number, h: number, slope: number): HTMLCanvasElement {
  const [c, g] = makeCanvas(w + h * slope + h * 0.08 + 4, h);
  for (let y = 0; y < h; y++) {
    const ww = w + y * 0.08;
    const vf = (1 - y / h) ** 1.3;
    for (let k = 0; k < ww; k++) {
      const e = 1 - Math.abs((k / ww) * 2 - 1);
      const v = Math.pow(e, 0.8) * vf;
      const x = Math.round(y * slope + k);
      if (v < bayer(x, y) * 0.95 + 0.03) continue;
      g.fillStyle = v > 0.5 ? 'rgba(235, 255, 245, 0.9)' : 'rgba(215, 250, 240, 0.5)';
      g.fillRect(x, y, 1, 1);
    }
  }
  return c;
}
let rays: { spr: HTMLCanvasElement; base: number; phase: number }[] = [];

// ---------- world state ----------
let W = 0, H = 0;
let P = 3; // CSS px per tank pixel
let LW = 0, LH = 0; // tank size in pixels
const PAR = 12; // parallax margin, in tank pixels
let sandTop = 0;
let lampOn = !location.hash.includes('night');
let light = 1;
let mx = 0, my = 0, tmx = 0, tmy = 0; // parallax

const music = new Ambient();
let wantSound = true;

const midx = ctx;
const [stat, statx] = makeCanvas(1, 1); // static sand, rocks, decor
const [far, farx] = makeCanvas(1, 1); // distant layer in foggy colours
const [front, frontx] = makeCanvas(1, 1); // half-res, drawn 2x: chunky near pixels
const [bg, bgx] = makeCanvas(1, 1); // dithered water backdrop
const [vig, vigx] = makeCanvas(1, 1);
const [cau, caux] = makeCanvas(1, 1);

const sandProfile: number[] = [];
const sandY = (x: number): number => sandProfile[clamp(Math.round(x), 0, LW - 1)] ?? LH;

interface Plant { x: number; h: number; blades: number; phase: number; kind: number; hue: number; lean: number }
interface Fish {
  sp: Species; x: number; y: number; vx: number; vy: number; face: number;
  speed: number; wag: number; tx: number; ty: number; retarget: number; hue: number;
  startle: number; full: number; bubbleT: number; bob: number;
}
interface Food { x: number; y: number; vy: number; wob: number; life: number; c: number }
interface Bubble { x: number; y: number; r: number; vy: number; wob: number }
interface Ripple { x: number; y: number; t: number }
interface Mote { x: number; y: number; z: number; vx: number; vy: number; tw: number }
interface Walker { x: number; dir: number; t: number; speed: number; pause: number }

let plants: Plant[] = [];
let farPlants: Plant[] = [];
let frontPlants: Plant[] = [];
const fish: Fish[] = [];
const food: Food[] = [];
const bubbles: Bubble[] = [];
const ripples: Ripple[] = [];
const motes: Mote[] = [];
const shrimps: Walker[] = [];
const snail: Walker = { x: 0, dir: 1, t: 0, speed: 2, pause: 0 };
const chest = { x: 0, open: false, t: 7 };
let bubblerX = 0;
const farSchool = { t: 0, n: 26, seeds: [] as number[] };

const SPEED: Record<Species, number> = { tetra: 46, guppy: 34, goldie: 22, angel: 14, pleco: 7 };

function pickTarget(f: Fish): void {
  f.tx = rand(24, LW - 24);
  if (f.sp === 'pleco') f.ty = sandY(f.tx) - 8;
  else if (f.sp === 'tetra') f.ty = rand(sandTop * 0.35, sandTop - 36);
  else if (f.sp === 'angel') f.ty = rand(sandTop * 0.25, sandTop - 70);
  else f.ty = rand(sandTop * 0.14, sandTop - 30);
  f.retarget = rand(4, 11);
}

function makeFish(sp: Species, x: number, y: number): Fish {
  const hues = [0, 25, 45, 160, 195, 270, 300, 330];
  const f: Fish = {
    sp, x, y, vx: rand(-5, 5), vy: 0, face: Math.random() < 0.5 ? 1 : -1,
    speed: SPEED[sp] * 0.75 * rand(0.85, 1.15), wag: Math.random() * 8, tx: x, ty: y, retarget: 0,
    hue: sp === 'guppy' ? hues[Math.floor(Math.random() * hues.length)]! : 0,
    startle: 0, full: rand(0, 8), bubbleT: rand(4, 20), bob: Math.random() * TAU,
  };
  pickTarget(f);
  return f;
}

function spawnBubble(x: number, y: number, r: number): void {
  bubbles.push({ x, y, r, vy: -(14 + r * 7 + rand(0, 6)), wob: Math.random() * TAU });
}

// ---------- static scene ----------
const SAND = ['#4a3018', '#6c4a26', '#8e6838', '#b08a4c', '#ceaa66', '#e6c886', '#f6e2a8'];
const ROCK = ['#22262e', '#323844', '#464e5c', '#5e6876', '#7a8490', '#9aa4ae', '#c0c8ce'];
const MOSS = ['#1e4418', '#2e6424', '#4a8a30', '#74b440', '#a8dc5c'];

function drawRock(g: CanvasRenderingContext2D, cx: number, by: number, R: number, hgt: number, seed: number): void {
  const a = seed * 10, b = seed * 20;
  const rad = (th: number): number => 1 + 0.13 * Math.sin(3 * th + a) + 0.07 * Math.sin(7 * th + b);
  for (let y = -Math.ceil(hgt * 1.3); y <= 3; y++) {
    for (let x = -Math.ceil(R * 1.3); x <= Math.ceil(R * 1.3); x++) {
      const nx = x / R, ny = y / hgt;
      const th = Math.atan2(ny, nx);
      const d = Math.hypot(nx, ny);
      const r = rad(th);
      if (d > r || y > 3) continue;
      const gx = cx + x, gy = by + y;
      const edge = d > r - 0.09;
      const n = noise(gx * 0.18, gy * 0.18) * 0.6 + noise(gx * 0.5, gy * 0.5) * 0.4;
      let t = 0.62 - ny * 0.32 - nx * 0.2 + (n - 0.5) * 0.45 - d * 0.18;
      if (Math.abs(noise(gx * 0.08 + 9, gy * 0.3) - 0.5) < 0.03) t -= 0.3; // cracks
      if (edge) t -= 0.25;
      let c = ramp(ROCK, t, gx, gy);
      if (ny < -0.35 && noise(gx * 0.25 + 40, gy * 0.25) > 0.5 - (-ny - 0.35) * 0.6) {
        c = ramp(MOSS, 0.4 + noise(gx * 0.7, gy * 0.7) * 0.6 - ny * 0.2, gx, gy);
      }
      g.fillStyle = c;
      g.fillRect(gx, gy, 1, 1);
    }
  }
}

function drawDriftwood(g: CanvasRenderingContext2D, x0: number, y0: number, len: number, dir: number): void {
  const wood = ['#2a1a0e', '#3e2816', '#5a3c20', '#7a5430', '#9c7044', '#c09060'];
  const branch = (sx: number, sy: number, ang: number, l: number, th: number): void => {
    for (let i = 0; i < l; i++) {
      const f = i / l;
      const x = sx + Math.cos(ang) * i;
      const y = sy + Math.sin(ang) * i + Math.sin(f * 5) * 2;
      const r = th * (1 - f * 0.65);
      for (let yy = -r; yy <= r; yy++) {
        for (let xx = -1; xx <= 1; xx++) {
          const gx = Math.round(x + xx), gy = Math.round(y + yy);
          const t = 0.7 - (yy / r) * 0.35 + (noise(gx * 0.9, gy * 0.15) - 0.5) * 0.5;
          g.fillStyle = Math.abs(yy) > r - 0.8 ? wood[0]! : ramp(wood, t, gx, gy);
          g.fillRect(gx, gy, 1, 1);
        }
      }
    }
  };
  branch(x0, y0, dir > 0 ? -0.18 : Math.PI + 0.18, len, 4.5);
  branch(x0 + dir * len * 0.45, y0 - len * 0.08, dir > 0 ? -0.95 : Math.PI + 0.95, len * 0.45, 2.6);
  branch(x0 + dir * len * 0.7, y0 - len * 0.12, dir > 0 ? -0.35 : Math.PI + 0.35, len * 0.32, 1.8);
}

function drawStatic(): void {
  stat.width = LW;
  stat.height = LH;
  const g = statx;
  // rocks first (sand covers their base)
  const nR = Math.max(2, Math.round(LW / 230));
  for (let i = 0; i < nR; i++) {
    const x = Math.round(((i + 0.5) / nR + rand(-0.12, 0.12)) * LW);
    const R = rand(34, 62);
    drawRock(g, x, sandY(x) + 4, R, R * rand(0.6, 0.9), Math.random());
    if (Math.random() < 0.7) drawRock(g, x + Math.round(R * rand(0.7, 1)) * (Math.random() < 0.5 ? 1 : -1), sandY(x) + 5, R * 0.45, R * 0.35, Math.random());
  }
  const dx = Math.round(rand(0.15, 0.45) * LW);
  drawDriftwood(g, dx, sandY(dx) - 2, Math.min(150, LW * 0.28), Math.random() < 0.5 ? 1 : -1);

  // sand with gentle ripples and lit crest
  for (let x = 0; x < LW; x++) {
    const top = sandY(x);
    for (let y = top; y < LH; y++) {
      const depth = (y - top) / Math.max(1, LH - top);
      const rip = Math.sin(x * 0.11 + noise(x * 0.02, y * 0.08) * 6 + y * 0.35) * 0.08;
      const grain = (hash(x, y) - 0.5) * 0.22;
      let t = 0.86 - depth * 0.62 + rip + grain;
      if (y - top < 2) t += 0.12;
      g.fillStyle = ramp(SAND, t, x, y);
      g.fillRect(x, y, 1, 1);
    }
  }
  // pebbles
  const PEB = [
    ['#3a3e48', '#5c6472', '#8a94a2', '#c4ccd4'],
    ['#5a2e1e', '#8e4c30', '#c47650', '#eaa882'],
    ['#4a4a3a', '#76765a', '#a8a888', '#dcdcc0'],
    ['#24303a', '#3c5262', '#5e7e90', '#9ab8c6'],
  ];
  for (let i = 0; i < LW / 6; i++) {
    const x = Math.round(rand(3, LW - 3));
    const y = Math.round(rand(sandY(x) + 4, LH - 3));
    const r = rand(1.2, 3.2) * (0.7 + (y - sandTop) / (LH - sandTop));
    const pal = PEB[i % PEB.length]!;
    for (let yy = -Math.ceil(r); yy <= Math.ceil(r); yy++) {
      for (let xx = -Math.ceil(r * 1.4); xx <= Math.ceil(r * 1.4); xx++) {
        const d = (xx / (r * 1.4)) ** 2 + (yy / r) ** 2;
        if (d > 1) continue;
        g.fillStyle = d > 0.75 && yy > 0 ? '#2a1c10' : ramp(pal, 0.7 - yy / r * 0.4 - xx / r * 0.1, x + xx, y + yy);
        g.fillRect(x + xx, y + yy, 1, 1);
      }
    }
  }
  // shells and a starfish
  for (let i = 0; i < Math.max(2, LW / 160); i++) {
    const x = Math.round(rand(10, LW - 10));
    const y = Math.round(rand(sandY(x) + 6, LH - 6));
    const pal = ['#a87a70', '#e0b4a4', '#fbe2d6', '#ffffff'];
    for (let k = 0; k < 5; k++) {
      for (let yy = -3; yy <= 0; yy++) {
        const xx = k - 2;
        if (Math.abs(xx) > 3 + yy) continue;
        g.fillStyle = ramp(pal, 0.4 + (k % 2) * 0.35 - yy * 0.05, x + xx, y + yy);
        g.fillRect(x + xx, y + yy, 1, 1);
      }
    }
  }
  const sx = Math.round(rand(0.55, 0.9) * LW);
  const sy = Math.round(rand(sandY(sx) + 8, LH - 10));
  for (let yy = -8; yy <= 8; yy++) {
    for (let xx = -8; xx <= 8; xx++) {
      const a = Math.atan2(yy, xx);
      const d = Math.hypot(xx, yy);
      const arm = 3 + 5 * Math.pow(Math.abs(Math.cos((a * 5) / 2 + 0.3)), 3);
      if (d > arm) continue;
      const t = 0.75 - d / 12 + (hash(xx, yy) - 0.5) * 0.2;
      g.fillStyle = d > arm - 0.9 ? '#5a1c08' : (xx + yy) % 3 === 0 ? '#ffd08a' : ramp(['#a83a12', '#e0601e', '#ff8a3a', '#ffb466'], t, xx, yy);
      g.fillRect(sx + xx, sy + yy, 1, 1);
    }
  }
  // marimo moss balls
  for (let i = 0; i < 2; i++) {
    const x = Math.round(rand(0.1, 0.9) * LW);
    const y = sandY(x) - 3;
    const r = rand(4, 6);
    for (let yy = -r - 1; yy <= r + 1; yy++) {
      for (let xx = -r - 1; xx <= r + 1; xx++) {
        const d = Math.hypot(xx, yy) + (hash(x + xx, y + yy) - 0.5) * 1.6;
        if (d > r) continue;
        g.fillStyle = ramp(MOSS, 0.75 - yy / r * 0.35 - xx / r * 0.1 + (hash(xx, yy) - 0.5) * 0.3, x + xx, y + yy);
        g.fillRect(x + xx, y + yy, 1, 1);
      }
    }
  }
  // bubbler stone
  const by = sandY(bubblerX);
  for (let yy = -6; yy <= 0; yy++) {
    for (let xx = -9; xx <= 9; xx++) {
      if ((xx / 9) ** 2 + ((yy + 1) / 6) ** 2 > 1) continue;
      g.fillStyle = ramp(['#2e3640', '#4a5662', '#6e7c88', '#9aa8b2'], 0.7 - (yy + 3) / 6 - xx / 30 + (hash(xx, yy) - 0.5) * 0.3, xx, yy);
      g.fillRect(bubblerX + xx, by + yy, 1, 1);
    }
  }
}

const WATER = ['#9af2e2', '#62dcd6', '#3cbccb', '#2698b6', '#1b7aa0', '#155e88', '#10466e', '#0b3356', '#082442'];
function hexRgb(h: string): [number, number, number] {
  return [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
}
const WATER_RGB = WATER.map(hexRgb);

function drawBackdrop(): void {
  const bw = LW + PAR * 2;
  bg.width = bw;
  bg.height = LH;
  const img = bgx.createImageData(bw, LH);
  const d = img.data;
  for (let y = 0; y < LH; y++) {
    for (let x = 0; x < bw; x++) {
      const sun = Math.max(0, 1 - Math.hypot((x - bw * 0.36) / (bw * 0.55), y / (LH * 0.6)));
      const t = clamp((y / (sandTop + 10)) * 0.9 - sun * 0.18 + 0.14, 0, 0.9999);
      const v = t * (WATER.length - 1);
      const i = Math.floor(v);
      const rgb = WATER_RGB[v - i > bayer(x, y) ? Math.min(WATER.length - 1, i + 1) : i]!;
      const o = (y * bw + x) * 4;
      d[o] = rgb[0]; d[o + 1] = rgb[1]; d[o + 2] = rgb[2]; d[o + 3] = 255;
    }
  }
  bgx.putImageData(img, 0, 0);
  // distant hills, flat colours with a dithered crest
  const hills = ['#11587a', '#0e4868'];
  hills.forEach((col, layer) => {
    for (let x = 0; x < bw; x++) {
      const top = Math.round(sandTop - (46 - layer * 20) + Math.sin(x * (0.014 + layer * 0.01) + layer * 2.1) * 10 + noise(x * 0.04, layer * 7) * 14);
      bgx.fillStyle = col;
      for (let y = top; y < LH; y++) if (y > top + 1 || (x + y) % 2 === 0) bgx.fillRect(x, y, 1, 1);
    }
  });

  // stepped, dithered vignette
  vig.width = LW;
  vig.height = LH;
  const vi = vigx.createImageData(LW, LH);
  const vd = vi.data;
  for (let y = 0; y < LH; y++) {
    for (let x = 0; x < LW; x++) {
      const dd = Math.hypot((x - LW / 2) / (LW / 2), (y - LH * 0.45) / (LH * 0.62));
      const v = clamp((dd - 0.92) / 0.5, 0, 1);
      if (v <= bayer(x, y)) continue;
      const o = (y * LW + x) * 4;
      vd[o] = 2; vd[o + 1] = 8; vd[o + 2] = 20;
      vd[o + 3] = v > 0.6 ? 110 : 55;
    }
  }
  vigx.putImageData(vi, 0, 0);
}

// ---------- setup ----------
function populate(): void {
  fish.length = 0;
  food.length = 0;
  bubbles.length = 0;
  shrimps.length = 0;

  sandProfile.length = 0;
  const seed = Math.random() * 10;
  for (let x = 0; x < LW; x++) {
    sandProfile.push(Math.round(sandTop + Math.sin(x * 0.012 + seed) * 6 + Math.sin(x * 0.037 + seed * 2) * 2.5 + noise(x * 0.05, seed) * 3));
  }
  bubblerX = Math.round(LW * (Math.random() < 0.5 ? rand(0.06, 0.14) : rand(0.86, 0.94)));
  chest.x = Math.round(LW * rand(0.55, 0.75));
  snail.x = rand(0.2, 0.8) * LW;

  plants = [];
  const nP = Math.max(7, Math.round(LW / 36));
  for (let i = 0; i < nP; i++) {
    const kind = Math.floor(rand(0, 3));
    plants.push({
      x: Math.round(rand(0.02, 0.98) * LW),
      h: Math.round(rand(0.22, kind === 2 ? 0.32 : 0.62) * sandTop),
      blades: kind === 2 ? Math.floor(rand(4, 7)) : Math.floor(rand(2, 5)),
      phase: rand(0, TAU), kind,
      hue: Math.random() < 0.3 ? 1 : 0,
      lean: rand(-0.3, 0.3),
    });
  }
  farPlants = [];
  for (let i = 0; i < Math.round(LW / 18); i++) {
    farPlants.push({ x: rand(0, 1), h: rand(0.25, 0.75), blades: Math.floor(rand(2, 5)), phase: rand(0, TAU), kind: 0, hue: 0, lean: rand(-0.3, 0.3) });
  }
  frontPlants = [];
  for (const side of [0.02, 0.97]) {
    frontPlants.push({ x: side, h: rand(0.35, 0.65), blades: Math.floor(rand(3, 6)), phase: rand(0, TAU), kind: 0, hue: 0, lean: side > 0.5 ? -0.4 : 0.4 });
  }

  const area = clamp((LW * LH) / (720 * 450), 0.35, 1.5);
  const add = (sp: Species, n: number, cx?: number, cy?: number): void => {
    for (let i = 0; i < Math.max(1, Math.round(n * area)); i++) {
      const x = cx !== undefined ? cx + rand(-40, 40) : rand(0.1, 0.9) * LW;
      const y = cy !== undefined ? cy + rand(-24, 24) : rand(0.2, 0.6) * sandTop;
      fish.push(makeFish(sp, x, y));
    }
  };
  add('tetra', 16, LW * 0.42, sandTop * 0.55);
  add('guppy', 6);
  add('goldie', 3);
  add('angel', 2);
  fish.push(makeFish('pleco', rand(0.2, 0.8) * LW, sandTop - 8));
  for (let i = 0; i < Math.max(2, Math.round(3 * area)); i++) {
    shrimps.push({ x: rand(0.1, 0.9) * LW, dir: Math.random() < 0.5 ? 1 : -1, t: Math.random() * 10, speed: rand(5, 9), pause: rand(0, 3) });
  }
  farSchool.seeds = Array.from({ length: farSchool.n }, () => Math.random());

  motes.length = 0;
  for (let i = 0; i < 160; i++) {
    motes.push({ x: Math.random(), y: Math.random(), z: Math.random(), vx: rand(-0.004, 0.004), vy: rand(0.002, 0.008), tw: Math.random() * TAU });
  }
}

function resize(): void {
  W = window.innerWidth;
  H = window.innerHeight;
  P = Math.max(2, Math.round(Math.min(W / 520, H / 330)));
  const oldW = LW;
  LW = Math.ceil(W / P);
  LH = Math.ceil(H / P);
  sandTop = LH - Math.max(30, Math.round(LH * 0.17));
  canvas.width = LW;
  canvas.height = LH;
  canvas.style.width = `${LW * P}px`;
  canvas.style.height = `${LH * P}px`;
  far.width = LW + PAR * 2;
  far.height = LH;
  front.width = Math.ceil((LW + PAR * 4) / 2);
  front.height = Math.ceil(LH / 2);
  if (oldW !== LW || fish.length === 0) populate();
  else for (const f of fish) pickTarget(f);
  drawBackdrop();
  drawStatic();
  chestClosed = chestSprite(false);
  chestOpen = chestSprite(true);
  rays = [0, 1, 2, 3, 4, 5].map((i) => ({ spr: raySprite(10 + ((i * 7) % 5) * 4, sandTop, 0.42), base: (i + 0.2) / 6, phase: rand(0, TAU) }));
  cauTop = Math.min(...sandProfile) - 1;
  cau.width = LW;
  cau.height = LH - cauTop;
  cauT = -1;
}

// ---------- behaviour ----------
function updateFish(f: Fish, dt: number): void {
  let ax = 0, ay = 0;
  let maxSpeed = f.speed * (lampOn ? 1 : 0.45);
  f.retarget -= dt;
  f.full -= dt;
  if (f.retarget <= 0 || Math.hypot(f.tx - f.x, f.ty - f.y) < 12) pickTarget(f);

  const def = SPRITES[f.sp];
  const mouthX = f.x + (f.face < 0 ? -def.w / 2 : def.w / 2);
  let goal: Food | null = null;
  let best = f.sp === 'pleco' ? 180 : Infinity;
  if (f.full <= 0) {
    for (const p of food) {
      if (f.sp === 'pleco' && p.vy > 0) continue;
      const d = Math.hypot(p.x - f.x, p.y - f.y);
      if (d < best) { best = d; goal = p; }
    }
  }
  let gx = f.tx, gy = f.ty;
  if (goal !== null) {
    gx = goal.x - (mouthX - f.x);
    gy = goal.y;
    maxSpeed *= 1.7;
    if (Math.hypot(goal.x - mouthX, goal.y - f.y) < 5) {
      food.splice(food.indexOf(goal), 1);
      f.full = rand(5, 12);
      music.eat();
      if (Math.random() < 0.5) spawnBubble(mouthX, f.y - 2, 1);
    }
  }
  const dx = gx - f.x, dy = gy - f.y;
  const dist = Math.hypot(dx, dy) || 1;
  ax += (dx / dist) * 1.2;
  ay += (dy / dist) * (f.sp === 'pleco' ? 1.2 : 0.7);

  if (f.sp === 'tetra' || f.sp === 'guppy') {
    let cx = 0, cy = 0, avx = 0, avy = 0, n = 0, sx = 0, sy = 0;
    const R = f.sp === 'tetra' ? 80 : 64;
    for (const o of fish) {
      if (o === f || o.sp !== f.sp) continue;
      const ox = o.x - f.x, oy = o.y - f.y;
      const d = Math.hypot(ox, oy);
      if (d > R) continue;
      cx += o.x; cy += o.y; avx += o.vx; avy += o.vy; n++;
      if (d < 18 && d > 0) { sx -= ox / d; sy -= oy / d; }
    }
    if (n > 0) {
      const k = goal !== null ? 0.3 : 1;
      cx /= n; cy /= n;
      ax += ((cx - f.x) / R) * 1.3 * k;
      ay += ((cy - f.y) / R) * 1.3 * k;
      const al = Math.hypot(avx, avy) || 1;
      ax += (avx / al) * 0.8 * k;
      ay += (avy / al) * 0.8 * k;
      ax += sx * 1.6;
      ay += sy * 1.6;
    }
  }
  for (const o of fish) {
    if (o === f || o.sp === f.sp) continue;
    const ox = f.x - o.x, oy = f.y - o.y;
    const d = Math.hypot(ox, oy);
    const r = (SPRITES[o.sp].w + def.w) * 0.35;
    if (d < r && d > 0) { ax += (ox / d) * (1 - d / r); ay += (oy / d) * (1 - d / r); }
  }
  for (const rp of ripples) {
    if (rp.t > 0.3) continue;
    const ox = f.x - rp.x, oy = f.y - rp.y;
    const d = Math.hypot(ox, oy);
    if (d < 80 && d > 0) {
      f.startle = 0.8;
      ax += (ox / d) * 8;
      ay += (oy / d) * 8;
    }
  }
  if (f.startle > 0) { f.startle -= dt; maxSpeed *= 2.6; }

  const top = 16 + def.h / 2;
  const bottom = sandY(f.x) - def.h / 2 - (f.sp === 'pleco' ? 0 : 8);
  if (f.x < 30) ax += ((30 - f.x) / 30) * 3;
  if (f.x > LW - 30) ax -= ((f.x - (LW - 30)) / 30) * 3;
  if (f.y < top + 20) ay += ((top + 20 - f.y) / 20) * 2;
  if (f.y > bottom) ay -= 3;

  const accel = maxSpeed * (f.sp === 'tetra' ? 2.2 : 1.1);
  f.vx += ax * accel * dt;
  f.vy += ay * accel * dt;
  const s = Math.hypot(f.vx, f.vy);
  if (s > maxSpeed) { f.vx = (f.vx / s) * maxSpeed; f.vy = (f.vy / s) * maxSpeed; }
  f.vx *= 1 - 0.4 * dt;
  f.vy *= 1 - 0.9 * dt;
  f.x = clamp(f.x + f.vx * dt, 6, LW - 6);
  f.y = clamp(f.y + f.vy * dt, top, sandY(f.x) - def.h / 2 + 2);

  const target = f.vx > 2 ? 1 : f.vx < -2 ? -1 : Math.sign(f.face) || 1;
  f.face += (target - f.face) * clamp(dt * 6, 0, 1);
  f.wag += dt * (5 + Math.hypot(f.vx, f.vy) * 0.22);
  f.bob += dt * 1.3;

  f.bubbleT -= dt;
  if (f.bubbleT <= 0 && f.sp !== 'pleco') {
    f.bubbleT = rand(8, 30);
    for (let i = 0; i < Math.floor(rand(1, 4)); i++) spawnBubble(mouthX, f.y - i * 6, 1);
  }
}

// ---------- input ----------
function ensureSound(): void {
  if (wantSound && !music.enabled) music.start();
  updateButtons();
}

canvas.addEventListener('pointerdown', (e) => {
  ensureSound();
  const x = e.clientX / P, y = e.clientY / P;
  ripples.push({ x, y, t: 0 });
  for (let i = 0; i < Math.floor(rand(5, 9)); i++) {
    food.push({ x: x + rand(-10, 10), y: rand(8, 18), vy: rand(12, 20), wob: Math.random() * TAU, life: 45, c: Math.floor(rand(0, 3)) });
  }
  music.drop();
  hint.classList.add('gone');
});
window.addEventListener('pointermove', (e) => {
  tmx = (e.clientX / W) * 2 - 1;
  tmy = (e.clientY / H) * 2 - 1;
});

function updateButtons(): void {
  lampBtn.textContent = lampOn ? '☀ Lamp' : '☾ Night';
  lampBtn.setAttribute('aria-pressed', String(!lampOn));
  sndBtn.textContent = music.enabled ? '♪ Music on' : wantSound ? '♪ Play music' : '♪ Music off';
  sndBtn.setAttribute('aria-pressed', String(music.enabled));
}
lampBtn.addEventListener('click', () => {
  lampOn = !lampOn;
  music.setNight(!lampOn);
  ensureSound();
});
sndBtn.addEventListener('click', () => {
  if (music.enabled) { wantSound = false; music.stop(); }
  else { wantSound = true; music.start(); }
  updateButtons();
});
updateButtons();
if (!lampOn) { light = 0; music.setNight(true); }

window.addEventListener('resize', resize);
resize();
if (location.hash.includes('preview')) intro.remove();
else window.setTimeout(() => intro.classList.add('gone'), 2600);

// ---------- drawing ----------
const PLANT_G = ['#0e2c14', '#174a1e', '#22692a', '#3a8e34', '#62b442', '#96d860', '#c8f08a'];
const PLANT_R = ['#3a1414', '#6a2420', '#9c3428', '#cc5034', '#ec7a48', '#ffa86c', '#ffd2a0'];

function plantPixels(g: CanvasRenderingContext2D, p: Plant, baseX: number, base: number, h: number, t: number, pal: readonly string[] | null, flat: string | null): void {
  const set = (x: number, y: number, c: string): void => { g.fillStyle = flat ?? c; g.fillRect(x, y, 1, 1); };
  for (let b = 0; b < p.blades; b++) {
    const off = (b - (p.blades - 1) / 2) * (p.kind === 2 ? 4 : 5);
    const bh = Math.round(h * (0.62 + 0.38 * Math.abs(Math.sin(b * 12.9 + p.phase))));
    let prevX = baseX + off;
    for (let i = 0; i < bh; i++) {
      const f = i / bh;
      const sway = Math.sin(t * 0.9 + p.phase + b * 0.9 - f * 2.6) * 7 * f * f + Math.sin(t * 0.33 + p.x) * 2 * f + p.lean * f * bh * 0.3;
      const x = Math.round(baseX + off + sway);
      const y = base - i;
      const tt = 0.15 + f * 0.75;
      if (p.kind === 0 || pal === null) {
        // ribbon blade with shaded edges, thinner at the tip
        const w = f < 0.7 ? 3 : f < 0.9 ? 2 : 1;
        const lo = Math.min(x, prevX);
        for (let k = 0; k < w; k++) {
          const c = pal ? ramp(pal, tt + (k === 0 ? -0.18 : k === w - 1 ? 0.12 : 0), x + k, y) : '';
          set(lo + k, y, c);
        }
        if (Math.abs(x - prevX) > 1) set(Math.max(x, prevX) - 1, y, pal ? ramp(pal, tt - 0.1, x, y) : '');
      } else if (p.kind === 1) {
        // stem plant with paired leaves; red variety glows at the tips
        set(x, y, pal[1]!);
        if (i % 4 === 1 && f > 0.06) {
          for (const side of [-1, 1]) {
            for (let k = 1; k <= 4; k++) {
              const lx = x + side * k;
              const ly = y - Math.round(k * 0.5 + Math.sin(t + i) * 0.4);
              set(lx, ly, ramp(pal, tt + 0.1 - k * 0.05, lx, ly));
              if (k < 4) set(lx, ly + 1, ramp(pal, tt - 0.15, lx, ly + 1));
            }
          }
        }
      } else {
        // broad java-fern style leaves
        const lw = Math.sin(f * Math.PI) * 3.4 + 0.6;
        for (let k = -Math.round(lw); k <= Math.round(lw); k++) {
          const c = k === 0 ? pal[1]! : ramp(pal, tt + (k > 0 ? 0.12 : -0.08) - Math.abs(k) * 0.03 + (hash(x + k, y) - 0.5) * 0.15, x + k, y);
          set(x + k, y, c);
        }
      }
      prevX = x;
    }
  }
}

function drawFarLayer(t: number): void {
  const fw = far.width, fh = far.height;
  farx.clearRect(0, 0, fw, fh);
  const base = sandTop - 4;
  for (const p of farPlants) {
    plantPixels(farx, p, Math.round(p.x * fw), base + Math.round(Math.sin(p.x * 20) * 4), Math.round(p.h * base * 0.5), t * 0.8, null, p.blades % 2 ? '#1a6c84' : '#165c74');
  }
  // a distant school drifting by
  farSchool.t += 0.016;
  const sx = ((farSchool.t * 9) % (fw + 160)) - 80;
  const sy = fh * 0.34 + Math.sin(farSchool.t * 0.3) * 14;
  farx.fillStyle = '#3c9cb2';
  farSchool.seeds.forEach((sd, i) => {
    const x = Math.round(sx + Math.sin(i * 2.3 + farSchool.t * 0.6) * 26 + sd * 36);
    const y = Math.round(sy + Math.cos(i * 1.7 + farSchool.t * 0.5) * 10 + (sd - 0.5) * 18);
    farx.fillRect(x, y, 4, 2);
    farx.fillRect(x - 2, y - (Math.floor(farSchool.t * 4 + i) % 2), 2, 2);
  });
}

function drawFrontLayer(t: number): void {
  const fw = front.width, fh = front.height;
  frontx.clearRect(0, 0, fw, fh);
  const pal = ['#04140c', '#08200f', '#0e2e16', '#163e20', '#1f4f2a'];
  for (const p of frontPlants) {
    plantPixels(frontx, p, Math.round(p.x * fw), fh + 2, Math.round(p.h * fh), t * 0.7, pal, null);
  }
}

function drawPlantsMid(t: number): void {
  for (const p of plants) {
    plantPixels(midx, p, p.x, sandY(p.x) + 2, p.h, t, p.hue ? PLANT_R : PLANT_G, null);
  }
}

let cauT = -1;
let cauTop = 0;
function drawCaustics(t: number): void {
  const q = Math.floor(t * 12) / 12; // stepped, like sprite animation
  if (q !== cauT) {
    cauT = q;
    caux.clearRect(0, 0, cau.width, cau.height);
    for (let x = 0; x < LW; x++) {
      for (let y = sandY(x); y < LH; y++) {
        const px = x * 0.085, py = y * 0.2;
        const a = Math.sin(px + q * 0.6 + Math.sin(py * 0.9 + q * 0.35) * 1.7);
        const b = Math.sin(py * 1.2 - q * 0.45 + Math.sin(px * 0.7 - q * 0.28) * 1.5);
        const c = Math.sin((px - py) * 0.7 + q * 0.3 + Math.sin(px * 0.3 + q * 0.2));
        const v = Math.min(Math.abs(a + b), Math.abs(b + c), Math.abs(a - c));
        const depth = (y - sandTop) / (LH - sandTop);
        if (v < 0.07) caux.fillStyle = 'rgba(255, 248, 210, 0.7)';
        else if (v < 0.16 && (x + y) % 2 === 0 && depth < 0.7) caux.fillStyle = 'rgba(255, 240, 200, 0.35)';
        else continue;
        caux.fillRect(x, y - cauTop, 1, 1);
      }
    }
  }
  ctx.globalAlpha = light;
  ctx.drawImage(cau, 0, cauTop);
  ctx.globalAlpha = 1;
}

interface Spark { x: number; y: number; t: number }
const sparks: Spark[] = [];

let last = performance.now();
let bubbleAcc = 0;
let bubbleSound = 2;

function frame(now: number): void {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  const t = now / 1000;
  light += ((lampOn ? 1 : 0) - light) * clamp(dt * 1.6, 0, 1);
  mx += (tmx - mx) * clamp(dt * 2, 0, 1);
  my += (tmy - my) * clamp(dt * 2, 0, 1);
  const night = 1 - light;

  // ---- update ----
  for (const f of fish) updateFish(f, dt);
  for (let i = food.length - 1; i >= 0; i--) {
    const p = food[i]!;
    p.wob += dt * 2;
    const floor = sandY(p.x) - 1;
    if (p.vy > 0) {
      p.y += p.vy * dt;
      p.x += Math.sin(p.wob) * 5 * dt;
      if (p.y >= floor) { p.y = floor; p.vy = 0; }
    }
    p.life -= dt;
    if (p.life <= 0) food.splice(i, 1);
  }
  bubbleAcc += dt;
  while (bubbleAcc > 0.11) {
    bubbleAcc -= 0.11;
    spawnBubble(bubblerX + rand(-2, 2), sandY(bubblerX) - 6, rand(1, 4));
  }
  bubbleSound -= dt;
  if (bubbleSound <= 0) { bubbleSound = rand(0.6, 3); music.bubble(); }

  chest.t -= dt;
  if (chest.t <= 0) {
    chest.open = !chest.open;
    chest.t = chest.open ? 2.6 : rand(10, 18);
    if (chest.open) {
      music.chest();
      for (let i = 0; i < 18; i++) {
        window.setTimeout(() => spawnBubble(chest.x + rand(-12, 12), sandY(chest.x) - 22, rand(1, 4.5)), i * 70);
      }
    }
  }
  for (let i = bubbles.length - 1; i >= 0; i--) {
    const b = bubbles[i]!;
    b.wob += dt * 4;
    b.y += b.vy * dt * 0.8;
    b.x += Math.sin(b.wob) * 7 * dt;
    if (b.y < 5) bubbles.splice(i, 1);
  }
  for (let i = ripples.length - 1; i >= 0; i--) {
    ripples[i]!.t += dt;
    if (ripples[i]!.t > 1) ripples.splice(i, 1);
  }
  for (const m of motes) {
    m.x += m.vx * dt * (0.4 + m.z);
    m.y += m.vy * dt * (0.4 + m.z);
    m.tw += dt;
    if (m.y > 1.05) { m.y = -0.05; m.x = Math.random(); }
    if (m.x < -0.05) m.x = 1.05;
    if (m.x > 1.05) m.x = -0.05;
  }
  if (light > 0.3 && Math.random() < dt * 6) sparks.push({ x: rand(0, LW), y: rand(12, sandTop * 0.85), t: 0 });
  for (let i = sparks.length - 1; i >= 0; i--) {
    sparks[i]!.t += dt;
    if (sparks[i]!.t > 0.8) sparks.splice(i, 1);
  }
  const walk = (w: Walker, lo: number, hi: number): void => {
    w.t += dt;
    if (w.pause > 0) { w.pause -= dt; return; }
    w.x += w.dir * w.speed * dt;
    if (w.x < lo || w.x > hi) w.dir *= -1;
    if (Math.random() < dt * 0.15) w.pause = rand(0.8, 3);
    if (Math.random() < dt * 0.05) w.dir *= -1;
  };
  snail.speed = 2.2 * Math.max(0, Math.sin(snail.t * 1.4));
  walk(snail, 16, LW - 16);
  for (const s of shrimps) walk(s, 12, LW - 12);

  // ---- draw: everything on one pixel grid ----
  const c = ctx;
  c.imageSmoothingEnabled = false;
  c.drawImage(bg, -PAR - Math.round(mx * 3), 0);
  drawFarLayer(t);
  c.drawImage(far, -PAR - Math.round(mx * 6), Math.round(-my * 2));

  if (light > 0.02) {
    for (const r of rays) {
      const x = Math.round(r.base * LW + Math.sin(t * 0.07 + r.phase) * 18 - mx * 8 - r.spr.width * 0.25);
      c.globalAlpha = (0.17 + 0.1 * Math.sin(t * 0.3 + r.phase)) * light;
      c.drawImage(r.spr, x, 0);
    }
    c.globalAlpha = 1;
  }

  c.drawImage(stat, 0, 0);
  if (light > 0.02) drawCaustics(t);
  drawPlantsMid(t);
  const chs = chest.open ? chestOpen : chestClosed;
  c.drawImage(chs, Math.round(chest.x - chs.width / 2), sandY(chest.x) - chs.height + 3);
  for (const p of food) {
    if (p.life < 4 && Math.floor(t * 6) % 2) continue;
    const pal = [['#7a3a10', '#c86a24', '#f0a050'], ['#6a5a10', '#b8a030', '#e8d870'], ['#6a1a10', '#b83a24', '#f07050']][p.c]!;
    const x = Math.round(p.x), y = Math.round(p.y);
    c.fillStyle = pal[0]!; c.fillRect(x, y, 2, 2);
    c.fillStyle = pal[1]!; c.fillRect(x, y, 2, 1);
    c.fillStyle = pal[2]!; c.fillRect(x + (Math.floor(p.wob) % 2), y, 1, 1);
  }
  const sn = snailSprites[snail.dir < 0 ? 1 : 0]!;
  c.drawImage(sn, Math.round(snail.x - sn.width / 2), sandY(snail.x) - sn.height + 3);
  for (const s of shrimps) {
    const fr = s.pause > 0 ? 0 : Math.floor(s.t * 8) % 2;
    const sp = shrimpSprites[fr * 2 + (s.dir < 0 ? 1 : 0)]!;
    c.drawImage(sp, Math.round(s.x - sp.width / 2), sandY(s.x) - sp.height + 2);
  }
  const order = [...fish].sort((a, b) => SPRITES[a.sp].w - SPRITES[b.sp].w);
  for (const f of order) {
    const s = fishSprite(f.sp, Math.floor(f.wag) % FRAMES.length, f.hue, f.face < 0);
    const sw = Math.max(2, Math.round(s.width * Math.min(1, Math.abs(f.face) * 1.2)));
    const y = Math.round(f.y - s.height / 2 + Math.sin(f.bob) * 1.2);
    c.drawImage(s, Math.round(f.x - sw / 2), y, sw, s.height);
  }

  for (const b of bubbles) {
    const s = bubbleSprites[clamp(Math.round(b.r), 1, 4) - 1]!;
    c.drawImage(s, Math.round(b.x - s.width / 2), Math.round(b.y - s.height / 2));
  }
  for (const r of ripples) {
    const rad = 3 + r.t * 34;
    c.fillStyle = `rgba(230, 255, 255, ${0.8 * (1 - r.t)})`;
    const n = Math.ceil(rad * 3);
    for (let i = 0; i < n; i += 2) {
      const a = (i / n) * TAU;
      c.fillRect(Math.round(r.x + Math.cos(a) * rad), Math.round(r.y + Math.sin(a) * rad * 0.8), 1, 1);
    }
  }
  for (const m of motes) {
    const x = Math.round((m.x * LW - mx * m.z * 10 + LW) % LW);
    const y = Math.round(m.y * LH - my * m.z * 3);
    const a = (0.25 + m.z * 0.45) * (0.6 + 0.4 * Math.sin(m.tw * 1.3)) * (0.5 + light * 0.5);
    c.fillStyle = `rgba(225, 250, 240, ${a})`;
    const s = m.z > 0.85 ? 2 : 1;
    c.fillRect(x, y, s, s);
  }

  drawFrontLayer(t);
  c.drawImage(front, Math.round(mx * 12) - PAR * 2, Math.round(-my * 4) + 4, front.width * 2, front.height * 2);

  if (night > 0.01) {
    c.globalCompositeOperation = 'multiply';
    c.globalAlpha = night * 0.8;
    c.fillStyle = '#34488c';
    c.fillRect(0, 0, LW, LH);
    c.globalCompositeOperation = 'lighter';
    const moon = rays[3];
    if (moon) {
      c.globalAlpha = night * 0.14;
      c.drawImage(moon.spr, Math.round(LW * 0.62), 0);
    }
    c.globalAlpha = 1;
    c.globalCompositeOperation = 'source-over';
  }

  // glows, still made of pixels
  c.globalCompositeOperation = 'lighter';
  const boost = 0.3 + night * 1.2;
  for (const f of fish) {
    if (f.sp !== 'tetra') continue;
    c.globalAlpha = 0.3 * boost;
    c.drawImage(HALO_CYAN, Math.round(f.x - 15 + f.face * 2), Math.round(f.y - 7));
  }
  c.globalAlpha = (chest.open ? 0.55 : 0.12) * (0.75 + 0.25 * Math.sin(t * 3)) * (0.7 + night * 0.6);
  c.drawImage(HALO_GOLD, chest.x - 32, sandY(chest.x) - 38);
  if (night > 0.3) {
    for (const p of plants) {
      if (!p.hue) continue;
      c.globalAlpha = (night - 0.3) * 0.35 * (0.6 + 0.4 * Math.sin(t + p.phase));
      c.drawImage(HALO_WARM, p.x - 13, Math.round(sandY(p.x) - p.h * 0.85) - 13);
    }
  }
  for (const s of sparks) {
    const k = 1 - Math.abs(s.t / 0.8 - 0.5) * 2;
    c.globalAlpha = k * light * 0.8;
    c.fillStyle = '#ffffff';
    c.fillRect(Math.round(s.x), Math.round(s.y), 1, 1);
    if (k > 0.5) {
      c.fillStyle = '#c8fff4';
      c.fillRect(Math.round(s.x) - 1, Math.round(s.y), 3, 1);
      c.fillRect(Math.round(s.x), Math.round(s.y) - 1, 1, 3);
    }
  }
  c.globalAlpha = 1;
  c.globalCompositeOperation = 'source-over';

  // water surface
  for (let x = 0; x < LW; x++) {
    const y = 3 + Math.round(Math.sin(x * 0.06 + t * 1.6) * 1.2 + Math.sin(x * 0.021 - t * 0.7) * 1.4);
    c.fillStyle = lampOn ? '#d8fff8' : '#8ab0d8';
    c.fillRect(x, y, 1, 1);
    c.fillStyle = lampOn ? 'rgba(150, 235, 235, 0.6)' : 'rgba(80, 120, 180, 0.6)';
    c.fillRect(x, y + 1, 1, 1);
    if ((x * 13 + Math.floor(t * 4)) % 41 === 0) { c.fillStyle = '#ffffff'; c.fillRect(x, y - 1, 2, 1); }
  }

  c.drawImage(vig, 0, 0);
  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);
