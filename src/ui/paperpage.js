// Варианты теории для печати: листы ученикам и лист с ответами учителю.
import { h, put, clear, btn, db, num, plural } from './util.js';
import { TOPICS, digits, roundNote } from '../content/theory.js';
import { makePaper, LEVELS, topicName } from '../content/paper.js';
const DEF = { tour: false, topics: TOPICS.map(t => t.id), n: 6, lv: 0, vars: 4, gap: 1, sol: true, seed: 0 }, GAP = [[0, 'Не оставлять'], [1, 'Немного'], [2, 'Много']];
const answer = p => num(p.a, digits(p) ?? 0) + (p.u === '°' ? '°' : p.u ? ' ' + p.u : ''), newSeed = () => 1000 + Math.floor(Math.random() * 9000);
export function paperPage() {
  const S = { ...DEF, ...db.get('paper', {}) }; if (!S.seed) S.seed = newSeed(); const out = h('div.sheets', { 'aria-live': 'off' }), info = h('p.muted', { role: 'status' });
  const set = (k, v) => { S[k] = v; draw(); };
  const sel = (label, k, opts) => h('label.fld', h('span', label), h('select', { onchange: e => set(k, +e.target.value) }, opts.map(([v, t]) => h('option', { value: v, selected: S[k] === v }, t))));
  const range = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => [a + i, String(a + i)]);
  const seed = h('input', { type: 'text', inputmode: 'numeric', value: S.seed, onchange: e => { const v = Math.floor(+e.target.value); set('seed', v > 0 && v < 1e6 ? v : newSeed()); } });
  const boxes = TOPICS.map(t => h('label.chk', h('input', { type: 'checkbox', checked: S.topics.includes(t.id), 'data-t': t.id, onchange: () => set('topics', TOPICS.map(x => x.id).filter(id => tops.querySelector(`[data-t=${id}]`).checked)) }), h('span', t.t))), tops = h('div.ptops', boxes);
  const all = v => { tops.querySelectorAll('input').forEach(i => { i.checked = v; }); set('topics', v ? TOPICS.map(t => t.id) : []); };
  const own = h('div.pown', h('div.pform', sel('Задач в варианте', 'n', range(1, 15)), sel('Сложность', 'lv', LEVELS)), h('fieldset', h('legend', 'Темы'), tops, h('div.row', btn('Все темы', () => all(true), { class: 'ghost' }), btn('Снять все', () => all(false), { class: 'ghost' }))));
  const mode = (v, t, d) => h('label.chk', h('input', { type: 'radio', name: 'pm', checked: S.tour === v, onchange: () => set('tour', v) }), h('span', h('b', t), h('br'), d));
  const go = btn('Напечатать', () => window.print(), { class: 'primary' });
  const sheet = (list, v) => h('section.sheet', h('header', h('div', h('b', `Вариант ${v + 1}`), h('span', `Набор ${S.seed}`)), h('p', 'Фамилия, имя ', h('i.ln'), ' Класс ', h('i.ln.s'))),
    h('ol', list.map(p => h('li', h('div.pq', h('div', { html: p.q }), h('span.pp', `${p.pts} ${plural(p.pts, 'балл', 'балла', 'баллов')}`)), p.fig ? h('div.figw', { html: p.fig }) : null, S.gap ? h('div.gap', { class: 'g' + S.gap }) : null, h('p.pa', 'Ответ: ', h('i.ln.s'), p.u ? ' ' + p.u : '', roundNote(p) && h('span.muted', ' ' + roundNote(p)))))));
  const key = R => h('section.sheet.key', h('header', h('div', h('b', 'Ответы для учителя'), h('span', `Набор ${S.seed}, наибольший балл ${R.sum}`))), h('div.scrollx', h('table.mini', h('tr', h('th', 'Задача'), R.sheets.map((_, v) => h('th', `Вариант ${v + 1}`))), R.items.map((it, i) => h('tr', h('td', h('b', i + 1), ` ${topicName(it.topic)}, ${it.pts} б.`), R.sheets.map(s => h('td', answer(s[i]))))))),
    S.sol && R.sheets.map((s, v) => h('div.psol', h('h3', `Решения, вариант ${v + 1}`), h('ol', s.map(p => h('li', { html: p.sol }))))));
  const draw = () => {
    db.set('paper', S); seed.value = S.seed; own.hidden = S.tour; clear(out); const R = makePaper(S); go.disabled = !R.items.length;
    if (!R.items.length) { info.textContent = 'Выбери хотя бы одну тему.'; return; }
    info.textContent = `${R.items.length} ${plural(R.items.length, 'задача', 'задачи', 'задач')} в варианте, наибольший балл ${R.sum}.` + (!S.tour && R.items.length < S.n ? ' Больше разных задач с такой сложностью в этих темах нет.' : ''); put(out, R.sheets.map(sheet), key(R));
  };
  draw();
  return h('main.page.paperp', h('div.pset', h('h1', 'Варианты для печати'), h('p.lead', 'Листы для класса и ответы к ним. Во всех вариантах одни и те же виды задач, но разные числа.'),
    h('fieldset.pmode', h('legend', 'Что печатаем'), mode(false, 'Свой набор', 'Темы, число и сложность задач выбираешь ты'), mode(true, 'Как на региональном этапе', 'Восемь задач с числом в ответе на 31 балл')), own,
    h('div.pform', sel('Вариантов', 'vars', range(1, 8)), sel('Место для решения', 'gap', GAP), h('label.fld', h('span', 'Номер набора'), seed), h('label.chk', h('input', { type: 'checkbox', checked: S.sol, onchange: e => set('sol', e.target.checked) }), h('span', 'Решения на листе учителя'))),
    h('p.muted', 'По номеру набора те же листы можно получить снова.'), h('div.row', go, btn('Другие задачи', () => set('seed', newSeed()), { icon: 'dice' }), h('a.btn.ghost', { href: '#theory' }, 'К темам')), info), out);
}
