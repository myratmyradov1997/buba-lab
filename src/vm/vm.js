// Виртуальная машина: исполняет байткод Python и C++, ведёт виртуальное время в микросекундах.
import { ASYNCIO } from './asyncio.js';
import { OP, compilePython } from './pycompile.js';
import { PySyntaxError } from './pyparse.js';
import * as O from './pyobj.js';
const { PyFloat, PyList, PyTuple, PyDict, PySet, PyBytes, PyArray, PyRange, PySlice, PyFunc, PyBound, PyNative, PyClass, PyInst, PyModule, PyIter, PyGen, Cell, PyErr, PyProp, PyStatic, PySuper, NType, PyType, EXC, perr, mkExc, truth } = O;

import { arity } from './arity.js';
// есть в обычном Python, но нет в MicroPython на Pico
const NOUPY = {
  'random.shuffle': 'На плате random.shuffle нет. Перемешать список a: for i in range(len(a) - 1, 0, -1): j = random.randint(0, i); a[i], a[j] = a[j], a[i].', 'random.sample': 'На плате random.sample нет. Выбирай элементы по одному: random.choice(список).', 'random.choices': 'На плате random.choices нет. Используй random.choice(список) в цикле.',
  'math.hypot': 'На плате math.hypot нет. Напиши math.sqrt(x * x + y * y).', 'math.dist': 'На плате math.dist нет. Напиши math.sqrt((x1 - x2) ** 2 + (y1 - y2) ** 2).', 'math.gcd': 'На плате math.gcd нет. Алгоритм Евклида: while b: a, b = b, a % b.',
  'time.monotonic': 'На плате time.monotonic нет. Время в миллисекундах: time.ticks_ms().', 'time.perf_counter': 'На плате time.perf_counter нет. Используй time.ticks_us().',
  'str.zfill': "На плате zfill нет. Нули впереди: '{:03d}'.format(x) или '%03d' % x.", 'str.ljust': "На плате ljust нет. Используй '{:<8}'.format(s).", 'str.rjust': "На плате rjust нет. Используй '{:>8}'.format(s).", 'str.isalnum': 'На плате isalnum нет. Проверь так: s.isalpha() or s.isdigit().', 'str.title': 'На плате title нет.', 'str.capitalize': 'На плате capitalize нет. Напиши s[0].upper() + s[1:].',
  'ADC.read_uv': 'На Pico у АЦП есть только read_u16(). Вольты: adc.read_u16() * 3.3 / 65535.', 'ADC.read': 'На Pico у АЦП есть только read_u16(): от 0 до 65535.', 'PWM.duty': 'На Pico нет duty(). Используй duty_u16(0…65535).',
};
export const BLOCK = Symbol('block');
export const FL = { WAIT: 1, IRQ: 2, STOP: 4, PAUSE: 8, INT: 16, SPLIT: 64 }, PARK = ['f', 'wait', 'irqs', 'irqOff', 'inIrq', 'flags', 't'];

// есть на плате, но в тренажёре не сделано: говорим об этом прямо, чтобы ученик не искал ошибку у себя
const ABSENT = { rp2: 'автоматы PIO', cmath: 'комплексные числа', hashlib: 'хеши', uctypes: 'доступ к памяти', onewire: 'шина 1-Wire', dht: 'датчик DHT', builtins: 'список встроенных функций', 'machine.UART': 'порт UART', 'machine.SPI': 'шина SPI', 'machine.SoftSPI': 'шина SPI', 'machine.I2S': 'звук по I2S', 'machine.mem32': 'доступ к регистрам', 'machine.mem16': 'доступ к регистрам', 'machine.mem8': 'доступ к регистрам', 'machine.bitstream': 'вывод битов', 'machine.deepsleep': 'глубокий сон' };
const absent = n => ABSENT[n] && `На плате ${n} есть (${ABSENT[n]}), а в тренажёре нет. Это не ошибка в программе, но проверить её можно только на роботе.`;
const LIBS = { 'asyncio.py': ASYNCIO, 'uasyncio.py': ASYNCIO }; // модули на Python, которые есть в прошивке
const IOPS = { '+': '__iadd__', '-': '__isub__', '*': '__imul__', '/': '__itruediv__', '//': '__ifloordiv__', '%': '__imod__', '**': '__ipow__', '&': '__iand__', '|': '__ior__', '^': '__ixor__', '<<': '__ilshift__', '>>': '__irshift__' };
export class Frame {
  constructor(code, globals, prev) { this.d = prev ? prev.d + 1 : 0; this.code = code; this.pc = 0; this.stack = []; this.loc = new Array(code.slots.length); this.globals = globals; this.prev = prev; this.blocks = []; this.fn = null; this.onRet = null; this.irq = false; this.root = false; this.gen = null; this.ns = null; this.genMode = null; this.line = 0; this.saved = null; }
}

export class VM {
  // sim: { nextT, sync(t) } — модель робота; out(text) — консоль
  constructor(sim, out) {
    this.sim = sim; this.out = out; this.t = 0; this.f = null; this.flags = 0; this.wait = null; this.irqs = []; this.irqOff = false; this.inIrq = 0;
    this.builtins = new Map(); this.nativeModules = {}; this.modules = new Map(); this.files = new Map(); this.halted = true; this.error = null; this.exitReason = '';
    this.breaks = new Map(); this.step = null; this.dbg = false; this.onPause = null; this.cost = 0.35; this.lang = 'py'; this.syncDepth = 0; this.nOps = 0; this.maxDepth = 60; this.curLine = 0; this.curFile = '';
  }
  // ---------- запуск
  start(mainName = 'main.py') {
    this.core1 = null; this.onCore1 = false; this.stop1 = false; this.dead1 = false; this.f = null; this.wait = null; this.irqs = []; this.irqOff = false; this.inIrq = 0; this.flags = 0; this.modules.clear(); this.halted = false; this.idle = false; this.loopOnly = false; this.error = null; this.exitReason = ''; this.syncDepth = 0;
    const src = this.files.get(mainName); let code;
    try { code = compilePython(src, mainName); } catch (e) { if (!(e instanceof PySyntaxError)) throw e; this.fail({ type: 'SyntaxError', msg: e.message, line: e.line, col: e.col, file: mainName, hint: e.hint }); return false; }
    const g = new Map([['__name__', '__main__']]); this.main = new PyModule('__main__', g); this.modules.set('__main__', this.main); this.f = new Frame(code, g, null); return true;
  }
  fail(err) {
    this.error = err; this.halted = true; this.exitReason = 'error'; this.f = null;
    if (err.type === 'SyntaxError') this.out(`  File "${err.file}", line ${err.line}\n${err.type}: ${err.msg}\n`, 'err');
    else if (this.lang === 'cpp') this.out(`Программа остановлена. Строка ${err.line}: ${err.msg}\n`, 'err');
    else this.out('Traceback (most recent call last):\n' + (err.tb || []).map(x => `  File "${x.file}", line ${x.line}, in ${x.name}\n`).join('') + err.type + (err.msg ? ': ' + err.msg : '') + '\n', 'err');
    if (err.hint) this.out('Подсказка: ' + err.hint + '\n', 'hint');
  }
  interrupt() { if (!this.halted) this.flags |= FL.INT; }
  pause() { if (!this.halted) { this.step = { kind: 'into' }; this.dbg = true; } }
  // остановка бывает на любом из двух ядер (stop1 — на втором), шаги идут по тому же ядру
  get top() { return this.stop1 && this.core1 ? this.core1.f : this.f; }
  resume(kind) { // 'run' | 'into' | 'over' | 'out'
    const t = this.top; let d = 0; for (let f = t; f; f = f.prev) d++; this.step = kind === 'run' ? null : { kind, depth: d, line: t && t.line, f: t, one: !!(this.stop1 && this.core1) }; this.stop1 = false; this.dbg = !!this.step || this.breaks.size > 0; this.flags &= ~FL.PAUSE;
  }
  setBreaks(file, lines) { if (lines.size) this.breaks.set(file, lines); else this.breaks.delete(file); this.dbg = !!this.step || this.breaks.size > 0; }
  onLine(f, line) {
    if (this.syncDepth) return; let stop = false; const b = this.breaks.get(f.code.file); if (b && b.has(line)) stop = true; const s = this.step;
    if (s && !stop) { if (s.one !== undefined && s.one !== this.onCore1) return; if (f.irq || this.inIrq) return; if (s.kind === 'into') stop = true; else { let d = 0; for (let x = f; x; x = x.prev) d++; if (s.kind === 'over' && d <= s.depth) stop = true; if (s.kind === 'out' && d < s.depth) stop = true; } }
    if (stop) { this.step = null; this.dbg = this.breaks.size > 0; this.flags |= FL.PAUSE; if (this.onCore1) this.stop1 = true; else if (this.onPause) this.onPause(f, line); }
  }
  // ---------- ожидание
  sleepUs(us) { if (us <= 0) return null; this.wait = { until: this.t + us, poll: null, result: null }; this.flags |= FL.WAIT; return BLOCK; }
  waitFor(poll, timeoutUs, onTimeout) { const r = poll(); if (r !== undefined) return r; this.wait = { until: this.t + timeoutUs, poll, result: onTimeout }; this.flags |= FL.WAIT; return BLOCK; }
  queueIrq(fn, args, src) { if (src) { if (src.pending >= (src.max || 1)) return; src.pending++; } const c = this.onCore1 ? this.core1 : this; c.irqs.push({ fn, args, src }); c.flags |= FL.IRQ; } // прерывания обслуживает нулевое ядро

