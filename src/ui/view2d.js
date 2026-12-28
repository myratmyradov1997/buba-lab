// Вид сверху: поле, робот, предметы; перетаскивание, вращение, линейка.
import { h, css, num } from './util.js';
import { fieldCanvas, paintRobot, paintObj, paintBeams } from './draw.js';
import { paintArmScene } from './armview.js';
import { fromPoly } from '../sim/arm.js';
// шашка под курсором: p — точка полигона
export const pickMan = (sim, p) => { const [X, Y] = fromPoly(...p); let b = null; for (const m of sim.men) if (!m.held && Math.hypot(m.x - X, m.y - Y) < 14 && (!b || m.z > b.z)) b = m; return b ? { t: 'man', o: b, dx: b.x - X, dy: b.y - Y } : null; };
export class View2D {
  constructor(host) { this.el = h('canvas.view', { tabindex: 0, role: 'img', 'aria-label': 'Поле, вид сверху' }); this.host = host; this.c = this.el.getContext('2d'); this.z = 0; this.cx = 0; this.cy = 0; this.follow = false; this.rul = null; this.sel = null; }
  setField(field) { this.field = field; const s = Math.min(1, 1900 / field.w); this.img = fieldCanvas(field.def, s); this.fit(); }
  size() { const r = this.host.getBoundingClientRect(), d = Math.min(2, devicePixelRatio || 1); const w = Math.max(50, Math.round(r.width * d)), hh = Math.max(50, Math.round(r.height * d)); if (this.el.width !== w || this.el.height !== hh) { this.el.width = w; this.el.height = hh; this.d = d; if (this.auto) this.fit(); } this.d = d; }
  fit() { this.auto = true; this.size(); const m = this.field.w < 700 ? 24 : 90; this.z = Math.min(this.el.width / (this.field.w + m), this.el.height / (this.field.h + m)); this.cx = this.field.w / 2; this.cy = this.field.h / 2; }
  toField(px, py) { const r = this.el.getBoundingClientRect(), d = this.d; return [((px - r.left) * d - this.el.width / 2) / this.z + this.cx, ((py - r.top) * d - this.el.height / 2) / this.z + this.cy]; }
  zoom(k, px, py) { const [x, y] = this.toField(px, py); this.auto = false; this.z = Math.max(0.08, Math.min(9, this.z * k)); const [a, b] = this.toField(px, py); this.cx += x - a; this.cy += y - b; }
  pan(dx, dy) { this.auto = false; this.follow = false; this.cx -= dx * this.d / this.z; this.cy -= dy * this.d / this.z; }
  render(sim, o) {
    this.size(); const { c, el } = this; if (this.follow) { this.auto = false; this.cx = sim.phys.x; this.cy = sim.phys.y; } c.setTransform(1, 0, 0, 1, 0, 0); c.fillStyle = css('--mat'); c.fillRect(0, 0, el.width, el.height); c.setTransform(this.z, 0, 0, this.z, el.width / 2 - this.cx * this.z, el.height / 2 - this.cy * this.z);
    // коврик с сеткой 10 см
    const [x0, y0] = [this.cx - el.width / 2 / this.z, this.cy - el.height / 2 / this.z], [x1, y1] = [this.cx + el.width / 2 / this.z, this.cy + el.height / 2 / this.z]; c.strokeStyle = css('--mat-line'); c.lineWidth = 1 / this.z; c.beginPath(); for (let x = Math.ceil(x0 / 100) * 100; x < x1; x += 100) { c.moveTo(x, y0); c.lineTo(x, y1); } for (let y = Math.ceil(y0 / 100) * 100; y < y1; y += 100) { c.moveTo(x0, y); c.lineTo(x1, y); } c.stroke();
    c.imageSmoothingEnabled = true; c.drawImage(this.img, 0, 0, this.field.w, this.field.h);
    if (sim.arm) paintArmScene(c, sim, o); else {
    if (o.path && sim.path.length > 1) { c.strokeStyle = 'rgba(11,138,134,.85)'; c.lineWidth = Math.max(4, 1.5 / this.z); c.setLineDash([14, 9]); c.beginPath(); sim.path.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y)); c.lineTo(sim.phys.x, sim.phys.y); c.stroke(); c.setLineDash([]); }
    if (o.beams) paintBeams(c, sim); const O = [...sim.objs].sort((p, q) => p.base - q.base); for (const b of O) if (b.base + b.z <= 60) paintObj(c, b, true); paintRobot(c, sim, { shadow: true }); for (const b of O) if (b.base + b.z > 60) paintObj(c, b, true);
    if (o.handle) { const P = sim.phys, x = P.x + 175 * Math.cos(P.th), y = P.y + 175 * Math.sin(P.th); c.strokeStyle = '#d13a20'; c.lineWidth = 3 / this.z * this.d; c.beginPath(); c.moveTo(P.x + 110 * Math.cos(P.th), P.y + 110 * Math.sin(P.th)); c.lineTo(x, y); c.stroke(); c.fillStyle = '#fff'; c.beginPath(); c.arc(x, y, 15, 0, 7); c.fill(); c.stroke(); }
    }
    if (this.rul) { const [a, b] = this.rul; c.strokeStyle = '#d13a20'; c.lineWidth = 2.5 / this.z * this.d; c.beginPath(); c.moveTo(...a); c.lineTo(...b); c.stroke(); const s = `${num(Math.hypot(b[0] - a[0], b[1] - a[1]))} мм, ${num(Math.atan2(b[1] - a[1], b[0] - a[0]) * 180 / Math.PI)}°`; c.setTransform(1, 0, 0, 1, 0, 0); const X = (b[0] - this.cx) * this.z + el.width / 2, Y = (b[1] - this.cy) * this.z + el.height / 2; c.font = `600 ${13 * this.d}px Onest`; const w = c.measureText(s).width; c.fillStyle = '#1b2124'; c.fillRect(X + 12, Y - 14 * this.d, w + 14, 22 * this.d); c.fillStyle = '#fff'; c.textBaseline = 'middle'; c.textAlign = 'left'; c.fillText(s, X + 19, Y - 3 * this.d); }
  }
  pick(px, py, sim) { const [x, y] = this.toField(px, py), P = sim.phys; if (sim.arm) return pickMan(sim, [x, y]); const hx = P.x + 175 * Math.cos(P.th), hy = P.y + 175 * Math.sin(P.th); const k = 8 * this.d / this.z; if (Math.hypot(x - hx, y - hy) < 22 + k) return { t: 'rot' }; for (const o of sim.objs) if (Math.hypot(x - o.x, y - o.y) < (o.type === 'wall' ? 0 : o.rad) + k) return { t: 'obj', o, dx: o.x - x, dy: o.y - y }; if (Math.hypot(x - P.x, y - P.y) < 125) return { t: 'robot', dx: P.x - x, dy: P.y - y }; return null; }
}
