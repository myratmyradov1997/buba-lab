// Сводка по файлам прогресса: отчёт об одном ученике и таблица класса. Файлы приходят извне, поэтому всё приводим к числам и строкам.
import { MODULES, TASKS } from './tasks.js';
import { TOPICS } from './theory.js';
import { PROG } from './prog.js';
import { BTASKS, LESSONS } from './basics.js';
import { SKILLS } from './skills.js';
import { CIRCUITS } from './circuits.js';
const N = x => Number.isFinite(+x) ? +x : 0, O = x => x && typeof x === 'object' && !Array.isArray(x) ? x : {}, A = x => Array.isArray(x) ? x.filter(y => y && typeof y === 'object') : [], S = (x, n = 60) => String(x ?? '').replace(/[\u0000-\u001f\u007f]+/g, ' ').trim().slice(0, n);
const own = (o, k) => Object.prototype.hasOwnProperty.call(o, k) ? O(o[k]) : {};
const day = x => /^\d{4}-\d\d-\d\d$/.test(x) ? x : '';
export const ruDay = d => day(d) ? d.split('-').reverse().join('.') : '';
// Оставляем только то, что нужно для сводки: тексты программ и настройки не храним.
export function digest(D) {
  D = O(D); const R = { who: S(D.who), t: {}, th: {}, k: {}, b: {}, c: {}, tours: [], tests: [], last: '' }; const see = d => { d = day(d); if (d > R.last) R.last = d; };
  for (const t of TASKS) { const p = own(O(D.p), t.id), ok = O(p.ok), L = ['py', 'cpp'].filter(l => ok[l]); L.forEach(l => see(ok[l])); see(p.last); if (L.length || N(p.tries)) R.t[t.id] = { ok: L, tries: N(p.tries), best: N(p.best), hints: N(p.hints), sol: !!p.sol }; }
  for (const t of TOPICS) { const q = own(O(D.th), t.id); if (N(q.n)) R.th[t.id] = { n: N(q.n), r: Math.min(N(q.r), N(q.n)) }; }
  for (const p of PROG) { const k = own(O(D.kp), p.id), L = ['py', 'cpp'].filter(l => O(k.ok)[l]); if (L.length || N(k.tries)) R.k[p.id] = { ok: L, tries: N(k.tries), best: N(k.best), of: N(k.of), hints: N(k.hints), sol: !!k.sol }; }
  for (const p of BTASKS) { const k = own(O(D.kp), p.id); if (['py', 'cpp'].some(l => O(k.ok)[l]) || N(k.tries)) R.b[p.id] = { ok: ['py', 'cpp'].some(l => O(k.ok)[l]), tries: N(k.tries) }; }
  for (const c of CIRCUITS) { const k = own(O(D.ckp), c.id); if (k.ok || N(k.tries)) R.c[c.id] = { ok: !!k.ok, tries: N(k.tries) }; }
  for (const e of A(D.exams)) { see(e.d); R.tours.push({ d: day(e.d), got: N(e.got), max: N(e.max) || 40, min: N(e.min) }); }
  for (const e of A(D.exh)) { const at = A(e.at).map(a => ({ got: N(a.got), max: N(a.max) })); see(e.d); if (at.length) R.tests.push({ d: day(e.d), id: S(e.id), at }); }
  return R;
}
const LN = { py: 'Python', cpp: 'C++' }, done = (R, id) => !!(R.t[id] && R.t[id].ok.length), sum = a => a.reduce((x, y) => x + y, 0);
const bestOf = a => a.reduce((x, y) => !x || y.got / y.max > x.got / x.max ? y : x, null);
export function stats(R) {
  const th = Object.values(R.th), n = sum(th.map(x => x.n)); return { mods: MODULES.map(m => m.tasks.filter(t => done(R, t.id)).length), tasks: TASKS.filter(t => done(R, t.id)).length, thN: n, thR: n ? Math.round(100 * sum(th.map(x => x.r)) / n) : null, prog: Object.values(R.k).filter(x => x.ok.length).length, bas: Object.values(R.b || {}).filter(x => x.ok).length, ck: Object.values(R.c).filter(x => x.ok).length, tour: bestOf(R.tours), test: bestOf(R.tests.flatMap(e => e.at).filter(a => a.max)), last: R.last };
}
export function reportText(R, today = '') {
  const s = stats(R), L = ['Буба-Лаб, отчёт', `Ученик: ${R.who || 'не указан'}`, today ? `Дата: ${today}` : `Последнее занятие: ${ruDay(R.last) || 'не записано'}`, '']; const tail = x => `${x.hints ? `, подсказок ${x.hints}` : ''}${x.sol ? ', смотрел решение' : ''}`;
  if (Object.keys(R.b || {}).length) { L.push(`Основы языка: ${s.bas} из ${BTASKS.length} задач`); for (const l of LESSONS) { const a = l.tasks.filter(p => R.b[p.id]); if (a.length) L.push(`  ${l.t}: ${a.filter(p => R.b[p.id].ok).length} из ${l.tasks.length}, проверок ${sum(a.map(p => R.b[p.id].tries))}`); } }
  MODULES.forEach((m, i) => { L.push(`${m.t}: ${s.mods[i]} из ${m.tasks.length}`); for (const t of m.tasks) { const p = R.t[t.id]; if (p) L.push(`  ${p.ok.length ? '+' : '-'} ${t.t}: ${p.ok.length ? `решено (${p.ok.map(l => LN[l]).join(', ')})` : `лучший результат ${p.best} %`}, попыток ${p.tries}${tail(p)}`); } });
  const none = SKILLS.flatMap(g => g.list).filter(([, , ids]) => ids.length && !ids.some(id => done(R, id))); L.push('', none.length ? 'Умения Приложения 2 без решённых заданий:' : 'По каждому умению Приложения 2 решено хотя бы одно задание.'); if (none.length > 8) L.push('  ' + none.map(x => x[0]).join(', ')); else for (const [n, t] of none) L.push(`  ${n} ${t}`);
  if (s.thN) { L.push('', 'Теория (решено с первого раза):'); for (const t of TOPICS) if (R.th[t.id]) L.push(`  ${t.t}: ${R.th[t.id].r} из ${R.th[t.id].n}`); }
  if (Object.keys(R.k).length) { L.push('', `Программирование: ${s.prog} из ${PROG.length}`); for (const p of PROG) { const k = R.k[p.id]; if (k) L.push(`  ${k.ok.length ? '+' : '-'} ${p.t}: ${k.ok.length ? `решено (${k.ok.map(l => LN[l]).join(', ')})` : `тестов ${k.best} из ${k.of || '?'}`}, проверок ${k.tries}${tail(k)}`); } }
  if (Object.keys(R.c).length) { L.push('', `Сборка схем: ${s.ck} из ${CIRCUITS.length}`); for (const c of CIRCUITS) { const k = R.c[c.id]; if (k) L.push(`  ${k.ok ? '+' : '-'} ${c.t}: включений ${k.tries}`); } }
  if (R.tours.length) { L.push('', 'Пробные туры:'); for (const e of R.tours) L.push(`  ${ruDay(e.d)}: ${e.got} из ${e.max} за ${e.min} мин`); }
  if (R.tests.length) { L.push('', 'Зачёты:'); for (const e of R.tests) L.push(`  ${ruDay(e.d)}, ${(TASKS.find(t => t.id === e.id) || { t: e.id }).t}: ${e.at.map(a => `${a.got} из ${a.max}`).join(', ')}`); }
  return L.join('\n');
}
// Что разобрать вместе: задания, на которых застряли, и темы, где мало верных ответов с первого раза.
export function advice(list) {
  const stuck = TASKS.map(t => { const a = list.filter(R => R.t[t.id] && !R.t[t.id].ok.length); return { id: t.id, t: t.t, who: a.map(R => R.who || 'без имени'), n: a.length, tries: sum(a.map(R => R.t[t.id].tries)) }; }).filter(x => x.n).sort((a, b) => b.n - a.n || b.tries - a.tries).slice(0, 6);
  const topics = TOPICS.map(t => { const a = list.map(R => R.th[t.id]).filter(Boolean), n = sum(a.map(x => x.n)); return { id: t.id, t: t.t, n, pc: n ? Math.round(100 * sum(a.map(x => x.r)) / n) : 0 }; }).filter(x => x.n >= 5 && x.pc < 70).sort((a, b) => a.pc - b.pc).slice(0, 6);
  const skills = list.length ? SKILLS.flatMap(g => g.list).filter(([, , ids]) => ids.length).map(([n, t, ids]) => ({ n, t, id: ids[0], k: list.filter(R => ids.some(id => done(R, id))).length })).filter(x => x.k * 2 < list.length).sort((a, b) => a.k - b.k) : [];
  return { stuck, topics, skills };
}
export const COLS = [['Всего заданий', TASKS.length], ['Основы языка', BTASKS.length], ...MODULES.map(m => [m.t, m.tasks.length]), ['Программирование', PROG.length], ['Сборка схем', CIRCUITS.length]];
export const values = R => { const s = stats(R); return [s.tasks, s.bas, ...s.mods, s.prog, s.ck]; };
export function csv(list) {
  const q = x => { let s = String(x); if (/^[=+\-@\t]/.test(s)) s = "'" + s; return /[";\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
  const rows = [['Ученик', ...COLS.map(c => `${c[0]} (из ${c[1]})`), 'Теория с первого раза, %', 'Задач по теории', 'Лучший пробный тур', 'Лучший зачёт', 'Последнее занятие']];
  for (const R of list) { const s = stats(R), b = x => x ? `${x.got} из ${x.max}` : ''; rows.push([R.who || 'без имени', ...values(R), s.thR ?? '', s.thN, b(s.tour), b(s.test), ruDay(s.last)]); }
  return '\ufeff' + rows.map(r => r.map(q).join(';')).join('\r\n');
}
// Файл → запись ученика. Возвращает null, если это не файл прогресса.
export function readFile(text, name = '') { try { const o = JSON.parse(text); if (!o || o.kind !== 'buba-lab' || !o.data || typeof o.data !== 'object') return null; const R = digest(o.data); if (!R.who) R.who = S(name.replace(/^buba-lab-|\.json$/g, '').replace(/_/g, ' ')); return R; } catch { return null; } }
export function merge(list, R) { const k = x => x.who.toLowerCase().replace(/ё/g, 'е').replace(/\s+/g, ' '), i = list.findIndex(x => k(x) === k(R)); const out = i < 0 ? [...list, R] : list.map((x, j) => j === i ? (R.last >= x.last ? R : x) : x); return out.sort((a, b) => a.who.localeCompare(b.who, 'ru')); }
