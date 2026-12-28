// Объектная модель Python для виртуальной машины.
// int — JS number (или BigInt, если велико), float — PyFloat (одинарная точность, как на Pico),
// bool — true/false, None — null, str — JS string.

import { format as mpFloat, REPR } from './mpfloat.js';
export const FP = { dbl: false }; // dbl: двойная точность для задач с проверкой на тестах
export class PyFloat { constructor(v) { this.v = FP.dbl ? v : Math.fround(v); } }
export class PyList { constructor(a) { this.a = a; } }
export class PyTuple { constructor(a) { this.a = a; } }
export class PySlice { constructor(a, b, c) { this.a = a; this.b = b; this.c = c; } }
export class PyRange { constructor(a, b, c) { this.a = a; this.b = b; this.c = c; this.n = Math.max(0, Math.ceil((b - a) / c)); } }
export class PyBytes { constructor(b, mut = false) { this.b = b; this.mut = mut; } }
export class PyArray { constructor(code, a) { this.code = code; this.a = a; } }
export class PyFunc { constructor(code, globals, defs, kwdefs, closure) { this.code = code; this.globals = globals; this.defs = defs; this.kwdefs = kwdefs; this.closure = closure; this.name = code.name; } }
export class PyBound { constructor(self, fn) { this.self = self; this.fn = fn; } }
export class PyNative { constructor(name, fn) { this.name = name; this.fn = fn; } } // fn(vm, args, kw)
export class PyClass {
  constructor(name, bases, ns) { this.name = name; this.bases = bases; this.ns = ns; this.mro = [this]; for (const b of bases) for (const c of b.mro) if (!this.mro.includes(c)) this.mro.push(c); this.native = bases.map(b => b.native).find(Boolean) || null; }
  find(n) { for (const c of this.mro) { const v = c.ns.get(n); if (v !== undefined) return v; } return undefined; }
  isSub(o) { return this.mro.includes(o); }
}
export class PyInst { constructor(cls) { this.cls = cls; this.d = new Map(); } }
export class PyModule { constructor(name, ns) { this.name = name; this.ns = ns; } }
export class PyIter { constructor(next) { this.next = next; } } // next() → значение или undefined в конце
export class PyGen { constructor(frame) { this.frame = frame; this.done = false; this.running = false; } }
export class Cell { constructor(v) { this.v = v; } }
export class PyProp { constructor(get) { this.get = get; this.set = null; } }
export class PyStatic { constructor(f, cls) { this.f = f; this.cls = cls; } }
export class PySuper { constructor(cls, self) { this.cls = cls; this.self = self; } }
// Нативный тип: объект с таблицей методов. Экземпляры имеют поле $t.
export class NType { constructor(name, make, methods, consts = {}) { this.name = name; this.make = make; this.methods = methods; this.consts = consts; } }
// Тип-«конструктор» встроенного класса (int, str, list…)
export class PyType { constructor(name, make, test) { this.name = name; this.make = make; this.test = test; } }

export class PyErr extends Error { constructor(exc) { super('py'); this.exc = exc; } }

// ---- исключения
export const EXC = {};
function mk(name, base) { EXC[name] = new PyClass(name, base ? [EXC[base]] : [], new Map()); EXC[name].isExc = true; }
mk('BaseException'); mk('Exception', 'BaseException'); mk('KeyboardInterrupt', 'BaseException'); mk('SystemExit', 'BaseException'); mk('GeneratorExit', 'BaseException'); mk('StopAsyncIteration', 'Exception');
for (const [n, b] of [['StopIteration', 'Exception'], ['ArithmeticError', 'Exception'], ['ZeroDivisionError', 'ArithmeticError'], ['OverflowError', 'ArithmeticError'], ['LookupError', 'Exception'], ['IndexError', 'LookupError'], ['KeyError', 'LookupError'], ['TypeError', 'Exception'], ['ValueError', 'Exception'], ['UnicodeError', 'ValueError'], ['NameError', 'Exception'], ['AttributeError', 'Exception'], ['RuntimeError', 'Exception'], ['NotImplementedError', 'RuntimeError'], ['OSError', 'Exception'], ['ImportError', 'Exception'], ['MemoryError', 'Exception'], ['AssertionError', 'Exception'], ['SyntaxError', 'Exception'], ['IndentationError', 'SyntaxError'], ['EOFError', 'Exception']]) mk(n, b);
export function mkExc(cls, args) { const e = new PyInst(cls); e.args = args; return e; }
export function perr(name, msg, hint) { const e = mkExc(EXC[name], msg === undefined ? [] : [msg]); e.hint = hint; return new PyErr(e); }
export const isExcInst = e => e instanceof PyInst && e.cls.mro.includes(EXC.BaseException);

// ---- типы
export const ELL = { $t: { name: 'ellipsis', methods: {}, consts: {}, str: () => 'Ellipsis' } }; // значение …
export const pyNat = o => o.nat !== undefined && o.nat !== null && !o.nat.$t; // класс, унаследованный от list, dict, int…
export function typeName(v) {
  if (v === null || v === undefined) return 'NoneType';
  switch (typeof v) { case 'number': case 'bigint': return 'int'; case 'boolean': return 'bool'; case 'string': return 'str'; }
  if (v instanceof PyFloat) return 'float'; if (v instanceof PyList) return 'list'; if (v instanceof PyTuple) return 'tuple'; if (v instanceof PyDict) return v.ord ? 'OrderedDict' : 'dict';
  if (v instanceof PySet) return v.fz ? 'frozenset' : 'set'; if (v instanceof PyView) return 'dict_view'; if (v instanceof PyBytes) return v.view ? 'memoryview' : v.mut ? 'bytearray' : 'bytes'; if (v instanceof PyArray) return 'array'; if (v instanceof PyRange) return 'range';
  if (v instanceof PyFunc || v instanceof PyNative) return 'function'; if (v instanceof PyBound) return 'bound_method'; if (v instanceof PyClass || v instanceof PyType || v instanceof NType) return 'type';
  if (v instanceof PyInst) return v.cls.name; if (v instanceof PyModule) return 'module'; if (v instanceof PyGen) return 'generator'; if (v instanceof PySlice) return 'slice'; if (v.$t) return v.$t.name; return 'object';
}
export const isNum = v => typeof v === 'number' || v instanceof PyFloat || typeof v === 'boolean' || typeof v === 'bigint';
export const isInt = v => typeof v === 'number' || typeof v === 'boolean' || typeof v === 'bigint';
export const norm = b => (b >= -9007199254740991n && b <= 9007199254740991n) ? Number(b) : b;
export function num(v, what) { // к JS number
  if (typeof v === 'number') return v; if (v instanceof PyFloat) return v.v; if (typeof v === 'boolean') return v ? 1 : 0; if (typeof v === 'bigint') return Number(v);
  throw perr('TypeError', `can't convert ${typeName(v)} to float`, (what ? what + ': ' : '') + (v === null ? 'Значение None: возможно, функция ничего не вернула или измерение не удалось.' : typeof v === 'string' ? 'Это строка. Преврати её в число через int() или float().' : 'Нужно число.'));
}
export function int(v, what) {
  if (typeof v === 'number') return v; if (typeof v === 'boolean') return v ? 1 : 0; if (typeof v === 'bigint') return Number(v);
  throw perr('TypeError', `can't convert ${typeName(v)} to int`, v instanceof PyFloat ? `${what ? what + ': ' : ''}нужно целое число. Округли значение: int(x) или round(x).` : '');
}

