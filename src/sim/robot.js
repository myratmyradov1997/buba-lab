// Конфигурация робота: что установлено, куда подключено, где стоит.
// Местная система: x вперёд от оси колёс, y вправо, z вверх (мм).
import { LIFT, liftPieces } from './lift.js';
export const CPR = 825.5, WHEEL_R = 31.4, TRACK = 179;

export const PRESETS = {
  examples: { name: 'Как в примерах кода', oled: '128x64', xs1: false, xs2: true,
    lines: [{ id: 'L', pin: 27, x: 62, y: -18 }, { id: 'R', pin: 28, x: 62, y: 18 }],
    rangers: [{ type: 'sharp', pin: 26, x: 40, y: 0, z: 60, dir: 'front' }, { type: 'us', trig: 8, echo: 9, x: 44, y: 0, z: 22, dir: 'front' }] },
  practicum: { name: 'Как в практикуме', oled: '128x32', xs1: true, xs2: false,
    lines: [{ id: 'L', pin: 26, x: 62, y: -18 }, { id: 'R', pin: 27, x: 62, y: 18 }],
    rangers: [{ type: 'sharp', pin: 28, x: 40, y: 0, z: 60, dir: 'front' }, { type: 'us', trig: 9, echo: 8, x: 44, y: 0, z: 22, dir: 'front' }] },
};
export function makeConfig(preset = 'practicum', o = {}) {
  const p = PRESETS[preset]; return JSON.parse(JSON.stringify({ preset, imu: true, grip: 'none', servoPin: 20, body: 'white', ...p, ...o }));
}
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
