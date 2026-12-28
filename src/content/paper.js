// Варианты для печати: виды задач у всех вариантов одинаковые, числа разные. Один номер набора всегда даёт одни и те же листы.
import { TOPICS, TOPIC, makeProblem, makeExam } from './theory.js';
import { rng } from '../sim/board.js';
export const LEVELS = [[0, 'Любая'], [2, 'Простые, 2 балла'], [4, 'Средние, 4 балла'], [7, 'Сложные, 7 баллов']];
const mix = (r, a) => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const k = Math.floor(r() * (i + 1)); [a[i], a[k]] = [a[k], a[i]]; } return a; };
// o: { tour, topics: [id], n, lv, seed, vars } → { items: [{ topic, k, pts }], sheets: [[задача]] }
export function makePaper(o) {
  const r = rng(o.seed * 31 + 7); let items = [];
  if (o.tour) items = makeExam(o.seed).map(p => ({ topic: p.topic, k: p.k, pts: p.pts }));
  else {
    const pool = mix(r, TOPICS.filter(t => o.topics.includes(t.id))).map(t => mix(r, t.gens.map((_, k) => ({ topic: t.id, k, pts: makeProblem(t.id, k, o.seed).pts })).filter(x => !o.lv || x.pts === o.lv)));
    while (items.length < o.n && pool.some(p => p.length)) for (const p of pool) if (p.length && items.length < o.n) items.push(p.shift());
    items.sort((a, b) => a.pts - b.pts);
  }
  // Сначала ищем условие с новым ответом. Если ответов у вида мало (число бит, номер состояния) — хотя бы с новыми числами.
  const ans = items.map(() => new Set()), txt = items.map(() => new Set()), sheets = [];
  for (let v = 0; v < o.vars; v++) sheets.push(items.map((it, i) => { let got = null, s = o.seed * 97 + v * 1013 + i * 7; for (let t = 0; t < 80; t++, s += 100003) { const p = makeProblem(it.topic, it.k, s); if (p.pts !== it.pts || txt[i].has(p.q + p.fig)) continue; got = got || p; if (!ans[i].has(p.a)) { got = p; break; } } ans[i].add(got.a); txt[i].add(got.q + got.fig); return got; }));
  return { items, sheets, sum: items.reduce((a, b) => a + b.pts, 0) };
}
export const topicName = id => TOPIC[id].t;
