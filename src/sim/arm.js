// Учебный манипулятор для проектного тура: рука из двух звеньев, подъём, электромагнит или маркер, камера над полем.
// Координаты X, Y — как на операционном поле ЕТЗ: начало в центре метки 27, X вдоль длинной стороны листа, Y к основанию руки (мм).
import { Sim, rng } from './board.js';
const D = Math.PI / 180;
export const ARM = { BX: 112, BY: 290, L: 160, pins: [16, 17, 18, 19], mag: 21, ohm: 26 };
export const toPoly = (X, Y) => [563 - Y, 373.5 - X]; // координаты устройства → полигон 600 × 500 (y вниз)
export const fromPoly = (x, y) => [373.5 - y, 563 - x];
export const PAGE = { x0: -25, x1: 272, y0: -17, y1: 193, cx: 123.5, cy: 88 };
export const CAM = { w: 800, h: 600, x: u => u / 2 - 80, y: v => 240 - v / 2, u: X => (X + 80) * 2, v: Y => (240 - Y) * 2 };
export const ROWS = 'АБВГДЕ', cellName = (n, k) => (ROWS[k - 1] || '?') + n;
// словарь ArUco DICT_4X4_50: 16 клеток построчно, 1 — белая
export const ARUCO = [19629, 23024, 46284, 25241, 31018, 45982, 29817, 20259, 23423, 27379, 35231, 58760, 60784, 61524, 36132, 31844, 42594, 102, 31286, 62830, 53601, 54285, 43827, 16827, 57983, 36393, 10037, 10917, 50308, 63020, 43042, 19946, 62329, 54031, 29968, 38032, 44568, 65312, 28592, 23096, 6376, 5204, 12620, 19740, 5924, 55156, 64692, 9938, 29706, 51210];
export const MEN = { red: [196, 44, 40], green: [40, 140, 72], blue: [38, 84, 178], yellow: [232, 190, 40], purple: [172, 46, 134] };
export const MARKS = [[27, 0, 0], [28, 224, 0], [29, 252, 168]];
const bit = (id, x, y, s) => { const c = Math.floor((x / s + 0.5) * 6), r = Math.floor((0.5 - y / s) * 6); return c > 0 && c < 5 && r > 0 && r < 5 ? (ARUCO[id] >> ((r - 1) * 4 + c - 1)) & 1 : 0; }; // белая ли точка метки
const rot = (x, y, a) => { const c = Math.cos(a), s = Math.sin(a); return [x * c - y * s, x * s + y * c]; };
const seg = (px, py, a, b) => { const dx = b[0] - a[0], dy = b[1] - a[1]; let t = ((px - a[0]) * dx + (py - a[1]) * dy) / (dx * dx + dy * dy || 1); t = t < 0 ? 0 : t > 1 ? 1 : t; return Math.hypot(px - a[0] - t * dx, py - a[1] - t * dy); };

export function fk(s1, s2) { const a = (s1 - 135) * D, b = a + s2 * D, { BX, BY, L } = ARM; const e = [BX + L * Math.sin(a), BY - L * Math.cos(a)]; return { e, t: [e[0] + L * Math.sin(b), e[1] - L * Math.cos(b)], b }; }
export function ik(x, y) { const { BX, BY, L } = ARM, dx = x - BX, dy = BY - y, q = (dx * dx + dy * dy - 2 * L * L) / (2 * L * L); if (q > 1 || q < -1) return null; const b = Math.acos(q); return [135 + (Math.atan2(dx, dy) - b / 2) / D, b / D]; }

