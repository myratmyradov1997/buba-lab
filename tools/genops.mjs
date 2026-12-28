// Подставляет в vm.js числовые номера операций: «case 5 /*STOREC*/:» — так switch компилируется в таблицу переходов.
import fs from 'fs'; import { OP } from '../src/vm/pycompile.js';
const p = new URL('../src/vm/vm.js', import.meta.url).pathname; let s = fs.readFileSync(p, 'utf8');
s = s.replace(/case (?:OP\.(\w+)|\d+ \/\*(\w+)\*\/):/g, (m, a, b) => { const n = a || b; if (!(n in OP)) throw new Error('нет операции ' + n); return `case ${OP[n]} /*${n}*/:`; }); fs.writeFileSync(p, s);