// ---- словари и множества
export const ENV = { vm: null }; // работающая машина: нужна, чтобы вызвать __hash__ и __eq__ из словаря
export function hkey(v, m) {
  switch (typeof v) { case 'string': return 's' + v; case 'number': return v; case 'boolean': return v ? 1 : 0; case 'bigint': return 'b' + v; }
  if (v === null) return 'N'; if (v instanceof PyFloat) return Number.isInteger(v.v) ? v.v : 'f' + v.v;
  if (v instanceof PyTuple) return 't(' + v.a.map(x => { const k = hkey(x); return typeof k === 'object' ? 'o' + oid(k) : typeof k + k; }).join(',') + ')';
  if (v instanceof PyBytes && !v.mut) return 'y' + v.b.join(',');
  if (v instanceof PyList || v instanceof PyDict || v instanceof PySet || v instanceof PyBytes) throw perr('TypeError', `unsupported type for __hash__: '${typeName(v)}'`, 'Ключом словаря может быть число, строка или кортеж, но не список.');
  if (m && ENV.vm && v instanceof PyInst && v.cls.find('__eq__')) { const h = phash(v); for (const k of Map.prototype.keys.call(m)) if (k !== v && k instanceof PyInst && phash(k) === h && eq(ENV.vm, v, k)) return k; }
  return v;
}
let oidN = 0; const oids = new WeakMap(); export const oid = o => { let i = oids.get(o); if (!i) oids.set(o, i = ++oidN); return i; };
// Порядок элементов на плате задаёт хеш-таблица (py/map.c), а не порядок добавления. В задачах на тестах (FP.dbl) порядок как в обычном Python.
const ALLOC = [0, 2, 4, 6, 8, 10, 12, 17, 23, 29, 37, 47, 59, 73, 97, 127, 167, 223, 293, 389, 521, 691, 919, 1223, 1627, 2161, 3229, 4831, 7243, 10861, 16273, 24407, 36607, 54907], DEL = [null, 0], HS = new Map(), ENC = new TextEncoder();
const bhash = b => { let h = 5381; for (const c of b) h = (h * 33 ^ c) & 0xff; return h & 0xff || 1; }, small = x => (x << 1) >> 1;
const fhash = v => Number.isFinite(v) ? small(Math.max(-2147483648, Math.min(2147483647, Math.trunc(v)))) : 0; // порт rp2 берёт целую часть
export function phash(k) {
  switch (typeof k) { case 'string': { let h = HS.get(k); if (h === undefined) { h = bhash(ENC.encode(k)); if (HS.size < 4000) HS.set(k, h); } return h; } case 'boolean': return +k; case 'number': case 'bigint': return Number(BigInt.asIntN(31, BigInt(k))); }
  if (k === null) return 6; if (k instanceof PyFloat) return fhash(k.v); if (k instanceof PyBytes) return bhash(k.b); if (k instanceof PyTuple) return small(k.a.reduce((s, x) => s + phash(x) | 0, 0x10037a10)); if (ENV.vm && k instanceof PyInst) { const f = k.cls.find('__hash__'); if (f) return small(int(ENV.vm.callSync(f, [k]))); } return 0x20010000 + oid(k) * 16;
}
class HMap extends Map {
  constructor(n = 0, ord = FP.dbl) { super(); this.s = ord ? null : new Array(n); this.q = ord ? null : new Map(); }
  put(h, v, k) { const old = super.has(h); super.set(h, v); if (!old && this.s) this.place([h, phash(k) >>> 0]); }
  place(e) { let s = this.s.length ? this.s : this.grow(), p = e[1] % s.length, p0 = p, av = -1; for (;;) { const c = s[p]; if (c === undefined) { if (av < 0) av = p; break; } if (c === DEL && av < 0) av = p; p = (p + 1) % s.length; if (p === p0) { if (av >= 0) break; s = this.grow(); p = p0 = e[1] % s.length; } } s[av] = e; this.q.set(e[0], av); }
  grow() { const o = this.s, x = o.length + 1; this.s = new Array(ALLOC.find(n => n >= x) || x + (x >> 1) | 1); for (const e of o) if (e && e !== DEL) this.place(e); return this.s; }
  delete(h, mark) { if (!super.delete(h)) return false; if (this.s) { const p = this.q.get(h); this.q.delete(h); this.s[p] = !mark && this.s[(p + 1) % this.s.length] === undefined ? undefined : DEL; } return true; }
  clear() { super.clear(); if (this.s) { this.s = []; this.q.clear(); } }
  * walk() { for (let i = 0; i < this.s.length; i++) { const e = this.s[i]; if (e && e !== DEL) yield e[0]; } }
  * vals() { for (const h of this.walk()) yield super.get(h); }
  keys() { return this.s ? this.walk() : super.keys(); } values() { return this.s ? this.vals() : super.values(); }
  clone(f = x => x) { const r = new HMap(0, !this.s); for (const [h, v] of Map.prototype.entries.call(this)) Map.prototype.set.call(r, h, f(v)); if (this.s) { r.s = this.s.slice(); r.q = new Map(this.q); } return r; }
}
export class PyView { constructor(d, k) { this.d = d; this.k = k; } } // dict.items(), keys(), values()
const VIEW = { items: e => new PyTuple([e[0], e[1]]), keys: e => e[0], values: e => e[1] };
export class PyDict {
  constructor(n, ord) { this.m = new HMap(n, FP.dbl || ord); this.ord = !!ord; }
  get(k) { const e = this.m.get(hkey(k, this.m)); return e ? e[1] : undefined; }
  set(k, v) { const h = hkey(k, this.m), e = this.m.get(h); if (e) e[1] = v; else this.m.put(h, [k, v], k); }
  has(k) { return this.m.has(hkey(k, this.m)); } del(k) { return this.m.delete(hkey(k, this.m)); }
  get size() { return this.m.size; }
}
export class PySet { constructor(items = [], n = 0, fz = false) { this.m = new HMap(n); this.fz = fz; for (const i of items) this.add(i); } add(v) { const h = hkey(v, this.m); if (!this.m.has(h)) this.m.put(h, v, v); } copy() { const r = new PySet([], 0, this.fz); r.m = this.m.clone(); return r; } has(v) { return this.m.has(hkey(v, this.m)); } del(v) { return this.m.delete(hkey(v, this.m)); } get size() { return this.m.size; } }

