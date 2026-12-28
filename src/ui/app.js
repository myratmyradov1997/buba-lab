// Оболочка: разделы, тема, прогресс.
import { h, put, clear, btn, db, dialog, toast, saveFile, pickFile, ico, plural } from './util.js';
import { TASKS, MODULES } from '../content/tasks.js';
import { TOPICS } from '../content/theory.js';
import { homePage } from './home.js';
import { taskPage } from './taskpage.js';
import { labPage } from './lab.js';
import { robotPage } from './robotpage.js';
import { boardPage } from './boardpage.js';
import { theoryPage, bestExam } from './theorypage.js';
import { progSolved } from './codepage.js';
import { PROG } from '../content/prog.js';
import { BTASKS } from '../content/basics.js';
import { basicsPage, basSolved } from './basicspage.js';
import { examPage } from './exampage.js';
import { refPage } from './refpage.js';
import { digest, reportText } from '../content/classinfo.js';
import { classPage } from './classpage.js';
import { CK, ckOk, ckSolved } from './circuits.js';
import { count, prog, solved } from './progress.js';
// На бумаге всегда светлая тема: в тёмной текст вышел бы белым по белому.
let wasDark = null; addEventListener('beforeprint', () => { wasDark = document.documentElement.dataset.theme; document.documentElement.dataset.theme = 'light'; }); addEventListener('afterprint', () => { if (wasDark) document.documentElement.dataset.theme = wasDark; wasDark = null; });
const NAV = [['lab', 'Лаборатория'], ['robot', 'Робот'], ['board', 'Плата'], ['home', 'Задания'], ['theory', 'Теория'], ['exam', 'Зачёт'], ['ref', 'Справка']];
const app = document.getElementById('app'); let page = null; const host = h('div.host'); const nav = h('nav.main', { 'aria-label': 'Разделы' }, NAV.map(([k, t]) => h('a', { href: '#' + k, 'data-k': k }, t)));
const mark = () => { const s = h('svg', { viewBox: '0 0 32 32', width: 26, height: 26, class: 'logo', 'aria-hidden': 'true', html: '<path d="M4 29V5h6v11h12V5h6v24z" class="b"/><rect x="1.500" y="14" width="4" height="11" rx="1.500" class="t"/><rect x="26.500" y="14" width="4" height="11" rx="1.500" class="t"/><rect x="10" y="20" width="12" height="6" class="p"/>' }); return s; };
const themeB = btn('', () => { const t = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark'; db.set('theme', t); theme(); }, { icon: 'moon', title: 'Светлая или тёмная тема', class: 'ghost' }); function theme() { const t = db.get('theme') || (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'); document.documentElement.dataset.theme = t; put(clear(themeB), ico(t === 'dark' ? 'sun' : 'moon')); if (page && page.bench) { page.bench.v3 && page.bench.v3.theme(); page.bench.hot = performance.now() + 600; } }
const head = h('header.top', h('a.brand', { href: '#lab' }, mark(), h('b', 'Буба-Лаб')), nav, h('span.sp'), btn('Прогресс', () => progress(), { class: 'ghost', icon: 'bars', title: 'Прогресс и отчёт' }), themeB); put(clear(app), head, host); theme();
const go = (r, force) => { const x = '#' + r; if (location.hash === x || force && location.hash.split('/')[0] === x) route(); else location.hash = x; };
function route() {
  const [r, ...a] = (location.hash.slice(1) || 'lab').split('/'); if (page && page.cleanup) try { page.cleanup(); } catch (e) { console.error(e); } const m = document.querySelector('.modal'); if (m) m.remove(); const P = { home: () => homePage(go), basics: () => basicsPage(go, a[0]), task: () => taskPage(a[0], go), lab: () => labPage(go), robot: () => robotPage(go, a[0]), board: () => boardPage(go, a[0], a[1]), theory: () => theoryPage(go, a[0], a[1]), exam: () => examPage(go), ref: () => refPage(go, a[0]), class: () => classPage() }; const k = P[r] ? r : 'lab'; page = null; clear(host); try { page = P[k](); } catch (e) { console.error(e); page = h('main.page', h('h1', 'Раздел не открылся'), h('p', 'Обнови страницу. Если не поможет, сохрани прогресс и сообщи учителю текст ошибки:'), h('pre', String(e && e.message))); } host.append(page); document.body.classList.toggle('full', page.classList.contains('bench')); [...nav.children].forEach(x => x.dataset.k === (k === 'task' || k === 'basics' ? 'home' : k) ? x.setAttribute('aria-current', 'page') : x.removeAttribute('aria-current')); const t = page.querySelector('h1'); document.title = (t ? t.textContent + ' — ' : '') + 'Буба-Лаб'; if (!page.classList.contains('bench')) scrollTo(0, 0); const cur = nav.querySelector('[aria-current]'); if (cur && cur.scrollIntoView && nav.scrollWidth > nav.clientWidth) nav.scrollLeft = cur.offsetLeft - 40;
}
addEventListener('hashchange', route);
function progress() {
  const th = db.get('th', {}), ex = db.get('exh', []), exams = db.get('exams', []), who = h('input', { type: 'text', value: db.get('who', ''), placeholder: 'Фамилия, класс', onchange: () => db.set('who', who.value.trim()) }); const n = count(TASKS); const rows = MODULES.map(m => h('tr', h('td', m.t), h('td', `${count(m.tasks)} из ${m.tasks.length}`)));
  dialog('Прогресс', h('div.progress', !db.persistent && h('p.badc', 'Браузер не сохраняет данные этой страницы. Перед закрытием сохрани прогресс файлом.'), h('p', `Решено ${n} ${plural(n, 'задание', 'задания', 'заданий')} из ${TASKS.length}.`), h('table.mini', h('tr', h('td', 'Основы языка'), h('td', `${basSolved()} из ${BTASKS.length} задач`)), rows, h('tr', h('td', 'Теория'), h('td', `${Object.values(th).reduce((s, x) => s + x.r, 0)} задач с первого раза`)), h('tr', h('td', 'Программирование'), h('td', `${progSolved()} из ${PROG.length} задач`)), h('tr', h('td', 'Сборка схем'), h('td', `${ckSolved()} из ${CK.length}`)), h('tr', h('td', 'Пробные туры'), h('td', exams.length ? `лучший ${bestExam()}` : 'не было')), h('tr', h('td', 'Зачёты'), h('td', String(ex.length)))), h('label.fld1', h('span', 'Кто занимается'), who), h('p.muted', 'Прогресс хранится только в этом браузере. Файлом его можно перенести на другой компьютер или сдать учителю.'), h('div.row', btn('Сохранить файл', () => saveFile(`buba-lab-${(db.get('who') || 'progress').replace(/[^\wА-Яа-яЁё-]+/g, '_')}.json`, JSON.stringify({ kind: 'buba-lab', v: 1, data: { ...db.all(), class: undefined } }), 'application/json'), { icon: 'save' }), btn('Загрузить файл', () => pickFile('.json', t => { try { const o = JSON.parse(t); if (o.kind !== 'buba-lab' || typeof o.data !== 'object') throw 0; const old = db.all(); db.replace({ ...o.data, theme: old.theme, class: old.class }); toast('Прогресс загружен'); const m = document.querySelector('.modal'); if (m) m.remove(); route(); } catch { toast('Это не файл прогресса Буба-Лаб'); } }), { icon: 'load' }), btn('Отчёт для учителя', () => report(), {})), h('label.chk', h('input', { type: 'checkbox', checked: !!db.get('teacher'), onchange: e => db.set('teacher', e.target.checked) }), h('span', 'Я учитель: показывать решения сразу')), h('p', h('a', { href: '#class', onclick: () => { const m = document.querySelector('.modal'); if (m) m.remove(); } }, 'Класс: файлы всех учеников в одной таблице'))), [['Закрыть', null, 'primary']]);
}
function report() {
  const s = reportText(digest(db.all()), new Date().toLocaleDateString('ru-RU')); dialog('Отчёт для учителя', h('pre.report', s), [['Скопировать', () => { navigator.clipboard && navigator.clipboard.writeText(s).then(() => toast('Скопировано'), () => toast('Выдели текст и скопируй вручную')); return false; }], ['Скачать', () => { saveFile('buba-lab-отчёт.txt', '\ufeff' + s); return false; }, 'primary']]);
}
if (window.__buba) window.__buba.go = go; if (document.fonts && document.fonts.load) Promise.all(['600 20px Onest', '400 14px Onest', '700 12px "JetBrains Mono"'].map(f => document.fonts.load(f, 'Аa1'))).then(route, route); else route();
