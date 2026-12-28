// Сила тестов: программы с типичными ошибками и слишком медленные решения не должны проходить.
import { PROG } from '../src/content/prog.js'; import { judgeSync } from '../src/vm/contest.js';
const W = [
  ['calib', 'py', '100 * (x - white) // (black - white)', '(x - white) // (black - white) * 100'], ['calib', 'py', 'x = max(white, min(black, x))', 'x = max(white, x)'], ['calib', 'cpp', 'x = max(white, min(black, x));', ''],
  ['results', 'py', 'p2 == p1 and t2 < t1', 'p2 == p1 and t2 > t1'], ['results', 'py', 'p1 == best[1] and t1 < best[2]', 'p1 == best[1] and t1 <= best[2]'], ['results', 'cpp', 'p2 > p1 || (p2 == p1 && t2 < t1)', 'p2 > p1'],
  ['guard', 'py', "elif e == 'M' and state == 'PATROL'", "elif e == 'M'"], ['guard', 'cpp', 'else state = "WAIT";', ''], ['guard', 'py', "elif e == 'T' and state == 'ALARM'", "elif e == 'T'"],
  ['lost', 'py', 'now > best', 'now >= best'], ['lost', 'py', 'a[i] < t', 'a[i] <= t'], ['lost', 'cpp', 'start = i - now + 1;', 'start = i - now;'],
  ['quad', 'cpp', '(now - prev + 4) % 4', '(now - prev) % 4'], ['quad', 'py', 'errors += 1', 'pass'], ['quad', 'py', "'11': 2, '10': 3", "'10': 2, '11': 3"],
  ['odom', 'py', '    x += d * cos(th + a / 2)', '    th += a\n    x += d * cos(th + a / 2)'], ['odom', 'py', 'th + a / 2', 'th'], ['odom', 'cpp', 'double dl, dr;', 'int dl, dr;'],
  ['energy', 'py', 'print(p[r] - p[l - 1])', 'print(p[r] - p[l])'], ['energy', 'py', 'print(p[r] - p[l - 1])', 's = 0\n    for k in range(l - 1, r):\n        s += a[k]\n    print(s)'], ['energy', 'cpp', 'cout << p[r] - p[l - 1] << endl;', 'int s = 0;\n        for (int k = l; k <= r; k++) s += p[k] - p[k - 1];\n        cout << s << endl;'],
  ['labels', 'py', 'pairs.sort()', 'pairs.sort(key=lambda p: p[0])'], ['labels', 'py', 'pairs.sort()', 'pass'], ['labels', 'cpp', 'sort(pairs.begin(), pairs.end());', ''],
  ['trips', 'py', 'w[i] + w[j] <= m', 'w[i] + w[j] < m'], ['trips', 'py', 'while i <= j', 'while i < j'], ['trips', 'cpp', 'sort(w.begin(), w.end());', ''],
  ['loops', 'cpp', 'long long moves = 0, turns = 0, num = 0;', 'int moves = 0, turns = 0, num = 0;'], ['loops', 'py', 'num = num * 10 + int(c)', 'num = int(c)'], ['loops', 'py', 'moves = m + moves * k', 'moves = moves * k'],
  ['chargers', 'py', 'best = -1', 'pass'], ['chargers', 'cpp', "if (m[a][b] == '.' && d[a][b] < 0)", 'if (d[a][b] < 0)'],
  ['threshold', 'py', 'errors < best', 'errors <= best'], ['threshold', 'py', 'range(1, 1025)', 'range(1, 1024)'], ['threshold', 'cpp', 'errors += line[t - 1] - field[t - 1];', 'errors = 0;\n        for (int v = 0; v < 1024; v++) for (int k = 0; k < (v < t ? line[v] : field[v]); k++) errors++;'],
];
let bad = 0; for (const [id, l, a, b] of W) { const p = PROG.find(x => x.id === id), src = p.sol[l]; if (!src.includes(a)) { bad++; console.log('нет такого места', id, l, a); continue; } const r = judgeSync(p, l, src.replaceAll(a, b)); if (r.every(x => x.v === 'OK')) { bad++; console.log('тесты пропустили ошибку:', id, l, '|', a, '→', b); } if (process.argv[2]) console.log(id, l, r.map(x => x.v).join(' ')); }
console.log(`сила тестов: неверных программ ${W.length}, пропущено ${bad}`); process.exitCode = bad ? 1 : 0;
