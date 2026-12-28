// Прогресс ученика.
import { db } from './util.js';
import { TASKS } from '../content/tasks.js';
const day = () => new Date().toISOString().slice(0, 10);
export const prog = id => db.get('p', {})[id] || {};
export function setProg(id, f) { const all = { ...db.get('p', {}) }; all[id] = { ...(all[id] || {}), ...f(all[id] || {}) }; db.set('p', all); }
export const solved = id => { const o = prog(id).ok; return !!o && (o.py || o.cpp); };
export const nextTask = after => { const i = after ? TASKS.findIndex(t => t.id === after) + 1 : 0; return TASKS.slice(i).concat(TASKS.slice(0, i)).find(t => !solved(t.id)) || null; };
export const tried = (id, r) => setProg(id, p => ({ tries: (p.tries || 0) + 1, last: day(), best: Math.max(p.best || 0, r ? Math.round(100 * r.got / Math.max(1, r.max)) : 0) }));
export const markOk = (id, lang) => setProg(id, p => ({ ok: { ...(p.ok || {}), [lang]: (p.ok || {})[lang] || day() }, clean: p.clean ?? !p.sol }));
export const count = list => list.filter(t => solved(t.id)).length;
