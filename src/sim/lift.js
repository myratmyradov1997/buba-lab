// Клешня с подъёмником: две сервы, X11 (GP20) — высота, X12 (GP21) — клешня.
// Груз может лежать на полу, на другом грузе (o.on) или быть зажат в клешне (phys.load).
import { sat, xform, boxPoly } from './physics.js';
export const LIFT = { x0: 46, x1: 96, t: 8, z0: 4, zh: 22, top: 60, open: 70, shut: 30 };
export const heightOf = a => Math.max(0, Math.min(LIFT.top, (a - 45) / 1.5)), gapOf = a => LIFT.open - Math.max(0, Math.min(90, a - 45)) / 90 * (LIFT.open - LIFT.shut);
export const liftPieces = l => [-1, 1].map(s => { const a = s * l.gap / 2, b = a + s * LIFT.t; return { id: 'claw', z0: LIFT.z0 + l.h, z1: LIFT.z0 + LIFT.zh + l.h, poly: boxPoly((LIFT.x1 - LIFT.x0) / 2, LIFT.t / 2).map(([x, y]) => [x + (LIFT.x0 + LIFT.x1) / 2, y + (a + b) / 2]) }; });
export const topOf = o => o.base + o.z;
const inside = (o, x, y) => { const c = Math.cos(o.th), s = Math.sin(o.th), dx = x - o.x, dy = y - o.y; if (o.r) return dx * dx + dy * dy <= o.r * o.r; const w = o.size || o.w, h = o.size || o.h; return Math.abs(dx * c + dy * s) <= w / 2 && Math.abs(-dx * s + dy * c) <= h / 2; };
const rides = (o, s) => { for (let q = o.on; q; q = q.on) if (q === s) return true; return false; };
const angErr = a => { const q = Math.PI / 2; return a - Math.round(a / q) * q; };

// опора под центром предмета: другой груз или пол
export function settle(P, o, notice) {
  let on = null; for (const s of P.objs) if (s !== o && s.type !== 'wall' && !rides(s, o) && topOf(s) <= o.base + 2 && inside(s, o.x, o.y) && (!on || topOf(s) > topOf(on))) on = s;
  const b = on ? topOf(on) : 0, drop = o.base - b; o.on = on; o.base = b; if (drop > 12) { o.vx += (Math.sin(o.x * 7.1) + 0.4) * drop * 3; o.vy += Math.cos(o.y * 5.3) * drop * 3; if (notice) notice('drop', `Груз упал с высоты ${Math.round(drop)} мм. Опускай клешню, пока он не встанет на опору, и только потом разжимай.`); }
}
export function velAt(P, s, x, y) { if (s === P.load) { const rx = x - P.x, ry = y - P.y; return [P.vx - P.w * ry, P.vy + P.w * rx, P.w]; } return [s.vx - s.w_ * (y - s.y), s.vy + s.w_ * (x - s.x), s.w_]; }
// после шага физики: груз в клешне едет с роботом, верхние грузы — на своих опорах
export function carry(P, body, notice) {
  const o = P.load; if (o) { const l = body.lift, c = Math.cos(P.th), s = Math.sin(P.th); l.ly *= 0.97; l.dth *= 0.97; o.x = P.x + l.lx * c - l.ly * s; o.y = P.y + l.lx * s + l.ly * c; o.th = P.th + l.q + l.dth; [o.vx, o.vy, o.w_] = velAt(P, o, o.x, o.y); }
  for (const q of P.objs) if (q.on) { if (q.on !== P.load && !P.objs.includes(q.on) || !inside(q.on, q.x, q.y)) settle(P, q, notice); else q.base = topOf(q.on); }
}
const toLocal = (P, x, y) => { const c = Math.cos(P.th), s = Math.sin(P.th), dx = x - P.x, dy = y - P.y; return [dx * c + dy * s, -dx * s + dy * c]; };
const across = (o, a) => o.r ? 2 * o.r : o.size ? o.size : Math.round(a / (Math.PI / 2)) % 2 ? o.w : o.h;

export function moveLift(P, body, h, notice) { // вернуть false, если дальше опускать некуда
  const l = body.lift, d = h - l.h; if (d < 0) {
    const o = P.load; if (o) { let min = 0; const pw = xform(o.poly.map(p => [p[0] * 0.95, p[1] * 0.95]), o.x, o.y, o.th); for (const s of P.objs) if (s !== o && !rides(s, o) && topOf(s) <= o.base + 0.6 && sat(pw, xform(s.poly, s.x, s.y, s.th))) min = Math.max(min, topOf(s)); if (o.base + d < min - 1e-6) { if (o.base > min) { l.h -= o.base - min; o.base = min; } return false; } }
    for (const q of liftPieces(l)) { const pw = xform(q.poly, P.x, P.y, P.th); for (const s of P.objs) if (s !== o && topOf(s) <= q.z0 + 0.6 && topOf(s) > q.z0 + d && sat(pw, xform(s.poly, s.x, s.y, s.th))) { notice('clawtop', 'Клешня легла сверху на груз и не может опуститься. Сначала отъедь или подними её выше.'); return false; } }
  }
  l.h = h; if (P.load) P.load.base += d; return true;
}
export function moveClaw(P, body, gap, notice) { // вернуть false, если клешня упёрлась в груз
  const l = body.lift, o = P.load; if (o) { if (gap <= l.w) return false; if (gap > l.w + 1.5) { P.load = null; settle(P, o, notice); } l.gap = gap; return true; }
  if (gap < l.gap) { const z0 = LIFT.z0 + l.h, z1 = z0 + LIFT.zh; let best = null, bv = 7.9; for (const s of P.objs) { if (s.fixed) continue; const [lx, ly] = toLocal(P, s.x, s.y); if (lx < LIFT.x0 + 6 || lx > LIFT.x1 + 4 || Math.abs(ly) > l.gap / 2) continue; const v = Math.min(z1, topOf(s)) - Math.max(z0, s.base); if (v > bv) { bv = v; best = s; } }
    if (best) { const a = best.th - P.th, w = across(best, a), [lx, ly] = toLocal(P, best.x, best.y); if (w >= LIFT.shut + 2 && w < LIFT.open - 2 && gap <= w + 2 * Math.abs(ly)) { l.lx = lx; l.ly = ly; l.dth = best.r ? 0 : angErr(a); l.q = a - l.dth; l.w = w; P.load = best; best.on = null; l.gap = Math.max(w, Math.min(l.gap, w + 1)); return false; } } }
  l.gap = gap; return true;
}