  // служебные состояния; true — выйти из run
  service(tEnd) {
    if (this.flags & FL.PAUSE && !this.syncDepth) return true; if (this.flags & FL.SPLIT && !this.syncDepth) { this.flags &= ~FL.SPLIT; return true; }
    if (this.flags & FL.INT && !this.inIrq) { this.flags &= ~FL.INT; if (this.wait) { this.wait = null; this.flags &= ~FL.WAIT; if (this.f) this.f.stack.push(null); } if (this.f) this.raise(mkExc(EXC.KeyboardInterrupt, [])); return false; }
    if (this.flags & FL.IRQ && !this.irqOff && !this.inIrq) {
      const q = this.irqs.shift(); if (!this.irqs.length) this.flags &= ~FL.IRQ; if (q.src) q.src.pending--; const sv = this.wait; this.wait = null; this.flags &= ~FL.WAIT; this.t += 2; this.pushIrq(q, sv); return false;
    }
    if (this.flags & FL.WAIT) {
      const w = this.wait; if (w.poll) { const r = w.poll(); if (r !== undefined) { this.wait = null; this.flags &= ~FL.WAIT; this.f.stack.push(r); return false; } }
      if (this.t >= w.until) { this.wait = null; this.flags &= ~FL.WAIT; this.f.stack.push(typeof w.result === 'function' ? w.result() : w.result); return false; }
      if (this.t >= tEnd) return true; this.t = Math.min(w.until, this.sim.nextT, tEnd); return false;
    }
    return false;
  }
  pushIrq(q, savedWait) {
    this.inIrq++; const prev = this.f; const done = () => { this.inIrq--; if (savedWait) { this.wait = savedWait; this.flags |= FL.WAIT; } };
    if (q.native) { q.native(); done(); return; }
    let fn = q.fn, args = q.args; if (fn instanceof PyBound) { args = [fn.self, ...args]; fn = fn.fn; }
    if (fn instanceof PyFunc) { const f = this.mkFrame(fn, args, null); f.irq = true; f.saved = done; f.src = q.src; f.onRet = () => undefined; f.prev = prev; this.f = f; }
    else if (fn && fn.$cfn) { this.pushC(fn, args); this.f.irq = true; this.f.saved = done; this.f.onRet = () => undefined; }
    else { try { this.callNative(fn, args); if (prev) prev.stack.pop(); } catch (e) { if (!(e instanceof PyErr)) throw e; } done(); }
  }
  callNative(fn, args) { if (fn instanceof PyNative) { this.f.stack.push(fn.fn(this, args, null)); } else throw perr('TypeError', `'${O.typeName(fn)}' object isn't callable`); }

