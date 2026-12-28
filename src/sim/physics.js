// Плоская физика твёрдых тел: робот с двумя ведущими колёсами, предметы на поле, стенки.
// Единицы: мм, с, кг. Ось y направлена вниз, поворот по часовой стрелке положительный.
export const G = 9810;
export const boxPoly = (hw, hh) => [[-hw, -hh], [hw, -hh], [hw, hh], [-hw, hh]];
export const ngon = (r, n = 12) => Array.from({ length: n }, (_, i) => [r * Math.cos(2 * Math.PI * i / n), r * Math.sin(2 * Math.PI * i / n)]);
export function xform(poly, x, y, th) { const c = Math.cos(th), s = Math.sin(th); return poly.map(p => [x + p[0] * c - p[1] * s, y + p[0] * s + p[1] * c]); }

export function makeObj(o) { // {type:'cube'|'can'|'box'|'wall', x, y, th, n, w, h, r, z, color, fixed, tag}
  const b = { th: 0, vx: 0, vy: 0, w_: 0, n: 1, fixed: false, base: 0, on: null, ...o }; // base — высота низа, on — на чём стоит
  if (o.type === 'cube') { const s = o.size || 40; b.size = s; b.poly = boxPoly(s / 2, s / 2); b.z = s * b.n; b.m = 0.045 * b.n; b.I = b.m * (s * s) / 6; b.rad = s * 0.72; }
  else if (o.type === 'can') { b.r = o.r || 33; b.poly = ngon(b.r, 14); b.z = o.z || 115; b.m = o.m || 0.06; b.I = b.m * b.r * b.r / 2; b.rad = b.r + 1; }
  else { b.poly = boxPoly(o.w / 2, o.h / 2); b.z = o.z || 100; b.m = o.m || 0.2; b.I = b.m * (o.w * o.w + o.h * o.h) / 12; b.rad = Math.hypot(o.w, o.h) / 2; if (o.type === 'wall') b.fixed = true; }
  b.im = b.fixed ? 0 : 1 / b.m; b.iI = b.fixed ? 0 : 1 / b.I; b.x0 = b.x; b.y0 = b.y; b.th0 = b.th; return b;
}
// столкновение выпуклых многоугольников: нормаль от A к B, глубина, точки
export function sat(A, B) {
  let best = Infinity, nx = 0, ny = 0, ref = 0, ei = 0;
  for (let k = 0; k < 2; k++) {
    const P = k ? B : A, Q = k ? A : B;
    for (let i = 0, n = P.length; i < n; i++) {
      const a = P[i], b = P[(i + 1) % n]; let ex = b[1] - a[1], ey = a[0] - b[0]; const L = Math.sqrt(ex * ex + ey * ey) || 1; ex /= L; ey /= L; // внешняя нормаль (обход по часовой в экранных координатах)
      let mn = Infinity; for (const q of Q) { const d = (q[0] - a[0]) * ex + (q[1] - a[1]) * ey; if (d < mn) mn = d; } if (mn >= 0) return null;
      if (-mn < best - 1e-4) { best = -mn; ref = k; ei = i; nx = k ? -ex : ex; ny = k ? -ey : ey; }
    }
  }
  const P = ref ? B : A, Q = ref ? A : B, rx = ref ? -nx : nx, ry = ref ? -ny : ny, a = P[ei], b = P[(ei + 1) % P.length];
  let mi = 0, md = Infinity; for (let i = 0; i < Q.length; i++) { const q = Q[i], r = Q[(i + 1) % Q.length]; let ex = r[1] - q[1], ey = q[0] - r[0]; const L = Math.sqrt(ex * ex + ey * ey) || 1; const d = (ex * rx + ey * ry) / L; if (d < md) { md = d; mi = i; } }
  let c1 = Q[mi], c2 = Q[(mi + 1) % Q.length]; const tx = b[0] - a[0], ty = b[1] - a[1], L = Math.sqrt(tx * tx + ty * ty) || 1, ux = tx / L, uy = ty / L;
  const clip = (p, q, ox, oy, dx, dy) => { const d1 = (p[0] - ox) * dx + (p[1] - oy) * dy, d2 = (q[0] - ox) * dx + (q[1] - oy) * dy; if (d1 < 0 && d2 < 0) return null; if (d1 >= 0 && d2 >= 0) return [p, q]; const t = d1 / (d1 - d2), m = [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]; return d1 < 0 ? [m, q] : [p, m]; };
  let s = clip(c1, c2, a[0], a[1], ux, uy); if (s) s = clip(s[0], s[1], b[0], b[1], -ux, -uy); const pts = []; if (s) for (const p of s) { const d = -((p[0] - a[0]) * rx + (p[1] - a[1]) * ry); if (d > 0) pts.push([p[0], p[1], d]); }
  if (!pts.length) pts.push([c1[0], c1[1], best]); return { nx, ny, depth: best, pts };
}

