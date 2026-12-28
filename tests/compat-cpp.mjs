import fs from 'fs'; import { Session } from '../src/vm/session.js'; import { makeConfig } from '../src/sim/robot.js'; import { line } from '../src/sim/field.js';
const dir = new URL('./official/cpp/', import.meta.url).pathname; const only = process.argv[2]; const secs = +(process.argv[3] || 9);
const F = { w: 2400, h: 1500, items: [line([[100, 750], [2300, 750]]), line([[900, 300], [900, 1200]])] }; let bad = 0;
for (const f of fs.readdirSync(dir)) { if (only && !f.includes(only)) continue; const s = new Session({ lang: 'cpp', field: F, cfg: makeConfig('examples'), scene: { start: { x: 400, y: 750, th: 0 }, objs: [{ type: 'wall', x: 900, y: 750, w: 20, h: 1400, z: 200 }] }, files: { 'main.ino': fs.readFileSync(dir + f, 'utf8') } });
  const t = Date.now(); let err = ''; try { s.start(); for (let i = 0; i < secs * 2; i++) { s.run(300); const b = i % 6 === 1 ? 1 : i % 6 === 4 ? 2 : 0; if (b) s.sim.press(b, true); s.run(120); if (b) s.sim.press(b, false); s.run(80); } } catch (e) { err = e.stack; }
  const e = s.vm.error, ok = !err && !e; if (!ok) bad++; console.log(ok ? 'ok  ' : 'FAIL', f, s.vm.halted ? 'конец: ' + s.vm.exitReason : 'работает', `${Date.now() - t} мс, x=${s.sim.phys.x.toFixed(0)}`, 'leds', JSON.stringify(s.sim.leds[0]), err || (e ? JSON.stringify(e) : '')); if (only) console.log(s.lines.slice(0, 40).map(x => (x[0] === 'out' ? '' : '[' + x[0] + ']') + x[1]).join('')); }
console.log('ошибок:', bad);
if (typeof bad !== 'undefined') process.exitCode = bad ? 1 : 0;
