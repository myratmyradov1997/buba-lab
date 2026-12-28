// Модель платы 5.2.1G и робота БУБА: выводы Pico, моторы, энкодеры, датчики, экран, светодиоды.
import { Physics, makeObj, xform } from './physics.js';
import { RobotBody, CPR } from './robot.js';
import { carry, settle, velAt, moveLift, moveClaw, heightOf, gapOf } from './lift.js';
import { SSD1306, BNO055 } from './devices.js';
import { Field } from './field.js';

export function rng(seed) { let a = seed >>> 0 || 1; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const STEP = 1000; // мкс
const KM = 0.8 / 12, KE = 12 / 11; // Н·м/В и В/(рад/с)

export class Sim {
  constructor({ field, cfg, seed = 7, real = true, scene = {} }) {
    this.field = field instanceof Field ? field : new Field(field); this.cfg = cfg; this.real = real; this.seed = seed; this.onNotice = null; this.onEvent = null; this.scene = scene; this.reset();
  }
  reset() {
    const c = this.cfg; this.rnd = rng(this.seed * 7919 + 13); const ch = rng(this.seed * 104729 + 5); // «характер» робота постоянен для данного seed
    this.t = 0; this.nextT = 0; this.stepT = 0; this.ev = []; this.noticed = new Set(); this.ax = 0;
    const u = (a, b) => a + (b - a) * ch(); const dv = this.real ? u(0.015, 0.04) * (ch() < 0.5 ? -1 : 1) : 0; const k = this.real ? 1 : 0;
    this.mchar = { l: { v: 1 + dv / 2, f: 1 + k * u(-0.1, 0.1) }, r: { v: 1 - dv / 2, f: 1 + k * u(-0.1, 0.1) } }; if (this.scene.drift && this.real) { const q = this.scene.drift * Math.sign(dv); this.mchar = { l: { v: 1 + q / 2, f: 1 - q * 2 }, r: { v: 1 - q / 2, f: 1 + q * 2 } }; }
    this.lchar = {}; for (const s of c.lines) this.lchar[s.id] = { w: 4000 + k * u(-900, 1200), b: 48000 + k * u(-4500, 4500) }; if (c.unit) this.asUnit(c);
    this.batt = this.scene.batt || 12.2; this.vbat = this.batt; this.used = 0;
    this.body = new RobotBody(c); this.phys = new Physics(this.body); const st = this.scene.start || { x: this.field.w / 2, y: this.field.h / 2, th: 0 }; if (this.scene.mu) this.phys.mu = this.scene.mu; this.phys.setPose(st.x, st.y, (st.th || 0) * Math.PI / 180);
    this.objs = this.phys.objs = (this.scene.objs || []).map(o => makeObj({ ...o, th: (o.th || 0) * Math.PI / 180 }));
    this.pins = Array.from({ length: 30 }, () => ({ mode: null, out: 0, pull: null, freq: 0, duty: 0, irq: null, src: null })); this.pwmF = new Array(12).fill(0);
    this.ext = new Array(30).fill(null); // внешний уровень: null — ничего не подключено
    this.wire = new Array(30).fill(''); const W = this.wire; W[10] = 'левый мотор IN1'; W[11] = 'левый мотор IN2'; W[14] = 'правый мотор IN1'; W[15] = 'правый мотор IN2'; W[2] = 'левый энкодер A'; W[3] = 'левый энкодер B'; W[6] = 'правый энкодер A'; W[7] = 'правый энкодер B'; W[12] = 'кнопка SB1'; W[13] = 'кнопка SB2'; W[22] = 'светодиоды RGB'; W[4] = 'I²C SDA'; W[5] = 'I²C SCL'; W[20] = 'разъём X11 (серва)'; W[21] = 'разъём X12';
    const has = p => p !== null && p !== undefined; for (const s of c.lines) if (has(s.pin)) W[s.pin] = `датчик линии ${s.id === 'L' ? 'левый' : s.id === 'R' ? 'правый' : s.id}`;
    this.rng_ = c.rangers.map(r => ({ ...r })); for (const r of this.rng_) { if (r.type === 'sharp') { if (has(r.pin)) W[r.pin] = 'дальномер Sharp'; r.v = 0; r.next = 0; } else { r.busy = 0; r.high = 0; r.last = null; if (has(r.trig)) W[r.trig] = (W[r.trig] ? W[r.trig] + ', ' : '') + 'HC-SR04 Trig'; if (has(r.echo)) { W[r.echo] = (W[r.echo] ? W[r.echo] + ', ' : '') + 'HC-SR04 Echo'; this.ext[r.echo] = 0; } } }
    this.ext[12] = this.ext[13] = 0; this.btn = { 12: false, 13: false }; this.enc = { l: 0, r: 0 }; this.encQ = { l: 0, r: 0 }; this.encLevels();
    this.leds = Array.from({ length: 8 }, () => [0, 0, 0]); this.oled = c.oled ? new SSD1306(c.oled) : null; this.imu = c.imu && c.imuBus !== false && !['off', 'rev'].includes(c.imuPw) ? new BNO055(this) : null; this.servo = { us: 0, ang: 60, target: 60, on: false, blocked: false }; this.servo2 = { us: 0, ang: 45, target: 45, on: false, blocked: false }; this.body.tilt = 75; if (this.body.lift) { this.servo.ang = this.servo.target = 45; W[20] = 'серва подъёма (X11)'; W[21] = 'серва клешни (X12)'; } if (this.body.lift || this.objs.some(o => o.base)) { this.phys.velAt = (o, x, y) => velAt(this.phys, o, x, y); this.phys.after = () => carry(this.phys, this.body, (k, t) => this.notice(k, t)); for (const o of [...this.objs].sort((p, q) => p.base - q.base)) if (o.base) settle(this.phys, o); }
    this.timers = new Set(); this.vm = null; this.log = []; this.path = [[this.phys.x, this.phys.y]]; this.stepN = 0; this.out = false; this.hooks = [];
    // показания для графиков
    this.stat = { slipT: 0, dist: 0, touches: 0 };
  }
  // свойства настоящего робота из программы сверки (content/check.js): белое, чёрное, скорость при 60 %, порог трогания
  asUnit(c) {
    const U = c.unit, ln = [...c.lines].sort((a, b) => a.y - b.y); ln.forEach((s, i) => { const q = ln.length > 1 ? i / (ln.length - 1) : 0; this.lchar[s.id] = { w: U.w[0] + (U.w[1] - U.w[0]) * q, b: U.b[0] + (U.b[1] - U.b[0]) * q }; });
    ['l', 'r'].forEach((k, i) => { let v = 1, f = 1; for (let n = 0; n < 6; n++) { f = Math.max(0.2, ((U.s[i] - 0.7) / 100 * KM * 12.2 * v - 0.005) / 0.085); v = (U.v[i] / 31.4 * (KM * KE + 0.0015) + 0.052 * f + 0.005) / (KM * 12.05 * 0.6); } this.mchar[k] = { v, f }; });
  }
  rand() { return this.rnd(); }
  gauss() { return (this.rnd() + this.rnd() + this.rnd() + this.rnd() - 2) * 1.0; }
  notice(key, text, level = 'hint') { if (this.noticed.has(key)) return; this.noticed.add(key); if (this.onNotice) this.onNotice(text, level); }
  hasCallbacks() { return this.timers.size > 0 || this.pins.some(p => p.irq); }
  // ---------- очередь событий
  at(t, fn) { const e = { t, fn }; const q = this.ev; let i = q.length; while (i > 0 && q[i - 1].t > t) i--; q.splice(i, 0, e); if (t < this.nextT) this.nextT = t; return e; }
  cancel(e) { const i = this.ev.indexOf(e); if (i >= 0) this.ev.splice(i, 1); }
  sync(t) {
    const q = this.ev; for (;;) { const te = q.length ? q[0].t : Infinity; if (te <= this.stepT) { if (te > t) break; const e = q.shift(); this.t = te; e.fn(); } else { if (this.stepT > t) break; this.t = this.stepT; this.step(); this.stepT += STEP; } }
    this.nextT = Math.min(q.length ? q[0].t : Infinity, this.stepT);
  }
  // ---------- шаг физики на [stepT, stepT+1000]
  motorState(a, b) { // доли времени: тяга со знаком, торможение
    const lv = n => { const p = this.pins[n]; return p.mode === 'pwm' ? p.duty : p.mode === 'out' ? p.out : 0; }; const d1 = lv(a), d2 = lv(b); return { d: d1 - d2, br: Math.min(d1, d2) };
  }
  step() {
    const P = this.phys, L = this.motorState(10, 11), R = this.motorState(14, 15); this.mL = L; this.mR = R; const mk = (m, c, w) => { const on = Math.abs(m.d) + m.br; const V = this.vbat * m.d * c.v; return { t0: KM * V, kd: KM * KE * on + 0.0015, fr: 0.052 * c.f, fs: 0.085 * c.f, i: Math.abs(V - on * KE * w) }; };
    const ml = mk(L, this.mchar.l, P.wl), mr = mk(R, this.mchar.r, P.wr); const I = (ml.i + mr.i) * 0.14; this.amps = I; this.used += I * 1e-3; this.vbat = this.batt - 0.12 * I - this.used * 0.0009;
    if (this.hand) { // робота катят рукой: колёса крутятся вместе с полом
      const h = this.hand, dt = STEP / 1e6, f0 = P.fl, f1 = P.fr; P.fl += h.l * dt / P.R; P.fr += h.r * dt / P.R; const v = (h.l + h.r) / 2, w = (h.l - h.r) / P.track, a = P.th + w * dt / 2; P.x += v * Math.cos(a) * dt; P.y += v * Math.sin(a) * dt; P.th += w * dt; P.vx = v * Math.cos(P.th); P.vy = v * Math.sin(P.th); P.w = w; P.wl = h.l / P.R; P.wr = h.r / P.R; this.edges('l', f0, P.fl); this.edges('r', f1, P.fr); this.stepN++; this.track_(); if (this.stepN % 10 === 0) for (const q of this.hooks) q(this); return;
    }
    const v0x = P.vx * Math.cos(P.th) + P.vy * Math.sin(P.th), fl0 = P.fl, fr0 = P.fr; P.step(STEP / 1e6, { l: ml, r: mr }); this.ax = ((P.vx * Math.cos(P.th) + P.vy * Math.sin(P.th)) - v0x) * 1000;
    this.stat.dist += Math.hypot(P.vx, P.vy) * 1e-3; if (P.slip) this.stat.slipT++; const mv = P.vx || P.vy || P.w;
    this.edges('l', fl0, P.fl); this.edges('r', fr0, P.fr); this.servoStep();
    this.stepN++; if (mv) this.track_();
    if (this.stepN % 10 === 0) for (const h of this.hooks) h(this);
  }
  track_() { if (this.stepN % 50) return; const P = this.phys, q = this.path[this.path.length - 1]; if ((P.x - q[0]) ** 2 + (P.y - q[1]) ** 2 > 25) { this.path.push([P.x, P.y]); if (this.path.length > 12000) this.path.splice(0, 2000); } }
  // энкодеры: 4 фронта на отсчёт; вперёд: у левого на A↑ B=1, у правого на A↑ B=0
  edges(k, f0, f1) {
    const q0 = this.encQ[k], n1 = Math.floor(f1 / (2 * Math.PI) * CPR * 4), t0 = this.stepT; if (n1 === q0) return; const a = f0 / (2 * Math.PI) * CPR * 4, b = f1 / (2 * Math.PI) * CPR * 4, d = n1 > q0 ? 1 : -1; for (let q = q0; q !== n1; q += d) { const lv = d > 0 ? q + 1 : q; let u = b === a ? 0.5 : (lv - a) / (b - a); u = u < 0 ? 0 : u > 0.999 ? 0.999 : u; if (Math.abs(b - a) < 0.5) u = (Math.abs(q - q0) + 0.5) / Math.abs(n1 - q0); const nq = q + d; this.at(t0 + u * STEP, () => { this.encQNow[k] = nq; this.setQuad(k, nq); }); } this.encQ[k] = n1;
  }
  encLevels() { this.encQNow = { l: 0, r: 0 }; for (const k of ['l', 'r']) { const [a, b] = this.quad(k, 0); const [pa, pb] = k === 'l' ? [2, 3] : [6, 7]; this.ext[pa] = a; this.ext[pb] = b; } }
  quad(k, q) { q = ((q % 4) + 4) % 4; const s = k === 'r' ? [[0, 0], [1, 0], [1, 1], [0, 1]] : [[0, 0], [0, 1], [1, 1], [1, 0]]; return s[q]; }
  setQuad(k, q) { const [a, b] = this.quad(k, q), [pa, pb] = k === 'l' ? [2, 3] : [6, 7]; if (this.ext[pa] !== a) this.setExt(pa, a); if (this.ext[pb] !== b) this.setExt(pb, b); }
  setExt(n, v) { if (this.ext[n] === v) return; this.ext[n] = v; if (this.cap) this.cap(n, v, this.t); const p = this.pins[n]; if (p.irq && p.mode !== null && this.vm && (p.irq.trigger & (v ? 8 : 4))) this.vm.queueIrq(p.irq.handler, p.irq.args, p.src); }
  servoStep() {
    if (this.body.lift) return this.liftStep(); const sp = this.cfg.servoPw; if (this.cfg.servoPin === null || sp && sp !== 'ok') { const p = this.cfg.servoPin !== null && this.pins[this.cfg.servoPin]; if (p && p.mode === 'pwm' && p.duty) this.notice('servopw', 'Сигнал на серву идёт, но питания 5 В у неё нет. Проверь провода в разделе «Робот».'); return; } this.servoIn(this.servo, this.cfg.servoPin); const s = this.servo;
    if (s.on && Math.abs(s.target - s.ang) > 0.3) { const d = Math.sign(s.target - s.ang) * Math.min(0.33, Math.abs(s.target - s.ang)); const na = s.ang + d; if (this.cfg.grip !== 'none' && !this.body.lift) { const nt = Math.max(-3, Math.min(115, 135 - na)); if (nt < this.body.tilt && this.gripHits(nt)) { s.blocked = true; this.notice('gripstall', 'Хват лёг сверху на предмет и не может опуститься. Предмет должен оказаться внутри рамки, ближе к вырезу корпуса.'); return; } if (135 - na < -4) { s.blocked = true; this.notice('gripfloor', 'Хват упёрся в поле, серва перегружена. Опускай его до 135° (по шкале 0–225°).'); return; } this.body.tilt = nt; } s.ang = na; } s.blocked = false;
  }
  // клешня с подъёмником: две сервы
  liftStep() {
    const P = this.phys, B = this.body, a = this.servo, b = this.servo2, nt = (k, t) => this.notice(k, t); this.servoIn(a, 20); this.servoIn(b, 21);
    if (a.on && Math.abs(a.target - a.ang) > 0.3) { const na = a.ang + Math.sign(a.target - a.ang) * Math.min(0.2, Math.abs(a.target - a.ang)); a.blocked = !moveLift(P, B, heightOf(na), nt); if (!a.blocked) a.ang = na; else a.ang = 45 + B.lift.h * 1.5; if (a.blocked && P.load && a.ang - a.target > 12) this.notice('liftpress', 'Груз уже стоит на опоре, а подъёмник давит дальше. Серва перегружена.'); }
    if (b.on && Math.abs(b.target - b.ang) > 0.3) { const nb = b.ang + Math.sign(b.target - b.ang) * Math.min(0.33, Math.abs(b.target - b.ang)); b.blocked = !moveClaw(P, B, gapOf(nb), nt); if (!b.blocked) b.ang = nb; }
  }
  servoIn(s, pin) {
    const p = this.pins[pin]; let us = 0; if (p.mode === 'pwm' && p.freq) { us = p.duty * 1e6 / p.freq; if (p.duty > 0 && (p.freq < 40 || p.freq > 330)) { this.notice('servof', `Серва ждёт импульсы с частотой 50 Гц, а сейчас ${p.freq} Гц.`); us = 0; } }
    s.us = us; s.on = us >= 400 && us <= 2650; if (us && !s.on) this.notice('servous', `Импульс ${Math.round(us)} мкс вне диапазона сервы (примерно 580–2450 мкс).`); if (s.on) s.target = Math.max(0, Math.min(225, (us - 580) / 1870 * 225));
  }
  gripHits(tilt) { const P = this.phys, c = Math.cos(P.th), s = Math.sin(P.th); if (!this.objs.length) return false; const g = this.body.gripPieces(tilt); for (const o of this.objs) { const dx = o.x - P.x, dy = o.y - P.y; if (dx * dx + dy * dy > 62500) continue; const lx = dx * c + dy * s, ly = -dx * s + dy * c, h = (o.size || 2 * (o.r || 20)) / 2 - 2; for (const q of g) { if (q.z0 >= o.base + o.z) continue; const xs = q.poly.map(p => p[0]), ys = q.poly.map(p => p[1]); if (lx + h > Math.min(...xs) && lx - h < Math.max(...xs) && ly + h > Math.min(...ys) && ly - h < Math.max(...ys)) return true; } } return false; }
  // ---------- выводы
  pinMode(n, m, pull) { const p = this.pins[n]; p.mode = m; p.pull = pull === undefined ? p.pull : pull; if (m === 'out' && (n === 12 || n === 13)) this.notice('btnout' + n, `GP${n} подключён к кнопке. Настрой его как вход: Pin(${n}, Pin.IN).`); if (m === 'out' && [2, 3, 6, 7].includes(n)) this.notice('encout' + n, `К GP${n} подключён ${this.wire[n]}. Этот вывод должен быть входом.`); }
  pinWrite(n, v, t = this.t) {
    const p = this.pins[n]; if (p.mode === null || p.mode === 'in') { p.out = v; if (p.mode === 'in' && v !== undefined) this.notice('wrin' + n, `GP${n} настроен как вход, запись в него ничего не меняет. Нужен Pin(${n}, Pin.OUT).`); return; } const o = p.out; p.out = v; if (o === v) return; if (this.cap) this.cap(n, v, t);
    for (const r of this.rng_) if (r.type === 'us' && r.trig === n) this.trig(r, v, t);
  }
  level(n, t) { const p = this.pins[n]; if (p.mode === 'out') return p.out; if (p.mode !== 'pwm' && this.ext[n] === null && (this.cfg.lines.some(s => s.pin === n) || this.rng_.some(r => r.type === 'sharp' && r.pin === n))) return this.adcRead(n, t) > 32768 ? 1 : 0; if (p.mode === 'pwm') { if (!p.freq) return 0; const per = 1e6 / p.freq; return (t % per) < p.duty * per ? 1 : 0; } if (this.ext[n] !== null) return this.ext[n]; return p.pull === 1 ? 1 : 0; }
  pinRead(n, t = this.t) { const p = this.pins[n]; if (p.mode === null || p.mode === 'adc') { this.notice('nocfg' + n, p.mode ? `GP${n} занят аналоговым входом, поэтому цифровое чтение всегда даёт 0.` : `GP${n} не настроен как вход: Pico 2 всегда читает с такого вывода 0. Добавь ${this.vm && this.vm.lang === 'cpp' ? `pinMode(${n}, INPUT);` : `Pin(${n}, Pin.IN)`}`); return 0; } if (p.mode !== 'out' && p.mode !== 'pwm' && this.ext[n] === null && !p.pull && !this.wire[n]) this.notice('float' + n, `К GP${n} ничего не подключено, поэтому его уровень случаен. Посмотри распиновку в разделе «Плата».`); return this.level(n, t); }
  lastEdge(n, t) { return t; }
  pinIrq(n, irq) { const p = this.pins[n]; p.irq = irq; p.src = irq ? { pending: 0, max: irq.hard ? 1 : 8, disable: () => { p.irq = null; } } : null; }
  pwmInit(n) { const p = this.pins[n]; p.mode = 'pwm'; p.freq = this.pwmF[this.slice(n)]; }
  slice(n) { return (n >> 1) & 7; }
  pwmFreq(n, f) { const s = this.slice(n); if (f === undefined) return this.pwmF[s]; this.pwmF[s] = f; this.pins.forEach((p, i) => { if (p.mode === 'pwm' && this.slice(i) === s) { if (p.freq && p.freq !== f && i !== n) this.notice('slice' + s, `GP${i} и GP${n} делят один генератор ШИМ, поэтому частота у них всегда общая.`); p.freq = f; } }); return f; }
  pwmDuty(n, d) { const p = this.pins[n]; if (d === undefined) return p.duty; p.duty = d; if (this.cap) this.cap(n, { f: p.freq, d }, this.vm ? this.vm.t : this.t); if (d > 0 && !this.wire[n]) this.notice('pwmnc' + n, `На GP${n} подан ШИМ, но к нему ничего не подключено. Моторы управляются выводами 10, 11 (левый) и 14, 15 (правый).`); return d; }
  pwmStop(n) { const p = this.pins[n]; p.mode = 'out'; p.out = 0; p.duty = 0; }
  adcRead(n, t = this.t) {
    if (n === 'T') return Math.round((0.706 - (27 + this.gauss() - 27) * 0.001721) / 3.3 * 65535); const s = this.cfg.lines.find(q => q.pin === n), r = s ? null : this.rng_.find(q => q.type === 'sharp' && q.pin === n), pw = (s || r || {}).pw; let u; if (pw === 'off' || pw === 'rev') { this.notice('nopw' + n, `${this.wire[n][0].toUpperCase()}${this.wire[n].slice(1)} (GP${n}) без питания, поэтому числа случайные. Проверь провода VCC и GND в разделе «Робот».`, pw === 'rev' ? 'warn' : 'hint'); u = 6000 + this.gauss() * 3000; } else if (s) { u = this.lineRaw(s); if (pw === 'hi') { u *= 5 / 3.3; this.notice('hi' + n, `Датчик линии на GP${n} питается от 5 В и выдаёт больше 3,3 В. Настоящий Pico от этого может сгореть.`, 'warn'); } } else { if (r) { this.sharp(r, t); if (pw === 'lo') this.notice('lo' + n, `Sharp на GP${n} питается от 3,3 В вместо 5 В: показания занижены и плавают.`); u = r.v * (pw === 'lo' ? 0.6 : 1) / 3.3 * 65535 + (this.real ? this.gauss() * 220 : 0); } else { this.notice('adc' + n, `К GP${n} не подключён аналоговый датчик, АЦП показывает случайные значения. Проверь раздел «Робот».`); u = 9000 + this.gauss() * 4000; } } u = Math.max(0, Math.min(65535, Math.round(u))); return this.real ? (u >> 4) * 16 + (u >> 12) : u;
  }
  lineRaw(s) { const [x, y] = this.toWorld(s.x, s.y), v = this.field.spot(x, y), c = this.lchar[s.id]; return c.w + (c.b - c.w) * v + (this.real ? this.gauss() * 260 : 0); }
  toWorld(lx, ly) { const P = this.phys, c = Math.cos(P.th), s = Math.sin(P.th); return [P.x + lx * c - ly * s, P.y + lx * s + ly * c]; }
  // ---------- дальномеры
  cast(r, da = 0) { // расстояние (мм) до ближайшей поверхности по лучу; угол падения
    const P = this.phys; const [ox, oy] = this.toWorld(r.x, r.y); if (r.dir === 'down') { let top = 0; for (const o of this.objs) { const c = Math.cos(o.th), s = Math.sin(o.th), dx = ox - o.x, dy = oy - o.y, lx = dx * c + dy * s, ly = -dx * s + dy * c; const hx = o.type === 'cube' ? o.size / 2 : o.r || o.w / 2, hy = o.type === 'cube' ? o.size / 2 : o.r || o.h / 2; if (o.r ? dx * dx + dy * dy <= o.r * o.r : Math.abs(lx) <= hx && Math.abs(ly) <= hy) top = Math.max(top, o.base + o.z); } return { d: r.z - top, inc: 0 }; }
    const a = P.th + (r.dir === 'left' ? -Math.PI / 2 : r.dir === 'right' ? Math.PI / 2 : 0) + da, dx = Math.cos(a), dy = Math.sin(a); let best = 1e9, inc = 0, hit = null;
    for (const o of this.objs) { if (o.base + o.z <= r.z || o.base > r.z) continue; const ex = o.x - ox, ey = o.y - oy; if (o.type !== 'wall') { const al = ex * dx + ey * dy; if (al < -o.rad || Math.abs(ex * dy - ey * dx) > o.rad) continue; } const p = xform(o.poly, o.x, o.y, o.th); for (let i = 0; i < p.length; i++) { const A = p[i], B = p[(i + 1) % p.length], sx = B[0] - A[0], sy = B[1] - A[1], den = dx * sy - dy * sx; if (Math.abs(den) < 1e-9) continue; const qx = A[0] - ox, qy = A[1] - oy, t = (qx * sy - qy * sx) / den, u = (qx * dy - qy * dx) / den; if (t > 0 && u >= 0 && u <= 1 && t < best) { best = t; const L = Math.hypot(sx, sy); inc = Math.asin(Math.min(1, Math.abs(dx * sx + dy * sy) / L)); hit = o; } } }
    return { d: best, inc, hit };
  }
  sharp(r, t) { if (t < r.next) return; r.next = t + 38000 + (this.real ? this.gauss() * 4000 : 0); const d = this.cast(r).d / 10; r.last = d; let u; if (d > 140) u = 0.25; else if (d >= 8) u = (27.726 / d) ** (1 / 1.2045); else u = 2.81 * Math.max(0.35, d / 8); r.v = u + (this.real ? this.gauss() * 0.012 : 0); }
  trig(r, v, t) {
    if (r.pw && r.pw !== 'ok' || r.echo === null) { if (v) this.notice('usw' + r.trig, r.echo === null ? 'HC-SR04 измеряет, но его вывод Echo никуда не подключён.' : `HC-SR04 на GP${r.trig} не отвечает: ему нужны GND и 5 В. Проверь провода в разделе «Робот».`); return; }
    const x2 = r.trig === 8 ? this.cfg.xs2 : r.trig === 9 ? this.cfg.xs1 : true; if (!x2) this.notice('trigdiv', `Сигнал Trig идёт через делитель и ослаблен до 2,2 В: датчик может не заметить импульс. Замкни перемычку ${r.trig === 8 ? 'XS2' : 'XS1'}.`); const ec = r.echo === 8 ? this.cfg.xs2 : r.echo === 9 ? this.cfg.xs1 : true; if (ec) this.notice('echo5v', `Echo выдаёт 5 В, а перемычка ${r.echo === 8 ? 'XS2' : 'XS1'} замкнута, и делитель не работает. На настоящем роботе это может сжечь вывод GP${r.echo}.`, 'warn');
    if (v) { r.high = t; return; } if (t - r.high < 9 || t < r.busy) return; const w = this.sonar(r, t); r.busy = t + 450 + w + 200; const e = r.echo; this.at(t + 450, () => this.setExt(e, 1)); this.at(t + 450 + w, () => this.setExt(e, 0));
  }
  sonar(r) { let best = 1e9; if (r.dir === 'down') best = this.cast(r).d; else for (let i = -7; i <= 7; i++) { const h = this.cast(r, i * 0.032); if (h.d < best && h.d < 4000 && (h.inc < 0.6 || (h.hit && h.hit.type !== 'wall' && h.inc < 0.95) || Math.abs(i) < 1 && h.inc < 0.75)) best = h.d; } r.last = best / 10; if (best > 4000) return 38000; let d = best + (this.real ? this.gauss() * 1.6 : 0); if (this.real && this.rnd() < (this.scene.noise ?? 0.012)) d = this.rnd() < 0.5 ? d * (0.3 + 0.4 * this.rnd()) : d + 300 + 900 * this.rnd(); return Math.max(110, Math.max(20, d) * 5.8); }
  // ---------- I2C
  i2cInit(bus, sda, scl) { this.pins[sda].mode = 'i2c'; this.pins[scl].mode = 'i2c'; if (sda !== 4 || scl !== 5) this.notice('i2cpins', `Экран и BNO055 на БУБЕ подключены к GP4 (SDA) и GP5 (SCL), а шина открыта на GP${sda}/GP${scl}.`); }
  dev(i, a) { if (i.da !== 4 || i.cl !== 5) return null; if (a === 0x3c) return this.oled; if (a === 0x29) return this.imu; return null; }
  i2cScan(i) { return [0x29, 0x3c].filter(a => this.dev(i, a)); }
  i2cWrite(i, a, b, t) { const d = this.dev(i, a); return d ? d.write(b, t) : false; }
  i2cRead(i, a, n, t) { const d = this.dev(i, a); return d ? d.read(n, t) : null; }
  ws2812(pin, buf) { if (pin !== 22) { this.notice('rgbpin', `Светодиоды БУБЫ подключены к GP22, а данные отправлены на GP${pin}.`); return; } for (let i = 0; i < 8; i++) if (buf[i]) this.leds[i] = buf[i].slice(0, 3); if (this.onLeds) this.onLeds(this); }
  // ---------- таймеры и кнопки
  timerStart(per, periodic, cb) { const h = { on: true }; const tick = () => { if (!h.on) return; cb(); if (periodic) h.e = this.at(h.next += per, tick); else { h.on = false; this.timers.delete(h); } }; h.next = Math.max(this.t, this.vm ? this.vm.t : 0) + per; h.e = this.at(h.next, tick); this.timers.add(h); return h; }
  timerStop(h) { h.on = false; if (h.e) this.cancel(h.e); this.timers.delete(h); }
  press(n, down) { const pin = n === 1 ? 12 : 13; if (this.btn[pin] === down) return; this.btn[pin] = down; const t = Math.max(this.t, this.vm ? this.vm.t : this.t), v = down ? 1 : 0; this.setExt(pin, v); if (this.real) { let q = t; const k = 2 + Math.floor(this.rnd() * 3); for (let i = 0; i < k; i++) { q += 150 + this.rnd() * 900; this.at(q, () => this.setExt(pin, 1 - v)); q += 80 + this.rnd() * 500; this.at(q, () => this.setExt(pin, v)); } } }
  // остановка программы: Pico сброшен, выводы отпущены
  stopPins() { for (const p of this.pins) { p.mode = null; p.out = 0; p.duty = 0; p.freq = 0; p.irq = null; p.pull = null; } this.pwmF.fill(0); for (const h of [...this.timers]) this.timerStop(h); this.ev = this.ev.filter(e => !e.timer); }
  // удобные значения для интерфейса и проверок
  truthDist(i) { return this.cast(this.rng_[i]).d / 10; }
  get speed() { const P = this.phys; return P.vx * Math.cos(P.th) + P.vy * Math.sin(P.th); }
}
Sim.prototype.lineTruth = function (s) { const [x, y] = this.toWorld(s.x, s.y); return this.field.spot(x, y); };