export const setOp = {
  '|': (a, it) => { const r = a.copy(); for (const x of it) r.add(x); return r; }, '-': (a, it) => { const r = a.copy(); for (const x of it) r.del(x); return r; },
  '&': (a, it) => { const r = new PySet([], 0, false); for (const x of it) if (a.has(x)) r.add(x); return r; }, '^': (a, it) => { const r = a.copy(); for (const x of it) if (!r.del(x)) r.add(x); return r; },
};
// ---- истинность и сравнение
export function truth(vm, v) {
  if (v === true) return true; if (v === false || v === null || v === undefined) return false;
  switch (typeof v) { case 'number': return v !== 0; case 'string': return v !== ''; case 'bigint': return v !== 0n; }
  if (v instanceof PyFloat) return v.v !== 0; if (v instanceof PyList || v instanceof PyTuple || v instanceof PyArray) return v.a.length > 0;
  if (v instanceof PyDict || v instanceof PySet) return v.size > 0; if (v instanceof PyView) return v.d.size > 0; if (v instanceof PyBytes) return v.b.length > 0; if (v instanceof PyRange) return v.n > 0;
  if (v instanceof PyInst) { let m = v.cls.find('__bool__'); if (m) return truth(vm, vm.callSync(m, [v])); m = v.cls.find('__len__'); if (m) return truth(vm, vm.callSync(m, [v])); if (pyNat(v)) return truth(vm, v.nat); }
  return true;
}
export function eq(vm, a, b) {
  if (a === b) return true; if (a === null || b === null) return false;
  if (isNum(a) && isNum(b)) return (typeof a === 'bigint' || typeof b === 'bigint') && isInt(a) && isInt(b) ? BigInt(a) === BigInt(b) : num(a) === num(b);
  if (typeof a === 'string' || typeof b === 'string') return false;
  if ((a instanceof PyList && b instanceof PyList) || (a instanceof PyTuple && b instanceof PyTuple) || (a instanceof PyArray && b instanceof PyArray)) { if (a.a.length !== b.a.length) return false; for (let i = 0; i < a.a.length; i++) if (!eq(vm, a.a[i], b.a[i])) return false; return true; }
  if (a instanceof PyBytes && b instanceof PyBytes) return a.b.length === b.b.length && a.b.every((x, i) => x === b.b[i]);
  if (a instanceof PyDict && b instanceof PyDict) { if (a.size !== b.size) return false; for (const [h, e] of a.m) { const o = b.m.get(h); if (!o || !eq(vm, e[1], o[1])) return false; } return true; }
  if (a instanceof PySet && b instanceof PySet) { if (a.size !== b.size) return false; for (const h of a.m.keys()) if (!b.m.has(h)) return false; return true; }
  if (a instanceof PyInst) { const m = a.cls.find('__eq__'); if (m) return truth(vm, vm.callSync(m, [a, b])); if (pyNat(a)) return eq(vm, a.nat, b); }
  if (b instanceof PyInst) { const m = b.cls.find('__eq__'); if (m) return truth(vm, vm.callSync(m, [b, a])); if (pyNat(b)) return eq(vm, a, b.nat); }
  if (a.$t && a.$t.eq) return a.$t.eq(a, b);
  return false;
}
export function cmp(vm, a, b, op) { // возвращает -1/0/1 или NaN
  if (typeof a === 'number' && typeof b === 'number') return a < b ? -1 : a > b ? 1 : 0;
  if (isNum(a) && isNum(b)) { const x = num(a), y = num(b); return x < y ? -1 : x > y ? 1 : x === y ? 0 : NaN; }
  if (typeof a === 'string' && typeof b === 'string') return a < b ? -1 : a > b ? 1 : 0;
  if ((a instanceof PyList && b instanceof PyList) || (a instanceof PyTuple && b instanceof PyTuple)) { const n = Math.min(a.a.length, b.a.length); for (let i = 0; i < n; i++) if (!eq(vm, a.a[i], b.a[i])) return cmp(vm, a.a[i], b.a[i], op); return Math.sign(a.a.length - b.a.length); }
  if (a instanceof PySet && b instanceof PySet) { const sub = (x, y) => [...x.m.keys()].every(k => y.m.has(k)); const r = op[0] === '<' ? sub(a, b) : sub(b, a), ok = r && (op.length > 1 || a.size !== b.size); return op[0] === '<' ? (ok ? -1 : 1) : (ok ? 1 : -1); }
  const NM = { '<': '__lt__', '>': '__gt__', '<=': '__le__', '>=': '__ge__' }, SW = { '<': '__gt__', '>': '__lt__', '<=': '__ge__', '>=': '__le__' };
  for (const [x, y, t] of [[a, b, NM], [b, a, SW]]) if (x instanceof PyInst) { const m = x.cls.find(t[op]); if (m) { const r = truth(vm, vm.callSync(m, [x, y])); return op === '<' || op === '<=' ? (r ? -1 : 1) : (r ? 1 : -1); } }
  const hint = a === null || b === null ? 'Одно из значений — None. Сначала проверь: if x is not None.' : (typeof a === 'string' || typeof b === 'string') ? 'Нельзя сравнить число со строкой. Преврати строку в число через int() или float().' : '';
  throw perr('TypeError', `unsupported types for ${NM[op]}: '${typeName(a)}', '${typeName(b)}'`, hint);
}

