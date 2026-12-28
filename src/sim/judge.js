// Судья: следит за прогоном, управляет сценарием (кнопки, предметы) и ведёт карту контроля.
import { FONT8 } from './font8.js';
import { FONT5 } from './font5.js';
import { makeObj } from './physics.js';
import { rng } from './board.js';

const G8 = new Map(), G5 = new Map();
for (let c = 1; c < 95; c++) { G8.set(Array.from(FONT8.slice(c * 8, c * 8 + 8)).join(), String.fromCharCode(32 + c)); const k = Array.from(FONT5.slice(c * 5, c * 5 + 5)); if (k.some(Boolean)) G5.set(k.join(), String.fromCharCode(32 + c)); }
export function readScreen(o) { // распознать надписи на экране; вернуть массив строк
  if (!o || !o.on) return []; const W = o.w, H = o.h, col = Array.from({ length: W }, () => 0n); const bits = []; for (let x = 0; x < W; x++) { let v = 0n; for (let y = 0; y < H; y++) if (o.px(x, y)) v |= 1n << BigInt(y); bits.push(v); } void col; const out = [];
  for (const [G, w, step] of [[G8, 8, 8], [G5, 5, 6]]) { const used = []; for (let y = 0; y + 8 <= H; y++) { let s = '', last = -99, hit = false; for (let x = 0; x + w <= W; x++) { const k = []; let any = 0; for (let i = 0; i < w; i++) { const b = Number((bits[x + i] >> BigInt(y)) & 255n); k.push(b); any |= b; } if (!any) continue; const ch = G.get(k.join()); if (!ch || (w === 5 && x + 5 < W && Number((bits[x + 5] >> BigInt(y)) & 255n))) continue; if (used.some(u => Math.abs(u[1] - y) < 7 && Math.abs(u[0] - x) < w)) continue; if (last >= 0 && x - last >= step + 3) s += ' '.repeat(Math.max(1, Math.round((x - last) / step) - 1)); s += ch; last = x; hit = true; used.push([x, y]); x += w - 1; } if (hit) out.push({ y, s: s.trim() }); } if (out.length) break; }
  return out.sort((a, b) => a.y - b.y).map(o2 => o2.s);
}
export function colorName([r, g, b]) { const m = Math.max(r, g, b); if (m < 4) return 'off'; const R = r > m * 0.45, Gr = g > m * 0.3, B = b > m * 0.4; if (R && Gr && B) return 'white'; if (R && Gr) return 'yellow'; if (R && B) return 'purple'; if (Gr && B) return 'cyan'; return R ? 'red' : Gr ? 'green' : 'blue'; }

export class Judge {
  constructor(task, session, seed = 1) {
    this.task = task; this.ses = session; this.sim = session.sim; this.vm = session.vm; this.rnd = rng(seed * 31 + 17); this.seed = seed; this.crits = []; this.ticks = []; this.ends = []; this.done = false; this.result = null; this.limit = (task.limit || 20) * 1000; this.log = []; this.data = {}; this.msg = ''; this.grace = task.grace ?? 600; this.haltT = null; this.plan = 0; // plan: время последнего события сценария
    if (task.judge) task.judge(this); this.sim.hooks.push(() => this.tick());
  }
  get ms() { return this.sim.t / 1000; }
  crit(id, text, pts = 1) { const c = { id, text, pts, state: null, note: '' }; this.crits.push(c); return c; }
  c(id) { return this.crits.find(c => c.id === id); }
  pass(id, note = '', pts) { const c = this.c(id); if (c.state === null) { c.state = true; c.note = note; c.got = pts ?? c.pts; } } fail(id, note = '') { const c = this.c(id); if (c.state !== false) { c.state = false; c.note = note; c.got = 0; } } set(id, ok, note = '') { ok ? this.pass(id, note) : this.fail(id, note); }
  part(id, got, note = '') { const c = this.c(id); c.state = got >= c.pts; c.got = got; c.note = note; }
  on(f) { this.ticks.push(f); } end(f) { this.ends.push(f); }
  at(ms, f) { if (ms > this.plan && ms <= this.limit) this.plan = ms; this.sim.at(ms * 1000, () => { if (!this.done) f(); }); }
  press(ms, n, dur = 200) { this.at(ms, () => this.sim.press(n, true)); this.at(ms + dur, () => this.sim.press(n, false)); }
  send(ms, text) { this.at(ms, () => { this.vm.stdin.push(text); this.ses.print(text + '\n', 'in'); }); }
  route(id, pts, r = 45) { const st = { k: 0, t: 0, n: pts.length }; this.on(t => { const P = this.sim.phys; if (st.k < pts.length && Math.hypot(P.x - pts[st.k][0], P.y - pts[st.k][1]) < r) { st.k++; st.t = t; } }); if (id) this.end(() => this.set(id, st.k === pts.length, `пройдено точек: ${st.k} из ${pts.length}`)); return st; }
  led(i) { return colorName(this.sim.leds[i]); } leds() { return this.sim.leds.map(colorName); } lit() { return this.sim.leds.filter(l => colorName(l) !== 'off').length; }
  screen() { return readScreen(this.sim.oled); }
  add(o) { const b = makeObj({ ...o, th: (o.th || 0) * Math.PI / 180 }); this.sim.objs.push(b); return b; } remove(b) { const i = this.sim.objs.indexOf(b); if (i >= 0) this.sim.objs.splice(i, 1); }
  // точка робота на поле
  pt(lx = 0, ly = 0) { return this.sim.toWorld(lx, ly); } get deg() { return this.sim.phys.th * 180 / Math.PI; }
  still() { const p = this.sim.phys; return Math.hypot(p.vx, p.vy) < 4 && Math.abs(p.w) < 0.03; }
  tick() {
    if (this.done) return; const t = this.ms; for (const f of this.ticks) f(t); if (this.vm.halted && this.haltT === null) this.haltT = t; if ((this.vm.idle || this.vm.loopOnly) && this.haltT === null && !this.task.keep) this.haltT = t;
    if (t >= this.limit || (this.haltT !== null && t - this.haltT >= this.grace && (t > this.plan + 100 || this.vm.error))) this.finish(this.vm.halted && !this.vm.error && this.haltT < this.plan ? 'Программа закончилась раньше, чем судья всё проверил. Чтобы она работала дальше, нужен цикл while True.' : '');
  }
  finish(msg) {
    if (this.done) return; this.done = true; if (msg) this.msg = msg; for (const f of this.ends) f(this.ms); const e = this.vm.error; if (e && e.type !== 'KeyboardInterrupt' && !this.task.okErr) this.error = `Программа остановилась с ошибкой в строке ${e.line}`; for (const c of this.crits) if (c.state === null) { c.state = false; c.got = 0; if (!c.note) c.note = 'не выполнено'; } const max = this.crits.reduce((s, c) => s + c.pts, 0), got = this.crits.reduce((s, c) => s + (c.got || 0), 0); this.result = { ok: !this.error && this.crits.every(c => c.state), got, max, ms: this.ms, crits: this.crits.map(c => ({ ...c })), error: this.error, msg: this.msg }; if (this.onDone) this.onDone(this.result);
  }
}
// числа в консоли, начиная с позиции
export const nums = s => (s.match(/-?\d+(?:\.\d+)?/g) || []).map(Number);
