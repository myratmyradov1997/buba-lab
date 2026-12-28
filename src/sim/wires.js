// Провода: контакты платы 5.2.1G, выводы модулей и то, что получится, если соединить их именно так.
// Номера контактов и цепи — из официальной распиновки платы.
import { clashes } from './robot.js';
const g = 'GND', v3 = '3V3', v5 = '5V';
export const CONN = {
  X6: ['GP28', 'GP27', 'GP26'], X7: [v3, v3, v3], X10: [g, g, g], X8: [v3, g, 'GP5', 'GP4'], X9: [g, v5, 'GP22'], X11: ['GP20', v5, g], X12: [g, v5, 'GP21'],
  X13: [g, g, g, g, g, g], X14: [v3, v3, v3, v3, v3, v3], X15: ['GP2', 'GP3', 'GP6', 'GP7', 'GP8', 'GP9'], X16: [g, g, v3, v3, 'GP5', 'GP5', 'GP4', 'GP4'], X17: [g, v3, 'GP0', 'GP1'], X18: ['GP16', v3, 'GP17', 'GP19', 'GP18', g], X20: [v5, v5], X22: ['GP13', v3, 'GP12'],
};
export const net = c => { const [x, n] = c.split('.'); return CONN[x] && CONN[x][n - 1]; };
const gpio = c => { const n = c && net(c); return n && n[0] === 'G' && n[1] === 'P' ? +n.slice(2) : null; };
export const KIND = {
  line: { pins: ['VCC', 'GND', 'AO'], v: v3 }, sharp: { pins: ['Vo', 'GND', 'VCC'], v: v5 }, us: { pins: ['VCC', 'Trig', 'Echo', 'GND'], v: v5 }, servo: { pins: ['S', '+5', 'GND'], v: v5, vcc: '+5' }, imu: { pins: ['VCC', 'GND', 'SCL', 'SDA'], v: v3 },
};
const OWN = { 2: 'левый энкодер', 3: 'левый энкодер', 6: 'правый энкодер', 7: 'правый энкодер', 12: 'кнопка SB1', 13: 'кнопка SB2', 22: 'светодиоды HL8–HL15' };
const DIR = { front: 'вперёд', left: 'влево', right: 'вправо', down: 'вниз' }, SIDE = { L: 'левый', R: 'правый', C: 'средний' };
// у одинаковых датчиков в подписи есть высота, а если и она совпала — сторона
export function rangerName(c, r) {
  const n = `${r.type === 'us' ? 'HC-SR04' : 'Sharp'}, ${DIR[r.dir]}`, tw = c.rangers.filter(q => q !== r && q.type === r.type && q.dir === r.dir); if (!tw.length) return n; const s = tw.filter(q => q.z === r.z && (q.y || 0) !== (r.y || 0)); return `${n}, ${r.z} мм${s.length ? r.y < Math.max(...s.map(q => q.y || 0)) ? ', левый' : ', правый' : ''}`;
}
// модули, которые подключают проводами; у клешни с подъёмником обе сервы вставлены штатно
export function modules(c) {
  const o = c.lines.map(s => ({ id: 'l' + s.id, k: 'line', t: `Датчик линии, ${SIDE[s.id] || s.id}`, o: s })); c.rangers.forEach((r, i) => o.push({ id: 'r' + i, k: r.type, t: rangerName(c, r), o: r }));
  if (c.grip !== 'none' && c.grip !== 'lift') o.push({ id: 's', k: 'servo', t: 'Серва хвата', o: c }); if (c.imu) o.push({ id: 'i', k: 'imu', t: 'BNO055', o: c }); return o;
}
// провода под уже заданные выводы: сигналы — куда сказано, питание — в ближайшие свободные контакты
const SIG = { 26: ['X6.3'], 27: ['X6.2'], 28: ['X6.1'], 8: ['X15.5'], 9: ['X15.6'], 16: ['X18.1'], 17: ['X18.3'], 18: ['X18.5'], 19: ['X18.4'], 0: ['X17.3'], 1: ['X17.4'], 20: ['X11.1'], 21: ['X12.3'], 4: ['X8.4', 'X16.7', 'X16.8'], 5: ['X8.3', 'X16.5', 'X16.6'] };
export function plug(c, only) {
  const W = { ...(c.wires || {}) }, busy = new Set(Object.values(W)); const put = (k, list) => { if (W[k]) return; const f = list.find(x => !busy.has(x)); if (f) { W[k] = f; busy.add(f); } };
  const V5 = ['X20.2', 'X20.1', 'X9.2', 'X12.2', 'X11.2'], V3 = ['X14.6', 'X14.5', 'X14.4', 'X14.3', 'X14.2', 'X14.1'], G = ['X13.5', 'X13.6', 'X13.4', 'X13.3', 'X13.2', 'X13.1'];
  const all = modules(c).filter(m => !only || only === m.id); for (const m of [...all].sort((a, b) => (b.k === 'servo') - (a.k === 'servo'))) {
    const s = (p, n) => n !== null && n !== undefined && SIG[n] && put(`${m.id}.${p}`, SIG[n]), q = m.o;
    if (m.k === 'servo') { const x = q.servoPin === 21; s('S', q.servoPin); put('s.+5', x ? ['X12.2'] : ['X11.2']); put('s.GND', x ? ['X12.1'] : ['X11.3']); }
    if (m.k === 'line' || m.k === 'sharp') { const p = q.pin, col = p === 26 ? 3 : p === 27 ? 2 : 1; s(m.k === 'line' ? 'AO' : 'Vo', p); put(`${m.id}.GND`, [`X10.${col}`, ...G]); put(`${m.id}.VCC`, m.k === 'line' ? [`X7.${col}`, ...V3] : ['X20.1', ...V5]); }
    if (m.k === 'us') { s('Trig', q.trig); s('Echo', q.echo); put(`${m.id}.VCC`, V5); put(`${m.id}.GND`, G); }
    if (m.k === 'imu') { put('i.VCC', ['X8.1', 'X16.3', 'X16.4']); put('i.GND', ['X8.2', 'X16.1', 'X16.2']); put('i.SCL', SIG[5]); put('i.SDA', SIG[4]); }
  } return W;
}
// перенести провода в описание робота: какой вывод достался модулю и есть ли у него питание
export function applyWires(c) {
  const W = c.wires; if (!W) return c; const ids = new Set(modules(c).map(m => m.id)); for (const k in W) if (!ids.has(k.split('.')[0]) || !net(W[k])) delete W[k];
  for (const m of modules(c)) {
    const at = p => W[`${m.id}.${p}`], K = KIND[m.k], V = at(K.vcc || 'VCC') && net(at(K.vcc || 'VCC')), Gn = at('GND') && net(at('GND')); let pw = 'ok'; if (V === g && (Gn === v3 || Gn === v5)) pw = 'rev'; else if (Gn !== g || (V !== v3 && V !== v5)) pw = 'off'; else if (V !== K.v) pw = V === v5 ? 'hi' : 'lo';
    const q = m.o; if (m.k === 'servo') { q.servoPin = gpio(at('S')); q.servoPw = pw; } else if (m.k === 'imu') { q.imuPw = pw; q.imuBus = net(at('SCL') || 'X0.1') === 'GP5' && net(at('SDA') || 'X0.1') === 'GP4'; } else { q.pw = pw; if (m.k === 'us') { q.trig = gpio(at('Trig')); q.echo = gpio(at('Echo')); } else q.pin = gpio(at(m.k === 'line' ? 'AO' : 'Vo')); }
  } return c;
}
const PWT = { off: 'нет питания: нужны оба провода, VCC и GND', rev: 'VCC и GND перепутаны. Настоящий модуль от этого сгорает', hi: 'питание 5 В вместо 3,3 В', lo: 'питание 3,3 В вместо 5 В' };
// [важность, текст]: bad — работать не будет или сломается, warn — ненадёжно, info — полезно знать
export function checkCfg(c) {
  const o = [], use = new Map(), W = c.wires; const take = (p, n, bus) => { if (p === null || p === undefined) return; if (OWN[p]) o.push(['bad', `GP${p} уже занят на плате: ${OWN[p]}. Переставь этот провод: ${n}.`]); if (use.has(p) && !bus) o.push(['bad', `GP${p} занят дважды: ${use.get(p)} и ${n}.`]); use.set(p, n); };
  for (const m of modules(c)) {
    const q = m.o, pw = m.k === 'servo' ? q.servoPw : m.k === 'imu' ? q.imuPw : q.pw; if (pw && pw !== 'ok') o.push([pw === 'hi' && m.k === 'imu' ? 'warn' : 'bad', `${m.t}: ${PWT[pw]}.${pw === 'hi' && m.k === 'line' ? ' На выходе AO будет до 5 В, а Pico выдерживает 3,3 В.' : pw === 'lo' && m.k === 'us' ? ' Датчик не ответит.' : pw === 'lo' && m.k === 'sharp' ? ' Показания будут неверными.' : ''}`]);
    const sg = (p, n, name) => { const at = W && W[`${m.id}.${name}`]; if (p === null || p === undefined) o.push(['bad', at ? `${m.t}: сигнал ${name} соединён с ${net(at) === g ? 'землёй' : 'питанием'}. Это короткое замыкание выхода.` : `${m.t}: не подключён вывод ${name}.`]); else take(p, n); };
    if (m.k === 'line' || m.k === 'sharp') { sg(q.pin, m.t, m.k === 'line' ? 'AO' : 'Vo'); if (q.pin !== null && q.pin !== undefined && q.pin < 26) o.push(['bad', `${m.t}: у GP${q.pin} нет АЦП, программа увидит только 0 или 1. Аналоговый сигнал веди на GP26, GP27 или GP28 (разъём X6).`]); }
    if (m.k === 'us') { sg(q.trig, `Trig (${m.t})`, 'Trig'); sg(q.echo, `Echo (${m.t})`, 'Echo'); const J = { 8: ['XS2', c.xs2], 9: ['XS1', c.xs1] }; if (q.echo !== null && q.echo !== undefined) { if (J[q.echo]) { if (J[q.echo][1]) o.push(['bad', `Echo выдаёт 5 В, а ${J[q.echo][0]} замкнута: сигнал идёт на GP${q.echo} мимо делителя. Разомкни ${J[q.echo][0]}.`]); } else o.push(['bad', `На GP${q.echo} нет делителя, а Echo выдаёт 5 В. Подключай Echo к GP8 или GP9.`]); } if (J[q.trig] && !J[q.trig][1]) o.push(['warn', `Trig идёт через делитель и ослаблен. Замкни ${J[q.trig][0]}.`]); }
    if (m.k === 'servo') sg(q.servoPin, 'серва хвата', 'S'); if (m.k === 'imu' && q.imuBus === false) o.push(['bad', W && (W['i.SCL'] || W['i.SDA']) ? 'BNO055: SCL веди на GP5, SDA на GP4. Удобнее всего разъём X8.' : 'BNO055: не подключены SCL и SDA.']);
  }
  for (const t of clashes(c)) o.push(['bad', t]);
  if (c.grip === 'lift') { if (c.rangers.some(r => r.dir === 'front' && r.z > 26 && r.z < 110)) o.push(['info', 'Поднятый груз закроет дальномер, который стоит выше 26 мм. Расстояние до опоры меряй нижним.']); } else if (c.grip !== 'none' && c.rangers.some(r => r.dir === 'front' && r.z < 30)) o.push(['info', 'Опущенная рамка может попасть в луч нижнего дальномера. Измеряй расстояние при поднятом хвате.']);
  if (!c.lines.length) o.push(['info', 'Без датчиков линии робот не увидит разметку поля.']); return o;
}
export const gp = p => p === null || p === undefined ? 'не подключён' : 'GP' + p;
// убрать модуль: его провода снимаются, у остальных дальномеров сдвигаются номера
export function drop(c, kind, i) {
  const list = kind === 'line' ? c.lines : c.rangers, W = c.wires || {}; if (kind === 'line') { const id = 'l' + list[i].id; for (const k in W) if (k.startsWith(id + '.')) delete W[k]; } else { const N = {}; for (const k in W) { const m = k.match(/^r(\d+)\.(.+)$/); if (!m) N[k] = W[k]; else if (+m[1] !== i) N[`r${+m[1] - (+m[1] > i ? 1 : 0)}.${m[2]}`] = W[k]; } c.wires = N; } list.splice(i, 1); return c;
}
