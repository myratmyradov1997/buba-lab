// Приборы: плата с экраном и светодиодами, показания, графики, осциллограф, переменные.
import { gp, rangerName } from '../sim/wires.js';
import { h, clear, setText, css, num, ico, btn, saveFile, db } from './util.js';
import { paintOled } from './view3d.js';
import { boost } from './draw.js';
import { WHEEL_R, CPR } from '../sim/robot.js';
import { ARM } from '../sim/arm.js';
const DEG = 180 / Math.PI;
export const lineClean = (sim, s) => { const c = sim.lchar[s.id]; return Math.round(c.w + (c.b - c.w) * sim.lineTruth(s)); };
const lineName = s => s.id === 'L' ? 'левый' : s.id === 'R' ? 'правый' : s.id;
export const dirName = { front: 'вперёд', left: 'влево', right: 'вправо', down: 'вниз' };

// ---------- полоса платы: экран, HL8…HL15, SB1, SB2
export class BoardStrip {
  constructor({ press, reset }) {
    this.oled = h('canvas.oled', { role: 'img', 'aria-label': 'Экран робота' }); this.oc = this.oled.getContext('2d'); this.leds = Array.from({ length: 8 }, (_, i) => h('span.led', { title: `HL${i + 8} — светодиод номер ${i}` }, h('i'), h('b', i + 8)));
    const key = (n, k) => { const b = h('button.sb', { type: 'button', title: `Кнопка SB${n}: GP${11 + n}. Клавиша ${k}`, 'aria-label': `Кнопка SB${n}` }, h('i'), h('span', `SB${n}`)); const dn = e => { if (e.type === 'keydown' && !['Enter', ' '].includes(e.key)) return; e.preventDefault(); if (e.pointerId !== undefined) b.setPointerCapture(e.pointerId); press(n, true); }; const up = e => { if (e.type === 'keyup' && !['Enter', ' '].includes(e.key)) return; press(n, false); }; b.addEventListener('pointerdown', dn); b.addEventListener('pointerup', up); b.addEventListener('pointercancel', up); b.addEventListener('keydown', dn); b.addEventListener('keyup', up); b.addEventListener('contextmenu', e => e.preventDefault()); return b; };
    this.b1 = key(1, '1'); this.b2 = key(2, '2'); this.el = h('div.strip', h('div.oledbox', this.oled), h('div.leds', this.leds), h('div.sbs', this.b1, this.b2, reset && h('button.sb.rst', { type: 'button', title: 'Reset: программа начнётся заново', 'aria-label': 'Reset', onclick: reset }, h('i'))));
  }
  update(sim) {
    const o = sim.oled; this.oled.parentNode.hidden = !o; if (o) { const v = `${o.ver}/${o.on}/${o.h}`; if (v !== this.ov || this.os !== o) { this.ov = v; this.os = o; if (this.oled.width !== o.w || this.oled.height !== o.h) { this.oled.width = o.w; this.oled.height = o.h; } paintOled(this.oc, o); } }
    sim.leds.forEach((l, i) => { const k = l.join(), e = this.leds[i]; if (e.k === k) return; e.k = k; const m = Math.max(...l), c = m ? `rgb(${boost(l[0], m)},${boost(l[1], m)},${boost(l[2], m)})` : ''; e.firstChild.style.background = c; e.firstChild.style.boxShadow = m ? `0 0 ${6 + m / 18}px ${1 + m / 60}px ${c}` : ''; e.title = `HL${i + 8} — светодиод номер ${i}: (${l.join(', ')})`; });
    this.b1.classList.toggle('on', sim.btn[12]); this.b2.classList.toggle('on', sim.btn[13]);
  }
}

