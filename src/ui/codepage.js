// Задачи на программирование: список, страница задачи и блок «редактор + проверка», который использует и пробный тур.
import { h, put, clear, btn, db, seg, plural, ico } from './util.js';
import { PROG, progById, START } from '../content/prog.js';
import { judge, start, same, LIMIT, VERDICT } from '../vm/contest.js';
import { Editor } from './editor.js';
import { PY_STD, CPP_STD } from './words.js';
const LV = ['', 'Для начала', 'Средние', 'Сложные'], NAME = { py: 'Python', cpp: 'C++' };
const kp = id => db.get('kp', {})[id] || {}; const setKp = (id, o) => db.set('kp', { ...db.get('kp', {}), [id]: { ...kp(id), ...o } });
export const okProg = id => Object.keys(kp(id).ok || {}).length > 0;
export const progSolved = () => PROG.filter(p => Object.keys(kp(p.id).ok || {}).length).length;
const ADV = { TL: 'Программа не уложилась в отведённое время. Проверь, не бесконечный ли цикл, и подумай, какая работа повторяется зря.', OL: 'Программа печатает слишком много. Скорее всего, цикл не заканчивается.', WA: 'Программа отработала, но ответ другой.' };
const cut = (s, n = 420) => { s = s.replace(/\n$/, ''); return s.length > n ? s.slice(0, n) + ` … (всего ${s.length} ${plural(s.length, 'знак', 'знака', 'знаков')})` : s; };
export const errBox = r => r.st === 'OK' ? null : h('div.cerr', h('p', h('b', r.line ? `${VERDICT[r.st][0].toUpperCase() + VERDICT[r.st].slice(1)}, строка ${r.line}: ` : `${VERDICT[r.st][0].toUpperCase() + VERDICT[r.st].slice(1)}. `), r.st === 'TL' || r.st === 'OL' ? ADV[r.st] : r.msg), r.hint && h('p', r.hint));
const bigNote = r => r.big && h('p.cerr', 'В программе есть числа больше 9 · 10¹⁵. Тренажёр хранит такие числа приближённо, на настоящем компьютере ответ может быть другим.');
// p — задача; o.get/o.set — хранение кода; o.onJudge(res) — результат проверки; o.exam — без показа тестов; o.fixed — язык выбирают снаружи
export function codeBox(p, o) {
  let lang = o.lang() || db.get('lang', 'py'), stop = null; const ed = new Editor({ words: { py: PY_STD, cpp: CPP_STD }, plain: true, onChange: t => o.set(lang, t), onRun: () => run() });
  const inp = h('textarea.stdin', { rows: 5, spellcheck: 'false', 'aria-label': 'Ввод для запуска', value: p.ex[0] }), out = h('div.cout', { 'aria-live': 'polite' }), res = h('div.verd', { 'aria-live': 'polite' }), edb = h('div.edbox.cbed', ed.dom);
  const runB = btn('Запустить', () => run(), { icon: 'play', title: 'Ctrl+Enter' }), chk = btn('Отправить на проверку', () => send(), { class: 'primary', icon: 'check' });
  const load = () => { ed.set(o.get(lang) ?? (p.st || START)[lang], lang); ed.error(0); }; const busy = v => { runB.querySelector('span').textContent = v === 'run' ? 'Остановить' : 'Запустить'; chk.querySelector('span').textContent = v === 'judge' ? 'Остановить' : 'Отправить на проверку'; runB.disabled = v === 'judge'; chk.disabled = v === 'run'; }; const halt = () => { if (stop) { stop(); stop = null; } busy(''); };
  function run() {
    if (stop) { halt(); put(clear(out), h('p.muted', 'Остановлено.')); return; } ed.error(0); busy('run'); put(clear(out), h('p.muted', 'Работает…'));
    stop = start(lang, ed.text, inp.value.endsWith('\n') ? inp.value : inp.value + '\n', r => { stop = null; busy(''); if (r.line) ed.error(r.line); const part = r.t / LIMIT[lang] * 100; put(clear(out), r.out ? h('pre', cut(r.out, 6000)) : r.st === 'OK' && h('p.muted', 'Программа ничего не напечатала.'), errBox(r), bigNote(r), r.st === 'OK' && h('p.muted', `Время: ${part < 1 ? 'меньше 1' : Math.round(part)} % от предела.`)); });
  }
  function show(list, total) { // квадратики тестов
    return h('ol.tests', Array.from({ length: total }, (_, i) => { const x = list[i]; return h('li', { class: x ? (x.v === 'OK' ? 'ok' : 'no') : '', title: x ? `Тест ${i + 1}: ${VERDICT[x.v]}` : `Тест ${i + 1}` }, x ? ico(x.v === 'OK' ? 'check' : 'close', 14) : String(i + 1), x && h('span.vh', `Тест ${i + 1}: ${VERDICT[x.v]}`)); }));
  }
  function send() {
    if (stop) { halt(); put(clear(res), h('p.muted', 'Проверка остановлена.')); return; } ed.error(0); if (!ed.text.trim() || (!p.st && ed.text.trim() === START[lang].trim())) { put(clear(res), h('p', 'Сначала напиши программу.')); return; } busy('judge'); db.flush(); const T = p.tests().length, L = []; put(clear(res), show(L, T)); const lg = lang, src = ed.text;
    stop = judge(p, lang, ed.text, { progress: l => { put(clear(res), show(l, T)); }, done: l => {
      stop = null; busy(''); const ok = l.filter(x => x.v === 'OK').length, i = l.findIndex(x => x.v !== 'OK'), f = l[i]; if (f && f.r.line && src === ed.text) ed.error(f.r.line);
      const full = f && !o.exam && f.v !== 'CE' && h('details', { open: f.t.in.length < 300 }, h('summary', p.in ? `Тест ${i + 1}: что было на входе` : 'Сравни ответы'), h('div.io', p.in && h('div', h('h4', 'Ввод'), h('pre', cut(f.t.in))), h('div', h('h4', 'Нужный ответ'), h('pre', cut(f.t.out))), h('div', h('h4', 'Ответ программы'), h('pre', cut(f.r.out) || '(пусто)'))), p.in && f.t.in.length < 20000 && btn('Взять этот ввод для запуска', () => { inp.value = f.t.in.replace(/\n$/, ''); inp.focus(); }, { class: 'small' }));
      put(clear(res), show(l, l[0].v === 'CE' ? 0 : T), h('p', h('b', { class: f ? 'badc' : 'okc' }, l[0].v === 'CE' ? 'Программа не запустилась.' : f ? `Пройдено тестов: ${ok} из ${T}.` : `Все тесты пройдены: ${T} из ${T}.`), f && l[0].v !== 'CE' && ` Тест ${i + 1}: ${VERDICT[f.v]}.`), f && (f.v === 'WA' ? h('p', p.lines && same(f.r.out, f.t.out) ? 'Значения верные, но строки разделены не так, как в условии.' : ADV.WA) : errBox(f.r)), f && bigNote(f.r), full); if (o.onJudge) o.onJudge({ ok, total: T, lang: lg, all: !f, ce: l[0].v === 'CE' });
    } });
  }
  const sg = seg([['py', 'Python'], ['cpp', 'C++']], lang, v => { halt(); lang = v; o.setLang(v); load(); }, 'Язык'); load();
  const el = h('div.cbox', h('div.cbar', !o.fixed && sg, h('span.sp'), runB, chk), edb, res, h('div.cio', { class: p.in ? '' : 'solo' }, p.in && h('div', h('div.row', h('h3', 'Ввод'), h('span.sp'), p.ex.length > 1 && p.ex.map((x, i) => btn(`Пример ${i + 1}`, () => { inp.value = x; }, { class: 'small ghost' }))), inp), h('div', h('h3', 'Вывод'), out)));
  el.stop = halt; el.setCode = (l, t) => { if (l !== lang) { lang = l; sg.set(l); o.setLang(l); } ed.replace(t); o.set(l, t); ed.dom.scrollIntoView({ block: 'center' }); }; el.view = ed; return el;
}
export const problem = p => [p.text.split('\n').reduce((a, x) => { if (x.startsWith('•')) { const l = a[a.length - 1]; if (l && l.tagName === 'UL') l.append(h('li', x.slice(1).trim())); else a.push(h('ul', h('li', x.slice(1).trim()))); } else a.push(h('p', x.replace(/^\d\) /, m => m))); return a; }, []), p.in && [h('h3', 'Ввод'), h('p', p.in)], h('h3', 'Вывод'), h('p', p.out), p.in && h('h3', p.ex.length > 1 ? 'Примеры' : 'Пример'), p.in && p.tests().slice(0, p.ex.length).map(t => h('div.io', h('div', h('h4', 'Ввод'), h('pre', t.in.trimEnd())), h('div', h('h4', 'Вывод'), h('pre', t.out.trimEnd()))))];
const state = id => { const s = kp(id), ok = Object.keys(s.ok || {}); return ok.length ? h('span.okc', ico('check', 16), ' ' + ok.map(l => NAME[l]).join(', ')) : s.best ? h('span.muted', `${s.best} из ${s.of} тестов`) : null; };
export function codeList() {
  return h('main.page.codelist', h('div.crumb', h('a', { href: '#theory' }, 'Теория')), h('h1', 'Программирование'), h('p.lead', 'На теоретическом туре нужно написать две программы. Каждая читает данные, считает и печатает ответ, а система проверяет её на тестах. Робот здесь не нужен. ', h('a', { href: '#basics' }, 'Если ещё не программировал, начни с уроков.')),
    [1, 2, 3].map(l => h('section', h('h2', LV[l]), h('ul.plist', PROG.filter(p => p.lv === l).map(p => h('li', h('a', { href: '#theory/code/' + p.id }, h('b', p.t), h('span', p.know)), state(p.id)))))),
    h('section.howto', h('h2', 'Как читать данные'), h('div.io', h('div', h('h4', 'Python'), h('pre', `n = int(input())                 # одно число
a, b = map(int, input().split()) # два числа в строке
row = list(map(int, input().split())) # весь ряд
s = input()                      # строка целиком
print(a, b)                      # вывод через пробел`)), h('div', h('h4', 'C++'), h('pre', `int n; cin >> n;                 // одно число
int a, b; cin >> a >> b;         // два числа
vector<int> v(n);                // ряд из n чисел
for (int& x : v) cin >> x;
string s; cin >> s;              // слово
cout << a << ' ' << b << endl;   // вывод`))), h('ul', ['Печатай только ответ. Слова «Введите число» система примет за ошибку.', 'Лишние пробелы и переводы строк не мешают: сравниваются сами числа и слова.', 'Проверь крайние случаи: одно число, одинаковые числа, самые большие значения.', 'Если программа не успевает на больших тестах, ищи повторную работу в цикле.'].map(x => h('li', x)))));
}
// Рабочее место одной задачи: редактор с проверкой, отметка о решении, подсказки и решение. o.lang — язык, выбранный снаружи.
export function work(p, o = {}) {
  const id = p.id, cur = () => o.lang ? o.lang() : kp(id).l || db.get('lang', 'py');
  const box = codeBox(p, { fixed: !!o.lang, lang: () => o.lang ? o.lang() : kp(id).l, setLang: l => { setKp(id, { l }); db.set('lang', l); help(); }, get: l => db.get(`k/${id}/${l}`), set: (l, t) => db.set(`k/${id}/${l}`, t), onJudge: r => { if (r.ce) return; const s = kp(id), q = { tries: (s.tries || 0) + 1 }; if (r.ok >= (s.best || 0)) { q.best = r.ok; q.of = r.total; } if (r.all) q.ok = { ...(s.ok || {}), [r.lang]: 1 }; setKp(id, q); put(clear(st), state(id)); help(); if (r.all && o.onOk) o.onOk(); } });
  const st = h('span', state(id)), hp = h('div.hints'); let sol = false;
  function help() { const s = kp(id), n = s.hints || 0, open = db.get('teacher') || s.ok || (s.tries || 0) >= 3; put(clear(hp), h('h3', 'Подсказки'), n ? h('ol', p.hints.slice(0, n).map(x => h('li', x))) : null, h('div.row', n < p.hints.length && btn(n ? 'Ещё подсказка' : 'Показать подсказку', () => { setKp(id, { hints: n + 1 }); help(); }), open ? btn(sol ? 'Скрыть решение' : 'Показать решение', () => { sol = !sol; if (sol) setKp(id, { sol: 1 }); help(); }) : h('span.muted', 'Решение откроется после трёх проверок.')), sol && [h('pre', p.sol[cur()].trimEnd()), btn('Вставить в редактор', () => box.setCode(cur(), p.sol[cur()]), { class: 'small' })]); }
  help(); return { box, st, hp };
}
export function codePage(id, go) {
  const p = progById[id]; if (!p) return codeList(); const i = PROG.indexOf(p), { box, st, hp } = work(p);
  const nx = PROG[i + 1], pv = PROG[i - 1]; const el = h('main.page.codepage', h('div.crumb', h('a', { href: '#theory' }, 'Теория'), ' / ', h('a', { href: '#theory/code' }, 'Программирование'), h('span.sp'), pv && h('a.btn.ghost', { href: '#theory/code/' + pv.id, title: pv.t, 'aria-label': 'Предыдущая задача' }, ico('back')), nx && h('a.btn.ghost', { href: '#theory/code/' + nx.id, title: nx.t, 'aria-label': 'Следующая задача' }, ico('next'))), h('div.cpcols', h('section.ptext', h('h1', p.t), h('p.meta', h('span.muted', p.know), st), problem(p), hp), box)); el.cleanup = () => box.stop(); void go; return el;
}
