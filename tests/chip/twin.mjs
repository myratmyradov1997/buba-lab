// Одна и та же программа в тренажёре и на чипе: node tests/chip/twin.mjs py|cpp|all [роботы] [id…]
// Переменные: JOBS — сколько прогонов одновременно (обычно 1), SHARD=2/4 — вторая четверть списка.
import { Worker, isMainThread, parentPort } from 'node:worker_threads'; import { fileURLToPath } from 'node:url';
import { TASKS } from '../../src/content/tasks.js'; import { runTask } from '../../src/content/runner.js';
const own = s => !/Camera\.h|import camera/.test(s); // камера есть только в тренажёре
if (isMainThread) {
  const [lang = 'py', seeds = '1', ...ids] = process.argv.slice(2), [sn, sk] = (process.env.SHARD || '1/1').split('/').map(Number); let jobs = [];
  for (const l of lang === 'all' ? ['py', 'cpp'] : [lang]) for (const t of TASKS) if ((!ids.length || ids.includes(t.id)) && own(t.sol[l])) for (const s of seeds.split(',')) jobs.push({ id: t.id, lang: l, seed: +s }); jobs = jobs.filter((_, i) => i % sk === sn - 1);
  let bad = 0, n = 0; const built = {}, bn = async j => { if (!built[j.id]) { const { wrap } = await import('./gate.mjs'); built[j.id] = wrap('pico-' + j.id, TASKS.find(x => x.id === j.id).sol.cpp); } return built[j.id]; }; let lock = Promise.resolve(); const image = j => { const p = lock.then(() => bn(j)); lock = p.catch(() => {}); return p; }; // сборки по одной
  await Promise.all(Array.from({ length: +(process.env.JOBS || 1) }, async () => { while (jobs.length) { const j = jobs.shift(); let r; if (j.lang === 'cpp') { const b = await image(j); if (!b.ok) { bad++; n++; console.log(`FAIL cpp ${j.id}: не собралась\n${b.raw}`); continue; } j.image = b.uf2; }
    r = await new Promise(ok => { const w = new Worker(fileURLToPath(import.meta.url)); w.on('message', m => { w.terminate(); ok(m); }); w.on('error', e => ok({ ...j, same: false, a: '?', b: 'сбой', note: e.stack, sec: 0 })); w.postMessage(j); }); n++; if (!r.same) bad++; console.log(`${r.same ? 'ok  ' : 'FAIL'} ${r.lang} ${r.id} робот ${r.seed}: тренажёр ${r.a}, чип ${r.b}${r.note ? '\n     ' + r.note : ''}   [${r.sec} с]`); } }));
  console.log(`тренажёр и чип: прогонов ${n}, расхождений ${bad}`); process.exitCode = bad ? 1 : 0;
} else {
  const { runChip } = await import('./chip.mjs'); const { SSD1306_PY: ssd } = await import('../../src/content/ssd1306.js');
  parentPort.on('message', async ({ id, lang, seed, image }) => { const T0 = Date.now(), t = TASKS.find(x => x.id === id); let a, b, note = '', same = false; try { const A = runTask(t, t.sol[lang], lang, seed).res; a = `${A.got}/${A.max} за ${(A.ms / 1000).toFixed(1)} с`; const R = await runChip(t, lang, seed, { src: t.sol[lang], image, ssd }), B = R.res; b = B ? `${B.got}/${B.max} за ${(B.ms / 1000).toFixed(1)} с` : 'не закончил'; same = !!B && B.ok === A.ok && B.got === A.got; if (!same) note = [B && B.error, B && B.msg, ...(B ? B.crits.filter(c => !c.state).map(c => c.text + ' — ' + c.note) : []), JSON.stringify(R.ses.vm.error), JSON.stringify(R.ses.text.slice(-400))].filter(Boolean).join('\n     '); } catch (e) { b = 'сбой'; note = e.stack; } parentPort.postMessage({ id, lang, seed, a, b, same, note, sec: ((Date.now() - T0) / 1000).toFixed(0) }); });
}
