// Дробные числа как в MicroPython 1.29 для Pico: разбор и печать в 32-битной точности.
// Перенос py/parsenum.c и py/formatfloat.c (вариант APPROX), (c) Damien P. George и авторы MicroPython, лицензия MIT. Сверка: tests/chip/lang.mjs.
const F = new Float32Array(1), U = new Uint32Array(F.buffer), fr = Math.fround, MANT = 0x19999998, p5 = n => fr(Math.pow(5, n));
// num · 10^e: сначала 2^e прямо в показателе, потом степень пятёрки
function dexp(x, e) { if (!e || !x) return fr(x); F[0] = x; U[0] = (U[0] & 0x807fffff) | ((((U[0] >>> 23) + e) & 255) << 23); return e < 0 && e >= -10 ? fr(F[0] / p5(-e)) : fr(F[0] * p5(e)); }
export function parse(s) {
  let where = 0, neg = false, m = 0, ev = 0, ex = 0, zi = 0, zf = 0; const take = (d, w) => { if (m < MANT) { if (w === 1) ex--; m = 10 * m + d; } else if (w === 0) ex++; };
  for (let i = 0; i < s.length; i++) { const c = s[i]; if (c >= '0' && c <= '9') { const d = +c; if (where === 2) { if (ev < 1e8) ev = 10 * ev + d; } else if (d === 0 || m >= MANT) { if (where === 0) zi++; else zf++; } else { for (; zi; zi--) take(0, 0); for (; zf; zf--) take(0, 1); take(d, where); } } else if (c === '.' && where === 0) where = 1; else if ((c === 'e' || c === 'E') && where !== 2) { where = 2; if (s[i + 1] === '+') i++; else if (s[i + 1] === '-') { neg = true; i++; } } else if (c !== '_') break; }
  return dexp(m, (neg ? -ev : ev) + ex + zi);
}
// float('…') со знаком, пробелами, inf и nan; undefined — не число
export function toFloat(t) { t = t.trim(); const g = /^([+-]?)(?:(inf(?:inity)?)|(nan)|((?:\d[\d_]*\.?[\d_]*|\.\d[\d_]*)(?:e[+-]?\d+)?))$/i.exec(t); if (!g) return undefined; const v = g[2] ? Infinity : g[3] ? NaN : parse(g[4]); return g[1] === '-' ? -v : v; }
export const REPR = 99;
export function format(v, fmt, prec, sign = '') {
  let size = 33; if (v < 0 || Object.is(v, -0)) { v = -v; sign = '-'; } if (sign) size--; const low = fmt.toLowerCase(), up = fmt !== low, cs = x => up ? x.toUpperCase() : x; if (Number.isNaN(v)) return sign + cs('nan'); if (v === Infinity) return sign + cs('inf');
  const f = fr(v); let mode = low === 'f' ? 'f' : low === 'g' ? 'g' : 'e'; if (prec < 0) prec = 6; let maxz = Math.min(prec, size - 3); if (prec === REPR) { prec = 9; maxz = 16; }
  let e = 0; if (f) { F[0] = f; e = Math.trunc(fr(((U[0] >>> 23 & 255) - 127) * fr(0.3010299956639812))); const pos = f >= 1; let b = dexp(1, e + (pos ? 1 : 0)); while ((f >= b) === pos) { e += pos ? 1 : -1; b = dexp(1, e + (pos ? 1 : 0)); } }
  if (mode === 'f' && e > 0 && e + prec + 2 > size) { mode = 'g'; prec++; }
  let maxd = prec, lead = 0, trail = 0; if (mode === 'f') { maxd = Math.min(maxd, size - 3); if (e < 0) { if (maxd > 2 && e < -2) { lead = Math.min(-e, maxd) - 2; maxd -= lead; } else maxd++; } else maxd += e + 1; } else if (mode !== 'g' || maxd === 0) maxd++; if (maxd > 9) { trail = maxd - 9; maxd = 9; } trail = Math.min(trail, size - maxd - (mode === 'f' ? 3 : 7));
  let nd = Math.min(6, maxd);
  for (;;) { // пробуем всё больше цифр, пока число не прочитается обратно тем же
    const xz = trail + (maxd - nd); let de, dec = 0, head = ''; if (!f) de = 0; else if (mode === 'f') { de = nd - 1; if (e < 0) { if (lead > 0) { head = '0.' + '0'.repeat(lead); de += lead + 1; dec = 255; } } else { de -= e; dec = e; } } else de = nd - e - 1;
    const cap = 10 ** nd; let m = 1; if (nd > 6 && de > 1) { if (nd > 7 && de > 2) { m = 100; de -= 2; } else { m = 10; de--; } } m *= Math.trunc(fr(dexp(f, de) + 0.5)); const show = q => render(q, cap, head, nd, maxz, xz, dec, e, mode); let s = show(m), d = fr(parse(s) - f), best = d, bm = m; if (!d) return sign + cs(s);
    let err = 1; if (nd > 6) err <<= 3 * (nd - 6); let more = false; for (let k = 12; k-- > 0;) { if (d < 0 || Object.is(d, -0)) m += err; else m -= err; s = show(m); d = fr(parse(s) - f); if (!d) break; const dl = fr(Math.abs(d) - Math.abs(best)); if (dl < 0 || (!dl && m % 10 === 0)) { best = d; bm = m; } if (err > 1) err >>= 1; else { if (nd < maxd) { nd++; more = true; } else if (m !== bm) s = show(bm); break; } } if (!more) return sign + cs(s);
  }
}
function render(m, cap, s, nd, maxz, tz, dec, e, mode) {
  if (m && m >= cap) { if (mode === 'f') { nd++; dec++; } else { m = Math.trunc(m / 10); e++; } }
  if (mode === 'g' && e) { if (e >= 0) { if (e < maxz) { dec += e; if (dec >= nd) tz = dec - (nd - 1); e = 0; } } else if (e >= -4) { let c = 0; while (e < 0 && m % 10 === 0) { m = Math.trunc(m / 10); c++; e++; } nd -= c; s += '0.' + '0'.repeat(Math.max(0, c - e - 1)); dec = 255; e = 0; } }
  let g = ''; for (let i = 0; i < nd; i++) { g = m % 10 + g; m = Math.trunc(m / 10); } let dot = dec >= 255; if (dec + 1 < nd) { dot = true; g = g.slice(0, dec + 1) + '.' + g.slice(dec + 1); } s += g;
  if (tz) { dec -= nd - 1; while (tz-- > 0) { if (!dec--) { s += '.'; dot = true; } s += '0'; } } if (mode === 'g' && dot) s = s.replace(/0+$/, '').replace(/\.$/, '');
  if ((e || mode === 'e') && mode !== 'f') { s += 'e' + (e < 0 ? '-' : '+') + String(Math.abs(e)).padStart(2, '0'); } return s;
}