// ---------- таблица показаний
export class Readouts {
  constructor() { this.el = h('div.reads'); }
  build(sim) {
    const row = (g, name, pin, unit, f, title) => ({ g, name, pin, unit, f, title }); const c = sim.cfg, P = () => this.sim.phys; const R = []; if (sim.arm) return this.table(this.armRows(row, sim), ['Сервы', 'Инструмент', 'Поле']);
    for (const s of c.lines) R.push(row('Датчики', `Линия, ${lineName(s)}`, gp(s.pin), '', x => lineClean(x, x.cfg.lines.find(q => q.id === s.id)), 'Число, которое вернёт read_u16()'));
    sim.rng_.forEach((r, i) => R.push(row('Датчики', rangerName(sim.cfg, sim.cfg.rangers[i]), r.type === 'us' ? (r.trig === null && r.echo === null ? gp(null) : `${gp(r.trig)}, ${gp(r.echo)}`) : gp(r.pin), 'см', x => { const d = x.truthDist(i); return d > 400 ? 'пусто' : num(d, 1); }, 'Настоящее расстояние до ближайшего предмета перед датчиком')));
    if (c.imu) R.push(row('Датчики', 'BNO055, курс', 'I²C 0x29', '°', x => num(((x.phys.th * DEG) % 360 + 360) % 360, 1)));
    for (const [k, n, a, b] of [['l', 'левый', 2, 3], ['r', 'правый', 6, 7]]) R.push(row('Колёса', `Энкодер, ${n}`, `GP${a}, GP${b}`, 'отсч.', x => Math.round((k === 'l' ? x.phys.fl : x.phys.fr) / 2 / Math.PI * CPR), 'Накопленный поворот колеса с начала прогона'));
    for (const [k, n, a, b] of [['mL', 'левый', 10, 11], ['mR', 'правый', 14, 15]]) R.push(row('Колёса', `Мотор, ${n}`, `GP${a}, GP${b}`, '%', x => { const m = x[k]; return !m ? 0 : m.d === 0 ? (m.br > 0.5 ? 'тормоз' : 'выбег') : num(m.d * 100); }, 'Тяга: доля напряжения батареи со знаком'));
    R.push(row('Колёса', 'Скорость колёс', '', 'мм/с', x => `${num(x.phys.wl * WHEEL_R)} и ${num(x.phys.wr * WHEEL_R)}`)); R.push(row('Робот', 'Скорость', '', 'мм/с', x => num(x.speed))); R.push(row('Робот', 'Место на поле', '', 'мм', x => `${num(x.phys.x)}; ${num(x.phys.y)}`)); R.push(row('Робот', 'Угол', '', '°', x => num(x.phys.th * DEG, 1), 'По часовой стрелке от направления вправо')); R.push(row('Робот', 'Пройдено', '', 'мм', x => num(x.stat.dist)));
    R.push(row('Питание', 'Батарея', '', 'В', x => num(x.vbat, 2))); R.push(row('Питание', 'Ток моторов', '', 'А', x => num(x.amps || 0, 2))); if (c.grip === 'lift') R.push(row('Робот', 'Подъёмник', 'GP20', 'мм', x => num(x.body.lift.h), 'Высота клешни над нижним положением: 45° — 0 мм, 135° — 60 мм'), row('Робот', 'Клешня', 'GP21', 'мм', x => x.phys.load ? `груз, ${num(x.body.lift.gap)}` : num(x.body.lift.gap), 'Расстояние между пальцами: 45° — 70 мм, 135° — 30 мм')); else if (c.grip !== 'none') R.push(row('Робот', 'Серва хвата', `GP${c.servoPin}`, '°', x => x.servo.on ? num(x.servo.ang) : 'нет сигнала', 'По шкале 0–225°: 60° — рамка вверху, 135° — внизу'));
    this.table(R, ['Датчики', 'Колёса', 'Робот', 'Питание']);
  }
  armRows(row, sim) {
    const R = ['Плечо', 'Локоть', 'Подъём', 'Поворот захвата'].map((n, i) => row('Сервы', n, `GP${ARM.pins[i]}`, '°', x => x.j[i].on || x.j[i].v ? num(x.j[i].ang, 1) : `${num(x.j[i].ang, 1)}, нет сигнала`, 'Настоящий угол сервы. Пока она едет, он отстаёт от команды')); R.push(row('Инструмент', 'Место X; Y', '', 'мм', x => `${num(x.tl[0], 1)}; ${num(x.tl[1], 1)}`, 'Координаты операционного поля, если лист лежит ровно'), row('Инструмент', 'Высота', '', 'мм', x => num(x.tz, 1)), row('Инструмент', 'Скорость', '', 'мм/с', x => num(x.tv)));
    if (!sim.pen) R.push(row('Инструмент', 'Электромагнит', `GP${ARM.mag}`, '', x => x.magnet ? x.held ? 'держит шашку' : 'включён' : 'выключен')); if (sim.scene.ohm) R.push(row('Поле', 'Порт А', `GP${ARM.ohm}`, 'В', x => num(x.scene.ohm.rx / (x.scene.ohm.rx + x.scene.ohm.rk) * 3.3, 2))); R.push(row('Поле', 'Устройство в зонах 1 и 2', '', '', x => x.home ? 'да' : 'нет'), row('Поле', 'Лист сдвинут', '', '', x => `${num(x.sheet.dx, 1)}; ${num(x.sheet.dy, 1)} мм, ${num(x.sheet.a * DEG, 1)}°`)); return R;
  }
  table(R, groups) {
    clear(this.el); this.slip = null; this.rows = []; const by = {}; for (const r of R) (by[r.g] = by[r.g] || []).push(r); for (const g of groups) { const t = h('table', h('caption', g)); for (const r of by[g] || []) { const v = h('td.val'); t.append(h('tr', { title: r.title }, h('th', { scope: 'row' }, r.name, r.pin && h('small', r.pin)), v, h('td.unit', r.unit))); this.rows.push([r, v]); } if (g === 'Колёса') { this.slip = h('td.val'); t.append(h('tr', { title: 'Колесо крутится быстрее, чем едет робот: слишком резкий старт или упор в предмет' }, h('th', { scope: 'row' }, 'Пробуксовка'), this.slip, h('td.unit', 'с'))); } this.el.append(t); }
  }
  update(sim) { if (this.sim !== sim) { this.sim = sim; this.build(sim); } for (const [r, v] of this.rows) setText(v, String(r.f(sim))); if (this.slip) setText(this.slip, num(sim.stat.slipT / 1000, 1)); if (this.slip) this.slip.classList.toggle('bad', !!sim.phys.slip); }
}

