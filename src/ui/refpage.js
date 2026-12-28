import { h, db, seg } from './util.js';
import { REF } from '../content/ref.js';
import { SKILLS } from '../content/skills.js';
import { TASKS } from '../content/tasks.js';
import { solved } from './progress.js';
import { ckOk } from './circuits.js';
import { ico } from './util.js';
// карта умений: отметки берутся из прогресса ученика
const chip = id => { const t = TASKS.find(x => x.id === id), ok = solved(id); return h('a.skt', { href: '#task/' + id, 'data-ok': ok ? '1' : null }, ok && ico('check', 12), t.t); };
const skillMap = () => h('div.skmap', SKILLS.map(g => [h('h3', g.g), h('ol', g.list.map(([n, t, ids, more]) => h('li', h('b.skn', n), h('div', h('p', h('span', t), ids.length ? h('span.muted', `${ids.filter(solved).length} из ${ids.length}`) : null), h('div.skl', ids.map(chip), more.map(([u, x]) => { const ok = u.startsWith('board/circuits/') && ckOk(u.split('/')[2]); return h('a', { class: ok ? 'skt' : 'skm', 'data-ok': ok ? '1' : null, href: '#' + u }, ok && ico('check', 12), x); }))))))]));
const about = () => { const L = document.getElementById('lic'); return [h('p', 'Исходный код: ', h('a', { href: 'https://github.com/myratmyradov1997/buba-lab', target: '_blank', rel: 'noopener' }, 'github.com/myratmyradov1997/buba-lab'), '.'), L && h('details.lic', h('summary', 'Лицензии библиотек и шрифтов'), h('pre', L.textContent.trim()))]; };
export function refPage(go, sub) {
  const A = REF.find(r => r.id === sub) || REF[0], groups = [...new Set(REF.map(r => r.g))]; const art = h('article', h('h2', A.t), h('div.brief', { html: A.b }), A.id === 'skills' ? skillMap() : null, A.id === 'src' ? about() : null); const two = [...art.querySelectorAll('[data-two]')]; if (two.length) { const set = l => two.forEach(t => [...t.children].forEach(c => { c.hidden = c.dataset.l !== l; })); const l = db.get('lang', 'py'); art.insertBefore(seg([['py', 'Python'], ['cpp', 'C++']], l, v => { db.set('lang', v); set(v); }, 'Язык'), art.children[1]); set(l); }
  return h('main.page.ref', h('h1', 'Справка'), h('div.tcols', h('nav.topics', { 'aria-label': 'Статьи' }, groups.map(g => [h('h3', g), h('ol', REF.filter(r => r.g === g).map(r => h('li', h('a', { href: '#ref/' + r.id, 'aria-current': r === A ? 'page' : null }, r.t))))])), art));
}
