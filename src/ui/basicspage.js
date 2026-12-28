// Основы языка: список уроков и страница урока — примеры, которые можно менять, вопрос «что напечатает» и три задачи.
import { h, put, clear, btn, db, seg, ico } from './util.js';
import { LESSONS, BTASKS, lessonById, exCode } from '../content/basics.js';
import { TASKS } from '../content/tasks.js';
import { runOnce, start } from '../vm/contest.js';
import { work, problem, okProg, errBox } from './codepage.js';
import { Editor } from './editor.js';
import { PY_STD, CPP_STD } from './words.js';
export const basDone = l => l.tasks.filter(p => okProg(p.id)).length;
export const basSolved = () => BTASKS.filter(p => okProg(p.id)).length;
const name = id => TASKS.find(t => t.id === id).t;
export const lessonGrid = () => h('ol.bas', LESSONS.map(l => { const k = basDone(l); return h('li', { 'data-s': k === l.tasks.length ? 'ok' : '' }, h('a', { href: '#basics/' + l.id }, h('b', l.t), h('span', l.goal), h('small', k === l.tasks.length ? ico('check', 16) : null, `${k} из ${l.tasks.length}`))); }));
// Пример: небольшой редактор, программу можно менять и запускать.
function example(e, lang, stops) {
  const src = exCode(e.ex, lang).trimEnd(), out = h('div.cout', { 'aria-live': 'polite' }, h('p.muted', 'Здесь появится вывод.')), inp = e.in != null && h('textarea.stdin', { rows: Math.min(4, e.in.split('\n').length + 1), spellcheck: 'false', 'aria-label': 'Ввод', value: e.in }); let stop = null;
  const ed = new Editor({ words: { py: PY_STD, cpp: CPP_STD }, plain: true, onRun: () => run(), onChange: () => { back.hidden = ed.text === src; } }), label = v => { b.querySelector('span').textContent = v; }; const halt = () => { if (stop) stop(); stop = null; label('Запустить'); }; stops.push(halt);
  function run() { if (stop) { halt(); put(clear(out), h('p.muted', 'Остановлено.')); return; } ed.error(0); label('Остановить'); put(clear(out), h('p.muted', 'Работает…')); stop = start(lang, ed.text, (inp ? inp.value : '') + '\n', r => { stop = null; label('Запустить'); if (r.line) ed.error(r.line); put(clear(out), r.out ? h('pre', r.out.slice(0, 4000)) : r.st === 'OK' && h('p.muted', 'Программа ничего не напечатала.'), errBox(r)); }); }
  const b = btn('Запустить', run, { icon: 'play', class: 'small' }), back = btn('Вернуть как было', () => { halt(); ed.set(src, lang); back.hidden = true; }, { class: 'small ghost' }); back.hidden = true; ed.set(src, lang);
  return h('div.exm', h('div.exed', ed.dom), h('div.exout', h('div.row', b, back), inp && h('label', h('span.muted', 'Ввод'), inp), out));
}
const rows = s => s.split('\n').map(x => x.trim().replace(/\s+/g, ' ')).filter(Boolean);
function question(l, lang) {
  const src = exCode(l.read, lang), want = rows(runOnce(lang, src, '\n').out), inp = h('textarea.stdin', { rows: 3, spellcheck: 'false', 'aria-label': 'Что напечатает программа' }), msg = h('p', { 'aria-live': 'polite' }); let tries = 0;
  const ck = () => { const v = rows(inp.value); if (!v.length) { put(clear(msg), 'Впиши, что появится на экране.'); return; } tries++; const ok = v.join('\n') === want.join('\n'), w = !ok && v.join(' ') === want.join(' '); msg.className = ok ? 'okc' : ''; put(clear(msg), ok ? h('b', 'Верно.') : w ? 'Значения верные, но строки разделены не так.' : tries < 2 ? 'Пока нет. Пройди программу по строкам и записывай значения переменных.' : ['Программа напечатает: ', h('code', want.join(' ⏎ ')), '. Пройди её ещё раз и найди, где разошлось.']); };
  return h('section', h('h2', 'Что напечатает программа?'), h('p.muted', 'Сначала ответь сам, не запуская.'), h('div.exm', h('pre', src.trimEnd()), h('div.exout', inp, h('div.row', btn('Проверить', ck, { class: 'small' })), msg)));
}
function lesson(l) {
  const i = LESSONS.indexOf(l), el = h('main.page.lesson'), body = h('div.lbody'); let stops = [], lang = db.get('lang', 'py'), cur = Math.max(0, l.tasks.findIndex(p => !okProg(p.id))); const halt = () => { stops.forEach(f => f()); stops = []; };
  function draw() {
    halt(); const say = (x, tag = 'p') => h(tag, { html: typeof x === 'string' ? x : x[lang] }); const box = h('div'), tabs = h('div.seg.ltabs', { role: 'group', 'aria-label': 'Задачи урока' }); let hold = null;
    const end = h('div.lnext'); const foot = () => { const all = basDone(l) === l.tasks.length, nx = LESSONS[i + 1]; put(clear(end), h('h2', all ? 'Урок пройден' : 'Дальше'), h('p', 'Теперь попробуй на роботе: ', l.use.map((u, k) => [k ? ', ' : '', h('a', { href: '#task/' + u }, name(u))]), '. ', h('a', { href: '#ref/firstprog' }, 'Чем программа для робота отличается'), '.'), h('div.row', nx ? h('a.btn', { href: '#basics/' + nx.id, class: all ? 'primary' : '' }, `Следующий урок: ${nx.t}`) : h('a.btn', { href: '#theory/code', class: all ? 'primary' : '' }, 'Задачи с проверкой на тестах'))); };
    const pick = k => { cur = k; if (hold) hold(); const p = l.tasks[k], w = work(p, { lang: () => lang, onOk: () => { marks(); foot(); } }); hold = () => w.box.stop(); put(clear(box), h('div.cpcols', h('section.ptext', h('h3.lt', p.t), h('p.meta', w.st), problem(p), w.hp), w.box)); marks(); };
    const marks = () => put(clear(tabs), l.tasks.map((p, k) => h('button', { type: 'button', 'aria-pressed': String(k === cur), onclick: () => pick(k) }, okProg(p.id) && ico('check', 15), `${k + 1}. ${p.t}`)));
    put(clear(body), l.b.map(x => x.ex ? example(x, lang, stops) : say(x)), h('p.lbad', h('b', 'Частая ошибка. '), h('span', { html: l.bad[lang] })), question(l, lang), h('section', h('h2', 'Задачи'), h('p.muted', 'Программа проверяется на нескольких наборах данных. Печатай только ответ.'), tabs, box), end); pick(cur); foot(); stops.push(() => hold && hold());
  }
  const pv = LESSONS[i - 1], nx = LESSONS[i + 1]; put(el, h('div.crumb', h('span', h('a', { href: '#basics' }, 'Основы языка'), `, урок ${i + 1} из ${LESSONS.length}`), h('span.sp'), pv && h('a.btn.ghost', { href: '#basics/' + pv.id, title: pv.t, 'aria-label': 'Предыдущий урок' }, ico('back')), nx && h('a.btn.ghost', { href: '#basics/' + nx.id, title: nx.t, 'aria-label': 'Следующий урок' }, ico('next'))), h('div.lhead', h('h1', l.t), seg([['py', 'Python'], ['cpp', 'C++']], lang, v => { lang = v; db.set('lang', v); draw(); }, 'Язык')), body);
  draw(); el.cleanup = halt; return el;
}
export function basicsPage(go, id) {
  void go; if (lessonById[id]) return lesson(lessonById[id]); const n = basSolved();
  return h('main.page.baspage', h('h1', 'Основы языка'), h('p.lead', 'Уроки для тех, кто ещё не писал программы. В каждом есть примеры, которые можно менять, вопрос на понимание и три задачи с проверкой. Уроки одинаковые для Python и C++, язык выбирается на странице урока.'), h('p', 'После первых уроков прочитай, ', h('a', { href: '#ref/firstprog' }, 'из чего состоит программа для робота'), '.'), n > 0 && h('p.muted', `Решено задач: ${n} из ${BTASKS.length}.`), lessonGrid());
}