  // ---------- вызовы
  mkFrame(fn, args, kw) {
    const c = fn.code, f = new Frame(c, fn.globals, this.f); f.fn = fn; const n = args.length;
    if (c.simple && !kw && n === c.npos) { for (let i = 0; i < n; i++) f.loc[i] = args[i]; }
    else {
      const need = c.npos; let i = 0; const nm = fn.name;
      const posIdx = []; c.params.forEach((p, k) => { if (p.kind === 'pos') posIdx.push(k); });
      for (; i < n && i < need; i++) f.loc[posIdx[i]] = args[i];
      if (n > need) { if (c.varIdx < 0) throw perr('TypeError', `function takes ${need} positional arguments but ${n} were given`, `Функция ${nm} ждёт аргументов: ${need}, а передано: ${n}.${c.params[0] && c.params[0].name === 'self' ? ' Первый аргумент self Python добавляет сам.' : ''}`); f.loc[c.varIdx] = new PyTuple(args.slice(need)); } else if (c.varIdx >= 0) f.loc[c.varIdx] = new PyTuple([]);
      let extra = null; if (c.kwIdx >= 0) { extra = new PyDict(kw ? kw.size : 0); f.loc[c.kwIdx] = extra; }
      if (kw) for (const [k, v] of kw) { const j = c.params.findIndex(p => p.name === k && (p.kind === 'pos' || p.kind === 'kwonly')); if (j < 0) { if (extra) { extra.set(k, v); continue; } throw perr('TypeError', `unexpected keyword argument '${k}'`, `У функции ${nm} нет параметра с именем ${k}. Есть: ${c.params.map(p => p.name).join(', ') || 'ни одного'}.`); } if (f.loc[j] !== undefined) throw perr('TypeError', `function got multiple values for argument '${k}'`); f.loc[j] = v; }
      const d0 = need - fn.defs.length; for (let k = need - 1; k >= 0; k--) { const j = posIdx[k]; if (f.loc[j] === undefined) { if (k >= d0) f.loc[j] = fn.defs[k - d0]; else { const miss = posIdx.filter((q, r) => f.loc[q] === undefined && r < d0).map(q => c.params[q].name); throw perr('TypeError', kw || (fn.kwdefs && fn.kwdefs.size) ? `function missing required positional argument #${k}` : `function takes ${d0} positional arguments but ${n} were given`, `Функции ${nm} не хватает аргументов: ${miss.join(', ')}.`); } } }
      c.params.forEach((p, j) => { if (p.kind === 'kwonly' && f.loc[j] === undefined) { if (fn.kwdefs && fn.kwdefs.has(p.name)) f.loc[j] = fn.kwdefs.get(p.name); else throw perr('TypeError', kw || (fn.kwdefs && fn.kwdefs.size) || O.FP.dbl ? `function missing required keyword argument '${p.name}'` : 'function missing keyword-only argument', `Параметр ${p.name} передаётся только по имени: ${nm}(${p.name}=…).`); } });
    }
    for (const s of c.cells) f.loc[s] = new Cell(f.loc[s]); if (fn.closure) for (let i = 0; i < c.free.length; i++) f.loc[c.free[i][1]] = fn.closure[i];
    return f;
  }
  // вызвать объект; результат окажется на стеке текущего кадра
  call(fn, args, kw) {
    if (fn && fn.$cfn) { this.pushC(fn, args); return; }
    if (fn instanceof PyFunc) {
      if (fn.code.isGen) { const g = new PyGen(this.mkFrame(fn, args, kw)); g.frame.gen = g; g.frame.prev = null; this.f.stack.push(g); return; }
      const f = this.mkFrame(fn, args, kw); if (this.f && this.f.d >= this.maxDepth) throw perr('RuntimeError', 'maximum recursion depth exceeded', 'Функция бесконечно вызывает саму себя. Проверь условие выхода из рекурсии.'); this.f = f; this.t += 1.2; return;
    }
    if (fn instanceof PyBound) { args.unshift(fn.self); return this.call(fn.fn, args, kw); }
    if (fn instanceof PyNative) { this.t += 0.8; if (fn.ar) arity(fn.ar, args.length, kw, fn.name); const st = this.f.stack; const r = fn.fn(this, args, kw); if (r !== BLOCK) st.push(r === undefined ? null : r); return; }
    if (fn instanceof PyClass) return this.instantiate(fn, args, kw);
    if (fn instanceof PyType) { this.t += 0.8; this.f.stack.push(fn.make(this, args, kw)); return; }
    if (fn instanceof NType) { this.t += 2; if (!fn.make) throw perr('TypeError', `cannot create '${fn.name}' instances`); const r = fn.make(this, args, kw || new Map()); this.f.stack.push(r); return; }
    if (fn instanceof PyStatic) return this.call(fn.f, fn.cls ? [fn.cls, ...args] : args, kw);
    if (fn instanceof PyInst) { const m = fn.cls.find('__call__'); if (m) return this.call(m, [fn, ...args], kw); }
    if (fn && fn.$t && fn.$t.call) { const r = fn.$t.call(this, fn, args, kw); if (r !== BLOCK) this.f.stack.push(r === undefined ? null : r); return; }
    throw perr('TypeError', `'${O.typeName(fn)}' object isn't callable`, fn === null ? 'Вызывается None. Возможно, имя функции перезаписано.' : O.isNum(fn) || typeof fn === 'string' ? 'Это обычное значение, а не функция. Возможно, переменная названа так же, как функция, или пропущен знак умножения.' : fn instanceof PyModule ? 'Это модуль, а не функция. Нужно указать функцию из модуля: модуль.функция().' : '');
  }
  instantiate(cls, args, kw) {
    const o = new PyInst(cls); if (cls.isSub(EXC.BaseException)) o.args = args; const init = cls.find('__init__'); if (!init && cls.native) { o.nat = cls.native.make(this, args, kw || new Map()); this.f.stack.push(o); return; }
    if (init) { const m = init instanceof PyFunc ? this.mkFrame(init, [o, ...args], kw) : null; if (m) { m.onRet = () => o; this.f = m; return; } init.fn(this, [o, ...args], kw); this.f.stack.push(o); return; }
    if (args.length && !o.args && O.FP.dbl) throw perr('TypeError', 'object() takes no arguments', `У класса ${cls.name} нет метода __init__ с параметрами.`); this.f.stack.push(o); // MicroPython лишние аргументы не замечает
  }
  // синхронный вызов из нативного кода
  deep() { if (this.syncDepth >= 40) throw perr('RuntimeError', 'maximum recursion depth exceeded', 'Функция бесконечно вызывает саму себя. Проверь условие выхода из рекурсии.'); }
  callSync(fn, args, kw) {
    this.deep(); const f0 = this.f, tramp = new Frame(TRAMP, f0 ? f0.globals : new Map(), f0); tramp.root = true; this.f = tramp; const sw = this.wait, sf = this.flags & FL.WAIT; this.wait = null; this.flags &= ~FL.WAIT; this.syncDepth++;
    try { this.call(fn, args, kw || null); this.runSync(tramp); return tramp.stack.pop(); }
    finally { this.syncDepth--; this.f = f0; if (sf) { this.wait = sw; this.flags |= sf; } }
  }
  runSync(tramp) { // вложенный запуск с ограничением времени, чтобы вкладка не зависла
    const t0 = this.t; while (!(this.f === tramp && !(this.flags & FL.WAIT) && tramp.stack.length)) { this.run(this.t + 1e5, tramp); if (this.halted) throw perr('SystemExit'); if (this.t - t0 > 20e6) throw perr('RuntimeError', 'вложенный вызов выполняется слишком долго'); }
  }
  // занять процессор на us микросекунд (прерывания продолжают работать) и вернуть result
  busy(us, result = null) { const r = this.sleepUs(us); if (r === BLOCK) this.wait.result = result; return r === BLOCK ? r : result; }
  genNext(g) { // для нативных потребителей генератора
    if (g.done) return undefined; this.deep(); const f0 = this.f, tramp = new Frame(TRAMP, f0 ? f0.globals : new Map(), f0); tramp.root = true; this.f = tramp; this.syncDepth++;
    try { this.resumeGen(g, null, 'sync'); this.runSync(tramp); const r = tramp.stack.pop(); return r === GEN_END ? undefined : r; } finally { this.syncDepth--; this.f = f0; }
  }
  // бросить исключение внутрь генератора: оно попадает в самый вложенный yield from (await)
  throwGen(g, exc, mode, target) {
    if (!O.isExcInst(exc)) exc = perr('TypeError', 'exceptions must derive from BaseException').exc;
    if (g.running) throw perr('ValueError', 'generator already executing'); if (g.done) throw new PyErr(exc); const f = g.frame, was = g.started; g.running = g.started = true; f.prev = this.f; f.d = this.f ? this.f.d + 1 : 0; f.genMode = { mode, target }; this.f = f;
    if (was && f.code.ops[f.pc - 2] === 89) { const x = f.code.args[f.pc - 2], it = f.loc[x[0]]; if (it instanceof PyGen && !it.done) { f.pc--; this.throwGen(it, exc, 'for2', x[1]); return; } } this.raise(exc);
  }
  closeGen(g) {
    if (!g.started || g.done) { g.done = true; return; } this.deep(); const f0 = this.f, tramp = new Frame(TRAMP, f0 ? f0.globals : new Map(), f0); tramp.root = true; this.f = tramp; this.syncDepth++;
    try { this.throwGen(g, mkExc(EXC.GeneratorExit, []), 'sync'); this.runSync(tramp); if (tramp.stack.pop() !== GEN_END) throw perr('RuntimeError', 'generator ignored GeneratorExit'); } catch (e) { if (!(e instanceof PyErr) || !(e.exc.cls === EXC.GeneratorExit || e.exc.cls === EXC.StopIteration)) throw e; } finally { this.syncDepth--; this.f = f0; }
  }
  resumeGen(g, val, mode, target) {
    if (g.running) throw perr('ValueError', 'generator already executing'); const f = g.frame; g.running = true; if (g.started) f.stack.push(val); g.started = true; f.prev = this.f; f.d = this.f ? this.f.d + 1 : 0; f.genMode = { mode, target }; this.f = f;
  }

