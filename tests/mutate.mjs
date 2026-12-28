// Слабые места судей: портим собственные строки образца и смотрим, что проходит на всех трёх роботах
// Долго (около 20 минут на все задания), поэтому в общий прогон не входит: node tests/mutate.mjs [задание ...]
import { TASKS } from '../src/content/tasks.js'; import { runTask } from '../src/content/runner.js'; const only = process.argv.slice(2);
const M=[[/ < /g,' > '],[/ > /g,' < '],[/ \+ /g,' - '],[/ - /g,' + '],[/ and /g,' or '],[/ or /g,' and '],[/ == /g,' != '],[/ \* /g,' / '],[/\b(\d{2,4})\b/g,m=>String(Math.round(m*1.6))],[/\b(\d{2,4})\b/g,m=>String(Math.round(m*0.6))],[/^( *)([a-z_]+\(.*\))$/gm,'$1pass']];
let n=0; for(const t of TASKS){ if(only.length&&!only.includes(t.id))continue; const set=new Set(t.st.py.split('\n')); const L=t.sol.py.split('\n'); const alive=[]; let c=0;
 L.forEach((line,i)=>{ if(!line.trim()||set.has(line)||/^\s*(#|"""|from|import|def )/.test(line))return; for(const [re,to] of M){ const ms=[...line.matchAll(new RegExp(re.source,'g'))]; for(const m of ms){ const r=typeof to==='function'?to(m[0]):to.startsWith('$1')?m[1]+'pass':to; const nl=line.slice(0,m.index)+r+line.slice(m.index+m[0].length); if(nl===line)continue; const src=[...L.slice(0,i),nl,...L.slice(i+1)].join('\n'); c++; n++; let ok=true; for(const s of [1,2,3]){ let q; try{q=runTask(t,src,'py',s).res}catch(e){ok=false;break} if(!q.ok){ok=false;break} } if(ok)alive.push(`${line.trim()}  →  ${nl.trim()}`); } } });
 console.log(`## ${t.id} | ${t.t} | мутаций ${c}, прошло ${alive.length}`); alive.forEach(x=>console.log('   '+x)); }
console.log('всего',n);
