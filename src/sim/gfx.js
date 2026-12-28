// Рисование на экране по правилам Adafruit GFX и Adafruit SSD1306: те же алгоритмы, поэтому совпадают все пиксели.
// (c) 2012 Adafruit Industries, лицензия BSD, текст в tools/licenses/adafruit-gfx.txt. Сверка с настоящей библиотекой: tests/chip/screen.mjs.
import { GLCD } from './font5.js';
const un = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
// заставка, которую begin() кладёт в буфер: 82×64 и 115×32
const SPLASH = [[82, 64, un('AAAAAAABgAAAAAAAAAAAAAOAAAAAAAAAAAAAB8AAAAAAAAAAAAAHwAAAAAAAAAAAAA/AAAAAAAAAAAAAH+AAAAAAAAAAAAAf4AAAAAAAAAAAAD/gAAAAAAAAAAAAP/AAAAAAAAAAAAB/8AAAAAAAAAAf+H/wAAAAAAAAAD/+f/AAAAAAAAAAP/9/8AAAAAAAAAAf//vgAAAAAAAAAA//+f/AAAAAAAAAD//5//gAAAAAAAAH//H//wAAAAAAAAP8c///gAAAAAAAAf4///+AAAAAAAAA/x4P/wAAAAAAAAB//h/8AAAAAAAAAD////gAAAAAAAAAD9//4AAAAAAAAAAfGf/AAAAAAAAAAD88/wAAAAAAAAAAfnz4AAAAAAAAAAB//nwAAAAAAAAAAP///AAAAAAAAAAA///+AAAAAAAAAAD///4AAAAAAAAAAf/v/gAAAAAAAAAB/8/+AAAAAAAAAAP/B/4AAAAAAAAAA/wH/gAAAAAAAAAD8AP+AAAAAAAAAAGAAP4AAAAAAAAAAAAAfgAAAAAAAAAAAAA+AAAAAAAAAAAAAAwAAAAAAAAHgAD8AAADwAAAAAeAAfwAAAPAAAAAB4AB/AAAA8AAAAAHgAHgAAAAHgAAAAeAAeAAAAAeAH/j95/5/ed4e9/A//f/v/39/3h738D/9/+//f3/eHvfwPD3h7w94f94e94A8PeHvD3h8Hh73gAA94eAPeHgeHveAH/3h5/94eB4e94A//eHv/3h4Hh73gDw94e8PeHgeHveAPD3h7w94eB4e94A8PeHvD3h4Hh73gD/9/+//eHgf/vfwP/3/7/94eB/+9/AfPPznz3h4D57z8AAAAAAAAAAAAAAAP/////////////A//////1o2xEaMcD//////Sta+2rvwP/////9S1s7GjPA//////1rW9tq/cA=')], [115, 32, un('AABgAAAAAAAAAAAAAAAAAADgAAAAAAAAAAAAAAAAAAHgAAAAAAAAAAAAAAAAAAHwAAAAAAAAAAAAAAAAAAPwAAAAAAAAAAAAAAAAAAfwAAAAAAAAAAAAAAAAAAf4AAAAAAAAAAAAAAAAAA/4AAAAA8AAfgAAAeAAfw/4AAAAA8AA/gAAAeAA/+/4AAAAA8AA/gAAAeAA///4AAAAA8AA8AAAAA8Af/5/wAAAA8AA8AAAAA8AP/5/+D/x+8/8/vO8Pe/gH/5//3/7/9/+/v+8Pe/gH8b//3/7/9/+/v+8Pe/gD+PH/nh7w94e8P+8Pe8AB/+H/Hh7w94e8Pg8Pe8AAf//8AB7w8Ae8PA8Pe8AAfN/4D/7w8/+8PA8Pe8AA+M/gH/7w9/+8PA8Pe8AB+c8AHh7w94e8PA8Pe8AB/++AHh7w94e8PA8Pe8AB//+AHh7w94e8PA8Pe8AD//+AH/7/9/+8PA//e/gD///AH/7/9/+8PA//e/gD/n/AD55+c+e8PAfPefgH/H/AAAAAAAAAAAAAAAAH4D/AH/////////////gHAB/AH/////+tG2IjRjgAAAfAH/////+la19tXfgAAAPAH/////+pa2djRngAAAGAH/////+ta3ttX7g')]];
const abs = Math.abs, tr = Math.trunc;
export const width = o => o.r & 1 ? o.h : o.w, height = o => o.r & 1 ? o.w : o.h;
export function px(o, x, y, c) {
  if (x < 0 || y < 0 || x >= width(o) || y >= height(o)) return; const r = o.r; if (r === 1) [x, y] = [o.w - 1 - y, x]; else if (r === 2) { x = o.w - 1 - x; y = o.h - 1 - y; } else if (r === 3) [x, y] = [y, o.h - 1 - x];
  const i = (y >> 3) * o.w + x, m = 1 << (y & 7); if (c === 1) o.buf[i] |= m; else if (c === 0) o.buf[i] &= ~m; else if (c === 2) o.buf[i] ^= m; // другие цвета библиотека не рисует
}
export function getPixel(o, x, y) { if (x < 0 || y < 0 || x >= width(o) || y >= height(o)) return 0; const r = o.r; if (r === 1) [x, y] = [o.w - 1 - y, x]; else if (r === 2) { x = o.w - 1 - x; y = o.h - 1 - y; } else if (r === 3) [x, y] = [y, o.h - 1 - x]; return o.buf[(y >> 3) * o.w + x] >> (y & 7) & 1; }
export const hline = (o, x, y, w, c) => { for (let i = 0; i < w; i++) px(o, x + i, y, c); }, vline = (o, x, y, h, c) => { for (let i = 0; i < h; i++) px(o, x, y + i, c); };
export const fillRect = (o, x, y, w, h, c) => { for (let i = 0; i < w; i++) vline(o, x + i, y, h, c); };
export const rect = (o, x, y, w, h, c) => { hline(o, x, y, w, c); hline(o, x, y + h - 1, w, c); vline(o, x, y, h, c); vline(o, x + w - 1, y, h, c); };
export function line(o, x0, y0, x1, y1, c) {
  if (x0 === x1) return vline(o, x0, Math.min(y0, y1), abs(y1 - y0) + 1, c); if (y0 === y1) return hline(o, Math.min(x0, x1), y0, abs(x1 - x0) + 1, c);
  const st = abs(y1 - y0) > abs(x1 - x0); if (st) { [x0, y0] = [y0, x0]; [x1, y1] = [y1, x1]; } if (x0 > x1) { [x0, x1] = [x1, x0]; [y0, y1] = [y1, y0]; } const dx = x1 - x0, dy = abs(y1 - y0), s = y0 < y1 ? 1 : -1; let e = tr(dx / 2); for (; x0 <= x1; x0++) { if (st) px(o, y0, x0, c); else px(o, x0, y0, c); e -= dy; if (e < 0) { y0 += s; e += dx; } }
}
// общий обход дуги: шаги одинаковы у окружности, круга и скруглённых углов
const arc = (r, f) => { let e = 1 - r, a = 1, b = -2 * r, x = 0, y = r; while (x < y) { if (e >= 0) { y--; b += 2; e += b; } x++; a += 2; e += a; f(x, y); } };
export function circle(o, x0, y0, r, c) { px(o, x0, y0 + r, c); px(o, x0, y0 - r, c); px(o, x0 + r, y0, c); px(o, x0 - r, y0, c); arc(r, (x, y) => { for (const [a, b] of [[x, y], [-x, y], [x, -y], [-x, -y], [y, x], [-y, x], [y, -x], [-y, -x]]) px(o, x0 + a, y0 + b, c); }); }
function corner(o, x0, y0, r, k, c) { arc(r, (x, y) => { const p = (a, b) => px(o, x0 + a, y0 + b, c); if (k & 4) { p(x, y); p(y, x); } if (k & 2) { p(x, -y); p(y, -x); } if (k & 8) { p(-y, x); p(-x, y); } if (k & 1) { p(-y, -x); p(-x, -y); } }); }
function sides(o, x0, y0, r, k, d, c) { let qx = 0, qy = r; d++; arc(r, (x, y) => { if (x < y + 1) { if (k & 1) vline(o, x0 + x, y0 - y, 2 * y + d, c); if (k & 2) vline(o, x0 - x, y0 - y, 2 * y + d, c); } if (y !== qy) { if (k & 1) vline(o, x0 + qy, y0 - qx, 2 * qx + d, c); if (k & 2) vline(o, x0 - qy, y0 - qx, 2 * qx + d, c); qy = y; } qx = x; }); }
export const fillCircle = (o, x, y, r, c) => { vline(o, x, y - r, 2 * r + 1, c); sides(o, x, y, r, 3, 0, c); };
const rad = (w, h, r) => Math.min(r, tr(Math.min(w, h) / 2));
export function roundRect(o, x, y, w, h, r, c) { r = rad(w, h, r); hline(o, x + r, y, w - 2 * r, c); hline(o, x + r, y + h - 1, w - 2 * r, c); vline(o, x, y + r, h - 2 * r, c); vline(o, x + w - 1, y + r, h - 2 * r, c); corner(o, x + r, y + r, r, 1, c); corner(o, x + w - r - 1, y + r, r, 2, c); corner(o, x + w - r - 1, y + h - r - 1, r, 4, c); corner(o, x + r, y + h - r - 1, r, 8, c); }
export function fillRoundRect(o, x, y, w, h, r, c) { r = rad(w, h, r); fillRect(o, x + r, y, w - 2 * r, h, c); sides(o, x + w - r - 1, y + r, r, 1, h - 2 * r - 1, c); sides(o, x + r, y + r, r, 2, h - 2 * r - 1, c); }
export const triangle = (o, a, b, c, d, e, f, k) => { line(o, a, b, c, d, k); line(o, c, d, e, f, k); line(o, e, f, a, b, k); };
export function fillTriangle(o, x0, y0, x1, y1, x2, y2, c) {
  if (y0 > y1) [x0, y0, x1, y1] = [x1, y1, x0, y0]; if (y1 > y2) [x1, y1, x2, y2] = [x2, y2, x1, y1]; if (y0 > y1) [x0, y0, x1, y1] = [x1, y1, x0, y0]; if (y0 === y2) { const a = Math.min(x0, x1, x2); return hline(o, a, y0, Math.max(x0, x1, x2) - a + 1, c); }
  const row = (a, b, y) => { if (a > b) [a, b] = [b, a]; hline(o, a, y, b - a + 1, c); }; const last = y1 === y2 ? y1 : y1 - 1; let y = y0; for (; y <= last; y++) row(x0 + tr((x1 - x0) * (y - y0) / (y1 - y0)), x0 + tr((x2 - x0) * (y - y0) / (y2 - y0)), y); for (; y <= y2; y++) row(x1 + tr((x2 - x1) * (y - y1) / (y2 - y1)), x0 + tr((x2 - x0) * (y - y0) / (y2 - y0)), y);
}
export function bitmap(o, x, y, at, w, h, c, bg) { const n = (w + 7) >> 3; for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) if (at(j * n + (i >> 3)) & (128 >> (i & 7))) px(o, x + i, y + j, c); else if (bg !== undefined) px(o, x + i, y + j, bg); }
export function char(o, x, y, k, c, bg, sx, sy = sx) {
  if (x >= width(o) || y >= height(o) || x + 6 * sx - 1 < 0 || y + 8 * sy - 1 < 0) return; if (!o.cp && k >= 176) k++; for (let i = 0; i < 5; i++) { const v = k > 255 ? 0 : GLCD[k * 5 + i]; for (let j = 0; j < 8; j++) { const q = v >> j & 1; if (q || bg !== c) fillRect(o, x + i * sx, y + j * sy, sx, sy, q ? c : bg); } } if (bg !== c) fillRect(o, x + 5 * sx, y, sx, 8 * sy, bg);
}
// печать байтов: библиотека не знает UTF-8, поэтому русская буква — это два посторонних знака
export function text(o, bytes) { const s = o.s, v = o.s2 || s; for (const k of bytes) { if (k === 10) { o.x = 0; o.y += 8 * v; } else if (k !== 13) { if (o.wrap && o.x + 6 * s > width(o)) { o.x = 0; o.y += 8 * v; } char(o, o.x, o.y, k, o.c, o.bg, s, v); o.x += 6 * s; } } return bytes.length; }
export function splash(o) { const [w, h, d] = SPLASH[o.h > 32 ? 0 : 1]; bitmap(o, tr((o.w - w) / 2), tr((o.h - h) / 2), i => d[i], w, h, 1); }
export const make = (w, h) => ({ w, h, buf: new Uint8Array(w * ((h + 7) >> 3)), x: 0, y: 0, s: 1, s2: 0, c: 0xffff, bg: 0xffff, r: 0, wrap: true, cp: false });