  // ---------- атрибуты
  getattr(o, n) {
    if (o instanceof PyInst) {
      const v = o.d.get(n); if (v !== undefined) return v; const c = o.cls.find(n);
      if (c !== undefined) { if (c instanceof PyFunc) return new PyBound(o, c); if (c instanceof PyProp) return this.callSync(c.get, [o]); if (c instanceof PyStatic) return c.cls ? new PyBound(o.cls, c.f) : c.f; return c; }
      if (o.nat !== undefined && o.nat !== null) { const t = o.nat.$t || o.cls.native; if (t.props && n in t.props) return t.props[n](this, o.nat); if (n in t.methods) return new PyNative(n, (vm, a, kw) => t.methods[n](vm, o.nat, a, kw)); }
      if (n === '__class__') return o.cls; if (n === '__dict__') { const d = new PyDict(); o.d.forEach((v2, k) => d.set(k, v2)); return d; }
      if (o.args) { if (n === 'args') return new PyTuple(o.args); if (n === 'value' || n === 'errno') return o.args.length ? o.args[0] : null; }
      const g = o.cls.find('__getattr__'); if (g) return this.callSync(g, [o, n]);
      throw perr('AttributeError', `'${o.cls.name}' object has no attribute '${n}'`, `У объекта ${o.cls.name} нет ${n}. ${near(n, [...o.d.keys(), ...o.cls.mro.flatMap(c2 => [...c2.ns.keys()])])}`);
    }
    if (o instanceof PyModule) { const v = o.ns.get(n); if (v !== undefined) return v; throw perr('AttributeError', `'module' object has no attribute '${n}'`, NOUPY[o.name + '.' + n] || absent(o.name + '.' + n) || `В модуле ${o.name} нет ${n}. ${near(n, [...o.ns.keys()])}`); }
    if (o instanceof PyClass) { const v = o.find(n); if (v !== undefined) return v instanceof PyStatic ? (v.cls ? new PyBound(o, v.f) : v.f) : v; if (n === '__name__') return o.name; throw perr('AttributeError', `type object '${o.name}' has no attribute '${n}'`, near(n, [...o.ns.keys()])); }
    if (o instanceof PySuper) { const mro = o.self.cls.mro, i = mro.indexOf(o.cls); for (const c of mro.slice(i + 1)) { const v = c.ns.get(n); if (v !== undefined) return v instanceof PyFunc ? new PyBound(o.self, v) : v; } const nt = o.self.cls.native; if (n === '__init__') return new PyNative('__init__', (vm, a, kw) => { if (o.self.args !== undefined) o.self.args = a; if (nt) o.self.nat = nt.make(vm, a, kw || new Map()); return null; }); if (nt && n in nt.methods) return new PyNative(n, (vm, a, kw) => nt.methods[n](vm, o.self.nat, a, kw)); throw perr('AttributeError', `'super' object has no attribute '${n}'`); }
    if (o instanceof NType) { if (n in o.consts) return o.consts[n]; if (o.methods && n in o.methods) return new PyNative(n, (vm, a, kw) => o.methods[n](vm, a[0], a.slice(1), kw)); if (n === '__name__') return o.name; throw perr('AttributeError', `type object '${o.name}' has no attribute '${n}'`, `${near(n, [...Object.keys(o.consts), ...Object.keys(o.methods || {})])}`); }
    if (o instanceof PyType) { const t = this.typeMethods[o.name]; if (o.statics && o.statics[n]) return o.statics[n]; if (t && t[n]) return new PyNative(n, (vm, a, kw) => t[n](vm, a[0], a.slice(1), kw)); if (o.statics && o.statics[n]) return o.statics[n]; if (n === '__name__') return o.name; throw perr('AttributeError', `type object '${o.name}' has no attribute '${n}'`); }
    if (o && o.$t) { const t = o.$t; if (t.props && n in t.props) return t.props[n](this, o); if (n in t.methods) return new PyNative(n, (vm, a, kw) => t.methods[n](vm, o, a, kw)); if (n in t.consts) return t.consts[n]; throw perr('AttributeError', `'${t.name}' object has no attribute '${n}'`, near(n, [...Object.keys(t.methods), ...Object.keys(t.consts)])); }
    const tm = this.typeMethods[O.typeName(o)]; if (tm && tm[n]) return new PyNative(n, (vm, a, kw) => tm[n](vm, o, a, kw));
    if (o instanceof PyProp && (n === 'setter' || n === 'getter' || n === 'deleter')) return new PyNative(n, (vm, a) => { const p = new PyProp(o.get); p.set = o.set; p.del = o.del; p[{ setter: 'set', getter: 'get', deleter: 'del' }[n]] = a[0]; return p; });
    if (o instanceof PyFunc && n === '__name__') return o.name; if (n === '__class__') return this.builtins.get('type').make(this, [o]);
    if (typeof o === 'object' && o instanceof PyFloat === false && o instanceof PyRange) { if (n === 'start') return o.a; if (n === 'stop') return o.b; if (n === 'step') return o.c; }
    throw perr('AttributeError', `'${O.typeName(o)}' object has no attribute '${n}'`, o === null ? `Слева от точки стоит None. Проверь, что значение было получено до обращения к .${n}.` : NOUPY[O.typeName(o) + '.' + n] || near(n, Object.keys(tm || {})));
  }
  setattr(o, n, v) {
    if (o instanceof PyInst) { const c = o.cls.find(n); if (c instanceof PyProp && c.set) { this.callSync(c.set, [o, v]); return; } o.d.set(n, v); return; }
    if (o instanceof PyModule || o instanceof PyClass) { o.ns.set(n, v); return; } if (o && o.$t && o.$t.setprops && n in o.$t.setprops) { o.$t.setprops[n](this, o, v); return; } if (o instanceof PyFunc) { return; }
    throw perr('AttributeError', `'${O.typeName(o)}' object has no attribute '${n}'`, o && o.$t && n in o.$t.methods ? `${n} — это метод. Вызывай его со скобками: .${n}(значение).` : '');
  }
  getitem(o, k) {
    if (o instanceof PyList || o instanceof PyTuple) { const a = o.a; if (typeof k === 'number' && k >= 0 && k < a.length) return a[k]; if (k instanceof PySlice) { const r = O.sliceIdx(k, a.length, o instanceof PyList).r.map(i => a[i]); return o instanceof PyList ? new PyList(r) : new PyTuple(r); } return a[O.seqIndex(k, a.length, o instanceof PyTuple ? 'tuple' : 'list')]; }
    if (o instanceof PyDict) { const v = o.get(k); if (v === undefined) throw perr('KeyError', k, `В словаре нет ключа ${O.repr(this, k)}. Проверить наличие можно так: if ключ in словарь.`); return v; }
    if (typeof o === 'string') { const cs = /[\ud800-\udfff]/.test(o) ? [...o] : o; if (k instanceof PySlice) { const { r, a, b, c } = O.sliceIdx(k, cs.length); return c === 1 && typeof cs === 'string' ? cs.slice(a, Math.max(a, b)) : r.map(i => cs[i]).join(''); } return cs[O.seqIndex(k, cs.length, 'str')]; }
    if (o instanceof PyArray) { if (k instanceof PySlice) { const r = new PyArray(o.code, O.sliceIdx(k, o.a.length).r.map(i => o.a[i])); r.isF = o.isF; return r; } const v = o.a[O.seqIndex(k, o.a.length, 'array')]; return o.isF ? new PyFloat(v) : v; }
    if (o instanceof PyBytes) { if (k instanceof PySlice) { const { r, a, b, c } = O.sliceIdx(k, o.b.length); if (o.view && c === 1) { const x = new PyBytes(o.b.subarray(a, Math.max(a, b)), true); x.view = true; return x; } return new PyBytes(Uint8Array.from(r.map(i => o.b[i])), o.mut); } return o.b[O.seqIndex(k, o.b.length, o.mut ? 'bytearray' : 'bytes')]; }
    if (o instanceof PyRange) { if (k instanceof PySlice) { const { a, b, c } = O.sliceIdx(k, o.n, true); return new PyRange(o.a + a * o.c, o.a + b * o.c, c * o.c); } return o.a + o.c * O.seqIndex(k, o.n, 'range'); }
    if (o && o.$t && o.$t.getitem) return o.$t.getitem(this, o, k); if (o instanceof PyInst) { const m = o.cls.find('__getitem__'); if (m) return this.callSync(m, [o, k]); if (o.nat instanceof Object) return this.getitem(o.nat, k); }
    throw perr('TypeError', `'${O.typeName(o)}' object isn't subscriptable`, o === null ? 'Значение None нельзя индексировать.' : o instanceof PyFunc || o instanceof PyNative ? 'Квадратные скобки стоят после функции. Вызов функции пишется в круглых скобках.' : '');
  }
  setitem(o, k, v) {
    if (o instanceof PyList) { if (typeof k === 'number' && k >= 0 && k < o.a.length) { o.a[k] = v; return; } if (k instanceof PySlice) { const { a, b, c, r } = O.sliceIdx(k, o.a.length), src = O.toArr(this, v); if (c === 1) o.a.splice(a, Math.max(0, b - a), ...src); else r.forEach((i, j) => { o.a[i] = src[j]; }); return; } o.a[O.seqIndex(k, o.a.length, 'list')] = v; return; }
    if (o instanceof PyDict) { o.set(k, v); return; } if (o instanceof PyArray) { o.a[O.seqIndex(k, o.a.length, 'array')] = o.isF ? Math.fround(O.num(v)) : wrapArr(o.code, O.int(v)); return; }
    if (o instanceof PyBytes && o.mut) { if (k instanceof PySlice) { const { a } = O.sliceIdx(k, o.b.length); o.b.set(v instanceof PyBytes ? v.b : O.toArr(this, v), a); return; } o.b[O.seqIndex(k, o.b.length, 'bytearray')] = O.int(v); return; }
    if (o && o.$t && o.$t.setitem) { o.$t.setitem(this, o, k, v); return; } if (o instanceof PyInst) { const m = o.cls.find('__setitem__'); if (m) { this.callSync(m, [o, k, v]); return; } if (o.nat instanceof Object) return this.setitem(o.nat, k, v); }
    throw perr('TypeError', `'${O.typeName(o)}' object doesn't support item assignment`, o instanceof PyTuple ? 'Кортеж (в круглых скобках) изменять нельзя. Используй список в квадратных скобках.' : typeof o === 'string' ? 'Строку нельзя изменить по частям, создай новую.' : '');
  }
  importModule(name) {
    if (this.modules.has(name)) return this.modules.get(name); if (this.nativeModules[name] && !(this.files.has(name + '.py') && !CORE.has(name))) { const m = this.nativeModules[name](this); this.modules.set(name, m); return m; }
    const file = name.replace(/\./g, '/') + '.py'; if (this.files.has(file) || LIBS[file]) return null;
    throw perr('ImportError', `no module named '${name}'`, ({ RPi: 'Это библиотека Raspberry Pi. На Pico используй модуль machine.', numpy: 'На Pico нет numpy: считай с помощью списков и модуля math.', matplotlib: 'Графики matplotlib строят на компьютере, а не на Pico. В симуляторе есть вкладка «Графики».', pandas: 'На Pico нет pandas.', cv2: 'OpenCV на Pico не работает.', network: 'У Pico 2 нет Wi-Fi: модуль network есть только на Pico 2 W.', bluetooth: 'У Pico 2 нет Bluetooth: модуль bluetooth есть только на Pico 2 W.' })[name.split('.')[0]] || absent(name) || `Файла ${file} нет на Pico. Создай его кнопкой «+» рядом с вкладками. ${near(name, Object.keys(this.nativeModules))}`);
  }

