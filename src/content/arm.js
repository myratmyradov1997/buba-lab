// Общее для заданий проектного тура: настройка манипулятора, сцены, проверки.
import { cpp } from './snips.js';
import { cellName } from '../sim/arm.js';
export const armCfg = (o = {}) => ({ arm: true, lines: [], rangers: [], imu: false, oled: '128x64', ...o });
export const BASE = { field: 'polygon', start: { x: 273, y: 261.5, th: 0 } };
export const run = (parts, main, setup = '', pre = '') => cpp(parts, `${pre}void setup() {\n  Serial.begin(115200);\n  armBegin();\n${setup}${main.replace(/^\n/, '')}}\n\nvoid loop() {\n}\n`);
export const MG = '  pinMode(MAGNET, OUTPUT);\n', SH = '  camera.photo();\n  findSheet();\n';
export const INC = `  while (!Serial.available()) delay(5);\n  int n = Serial.parseInt(), k = Serial.parseInt();\n  Serial.readStringUntil('\\n');      // остаток строки\n`;
export const cells = (r, k, ok = () => true) => { const all = []; for (let n = 0; n < 9; n++) for (let q = 1; q <= 6; q++) if (ok(n, q)) all.push([n, q]); const out = []; while (out.length < k && all.length) { const [a] = all.splice(Math.floor(r() * all.length), 1); out.push(a); for (let i = all.length - 1; i >= 0; i--) if (Math.abs(all[i][0] - a[0]) + Math.abs(all[i][1] - a[1]) === 0) all.splice(i, 1); } return out; };
export const tilted = r => { const q = (a, b) => (r() < 0.5 ? -1 : 1) * (a + (b - a) * r()); return { dx: q(1.5, 4.8), dy: q(1.5, 4.8), a: q(1.6, 2.9) * Math.PI / 180 }; };
export const COLORS = ['red', 'green', 'blue', 'yellow', 'purple'], CRU = { red: 'красная', green: 'зелёная', blue: 'синяя', yellow: 'жёлтая', purple: 'пурпурная' };
export const where = (j, m) => { if (m.held) return 'осталась в захвате'; const c = j.sim.cell(m); return `${cellName(c.n, c.k)}, до центра ${c.d.toFixed(1)} мм${m.z > 1 ? `, высота ${Math.round(m.z)} мм` : ''}`; };
// рука вернулась в зону размещения, если перед этим что-то сделала
export const homeCrit = j => { let away = false; j.crit('h', 'Устройство вернулось в зону размещения и остановилось'); j.on(() => { if (!j.sim.home) away = true; }); j.end(() => j.set('h', away && j.sim.home && j.sim.still && !j.sim.held, !away ? 'рука не выезжала' : j.sim.held ? 'шашка осталась в захвате' : '')); };
export const calm = (j, list, text = 'Другие шашки остались на местах') => { j.crit('q', text); j.end(() => { const b = list.filter(m => Math.hypot(m.x - m.x0, m.y - m.y0) > 3); j.set('q', j.sim.stat.lifts > 0 && !b.length, b.length ? `сдвинута шашка из клетки ${name0(j, b[0])}` : ''); }); };
export const name0 = (j, m) => { const [x, y] = j.sim.toSheet(m.x0, m.y0); return cellName(Math.round(x / 28), Math.round(y / 28)); };
export const ETZ = '<p class="note">По Единому техническому заданию проектного тура 2026/27. Своё устройство ты строишь сам, поэтому размеры и выводы у него будут другими. Способ решения останется тем же.</p>';
export const FIN = '<p class="note">По материалам проектного тура заключительного этапа 2026 года. Размеры бланка и порядок проверки в тренажёре упрощены.</p>';