export class Physics {
  constructor(robot) {
    this.r = robot; this.objs = []; this.contacts = []; this.touch = new Set();
    // робот: масса и момент инерции
    this.m = 1.55; this.I = 1.55 * (210 * 210 * 2) / 12 * 0.8; this.im = 1 / this.m; this.iI = 1 / this.I; this.track = 179; this.R = 31.4; this.Jw = 2800; this.mu = 0.75; this.Nw = 0.42 * this.m * G;
    this.x = 0; this.y = 0; this.th = 0; this.vx = 0; this.vy = 0; this.w = 0; this.wl = 0; this.wr = 0; this.fl = 0; this.fr = 0; this.held = false; this.load = null; this.after = null;
  }
  setPose(x, y, th) { this.x = x; this.y = y; this.th = th; this.vx = this.vy = this.w = 0; }
  // Tl, Tr — функции момента мотора (Н·м) от угловой скорости колеса; fc — кулоновское трение
  step(dt, mot) {
    const p = this; const c = Math.cos(p.th), s = Math.sin(p.th);
    // моторы (неявная схема по скорости) и трение в редукторе
    for (const k of ['l', 'r']) { const m = mot[k], w = p['w' + k]; let w1 = (w + (m.t0 * 1e6 / p.Jw) * dt) / (1 + (m.kd * 1e6 / p.Jw) * dt); const f = (m.fr * 1e6 / p.Jw) * dt; w1 = Math.abs(w1) <= f ? 0 : w1 - Math.sign(w1) * f; if (w === 0 && Math.abs(m.t0) < m.fs) w1 = 0; p['w' + k] = w1; }
    if (p.held) { p.vx = p.vy = p.w = 0; }
    const ds = p.w * p.w + p.vx * p.vx + p.vy * p.vy; if (ds > 0) { const v = Math.hypot(p.vx, p.vy), d = 0.02 * G * dt; if (v > 0) { const q = Math.max(0, 1 - d / v); p.vx *= q; p.vy *= q; } p.w = Math.abs(p.w) < 0.05 * dt * 60 ? p.w * 0.9 : p.w - Math.sign(p.w) * 0.05 * dt * 60 * 0.3; }
    // трение предметов о поле
    for (const o of p.objs) { if (o.fixed || o === p.load) continue; if (o.on) { const [ux, uy, uw] = p.velAt(o.on, o.x, o.y), rx = o.vx - ux, ry = o.vy - uy, r = Math.hypot(rx, ry), q = Math.max(0, 1 - 0.45 * G * dt / (r || 1)), dw = 0.35 * G * 15 * o.m * o.iI * dt, e = o.w_ - uw; o.vx = ux + rx * q; o.vy = uy + ry * q; o.w_ = Math.abs(e) <= dw ? uw : o.w_ - Math.sign(e) * dw; continue; } const v = Math.hypot(o.vx, o.vy); if (v > 0) { const d = 0.35 * G * dt, q = v <= d ? 0 : 1 - d / v; o.vx *= q; o.vy *= q; } if (o.w_) { const d = 0.35 * G * 15 * o.m * o.iI * dt; o.w_ = Math.abs(o.w_) <= d ? 0 : o.w_ - Math.sign(o.w_) * d; } }
    const cs = p.collide(); const hx = p.track / 2, J = p.Jw, lim = p.mu * p.Nw * dt; const W = p.held ? [] : [{ k: 'wl', s: -hx, jl: 0, jt: 0 }, { k: 'wr', s: hx, jl: 0, jt: 0 }]; const im = p.held ? 0 : p.im, iI = p.held ? 0 : p.iI;
    const kl = 1 / (im + hx * hx * iI + p.R * p.R / J), kt = im ? 1 / im : 0;
    for (let it = 0; it < 8; it++) {
      for (const q of W) {
        const rx = -q.s * s, ry = q.s * c, vx = p.vx - p.w * ry, vy = p.vy + p.w * rx; // точка контакта колеса
        let vl = vx * c + vy * s - p[q.k] * p.R; let j = -vl * kl, n = Math.max(-lim, Math.min(lim, q.jl + j)); j = n - q.jl; q.jl = n; p.vx += j * c * im; p.vy += j * s * im; p.w += (rx * s - ry * c) * j * iI; p[q.k] -= j * p.R / J;
        const vt = -(p.vx - p.w * ry) * s + (p.vy + p.w * rx) * c; j = -vt * kt * 0.5; n = Math.max(-lim, Math.min(lim, q.jt + j)); j = n - q.jt; q.jt = n; p.vx += -j * s * im; p.vy += j * c * im;
      }
      for (const k of cs) solve(k);
    }
    p.slip = W.length ? Math.max(Math.abs(W[0].jl), Math.abs(W[1].jl)) >= lim * 0.999 : false;
    p.x += p.vx * dt; p.y += p.vy * dt; p.th += p.w * dt; p.fl += p.wl * dt; p.fr += p.wr * dt;
    for (const o of p.objs) { if (o.fixed || o === p.load) continue; o.x += o.vx * dt; o.y += o.vy * dt; o.th += o.w_ * dt; }
    // расталкивание проникших тел
    for (const k of cs) { const d = Math.max(0, k.depth - 0.15) * 0.25; if (!d) continue; const t = k.a.im_ + k.b.im_; if (!t) continue; k.a.move(-k.nx * d * k.a.im_ / t, -k.ny * d * k.a.im_ / t); k.b.move(k.nx * d * k.b.im_ / t, k.ny * d * k.b.im_ / t); }
    if (p.after) p.after();
  }
  robotPolys() { const c = this.r.pieces(); return c.map(q => ({ z0: q.z0, z1: q.z1 ?? 1e3, id: q.id, p: xform(q.poly, this.x, this.y, this.th) })).concat(this.load ? [{ id: 'load', z0: this.load.base + 0.7, z1: this.load.base + this.load.z - 0.7, p: xform(this.load.poly, this.load.x, this.load.y, this.load.th) }] : []); }
  velAt() { return [0, 0, 0]; }
  collide() {
    const p = this, cs = []; p.touch.clear(); const act = p.objs; if (!act.length) return cs; let rp = null; const RB = p.rb || (p.rb = rbody(p)); RB.im_ = p.held ? 0 : p.im; RB.iI_ = p.held ? 0 : p.iI; const reach = 175;
    for (const o of act) { const q = o.bd || (o.bd = obody(o)); q.im_ = o.im; q.iI_ = o.iI; q.pw = null; }
    const PW = o => o.bd.pw || (o.bd.pw = xform(o.poly, o.x, o.y, o.th));
    for (const o of act) { if (o === p.load) continue; const dx = o.x - p.x, dy = o.y - p.y, R = reach + o.rad; if (o.type !== 'wall' && dx * dx + dy * dy > R * R) continue; if (o.type === 'wall') { const lx = dx * Math.cos(o.th) + dy * Math.sin(o.th), ly = -dx * Math.sin(o.th) + dy * Math.cos(o.th); if (Math.abs(lx) > o.w / 2 + reach || Math.abs(ly) > o.h / 2 + reach) continue; } if (!rp) rp = p.robotPolys(); for (const q of rp) { if (q.z0 >= o.base + o.z || q.z1 <= o.base) continue; const h = sat(q.p, PW(o)); if (h) { add(cs, RB, o.bd, h); p.touch.add(o); o.hit = q.id; } } }
    for (let i = 0; i < act.length; i++) for (let j = i + 1; j < act.length; j++) { const a = act[i], b = act[j]; if (a.fixed && b.fixed || a === p.load || b === p.load || a.base + a.z <= b.base + 0.5 || b.base + b.z <= a.base + 0.5) continue; if (!a.vx && !a.vy && !a.w_ && !b.vx && !b.vy && !b.w_ && !p.touch.has(a) && !p.touch.has(b)) continue; if (a.type !== 'wall' && b.type !== 'wall') { const dx = a.x - b.x, dy = a.y - b.y, R = a.rad + b.rad; if (dx * dx + dy * dy > R * R) continue; } const h = sat(PW(a), PW(b)); if (h) add(cs, a.bd, b.bd, h); }
    return cs;
  }
}
const rbody = p => ({ get x() { return p.x; }, get y() { return p.y; }, get vx() { return p.vx; }, set vx(v) { p.vx = v; }, get vy() { return p.vy; }, set vy(v) { p.vy = v; }, get w() { return p.w; }, set w(v) { p.w = v; }, move(dx, dy) { p.x += dx; p.y += dy; } });
const obody = o => ({ get x() { return o.x; }, get y() { return o.y; }, get vx() { return o.vx; }, set vx(v) { o.vx = v; }, get vy() { return o.vy; }, set vy(v) { o.vy = v; }, get w() { return o.w_; }, set w(v) { o.w_ = v; }, move(dx, dy) { o.x += dx; o.y += dy; } });
function add(cs, a, b, h) { for (const q of h.pts) cs.push({ a, b, nx: h.nx, ny: h.ny, depth: q[2], ax: q[0] - a.x, ay: q[1] - a.y, bx: q[0] - b.x, by: q[1] - b.y, jn: 0, jt: 0 }); }
function solve(k) {
  const { a, b, nx, ny, ax, ay, bx, by } = k; const rvx = b.vx - b.w * by - a.vx + a.w * ay, rvy = b.vy + b.w * bx - a.vy - a.w * ax; const can = ax * ny - ay * nx, cbn = bx * ny - by * nx; const M = a.im_ + b.im_ + can * can * a.iI_ + cbn * cbn * b.iI_; if (!M) return;
  let j = -(rvx * nx + rvy * ny) / M, n = Math.max(0, k.jn + j); j = n - k.jn; k.jn = n; app(k, j * nx, j * ny);
  const tx = -ny, ty = nx, vx = b.vx - b.w * by - a.vx + a.w * ay, vy = b.vy + b.w * bx - a.vy - a.w * ax, cat = ax * ty - ay * tx, cbt = bx * ty - by * tx, Mt = a.im_ + b.im_ + cat * cat * a.iI_ + cbt * cbt * b.iI_; let t = -(vx * tx + vy * ty) / Mt; const mx = 0.3 * k.jn; const q = Math.max(-mx, Math.min(mx, k.jt + t)); t = q - k.jt; k.jt = q; app(k, t * tx, t * ty);
}
function app(k, px, py) { const { a, b, ax, ay, bx, by } = k; a.vx -= px * a.im_; a.vy -= py * a.im_; a.w -= (ax * py - ay * px) * a.iI_; b.vx += px * b.im_; b.vy += py * b.im_; b.w += (bx * py - by * px) * b.iI_; }
