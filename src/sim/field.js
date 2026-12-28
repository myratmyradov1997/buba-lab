// Поле: набор примитивов (мм, x вправо, y вниз) и растр ИК-отражения для датчиков линии.
// ir: 0 — белое, 1 — чёрное. Цветные зоны почти белые для ИК, как на настоящем баннере.
export const IRC = { white: 0, black: 1, yellow: 0.04, red: 0.07, green: 0.22, blue: 0.3, gray: 0.5 };
export const COL = { black: '#15171a', yellow: '#f6cf3c', red: '#d8413a', green: '#3aa66a', blue: '#3b78c9', gray: '#8d9299', white: '#fdfdfb' };

export const rect = (x, y, w, h, c, o = {}) => ({ k: 'rect', x, y, w, h, c, ...o });
export const line = (pts, w = 30, c = 'black') => ({ k: 'line', pts, w, c });
export const arc = (x, y, r, a0, a1, w = 30, c = 'black') => ({ k: 'arc', x, y, r, a0, a1, w, c }); // углы в градусах, по часовой на экране
export const circle = (x, y, r, c, o = {}) => ({ k: 'circle', x, y, r, c, ...o });
export const text = (x, y, s, size = 40, c = '#15171a', o = {}) => ({ k: 'text', x, y, s, size, c, ...o });
export const frame = (x, y, w, h, c = 'black', sw = 4) => ({ k: 'frame', x, y, w, h, c, sw });
export const cubic = (p0, p1, p2, p3, w = 30, c = 'black', n = 36) => { const pts = []; for (let i = 0; i <= n; i++) { const t = i / n, u = 1 - t; pts.push([u * u * u * p0[0] + 3 * u * u * t * p1[0] + 3 * u * t * t * p2[0] + t * t * t * p3[0], u * u * u * p0[1] + 3 * u * u * t * p1[1] + 3 * u * t * t * p2[1] + t * t * t * p3[1]]); } return line(pts, w, c); };

const S = 2; // мм на клетку растра
export class Field {
  constructor(def) { this.def = def; this.w = def.w; this.h = def.h; this.items = def.items || []; this.nx = Math.ceil(this.w / S); this.ny = Math.ceil(this.h / S); this.g = new Uint8Array(this.nx * this.ny); this.raster(); }
  raster() {
    const { nx, ny, g } = this; g.fill(Math.round((this.def.ir || 0) * 255));
    const put = (x0, y0, x1, y1, v, inside) => { const a = Math.max(0, Math.floor(x0 / S)), b = Math.min(nx - 1, Math.ceil(x1 / S)), c = Math.max(0, Math.floor(y0 / S)), d = Math.min(ny - 1, Math.ceil(y1 / S)); const V = Math.round(v * 255); for (let j = c; j <= d; j++) { const y = (j + 0.5) * S; for (let i = a; i <= b; i++) { const x = (i + 0.5) * S; if (!inside || inside(x, y)) g[j * nx + i] = V; } } };
    for (const p of this.items) {
      const v = p.ir !== undefined ? p.ir : IRC[p.c] !== undefined ? IRC[p.c] : 0;
      if (p.k === 'rect') put(p.x, p.y, p.x + p.w, p.y + p.h, v, (x, y) => x >= p.x && x < p.x + p.w && y >= p.y && y < p.y + p.h);
      else if (p.k === 'circle') put(p.x - p.r, p.y - p.r, p.x + p.r, p.y + p.r, v, (x, y) => (x - p.x) ** 2 + (y - p.y) ** 2 <= p.r * p.r);
      else if (p.k === 'line') { const h = p.w / 2; for (let i = 0; i + 1 < p.pts.length; i++) { const [ax, ay] = p.pts[i], [bx, by] = p.pts[i + 1], dx = bx - ax, dy = by - ay, L = dx * dx + dy * dy || 1; const straight = p.pts.length === 2; put(Math.min(ax, bx) - h, Math.min(ay, by) - h, Math.max(ax, bx) + h, Math.max(ay, by) + h, v, (x, y) => { let t = ((x - ax) * dx + (y - ay) * dy) / L; if (straight && (t < 0 || t > 1)) return false; t = t < 0 ? 0 : t > 1 ? 1 : t; return (x - ax - t * dx) ** 2 + (y - ay - t * dy) ** 2 <= h * h; }); } }
      else if (p.k === 'arc') { const h = p.w / 2, r = p.r + h, a0 = p.a0 * Math.PI / 180, sp = (p.a1 - p.a0) * Math.PI / 180, T = 2 * Math.PI; put(p.x - r, p.y - r, p.x + r, p.y + r, v, (x, y) => { const dx = x - p.x, dy = y - p.y, d = Math.hypot(dx, dy); if (Math.abs(d - p.r) > h) return false; let a = (Math.atan2(dy, dx) - a0) % T; if (a < 0) a += T; return a <= sp + 1e-6 || sp >= T; }); }
      else if (p.k === 'frame') { const s = p.sw; for (const [x, y, w, h] of [[p.x, p.y, p.w, s], [p.x, p.y + p.h - s, p.w, s], [p.x, p.y, s, p.h], [p.x + p.w - s, p.y, s, p.h]]) put(x, y, x + w, y + h, v, (a, b) => a >= x && a < x + w && b >= y && b < y + h); }
      else if (p.k === 'ramp') put(p.x, p.y, p.x + p.w, p.y + p.h, 0, (x, y) => { if (x < p.x || y < p.y || x >= p.x + p.w || y >= p.y + p.h) return false; const t = (x - p.x) / p.w; this.g[Math.floor(y / S) * nx + Math.floor(x / S)] = Math.round((p.v0 + (p.v1 - p.v0) * t) * 255); return false; });
    }
  }
  at(x, y) { const i = Math.floor(x / S), j = Math.floor(y / S); return i < 0 || j < 0 || i >= this.nx || j >= this.ny ? 90 : this.g[j * this.nx + i]; }
  // отражение с учётом пятна датчика (радиус ~7 мм), 0 — белое, 1 — чёрное
  spot(x, y, r = 7) { let s = 2 * this.at(x, y); for (let i = 0; i < 8; i++) { const c = CS[i][0], q = CS[i][1]; s += this.at(x + c * r, y + q * r) + 1.5 * this.at(x + (c * 0.924 - q * 0.383) * r * 0.55, y + (q * 0.924 + c * 0.383) * r * 0.55); } return s / 5610; }
}
const CS = Array.from({ length: 8 }, (_, i) => [Math.cos(i * Math.PI / 4), Math.sin(i * Math.PI / 4)]);