export class ArmSim extends Sim {
  reset() {
    super.reset(); const S = this.scene, ch = rng(this.seed * 6151 + 11), u = (a, b) => a + (b - a) * ch(), k = this.real ? 1 : 0; this.arm = true; const W = this.wire; for (const n of [2, 3, 6, 7, 10, 11, 14, 15, 20, 21]) { W[n] = ''; this.ext[n] = null; }
    W[16] = 'серва плеча'; W[17] = 'серва локтя'; W[18] = 'серва подъёма'; W[19] = 'серва поворота захвата'; this.pen = this.cfg.tool === 'pen'; if (!this.pen) W[21] = 'электромагнит'; if (S.ohm) W[ARM.ohm] = 'порт А';
    const [px, py] = toPoly(ARM.BX, ARM.BY); this.phys.setPose(px, py, Math.PI); this.batt = this.vbat = 7.6; const T = S.trim ?? 0.5;
    this.trim = [k * u(-T, T), k * u(-T, T)]; this.j = [45, 160, 120, 90].map(a => ({ ang: a, v: 0, target: a, on: false })); this.sheet = S.sheet || { dx: 0, dy: 0, a: 0 }; this.blank = S.blank || null; this.light = { k: S.light ? 1 - k * (1 - S.light) : 1 - k * u(0, 0.2), gx: k * u(-0.06, 0.06), gy: k * u(-0.06, 0.06) };
    this.men = (S.men || []).map((m, i) => { const [x, y] = m.n !== undefined ? this.toDev(28 * m.n + (m.ox || 0), 28 * m.k + (m.oy || 0)) : this.toDev(m.x, m.y); return { i, c: m.c || 'red', id: m.id ?? null, x, y, x0: x, y0: y, z: m.z || 0, th: (m.th || 0) * D + this.sheet.a, tilt: false, held: false, moves: 0 }; });
    this.held = null; this.strokes = []; this.cur = null; this.photo = null; this.tv = 0; this.vmax = 0; this.pose(); this.path = [toPoly(...this.tl)]; this.stat.lifts = 0;
  }
  // лист ↔ устройство
  toDev(x, y) { const { dx, dy, a } = this.sheet, [p, q] = rot(x - PAGE.cx, y - PAGE.cy, a); return [p + PAGE.cx + dx, q + PAGE.cy + dy]; }
  toSheet(X, Y) { const { dx, dy, a } = this.sheet, [p, q] = rot(X - PAGE.cx - dx, Y - PAGE.cy - dy, -a); return [p + PAGE.cx, q + PAGE.cy]; }
  pose() { const f = fk(this.j[0].ang + this.trim[0], this.j[1].ang + this.trim[1]); this.el = f.e; this.tl = f.t; this.tz = this.j[2].ang / 3; this.ta = f.b + (this.j[3].ang - 90) * D; }
  get magnet() { const p = this.pins[ARM.mag]; return !this.pen && (p.mode === 'out' ? !!p.out : p.mode === 'pwm' && p.duty > 0.5); }
  top(m) { return m.z + 5; }
  servo_(j, i) {
    const n = ARM.pins[i], p = this.pins[n]; let us = 0; if (p.mode === 'pwm' && p.freq) { us = p.duty * 1e6 / p.freq; if (p.duty > 0 && (p.freq < 40 || p.freq > 330)) { this.notice('sf' + n, `Серва на GP${n} ждёт импульсы с частотой 50 Гц, а сейчас ${p.freq} Гц.`); us = 0; } }
    j.on = us >= 450 && us <= 2550; if (us && !j.on) this.notice('su' + n, `GP${n}: импульс ${Math.round(us)} мкс вне диапазона сервы (500–2500 мкс).`); if (j.on) j.target = Math.max(0, Math.min(180, (us - 500) * 0.09));
    let g = j.target; if (i === 1 && g > 165) { g = 165; this.notice('elbow', 'Локоть упёрся в плечо: он сгибается не больше чем на 165°.'); }
    if (!j.on && !j.v) return; const vm = i === 2 ? 270 : 320, dt = 0.001, want = Math.max(-vm, Math.min(vm, (g - j.ang) * 28)), da = 5200 * dt; j.v += Math.max(-da, Math.min(da, want - j.v)); if (Math.abs(g - j.ang) < 0.02 && Math.abs(j.v) < 2) { j.v = 0; j.ang = g; return; } j.ang += j.v * dt;
  }
  step() {
    const [x0, y0] = this.tl; this.j.forEach((j, i) => this.servo_(j, i)); this.pose(); let [x, y] = this.tl; const moved = Math.hypot(x - x0, y - y0); this.tv = moved * 1000; if (this.held && this.tv > this.vmax) this.vmax = this.tv;
    // опора под инструментом
    if (this.pen) { if (this.tz < 0) this.tz = 0; this.draw_(); } else {
      const H = this.held, R = H ? 24 : 17; let lim = H ? 5 : 0; for (const m of this.men) if (m !== H && Math.hypot(m.x - (H ? H.x : x), m.y - (H ? H.y : y)) < R && this.top(m) <= this.tz + 1.2 + (H ? -5 : 0)) lim = Math.max(lim, this.top(m) + (H ? 5 : 0));
      if (this.tz < lim) { const d = lim - this.j[2].target / 3; if (d > 3.5) { this.stat.press = (this.stat.press || 0) + 1; this.notice('press', `Инструмент упёрся на высоте ${lim} мм, а серва подъёма давит ещё на ${Math.round(d)} мм ниже. Так можно сжечь серву.`); } this.tz = lim; this.j[2].ang = lim * 3; this.j[2].v = 0; }
      const on = this.magnet; if (on && !H) { let best = null; for (const m of this.men) if (Math.hypot(m.x - x, m.y - y) < 9 && Math.abs(this.top(m) - this.tz) <= 1.6 && (!best || m.z > best.z)) best = m; if (best) { this.held = best; best.held = true; const [ox, oy] = rot(best.x - x, best.y - y, -this.ta); best.ox = ox; best.oy = oy; best.dth = best.th - this.ta; best.tilt = false; this.stat.lifts++; this.vmax = 0; } } else if (!on && H) this.drop();
      if (this.held) { const h = this.held, [ox, oy] = rot(h.ox, h.oy, this.ta); h.x = x + ox; h.y = y + oy; h.z = this.tz - 5; h.th = this.ta + h.dth; if (moved) this.shove(h.x, h.y, 26, h.z, h); } else if (moved) this.shove(x, y, 21, this.tz, null);
    }
    this.stepN++; if (this.stepN % 20 === 0 && moved) { const q = toPoly(x, y), l = this.path[this.path.length - 1]; if (Math.hypot(q[0] - l[0], q[1] - l[1]) > 2) { this.path.push(q); if (this.path.length > 12000) this.path.splice(0, 2000); } } if (this.stepN % 10 === 0) for (const h of this.hooks) h(this);
  }
  drop() { const h = this.held; this.held = null; h.held = false; h.moves++; const z = h.z; this.settle(h); const fall = z - h.z; if (fall > 3) { const s = Math.min(7, fall * 0.22) * (this.real ? 1 : 0), a = this.rnd() * 6.28; h.x += s * Math.cos(a) * this.rnd(); h.y += s * Math.sin(a) * this.rnd(); if (fall > 12) this.notice('fall', `Шашка упала с высоты ${Math.round(fall)} мм и отскочила. Опускай её до самого поля.`); this.settle(h); } }
  settle(m) { let z = 0, d = 0; for (const q of this.men) { if (q === m || q.held || q.z > m.z + 1) continue; const r = Math.hypot(q.x - m.x, q.y - m.y); if (r < 25 && this.top(q) > z) { z = this.top(q); d = r; } } m.z = z; m.tilt = z > 0 && d > 12; if (m.tilt) this.notice('tilt', 'Шашка легла на край другой и стоит криво. Центры должны совпасть точнее 12 мм.'); }
  shove(x, y, R, z, self) { // задетые шашки сдвигаются вместе с теми, что лежат на них
    let hit = false; const move = (m, dx, dy, dep) => { const up = this.men.filter(q => q !== m && q !== self && !q.held && q.z > m.z && Math.hypot(q.x - m.x, q.y - m.y) < 13); m.x += dx; m.y += dy; for (const q of up) { q.x += dx; q.y += dy; } if (dep < 3) for (const q of this.men) if (q !== m && q !== self && !q.held && Math.abs(q.z - m.z) < 1) { const a = q.x - m.x, b = q.y - m.y, r = Math.hypot(a, b) || 0.01; if (r < 25.5) move(q, a / r * (25.5 - r), b / r * (25.5 - r), dep + 1); } };
    for (const m of this.men) { if (m === self || m.held || this.top(m) <= z + 0.8) continue; const a = m.x - x, b = m.y - y, r = Math.hypot(a, b) || 0.01; if (r < R) { move(m, a / r * (R - r), b / r * (R - r), 0); hit = true; } }
    if (hit) { this.notice('shove', self ? 'Шашка в захвате задела другую шашку и сдвинула её. Переноси выше.' : 'Магнит едет слишком низко и сдвигает шашки. Подними его перед переездом.'); for (const m of [...this.men].sort((a, b) => a.z - b.z)) if (m !== self && m.z > 0) this.settle(m); this.stat.shove = (this.stat.shove || 0) + 1; }
  }
  draw_() { const [X, Y] = this.tl, s = this.toSheet(X, Y); if (this.tz > 1) { this.cur = null; return; } if (!this.cur) { this.cur = [s, s]; this.strokes.push(this.cur); return; } const l = this.cur[this.cur.length - 1]; if (Math.hypot(s[0] - l[0], s[1] - l[1]) > 0.4) this.cur.push(s); }
  // ---------- камера
  shoot() { const p = { sheet: { ...this.sheet }, blank: this.blank, men: this.men.map(m => ({ ...m })), arm: [[ARM.BX, ARM.BY], [...this.el], [...this.tl]], light: this.light, n: Math.floor(this.rnd() * 1e6), t: this.t, noise: this.real ? 1 : 0, pen: this.pen, strokes: this.strokes.map(s => s.slice()) }; this.photo = p; return p; }
  hidden(p, X, Y, m = 0) { return Math.min(seg(X, Y, p.arm[0], p.arm[1]), seg(X, Y, p.arm[1], p.arm[2])) < 15 + m || Math.hypot(X - p.arm[2][0], Y - p.arm[2][1]) < 17 + m; }
  truth(p, X, Y) {
    if (this.hidden(p, X, Y)) return [62, 68, 72]; let best = null; for (const m of p.men) if (Math.hypot(m.x - X, m.y - Y) <= 13 && (!best || m.z > best.z)) best = m;
    if (best) { if (best.id !== null) { const [a, b] = rot(X - best.x, Y - best.y, -best.th); if (Math.abs(a) <= 8.6 && Math.abs(b) <= 8.6) return Math.abs(a) <= 7.5 && Math.abs(b) <= 7.5 && !bit(best.id, a, b, 15) ? [30, 30, 32] : [238, 238, 236]; } return MEN[best.c]; }
    const { dx, dy, a } = p.sheet, [q, r] = rot(X - PAGE.cx - dx, Y - PAGE.cy - dy, -a), x = q + PAGE.cx, y = r + PAGE.cy; if (x < PAGE.x0 || x > PAGE.x1 || y < PAGE.y0 || y > PAGE.y1) return [206, 196, 150]; return ink(p.blank, x, y) ? [28, 28, 30] : [240, 240, 238];
  }
  rgb(p, u, v) { const X = CAM.x(u + 0.5), Y = CAM.y(v + 0.5), c = this.truth(p, X, Y), L = p.light, k = L.k * (1 + L.gx * (u - 400) / 400 + L.gy * (v - 300) / 300); return c.map((w, i) => { const h = Math.sin(u * 12.9898 + v * 78.233 + i * 37.7 + p.n) * 43758.5453; return Math.max(0, Math.min(255, Math.round(w * k + p.noise * ((h - Math.floor(h)) - 0.5) * 14))); }); }
  markers(p) {
    const out = [], ok = (X, Y, h) => [[0, 0], [-h, -h], [h, -h], [h, h], [-h, h]].every(([a, b]) => !this.hidden(p, X + a, Y + b)); const add = (id, X, Y, th, s) => { const u = CAM.u(X), v = CAM.v(Y); if (u < 10 || v < 10 || u > 790 || v > 590 || !ok(X, Y, s / 2)) return; const e = i => { const h = Math.sin(id * 91.7 + i * 53.1 + p.n) * 9871.33; return p.noise * ((h - Math.floor(h)) - 0.5) * 0.9; }; out.push([id, Math.round((u + e(1)) * 10) / 10, Math.round((v + e(2)) * 10) / 10, Math.round((th / D + e(3)) * 10) / 10]); };
    const { dx, dy, a } = p.sheet; if (!p.blank) for (const [id, x, y] of MARKS) { const [q, r] = rot(x - PAGE.cx, y - PAGE.cy, a), X = q + PAGE.cx + dx, Y = r + PAGE.cy + dy; if (!p.men.some(m => Math.hypot(m.x - X, m.y - Y) < 22)) add(id, X, Y, a, 18); }
    for (const m of p.men) if (m.id !== null && !p.men.some(q => q !== m && q.z > m.z && Math.hypot(q.x - m.x, q.y - m.y) < 20)) add(m.id, m.x, m.y, Math.atan2(Math.sin(m.th), Math.cos(m.th)), 15); const h = id => { const q = Math.sin(id * 12.9 + p.n * 0.37) * 43758.5453; return q - Math.floor(q); }; return p.noise ? out.sort((a2, b) => h(a2[0]) - h(b[0])) : out; // порядок случайный, как у cv2.aruco
  }
  adcRead(n, t = this.t) { if (n === ARM.ohm && this.scene.ohm) { const { rx, rk } = this.scene.ohm, u = rx / (rx + rk) * 65535 + (this.real ? this.gauss() * 130 : 0), v = Math.max(0, Math.min(65535, Math.round(u))); return (v >> 4) * 16 + (v >> 12); } return super.adcRead(n, t); }
  // устройство целиком в зонах 1 и 2
  get home() { const P = [[ARM.BX, ARM.BY, 40], [...this.el, 18], [...this.tl, 13]]; for (let i = 1; i < 8; i++) P.push([this.el[0] + (this.tl[0] - this.el[0]) * i / 8, this.el[1] + (this.tl[1] - this.el[1]) * i / 8, 15]); return P.every(([X, Y, r]) => { const [x, y] = toPoly(X, Y); return x + r <= 352 || y + r <= 82 || y - r >= 418; }); }
  get still() { return this.j.every(j => Math.abs(j.v) < 4); }
  // клетка, в которой лежит шашка: { n, k, d } — d: расстояние до центра
  cell(m) { const [x, y] = this.toSheet(m.x, m.y), n = Math.max(0, Math.min(9, Math.round(x / 28))), k = Math.max(1, Math.min(6, Math.round(y / 28))); return { n, k, d: Math.hypot(x - 28 * n, y - 28 * k), x, y }; }
  in(m, n, k) { const c = this.cell(m); return c.n === n && c.k === k && c.d <= 10 && !m.tilt && !m.held; }
}
// есть ли печать в точке листа
export function ink(blank, x, y) {
  if (blank) return blank.some(q => q.k === 'disc' ? Math.hypot(x - q.x, y - q.y) <= q.r : q.k === 'ring' ? Math.abs(Math.hypot(x - q.x, y - q.y) - q.r) <= q.w / 2 : q.k === 'line' ? seg(x, y, q.a, q.b) <= q.w / 2 : q.k === 'sq' ? Math.abs(x - q.x) <= q.s / 2 && Math.abs(y - q.y) <= q.s / 2 : false);
  if (y >= 182 && y <= 188 && x >= -20 && x <= 238 || x >= -20 && x <= -14 && y >= 14 && y <= 188) return true; for (const [id, a, b] of MARKS) if (Math.abs(x - a) <= 9 && Math.abs(y - b) <= 9) return !bit(id, x - a, y - b, 18);
  const n = Math.round(x / 28), k = Math.round(y / 28); return n >= 0 && k >= 1 && (n < 9 && k < 7 || n === 9 && k < 6) && Math.hypot(x - 28 * n, y - 28 * k) <= 3;
}