// ---- арифметика
const DUN = { '+': 'add', '-': 'sub', '*': 'mul', '/': 'truediv', '//': 'floordiv', '%': 'mod', '**': 'pow', '&': 'and', '|': 'or', '^': 'xor', '<<': 'lshift', '>>': 'rshift', '@': 'matmul' };
function noBin(vm, op, a, b) {
  for (const [x, y, p] of [[a, b, '__'], [b, a, '__r']]) if (x instanceof PyInst) { const m = x.cls.find(p + DUN[op] + '__'); if (m) return vm.callSync(m, [x, y]); }
  let hint = '';
  if (a === null || b === null) hint = 'Одно из значений — None. Возможно, функция ничего не вернула (нет return) или датчик не дал измерения.';
  else if (op === '+' && (typeof a === 'string') !== (typeof b === 'string')) hint = 'Строку нельзя сложить с числом. Преврати число в текст: str(x), или используй f-строку.';
  else if (a instanceof PyFunc || b instanceof PyFunc || a instanceof PyBound || b instanceof PyBound) hint = 'Одно из значений — функция. Возможно, забыты скобки вызова: f().';
  throw perr('TypeError', `unsupported types for __${DUN[op]}__: '${typeName(a)}', '${typeName(b)}'`, hint);
}
const big = v => BigInt(typeof v === 'boolean' ? (v ? 1 : 0) : v);
const zdiv = () => perr('ZeroDivisionError', 'divide by zero', 'Проверь делитель: он стал равен нулю. Частый случай — одинаковые значения белого и чёрного при калибровке.');
function arith(op, fi, ff, fb) {
  return (vm, a, b) => {
    if (typeof a === 'number' && typeof b === 'number') { const r = fi(a, b); if (typeof r === 'number' && (r > 9007199254740991 || r < -9007199254740991)) return norm(fb(BigInt(a), BigInt(b))); return r; }
    if (a instanceof PyFloat) { if (b instanceof PyFloat) return new PyFloat(ff(a.v, b.v)); if (isNum(b)) return new PyFloat(ff(a.v, num(b))); }
    else if (b instanceof PyFloat && isNum(a)) return new PyFloat(ff(num(a), b.v));
    if (isInt(a) && isInt(b)) { if (typeof a === 'bigint' || typeof b === 'bigint') { const r = fb(big(a), big(b)); return r instanceof PyFloat ? r : norm(r); } return fi(+a, +b); }
    const s = seqOp(op, a, b); if (s !== undefined) return s;
    return noBin(vm, op, a, b);
  };
}
function seqOp(op, a, b) {
  if (op === '+') {
    if (typeof a === 'string' && typeof b === 'string') return a + b;
    if (a instanceof PyList && b instanceof PyList) return new PyList(a.a.concat(b.a));
    if (a instanceof PyTuple && b instanceof PyTuple) return new PyTuple(a.a.concat(b.a));
    if (a instanceof PyBytes && b instanceof PyBytes) { const r = new Uint8Array(a.b.length + b.b.length); r.set(a.b); r.set(b.b, a.b.length); return new PyBytes(r, a.mut); }
  } else if (op === '*') {
    if (isInt(a) && !isInt(b)) [a, b] = [b, a];
    if (isInt(b)) { const n = Math.max(0, Number(b)); if (n > 1e6) throw perr('MemoryError', 'memory allocation failed');
      if (typeof a === 'string') return a.repeat(n); const rep = x => { const r = []; for (let i = 0; i < n; i++) for (const y of x) r.push(y); return r; };
      if (a instanceof PyList) return new PyList(rep(a.a)); if (a instanceof PyTuple) return new PyTuple(rep(a.a)); if (a instanceof PyBytes) return new PyBytes(Uint8Array.from(rep([...a.b])), a.mut); }
  } else if (a instanceof PySet && b instanceof PySet) {
    if (setOp[op]) return setOp[op](a, b.m.values());
  }
  return undefined;
}
const fdiv = (a, b) => { if (b === 0) throw zdiv(); return Math.floor(a / b); };
const fmod = (a, b) => { if (b === 0) throw zdiv(); const r = a % b; return r !== 0 && (r < 0) !== (b < 0) ? r + b : r + 0; };
const bdiv = (a, b) => { if (b === 0n) throw zdiv(); let q = a / b; if ((a % b !== 0n) && ((a < 0n) !== (b < 0n))) q -= 1n; return q; };
const mod_ = arith('%', fmod, fmod, (a, b) => a - bdiv(a, b) * b);
function bitop(op, f32, fb) {
  return (vm, a, b) => {
    if (isInt(a) && isInt(b)) { const x = +a.toString(), y = +b.toString(); if (typeof a !== 'bigint' && typeof b !== 'bigint' && (x | 0) === x && (y | 0) === y && f32) return f32(x, y); return norm(fb(big(a), big(b))); }
    const s = seqOp(op, a, b); if (s !== undefined) return s;
    if (a instanceof PyFloat || b instanceof PyFloat) throw perr('TypeError', `unsupported types for __${DUN[op]}__: '${typeName(a)}', '${typeName(b)}'`, 'Побитовые операции работают только с целыми числами.');
    return noBin(vm, op, a, b);
  };
}
const shl = (vm, a, b) => { if (isInt(a) && isInt(b)) { const n = Number(b); if (n < 0) throw perr('ValueError', 'negative shift count'); if (n > 4096) throw perr('MemoryError', 'memory allocation failed'); const r = Number(a) * 2 ** n; return Math.abs(r) < 9e15 ? r : norm(big(a) << BigInt(n)); } return noBin(vm, '<<', a, b); };
const shr = (vm, a, b) => { if (isInt(a) && isInt(b)) { const n = Number(b); if (n < 0) throw perr('ValueError', 'negative shift count'); return typeof a === 'bigint' ? norm(a >> BigInt(n)) : Math.floor(Number(a) / 2 ** n); } return noBin(vm, '>>', a, b); };
export const BINOPS = {
  '+': arith('+', (a, b) => a + b, (a, b) => a + b, (a, b) => a + b),
  '-': arith('-', (a, b) => a - b, (a, b) => a - b, (a, b) => a - b),
  '*': arith('*', (a, b) => a * b, (a, b) => a * b, (a, b) => a * b),
  '/': arith('/', (a, b) => { if (b === 0) throw zdiv(); return new PyFloat(a / b); }, (a, b) => { if (b === 0) throw zdiv(); return a / b; }, (a, b) => new PyFloat(Number(a) / Number(b))),
  '//': arith('//', fdiv, fdiv, bdiv),
  '%': (vm, a, b) => typeof a === 'string' ? percentFmt(vm, a, b) : mod_(vm, a, b),
  '**': arith('**', (a, b) => b < 0 ? new PyFloat(a ** b) : a ** b, (a, b) => { const r = a ** b; if (Number.isNaN(r)) throw perr('ValueError', 'complex values not supported', 'Отрицательное число нельзя возвести в дробную степень.'); return r; }, (a, b) => a ** b),
  '&': bitop('&', (a, b) => a & b, (a, b) => a & b), '|': bitop('|', (a, b) => a | b, (a, b) => a | b), '^': bitop('^', (a, b) => a ^ b, (a, b) => a ^ b),
  '<<': shl, '>>': shr, '@': (vm, a, b) => noBin(vm, '@', a, b),
};
for (const op of ['&', '|', '^']) { const f = BINOPS[op]; const js = { '&': (a, b) => a && b, '|': (a, b) => a || b, '^': (a, b) => a !== b }[op]; BINOPS[op] = (vm, a, b) => typeof a === 'boolean' && typeof b === 'boolean' ? js(a, b) : f(vm, typeof a === 'boolean' && isInt(b) ? +a : a, typeof b === 'boolean' && isInt(a) ? +b : b); }
export const UNOPS = {
  '-': (vm, a) => typeof a === 'number' ? -a + 0 : a instanceof PyFloat ? new PyFloat(-a.v) : typeof a === 'boolean' ? -a : typeof a === 'bigint' ? -a : inst1(vm, a, '__neg__', '-'),
  '+': (vm, a) => typeof a === 'boolean' ? +a : isNum(a) ? a : inst1(vm, a, '__pos__', '+'),
  '~': (vm, a) => isInt(a) ? (typeof a === 'bigint' ? ~a : -Number(a) - 1) : inst1(vm, a, '__invert__', '~'),
};
function inst1(vm, a, m, op) { if (a instanceof PyInst) { const f = a.cls.find(m); if (f) return vm.callSync(f, [a]); } throw perr('TypeError', `unsupported type for ${m}: '${typeName(a)}'`); }
export function contains(vm, item, box) {
  if (typeof box === 'string') { if (typeof item !== 'string') throw perr('TypeError', "can't convert '" + typeName(item) + "' object to str implicitly"); return box.includes(item); }
  if (box instanceof PyList || box instanceof PyTuple || box instanceof PyArray) return box.a.some(x => eq(vm, x, item));
  if (box instanceof PyDict || box instanceof PySet) return box.has(item);
  if (box instanceof PyRange) { if (!isNum(item)) return false; const k = (num(item) - box.a) / box.c; return Number.isInteger(k) && k >= 0 && k < box.n; }
  if (box instanceof PyBytes) return isInt(item) && box.b.includes(Number(item));
  if (box instanceof PyInst) { const m = box.cls.find('__contains__'); if (m) return truth(vm, vm.callSync(m, [box, item])); if (pyNat(box)) return contains(vm, item, box.nat); }
  if (isNum(box) || box === null) throw perr('TypeError', `unsupported types for : '${typeName(box)}', '${typeName(item)}'`, `Справа от in должен быть список, строка или словарь, а там ${box === null ? 'None' : 'число'}.`);
  if (box instanceof PyView && box.k === 'keys') return box.d.has(item);
  const it = getIter(vm, box); for (let v; (v = it.next()) !== undefined;) if (eq(vm, v, item)) return true; return false;
}
export const CMPOPS = {
  '==': eq, '!=': (vm, a, b) => { if (a instanceof PyInst) { const m = a.cls.find('__ne__'); if (m) return truth(vm, vm.callSync(m, [a, b])); } return !eq(vm, a, b); },
  '<': (vm, a, b) => typeof a === 'number' && typeof b === 'number' ? a < b : cmp(vm, a, b, '<') < 0, '>': (vm, a, b) => typeof a === 'number' && typeof b === 'number' ? a > b : cmp(vm, a, b, '>') > 0,
  '<=': (vm, a, b) => { if (typeof a === 'number' && typeof b === 'number') return a <= b; return cmp(vm, a, b, '<=') <= 0; }, '>=': (vm, a, b) => { if (typeof a === 'number' && typeof b === 'number') return a >= b; return cmp(vm, a, b, '>=') >= 0; },
  'is': (vm, a, b) => a === b || (a instanceof PyFloat && b instanceof PyFloat && a.v === b.v), 'is not': (vm, a, b) => a !== b,
  'in': contains, 'not in': (vm, a, b) => !contains(vm, a, b),
};

