// Рисование поля и робота сверху (миллиметры).
import { COL } from '../sim/field.js';
const D = Math.PI / 180;
export function paintField(c, def) {
  c.fillStyle = COL[def.bg || 'white']; c.fillRect(0, 0, def.w, def.h); c.lineJoin = 'round'; c.lineCap = 'butt';
  for (const p of def.items || []) {
    const col = COL[p.c] || p.c || '#15171a'; c.fillStyle = c.strokeStyle = col;
    if (p.k === 'rect') c.fillRect(p.x, p.y, p.w, p.h);
    else if (p.k === 'circle') { c.beginPath(); c.arc(p.x, p.y, p.r, 0, 7); c.fill(); }
    else if (p.k === 'line') { c.lineWidth = p.w; c.beginPath(); p.pts.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y)); const a = p.pts[0], b = p.pts[p.pts.length - 1]; if (p.pts.length > 3 && a[0] === b[0] && a[1] === b[1]) c.closePath(); c.stroke(); }
    else if (p.k === 'arc') { c.lineWidth = p.w; c.beginPath(); c.arc(p.x, p.y, p.r, p.a0 * D, p.a1 * D); c.stroke(); }
    else if (p.k === 'frame') { c.lineWidth = p.sw; c.strokeRect(p.x + p.sw / 2, p.y + p.sw / 2, p.w - p.sw, p.h - p.sw); }
    else if (p.k === 'ramp') { const g = c.createLinearGradient(p.x, 0, p.x + p.w, 0); for (let i = 0; i <= 8; i++) { const v = p.v0 + (p.v1 - p.v0) * i / 8, k = Math.round(253 - v * 230); g.addColorStop(i / 8, `rgb(${k},${k},${k})`); } c.fillStyle = g; c.fillRect(p.x, p.y, p.w, p.h); }
    else if (p.k === 'text') { c.font = `600 ${p.size}px Onest, sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(p.s, p.x, p.y); }
  }
}
export function fieldCanvas(def, scale) { const k = document.createElement('canvas'); k.width = Math.round(def.w * scale); k.height = Math.round(def.h * scale); const c = k.getContext('2d'); c.scale(scale, scale); paintField(c, def); return k; }
export function bodyPath(c) { // контур шасси, местные координаты
  c.beginPath(); c.moveTo(106, -105); c.lineTo(106, -77); c.lineTo(46, -77); c.lineTo(46, 77); c.lineTo(106, 77); c.lineTo(106, 105); c.lineTo(-84, 105); c.quadraticCurveTo(-104, 105, -104, 85); c.lineTo(-104, -85); c.quadraticCurveTo(-104, -105, -84, -105); c.closePath();
}
export function paintRobot(c, sim, o = {}) {
  const P = sim.phys, cfg = sim.cfg; c.save(); c.translate(P.x, P.y); c.rotate(P.th);
  if (o.shadow) { c.save(); c.translate(3, 4); bodyPath(c); c.fillStyle = 'rgba(10,20,22,.22)'; c.fill(); c.restore(); }
  bodyPath(c); const dark = cfg.body === 'graphite'; c.fillStyle = dark ? '#3a4145' : '#f3f4f2'; c.fill(); c.lineWidth = 2.5; c.strokeStyle = dark ? '#1b2022' : '#8b9599'; c.stroke();
  for (const [s, a] of [[-1, P.fl], [1, P.fr]]) { c.fillStyle = '#d8432a'; c.fillRect(-31.4, s * 89.5 - 6, 62.8, 12); c.strokeStyle = 'rgba(60,8,0,.55)'; c.lineWidth = 1.6; c.beginPath(); for (let i = 0; i < 12; i++) { const q = a + i * Math.PI / 6, z = Math.cos(q); if (z > 0) { const x = Math.sin(q) * 31.4; c.moveTo(x, s * 89.5 - 6); c.lineTo(x, s * 89.5 + 6); } } c.stroke(); }
  c.fillStyle = '#1d6b43'; c.fillRect(-96, -62, 74, 124); c.fillStyle = '#123f28'; c.fillRect(-90, -20, 52, 22); // плата и Pico
  if (sim.oled) { c.fillStyle = '#0b0f12'; c.fillRect(-34, -16, 10, 32); if (sim.oled.on) { c.fillStyle = '#9fd8ff'; c.fillRect(-31, -13, 4, 26); } }
  for (let i = 0; i < 8; i++) { const [r, g, b] = sim.leds[i], m = Math.max(r, g, b); const y = -49 + i * 14; c.fillStyle = m ? `rgb(${boost(r, m)},${boost(g, m)},${boost(b, m)})` : '#dfe5e2'; c.beginPath(); c.arc(-84, y, m ? 5.5 : 4, 0, 7); c.fill(); if (m) { c.globalAlpha = 0.35; c.beginPath(); c.arc(-84, y, 10, 0, 7); c.fill(); c.globalAlpha = 1; } }
  c.fillStyle = '#2b3337'; c.fillRect(35, -73, 10, 146);
  for (const r of cfg.rangers) { c.save(); c.translate(r.x, r.y); c.rotate(r.dir === 'left' ? -Math.PI / 2 : r.dir === 'right' ? Math.PI / 2 : 0); if (r.type === 'us') { c.fillStyle = '#2f6fb0'; c.fillRect(-12, -23, 6, 46); c.fillStyle = '#c9d1d4'; c.fillRect(-7, -21, 8, 16); c.fillRect(-7, 5, 8, 16); } else { c.fillStyle = '#15191b'; c.fillRect(-12, -19, 12, 38); } c.restore(); }
  for (const s of cfg.lines) { const v = sim.lineTruth ? sim.lineTruth(s) : 0; c.fillStyle = '#23282b'; c.fillRect(s.x - 6, s.y - 7, 12, 14); c.fillStyle = v > 0.5 ? '#ff6a4d' : '#7fe3dc'; c.beginPath(); c.arc(s.x, s.y, 4, 0, 7); c.fill(); }
  if (sim.body.lift) { const l = sim.body.lift; c.strokeStyle = '#0a6461'; c.lineWidth = 1.5; c.fillStyle = '#23282b'; c.fillRect(40, -57, 7, 9); c.fillRect(40, 48, 7, 9); c.globalAlpha = l.h > 25 ? 0.8 : 0.95; c.fillStyle = '#12a5a0'; for (const s of [-1, 1]) { const y = s > 0 ? l.gap / 2 : -l.gap / 2 - 8; c.fillRect(46, y, 50, 8); c.strokeRect(46, y, 50, 8); const e = s > 0 ? y + 8 : -52; c.fillRect(46, e, 6, Math.max(0, s > 0 ? 52 - e : y - e)); } c.globalAlpha = 1; if (l.h > 1) { c.save(); c.translate(74, 66); c.rotate(-sim.phys.th); c.fillStyle = '#15191b'; c.fillRect(-23, -9, 46, 18); c.fillStyle = '#fff'; c.font = '700 12px Onest, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(`${Math.round(l.h)} мм`, 0, 1); c.restore(); } } else if (cfg.grip !== 'none') { const { x, z } = sim.body.gripGeom(), hw = cfg.grip === 'pw' ? 61.5 : 54; const t = 14; c.globalAlpha = z > 60 ? 0.72 : 0.95; c.fillStyle = '#12a5a0'; c.strokeStyle = '#0a6461'; c.lineWidth = 1.5; const bars = [[x - t / 2, -hw - t, t, 2 * hw + 2 * t]]; bars.push([25, -hw - t, Math.max(0, x - 25), t]); if (cfg.grip !== 'g') bars.push([25, hw, Math.max(0, x - 25), t]); for (const b of bars) { c.fillRect(...b); c.strokeRect(...b); } c.globalAlpha = 1; }
  c.fillStyle = '#d13a20'; c.beginPath(); c.moveTo(20, 0); c.lineTo(4, -9); c.lineTo(4, 9); c.closePath(); c.fill(); c.restore();
}
export const boost = (v, m) => Math.round(255 * Math.min(1, v / m) * (0.55 + 0.45 * Math.min(1, m / 60)));
export function paintObj(c, o, shadow) {
  c.save(); c.translate(o.x, o.y); c.rotate(o.th); if (shadow) { c.save(); c.translate(3, 4); c.fillStyle = 'rgba(10,20,22,.22)'; shape(c, o); c.fill(); c.restore(); }
  c.fillStyle = o.color || (o.type === 'wall' ? '#7c878b' : '#c98f4e'); shape(c, o); c.fill(); c.lineWidth = 2; c.strokeStyle = 'rgba(10,20,22,.55)'; c.stroke();
  if (o.on) { c.lineWidth = 2; c.strokeStyle = 'rgba(255,255,255,.85)'; c.strokeRect(-9, -9, 18, 18); } // стоит на другом грузе
  if (o.type === 'cube' && o.n > 1) { c.fillStyle = 'rgba(255,255,255,.92)'; c.rotate(-o.th); c.beginPath(); c.arc(0, 0, 11, 0, 7); c.fill(); c.fillStyle = '#15171a'; c.font = '700 17px Onest, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(o.n, 0, 1); } else if (o.r) { c.beginPath(); c.arc(0, 0, o.r * 0.72, 0, 7); c.stroke(); } c.restore();
}
function shape(c, o) { c.beginPath(); if (o.r) c.arc(0, 0, o.r, 0, 7); else o.poly.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y)); c.closePath(); }
export function paintBeams(c, sim) {
  for (const r of sim.rng_) { if (r.dir === 'down') continue; const [x, y] = sim.toWorld(r.x, r.y), a = sim.phys.th + (r.dir === 'left' ? -Math.PI / 2 : r.dir === 'right' ? Math.PI / 2 : 0); const i = sim.rng_.indexOf(r), t = sim.truthDist(i) * 10; const us = r.type === 'us', d = Math.min(t, us ? 1500 : 800); c.fillStyle = us ? 'rgba(18,140,150,.16)' : 'rgba(224,69,43,.22)'; c.beginPath(); c.moveTo(x, y); const w = us ? 0.225 : 0.02; c.arc(x, y, d, a - w, a + w); c.closePath(); c.fill(); }
}