// ---------- запись каналов
const N = 6000; // 60 с по 10 мс
export const STRIPS = [
  { id: 'line', c: 'Линия', t: 'Датчики линии', u: '', min: 0, max: 65535, ch: sim => sim.cfg.lines.map((s, i) => [lineName(s), x => lineClean(x, x.cfg.lines[i])]) },
  { id: 'pow', c: 'Тяга', t: 'Тяга моторов', u: '%', min: -100, max: 100, ch: () => [['левый', x => (x.mL ? x.mL.d : 0) * 100], ['правый', x => (x.mR ? x.mR.d : 0) * 100]] },
  { id: 'spd', c: 'Скорость', t: 'Скорость колёс', u: 'мм/с', min: -420, max: 420, ch: () => [['левое', x => x.phys.wl * WHEEL_R], ['правое', x => x.phys.wr * WHEEL_R]] },
  { id: 'dist', c: 'Расстояние', t: 'Измеренное расстояние', u: 'см', min: 0, max: 100, ch: sim => sim.rng_.map((r, i) => [sim.rng_.some(q => q !== r && q.type === r.type) ? rangerName(sim.cfg, sim.cfg.rangers[i]) : r.type === 'us' ? 'HC-SR04' : 'Sharp', x => { const v = x.rng_[i].last; return v === null || v === undefined || v > 400 ? NaN : v; }]) },
  { id: 'head', c: 'Угол', t: 'Угол робота', u: '°', auto: true, ch: () => [['угол', x => x.phys.th * DEG]] },
  { id: 'plot', c: 'Плоттер', t: 'Плоттер: числа из print', u: '', auto: true, ch: () => [] },
];
export class Recorder {
  constructor() { this.plot = []; this.names = []; this.buf = ''; }
  attach(sim) { this.sim = sim; this.n = 0; this.t = new Float64Array(N); this.str = STRIPS.map(s => ({ s, ch: s.ch(sim).map(([n, f]) => ({ n, f, d: new Float32Array(N) })) })); this.plot = []; this.names = []; this.buf = ''; sim.hooks.push(() => this.tick()); this.edges = []; this.pwm = {}; sim.cap = (p, v, t) => { this.edges.push([t, p, v]); if (this.edges.length > 24000) this.edges.splice(0, 8000); }; }
  tick() { const i = this.n % N, sim = this.sim; this.t[i] = sim.t / 1e6; for (const s of this.str) for (const c of s.ch) c.d[i] = c.f(sim); this.n++; }
  text(s) { // строки программы → плоттер
    this.buf += s; const L = this.buf.split('\n'); this.buf = L.pop(); if (this.buf.length > 400) this.buf = ''; for (const l of L) { const v = [], nm = []; const parts = l.trim().split(/[\s,;]+/).filter(Boolean); let ok = parts.length > 0 && parts.length < 13, name = ''; for (const p of parts) { const m = p.match(/^(?:([A-Za-zА-Яа-я_]\w*)[:=])?(-?\d+(?:\.\d+)?(?:e-?\d+)?)$/i); if (m) { nm.push(m[1] || name || String(v.length + 1)); v.push(+m[2]); name = ''; } else if (/^[A-Za-zА-Яа-я_][\wА-Яа-я]*[:=]?$/.test(p)) name = p.replace(/[:=]$/, ''); else ok = false; } if (ok && v.length) { this.plot.push([this.sim.t / 1e6, ...v]); if (nm.length >= this.names.length) this.names = nm; if (this.plot.length > 6000) this.plot.splice(0, 2000); } }
  }
  csv() { const head = ['время, с'], cs = []; for (const s of this.str) for (const c of s.ch) { head.push(`${s.s.t} ${c.n}${s.s.u ? ', ' + s.s.u : ''}`); cs.push(c); } const out = [head.join(';')], a = Math.max(0, this.n - N); for (let k = a; k < this.n; k++) { const i = k % N; out.push([this.t[i].toFixed(2), ...cs.map(c => Number.isNaN(c.d[i]) ? '' : +c.d[i].toFixed(2))].join(';').replace(/\./g, ',')); } return '\ufeff' + out.join('\r\n'); }
}
const SER = ['--s1', '--s2', '--s3', '--s4', '--s5', '--s6'];
export class Charts {
  constructor(rec) {
    this.rec = rec; this.on = new Set(db.get('strips', ['line', 'spd', 'dist'])); this.win = db.get('chartWin', 10); this.back = 0; this.hover = null; this.cv = h('canvas', { role: 'img', 'aria-label': 'Графики показаний' }); this.c = this.cv.getContext('2d'); this.box = h('div.plot', this.cv);
    const chk = STRIPS.map(s => { const i = h('input', { type: 'checkbox', checked: this.on.has(s.id), onchange: () => { i.checked ? this.on.add(s.id) : this.on.delete(s.id); db.set('strips', [...this.on]); } }); return h('label.chk', { title: s.t }, i, h('span', s.c)); });
    const sel = h('select', { 'aria-label': 'Длина окна', onchange: () => { this.win = +sel.value; db.set('chartWin', this.win); } }, [2, 5, 10, 30, 60].map(v => h('option', { value: v, selected: v === this.win }, `${v} с`))); this.el = h('div.charts', h('div.bar', chk, h('span.sp'), sel, btn('CSV', () => saveFile('buba-data.csv', rec.csv(), 'text/csv'), { icon: 'save', title: 'Сохранить последние 60 секунд таблицей' })), this.box);
    this.cv.addEventListener('pointermove', e => { const r = this.cv.getBoundingClientRect(); this.hover = e.clientX - r.left; }); this.cv.addEventListener('pointerleave', () => { this.hover = null; });
  }
  update() {
    const r = this.box.getBoundingClientRect(); if (r.width < 20) return; const d = Math.min(2, devicePixelRatio || 1), list = STRIPS.filter(s => this.on.has(s.id)), W = r.width; const H = Math.max(r.height, list.length * 74); if (this.cv.width !== Math.round(W * d) || this.cv.height !== Math.round(H * d)) { this.cv.width = Math.round(W * d); this.cv.height = Math.round(H * d); this.cv.style.height = H + 'px'; }
    const c = this.c, R = this.rec; c.setTransform(d, 0, 0, d, 0, 0); c.clearRect(0, 0, W, H); if (!R.sim) return; if (!list.length) { c.fillStyle = css('--ink-2'); c.font = '14px Onest'; c.fillText('Отметь выше, что показать.', 12, 26); return; }
    const t1 = Math.max(R.sim.t / 1e6, this.win), t0 = t1 - this.win, L = 50, X = t => L + (t - t0) / this.win * (W - L - 10), hh = H / list.length; const n0 = Math.max(0, R.n - N, R.n - Math.ceil(this.win * 100) - 2); const ink = css('--ink-2'), ln = css('--line'); const ht = this.hover !== null && this.hover > L ? t0 + (this.hover - L) / (W - L - 10) * this.win : null;
    list.forEach((s, k) => {
      const y0 = k * hh + 20, y1 = (k + 1) * hh - 6; let ser; if (s.id === 'plot') ser = R.names.map((n, i) => ({ n, pts: R.plot.filter(p => p[0] >= t0 && p[i + 1] !== undefined).map(p => [p[0], p[i + 1]]) })); else ser = R.str.find(q => q.s === s).ch.map(ch => { const pts = []; for (let i = n0; i < R.n; i++) { const v = ch.d[i % N], t = R.t[i % N]; if (t >= t0) pts.push([t, v]); } return { n: ch.n, pts }; });
      let lo = s.min, hi = s.max; if (s.auto) { lo = Infinity; hi = -Infinity; for (const q of ser) for (const p of q.pts) if (p[1] === p[1]) { if (p[1] < lo) lo = p[1]; if (p[1] > hi) hi = p[1]; } if (lo === Infinity) { lo = 0; hi = 1; } if (hi - lo < 1e-6) { lo -= 1; hi += 1; } const m = (hi - lo) * 0.08; lo -= m; hi += m; } const Y = v => y1 - (v - lo) / (hi - lo) * (y1 - y0);
      c.strokeStyle = ln; c.lineWidth = 1; c.beginPath(); for (const v of lo < 0 && hi > 0 ? [lo, 0, hi] : [lo, hi]) { c.moveTo(L, Math.round(Y(v)) + 0.5); c.lineTo(W - 10, Math.round(Y(v)) + 0.5); } c.stroke(); c.fillStyle = ink; c.font = '11px JetBrains Mono'; c.textAlign = 'right'; c.textBaseline = 'middle'; const lab = v => Math.abs(v) >= 10000 ? num(v / 1000) + 'к' : num(v, hi - lo < 5 ? 2 : 0); c.fillText(lab(hi), L - 6, y0 + 4); c.fillText(lab(lo), L - 6, y1 - 4);
      c.textAlign = 'left'; c.font = '600 12px Onest'; c.fillStyle = css('--ink'); c.textBaseline = 'alphabetic'; c.fillText(s.t + (s.u ? `, ${s.u}` : ''), L, y0 - 7); let lx = L + c.measureText(s.t + (s.u ? `, ${s.u}` : '')).width + 14; c.save(); c.beginPath(); c.rect(L, y0 - 2, W - L - 10, y1 - y0 + 4); c.clip();
      ser.forEach((q, i) => { c.strokeStyle = css(SER[i % 6]); c.lineWidth = 1.8; c.beginPath(); let pen = false; for (const [t, v] of q.pts) { if (v !== v) { pen = false; continue; } pen ? c.lineTo(X(t), Y(v)) : c.moveTo(X(t), Y(v)); pen = true; } c.stroke(); }); c.restore();
      c.font = '12px Onest'; ser.forEach((q, i) => { let v = q.pts.length ? q.pts[q.pts.length - 1][1] : NaN; if (ht !== null) { let b = 1e9; for (const p of q.pts) if (Math.abs(p[0] - ht) < b) { b = Math.abs(p[0] - ht); v = p[1]; } } const tx = `${q.n} ${v === v ? num(v, Math.abs(v) < 10 ? 2 : 0) : '—'}`; c.fillStyle = css(SER[i % 6]); c.fillRect(lx, y0 - 15, 9, 9); c.fillStyle = css('--ink'); c.fillText(tx, lx + 13, y0 - 7); lx += c.measureText(tx).width + 28; }); if (s.id === 'plot' && !ser.length) { c.fillStyle = ink; c.fillText('Напечатай числа через пробел или так: err:12 u:-30', L + 6, (y0 + y1) / 2); }
      if (ht !== null) { c.strokeStyle = ink; c.lineWidth = 1; c.beginPath(); c.moveTo(X(ht), y0); c.lineTo(X(ht), y1); c.stroke(); }
    });
    if (ht !== null) { c.fillStyle = ink; c.font = '11px JetBrains Mono'; c.textAlign = 'right'; c.fillText(`${num(ht, 2)} с`, W - 12, 12); }
  }
}