// ---- итерация
export function getIter(vm, v) {
  if (v instanceof PyIter) return v;
  if (v instanceof PyList || v instanceof PyTuple || v instanceof PyArray) { let i = 0; const wrap = v instanceof PyArray && v.isF; return new PyIter(() => i < v.a.length ? (wrap ? new PyFloat(v.a[i++]) : v.a[i++]) : undefined); }
  if (v instanceof PyRange) { let i = 0; return new PyIter(() => i < v.n ? v.a + v.c * i++ : undefined); }
  if (typeof v === 'string') { let i = 0; const cs = [...v]; return new PyIter(() => cs[i++]); }
  if (v instanceof PyDict) { const it = v.m.values(); return new PyIter(() => { const r = it.next(); return r.done ? undefined : r.value[0]; }); }
  if (v instanceof PySet) { const it = v.m.values(); return new PyIter(() => it.next().value); }
  if (v instanceof PyView) { const it = v.d.m.values(), f = VIEW[v.k]; return new PyIter(() => { const r = it.next(); return r.done ? undefined : f(r.value); }); }
  if (v instanceof PyBytes) { let i = 0; return new PyIter(() => v.b[i++]); }
  if (v instanceof PyGen) return new PyIter(() => vm.genNext(v));
  if (v instanceof PyInst) {
    const m = v.cls.find('__iter__'); if (m) { const it = vm.callSync(m, [v]); return it === v ? instIter(vm, v) : getIter(vm, it); }
    if (v.cls.find('__next__')) return instIter(vm, v);
    const g = v.cls.find('__getitem__'); if (g) { let i = 0; return new PyIter(() => { try { return vm.callSync(g, [v, i++]); } catch (e) { if (e instanceof PyErr && e.exc.cls.isSub(EXC.IndexError)) return undefined; throw e; } }); }
    if (pyNat(v)) return getIter(vm, v.nat);
  }
  if (v && v.$t && v.$t.iter) return v.$t.iter(vm, v);
  throw perr('TypeError', `'${typeName(v)}' object isn't iterable`, isInt(v) ? 'Чтобы повторить что-то n раз, пиши: for i in range(n):' : v === null ? 'Значение None нельзя перебрать в цикле.' : '');
}
function instIter(vm, v) { const nx = v.cls.find('__next__'); const it = new PyIter(() => { try { return vm.callSync(nx, [v]); } catch (e) { if (e instanceof PyErr && e.exc.cls.isSub(EXC.StopIteration)) { it.val = e.exc.args && e.exc.args.length ? e.exc.args[0] : null; return undefined; } throw e; } }); return it; }
export function toArr(vm, v) {
  if (v instanceof PyList || v instanceof PyTuple) return v.a.slice();
  const it = getIter(vm, v), r = []; for (let x; (x = it.next()) !== undefined;) { r.push(x); if (r.length > 2e6) throw perr('MemoryError', 'memory allocation failed'); } return r;
}

