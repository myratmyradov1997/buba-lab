// Шрифт 5×8 для Adafruit GFX: сжатая версия основного шрифта 8×8.
import { FONT8 } from './font8.js';
export const FONT5 = new Uint8Array(95 * 5);
for (let c = 0; c < 95; c++) {
  const g = Array.from(FONT8.slice(c * 8, c * 8 + 8)); let a = 0, b = 7; while (a < b && !g[a]) a++; while (b > a && !g[b]) b--;
  let cols = g.slice(a, b + 1); while (cols.length > 5) { let best = 0, d = 99; for (let i = 0; i + 1 < cols.length; i++) { let x = cols[i] ^ cols[i + 1], n = 0; while (x) { n += x & 1; x >>= 1; } if (n < d) { d = n; best = i; } } cols.splice(best, 1); }
  for (let i = 0; i < cols.length; i++) FONT5[c * 5 + i] = cols[i];
}