// ---------- осциллограф (логические уровни)
const SCOPE = [['Моторы', [10, 11, 14, 15]], ['Энкодеры', [2, 3, 6, 7]], ['Дальномер', [8, 9]], ['Кнопки', [12, 13]], ['Серва', [20]]];
const DIV = [20, 50, 100, 200, 500, 1000, 2000, 5000, 10000, 20000, 50000, 100000];
export class Scope {
  constructor(rec) {
    this.rec = rec; this.grp = db.get('scopeG', 0); this.div = db.get('scopeD', 6); this.off = 0; this.freeze = null; this.cv = h('canvas', { role: 'img', 'aria-label': 'Осциллограф' }); this.c = this.cv.getContext('2d'); this.box = h('div.plot', this.cv); this.info = h('span.scopeinfo');
    const g = h('select', { 'aria-label': 'Сигналы', onchange: () => { this.grp = +g.value; db.set('scopeG', this.grp); } }, SCOPE.map((s, i) => h('option', { value: i, selected: i === this.grp }, `${s[0]}: GP${s[1].join(', ')}`))); const lab = () => { const v = DIV[this.div]; return v < 1000 ? `${v} мкс/дел` : `${v / 1000} мс/дел`; }; const dl = h('span.div', lab()); const ch = k => () => { this.div = Math.max(0, Math.min(DIV.length - 1, this.div + k)); db.set('scopeD', this.div); dl.textContent = lab(); }; const hold = btn('Стоп-кадр', () => { this.freeze = this.freeze === null ? this.t1 ?? this.rec.sim.t : null; this.off = 0; hold.setAttribute('aria-pressed', this.freeze !== null); }, { pressed: 'false' });
    this.el = h('div.charts', h('div.bar', g, btn('−', ch(1), { title: 'Больше времени на экране' }), dl, btn('+', ch(-1), { title: 'Растянуть' }), hold, h('span.sp'), this.info), this.box); let drag = null; this.cv.addEventListener('pointerdown', e => { drag = e.clientX; this.cv.setPointerCapture(e.pointerId); if (this.freeze === null) hold.click(); }); this.cv.addEventListener('pointermove', e => { const r = this.cv.getBoundingClientRect(); this.hx = e.clientX - r.left; if (drag !== null) { this.off += (e.clientX - drag) / r.width * DIV[this.div] * 10; this.off = Math.max(0, this.off); drag = e.clientX; } }); this.cv.addEventListener('pointerup', () => { drag = null; }); this.cv.addEventListener('pointerleave', () => { this.hx = null; });
  }
  update() {
    const r = this.box.getBoundingClientRect(); if (r.width < 20) return; const d = Math.min(2, devicePixelRatio || 1), W = r.width, pins = SCOPE[this.grp][1], H = Math.max(r.height, pins.length * 46 + 10); if (this.cv.width !== Math.round(W * d) || this.cv.height !== Math.round(H * d)) { this.cv.width = Math.round(W * d); this.cv.height = Math.round(H * d); this.cv.style.height = H + 'px'; }
    const c = this.c, sim = this.rec.sim; c.setTransform(d, 0, 0, d, 0, 0); c.clearRect(0, 0, W, H); if (!sim) return; const span = DIV[this.div] * 10; const E = this.rec.edges; let t1 = (this.freeze ?? sim.t) - this.off; if (this.freeze === null) { const us = sim.rng_.find(q => q.type === 'us'), tp = this.grp === 2 && us ? us.trig : pins[0]; let hit = false; for (let i = E.length - 1; i >= 0 && !hit; i--) { const e = E[i]; if (e[0] < sim.t - 3e6 - span) break; if (e[1] === tp && e[2] === 1 && e[0] <= sim.t - 0.85 * span) { t1 = e[0] + 0.85 * span; hit = true; } } const P = sim.pins[tp]; if (!hit && P.mode === 'pwm' && P.freq) { const per = 1e6 / P.freq; t1 = Math.floor(sim.t / per) * per; } } const t0 = t1 - span; if (this.freeze === null) this.t1 = t1; const L = 54, PW = W - L - 8, X = t => L + (t - t0) / span * PW, hh = H / pins.length; c.strokeStyle = css('--line'); c.lineWidth = 1; c.beginPath(); for (let i = 0; i <= 10; i++) { const x = Math.round(L + PW * i / 10) + 0.5; c.moveTo(x, 4); c.lineTo(x, H - 4); } c.stroke(); const meas = [];
    pins.forEach((p, k) => {
      const yb = (k + 1) * hh - 12, yt = k * hh + 14; c.fillStyle = css('--ink'); c.font = '700 12px JetBrains Mono'; c.textAlign = 'left'; c.fillText('GP' + p, 4, (yb + yt) / 2 + 4); let v = null; for (let i = E.length - 1; i >= 0; i--) if (E[i][1] === p && E[i][0] <= t0) { v = E[i][2]; break; } if (v === null) { const st = sim.pins[p]; v = E.some(e => e[1] === p) ? 0 : st.mode === 'pwm' ? { f: st.freq, d: st.duty } : sim.ext[p] ?? (st.mode === 'out' ? st.out : 0); }
      const seg = []; let a = t0; for (const e of E) if (e[1] === p && e[0] > t0 && e[0] < t1) { seg.push([a, e[0], v]); a = e[0]; v = e[2]; } seg.push([a, t1, v]); c.strokeStyle = css(SER[k % 4]); c.lineWidth = 1.7; c.beginPath(); let y = null; const to = (t, l) => { const x = X(t), q = l ? yt : yb; if (y === null) c.moveTo(x, q); else if (q !== y) { c.lineTo(x, y); c.lineTo(x, q); } else c.lineTo(x, q); y = q; };
      for (const [q0, q1, s] of seg) { if (s && typeof s === 'object') { const per = 1e6 / (s.f || 1), on = s.d * per; if (s.d <= 0 || s.d >= 1) { to(q0, s.d >= 1); to(q1, s.d >= 1); } else if (per / span * PW < 3) { c.stroke(); c.save(); c.globalAlpha = 0.25 + 0.6 * s.d; c.fillStyle = css(SER[k % 4]); c.fillRect(X(q0), yt, X(q1) - X(q0), yb - yt); c.restore(); c.beginPath(); y = null; } else for (let n = Math.floor(q0 / per); n * per < q1; n++) { const u = n * per; if (u + on > q0) { to(Math.max(u, q0), 1); to(Math.min(u + on, q1), 1); } if (u + per > q0 && u + on < q1) { to(Math.max(u + on, q0), 0); to(Math.min(u + per, q1), 0); } } if (s.f && s.d > 0) meas[k] = `${s.f >= 1000 ? num(s.f / 1000, s.f % 1000 ? 1 : 0) + ' кГц' : s.f + ' Гц'}, ${num(s.d * 100, 1)} %, импульс ${num(on, on < 100 ? 1 : 0)} мкс`; } else { to(q0, s); to(q1, s); } } c.stroke();
      if (!meas[k]) { const es = E.filter(e => e[1] === p && e[0] <= t1 && typeof e[2] !== 'object'); for (let i = es.length - 1; i > 0; i--) if (!es[i][2] && es[i - 1][2]) { meas[k] = `последний импульс ${num((es[i][0] - es[i - 1][0]) / (es[i][0] - es[i - 1][0] > 5000 ? 1000 : 1), 1)} ${es[i][0] - es[i - 1][0] > 5000 ? 'мс' : 'мкс'}`; break; } } if (meas[k] || sim.wire[p]) { c.font = '11px Onest'; c.fillStyle = css('--ink-2'); c.textAlign = 'right'; c.fillText([sim.wire[p], meas[k]].filter(Boolean).join('; '), W - 12, yt - 3); }
    });
    if (this.hx > L) { c.strokeStyle = css('--ink-2'); c.beginPath(); c.moveTo(this.hx, 2); c.lineTo(this.hx, H - 2); c.stroke(); const dt = (t1 - (t0 + (this.hx - L) / PW * span)); setText(this.info, `от правого края ${dt >= 1000 ? num(dt / 1000, 2) + ' мс' : num(dt, 0) + ' мкс'}`); } else setText(this.info, '');
  }
}

