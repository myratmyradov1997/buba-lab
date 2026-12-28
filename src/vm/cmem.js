// Память побайтно: размеры и выравнивание типов, union, приведение указателей, memcpy.
// Значения хранятся как обычные числа и объекты JS, а в байты превращаются только здесь.
import { T } from './cparse.js';
export const TA = { bool: Uint8Array, char: Uint8Array, int8_t: Int8Array, uint8_t: Uint8Array, int16_t: Int16Array, uint16_t: Uint16Array, int: Int32Array, 'unsigned int': Uint32Array, float: Float32Array, double: Float64Array, 'long long': Float64Array, 'unsigned long long': Float64Array };
// объект структуры: по $s он отличается от указателя, $t — его настоящий тип
export function make(t) { let K = t.$K; if (!K) { K = t.$K = class {}; Object.defineProperties(K.prototype, { $s: { value: true }, $t: { value: t } }); } return new K(); }
const wide = t => t === T.i64 || t === T.u64, direct = t => t.k === 'p' && !t.bits && !wide(t) && TA[t.n]; // int64 хранится числом double, поэтому его байты считаем отдельно
export const fk = f => f.key || f.name; const upTo = (x, a) => Math.ceil(x / a) * a;
export function sizeOf(t) { switch (t.k) { case 'arr': return (t.n || 0) * sizeOf(t.of); case 'struct': return t.user ? place(t).size : t.size || 8; case 'ptr': case 'ref': return 4; default: return t.size || 4; } }
export function alignOf(t) { switch (t.k) { case 'arr': return alignOf(t.of); case 'struct': return t.user ? place(t).align : 4; case 'p': case 'enum': return t.size || 1; default: return t.size === 8 ? 8 : 4; } }
export function place(st) { // смещение каждого поля, в битах для битовых полей
  if (st.$pl) return st.$pl; let o = st.vt && st.vt.size ? 32 : 0, align = o ? 4 : 1, max = 0; const off = new Map();
  for (const f of st.fields) { if (f.stat) continue; const w = sizeOf(f.type) * 8, a = st.packed ? 1 : alignOf(f.type); align = Math.max(align, a); if (st.union) { off.set(f, 0); max = Math.max(max, w); continue; } if (f.bits) { if (!st.packed && Math.floor(o / w) !== Math.floor((o + f.bits - 1) / w)) o = upTo(o, w); off.set(f, o); o += f.bits; continue; } o = upTo(o, a * 8); off.set(f, o); o += w; }
  return st.$pl = { off, align, size: upTo(Math.max(upTo(st.union ? max : o, 8) / 8, 1), align) };
}
const HND = [null], ids = new Map(); export const addrOf = v => { if (v === null || v === undefined) return 0; let i = ids.get(v); if (!i) { i = HND.push(v) - 1; ids.set(v, i); } return 0x20000000 + i * 4; }; // адреса: число вместо настоящего указателя
const num = { bool: ['Uint8', 1], char: ['Uint8', 1], uint8_t: ['Uint8', 1], int8_t: ['Int8', 1], int16_t: ['Int16', 2], uint16_t: ['Uint16', 2], int: ['Int32', 4], 'unsigned int': ['Uint32', 4], float: ['Float32', 4], double: ['Float64', 8] };
export function read(t, dv, o) {
  if (t.k === 'enum') return read(t.of || T.int, dv, o); if (t.k === 'p') { if (t.base) t = t.base; if (wide(t)) return Number(t === T.i64 ? dv.getBigInt64(o, true) : dv.getBigUint64(o, true)); const [n] = num[t.n]; const v = dv['get' + n](o, true); return t === T.bool ? +!!v : v; }
  if (t.k === 'arr') { const s = sizeOf(t.of), a = direct(t.of) ? new (TA[t.of.n])(t.n) : new Array(t.n); for (let i = 0; i < t.n; i++) a[i] = read(t.of, dv, o + i * s); return a; }
  if (t.k === 'struct') { if (t.union) return view(t, dv.buffer.slice(dv.byteOffset + o, dv.byteOffset + o + sizeOf(t)), 0); const r = make(t), p = place(t); for (const f of t.fields) if (!f.stat) r[fk(f)] = f.bits ? bitsGet(f, dv, o, p) : read(f.type, dv, o + p.off.get(f) / 8); return r; }
  const h = dv.getUint32(o, true); return h ? HND[(h - 0x20000000) / 4] ?? null : null;
}
export function write(t, dv, o, v) {
  if (t.k === 'enum') return write(t.of || T.int, dv, o, v); if (t.k === 'p') { if (t.base) t = t.base; if (wide(t)) { dv.setBigInt64(o, BigInt.asIntN(64, BigInt(Math.trunc(v || 0))), true); return; } const [n] = num[t.n]; dv['set' + n](o, v || 0, true); return; }
  if (t.k === 'arr') { const s = sizeOf(t.of); for (let i = 0; i < t.n; i++) write(t.of, dv, o + i * s, v[i]); return; }
  if (t.k === 'struct') { if (v.$u) { const n = sizeOf(t), s = new Uint8Array(v.$u.buf, v.$u.at, n).slice(); new Uint8Array(dv.buffer, dv.byteOffset + o, n).set(s); return; } const p = place(t); for (const f of t.fields) if (!f.stat) { if (f.bits) bitsSet(f, dv, o, p, v[fk(f)]); else write(f.type, dv, o + p.off.get(f) / 8, v[fk(f)]); } return; }
  dv.setUint32(o, addrOf(v), true);
}
const bitsGet = (f, dv, o, p) => { const b = p.off.get(f); let v = 0; for (let i = 0; i < f.bits; i++) v += ((dv.getUint8(o + ((b + i) >> 3)) >> ((b + i) & 7)) & 1) * 2 ** i; return f.type.sg && v >= 2 ** (f.bits - 1) ? v - 2 ** f.bits : v; };
const bitsSet = (f, dv, o, p, v) => { const b = p.off.get(f); if (v < 0) v += 2 ** f.bits; for (let i = 0; i < f.bits; i++) { const k = o + ((b + i) >> 3), m = 1 << ((b + i) & 7); dv.setUint8(k, Math.floor(v / 2 ** i) % 2 ? dv.getUint8(k) | m : dv.getUint8(k) & ~m); } };
// ---- union и всё, что внутри него: объект, поля которого читают и пишут общий кусок памяти
export function view(t, buf = new ArrayBuffer(sizeOf(t)), at = 0) { const o = make(t), p = place(t), dv = new DataView(buf); Object.defineProperty(o, '$u', { value: { t, buf, at } }); for (const f of t.fields) if (!f.stat) { if (f.bits) Object.defineProperty(o, fk(f), { enumerable: true, get: () => bitsGet(f, dv, at, p), set: v => bitsSet(f, dv, at, p, v) }); else field(o, fk(f), f.type, buf, at + p.off.get(f) / 8, dv); } return o; }
function field(o, k, t, buf, at, dv) {
  const def = (get, set) => Object.defineProperty(o, k, { enumerable: true, configurable: true, get, set }); if (t.k === 'struct') { const v = view(t, buf, at); def(() => v, x => write(t, dv, at, x)); return; }
  if (t.k === 'arr') { let a; if (direct(t.of) && at % TA[t.of.n].BYTES_PER_ELEMENT === 0) a = new (TA[t.of.n])(buf, at, t.n); else { a = []; for (let i = 0; i < t.n; i++) field(a, i, t.of, buf, at + i * sizeOf(t.of), dv); } def(() => a, x => { for (let i = 0; i < t.n; i++) a[i] = x[i]; }); return; } def(() => read(t, dv, at), v => write(t, dv, at, v));
}
export const copyView = v => { const { t, buf, at } = v.$u; return view(t, buf.slice(at, at + sizeOf(t))); };
const put = (t, d, s) => { if (ArrayBuffer.isView(d)) d.set(s); else for (let i = 0; i < d.length; i++) d[i] = val(t, d[i], s[i]); return d; }, val = (t, d, s) => t.k === 'struct' && d && d.$s ? assign(d, s) : t.k === 'arr' && d ? put(t.of, d, s) : s;
// присваивание меняет сам объект: на него и на его массивы могут смотреть указатели
export function assign(d, s) { if (d === s) return d; if (d.$u) { write(d.$u.t, new DataView(d.$u.buf), d.$u.at, s); return d; } if (!s.$t) { for (const k in s) d[k] = s[k]; return d; } for (const f of s.$t.fields) if (!f.stat) { const k = fk(f); d[k] = val(f.type, d[k], s[k]); } return d; }
// ---- указатель на те же байты, но с другим типом
export function pun(p, from, to) {
  if (!p) return p; const sf = sizeOf(from), st = sizeOf(to), a = p.a, i = p.i;
  if (ArrayBuffer.isView(a) && !wide(from) && direct(to)) { const at = a.byteOffset + i * a.BYTES_PER_ELEMENT; if (at % st === 0) { const b = at - Math.floor((at - a.byteOffset) / st) * st; return { a: new (TA[to.n])(a.buffer, b, Math.floor((a.byteOffset + a.byteLength - b) / st)), i: (at - b) / st }; } }
  const one = a.$v || !(Array.isArray(a) || ArrayBuffer.isView(a) || a.$list), n = one ? 1 : a.length - i, tmp = new DataView(new ArrayBuffer(sf)), out = new DataView(new ArrayBuffer(st)), el = k => one ? i : i + k;
  const io = (k, v) => { let c = -1; const ob = new Uint8Array(out.buffer), tb = new Uint8Array(tmp.buffer), flush = () => { if (c >= 0 && v !== undefined) a[el(c)] = val(from, a[el(c)], read(from, tmp, 0)); }; if (v !== undefined) write(to, out, 0, v); for (let j = 0; j < st; j++) { const b = k * st + j, e = Math.floor(b / sf); if (e < 0 || e >= n) { flush(); return 0; } if (e !== c) { flush(); c = e; write(from, tmp, 0, a[el(e)]); } if (v === undefined) ob[j] = tb[b - e * sf]; else tb[b - e * sf] = ob[j]; } flush(); return v === undefined ? read(to, out, 0) : v; }, len = Math.floor(n * sf / st);
  const px = new Proxy({}, { get: (_, k) => k === 'length' ? len : k === '$list' ? true : k === 'slice' ? (x = 0, y = len) => Array.from({ length: Math.max(0, Math.min(y, len) - x) }, (_, j) => io(x + j)) : typeof k === 'string' && /^\d+$/.test(k) ? io(+k) : undefined, set: (_, k, v) => { io(+k, v); return true; } }); return { a: px, i: 0 };
}
export const bytes = (p, t) => pun(p, t, T.u8);