// ---- строки
export function fmtG(v, p = 7) {
  if (Number.isNaN(v)) return 'nan'; if (!Number.isFinite(v)) return v > 0 ? 'inf' : '-inf'; if (v === 0) return Object.is(v, -0) ? '-0.0' : '0.0';
  if (FP.dbl && p === 7) { const t = String(v), x = Math.abs(v); if (x >= 1e16 || x < 1e-4) { let [m, q] = v.toExponential().split('e'); return m + 'e' + q[0] + q.slice(1).padStart(2, '0'); } return t.includes('.') ? t : t + '.0'; }
  if (!FP.dbl) { const t = mpFloat(v, 'g', p === 7 ? REPR : p); return /[.en]/.test(t) ? t : t + '.0'; }
  let s = v.toPrecision(p); const e = Math.floor(Math.log10(Math.abs(Number(s))));
  if (e < -4 || e >= p + 9) { s = Number(s).toExponential(); let [m, x] = s.split('e'); const sg = x[0]; x = x.slice(1).padStart(2, '0'); return m + 'e' + sg + x; }
  s = String(Number(s)); if (s.includes('e')) s = Number(s).toFixed(10).replace(/0+$/, ''); return s.includes('.') ? s : s + '.0';
}
export function repr(vm, v) {
  if (typeof v === 'string') { const q = v.includes("'") && !v.includes('"') ? '"' : "'"; return q + v.replace(/\\/g, '\\\\').replace(/\n/g, '\\n').replace(/\r/g, '\\r').replace(/\t/g, '\\t').replace(new RegExp(q, 'g'), '\\' + q) + q; }
  return str(vm, v, true);
}
export function str(vm, v, r = false) {
  if (v === null || v === undefined) return 'None'; if (v === true) return 'True'; if (v === false) return 'False';
  switch (typeof v) { case 'string': return v; case 'number': return String(v === 0 ? 0 : v).includes('e') ? BigInt(v).toString() : String(v === 0 ? 0 : v); case 'bigint': return v.toString(); }
  if (v instanceof PyFloat) return fmtG(v.v);
  if (v instanceof PyList) return '[' + v.a.map(x => repr(vm, x)).join(', ') + ']';
  if (v instanceof PyTuple) return '(' + v.a.map(x => repr(vm, x)).join(', ') + (v.a.length === 1 ? ',)' : ')');
  if (v instanceof PyDict) { const s = '{' + [...v.m.values()].map(e => repr(vm, e[0]) + ': ' + repr(vm, e[1])).join(', ') + '}'; return v.ord ? `OrderedDict(${s})` : s; }
  if (v instanceof PySet) { const s = v.size ? '{' + [...v.m.values()].map(x => repr(vm, x)).join(', ') + '}' : ''; return v.fz ? `frozenset(${s})` : s || 'set()'; }
  if (v instanceof PyView) return `dict_${v.k}([${toArr(vm, v).map(x => repr(vm, x)).join(', ')}])`;
  if (v instanceof PyBytes) { const s = [...v.b].map(c => c === 92 ? '\\\\' : c === 39 ? "\\'" : c === 10 ? '\\n' : c === 13 ? '\\r' : c === 9 ? '\\t' : c >= 32 && c < 127 ? String.fromCharCode(c) : '\\x' + c.toString(16).padStart(2, '0')).join(''); return v.mut ? `bytearray(b'${s}')` : `b'${s}'`; }
  if (v instanceof PyArray) return `array('${v.code}'${v.a.length ? ', [' + v.a.map(x => v.isF ? fmtG(x) : x).join(', ') + ']' : ''})`;
  if (v instanceof PyRange) return `range(${v.a}, ${v.b}${v.c !== 1 ? ', ' + v.c : ''})`;
  if (v instanceof PyFunc) return `<function ${v.name}>`; if (v instanceof PyNative) return `<function ${v.name}>`; if (v instanceof PyBound) return `<bound_method>`;
  if (v instanceof PyClass) return `<class '${v.name}'>`; if (v instanceof PyType || v instanceof NType) return `<class '${v.name}'>`; if (v instanceof PyModule) return `<module '${v.name}'>`; if (v instanceof PyGen) return `<generator object '${v.frame.code.name}' at 20001${(0x100 + oid(v) * 16).toString(16)}>`;
  if (v instanceof PyInst) {
    let m = (!r && v.cls.find('__str__')) || v.cls.find('__repr__') || (r ? null : null); if (m) return str(vm, vm.callSync(m, [v]));
    if (isExcInst(v)) { const a = v.args || []; if (!r && !FP.dbl && v.cls === EXC.OSError && a.length === 2 && ERRNO[a[0]]) return `[Errno ${a[0]}] ${ERRNO[a[0]]}: ${str(vm, a[1])}`; if (r) return v.cls.name + '(' + a.map(x => repr(vm, x)).join(', ') + (a.length === 1 ? ',' : '') + ')'; return a.length === 0 ? '' : a.length === 1 ? (FP.dbl && v.cls.isSub(EXC.KeyError) ? repr(vm, a[0]) : v.cls.isSub(EXC.OSError) && ERRNO[a[0]] ? `[Errno ${a[0]}] ${ERRNO[a[0]]}` : str(vm, a[0])) : '(' + a.map(x => repr(vm, x)).join(', ') + ')'; }
    if (pyNat(v)) return r ? repr(vm, v.nat) : str(vm, v.nat);
    return `<${v.cls.name} object at 20001${(0x100 + oid(v) * 16).toString(16)}>`;
  }
  if (v.$t) return v.$t.str ? v.$t.str(v) : `<${v.$t.name}>`; return String(v);
}
export const ERRNO = { 1: 'EPERM', 2: 'ENOENT', 5: 'EIO', 9: 'EBADF', 11: 'EAGAIN', 12: 'ENOMEM', 13: 'EACCES', 17: 'EEXIST', 19: 'ENODEV', 21: 'EISDIR', 22: 'EINVAL', 95: 'EOPNOTSUPP', 98: 'EADDRINUSE', 103: 'ECONNABORTED', 104: 'ECONNRESET', 105: 'ENOBUFS', 107: 'ENOTCONN', 110: 'ETIMEDOUT', 111: 'ECONNREFUSED', 113: 'EHOSTUNREACH', 114: 'EALREADY', 115: 'EINPROGRESS' };
// форматирование по спецификации (f-строки, format)
export function fmtSpec(vm, v, spec) {
  if (!spec) return str(vm, v);
  const m = /^(?:(.)?([<>=^]))?([+\- ])?(#)?(0)?(\d+)?([,_])?(?:\.(\d+))?([bcdeEfFgGnosxX%])?$/u.exec(spec);
  if (!m) throw perr('ValueError', 'invalid format specifier', `Формат «${spec}» не распознан. Примеры: {x:.2f}, {n:5d}, {n:08b}.`);
  let [, fill, align, sign, alt, zero, width, comma, prec, type] = m; width = width ? +width : 0; if (zero && !align) { fill = '0'; align = '='; } fill = fill || ' ';
  let s, neg = '';
  if (typeof v === 'string' || (!isNum(v))) { if (type && type !== 's') throw perr('ValueError', `unknown format code '${type}' for object of type '${typeName(v)}'`, v === null ? 'Значение None нельзя отформатировать как число.' : ''); s = str(vm, v); if (prec !== undefined) s = s.slice(0, +prec); align = align && align !== '=' ? align : '<'; }
  else {
    const isF = v instanceof PyFloat; if (!type) type = isF ? (prec !== undefined ? 'g' : 'r') : 'd'; if (typeof v === 'boolean') v = +v;
    if ('dbxXoc'.includes(type)) {
      if (isF) throw perr('ValueError', `unknown format code '${type}' for object of type 'float'`, 'Для дробного числа используй f, например {x:.1f}, или округли его через int().');
      let b = BigInt(v); if (b < 0n) { neg = '-'; b = -b; }
      s = type === 'c' ? String.fromCodePoint(Number(b)) : b.toString({ d: 10, b: 2, x: 16, X: 16, o: 8 }[type]); if (type === 'X') s = s.toUpperCase(); if (alt) neg += { b: '0b', x: '0x', X: '0X', o: '0o' }[type] || '';
    } else {
      let x = num(v); if (x < 0 || Object.is(x, -0)) { neg = '-'; x = -x; }
      const p = prec !== undefined ? +prec : 6;
      if (!FP.dbl) s = type === '%' ? mpFloat(Math.fround(x * 100), 'f', p) + '%' : mpFloat(x, type === 'n' || type === 'r' ? 'g' : type, p); else
      if (!Number.isFinite(x)) s = Number.isNaN(x) ? 'nan' : 'inf';
      else if (type === 'f' || type === 'F' || type === 'n') s = toFixedR(x, p); else if (type === '%') s = toFixedR(x * 100, p) + '%';
      else if (type === 'e' || type === 'E') { s = x.toExponential(p).replace(/e([+-])(\d)$/, 'e$10$2'); if (type === 'E') s = s.toUpperCase(); }
      else if (type === 'r') s = fmtG(x); else { s = fmtG(x, Math.max(1, p)); s = s.replace(/\.0$/, ''); }
    }
    if (comma && (FP.dbl || !'eEfFgGnr%'.includes(type))) s = s.replace(/^\d+/, d => d.replace(/\B(?=(\d{3})+$)/g, comma));
    if (!neg && sign === '+') neg = '+'; else if (!neg && sign === ' ') neg = ' '; align = align || '>';
  }
  const len = [...s].length + neg.length; if (len >= width) return neg + s; const pad = width - len;
  if (align === '=') return neg + fill.repeat(pad) + s; s = neg + s; if (align === '<') return s + fill.repeat(pad); if (align === '>') return fill.repeat(pad) + s; const l = pad >> 1; return fill.repeat(l) + s + fill.repeat(pad - l);
}
const toFixedR = (x, p) => x < 1e21 ? x.toFixed(Math.min(p, 60)) : String(BigInt(Math.round(x))) + (p ? '.' + '0'.repeat(p) : '');
export function percentFmt(vm, f, args) {
  const a = args instanceof PyTuple ? args.a : [args]; let i = 0;
  const out = f.replace(/%(?:\((\w+)\))?([-+ 0#]*)(\*|\d+)?(?:\.(\d+))?([\s\S]?)/g, (m, key, flags, w, p, t, pos) => {
    if (t === '%') return '%'; let v; if (!t) throw perr('ValueError', 'incomplete format', 'После знака % нет буквы формата. Сам знак процента пишется %%.');
    if (!'diouxXeEfFgGcrsa'.includes(t)) throw perr('ValueError', `unsupported format character '${t}' (0x${t.codePointAt(0).toString(16)}) at index ${pos + m.length - 1}`, 'Бывают %d, %s, %f, %x. Сам знак процента пишется %%.');
    if (w === '*') w = String(int(a[i++]));
    if (key) v = args.get(key); else { if (i >= a.length) throw perr('TypeError', 'format string needs more arguments', 'В строке больше знаков %, чем значений после неё.'); v = a[i++]; }
    if (t === 'r' || t === 'a') { v = repr(vm, v); t = 's'; } if (t === 's') { v = str(vm, v); return fmtSpec(vm, v, (flags.includes('-') ? '<' : '>') + (w || '') + (p !== undefined ? '.' + p : '') + 's'); }
    if (t === 'c') return typeof v === 'string' ? v : String.fromCharCode(v);
    if ('diu'.includes(t)) { t = 'd'; if (v instanceof PyFloat) v = Math.trunc(v.v); }
    if (!isNum(v)) throw perr('TypeError', FP.dbl ? `%${t}: a number is required, not ${typeName(v)}` : `can't convert ${typeName(v)} to ${'eEfFgG'.includes(t) ? 'float' : 'int'}`, v === null ? 'Вместо числа пришло None. Сначала проверь значение.' : '');
    return fmtSpec(vm, v, (flags.includes('-') ? '<' : '') + (flags.includes('+') ? '+' : flags.includes(' ') ? ' ' : '') + (flags.includes('#') ? '#' : '') + (flags.includes('0') && !flags.includes('-') ? '0' : '') + (w || '') + (p !== undefined && t !== 'd' ? '.' + p : '') + t);
  });
  if (!(args instanceof PyDict) && i < a.length) throw perr('TypeError', 'format string didn\'t convert all arguments', 'Значений больше, чем знаков % в строке.');
  return out;
}
export function strFormat(vm, f, args, kw) {
  let auto = 0, man = false; const mix = to => perr('ValueError', `can't switch from ${to ? 'manual field specification to automatic field numbering' : 'automatic field numbering to manual field specification'}`, 'В одной строке format нельзя смешивать {} и {0}.');
  const go = (s) => { let out = '', i = 0; while (i < s.length) { const c = s[i];
    if (c === '{') { if (s[i + 1] === '{') { out += '{'; i += 2; continue; } let d = 1, j = i + 1; while (j < s.length && d) { if (s[j] === '{') d++; if (s[j] === '}') d--; j++; } if (d) throw perr('ValueError', FP.dbl ? "single '{' encountered in format string" : "unmatched '{' in format");
      const body = s.slice(i + 1, j - 1); const m = /^([^:!]*)(?:!([rs]))?(?::(.*))?$/s.exec(body); let [, name, conv, spec] = m; let v; const p = /^(\w*)(.*)$/.exec(name);
      if (p[1] === '') { if (man) throw mix(1); v = args[auto++]; } else if (/^\d+$/.test(p[1])) { if (auto) throw mix(0); man = true; v = args[+p[1]]; } else v = kw ? kw.get(p[1]) : undefined;
      if (v === undefined) throw perr(/^\d*$/.test(p[1]) ? 'IndexError' : 'KeyError', /^\d*$/.test(p[1]) ? 'tuple index out of range' : p[1], 'В строке .format() больше скобок {}, чем аргументов.');
      for (const q of p[2].matchAll(/\.(\w+)|\[([^\]]+)\]/g)) v = q[1] ? vm.getattr(v, q[1]) : vm.getitem(v, /^\d+$/.test(q[2]) ? +q[2] : q[2]);
      if (conv === 'r') v = repr(vm, v); out += fmtSpec(vm, v, spec ? go(spec) : ''); i = j; continue; }
    if (c === '}') { if (s[i + 1] !== '}') throw perr('ValueError', "single '}' encountered in format string", 'Сама фигурная скобка в format пишется дважды: }}.'); i += 2; out += '}'; continue; } out += c; i++; } return out; };
  return go(f);
}
// индексы
export function seqIndex(i, n, kind) { if (kind === 'str') kind = 'string'; if (!isInt(i)) throw perr('TypeError', `${kind} indices must be integers, not ${typeName(i)}`, i instanceof PyFloat ? 'Индекс должен быть целым: int(x) или деление //.' : 'Индекс должен быть целым числом.'); const k = int(i); const j = k < 0 ? k + n : k; if (j < 0 || j >= n) throw perr('IndexError', `${kind} index out of range`, n ? `В ${kind === 'string' ? 'строке' : 'списке'} ${n} эл., допустимые индексы от 0 до ${n - 1}, а запрошен ${k}.` : 'Список пустой.'); return j; }
export function sliceIdx(s, n, any) {
  const c = s.c === null ? 1 : int(s.c); if (c === 0) throw perr('ValueError', 'slice step cannot be zero');
  if (c !== 1 && !any && !FP.dbl) throw perr('NotImplementedError', 'only slices with step=1 (aka None) are supported', 'MicroPython умеет срезы с шагом только у списков. Преврати в список: list(s)[::-1]; строку потом собери через "".join(...).');
  const cl = (v, d) => { if (v === null) return d; v = int(v); if (v < 0) v += n; return c > 0 ? Math.min(Math.max(v, 0), n) : Math.min(Math.max(v, -1), n - 1); };
  const a = cl(s.a, c > 0 ? 0 : n - 1), b = cl(s.b, c > 0 ? n : -1), r = []; if (c > 0) for (let i = a; i < b; i += c) r.push(i); else for (let i = a; i > b; i += c) r.push(i); return { r, a, b, c };
}