// ---------- переменные
export class Vars {
  constructor() { this.body = h('tbody'); this.empty = h('p.muted', 'Здесь появятся переменные программы. Щёлкни по номеру строки, чтобы поставить точку остановки, и запусти программу.'); this.el = h('div.vars', this.empty, h('table', h('thead', h('tr', h('th', 'Имя'), h('th', 'Значение'), h('th', 'Тип'))), this.body)); this.old = {}; }
  update(ses, force) {
    if (!ses) return; let v; try { v = ses.vm.vars(); } catch { return; } if (!v.length && ses.vm.halted) return; this.empty.hidden = v.length > 0; this.el.lastChild.hidden = !v.length; const seen = new Set(); let k = 0; const rows = this.body.children; for (const q of v) { const key = q.k + q.n; if (seen.has(key)) continue; seen.add(key); let r = rows[k++]; if (!r) { r = h('tr', h('th', { scope: 'row' }), h('td'), h('td')); this.body.append(r); } setText(r.children[0], q.n); setText(r.children[1], q.v); setText(r.children[2], q.t); r.classList.toggle('loc', q.k === 'local'); r.classList.toggle('chg', this.old[key] !== undefined && this.old[key] !== q.v && !!force); this.old[key] = q.v; } while (rows.length > k) rows[rows.length - 1].remove();
  }
  reset() { this.old = {}; clear(this.body); this.empty.hidden = false; this.el.lastChild.hidden = true; }
}
