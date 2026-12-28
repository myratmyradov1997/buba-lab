// Главная: живой робот и карта заданий, нарисованная как поле с линией.
import { h, btn, ico, plural, db } from './util.js';
import { MODULES, TASKS } from '../content/tasks.js';
import { CK, ckSolved } from './circuits.js';
import { solved, prog, nextTask, count } from './progress.js';
import { Session } from '../vm/session.js';
import { getField } from '../content/runner.js';
import { makeConfig } from '../sim/robot.js';
import { SAMPLES } from '../content/samples.js';
import { PROG } from '../content/prog.js';
import { progSolved } from './codepage.js';
import { bestExam } from './theorypage.js';
import { lessonGrid } from './basicspage.js';
import { fieldCanvas, paintRobot } from './draw.js';
const heroCode = () => SAMPLES.find(s => s.id === 'pd').py().replace('while True:\n', 'from neopixel import NeoPixel\nleds = NeoPixel(Pin(22), 8)\n\nwhile True:\n').replace('    print(f"error:{error:.0f} u:{u:.0f}")\n', '    n = max(0, min(7, int(3.5 + error / 12)))\n    leds.fill((0, 0, 0))\n    leds[n] = (0, 60, 50)\n    leds.write()\n').replace('POWER, KP, KD = 38', 'POWER, KP, KD = 34');
function hero() {
  const cv = h('canvas.herocv', { role: 'img', 'aria-label': 'Робот БУБА едет по чёрной линии' }), c = cv.getContext('2d'); const still = matchMedia('(prefers-reduced-motion: reduce)').matches; let ses = null, raf = 0, img = null, last = 0, on = true; const F = getField('oval');
  const init = () => { ses = new Session({ field: F, cfg: makeConfig(), scene: { start: { x: 900, y: 250, th: 0 } }, seed: 5, lang: 'py', files: { 'main.py': heroCode() } }); ses.start(); ses.run(900); };
  const draw = () => { const r = cv.getBoundingClientRect(), d = Math.min(2, devicePixelRatio || 1); if (r.width < 10) return; const W = Math.round(r.width * d), H = Math.round(r.height * d); if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; img = null; } const z = Math.min(W / 2130, H / 1290); if (!img) img = fieldCanvas(F.def, z); c.setTransform(1, 0, 0, 1, 0, 0); c.fillStyle = '#fdfdfb'; c.fillRect(0, 0, W, H); c.setTransform(z, 0, 0, z, W / 2 - 1200 * z, H / 2 - 750 * z); c.drawImage(img, 0, 0, F.w, F.h); paintRobot(c, ses.sim, { shadow: true }); };
  const loop = t => { if (!cv.isConnected) { if (last) return; raf = requestAnimationFrame(loop); return; } raf = requestAnimationFrame(loop); const dt = Math.min(60, t - (last || t)); last = t; if (!on || document.hidden) return; if (!still) ses.run(dt); draw(); };
  init(); raf = requestAnimationFrame(loop); const io = new IntersectionObserver(e => { on = e[0].isIntersecting; }); io.observe(cv); cv.stop = () => { cancelAnimationFrame(raf); io.disconnect(); }; return cv;
}
const tour = (t, l) => [h('dt', t), h('dd', l.map(([r, a, b]) => h('a', { href: '#' + r }, h('b', a), h('small', b))))];
const section = (t, d, list) => h('section.map', h('h2', t), d && h('p.muted.mapnote', d), h('div.lanes', list.map(m => { const k = count(m.tasks); return h('section.lane', { 'data-long': m.tasks.length > 12 ? '1' : null, 'data-done': String(k === m.tasks.length) }, h('header', h('h3', m.t), h('span.cnt', `${k} из ${m.tasks.length}`), h('p', m.d)), h('ol', m.tasks.map(t => { const p = prog(t.id), s = solved(t.id); return h('li', { 'data-s': s ? 'ok' : p.tries ? 'try' : '' }, h('a', { href: '#task/' + t.id }, h('i', s && ico('check', 13)), h('span', t.t, t.exam && h('small', t.exam)), h('span.lv', { title: `Сложность ${t.lv} из 5`, 'aria-label': `Сложность ${t.lv} из 5` }, [1, 2, 3, 4, 5].map(i => h('b', { class: i <= t.lv ? 'f' : '' }))))); }))); })));
export function homePage(go) {
  const nx = nextTask(), n = count(TASKS), started = n > 0 || Object.keys(db.get('p', {})).length > 0; const cv = hero();
  const el = h('main.home', h('section.hero', h('div.herotext', h('h1', 'Задания для робота БУБА'), h('p', 'Каждую программу проверяют три робота с разными моторами, датчиками и расстановкой предметов. Выводы и библиотеки такие же, как на настоящей плате.'), h('div.row', nx ? btn(started ? `Продолжить: ${nx.t}` : 'Начать с первого задания', () => go('task/' + nx.id), { class: 'primary big', icon: 'play' }) : btn('Пройти зачёт', () => go('exam'), { class: 'primary big' }), btn('В лабораторию', () => go('lab'), { class: 'big' })), started && h('p.muted', `Решено ${n} ${plural(n, 'задание', 'задания', 'заданий')} из ${TASKS.length}.`)), cv),
    section('Задания для Бубы', '', MODULES.filter(m => !m.pt)), section('Проектный тур: манипулятор', 'Рука с электромагнитом, камерой и маркером на полигоне из технического задания 2026/27 года. Для 9, 10 и 11 классов.', MODULES.filter(m => m.pt)),
    h('section.tours', h('h2', 'Подготовка к турам'), h('dl', tour('Теоретический', [['theory', 'Задачи по темам', '15 тем'], ['theory/code', 'Программирование', `${progSolved()} из ${PROG.length}`], ['theory/exam', 'Пробный тур', bestExam() || '240 минут']]), tour('Практический', [['exam', 'Зачёт с таймером', 'две попытки'], ['board/circuits', 'Сборка схем', `${ckSolved()} из ${CK.length}`], ['board/schemes', 'Схемы Э1 и Э3', 'чертёж'], ['ref/skills', 'Карта умений', 'что уже отработано'], ['ref/plan', 'План подготовки', '12 недель']]), tour('Проектный', [['task/armservo', 'Манипулятор', 'с первого задания'], ['task/camfind', 'Шашки и камера', '10–11 класс'], ['ref/project', 'Что требует ЕТЗ', 'справка']]))),
    h('section.map.basmap', h('h2', 'Если язык пока незнаком'), h('p.muted.mapnote', 'Двенадцать коротких уроков по Python и C++ для тех, кто ещё не писал программы.'), lessonGrid()));
  el.cleanup = () => cv.stop(); return el;
}
