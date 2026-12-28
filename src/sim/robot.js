// Конфигурация робота: что установлено, куда подключено, где стоит.
// Местная система: x вперёд от оси колёс, y вправо, z вверх (мм).
import { LIFT, liftPieces } from './lift.js';
export const CPR = 825.5, WHEEL_R = 31.4, TRACK = 179;

export const PRESETS = {
  examples: { name: 'Как в примерах кода', oled: '128x64', xs1: false, xs2: true,
    lines: [{ id: 'L', pin: 27, x: 62, y: -18 }, { id: 'R', pin: 28, x: 62, y: 18 }],
    rangers: [{ type: 'sharp', pin: 26, x: 40, y: 0, z: 60, dir: 'front' }, { type: 'us', trig: 8, echo: 9, x: 60, y: 0, z: 22, dir: 'front' }] },
  practicum: { name: 'Как в практикуме', oled: '128x32', xs1: true, xs2: false,
    lines: [{ id: 'L', pin: 26, x: 62, y: -18 }, { id: 'R', pin: 27, x: 62, y: 18 }],
    rangers: [{ type: 'sharp', pin: 28, x: 40, y: 0, z: 60, dir: 'front' }, { type: 'us', trig: 9, echo: 8, x: 60, y: 0, z: 22, dir: 'front' }] },
};
export function makeConfig(preset = 'practicum', o = {}) {
  const p = PRESETS[preset]; return seatAll(JSON.parse(JSON.stringify({ preset, imu: true, grip: 'none', servoPin: 20, body: 'white', ...p, ...o })));
}
// Где может стоять дальномер: на передней направляющей, на высотной опоре, над боковиной или на Г-образной опоре лицом вниз.
export const HEIGHTS = { front: [22, 60, 100, 180], left: [60, 100, 180], right: [60, 100, 180], down: [100, 180] };
const SIZE = { us: [45, 20], sharp: [37, 13] }; // ширина и высота корпуса, мм
export function seat(r, c) { // место на роботе по направлению и высоте; вдоль направляющей датчик можно сдвинуть
  const H = HEIGHTS[r.dir]; if (!H.includes(r.z)) r.z = H.reduce((a, b) => Math.abs(b - r.z) < Math.abs(a - r.z) ? b : a);
  if (r.dir === 'front') { const m = slideMax(r); r.x = r.z < 40 ? (c.grip === 'lift' ? 44 : 60) : r.type === 'us' ? 44 : 40; r.y = Math.max(-m, Math.min(m, r.y || 0)); } else if (r.dir === 'down') { r.x = 80; r.y = 0; } else { r.x = 70; r.y = r.dir === 'left' ? -100 : 100; } return r;
}
export const slideMax = r => 70 - Math.ceil(SIZE[r.type][0] / 2);
export function seatAll(c) { for (const r of c.rangers) seat(r, c); return c; }
const meet = (a, b) => a.dir === b.dir && Math.abs(a.z - b.z) < (SIZE[a.type][1] + SIZE[b.type][1]) / 2 && (a.dir !== 'front' || Math.abs(a.y - b.y) < (SIZE[a.type][0] + SIZE[b.type][0]) / 2);
const inWay = (r, c) => { if (r.dir !== 'front' || c.grip === 'none') return ''; const l = r.y - SIZE[r.type][0] / 2, h = r.y + SIZE[r.type][0] / 2; if (c.grip === 'lift') return r.z === 100 && l < 12 && h > -12 ? 'серва подъёмника' : ''; return r.z === 60 && l < -24 ? 'серва хвата' : ''; };
const NAME = r => r.type === 'us' ? 'HC-SR04' : 'Sharp';
export function clashes(c) { // какие детали стоят в одной точке
  const o = []; c.rangers.forEach((r, i) => { const w = inWay(r, c); if (w) o.push(`${NAME(r)} на высоте ${r.z} мм: на этом месте стоит ${w}. Сдвинь датчик или поменяй высоту.`); for (const q of c.rangers.slice(i + 1)) if (meet(r, q)) o.push(`${NAME(r)} и ${NAME(q)} стоят на одном месте, на высоте ${r.z === q.z ? r.z : `${r.z} и ${q.z}`} мм. Поменяй одному из них высоту или направление${r.dir === 'front' ? ', либо раздвинь их по направляющей' : ''}.`); }); return o;
}
const SPOTS = { us: [['front', 22], ['front', 60], ['front', 100], ['left', 60], ['right', 60], ['front', 180]], sharp: [['front', 60], ['front', 100], ['left', 60], ['right', 60], ['front', 180], ['front', 22]] };
export function freeSpot(c, type) { for (const [dir, z] of SPOTS[type]) { const r = seat({ type, dir, z, y: 0 }, c); if (!inWay(r, c) && !c.rangers.some(q => meet(q, r))) return r; } return seat({ type, dir: 'down', z: 100, y: 0 }, c); }
export function freeHeight(c, r) { const others = c.rangers.filter(q => q !== r); for (const z of [r.z, ...HEIGHTS[r.dir]]) { const t = seat({ ...r, z }, c); if (!inWay(t, c) && !others.some(q => meet(q, t))) return Object.assign(r, t); } return seat(r, c); }
export const GRIPS = { none: 'Без хвата', p: 'П-образный, проём 108 мм', pw: 'П-образный, проём 123 мм', g: 'Г-образный, открыт справа', lift: 'Клешня с подъёмником' };
const PIV = 25, ARM = 112;
export class RobotBody {
  constructor(cfg) { this.cfg = cfg; this.tilt = 75; this.lift = cfg.grip === 'lift' ? { h: 0, gap: LIFT.open, lx: 0, ly: 0, dth: 0, q: 0, w: 0 } : null; }
  // наклон рамки в градусах над полом; 0 — рамка лежит вокруг предмета
  gripGeom(tilt = this.tilt) { const a = tilt * Math.PI / 180, x = PIV + ARM * Math.cos(a), z = 5 + ARM * Math.sin(a); return { x, z }; }
  pieces() {
    const out = [{ id: 'body', z0: 8, poly: [[-104, -105], [46, -105], [46, 105], [-104, 105]] }, { id: 'left', z0: 8, poly: [[46, -105], [106, -105], [106, -77], [46, -77]] }, { id: 'right', z0: 8, poly: [[46, 77], [106, 77], [106, 105], [46, 105]] }];
    if (this.cfg.grip !== 'none') out.push(...this.gripPieces(this.tilt)); return out;
  }
  gripPieces(tilt) {
    if (this.lift) return liftPieces(this.lift);
    const g = this.cfg.grip, { x, z } = this.gripGeom(tilt); if (z > 125) return []; const hw = g === 'pw' ? 61.5 : 54, t = 14, o = []; const zm = x > 60 ? 5 + (z - 5) * 0.6 : z;
    o.push({ id: 'grip', z0: z, poly: [[x - t / 2, -hw - t], [x + t / 2, -hw - t], [x + t / 2, g === 'g' ? hw - 6 : hw + t], [x - t / 2, g === 'g' ? hw - 6 : hw + t]] });
    if (x - t / 2 > 47) { o.push({ id: 'grip', z0: zm, poly: [[46, -hw - t], [x - t / 2, -hw - t], [x - t / 2, -hw], [46, -hw]] }); if (g !== 'g') o.push({ id: 'grip', z0: zm, poly: [[46, hw], [x - t / 2, hw], [x - t / 2, hw + t], [46, hw + t]] }); } return o;
  }
}
