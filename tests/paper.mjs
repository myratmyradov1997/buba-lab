// Варианты для печати: одинаковые виды задач, разные числа, один номер набора — одни и те же листы.
import { makePaper, LEVELS } from '../src/content/paper.js'; import { TOPICS } from '../src/content/theory.js'; import { rng } from '../src/sim/board.js';
let n = 0, bad = 0, same = 0; const fail = (...a) => { if (bad++ < 12) console.log('плохо', ...a); }, ids = TOPICS.map(t => t.id);
for (let s = 1; s <= 400; s++) { const r = rng(s), i = (a, b) => a + Math.floor(r() * (b - a + 1)); const o = { tour: s % 4 === 0, topics: ids.filter(() => r() < 0.5), n: i(1, 15), lv: LEVELS[i(0, 3)][0], seed: i(1, 9999), vars: i(1, 8) }; const P = makePaper(o); n++;
  if (JSON.stringify(P) !== JSON.stringify(makePaper(o))) fail(s, 'набор не повторяется'); if (P.sheets.length !== o.vars) fail(s, 'число вариантов'); if (o.tour ? P.items.length !== 8 || P.sum !== 31 : P.items.length > o.n) fail(s, 'число задач', P.items.length, P.sum);
  if (new Set(P.items.map(x => x.topic + x.k)).size !== P.items.length) fail(s, 'повтор вида'); if (!o.tour && P.items.some(x => !o.topics.includes(x.topic) || (o.lv && x.pts !== o.lv))) fail(s, 'не та тема или сложность');
  P.sheets.forEach((q, v) => q.forEach((p, k) => { if (p.topic !== P.items[k].topic || p.k !== P.items[k].k || p.pts !== P.items[k].pts) fail(s, 'вид не совпал', v, k); })); P.items.forEach((_, k) => { const a = new Set(P.sheets.map(q => q[k].q + q[k].fig)); if (a.size < P.sheets.length) { same++; } }); }
if (same) fail('одинаковое условие в разных вариантах', same);
console.log(`варианты для печати: наборов ${n}, ошибок ${bad}`); process.exitCode = bad ? 1 : 0;
