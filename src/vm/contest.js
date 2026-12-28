// Запуск программы на тестах: ввод из текста, вывод в текст, без робота. Как в тестирующей системе.
import { VM } from './vm.js';
import { installRuntime } from './pyrt.js';
import { FP } from './pyobj.js';
import { PYLIB } from './pylib.js';
import { compileCpp, BIG } from './cgen.js';
import { CError } from './cparse.js';
import { STD } from './cstd.js';

export const LIMIT = { py: 14, cpp: 30 }; // секунды времени модели: около 5 млн проходов простого цикла в Python и 20 млн в C++
const lines = s => { const a = s.replace(/\r/g, '').split('\n'); if (a[a.length - 1] === '') a.pop(); return a; };
class Run {
  constructor(lang, code, input) {
    this.out = ''; this.err = []; this.lang = lang; this.lim = LIMIT[lang] * 1e6; this.res = null; this.ops = 0; const sim = { nextT: Infinity, t: 0, sync() {}, notice() {}, pins: Array.from({ length: 29 }, () => ({ mode: null })), at() {}, rand: Math.random }; const vm = this.vm = new VM(sim, (s, k = 'out') => { if (k === 'out') { this.out += s; if (this.out.length > 4e6) this.over = true; } else this.err.push([k, s]); }); sim.vm = vm; vm.contest = true; vm.maxDepth = 950;
    FP.dbl = true; try { installRuntime(vm); vm.stdin = lines(input); vm.eof = true; if (lang === 'py') { for (const k in PYLIB) vm.files.set(k, PYLIB[k]); vm.files.set('main.py', code); vm.start('main.py'); } else this.cpp(code, input); } finally { FP.dbl = false; }
  }
  cpp(code, input) { const vm = this.vm; let p; try { p = compileCpp(code, 'main.cpp', { std: true }); } catch (e) { if (!(e instanceof CError)) throw e; vm.lang = 'cpp'; vm.halted = true; vm.exitReason = 'error'; vm.error = { type: 'SyntaxError', msg: e.message, line: e.line, file: 'main.cpp', hint: e.hint }; this.err.push(['err', `Ошибка компиляции, строка ${e.line}: ${e.message}\n`]); if (e.hint) this.err.push(['hint', 'Подсказка: ' + e.hint + '\n']); return; } for (const w of p.warn) this.err.push(['warn', `Предупреждение, строка ${w.l}: ${w.m}\n`]); p.newIo = STD.newIo; vm.startCpp(p); vm.cio.in = { s: input.replace(/\r/g, ''), i: 0, ok: true }; }
  // поработать не дольше ms миллисекунд; true — программа закончилась
  step(ms = 12) { const vm = this.vm, end = Date.now() + ms; FP.dbl = true; BIG.lost = !!this.big; try { while (!vm.halted && !this.over && vm.t < this.lim && Date.now() < end) vm.run(vm.t + 20000); } finally { FP.dbl = false; this.big = BIG.lost; BIG.lost = false; } if (vm.halted || this.over || vm.t >= this.lim) { const e = vm.error; const x = e && e.type !== 'SystemExit'; this.res = { big: this.big, out: this.out, err: this.err, line: x ? e.line : 0, msg: x ? (e.type === 'SyntaxError' ? '' : e.type + ': ') + e.msg : '', hint: x ? e.hint : '', t: vm.t / 1e6, st: x ? (e.type === 'SyntaxError' ? 'CE' : 'RE') : this.over ? 'OL' : vm.halted ? 'OK' : 'TL' }; return true; } return false; }
}
export function runOnce(lang, code, input) { const r = new Run(lang, code, input); while (!r.step(1000)); return r.res; }
// Сравнение по словам; числа — с погрешностью, если она разрешена условием.
export function same(a, b, eps = 0) { const x = a.trim().split(/\s+/), y = b.trim().split(/\s+/); if (x.length !== y.length) return false; return x.every((v, i) => v === y[i] || (eps && v !== '' && Number.isFinite(+v) && Math.abs(+v - +y[i]) <= eps * Math.max(1, Math.abs(+y[i])))); }
const rows = s => s.split('\n').filter(x => x.trim()).length;
// lines — условие требует разбить ответ на строки, поэтому число непустых строк тоже важно
const verdict = (r, t, p) => r.st === 'OK' ? (same(r.out, t.out, p.eps) && (!p.lines || rows(r.out) === rows(t.out)) ? 'OK' : 'WA') : r.st;
export function judgeSync(p, lang, code) { const T = p.tests(); return T.map(t => { const r = runOnce(lang, code, t.in); return { v: verdict(r, t, p), r, t }; }); }
// Проверка в браузере: по кусочку, чтобы страница не замирала. Возвращает функцию остановки.
export function judge(p, lang, code, { progress, done }) {
  const T = p.tests(), out = []; let k = 0, r = null, dead = false; const tick = () => { if (dead) return; const end = Date.now() + 14; while (Date.now() < end) { if (!r) { if (k === T.length) { done(out); return; } r = new Run(lang, code, T[k].in); } if (r.step(Math.max(2, end - Date.now()))) { const v = verdict(r.res, T[k], p); out.push({ v, r: r.res, t: T[k] }); r = null; k++; if (progress) progress(k, T.length, v); if (v === 'CE') { done(out); return; } } } setTimeout(tick, 0); }; setTimeout(tick, 0); return () => { dead = true; };
}
export function start(lang, code, input, done) { let dead = false; const r = new Run(lang, code, input); const tick = () => { if (dead) return; if (r.step(14)) done(r.res); else setTimeout(tick, 0); }; setTimeout(tick, 0); return () => { dead = true; }; }
export const VERDICT = { OK: 'верно', WA: 'неверный ответ', TL: 'слишком долго', RE: 'ошибка при работе', CE: 'ошибка в тексте программы', OL: 'слишком много вывода' };
