// Прогон задания без интерфейса: используется быстрой проверкой и тестами.
import { Session } from '../vm/session.js';
import { makeConfig } from '../sim/robot.js';
import { Judge } from '../sim/judge.js';
import { rng } from '../sim/board.js';
import { Field } from '../sim/field.js';
import { FIELDS, POLYGON } from './fields.js';
const cache = new Map(); export const getField = id => { if (typeof id !== 'string') return new Field(id); if (!cache.has(id)) cache.set(id, new Field(id === 'polygon' ? POLYGON : FIELDS[id])); return cache.get(id); };
export function taskScene(t, seed) { const r = rng(seed * 97 + 3); const s = t.scene ? t.scene(r, seed) : {}; return { start: s.start || t.start, objs: s.objs || t.objs || [], batt: s.batt || 12.2 - r() * 0.6, data: s.data, noise: t.noise, mu: t.mu, drift: t.drift, field: s.field, ...(s.light ? { light: s.light } : {}), ...(s.men || s.sheet || s.blank || s.ohm || s.trim !== undefined ? { men: s.men, sheet: s.sheet, blank: s.blank, ohm: s.ohm, trim: s.trim } : {}) }; }
export function openTask(t, files, lang, seed, opt = {}) { const scene = taskScene(t, seed); const ses = new Session({ field: getField(scene.field || t.field), cfg: makeConfig(t.preset || 'practicum', t.cfg || {}), scene, seed, lang, files, out: opt.out }); const judge = new Judge(t, ses, seed); return { ses, judge }; }
export function runTask(t, code, lang, seed) { const files = typeof code === 'string' ? { [lang === 'py' ? 'main.py' : 'main.ino']: code } : code; const { ses, judge } = openTask(t, files, lang, seed); ses.start(); let g = 0; while (!judge.done && g++ < 40000) ses.run(50); return { ses, judge, res: judge.result }; }
