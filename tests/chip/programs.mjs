// Все программы для робота, которые ученик видит на платформе: решения, заготовки, примеры, сверка.
import { TASKS } from '../../src/content/tasks.js'; import { SAMPLES } from '../../src/content/samples.js'; import { checkProgram } from '../../src/content/check.js'; import { makeConfig } from '../../src/sim/robot.js'; import { header } from '../../src/content/header.js';
const only = s => /Camera\.h|import camera/.test(s); // камера есть только в тренажёре
export function programs(lang) {
  const o = []; const add = (name, code) => { if (code && !only(code)) o.push({ name, code }); };
  for (const t of TASKS) { add('sol-' + t.id, t.sol[lang]); if (t.st) add('st-' + t.id, t.st[lang]); }
  for (const s of SAMPLES) if (s[lang]) add('smp-' + s.id, s[lang]());
  for (const k of ['practicum', 'examples']) { add('check-' + k, checkProgram(makeConfig(k), lang)); add('head-' + k, header(makeConfig(k), lang) + (lang === 'cpp' && !/void setup/.test(header(makeConfig(k), lang)) ? '\nvoid setup() {}\nvoid loop() {}\n' : '')); }
  return o;
}