  // ---------- исключения
  raise(exc) {
    if (!exc.tb) { exc.tb = []; for (let f = this.f; f && !f.root; f = f.prev) exc.tb.unshift({ file: f.code.file, line: f.line || f.code.lines[Math.max(0, f.pc - 1)], name: f.code.name }); }
    for (;;) {
      const f = this.f; if (!f) { this.die(exc); return; } if (f.root) throw new PyErr(exc);
      while (f.blocks.length) { const b = f.blocks.pop(); f.stack.length = 0; if (b.kind === 'e') { f.stack.push(exc); f.pc = b.pc; return; } f.loc[b.tmp] = { r: 'raise', exc }; f.pc = b.pc; return; }
      if (f.irq) { this.f = f.prev; f.saved(); const e = this.describe(exc); this.out(`Uncaught exception in IRQ callback handler\n${e.type}: ${e.msg}\n`, 'err'); if (e.hint) this.out('Подсказка: ' + e.hint + '\n', 'hint'); if (f.src && f.src.disable) f.src.disable(); return; }
      if (f.gen) { f.gen.running = false; f.gen.done = true; } this.f = f.prev;
    }
  }
  describe(exc) { const m = O.str(this, exc); return { type: exc.cls.name, msg: m, hint: exc.hint || '', tb: exc.tb, line: exc.tb && exc.tb.length ? exc.tb[exc.tb.length - 1].line : 0, file: exc.tb && exc.tb.length ? exc.tb[exc.tb.length - 1].file : '' }; }
  die(exc) {
    if (this.onCore1 && this.lang === 'py') { if (!exc.cls.isSub(EXC.SystemExit)) { const e = this.describe(exc); this.out(`Unhandled exception in thread started by <function ${this.name1}>\nTraceback (most recent call last):\n${(e.tb || []).map(x => `  File "${x.file}", line ${x.line}, in ${x.name}\n`).join('')}${e.type}: ${e.msg}\n`, 'err'); if (e.hint) this.out('Подсказка: ' + e.hint + '\n', 'hint'); } this.end1(); return; }
    if (exc.cls.isSub(EXC.SystemExit)) { this.halted = true; this.exitReason = 'exit'; return; }
    if (exc.cls === EXC.KeyboardInterrupt) { this.fail({ ...this.describe(exc), msg: '' }); this.exitReason = 'interrupt'; return; } this.fail(this.describe(exc));
  }

