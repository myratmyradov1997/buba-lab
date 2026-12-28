// Устройства на шине I2C: экран SSD1306 и датчик ориентации BNO055 на уровне регистров.
export class SSD1306 {
  constructor(size = '128x64') { const [w, h] = size.split('x').map(Number); this.w = w; this.h = h; this.pages = 8; this.ram = new Uint8Array(1024); this.reset(); }
  reset() { this.on = false; this.inv = false; this.allOn = false; this.mode = 2; this.c0 = 0; this.c1 = 127; this.p0 = 0; this.p1 = 7; this.col = 0; this.page = 0; this.mux = 63; this.segre = false; this.comrev = false; this.contrast = 127; this.pump = false; this.args = []; this.need = 0; this.cmd = 0; this.start = 0; this.off = 0; this.compins = 0x12; this.ver = 0; for (let i = 0; i < 1024; i++) this.ram[i] = 0; }
  write(b) {
    let i = 0; while (i < b.length) { const c = b[i++]; const co = c & 0x80, dc = c & 0x40; if (co) { if (i < b.length) dc ? this.data(b[i++]) : this.command(b[i++]); } else { while (i < b.length) dc ? this.data(b[i++]) : this.command(b[i++]); } } this.ver++; return true;
  }
  read(n) { return new Uint8Array(n).fill(this.on ? 0x03 : 0x43); }
  data(v) { this.ram[this.page * 128 + this.col] = v; if (this.mode === 0) { if (this.col >= this.c1) { this.col = this.c0; this.page = this.page >= this.p1 ? this.p0 : this.page + 1; } else this.col++; } else if (this.mode === 1) { if (this.page >= this.p1) { this.page = this.p0; this.col = this.col >= this.c1 ? this.c0 : this.col + 1; } else this.page++; } else this.col = (this.col + 1) & 127; }
  command(c) {
    if (this.need) { this.args.push(c); if (--this.need === 0) this.exec(this.cmd, this.args); return; }
    const n = { 0x20: 1, 0x21: 2, 0x22: 2, 0x26: 6, 0x27: 6, 0x29: 5, 0x2a: 5, 0x81: 1, 0x8d: 1, 0xa3: 2, 0xa8: 1, 0xd3: 1, 0xd5: 1, 0xd9: 1, 0xda: 1, 0xdb: 1, 0xad: 1 }[c]; if (n) { this.cmd = c; this.need = n; this.args = []; return; } this.exec(c, []);
  }
  exec(c, a) {
    if (c === 0xae) this.on = false; else if (c === 0xaf) this.on = true; else if (c === 0xa6) this.inv = false; else if (c === 0xa7) this.inv = true; else if (c === 0xa4) this.allOn = false; else if (c === 0xa5) this.allOn = true; else if (c === 0x20) this.mode = a[0] & 3; else if (c === 0x21) { this.c0 = a[0] & 127; this.c1 = a[1] & 127; this.col = this.c0; } else if (c === 0x22) { this.p0 = a[0] & 7; this.p1 = a[1] & 7; this.page = this.p0; }
    else if (c === 0xa8) this.mux = a[0] & 63; else if (c === 0xda) this.compins = a[0]; else if (c === 0xa0) this.segre = false; else if (c === 0xa1) this.segre = true; else if (c === 0xc0) this.comrev = false; else if (c === 0xc8) this.comrev = true; else if (c === 0x81) this.contrast = a[0]; else if (c === 0x8d) this.pump = !!(a[0] & 4); else if (c === 0xd3) this.off = a[0] & 63; else if (c >= 0x40 && c <= 0x7f) this.start = c & 63; else if (c >= 0xb0 && c <= 0xb7) this.page = c & 7; else if (c <= 0x0f) this.col = (this.col & 0xf0) | c; else if (c <= 0x1f) this.col = (this.col & 0x0f) | ((c & 7) << 4);
  }
  // пиксель на стекле (x,y) — с учётом ориентации модуля на плате
  px(x, y) {
    if (!this.on || !this.pump) return 0; if (this.allOn) return 1; if (y > this.mux) return 0; const H = this.mux + 1; let ry = this.comrev ? y : H - 1 - y; if (this.h === 32 && this.compins & 0x10) { if (ry & 1) return this.inv ? 1 : 0; ry = ry >> 1; } else if (this.h === 64 && !(this.compins & 0x10)) ry = (ry >> 1) + (ry & 1 ? 32 : 0); ry = (ry + this.start) & 63; const rx = this.segre ? x : 127 - x; const v = (this.ram[(ry >> 3) * 128 + rx] >> (ry & 7)) & 1; return v ^ (this.inv ? 1 : 0);
  }
  text() { // для проверок: распознать строки 8×8 стандартного шрифта
    return this;
  }
}
export class BNO055 {
  constructor(sim) { this.sim = sim; this.reg = 0; this.r = new Uint8Array(128); this.r[0] = 0xa0; this.r[1] = 0xfb; this.r[2] = 0x32; this.r[3] = 0x0f; this.r[0x3b] = 0x80; this.r[0x36] = 0x0f; this.r[0x39] = 0; this.zero = 0; this.tMode = -1e9; this.busyUntil = 0; this.drift = 0; }
  write(b, t) { if (t < this.busyUntil) return false; this.reg = b[0]; for (let i = 1; i < b.length; i++) this.set(b[0] + i - 1, b[i], t); return true; }
  set(a, v, t) { if (a === 0x3f && v & 0x20) { this.busyUntil = t + 650000; this.r[0x3d] = 0; return; } if (a === 0x3d) { const m = v & 15; if (m !== (this.r[0x3d] & 15)) { this.tMode = t + (m ? 7000 : 19000); if (m >= 8) this.zero = this.sim.phys.th; } } this.r[a & 127] = v; }
  read(n, t) {
    if (t < this.busyUntil) return null; const o = new Uint8Array(n), p = this.sim.phys, md = this.r[0x3d] & 15; const on = md && t >= this.tMode; const R = this.r; const w16 = (a, v) => { v = Math.round(v) & 0xffff; R[a] = v & 255; R[a + 1] = v >> 8; };
    if (on) { const age = (t - this.tMode) / 1e6; const deg = this.sim.real ? 0.01 * age : 0; let h = ((p.th - this.zero) * 180 / Math.PI + deg) % 360; if (h < 0) h += 360; const gz = -p.w * 180 / Math.PI + (this.sim.real ? this.sim.gauss() * 0.06 : 0); if (md >= 8) { w16(0x1a, Math.min(5759, Math.round(h * 16) % 5760)); w16(0x1c, this.sim.gauss() * 1); w16(0x1e, this.sim.gauss() * 1); const q = -(p.th - this.zero) / 2; w16(0x20, Math.cos(q) * 16384); w16(0x22, 0); w16(0x24, 0); w16(0x26, Math.sin(q) * 16384); w16(0x2e, 0); w16(0x30, 0); w16(0x32, 981); } w16(0x14, this.sim.gauss()); w16(0x16, this.sim.gauss()); w16(0x18, gz * 16); w16(0x08, this.sim.ax * 100 / 1000 + this.sim.gauss() * 2); w16(0x0a, -p.vx * 0 + this.sim.gauss() * 2); w16(0x0c, 981); const g = Math.min(3, Math.floor(age / 1)), ac = Math.min(3, Math.floor(age / 6)); R[0x35] = (Math.min(3, Math.min(g, ac)) << 6) | (g << 4) | (ac << 2) | Math.min(3, Math.floor(age / 8)); R[0x34] = 27; R[0x39] = md >= 8 ? 5 : 6; } else for (let i = 8; i < 0x34; i++) R[i] = 0;
    for (let i = 0; i < n; i++) o[i] = R[(this.reg + i) & 127]; this.reg = (this.reg + n) & 127; return o;
  }
}
