// Общие части генератора C++: арифметика с переполнением как на плате, сравнение типов, копирование значений.
import { T } from './cparse.js';
import { perr } from './pyobj.js';
import { copyView } from './cmem.js';

export const fr = Math.fround; export const isP = t => t.k === 'p' || t.k === 'enum'; export const pt = t => t.k === 'enum' ? T.int : t; export const isI = t => t.k === 'enum' || (t.k === 'p' && !t.fl && t !== T.void); export const isF = t => t.k === 'p' && t.fl;
export const w64 = (v, s) => Math.abs(v) <= 9007199254740991 && (s || v >= 0) ? v : Number(s ? BigInt.asIntN(64, BigInt(Math.trunc(v))) : BigInt.asUintN(64, BigInt(Math.trunc(v))));
export const WR = { bool: v => v ? 1 : 0, char: v => v & 255, int8_t: v => v << 24 >> 24, uint8_t: v => v & 255, int16_t: v => v << 16 >> 16, uint16_t: v => v & 65535, int: v => v | 0, 'unsigned int': v => v >>> 0, 'long long': v => w64(v, 1), 'unsigned long long': v => w64(v, 0) };
export const F2I = { int: v => v !== v ? 0 : v >= 2147483647 ? 2147483647 : v <= -2147483648 ? -2147483648 : v | 0, 'unsigned int': v => v !== v || v <= 0 ? 0 : v >= 4294967295 ? 4294967295 : v >>> 0 };
const f2i = n => F2I[n] || (n === 'bool' ? v => v !== 0 ? 1 : 0 : n.includes('long') ? v => Math.trunc(v) : v => WR[n](F2I.int(v)));
export const f2iF = {}; for (const n in WR) f2iF[n] = f2i(n);
export const mkp = (a, i) => ({ a, i }); export const load = (a, i) => a[i]; export const store = (a, i, v) => (a[i] = v); export const dec0 = a => ({ a, i: 0 });
export const idiv = (a, b, vm) => { if (b === 0) { vm.sim.notice('div0' + vm.curLine, `Деление целых чисел на ноль (строка ${vm.curLine}). На Pico 2 результат будет 0.`); return 0; } return Math.trunc(a / b); };
export const irem = (a, b, vm) => { if (b === 0) { vm.sim.notice('div0' + vm.curLine, `Остаток от деления на ноль (строка ${vm.curLine}).`); return 0; } return a % b; };
export const AR = {
  int: { '+': (a, b) => (a + b) | 0, '-': (a, b) => (a - b) | 0, '*': Math.imul && ((a, b) => Math.imul(a, b)), '/': (a, b, vm) => idiv(a, b, vm) | 0, '%': (a, b, vm) => irem(a, b, vm) | 0, '&': (a, b) => a & b, '|': (a, b) => a | b, '^': (a, b) => a ^ b, '<<': (a, b) => a << b, '>>': (a, b) => a >> b },
  uint: { '+': (a, b) => (a + b) >>> 0, '-': (a, b) => (a - b) >>> 0, '*': (a, b) => Math.imul(a, b) >>> 0, '/': (a, b, vm) => idiv(a, b, vm) >>> 0, '%': (a, b, vm) => irem(a, b, vm) >>> 0, '&': (a, b) => (a & b) >>> 0, '|': (a, b) => (a | b) >>> 0, '^': (a, b) => (a ^ b) >>> 0, '<<': (a, b) => (a << b) >>> 0, '>>': (a, b) => a >>> b },
  float: { '+': (a, b) => fr(a + b), '-': (a, b) => fr(a - b), '*': (a, b) => fr(a * b), '/': (a, b) => fr(a / b) }, double: { '+': (a, b) => a + b, '-': (a, b) => a - b, '*': (a, b) => a * b, '/': (a, b) => a / b },
}; const big = (f, s) => (a, b) => Number(s ? BigInt.asIntN(64, f(BigInt(a), BigInt(b))) : BigInt.asUintN(64, f(BigInt(a), BigInt(b))));
// числа больше 2^53 хранятся приближённо: BIG.lost запоминает, что результат перестал быть точным
export const BIG = { lost: false }; const E15 = 9007199254740991;
const lossy = (a, b, op) => { if (BIG.lost || !Number.isInteger(a) || !Number.isInteger(b)) return; const x = BigInt(a), y = BigInt(b), z = op === '*' ? x * y : op === '+' ? x + y : x - y; if (BigInt(Number(z)) !== z) BIG.lost = true; };
const addx = (a, b, op, s) => { const r = op === '+' ? a + b : a - b; if ((r > E15 || r < -E15) && Math.abs(a) > 1e15 && Math.abs(b) > 1e15) lossy(a, b, op); return w64(r, s); };
for (const [k, s] of [['i64', 1], ['u64', 0]]) AR[k] = { '+': (a, b) => addx(a, b, '+', s), '-': (a, b) => addx(a, b, '-', s), '*': (a, b) => { const r = a * b; if (Math.abs(r) < 9e15 && (s || r >= 0)) return r; lossy(a, b, '*'); return big((x, y) => x * y, s)(a, b); }, '/': (a, b, vm) => idiv(a, b, vm), '%': (a, b, vm) => irem(a, b, vm), '&': big((a, b) => a & b, s), '|': big((a, b) => a | b, s), '^': big((a, b) => a ^ b, s), '<<': big((a, b) => a << b, s), '>>': big((a, b) => a >> b, s) };
export const arOf = t => t === T.int ? AR.int : t === T.uint ? AR.uint : t === T.float ? AR.float : t === T.double ? AR.double : t === T.i64 ? AR.i64 : AR.u64;
export const CMPF = { '==': (a, b) => a === b ? 1 : 0, '!=': (a, b) => a !== b ? 1 : 0, '<': (a, b) => a < b ? 1 : 0, '>': (a, b) => a > b ? 1 : 0, '<=': (a, b) => a <= b ? 1 : 0, '>=': (a, b) => a >= b ? 1 : 0 };
export const PCMP = { '==': (a, b) => (a === b || (a && b && a.a === b.a && a.i === b.i)) ? 1 : 0, '!=': (a, b) => (a === b || (a && b && a.a === b.a && a.i === b.i)) ? 0 : 1, '<': (a, b) => a.i < b.i ? 1 : 0, '>': (a, b) => a.i > b.i ? 1 : 0, '<=': (a, b) => a.i <= b.i ? 1 : 0, '>=': (a, b) => a.i >= b.i ? 1 : 0 };
export const promo = t => { t = pt(t); return t.r <= 3 ? T.int : t; }; export const usual = (a, b) => { a = pt(a); b = pt(b); if (a.fl || b.fl) return a === T.double || b === T.double ? T.double : T.float; a = promo(a); b = promo(b); return a.r >= b.r ? a : b; };
export const U = t => t && t.k === 'ref' ? t.to : t, up = c => c.slice(0, Math.max(0, c.lastIndexOf('::')));
export const same = (a, b) => { if (a === b) return true; if (!a || !b || a.k !== b.k) return false; switch (a.k) { case 'p': return a.n === b.n; case 'ptr': case 'ref': return same(a.to, b.to); case 'arr': return same(a.of, b.of) && (a.n === b.n || typeof a.n !== 'number' || typeof b.n !== 'number'); case 'String': return !a.cpp === !b.cpp; case 'struct': return a.path && b.path ? a.path === b.path : a.n === b.n; case 'fn': return same(a.ret, b.ret) && a.params.length === b.params.length && a.params.every((p, i) => same(p, b.params[i])); case 'enum': return a.n === b.n && a.path === b.path; default: return a.n === b.n; } };
// копия значения: у структуры и массива свои данные, указатель и функция остаются теми же
export function clone(v) {
  if (v === null || typeof v !== 'object') return v; if (v.$s) { if (v.$u) return copyView(v); const o = new v.constructor(); for (const k in v) o[k] = clone(v[k]); return o; } if (ArrayBuffer.isView(v)) return v.slice();
  if (Array.isArray(v)) { const r = v.map(clone); if (v.cmp) r.cmp = v.cmp; return r; } if (v.$cfn || v.$obj || 'i' in v && 'a' in v) return v; const o = {}; for (const k in v) o[k] = clone(v[k]); return o;
}
export class Fn { constructor(d) { Object.assign(this, d); this.$cfn = true; } }
export const derefS = p => { if (!p) throw perr('RuntimeError', 'обращение по пустому указателю nullptr'); return p.a[p.i]; };