  // ---------- основной цикл
  // Два ядра Pico 2 (_thread в Python, setup1 и loop1 в C++) исполняются по очереди отрезками по 20 мкс модельного времени
  launch1(f, name = '') { f.prev = null; f.d = 0; this.core1 = { f, wait: null, irqs: [], irqOff: false, inIrq: 0, flags: 0, t: this.t }; this.name1 = name; this.dead1 = false; this.flags |= FL.SPLIT; }
  startC1(code) { this.launch1(new Frame(code, null, null)); }
  end1() { this.dead1 = true; this.f = new Frame(TRAMP, new Map(), null); this.sleepUs(1e15); }
  swap1() { const c = this.core1; for (const k of PARK) { const v = this[k]; this[k] = c[k]; c[k] = v; } this.onCore1 = !this.onCore1; }
  run(tEnd, stopF = null) {
    O.ENV.vm = this; if (!this.core1 || stopF) { this.slice(tEnd, stopF); if (!this.core1 || stopF) return; }
    while (this.t < tEnd && !this.halted && !(this.flags & FL.PAUSE)) {
      const c = this.core1; if (!c) return this.slice(tEnd); let q = this.t + 20; if (this.flags === FL.WAIT && c.flags === FL.WAIT) q = Math.max(q, Math.min(this.wait.until, c.wait.until, this.sim.nextT)); q = Math.min(q, tEnd);
      this.slice(q); if (this.halted) return; this.swap1(); try { if (this.t < q) this.slice(q); } finally { this.swap1(); }
      if (c.flags & FL.PAUSE) { c.flags &= ~FL.PAUSE; this.flags |= FL.PAUSE; if (this.onPause) this.onPause(c.f, c.f.line); return; }
      if (this.dead1 && this.step && this.step.one) this.step = { kind: 'into' };
      if (this.dead1) { this.core1 = null; this.dead1 = false; if (this.idle && !(this.sim.hasCallbacks && this.sim.hasCallbacks())) { this.halted = true; if (!this.exitReason) this.exitReason = 'done'; } }
    }
  }
  slice(tEnd, stopF = null) {
    const sim = this.sim; let n = 0;
    outer: while (!this.halted) {
      let f = this.f, code = f.code, ops = code.ops, args = code.args, st = f.stack; const cost = this.cost;
      try {
        for (;;) {
          if (this.t >= sim.nextT) sim.sync(this.t);
          if (this.flags) { if (this.service(tEnd)) return; if (this.halted) return; if (this.f !== f) { f = this.f; code = f.code; ops = code.ops; args = code.args; st = f.stack; } if (this.flags & (FL.WAIT | FL.PAUSE)) continue; }
          if (this.t >= tEnd) return; if (stopF === f && st.length) return;
          if (++n > 200000000) return;
          const pc = f.pc++, a = args[pc]; this.t += cost;
          switch (ops[pc]) {
            case 0 /*LINE*/: this.t -= cost; f.line = a; this.curLine = a; if (this.dbg) this.onLine(f, a); break;
            case 1 /*CONST*/: st.push(a); break;
            case 2 /*LOADF*/: { const v = f.loc[a]; if (v === undefined) throw this.unbound(code.slots[a]); st.push(v); break; }
            case 3 /*STOREF*/: f.loc[a] = st.pop(); break;
            case 5 /*LOADC*/: { const v = f.loc[a].v; if (v === undefined) throw this.unbound(code.slots[a]); st.push(v); break; }
            case 6 /*STOREC*/: f.loc[a].v = st.pop(); break;
            case 7 /*LOADG*/: { let v = f.globals.get(a); if (v === undefined) { v = this.builtins.get(a); if (v === undefined) throw this.noName(a, f); } st.push(v); break; }
            case 8 /*STOREG*/: f.globals.set(a, st.pop()); break;
            case 9 /*DELG*/: if (!f.globals.delete(a)) throw O.FP.dbl ? this.noName(a, f) : perr('KeyError', a, `Переменной ${a} нет, удалять нечего.`); break; case 4 /*DELF*/: f.loc[a] = undefined; break;
            case 10 /*LOADN*/: { let v = f.ns.get(a); if (v === undefined) v = f.globals.get(a); if (v === undefined) v = this.builtins.get(a); if (v === undefined) throw this.noName(a, f); st.push(v); break; }
            case 11 /*STOREN*/: f.ns.set(a, st.pop()); break;
            case 12 /*POP*/: st.pop(); break; case 13 /*DUP*/: st.push(st[st.length - 1]); break; case 14 /*DUP2*/: st.push(st[st.length - 2], st[st.length - 1]); break;
            case 15 /*ROT2*/: { const x = st.pop(), y = st.pop(); st.push(x, y); break; } case 16 /*ROT3*/: { const x = st.pop(), y = st.pop(), z = st.pop(); st.push(x, z, y); break; }
            case 17 /*BIN*/: { const y = st.pop(), k = st.length - 1; st[k] = a(this, st[k], y); break; }
            case 18 /*IBIN*/: { const y = st.pop(), k = st.length - 1, x = st[k]; if (x instanceof PyList && a[1] === '+') { x.a.push(...O.toArr(this, y)); } else if (x instanceof PyInst && x.cls.find(IOPS[a[1]])) st[k] = this.callSync(x.cls.find(IOPS[a[1]]), [x, y]); else st[k] = a[0](this, x, y); break; }
            case 19 /*UN*/: { const k = st.length - 1; st[k] = a(this, st[k]); break; } case 20 /*NOT*/: { const k = st.length - 1; st[k] = !truth(this, st[k]); break; }
            case 21 /*CMP*/: { const y = st.pop(), k = st.length - 1; st[k] = a(this, st[k], y); break; }
            case 22 /*JMP*/: f.pc = a; break;
            case 23 /*JF*/: { const v = st.pop(); if (v === false || (v !== true && !truth(this, v))) f.pc = a; break; } case 24 /*JT*/: { const v = st.pop(); if (v === true || (v !== false && truth(this, v))) f.pc = a; break; }
            case 25 /*JFK*/: if (!truth(this, st[st.length - 1])) f.pc = a; else st.pop(); break; case 26 /*JTK*/: if (truth(this, st[st.length - 1])) f.pc = a; else st.pop(); break;
            case 27 /*ATTR*/: { const k = st.length - 1; st[k] = this.getattr(st[k], a); break; } case 28 /*SATTR*/: { const o = st.pop(); this.setattr(o, a, st.pop()); break; }
            case 29 /*DATTR*/: { const o = st.pop(); if (o instanceof PyInst) o.d.delete(a); break; }
            case 30 /*INDEX*/: { const i = st.pop(), k = st.length - 1; st[k] = this.getitem(st[k], i); break; } case 31 /*SINDEX*/: { const i = st.pop(), o = st.pop(); this.setitem(o, i, st.pop()); break; }
            case 32 /*DINDEX*/: { const i = st.pop(), o = st.pop(); if (o instanceof PyDict) { if (!o.del(i)) throw perr('KeyError', i); } else if (o instanceof PyList) { if (i instanceof PySlice) { const r = new Set(O.sliceIdx(i, o.a.length).r); o.a = o.a.filter((_, j) => !r.has(j)); } else o.a.splice(O.seqIndex(i, o.a.length, 'list'), 1); } else throw perr('TypeError', `'${O.typeName(o)}' object doesn't support item deletion`); break; }
            case 33 /*TUPLE*/: st.push(new PyTuple(a ? st.splice(st.length - a, a) : [])); break; case 34 /*LIST*/: st.push(new PyList(a ? st.splice(st.length - a, a) : [])); break;
            case 35 /*SET*/: st.push(new PySet(a ? st.splice(st.length - a, a) : [], a)); break; case 36 /*DICT*/: st.push(new PyDict(a || 0)); break;
            case 37 /*LAPPEND*/: { const v = st.pop(); st[st.length - 1].a.push(v); break; } case 38 /*LEXTEND*/: { const v = st.pop(); const x = O.toArr(this, v); st[st.length - 1].a.push(...x); break; }
            case 39 /*SADD*/: { const v = st.pop(); st[st.length - 1].add(v); break; } case 40 /*DSET*/: { const v = st.pop(), k = st.pop(); st[st.length - 1].set(k, v); break; } case 41 /*DUPD*/: { const v = st.pop(); if (!(v instanceof PyDict)) throw perr('TypeError', 'argument must be a mapping'); for (const e of v.m.values()) st[st.length - 1].set(e[0], e[1]); break; }
            case 42 /*L2T*/: { const l = st.pop(); st.push(a === 'set' ? new PySet(l.a) : new PyTuple(l.a)); break; } case 43 /*SLICE*/: { const z = st.pop(), y = st.pop(), x = st.pop(); st.push(new PySlice(x, y, z)); break; }
            case 44 /*CALL*/: { const ar = a ? st.splice(st.length - a, a) : []; const fn = st.pop(); this.call(fn, ar, null); break; }
            case 45 /*CALLK*/: { const kv = st.splice(st.length - a[1].length, a[1].length), ar = a[0] ? st.splice(st.length - a[0], a[0]) : []; const kw = new Map(); a[1].forEach((k, i) => kw.set(k, kv[i])); this.call(st.pop(), ar, kw); break; }
            case 46 /*CALLX*/: { const kd = st.pop(), l = st.pop(); let kw = null; if (kd.size) { kw = new Map(); for (const e of kd.m.values()) kw.set(e[0], e[1]); } this.call(st.pop(), l.a, kw); break; }
            case 47 /*CALLM*/: {
              const c = a[1], ar = c ? st.splice(st.length - c, c) : [], o = st.pop(), nm = a[0];
              if (o !== null && typeof o === 'object') {
                if (o.$t) { const m = o.$t.methods[nm]; if (m) { this.t += 0.6; const r = m(this, o, ar, null); if (r !== BLOCK) st.push(r === undefined ? null : r); break; } }
                else if (o instanceof PyInst) { if (!o.d.has(nm)) { const m = o.cls.find(nm); if (m instanceof PyFunc) { ar.unshift(o); this.call(m, ar, null); break; } } }
                else if (o instanceof PyModule) { this.call(this.getattr(o, nm), ar, null); break; }
              }
              const tm = this.typeMethods[O.typeName(o)]; if (tm && tm[nm] && !(o instanceof PyType) && !(o instanceof PyClass)) { this.t += 0.6; const r = tm[nm](this, o, ar, null); if (r !== BLOCK) st.push(r === undefined ? null : r); break; }
              this.call(this.getattr(o, nm), ar, null); break;
            }
            case 48 /*RET*/: {
              const v = st.pop(); let hit = false; while (f.blocks.length) { const b = f.blocks.pop(); if (b.kind === 'f') { f.loc[b.tmp] = { r: 'return', v }; f.pc = b.pc; f.stack.length = 0; hit = true; break; } } if (hit) break; this.ret(f, v); break;
            }
            case 61 /*UNWJ*/: { let hit = false; while (f.blocks.length > a.depth) { const b = f.blocks.pop(); if (b.kind === 'f') { f.loc[b.tmp] = { r: 'jump', a }; f.pc = b.pc; hit = true; break; } } if (!hit) f.pc = a.pc; break; }
            case 49 /*ITER*/: { const k = st.length - 1, v = st[k]; if (!(v instanceof PyGen)) st[k] = O.getIter(this, v); break; }
            case 50 /*FORIT*/: { const it = f.loc[a[0]]; if (it instanceof PyGen) { if (it.done) f.pc = a[1]; else this.resumeGen(it, null, 'for', a[1]); } else { const v = it.next(); if (v === undefined) f.pc = a[1]; else st.push(v); } break; }
            case 89 /*YFROM*/: { const v = st.pop(), it = f.loc[a[0]]; if (it instanceof PyGen) { if (it.done) { f.pc = a[1]; st.push(null); } else this.resumeGen(it, v, 'for2', a[1]); } else { const r = it.next(); if (r === undefined) { f.pc = a[1]; st.push(it.val === undefined ? null : it.val); } else st.push(r); } break; }
            case 51 /*UNPACK*/: { const v = st.pop(); const x = v instanceof PyTuple || v instanceof PyList ? v.a : O.toArr(this, v); if (x.length !== a) throw perr('ValueError', x.length > a ? `too many values to unpack (expected ${a})` : `need more than ${x.length} values to unpack`, `Слева переменных: ${a}, а значений справа: ${x.length}.`); for (let i = a - 1; i >= 0; i--) st.push(x[i]); break; }
            case 52 /*UNPACKX*/: { const x = O.toArr(this, st.pop()), [b, e] = a; if (x.length < b + e) throw perr('ValueError', `need more than ${x.length} values to unpack`); for (let i = x.length - 1; i >= x.length - e; i--) st.push(x[i]); st.push(new PyList(x.slice(b, x.length - e))); for (let i = b - 1; i >= 0; i--) st.push(x[i]); break; }
            case 53 /*MKFN*/: { const kd = st.pop().a, d = st.pop().a; const fn = new PyFunc(a[0], f.globals, d, a[1].length ? new Map(a[1].map((k, i) => [k, kd[i]])) : null, a[0].free.map(x => f.loc[x[0]])); st.push(fn); break; }
            case 54 /*MKCLASS*/: { const bl = st.pop().a, pt = bl.find(b => b instanceof PyType), nt = bl.find(b => b instanceof NType) || (pt && pt.name !== 'object' ? { name: pt.name, make: (vm, x, kw) => pt.make(vm, x, kw && kw.size ? kw : null), methods: this.typeMethods[pt.name] || {}, consts: {}, py: true } : null), bases = bl.filter(b => b instanceof PyClass); const nf = new Frame(a, f.globals, f); nf.ns = new Map(); nf.onRet = () => { const c = new PyClass(a.name, bases, nf.ns); if (nt) c.native = nt; for (const v of nf.ns.values()) if (v instanceof PyFunc) v.cls = c; else if (v instanceof PyProp && v.get) { v.get.cls = c; } return c; }; for (const [from, to] of a.free) nf.loc[to] = f.loc[from]; this.f = nf; break; }
            case 71 /*CELL*/: { const self = st.pop(); st.push(new PyNative('super', () => new PySuper(f.fn.cls, self instanceof Cell ? self.v : self))); st.push(st.pop().fn()); break; }
            case 55 /*TRYE*/: f.blocks.push({ kind: 'e', pc: a }); break; case 56 /*TRYF*/: f.blocks.push({ kind: 'f', pc: a[0], tmp: a[1] }); break; case 57 /*POPB*/: f.blocks.pop(); break;
            case 58 /*ENDF*/: { const m = f.loc[a]; if (m) { f.loc[a] = null; if (m.r === 'raise') { this.raise(m.exc); } else if (m.r === 'return') { let hit = false; while (f.blocks.length) { const b = f.blocks.pop(); if (b.kind === 'f') { f.loc[b.tmp] = m; f.pc = b.pc; hit = true; break; } } if (!hit) this.ret(f, m.v); } else { let hit = false; while (f.blocks.length > m.a.depth) { const b = f.blocks.pop(); if (b.kind === 'f') { f.loc[b.tmp] = m; f.pc = b.pc; hit = true; break; } } if (!hit) f.pc = m.a.pc; } } break; }
            case 59 /*EXCM*/: { const t = st.pop(), e = st.pop(); const ts = t instanceof PyTuple ? t.a : [t]; if (!ts.every(c => c instanceof PyClass)) throw perr('TypeError', 'exception type expected'); st.push(ts.some(c => e.cls.isSub(c))); break; }
            case 60 /*RAISE*/: { if (a === 'none') throw perr('RuntimeError', 'No active exception to reraise', 'raise без исключения пишут внутри except: он повторяет пойманную ошибку.'); if (Array.isArray(a)) throw perr(...a); let e = st.pop(); if (e instanceof PyClass) { e = mkExc(e, []); } if (!O.isExcInst(e)) throw perr('TypeError', 'exceptions must derive from BaseException'); if (a !== true) e.tb = undefined; this.raise(e); break; }
            case 70 /*ASSERT*/: { const m = st.pop(); const er = perr('AssertionError', m === undefined ? undefined : m); throw er; }
            case 62 /*WENTER*/: { const o = st.pop(); if (o && o.$t) { const r = o.$t.methods.__enter__ ? o.$t.methods.__enter__(this, o, []) : o; if (r !== BLOCK) st.push(r); break; } const m = o instanceof PyInst && o.cls.find('__enter__'); if (!m) throw perr('AttributeError', `'${O.typeName(o)}' object has no attribute '__enter__'`); this.call(m, [o], null); break; }
            case 63 /*WEXIT*/: { const o = f.loc[a[0]], m = f.loc[a[1]]; if (o.$t) { if (o.$t.methods.__exit__) o.$t.methods.__exit__(this, o, []); break; } const x = o.cls.find('__exit__'), ex = m && m.r === 'raise' ? m.exc : null; if (truth(this, this.callSync(x, [o, ex ? ex.cls : null, ex, null])) && ex) f.loc[a[1]] = null; break; }
            case 64 /*IMPORT*/: { const m = this.importModule(a); if (m) { st.push(m); break; } this.loadUser(a); break; }
            case 65 /*FROMI*/: { const m = st.pop(); const v = m.ns.get(a[0]); if (v === undefined) throw perr('ImportError', `can't import name '${a[0]}'`, NOUPY[a[1] + '.' + a[0]] || absent(a[1] + '.' + a[0]) || `В модуле ${a[1]} нет имени ${a[0]}. ${near(a[0], [...m.ns.keys()])}`); st.push(v); break; }
            case 66 /*STARI*/: { const m = st.pop(); for (const [k, v] of m.ns) if (!k.startsWith('_')) f.globals.set(k, v); break; }
            case 67 /*YIELD*/: { const v = st.pop(), g = f.gen; g.running = false; this.f = f.prev; f.prev = null; this.f.stack.push(v); break; }
            case 68 /*FMT*/: { const sp = st.pop(), v = st.pop(); st.push(a === 'r' ? O.fmtSpec(this, O.repr(this, v), sp) : O.fmtSpec(this, a === 's' ? O.str(this, v) : v, sp)); break; }
            case 69 /*JOIN*/: { st.push(a ? st.splice(st.length - a, a).join('') : ''); break; }
            // ---- C++
            case 74 /*CLOAD*/: { let v = f.loc[a]; if (v === undefined) v = this.uninit(f, a); st.push(v); break; } case 75 /*CSTORE*/: f.loc[a] = st.pop(); break;
            case 83 /*CGLOAD*/: st.push(this.cg[a]); break; case 84 /*CGSTORE*/: this.cg[a] = st.pop(); break;
            case 80 /*CFN1*/: { const k = st.length - 1; st[k] = a(st[k], this); break; } case 79 /*CFN2*/: { const y = st.pop(), k = st.length - 1; st[k] = a(st[k], y, this); break; } case 81 /*CFN3*/: { const z = st.pop(), y = st.pop(), k = st.length - 1; st[k] = a(st[k], y, z, this); break; }
            case 87 /*CREF*/: { const p = st.pop(); if (!p) throw perr('RuntimeError', 'обращение по пустому указателю nullptr'); st.push(p.a, p.i); break; }
            case 88 /*CCHK*/: { const i = st[st.length - 1], x = st[st.length - 2]; if (x === null || x === undefined) throw perr('RuntimeError', 'обращение к несуществующему массиву'); if (typeof i === 'number' && x.length !== undefined && (i < 0 || i >= x.length)) throw perr('IndexError', `выход за границу массива: номер ${i}, а в массиве ${x.length} эл.`, `Допустимые номера: от 0 до ${x.length - 1}. На настоящем Pico такая ошибка портит чужую память и проявляется непредсказуемо.`); break; }
            case 82 /*CNEW*/: st.push(a(this, f)); break;
            case 76 /*CCALL*/: { const ar = a.n ? st.splice(st.length - a.n, a.n) : []; this.t += a.cost || 0.25; this.pushC(a.fn, ar); break; }
            case 77 /*CCALLP*/: { const ar = a.n ? st.splice(st.length - a.n, a.n) : []; this.t += a.cost; const r = a.fn(this, ar, a.types); if (r !== BLOCK) st.push(r === undefined ? null : r); break; }
            case 78 /*CRET*/: this.ret(f, a ? st.pop() : null); break;
            case 73 /*JMPT*/: { const v = st.pop(); f.pc = a.has(v) ? a.get(v) : a.def; break; }
            default: throw new Error('неизвестная операция ' + ops[pc]);
          }
          if (this.f !== f) { f = this.f; if (!f) { this.halted = true; if (!this.exitReason) this.exitReason = 'done'; continue outer; } code = f.code; ops = code.ops; args = code.args; st = f.stack; }
          if (this.halted) return;
        }
      } catch (e) {
        if (e instanceof PyErr) { this.raise(e.exc); }
        else if (e instanceof RangeError && /call stack|Invalid array/i.test(e.message)) this.raise(perr('RuntimeError', 'maximum recursion depth exceeded').exc);
        else { if (typeof console !== 'undefined') console.error(e); this.raise(perr('TypeError', `внутренняя ошибка тренажёра: ${e.message}`, 'Скорее всего, функции передано значение неподходящего типа. Проверь аргументы в этой строке.').exc); } // сбой встроенной функции не должен ронять страницу
      }
    }
  }
  uninit(f, a) { const n = f.code.slots[a]; this.sim.notice('uninit' + n + f.code.name, `Переменная ${n} используется раньше, чем получила значение (строка ${this.curLine}). В ней мусор из памяти.`); return f.loc[a] = 536879104; }
  startCpp(prog) {
    this.core1 = null; this.onCore1 = false; this.stop1 = false; this.dead1 = false; this.f = null; this.wait = null; this.irqs = []; this.irqOff = false; this.inIrq = 0; this.flags = 0; this.halted = false; this.idle = false; this.loopOnly = false; this.error = null; this.exitReason = ''; this.syncDepth = 0; this.lang = 'cpp'; this.cost = 0.1; this.cprog = prog; this.cg = new Array(prog.G.length).fill(null); this.cio = prog.newIo(); this.f = new Frame(prog.initCode, null, null); return true;
  }
  pushC(fn, args) { const f = new Frame(fn.code, null, this.f); for (let i = 0; i < args.length; i++) f.loc[i] = args[i]; if (fn.caps) for (const [s, r] of fn.caps) f.loc[s] = r; if (f.d > (this.contest ? 60000 : 400)) throw perr('RuntimeError', 'переполнение стека', 'Функция бесконечно вызывает саму себя.'); this.f = f; }
  ret(f, v) {
    const p = f.prev; this.f = p; if (f.gen) { f.gen.running = false; f.gen.done = true; const m = f.genMode; if (m.mode === 'for') p.pc = m.target; else if (m.mode === 'for2') { p.pc = m.target; p.stack.push(v); } else if (m.mode === 'next') { if (m.target !== undefined) p.stack.push(m.target); else this.raise(mkExc(EXC.StopIteration, v === null ? [] : [v])); } else p.stack.push(GEN_END); return; }
    if (f.irq) { f.saved(); return; } if (!p && this.onCore1) { this.end1(); return; } if (!p && ((this.sim.hasCallbacks && this.sim.hasCallbacks()) || this.core1)) { this.idle = true; this.f = new Frame(TRAMP, f.globals, null); this.sleepUs(1e15); if (this.onIdle) this.onIdle(); return; } if (!p) { this.halted = true; if (!this.exitReason) this.exitReason = 'done'; return; } if (f.onRet) { v = f.onRet(v); if (v === undefined) return; } p.stack.push(v);
  }
  loadUser(name) {
    const file = name.replace(/\./g, '/') + '.py'; let code; try { code = compilePython(this.files.has(file) ? this.files.get(file) : LIBS[file], file); } catch (e) { if (!(e instanceof PySyntaxError)) throw e; const er = perr('SyntaxError', `${e.message} (${file}, строка ${e.line})`, e.hint); er.exc.tb = [{ file, line: e.line, name: '<module>' }]; throw er; }
    const g = new Map([['__name__', name]]), m = new PyModule(name, g); this.modules.set(name, m); const f = new Frame(code, g, this.f); f.onRet = () => m; this.f = f;
  }
  execStr(src, d) { const g = d instanceof PyDict ? new Map(O.toArr(this, d).map(k => [k, d.get(k)])) : d; let code; try { code = compilePython(src, '<string>'); } catch (e) { if (!(e instanceof PySyntaxError)) throw e; throw perr(e.type || 'SyntaxError', `${e.message} (строка ${e.line})`, e.hint); } const f = new Frame(code, g || this.f.globals, this.f); f.onRet = () => { if (d instanceof PyDict) g.forEach((v, k) => d.set(k, v)); return null; }; this.f = f; return BLOCK; }
  unbound(n) { return perr('NameError', `local variable referenced before assignment`, `Переменной ${n} ещё не присвоено значение внутри функции. Если она создана снаружи и ты меняешь её здесь, добавь в начало функции строку: global ${n}`); }
  noName(n, f) {
    const all = [...f.globals.keys(), ...this.builtins.keys(), ...f.code.slots]; const mods = { sleep: 'time', sleep_ms: 'time', sleep_us: 'time', ticks_ms: 'time', ticks_us: 'time', ticks_diff: 'time', Pin: 'machine', PWM: 'machine', ADC: 'machine', I2C: 'machine', Timer: 'machine', time_pulse_us: 'machine', disable_irq: 'machine', enable_irq: 'machine', NeoPixel: 'neopixel', sin: 'math', cos: 'math', pi: 'math', sqrt: 'math', atan2: 'math', array: 'array', machine: '', time: '', math: '', random: '' };
    let h; if (n in mods) h = mods[n] ? `Добавь в начало программы: from ${mods[n]} import ${n}` : `Добавь в начало программы: import ${n}`; else if (n === 'true' || n === 'false') h = 'В Python пишут True и False с большой буквы.'; else if (n === 'null') h = 'В Python пустое значение называется None.'; else h = near(n, all) || `Имя ${n} нигде не создано. Проверь написание и регистр букв.`;
    return perr('NameError', `name '${n}' isn't defined`, h);
  }
  vars() { // для окна отладки
    const f = this.top; if (!f) return []; const out = []; const push = (n, v, k) => { if (v === undefined || n.startsWith('.') || n.startsWith('__')) return; if (v instanceof Cell) v = v.v; if (v === undefined || v instanceof PyFunc || v instanceof PyNative || v instanceof PyModule || v instanceof PyClass || v instanceof PyType || v instanceof NType) return; let s; try { s = v && v.$t ? O.str(this, v) : v instanceof PyInst ? `<${v.cls.name}>` : O.repr(this, v); } catch { s = '?'; } out.push({ n, v: s.length > 160 ? s.slice(0, 160) + '…' : s, k, t: O.typeName(v) }); };
    if (this.lang === 'cpp') return this.cVars ? this.cVars() : []; if (!f.code.isModule) f.code.slots.forEach((n, i) => push(n, f.loc[i], 'local')); for (const [n, v] of f.globals) push(n, v, 'global'); return out;
  }
}
const CORE = new Set(['machine', 'time', 'utime', 'math', 'micropython', 'array', 'framebuf', 'sys', 'gc']);
const GEN_END = Symbol('gen_end');
const TRAMP = { slots: [], ops: [], args: [], lines: [], cells: [], free: [], name: '<native>', file: '' };
function wrapArr(c, v) { switch (c) { case 'b': return v << 24 >> 24; case 'B': return v & 255; case 'h': return v << 16 >> 16; case 'H': return v & 65535; case 'i': case 'l': return v | 0; case 'I': case 'L': return v >>> 0; } return v; }
export { wrapArr };
export function near(n, list) { // «возможно, ты имел в виду»
  let best = null, bd = 3; const a = n.toLowerCase(); for (const x of list) { if (!x || x.startsWith('__') || x.startsWith('.')) continue; const b = x.toLowerCase(); if (Math.abs(a.length - b.length) > 2) continue; const d = lev(a, b); if (d < bd && d < Math.max(a.length, b.length) / 2 + 0.5) { bd = d; best = x; } } return best ? `Возможно, имелось в виду ${best}.` : '';
}
function lev(a, b) { const p = Array.from({ length: b.length + 1 }, (_, i) => i); for (let i = 1; i <= a.length; i++) { let q = p[0]; p[0] = i; for (let j = 1; j <= b.length; j++) { const t = p[j]; p[j] = Math.min(p[j] + 1, p[j - 1] + 1, q + (a[i - 1] === b[j - 1] ? 0 : 1)); q = t; } } return p[b.length]; }
