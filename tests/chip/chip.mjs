// Двойник: настоящая прошивка (MicroPython или собранный C++) на эмуляторе чипа RP2040, вокруг неё та же модель робота.
// Нужны rp2040js (https://github.com/wokwi/rp2040js, папка с dist и demo/bootrom.ts), прошивка MicroPython для Pico и пакет littlefs.
import fs from 'node:fs'; import path from 'node:path'; import { createRequire } from 'node:module'; import { fileURLToPath } from 'node:url';
import { Sim } from '../../src/sim/board.js'; import { ArmSim } from '../../src/sim/arm.js'; import { Judge } from '../../src/sim/judge.js'; import { getField, taskScene } from '../../src/content/runner.js'; import { makeConfig } from '../../src/sim/robot.js';
const HERE = path.dirname(fileURLToPath(import.meta.url)), cfgF = path.join(HERE, 'paths.json'), P = fs.existsSync(cfgF) ? JSON.parse(fs.readFileSync(cfgF)) : {}; // пути можно записать в tests/chip/paths.json, файл не попадает в git
const RP = process.env.RP2040JS || P.rp2040js || '', UPY = process.env.UPY_UF2 || P.micropython || '', LFS = process.env.LITTLEFS || P.littlefs || '';
export const ready = () => [RP, UPY, LFS].every(f => fs.existsSync(f));
const { RP2040, USBCDC } = await import(path.join(RP, 'dist/esm/index.js')); const { SimulationClock } = await import(path.join(RP, 'dist/esm/clock/simulation-clock.js'));
const bootrom = Uint32Array.from(fs.readFileSync(path.join(RP, 'demo/bootrom.ts'), 'utf8').match(/0x[0-9a-f]{8}/g).map(Number));
export function uf2(file, flash) { const b = fs.readFileSync(file); for (let o = 0; o + 512 <= b.length; o += 512) { if (b.readUInt32LE(o) !== 0x0a324655) continue; const a = b.readUInt32LE(o + 12) - 0x10000000, n = b.readUInt32LE(o + 16); if (a >= 0 && a + n < flash.length) flash.set(b.subarray(o + 32, o + 32 + n), a); } }
async function writeFs(files, flash) { // LittleFS с файлами ученика
  const mk = createRequire(path.join(LFS, 'package.json'))(LFS), create = mk.default || mk, BS = 4096, BC = 352, buf = new Uint8Array(BS * BC).fill(0xff), lfs = await create({ wasmBinary: fs.readFileSync(path.join(LFS, 'dist/littlefs.wasm')) });
  const rd = lfs.addFunction((c, b, o, p, n) => { lfs.HEAPU8.set(buf.subarray(b * BS + o, b * BS + o + n), p); return 0; }, 'iiiiii'), wr = lfs.addFunction((c, b, o, p, n) => { buf.set(lfs.HEAPU8.subarray(p, p + n), b * BS + o); return 0; }, 'iiiiii'), er = lfs.addFunction((c, b) => { buf.fill(0xff, b * BS, b * BS + BS); return 0; }, 'iii'), sy = lfs.addFunction(() => 0, 'ii');
  const cfg = lfs._new_lfs_config(rd, wr, er, sy, BC, BS), L = lfs._new_lfs(); lfs._lfs_format(L, cfg); lfs._lfs_mount(L, cfg); const w = lfs.cwrap('lfs_write_file', 'number', ['number', 'string', 'string', 'number']); for (const [n, s] of Object.entries(files)) w(L, n, s, Buffer.byteLength(s)); lfs._lfs_unmount(L); flash.set(buf, 0xa0000);
}
// Загрузчик на плате: ждёт компьютер, сообщает о начале и конце программы выводом GP25.
const BOOT = `import sys, machine
_led = machine.Pin(25, machine.Pin.OUT, value=0)
sys.stdin.read(1)
_f = open('user.py'); _c = compile(_f.read(), 'main.py', 'exec'); _f.close(); del _f
_led(1)
try:
    exec(_c, {'__name__': '__main__'})
except BaseException as e:
    sys.print_exception(e)
_led(0)
`;
const FN = { I2C: 3, PWM: 4, SIO: 5 };
// Запись во флеш: подпрограммы загрузочного ПЗУ заменены короткими заглушками, которые передают свои аргументы сюда
function flashRom(m) {
  const rom = new DataView(m.bootrom.buffer), IO = 0x400f0000, arg = []; const h = a => rom.getUint16(a, true), put = (a, v) => rom.setUint16(a, v, true);
  m.peripherals[(IO >>> 14) << 2] = { readUint32: () => 0, writeUint32(a, v) { arg[a >> 2] = v >>> 0; if (a === 12) m.flash.fill(0xff, arg[0], arg[0] + arg[1]); if (a === 16) for (let i = 0; i < arg[2]; i++) m.flash[arg[0] + i] &= m.readUint8(arg[1] + i); }, writeUint32Atomic(a, v) { this.writeUint32(a, v); } };
  for (let t = h(0x14); h(t); t += 4) { const c = String.fromCharCode(h(t) & 255, h(t) >> 8), f = h(t + 2) & ~1; if (['IF', 'EX', 'FC', 'CX'].includes(c)) put(f, 0x4770); if (c !== 'RE' && c !== 'RP') continue; const o = f & 2 ? 1 : 0, q = c === 'RE' ? 3 : 4; if (o) put(f, 0x46c0); [0x4b02 + 0, 0x6018, 0x6059, 0x609a, 0x6018 | q << 6, 0x4770].forEach((x, i) => put(f + 2 * (o + i), x)); rom.setUint32(f + 2 * o + 12, IO, true); }
}
export class ChipSession {
  constructor({ field, cfg, scene, seed, lang, src, image, ssd }) {
    this.lang = lang; this.src = src; this.image = image; this.ssd = ssd; this.text = ''; this.lines = []; this.sim = new (cfg.arm ? ArmSim : Sim)({ field, cfg, scene, seed }); this.scene = scene; const me = this;
    this.vm = this.sim.vm = { t: 0, halted: false, idle: false, loopOnly: false, error: null, exitReason: '', files: new Map(), queueIrq() {}, stdin: { push(s) { me.send(s + '\r\n'); } } };
    this.sim.onNotice = (s, l) => this.lines.push([l, s]);
  }
  print(s, k = 'out') { if (k === 'out' && this.lang === 'py' && this.vm.halted) { this.tail = (this.tail || '') + s; s = ''; for (let i; (i = this.tail.indexOf('\n')) >= 0 && !this.repl;) { const l = this.tail.slice(0, i + 1); this.tail = this.tail.slice(i + 1); if (l.startsWith('MicroPython v')) this.repl = true; else s += l; } if (!s) return; } if (k === 'out') this.text += s; this.lines.push([k, s]); } // приглашение MicroPython после конца программы к выводу не относится
  send(s) { for (const b of Buffer.from(s)) this.cdc.sendSerialByte(b); }
  async start() {
    const clock = this.clock = new SimulationClock(), m = this.m = new RP2040(clock); m.logger = { debug() {}, info() {}, warn() {}, error() {} }; m.loadBootrom(bootrom); flashRom(m);
    if (this.lang === 'py') { uf2(UPY, m.flash); await writeFs({ 'main.py': BOOT, 'user.py': this.src, ...(this.ssd ? { 'ssd1306.py': this.ssd } : {}) }, m.flash); } else uf2(this.image, m.flash);
    this.wire(); const dec = new TextDecoder(); this.cdc = new USBCDC(m.usbCtrl); let up = false; this.cdc.onDeviceConnected = () => { up = true; }; this.cdc.onSerialData = b => { if (this.began) this.print(dec.decode(b, { stream: true }).replace(/\r\n/g, '\n')); };
    m.core.PC = 0x10000000; this.t0 = 0; this.began = false; let sent = false; for (let n = 0; n < 4000 && !this.began; n++) { this.exec(clock.nanos + 1e6, true); if (up && !sent && n % 50 === 49) { this.send('g'); sent = true; } }
    if (!this.began) throw Error('программа на чипе не запустилась'); return true;
  }
  now() { return (this.clock.nanos - this.t0) / 1000; }
  wire() {
    const { m, sim, clock } = this, g = m.gpio; this.alarm = clock.createAlarm(() => { this.pull(); this.vm.t = this.now(); sim.sync(this.now()); this.arm(); });
    const set0 = sim.setExt.bind(sim); sim.setExt = (n, v) => { set0(n, v); g[n].setInputValue(!!v); }; const at0 = sim.at.bind(sim); sim.at = (t, f) => { const e = at0(t, f); if (this.began && !this.busy && sim.nextT < this.due) this.arm(); return e; };
    for (let n = 0; n < 30; n++) { g[n].addListener(v => { if (n === 4 || n === 5) this.probe(n, v); if (v > 1) return; if (g[n].functionSelect !== FN.PWM) g[n].setInputValue(v === 1); if (n === 25) { if (v === 1 && !this.began) this.begin(); else if (v === 0 && this.began && !this.vm.halted) this.halt(); } if (n === 22) this.rgb(v); if (this.began && sim.rng_ && sim.rng_.some(r => r.trig === n)) { const p = sim.pins[n]; p.mode = 'out'; p.out = 1 - v; sim.t = Math.max(sim.t, sim.t); sim.pinWrite(n, v, this.now()); this.arm(); } }); }
    m.adc.onADCRead = ch => { m.adc.currentChannel = ch; m.adc.channelValues[ch] = this.began ? sim.adcRead(ch === 4 ? 'T' : 26 + ch, this.now()) >> 4 : 0; m.adc.sampleAlarm.schedule(2000); };
    const later = (ns, f) => clock.createAlarm(f).schedule(ns);
    m.i2c.forEach((b, k) => { let a = 0, w = null, rd = false; const bit = () => 1e9 * (b.sclHighPeriod + b.sclLowPeriod + 8) / 125e6; const pins = () => { const p = k ? [[2, 3], [6, 7], [10, 11], [14, 15], [18, 19], [26, 27]] : [[0, 1], [4, 5], [8, 9], [12, 13], [16, 17], [20, 21]]; const u = p.filter(([d, c]) => g[d].functionSelect === FN.I2C && g[c].functionSelect === FN.I2C)[0] || [-1, -1]; return { da: u[0], cl: u[1] }; }; const dev = () => sim.dev(pins(), a); const flush = () => { if (w && w.length) { const d = dev(); if (d) d.write(Uint8Array.from(w), this.now()); } w = null; };
      b.onStart = () => { flush(); later(bit(), () => b.completeStart()); }; b.onConnect = (ad, mode) => { a = ad; rd = mode === 1; w = rd ? null : []; const d = dev(); let ok = !!d; if (ok && d.busyUntil && this.now() < d.busyUntil) ok = false; later(9 * bit(), () => b.completeConnect(ok)); }; b.onWriteByte = v => { w.push(v); later(9 * bit(), () => b.completeWrite(true)); }; b.onReadByte = () => { const d = dev(), r = d && d.read(1, this.now()); later(9 * bit(), () => b.completeRead(r ? r[0] : 0xff)); }; b.onStop = () => { flush(); b.completeStop(); }; });
    // PIO: сам автомат не моделируем, читаем то, что библиотеки кладут ему в очередь: Adafruit NeoPixel — байты цвета, Servo — длину импульса
    this.servo = {};
    for (const p of m.pio) { p.run = () => {}; for (const q of p.machines) q.writeFIFO = v => { const t = this.now(), n = q.sidesetBase; if (n !== 22) { const us = v * 3 / 125; if (us < 5000) this.servo[n] = us; return; } if (!this.pq || t - this.pq.t > 60) this.pq = { t, b: [] }; this.pq.t = t; this.pq.b.push(v >>> 24); this.pdue = true; }; }
  }
  // Arduino ищет устройства на шине без блока I2C: сама дёргает SDA и SCL; отвечаем, если адрес занят
  probe(n, v) {
    const b = this.bb || (this.bb = { d: 1, c: 1, n: -1, a: 0 }), g = this.m.gpio[4]; if (this.m.gpio[n].functionSelect !== FN.SIO || !this.began) return; const l = v === 0 ? 0 : 1; if (n === 5 || !this.ack) this.m.gpio[n].setInputValue(l === 1); if (n === 4) { if (b.c && b.d && !l) { b.n = 0; b.a = 0; } else if (b.c && !b.d && l) b.n = -1; b.d = l; return; }
    if (l && !b.c && b.n >= 0 && b.n < 8) { b.a = b.a << 1 | b.d; b.n++; } else if (!l && b.c) { if (b.n === 8) { b.n = 9; const d = this.sim.dev({ bus: 0, da: 4, cl: 5 }, b.a >> 1); this.ack = !!d && !(d.busyUntil && this.now() < d.busyUntil); g.setInputValue(!this.ack); } else if (b.n === 9) { b.n = -1; this.ack = false; g.setInputValue(true); } } b.c = l;
  }
  rgb(v) { const t = this.now(); if (v === 1) { if (!this.rq || t - this.rq.f > 60) this.rq = { bits: [], f: t }; this.rq.r = t; } else if (this.rq && this.rq.r !== undefined) { this.rq.f = t; this.rq.bits.push(t - this.rq.r > 0.55 ? 1 : 0); this.rdue = true; } }
  leds() {
    const t = this.now(), show = b => { const o = []; for (let i = 0; i + 2 < b.length; i += 3) o.push([b[i + 1], b[i], b[i + 2]]); this.sim.ws2812(22, o.concat(Array(Math.max(0, 8 - o.length)).fill(null))); };
    if (this.rdue && t - this.rq.f > 50) { this.rdue = false; const b = this.rq.bits, o = []; for (let i = 0; i + 7 < b.length; i += 8) o.push(b.slice(i, i + 8).reduce((s, x) => s * 2 + x, 0)); if (o.length >= 3) show(o); this.rq = null; } if (this.pdue && t - this.pq.t > 50) { this.pdue = false; show(this.pq.b); this.pq = null; }
  }
  pull() { // состояние выводов чипа → модель платы
    const { m, sim } = this; this.leds(); for (let n = 0; n < 29; n++) { const g = m.gpio[n], p = sim.pins[n], f = g.functionSelect; if (f === FN.PWM) { const c = m.pwm.channels[(n >> 1) & 7], top = c.timer.top + 1, cc = n & 1 ? c.alarmB.target : c.alarmA.target, on = c.csr & 1, pc = c.csr & 2 ? 2 : 1; p.mode = 'pwm'; p.freq = on ? Math.round(125e6 / (c.timer.prescaler * top * pc)) : 0; p.duty = on ? Math.min(1, cc / top) : 0; } else if ((f === 6 || f === 7) && this.servo[n]) { p.mode = 'pwm'; p.freq = 50; p.duty = this.servo[n] * 50 / 1e6; } else if (f === FN.SIO && g.outputEnable) { p.mode = 'out'; p.out = g.outputValue ? 1 : 0; p.duty = 0; } else { p.mode = f === FN.SIO ? 'in' : null; p.duty = 0; if (sim.ext[n] === null && !(n === 4 && this.ack)) { const u = g.pullupEnabled && !g.pulldownEnabled; if (u !== (g.rawInputValue || false)) g.setInputValue(u); } } }
  }
  arm() { this.due = this.sim.nextT; this.alarm.schedule(Math.max(1, Math.ceil((this.due - this.now()) * 1000))); } // событие может прийтись на доли наносекунды: без округления вверх время не двинется
  begin() { this.began = true; this.t0 = this.clock.nanos; this.sim.ext.forEach((v, n) => { if (v !== null) this.m.gpio[n].setInputValue(!!v); }); this.arm(); }
  halt() { const e = this.text.match(/Traceback[\s\S]*line (\d+)[\s\S]*?\n(\w+)(?:: (.*))?\n/); this.vm.halted = true; if (e) this.vm.error = { type: e[2], msg: e[3], line: +e[1] }; this.pull(); if (this.lang === 'py') this.vm.after = true; }
  exec(end, boot) { const { m, clock } = this, core = m.core; while (clock.nanos < end) { if (core.waiting) { const n = clock.nanosToNextAlarm; clock.tick(n > 0 ? Math.min(n, Math.max(8, end - clock.nanos)) : 8); } else clock.tick(core.executeInstruction() * 8); if (boot && this.began) return; } }
  run(ms) { this.exec(this.clock.nanos + ms * 1e6); this.vm.t = this.now(); this.sim.sync(this.now()); }
}
export async function runChip(t, lang, seed, { src, image, ssd } = {}) {
  const scene = taskScene(t, seed), ses = new ChipSession({ field: getField(scene.field || t.field), cfg: makeConfig(t.preset || 'practicum', t.cfg || {}), scene, seed, lang, src, image, ssd }), judge = new Judge(t, ses, seed); await ses.start(); let g = 0; while (!judge.done && g++ < 4000) ses.run(50); return { ses, judge, res: judge.result };
}
