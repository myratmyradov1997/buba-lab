// Класс: файлы прогресса учеников в одной таблице. Всё остаётся в этом браузере.
import { h, put, clear, btn, db, dialog, toast, saveFile, plural } from './util.js';
import { readFile, merge, stats, values, COLS, advice, csv, reportText, ruDay } from '../content/classinfo.js';
export function classPage() {
  const out = h('div.classout'), get = () => db.get('class', []);
  const take = async files => {
    let list = get(), ok = 0; const bad = []; for (const f of files) { const R = f.size < 5e6 ? readFile(await f.text(), f.name) : null; if (R) { list = merge(list, R); ok++; } else bad.push(f.name); }
    db.set('class', list); draw(); toast(bad.length ? `Не файлы прогресса: ${bad.slice(0, 3).join(', ')}${bad.length > 3 ? ` и ещё ${bad.length - 3}` : ''}` : `Добавлено: ${ok}`);
  };
  const inp = h('input', { type: 'file', accept: '.json', multiple: true, class: 'vh', 'aria-label': 'Файлы прогресса', onchange: () => { const a = [...inp.files]; inp.value = ''; if (a.length) take(a); } });
  const card = R => dialog(R.who || 'Без имени', h('pre.report', reportText(R)), [['Закрыть', null, 'primary'], ['Убрать из таблицы', () => { db.set('class', get().filter(x => x !== R)); draw(); }]]);
  const cell = (v, n) => h('td', { 'data-f': v === n ? 'all' : v ? 'some' : null }, String(v));
  const draw = () => {
    const L = get(), none = !L.length; clear(out); top.querySelectorAll('[data-need]').forEach(b => { b.disabled = none; });
    if (none) { put(out, h('ol.how', ['Ученик открывает «Прогресс», вписывает фамилию и класс и нажимает «Сохранить файл».', 'Ты собираешь файлы любым удобным способом: почта, флешка, общий диск.', 'Добавь их сюда все сразу. Если прислали новый файл, он заменит старый.'].map(x => h('li', x)))); return; }
    const a = advice(L), b = x => x ? `${x.got} из ${x.max}` : '';
    put(out, h('p.muted', `${L.length} ${plural(L.length, 'ученик', 'ученика', 'учеников')}. Нажми на фамилию, чтобы открыть отчёт.`),
      h('div.scrollx', h('table.ctab', h('thead', h('tr', h('th', 'Ученик'), COLS.map(([t, n]) => h('th', t, h('small', `из ${n}`))), h('th', 'Теория', h('small', 'с первого раза')), h('th', 'Пробный тур', h('small', 'лучший')), h('th', 'Зачёт', h('small', 'лучший')), h('th', 'Последнее занятие'))),
        h('tbody', L.map(R => { const s = stats(R); return h('tr', h('th', { scope: 'row' }, h('button.lnk', { type: 'button', onclick: () => card(R) }, R.who || 'без имени')), values(R).map((v, i) => cell(v, COLS[i][1])), h('td', s.thR === null ? '' : `${s.thR} %`), h('td', b(s.tour)), h('td', b(s.test)), h('td', ruDay(s.last))); })))),
      h('div.cadv', h('section', h('h2', 'Застряли на заданиях'), a.stuck.length ? h('ol', a.stuck.map(x => h('li', h('a', { href: '#task/' + x.id }, x.t), h('span', ` ${x.who.slice(0, 4).join(', ')}${x.n > 4 ? ` и ещё ${x.n - 4}` : ''}. Попыток: ${x.tries}.`)))) : h('p.muted', 'Все начатые задания решены.')),
        h('section', h('h2', 'Трудные темы теории'), a.topics.length ? h('ol', a.topics.map(x => h('li', h('a', { href: '#theory/' + x.id }, x.t), h('span', ` ${x.pc} % с первого раза, решали ${x.n} ${plural(x.n, 'задачу', 'задачи', 'задач')}.`)))) : h('p.muted', 'Нет тем, где меньше 70 % верных ответов. Тема попадает сюда после пяти задач.')),
        h('section', h('h2', 'Умения, которых нет у большинства'), a.skills.length ? h('ol.cskl', a.skills.slice(0, 8).map(x => h('li', { value: null }, h('a', { href: '#task/' + x.id }, `${x.n} ${x.t}`), h('span', ` Есть у ${x.k} из ${L.length}.`)))) : h('p.muted', 'Каждое умение Приложения 2 отработала хотя бы половина класса.'), a.skills.length > 8 ? h('p.muted', `И ещё ${a.skills.length - 8}.`) : null)));
  };
  const top = h('div.row', btn('Добавить файлы', () => inp.click(), { class: 'primary', icon: 'load' }), inp, h('button.btn', { type: 'button', 'data-need': '1', onclick: () => saveFile('buba-lab-класс.csv', csv(get()), 'text/csv') }, 'Скачать таблицу'), h('button.btn.ghost', { type: 'button', 'data-need': '1', onclick: () => dialog('Убрать всех учеников?', h('p', 'Таблица очистится. Файлы на компьютере останутся.'), [['Убрать', () => { db.set('class', []); draw(); }, 'primary'], ['Отмена']]) }, 'Убрать всех'));
  const el = h('main.page.classp', h('h1', 'Класс'), h('p.lead', 'Собери файлы прогресса учеников и получи общую таблицу и список того, что стоит разобрать вместе.'), top, h('p.muted', 'Файлы можно перетащить на страницу. Они читаются в этом браузере и никуда не отправляются.'), out);
  const over = e => { if (![...(e.dataTransfer ? e.dataTransfer.types : [])].includes('Files')) return; e.preventDefault(); el.classList.toggle('drop', e.type === 'dragover'); if (e.type === 'drop') take([...e.dataTransfer.files]); }, ev = ['dragover', 'dragleave', 'drop']; ev.forEach(n => addEventListener(n, over)); el.cleanup = () => ev.forEach(n => removeEventListener(n, over));
  draw(); return el;
}
