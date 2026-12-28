// Задачи на программирование с проверкой на тестах — тот же вид задач, что в теоретическом туре 2026/27.
// Тексты и тесты придуманы для тренажёра. ref — эталон на JS, решения на Python и C++ сверяются с ним в tests/prog.mjs.
import { more } from './prog2.js';
const rnd = seed => { let s = seed >>> 0; const f = () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; const int = (a, b) => a + Math.floor(f() * (b - a + 1)); return { f, int, arr: (n, a, b) => Array.from({ length: n }, () => int(a, b)), pick: a => a[int(0, a.length - 1)] }; };
const J = a => a.join(' '), L = s => s.trim().split('\n'), N = s => s.trim().split(/\s+/).map(Number);
export const P = (id, lv, t, know, o) => { const p = { id, lv, t, know, ...o }; let c = null; p.tests = () => c || (c = [...p.ex, ...p.gen(rnd(id.length * 7919 + [...id].reduce((s, x) => s * 31 + x.charCodeAt(0) | 0, 7)))].map(i => ({ in: i.endsWith('\n') ? i : i + '\n', out: p.ref(i) + '\n' }))); return p; };
export const CPP = '#include <bits/stdc++.h>\nusing namespace std;\n\n';

export const PROG = [
P('encoder', 1, 'Путь по энкодеру', 'Цикл, накопление суммы, модуль числа', {
  text: 'Контроллер N раз опросил энкодер колеса. Каждый раз он записал, на сколько отсчётов повернулось колесо с прошлого опроса: число положительное, если робот ехал вперёд, и отрицательное, если назад.\nНайди, на сколько отсчётов робот сместился от старта, и сколько отсчётов колесо прокрутилось всего, без учёта направления.',
  in: 'В первой строке N (1 ≤ N ≤ 1000). Во второй — N целых чисел от −500 до 500 через пробел.', out: 'Два числа через пробел: смещение и полный путь.',
  ex: ['5\n10 20 -5 0 15', '3\n-7 -7 4'], gen: r => ['1\n0', '1\n-500', ...[10, 100, 1000, 1000].map((n, i) => `${n}\n${J(r.arr(n, i === 3 ? 400 : -500, 500))}`)],
  ref: s => { const a = N(s).slice(1); return `${a.reduce((x, y) => x + y, 0)} ${a.reduce((x, y) => x + Math.abs(y), 0)}`; },
  hints: ['Заведи две суммы. В первую прибавляй само число, во вторую — его модуль.', 'Модуль: abs(x) есть и в Python, и в C++.'],
  sol: { py: `n = int(input())
a = list(map(int, input().split()))
print(sum(a), sum(abs(x) for x in a))
`, cpp: CPP + `int main() {
    int n;
    cin >> n;
    int shift = 0, path = 0;
    for (int i = 0; i < n; i++) {
        int x;
        cin >> x;
        shift += x;
        path += abs(x);
    }
    cout << shift << ' ' << path << endl;
}
` } }),
P('crossings', 1, 'Сколько перекрёстков', 'Поиск фронта сигнала, флаг прошлого состояния', {
  text: 'Робот едет по линии и опрашивает два датчика, левый и правый. На перекрёстке оба датчика видят чёрное. Датчик видит чёрное, если его показание не меньше порога T.\nРобот едет медленно, поэтому над одним перекрёстком он успевает сделать несколько опросов подряд. Посчитай, сколько перекрёстков он проехал.',
  in: 'В первой строке N и T (1 ≤ N ≤ 10 000, 0 ≤ T ≤ 1000). В следующих N строках по два числа от 0 до 1000: показания левого и правого датчика.', out: 'Одно число — количество перекрёстков.',
  ex: ['7 500\n100 900\n800 700\n900 650\n300 200\n500 500\n100 700\n120 80', '3 400\n100 100\n50 390\n600 20'],
  gen: r => { const g = (n, t, k) => { const a = []; let b = false; while (a.length < n) { if (r.f() < k) b = !b; a.push(b ? `${r.int(t, 1000)} ${r.int(t, 1000)}` : r.f() < 0.5 ? `${r.int(0, t - 1)} ${r.int(0, 1000)}` : `${r.int(0, 1000)} ${r.int(0, t - 1)}`); } return `${n} ${t}\n${a.join('\n')}`; }; return ['1 500\n500 500', '4 1\n1 1\n1 1\n2 5\n9 9', g(50, 400, 0.3), g(1000, 500, 0.1), g(10000, 700, 0.4)]; },
  ref: s => { const [n, t, ...a] = N(s); let c = 0, p = false; for (let i = 0; i < n; i++) { const b = a[2 * i] >= t && a[2 * i + 1] >= t; if (b && !p) c++; p = b; } return c; },
  hints: ['Новый перекрёсток — это момент, когда сейчас оба датчика на чёрном, а в прошлый раз было не так.', 'Храни прошлое состояние в переменной и обновляй её в конце каждого шага.'],
  sol: { py: `n, t = map(int, input().split())
count = 0
was = False
for i in range(n):
    left, right = map(int, input().split())
    now = left >= t and right >= t
    if now and not was:
        count += 1
    was = now
print(count)
`, cpp: CPP + `int main() {
    int n, t;
    cin >> n >> t;
    int count = 0;
    bool was = false;
    for (int i = 0; i < n; i++) {
        int left, right;
        cin >> left >> right;
        bool now = left >= t && right >= t;
        if (now && !was) count++;
        was = now;
    }
    cout << count << endl;
}
` } }),
P('median', 1, 'Медианный фильтр', 'Сортировка тройки, обработка краёв', {
  text: 'Дальномер иногда выдаёт случайный выброс. Чтобы убрать выбросы, каждое показание, кроме первого и последнего, заменяют медианой трёх чисел: предыдущего, этого и следующего. Медиана — среднее по величине. Все три числа берут из исходной записи, а не из уже исправленной.\nПервое и последнее показания остаются как есть.',
  in: 'В первой строке N (1 ≤ N ≤ 10 000). Во второй — N целых чисел от 0 до 4000.', out: 'N чисел через пробел — запись после фильтра.',
  ex: ['6\n100 102 900 104 105 103', '2\n5 9'], gen: r => { const g = (n, k) => { let v = 1000; return `${n}\n${J(Array.from({ length: n }, () => { v = Math.max(0, Math.min(4000, v + r.int(-20, 20))); return r.f() < k ? r.int(0, 4000) : v; }))}`; }; return ['1\n7', '3\n9 1 5', g(30, 0.2), g(1000, 0.1), g(10000, 0.3)]; },
  ref: s => { const a = N(s).slice(1); return J(a.map((x, i) => i && i < a.length - 1 ? [a[i - 1], x, a[i + 1]].sort((p, q) => p - q)[1] : x)); },
  hints: ['Отсортируй три соседних числа и возьми то, что оказалось в середине.', 'Записывай результат в новый список, иначе следующая тройка возьмёт уже исправленное число.'],
  sol: { py: `n = int(input())
a = list(map(int, input().split()))
b = a[:]
for i in range(1, n - 1):
    b[i] = sorted(a[i - 1:i + 2])[1]
print(*b)
`, cpp: CPP + `int main() {
    int n;
    cin >> n;
    vector<int> a(n);
    for (int& x : a) cin >> x;
    vector<int> b = a;
    for (int i = 1; i + 1 < n; i++) {
        vector<int> t = {a[i - 1], a[i], a[i + 1]};
        sort(t.begin(), t.end());
        b[i] = t[1];
    }
    for (int x : b) cout << x << ' ';
    cout << endl;
}
` } }),
P('status', 1, 'Байт состояния', 'Двоичная запись, битовые операции', {
  text: 'Драйвер моторов присылает байт состояния. Биты считают справа, начиная с нулевого:\n• бит 0 — левый мотор включён;\n• бит 1 — правый мотор включён;\n• бит 2 — перегрев;\n• биты 3–7 — напряжение батареи в условных единицах, число от 0 до 31.\nРасшифруй N таких байтов. Для каждого выведи, сколько моторов включено, есть ли перегрев (1 или 0) и напряжение.',
  in: 'В первой строке N (1 ≤ N ≤ 1000). Во второй — N чисел от 0 до 255.', out: 'N строк по три числа через пробел.',
  ex: ['3\n1 135 88'], gen: r => ['2\n0 255', '8\n1 2 4 8 16 32 64 128', `256\n${J(Array.from({ length: 256 }, (_, i) => i))}`, `1000\n${J(r.arr(1000, 0, 255))}`],
  ref: s => N(s).slice(1).map(b => `${(b & 1) + (b >> 1 & 1)} ${b >> 2 & 1} ${b >> 3}`).join('\n'),
  hints: ['Бит номер k числа b — это (b >> k) & 1.', 'Чтобы получить напряжение, сдвинь байт на 3 бита вправо.'],
  sol: { py: `n = int(input())
for b in map(int, input().split()):
    motors = (b & 1) + (b >> 1 & 1)
    print(motors, b >> 2 & 1, b >> 3)
`, cpp: CPP + `int main() {
    int n;
    cin >> n;
    while (n--) {
        int b;
        cin >> b;
        int motors = (b & 1) + ((b >> 1) & 1);
        cout << motors << ' ' << ((b >> 2) & 1) << ' ' << (b >> 3) << '\\n';
    }
}
` } }),
P('relay', 1, 'Реле с запасом', 'Состояние системы, гистерезис', {
  text: 'Вентилятор охлаждает драйвер. Он включается, когда температура поднимается до B градусов или выше, и выключается, когда она опускается до A градусов или ниже. Между A и B вентилятор остаётся в том состоянии, в котором был. Сначала он выключен.\nТемпературу измеряют раз в секунду. Посчитай, сколько раз вентилятор включался и сколько секунд он работал. Секунду считают рабочей, если после измерения вентилятор включён.',
  in: 'В первой строке N, A и B (1 ≤ N ≤ 10 000, 0 ≤ A < B ≤ 100). Во второй — N целых чисел от 0 до 120.', out: 'Два числа через пробел: число включений и время работы.',
  ex: ['8 40 60\n30 55 60 58 41 40 50 61'], gen: r => { const g = (n, a, b, d) => { let v = r.int(20, 80); return `${n} ${a} ${b}\n${J(Array.from({ length: n }, () => v = Math.max(0, Math.min(120, v + r.int(-d, d)))))}`; }; return ['1 10 20\n20', '4 10 20\n15 19 11 10', g(100, 40, 60, 15), g(1000, 30, 31, 8), g(10000, 45, 70, 12)]; },
  ref: s => { const [, a, b, ...x] = N(s); let on = 0, k = 0, t = 0; for (const v of x) { if (!on && v >= b) { on = 1; k++; } else if (on && v <= a) on = 0; t += on; } return `${k} ${t}`; },
  hints: ['Нужна переменная «включён или нет». Она меняется только при двух условиях.', 'Между порогами ничего не делай: состояние сохраняется само.'],
  sol: { py: `n, a, b = map(int, input().split())
on = False
starts = time = 0
for t in map(int, input().split()):
    if not on and t >= b:
        on = True
        starts += 1
    elif on and t <= a:
        on = False
    if on:
        time += 1
print(starts, time)
`, cpp: CPP + `int main() {
    int n, a, b;
    cin >> n >> a >> b;
    bool on = false;
    int starts = 0, time = 0;
    for (int i = 0; i < n; i++) {
        int t;
        cin >> t;
        if (!on && t >= b) {
            on = true;
            starts++;
        } else if (on && t <= a) {
            on = false;
        }
        if (on) time++;
    }
    cout << starts << ' ' << time << endl;
}
` } }),
P('grid', 1, 'Робот на клетках', 'Моделирование, массив направлений', {
  text: 'Робот стоит на клетчатом поле размером H строк на W столбцов и выполняет команды: F — проехать на клетку вперёд, L — повернуться на месте налево, R — направо. Клетки со знаком # заняты. Если впереди занятая клетка или край поля, команду F робот пропускает.\nСначала робот стоит в клетке S и смотрит вверх. Где он окажется?',
  in: 'В первой строке H и W (1 ≤ H, W ≤ 50). Затем H строк поля из знаков «.», «#» и одной буквы S. В последней строке — команды, от 1 до 10 000 букв.', out: 'Три значения через пробел: номер строки, номер столбца (строки и столбцы считают с единицы, левая верхняя клетка — 1 1) и направление: U — вверх, R — вправо, D — вниз, L — влево.',
  ex: ['3 4\n....\n.#..\nS...\nFFRFFFRF', '1 1\nS\nFFLL'], gen: r => { const g = (h, w, k, n) => { const a = Array.from({ length: h }, () => Array.from({ length: w }, () => r.f() < k ? '#' : '.')); a[r.int(0, h - 1)][r.int(0, w - 1)] = 'S'; return `${h} ${w}\n${a.map(x => x.join('')).join('\n')}\n${Array.from({ length: n }, () => r.pick(['F', 'F', 'F', 'L', 'R'])).join('')}`; }; return [g(1, 8, 0, 20), g(5, 5, 0.2, 60), g(20, 30, 0.15, 1000), g(50, 50, 0.1, 10000)]; },
  ref: s => { const a = L(s), [h, w] = N(a[0]); let y = 0, x = 0, d = 0; for (let i = 0; i < h; i++) { const j = a[i + 1].indexOf('S'); if (j >= 0) { y = i; x = j; } } for (const c of a[h + 1]) { if (c === 'L') d = (d + 3) % 4; else if (c === 'R') d = (d + 1) % 4; else { const p = y + [-1, 0, 1, 0][d], q = x + [0, 1, 0, -1][d]; if (p >= 0 && q >= 0 && p < h && q < w && a[p + 1][q] !== '#') { y = p; x = q; } } } return `${y + 1} ${x + 1} ${'URDL'[d]}`; },
  hints: ['Пронумеруй направления по часовой: 0 — вверх, 1 — вправо, 2 — вниз, 3 — влево. Тогда поворот — это прибавить 1 или 3 и взять остаток от деления на 4.', 'Смещения удобно хранить в двух списках: dy = [-1, 0, 1, 0] и dx = [0, 1, 0, -1].'],
  sol: { py: `h, w = map(int, input().split())
field = [input() for i in range(h)]
for i in range(h):
    if 'S' in field[i]:
        y, x = i, field[i].index('S')
d = 0
dy = [-1, 0, 1, 0]
dx = [0, 1, 0, -1]
for c in input():
    if c == 'L':
        d = (d + 3) % 4
    elif c == 'R':
        d = (d + 1) % 4
    else:
        a, b = y + dy[d], x + dx[d]
        if 0 <= a < h and 0 <= b < w and field[a][b] != '#':
            y, x = a, b
print(y + 1, x + 1, 'URDL'[d])
`, cpp: CPP + `int main() {
    int h, w;
    cin >> h >> w;
    vector<string> field(h);
    int y = 0, x = 0, d = 0;
    for (int i = 0; i < h; i++) {
        cin >> field[i];
        for (int j = 0; j < w; j++)
            if (field[i][j] == 'S') { y = i; x = j; }
    }
    int dy[] = {-1, 0, 1, 0}, dx[] = {0, 1, 0, -1};
    string cmd;
    cin >> cmd;
    for (char c : cmd) {
        if (c == 'L') d = (d + 3) % 4;
        else if (c == 'R') d = (d + 1) % 4;
        else {
            int a = y + dy[d], b = x + dx[d];
            if (a >= 0 && a < h && b >= 0 && b < w && field[a][b] != '#') { y = a; x = b; }
        }
    }
    string names = "URDL";
    cout << y + 1 << ' ' << x + 1 << ' ' << names[d] << endl;
}
` } }),
P('packet', 2, 'Проверка пакетов', 'Операция XOR, разбор последовательности', {
  text: 'Датчик передаёт пакеты. Пакет устроен так: байт 170 (начало), байт K — длина данных, затем K байтов данных и байт контрольной суммы. Контрольная сумма — это XOR байта K и всех байтов данных.\nПриёмник читает поток по порядку. Если текущий байт не равен 170, он его пропускает. Если равен — читает пакет. Когда сумма верна, пакет принят и приёмник продолжает со следующего байта за пакетом. Когда сумма неверна или поток кончился раньше пакета, приёмник пропускает только байт 170 и ищет начало дальше.\nСколько пакетов принято и чему равна сумма всех байтов данных в них?',
  in: 'В первой строке N (1 ≤ N ≤ 5000). Во второй — N чисел от 0 до 255.', out: 'Два числа через пробел: число принятых пакетов и сумма байтов данных.',
  ex: ['9\n5 170 2 10 20 28 170 1 7', '5\n170 0 0 170 0'], gen: r => { const g = (n, bad) => { const a = []; while (a.length < n) { if (r.f() < 0.2) { a.push(r.pick([170, r.int(0, 255)])); continue; } const k = r.int(0, 12), d = r.arr(k, 0, 255); let x = k; d.forEach(v => { x ^= v; }); if (r.f() < bad) x = (x + r.int(1, 200)) % 256; a.push(170, k, ...d, x); } return `${n}\n${J(a.slice(0, n))}`; }; return ['1\n170', '2\n170 0', '6\n170 170 0 0 0 0', '7\n170 1 171 170 1 5 4', g(60, 0.3), g(1000, 0.2), g(5000, 0.4)]; },
  ref: s => { const a = N(s).slice(1); let i = 0, c = 0, t = 0; while (i < a.length) { if (a[i] === 170 && i + 1 < a.length) { const k = a[i + 1], e = i + 2 + k; if (e < a.length) { let x = k, q = 0; for (let j = i + 2; j < e; j++) { x ^= a[j]; q += a[j]; } if (x === a[e]) { c++; t += q; i = e + 1; continue; } } } i++; } return `${c} ${t}`; },
  hints: ['Иди по потоку индексом i в цикле while: шаг бывает разный — либо 1, либо весь пакет.', 'Перед чтением проверь, что пакет помещается: контрольная сумма стоит на месте i + 2 + K, и оно должно быть меньше N.', 'XOR в обоих языках — это знак ^.'],
  sol: { py: `n = int(input())
a = list(map(int, input().split()))
i = count = total = 0
while i < n:
    if a[i] == 170 and i + 1 < n:
        k = a[i + 1]
        end = i + 2 + k
        if end < n:
            x = k
            for b in a[i + 2:end]:
                x ^= b
            if x == a[end]:
                count += 1
                total += sum(a[i + 2:end])
                i = end + 1
                continue
    i += 1
print(count, total)
`, cpp: CPP + `int main() {
    int n;
    cin >> n;
    vector<int> a(n);
    for (int& x : a) cin >> x;
    int i = 0, count = 0, total = 0;
    while (i < n) {
        if (a[i] == 170 && i + 1 < n) {
            int k = a[i + 1], end = i + 2 + k;
            if (end < n) {
                int x = k, sum = 0;
                for (int j = i + 2; j < end; j++) {
                    x ^= a[j];
                    sum += a[j];
                }
                if (x == a[end]) {
                    count++;
                    total += sum;
                    i = end + 1;
                    continue;
                }
            }
        }
        i++;
    }
    cout << count << ' ' << total << endl;
}
` } }),
P('ternary', 2, 'Троичный код', 'Системы счисления, остаток от деления', {
  text: 'На поле лежат цветные метки. Каждый цвет — цифра троичного числа: R — 0, G — 1, B — 2. Метки читают слева направо, первая — старший разряд. Последняя метка контрольная: её цифра должна равняться остатку от деления суммы всех предыдущих цифр на 3.\nДля каждого кода выведи число, которое он задаёт без контрольной метки, или слово ERROR, если контрольная метка не сходится.',
  in: 'В первой строке N (1 ≤ N ≤ 1000). В следующих N строках — коды из букв R, G, B, длина каждого от 2 до 20.', out: 'N строк: число или ERROR.',
  ex: ['3\nGBR\nGBB\nRGG'], gen: r => { const c = n => { const d = r.arr(n, 0, 2), s = d.reduce((a, b) => a + b, 0) % 3; return [...d, r.f() < 0.7 ? s : r.int(0, 2)].map(x => 'RGB'[x]).join(''); }; const g = (n, a, b) => `${n}\n${Array.from({ length: n }, () => c(r.int(a, b))).join('\n')}`; return ['2\nRR\nBB', '1\nBBBBBBBBBBBBBBBBBBBB', g(20, 1, 5), g(300, 1, 19), g(1000, 15, 19)]; },
  ref: s => L(s).slice(1).map(x => { const d = [...x.trim()].map(c => 'RGB'.indexOf(c)), k = d.pop(); return d.reduce((a, b) => a + b, 0) % 3 === k ? d.reduce((a, b) => a * 3 + b, 0) : 'ERROR'; }).join('\n'),
  hints: ['Число собирают по одной цифре: value = value * 3 + цифра.', '19 троичных цифр — это до 1,2 миллиарда: в int ещё помещается.'],
  sol: { py: `n = int(input())
for i in range(n):
    code = [('RGB').index(c) for c in input().strip()]
    check = code.pop()
    value = 0
    for d in code:
        value = value * 3 + d
    print(value if sum(code) % 3 == check else 'ERROR')
`, cpp: CPP + `int digit(char c) {
    if (c == 'R') return 0;
    if (c == 'G') return 1;
    return 2;
}

int main() {
    int n;
    cin >> n;
    while (n--) {
        string s;
        cin >> s;
        long long value = 0;
        int sum = 0;
        for (size_t i = 0; i + 1 < s.size(); i++) {
            value = value * 3 + digit(s[i]);
            sum += digit(s[i]);
        }
        if (sum % 3 == digit(s.back())) cout << value << '\\n';
        else cout << "ERROR\\n";
    }
}
` } }),
P('commands', 2, 'Разбор команд', 'Работа со строками', {
  text: 'Программа на компьютере управляет роботом по проводу. В строке записаны команды, каждая заканчивается точкой с запятой:\n• M1:число; — задать мощность левого мотора;\n• M2:число; — задать мощность правого мотора;\n• S; — остановить оба мотора;\n• W:число; — ждать столько миллисекунд.\nМощность больше 100 робот заменяет на 100, меньше −100 — на −100. Сначала оба мотора стоят.\nПосле каждой команды W выведи мощность левого и правого моторов и время, которое прошло с начала программы.',
  in: 'Одна строка длиной до 10 000 знаков, без пробелов. Все числа целые, по модулю не больше 1000. Хотя бы одна команда W есть.', out: 'Для каждой команды W — строка из трёх чисел: левый мотор, правый мотор, время.',
  ex: ['M1:50;M2:-30;W:100;S;W:50;', 'W:10;M1:250;M2:-999;W:5;'], gen: r => { const g = n => { let s = ''; for (let i = 0; i < n; i++) { const k = r.int(0, 9); s += k < 3 ? `M1:${r.int(-150, 150)};` : k < 6 ? `M2:${r.int(-150, 150)};` : k < 7 ? 'S;' : `W:${r.int(0, 1000)};`; } return s + 'W:1;'; }; return ['W:0;', 'S;S;M2:100;W:7;S;', g(10), g(200), g(1200)]; },
  ref: s => { let a = 0, b = 0, t = 0; const o = [], c = x => Math.max(-100, Math.min(100, x)); for (const q of s.trim().split(';')) { if (!q) continue; const [k, v] = q.split(':'); if (k === 'S') a = b = 0; else if (k === 'M1') a = c(+v); else if (k === 'M2') b = c(+v); else { t += +v; o.push(`${a} ${b} ${t}`); } } return o.join('\n'); },
  hints: ['Python: раздели строку методом split(";"), затем каждую команду — split(":").', 'C++: find(\';\', pos) находит конец команды, substr вырезает кусок, stoi превращает его в число.'],
  sol: { py: `left = right = time = 0

def limit(x):
    return max(-100, min(100, x))

for cmd in input().split(';'):
    if cmd == 'S':
        left = right = 0
    elif cmd != '':
        name, value = cmd.split(':')
        value = int(value)
        if name == 'M1':
            left = limit(value)
        elif name == 'M2':
            right = limit(value)
        else:
            time += value
            print(left, right, time)
`, cpp: CPP + `int main() {
    string s;
    cin >> s;
    int left = 0, right = 0, time = 0;
    size_t pos = 0;
    while (pos < s.size()) {
        size_t end = s.find(';', pos);
        string cmd = s.substr(pos, end - pos);
        pos = end + 1;
        if (cmd == "S") {
            left = right = 0;
            continue;
        }
        size_t c = cmd.find(':');
        string name = cmd.substr(0, c);
        int value = stoi(cmd.substr(c + 1));
        if (name == "W") {
            time += value;
            cout << left << ' ' << right << ' ' << time << '\\n';
        } else {
            value = max(-100, min(100, value));
            if (name == "M1") left = value;
            else right = value;
        }
    }
}
` } }),
P('window', 2, 'Скользящее среднее', 'Сумма в окне без повторного счёта', {
  text: 'Показания датчика сглаживают: вместо каждого K-го и дальше показания берут среднее последних K. Найди самое большое среднее за всю запись и номер показания, на котором заканчивается это окно. Если таких окон несколько, нужно самое раннее.\nЗапись длинная, поэтому считать каждую сумму заново слишком долго.',
  in: 'В первой строке N и K (1 ≤ K ≤ N ≤ 100 000). Во второй — N целых чисел от 0 до 4095.', out: 'Среднее, округлённое вниз до целого, и номер показания (нумерация с единицы).',
  ex: ['6 3\n10 20 30 40 10 40', '4 1\n5 9 9 2'], gen: r => { const g = (n, k, m) => `${n} ${k}\n${J(r.arr(n, 0, m))}`; return ['1 1\n0', g(20, 5, 20), g(2000, 700, 4095), g(100000, 50000, 4095), `100000 40000\n${J(Array.from({ length: 100000 }, (_, i) => Math.min(4095, i >> 4)))}`]; },
  ref: s => { const [n, k, ...a] = N(s); let q = 0, b = -1, p = 0; for (let i = 0; i < n; i++) { q += a[i]; if (i >= k) q -= a[i - k]; if (i >= k - 1 && q > b) { b = q; p = i + 1; } } return `${Math.floor(b / k)} ${p}`; },
  hints: ['Когда окно сдвигается на одно место, к сумме прибавляется новое число и вычитается то, что ушло из окна.', 'Сравнивай суммы, а не средние: K одинаковое, и деление понадобится один раз в конце.'],
  sol: { py: `n, k = map(int, input().split())
a = list(map(int, input().split()))
s = sum(a[:k])
best, place = s, k
for i in range(k, n):
    s += a[i] - a[i - k]
    if s > best:
        best, place = s, i + 1
print(best // k, place)
`, cpp: CPP + `int main() {
    int n, k;
    cin >> n >> k;
    vector<int> a(n);
    for (int& x : a) cin >> x;
    long long s = 0, best = -1;
    int place = 0;
    for (int i = 0; i < n; i++) {
        s += a[i];
        if (i >= k) s -= a[i - k];
        if (i >= k - 1 && s > best) {
            best = s;
            place = i + 1;
        }
    }
    cout << best / k << ' ' << place << endl;
}
` } }),
P('rle', 2, 'Сжатая запись', 'Серии одинаковых элементов', {
  text: 'Камера передаёт строку изображения из нулей и единиц. Чтобы передавать меньше, одинаковые соседние цифры заменяют их количеством. Первое число всегда относится к нулям: если строка начинается с единицы, первым идёт 0. Одно число не может быть больше 255: длинную серию разрывают, вставляя 0 для другой цифры. Например, 300 нулей — это 255 0 45.\nСожми строку.',
  in: 'Одна строка из нулей и единиц, от 1 до 100 000 знаков.', out: 'Полученные числа через пробел.',
  ex: ['0001100', '1110'], gen: r => { const g = (n, m) => { let s = '', c = r.int(0, 1); while (s.length < n) { s += String(c).repeat(r.int(1, m)); c = 1 - c; } return s.slice(0, n); }; return ['0', '1', '0'.repeat(255), '1'.repeat(256), '0'.repeat(300) + '1'.repeat(511), g(1000, 9), g(20000, 900), g(100000, 6)]; },
  ref: s => { const o = []; let c = '0', k = 0; for (const x of s.trim()) { if (x !== c) { o.push(k); c = x; k = 0; } else if (k === 255) { o.push(255, 0); k = 0; } k++; } o.push(k); return J(o); },
  hints: ['Храни текущую цифру и длину серии. Сначала цифра — ноль, длина — 0, тогда случай «строка начинается с единицы» получится сам.', 'Если серия уже равна 255, а цифра та же, запиши 255 и 0 и начни считать заново.'],
  sol: { py: `s = input().strip()
out = []
cur = '0'
k = 0
for c in s:
    if c != cur:
        out.append(k)
        cur = c
        k = 0
    elif k == 255:
        out.append(255)
        out.append(0)
        k = 0
    k += 1
out.append(k)
print(*out)
`, cpp: CPP + `int main() {
    string s;
    cin >> s;
    char cur = '0';
    int k = 0;
    for (char c : s) {
        if (c != cur) {
            cout << k << ' ';
            cur = c;
            k = 0;
        } else if (k == 255) {
            cout << 255 << ' ' << 0 << ' ';
            k = 0;
        }
        k++;
    }
    cout << k << endl;
}
` } }),
P('merge', 2, 'Два журнала', 'Слияние отсортированных списков', {
  text: 'У робота два контроллера, и каждый ведёт свой журнал событий. Запись — это время в миллисекундах и код события. Внутри каждого журнала время не убывает.\nСобери общий журнал по возрастанию времени. Если время одинаковое, сначала идут записи первого контроллера, а порядок записей одного контроллера не меняется. Затем найди самую длинную паузу между соседними событиями общего журнала.',
  in: 'В первой строке N и M (1 ≤ N, M ≤ 20 000). В следующих N строках — журнал первого контроллера, затем M строк — второго. В каждой строке время (от 0 до 10⁹) и код (от 1 до 99).', out: 'В первой строке — коды событий общего журнала через пробел. Во второй — самая длинная пауза.',
  ex: ['3 2\n10 1\n50 2\n50 3\n20 7\n50 8'], gen: r => { const g = (n, d) => { let t = r.int(0, 5); return Array.from({ length: n }, () => `${t += r.int(0, d)} ${r.int(1, 99)}`).join('\n'); }; const G = (n, m, d, e) => `${n} ${m}\n${g(n, d)}\n${g(m, e)}`; return ['1 1\n5 1\n5 2', '1 2\n1000000000 4\n0 5\n1 6', G(10, 12, 3, 3), G(1000, 300, 20, 60), G(20000, 20000, 5, 5)]; },
  ref: s => { const [n, m, ...a] = N(s), e = Array.from({ length: n + m }, (_, i) => [a[2 * i], a[2 * i + 1], i]).sort((x, y) => x[0] - y[0] || x[2] - y[2]); let g = 0; for (let i = 1; i < e.length; i++) g = Math.max(g, e[i][0] - e[i - 1][0]); return `${J(e.map(x => x[1]))}\n${g}`; },
  hints: ['Держи по указателю на каждый журнал и каждый раз бери запись с меньшим временем. При равенстве — из первого.', 'Можно и проще: сложить всё в один список и отсортировать по времени устойчивой сортировкой. В Python sort устойчива, в C++ это stable_sort.'],
  sol: { py: `n, m = map(int, input().split())
a = [tuple(map(int, input().split())) for i in range(n + m)]
a.sort(key=lambda e: e[0])
print(*[e[1] for e in a])
print(max(a[i][0] - a[i - 1][0] for i in range(1, n + m)))
`, cpp: CPP + `int main() {
    int n, m;
    cin >> n >> m;
    vector<pair<int, int>> a(n), b(m);
    for (auto& e : a) cin >> e.first >> e.second;
    for (auto& e : b) cin >> e.first >> e.second;
    int i = 0, j = 0, last = -1, gap = 0;
    while (i < n || j < m) {
        pair<int, int> e;
        if (j == m || (i < n && a[i].first <= b[j].first)) e = a[i++];
        else e = b[j++];
        cout << e.second << ' ';
        if (last >= 0) gap = max(gap, e.first - last);
        last = e.first;
    }
    cout << endl << gap << endl;
}
` } }),
P('preg', 2, 'Регулятор на бумаге', 'Моделирование, вещественные числа', { eps: 1e-4,
  text: 'Робот стоит на расстоянии D мм от стены и должен остановиться на расстоянии S мм. Раз в 0,01 секунды программа:\n1) считает ошибку e = расстояние − S;\n2) считает скорость v = Kp · e, но не больше Vmax и не меньше −Vmax (мм/с);\n3) робот едет с этой скоростью 0,01 секунды, и расстояние уменьшается на v · 0,01.\nНайди, через сколько таких шагов ошибка по модулю впервые станет не больше 1 мм и каким будет расстояние в этот момент. Если сначала ошибка уже не больше 1 мм, ответ — 0 шагов.',
  in: 'Четыре вещественных числа через пробел: D, S, Kp, Vmax (0 ≤ D, S ≤ 5000, 0,5 ≤ Kp ≤ 50, 10 ≤ Vmax ≤ 1000).', out: 'Число шагов и расстояние с четырьмя знаками после точки. Расстояние засчитывается с погрешностью.',
  ex: ['500 200 4 200', '100.5 100 2 50'], gen: r => ['101 100 5 200', '99 100 5 200', '100 400 10 300', '5000 0 0.5 1000', '0 5000 50 10', '1234.5 700.25 3.7 412.5', ...Array.from({ length: 3 }, () => `${r.int(0, 5000)} ${r.int(0, 5000)} ${r.int(5, 300) / 10} ${r.int(10, 1000)}`)],
  ref: s => { let [d, t, k, m] = N(s), n = 0; while (Math.abs(d - t) > 1) { d -= Math.max(-m, Math.min(m, k * (d - t))) * 0.01; n++; } return `${n} ${d.toFixed(4)}`; },
  hints: ['Повтори три действия из условия в цикле while, пока ошибка по модулю больше 1.', 'Печать с четырьмя знаками: print(n, f"{d:.4f}") в Python, fixed << setprecision(4) в C++.'],
  sol: { py: `d, s, kp, vmax = map(float, input().split())
n = 0
while abs(d - s) > 1:
    v = kp * (d - s)
    v = max(-vmax, min(vmax, v))
    d -= v * 0.01
    n += 1
print(n, f'{d:.4f}')
`, cpp: CPP + `int main() {
    double d, s, kp, vmax;
    cin >> d >> s >> kp >> vmax;
    int n = 0;
    while (fabs(d - s) > 1) {
        double v = kp * (d - s);
        v = max(-vmax, min(vmax, v));
        d -= v * 0.01;
        n++;
    }
    cout << n << ' ' << fixed << setprecision(4) << d << endl;
}
` } }),
P('frame', 2, 'Предмет в кадре', 'Обход таблицы, центр масс', {
  text: 'Камера робота передала чёрно-белый кадр: H строк по W чисел яркости. Предмет светлый: к нему относят все точки с яркостью не меньше порога T.\nНайди рамку вокруг предмета, число его точек и центр. Координаты центра — среднее арифметическое номеров столбцов и среднее номеров строк всех точек предмета, округлённые вниз. Если светлых точек нет, выведи NONE.',
  in: 'В первой строке H, W и T (1 ≤ H, W ≤ 100, 0 ≤ T ≤ 255). Затем H строк по W чисел от 0 до 255.', out: 'Семь чисел: левый столбец, верхняя строка, правый столбец, нижняя строка рамки, число точек, столбец и строка центра. Нумерация с нуля.',
  ex: ['4 5 100\n0 0 0 0 0\n0 9 200 150 0\n0 0 120 130 0\n0 0 0 255 0', '1 2 50\n10 20'], gen: r => { const g = (h, w, t, n) => { const a = Array.from({ length: h }, () => r.arr(w, 0, Math.max(0, t - 1))); const cx = r.int(0, w - 1), cy = r.int(0, h - 1), R = r.int(1, Math.max(1, Math.min(h, w) >> 2)); if (n) for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if ((x - cx) ** 2 + (y - cy) ** 2 <= R * R) a[y][x] = r.int(t, 255); return `${h} ${w} ${t}\n${a.map(J).join('\n')}`; }; return ['1 1 0\n0', g(10, 10, 128, 1), g(5, 80, 60, 0), g(60, 80, 200, 1), g(100, 100, 100, 1)]; },
  ref: s => { const [h, w, t, ...a] = N(s); let n = 0, sx = 0, sy = 0, x0 = 1e9, y0 = 1e9, x1 = -1, y1 = -1; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (a[y * w + x] >= t) { n++; sx += x; sy += y; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); } return n ? J([x0, y0, x1, y1, n, Math.floor(sx / n), Math.floor(sy / n)]) : 'NONE'; },
  hints: ['Пройди по всем точкам двойным циклом. Для рамки храни минимум и максимум столбца и строки.', 'Для центра накапливай суммы номеров столбцов и строк, а в конце раздели на число точек нацело.'],
  sol: { py: `h, w, t = map(int, input().split())
xs = []
ys = []
for y in range(h):
    row = list(map(int, input().split()))
    for x in range(w):
        if row[x] >= t:
            xs.append(x)
            ys.append(y)
n = len(xs)
if n == 0:
    print('NONE')
else:
    print(min(xs), min(ys), max(xs), max(ys), n, sum(xs) // n, sum(ys) // n)
`, cpp: CPP + `int main() {
    int h, w, t;
    cin >> h >> w >> t;
    int x0 = 1000, y0 = 1000, x1 = -1, y1 = -1, n = 0, sx = 0, sy = 0;
    for (int y = 0; y < h; y++) {
        for (int x = 0; x < w; x++) {
            int b;
            cin >> b;
            if (b < t) continue;
            n++;
            sx += x;
            sy += y;
            x0 = min(x0, x);
            x1 = max(x1, x);
            y0 = min(y0, y);
            y1 = max(y1, y);
        }
    }
    if (n == 0) cout << "NONE" << endl;
    else cout << x0 << ' ' << y0 << ' ' << x1 << ' ' << y1 << ' ' << n << ' ' << sx / n << ' ' << sy / n << endl;
}
` } }),
P('maze', 3, 'Кратчайший путь', 'Поиск в ширину', {
  text: 'Поле разбито на клетки: H строк, W столбцов. Знак # — препятствие, S — робот, E — зона финиша. За одну секунду робот переезжает в соседнюю клетку: вверх, вниз, влево или вправо.\nЗа какое наименьшее время он доедет до финиша? Если проехать нельзя, выведи −1.',
  in: 'В первой строке H и W (1 ≤ H, W ≤ 200). Затем H строк поля из знаков «.», «#», S и E.', out: 'Одно число.',
  ex: ['4 5\nS.#..\n..#.E\n#...#\n..#..', '1 3\nS#E'], gen: r => { const g = (h, w, k) => { const a = Array.from({ length: h }, () => Array.from({ length: w }, () => r.f() < k ? '#' : '.')); a[r.int(0, h >> 2)][r.int(0, w >> 2)] = 'S'; a[h - 1 - r.int(0, h >> 2)][w - 1 - r.int(0, w >> 2)] = 'E'; return `${h} ${w}\n${a.map(x => x.join('')).join('\n')}`; }; const z = n => { const a = Array.from({ length: n }, (_, i) => i % 2 ? (i % 4 === 1 ? '#'.repeat(n - 1) + '.' : '.' + '#'.repeat(n - 1)) : '.'.repeat(n)); a[0] = 'S' + a[0].slice(1); a[n - 1] = a[n - 1].slice(0, -1) + 'E'; return `${n} ${n}\n${a.join('\n')}`; }; return ['1 2\nSE', g(8, 8, 0.25), g(30, 40, 0.3), z(99), g(200, 200, 0.2)]; },
  ref: s => bfs(s), hints: ['Поиск в ширину: положи старт в очередь, доставай клетки по одной и добавляй непосещённых соседей. Расстояние соседа на 1 больше.', 'Клетку отмечай посещённой, когда кладёшь её в очередь, а не когда достаёшь.', 'Python: from collections import deque, метод popleft(). Обычный list.pop(0) на большом поле медленный.'],
  sol: { py: `from collections import deque

h, w = map(int, input().split())
g = [input() for i in range(h)]
dist = [[-1] * w for i in range(h)]
q = deque()
for y in range(h):
    for x in range(w):
        if g[y][x] == 'S':
            q.append((y, x))
            dist[y][x] = 0
        elif g[y][x] == 'E':
            end = (y, x)
while q:
    y, x = q.popleft()
    for a, b in ((y - 1, x), (y + 1, x), (y, x - 1), (y, x + 1)):
        if 0 <= a < h and 0 <= b < w and g[a][b] != '#' and dist[a][b] == -1:
            dist[a][b] = dist[y][x] + 1
            q.append((a, b))
print(dist[end[0]][end[1]])
`, cpp: CPP + `int main() {
    int h, w;
    cin >> h >> w;
    vector<string> g(h);
    for (string& s : g) cin >> s;
    vector<vector<int>> dist(h, vector<int>(w, -1));
    queue<pair<int, int>> q;
    int ey = 0, ex = 0;
    for (int y = 0; y < h; y++) {
        for (int x = 0; x < w; x++) {
            if (g[y][x] == 'S') {
                q.push({y, x});
                dist[y][x] = 0;
            }
            if (g[y][x] == 'E') { ey = y; ex = x; }
        }
    }
    int dy[] = {-1, 1, 0, 0}, dx[] = {0, 0, -1, 1};
    while (!q.empty()) {
        auto [y, x] = q.front();
        q.pop();
        for (int k = 0; k < 4; k++) {
            int a = y + dy[k], b = x + dx[k];
            if (a < 0 || b < 0 || a >= h || b >= w || g[a][b] == '#' || dist[a][b] != -1) continue;
            dist[a][b] = dist[y][x] + 1;
            q.push({a, b});
        }
    }
    cout << dist[ey][ex] << endl;
}
` } }),
P('turns', 3, 'Путь с поворотами', 'Поиск пути с состоянием, алгоритм Дейкстры', {
  text: 'Поле разбито на клетки: знак # — препятствие, S — робот, E — финиш. Проезд на соседнюю клетку вперёд занимает A секунд, поворот на месте на 90° в любую сторону — B секунд. Назад робот не ездит. В начале он смотрит вверх. На финише направление не важно.\nНайди наименьшее время или выведи −1, если проехать нельзя.',
  in: 'В первой строке H, W, A и B (1 ≤ H, W ≤ 40, 1 ≤ A, B ≤ 100). Затем H строк поля из знаков «.», «#», S и E.', out: 'Одно число.',
  ex: ['3 3 2 5\n...\n.#.\nS.E', '2 2 1 1\nS#\n#E'], gen: r => { const g = (h, w, k, a, b) => { const f = Array.from({ length: h }, () => Array.from({ length: w }, () => r.f() < k ? '#' : '.')); f[h - 1 - r.int(0, h >> 2)][r.int(0, w >> 2)] = 'S'; f[r.int(0, h >> 2)][w - 1 - r.int(0, w >> 2)] = 'E'; return `${h} ${w} ${a} ${b}\n${f.map(x => x.join('')).join('\n')}`; }; return ['1 2 3 7\nES', g(8, 8, 0.2, 1, 10), g(15, 20, 0.25, 10, 1), g(40, 40, 0.2, 3, 4), g(40, 40, 0.1, 1, 100)]; },
  ref: s => { const a = L(s), [h, w, A, B] = N(a[0]), g = a.slice(1), D = new Array(h * w * 4).fill(Infinity), Q = [], dy = [-1, 0, 1, 0], dx = [0, 1, 0, -1]; let e = 0; const push = (d, v) => { if (d < D[v]) { D[v] = d; (Q[d] || (Q[d] = [])).push(v); } }; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { if (g[y][x] === 'S') push(0, (y * w + x) * 4); if (g[y][x] === 'E') e = y * w + x; } for (let d = 0; d < Q.length; d++) for (const v of Q[d] || []) { if (D[v] !== d) continue; const k = v & 3, c = v >> 2, y = (c / w | 0) + dy[k], x = c % w + dx[k]; push(d + B, c * 4 + (k + 1) % 4); push(d + B, c * 4 + (k + 3) % 4); if (y >= 0 && x >= 0 && y < h && x < w && g[y][x] !== '#') push(d + A, (y * w + x) * 4 + k); } const m = Math.min(...D.slice(e * 4, e * 4 + 4)); return m === Infinity ? -1 : m; },
  hints: ['Состояние робота — не только клетка, но и направление. Всего состояний H · W · 4.', 'Из состояния три перехода: вперёд за A, налево за B, направо за B. Веса разные, поэтому нужен алгоритм Дейкстры с очередью по приоритету.', 'Python: модуль heapq. C++: priority_queue с greater, чтобы сверху было наименьшее.'],
  sol: { py: `import heapq

h, w, a, b = map(int, input().split())
g = [input() for i in range(h)]
for y in range(h):
    for x in range(w):
        if g[y][x] == 'S':
            start = (y, x)
        elif g[y][x] == 'E':
            end = (y, x)
dy = [-1, 0, 1, 0]
dx = [0, 1, 0, -1]
best = {(start[0], start[1], 0): 0}
q = [(0, start[0], start[1], 0)]
answer = -1
while q:
    t, y, x, d = heapq.heappop(q)
    if t > best[(y, x, d)]:
        continue
    if (y, x) == end:
        answer = t
        break
    steps = [(t + b, y, x, (d + 1) % 4), (t + b, y, x, (d + 3) % 4)]
    p, r = y + dy[d], x + dx[d]
    if 0 <= p < h and 0 <= r < w and g[p][r] != '#':
        steps.append((t + a, p, r, d))
    for s in steps:
        key = s[1:]
        if key not in best or s[0] < best[key]:
            best[key] = s[0]
            heapq.heappush(q, s)
print(answer)
`, cpp: CPP + `int main() {
    int h, w, a, b;
    cin >> h >> w >> a >> b;
    vector<string> g(h);
    for (string& s : g) cin >> s;
    int start = 0, finish = 0;
    for (int y = 0; y < h; y++)
        for (int x = 0; x < w; x++) {
            if (g[y][x] == 'S') start = y * w + x;
            if (g[y][x] == 'E') finish = y * w + x;
        }
    int dy[] = {-1, 0, 1, 0}, dx[] = {0, 1, 0, -1};
    const int INF = 1e9;
    vector<int> best(h * w * 4, INF);
    priority_queue<pair<int, int>, vector<pair<int, int>>, greater<pair<int, int>>> q;
    best[start * 4] = 0;
    q.push({0, start * 4});
    while (!q.empty()) {
        auto [t, v] = q.top();
        q.pop();
        if (t > best[v]) continue;
        int d = v % 4, cell = v / 4;
        if (cell == finish) {
            cout << t << endl;
            return 0;
        }
        auto go = [&](int time, int to) {
            if (time < best[to]) {
                best[to] = time;
                q.push({time, to});
            }
        };
        go(t + b, cell * 4 + (d + 1) % 4);
        go(t + b, cell * 4 + (d + 3) % 4);
        int y = cell / w + dy[d], x = cell % w + dx[d];
        if (y >= 0 && y < h && x >= 0 && x < w && g[y][x] != '#') go(t + a, (y * w + x) * 4 + d);
    }
    cout << -1 << endl;
}
` } }),
P('regions', 3, 'Сколько предметов', 'Связные области, обход в глубину или в ширину', {
  text: 'Камера передала кадр, на котором точки предметов отмечены знаком #, а фон — точкой. Точки относятся к одному предмету, если соприкасаются сторонами. Предметы меньше K точек — это шум, их не считают.\nСколько на кадре предметов и какая площадь у самого большого?',
  in: 'В первой строке H, W и K (1 ≤ H, W ≤ 150, 1 ≤ K ≤ 1000). Затем H строк кадра.', out: 'Два числа через пробел: количество предметов и площадь самого большого. Если предметов нет, выведи 0 0.',
  ex: ['4 6 2\n##..#.\n#...#.\n..#...\n....##'], gen: r => { const g = (h, w, k, p) => `${h} ${w} ${k}\n${Array.from({ length: h }, () => Array.from({ length: w }, () => r.f() < p ? '#' : '.').join('')).join('\n')}`; return ['1 1 1\n.', '1 1 1\n#', '3 3 2\n#.#\n.#.\n#.#', g(12, 12, 3, 0.5), g(60, 60, 5, 0.55), g(150, 150, 10, 0.6), `150 150 1\n${Array(150).fill('#'.repeat(150)).join('\n')}`]; },
  ref: s => { const a = L(s), [h, w, K] = N(a[0]), g = a.slice(1).join(''), u = new Uint8Array(h * w); let n = 0, m = 0; for (let i = 0; i < h * w; i++) if (g[i] === '#' && !u[i]) { const q = [i]; u[i] = 1; for (let j = 0; j < q.length; j++) { const v = q[j], x = v % w; for (const [t, ok] of [[v - w, v >= w], [v + w, v + w < h * w], [v - 1, x > 0], [v + 1, x < w - 1]]) if (ok && g[t] === '#' && !u[t]) { u[t] = 1; q.push(t); } } if (q.length >= K) { n++; m = Math.max(m, q.length); } } return `${n} ${m}`; },
  hints: ['Иди по кадру. Встретил непосещённую точку предмета — обойди весь предмет и посчитай его точки.', 'Обход сделай со своим стеком или очередью. Рекурсия на предмете из 22 500 точек в Python закончится ошибкой RecursionError.'],
  sol: { py: `h, w, k = map(int, input().split())
g = [list(input()) for i in range(h)]
count = big = 0
for i in range(h):
    for j in range(w):
        if g[i][j] != '#':
            continue
        g[i][j] = '.'
        stack = [(i, j)]
        size = 0
        while stack:
            y, x = stack.pop()
            size += 1
            for a, b in ((y - 1, x), (y + 1, x), (y, x - 1), (y, x + 1)):
                if 0 <= a < h and 0 <= b < w and g[a][b] == '#':
                    g[a][b] = '.'
                    stack.append((a, b))
        if size >= k:
            count += 1
            big = max(big, size)
print(count, big)
`, cpp: CPP + `int h, w, k;
vector<string> g;

int area(int y, int x) {
    if (y < 0 || x < 0 || y >= h || x >= w || g[y][x] != '#') return 0;
    g[y][x] = '.';
    return 1 + area(y - 1, x) + area(y + 1, x) + area(y, x - 1) + area(y, x + 1);
}

int main() {
    cin >> h >> w >> k;
    g.resize(h);
    for (string& s : g) cin >> s;
    int count = 0, big = 0;
    for (int y = 0; y < h; y++) {
        for (int x = 0; x < w; x++) {
            int s = area(y, x);
            if (s >= k) {
                count++;
                big = max(big, s);
            }
        }
    }
    cout << count << ' ' << big << endl;
}
` } }),
P('speed', 3, 'Наименьшая скорость', 'Двоичный поиск по ответу', {
  text: 'Робот должен проехать N участков по порядку. Длина участка i — Li мм. На каждом участке он едет с одной и той же целой скоростью V мм/с, а в конце каждого участка останавливается, чтобы прочитать метку. Время на участке — это Li / V секунд, округлённое вверх до целого: контроллер считает секундами.\nНайди наименьшую скорость, при которой робот пройдёт всё не больше чем за T секунд. На каждый участок уходит хотя бы одна секунда, и T не меньше N.',
  in: 'В первой строке N и T (1 ≤ N ≤ 20 000, N ≤ T ≤ 10⁹). Во второй — N целых чисел от 1 до 10⁹.', out: 'Одно целое число.',
  ex: ['3 6\n100 250 90', '1 1\n7'], gen: r => { const g = (n, t, m) => `${n} ${t}\n${J(r.arr(n, 1, m))}`; return ['2 2\n5 1000000000', '1 1000000000\n1', g(10, 37, 500), g(1000, 5000, 100000), g(20000, 20000, 1e9), g(20000, 1e9, 1e9)]; },
  ref: s => { const [, t, ...a] = N(s); let l = 1, h = 1e9; while (l < h) { const m = Math.floor((l + h) / 2); a.reduce((x, y) => x + Math.ceil(y / m), 0) <= t ? h = m : l = m + 1; } return l; },
  hints: ['Чем больше скорость, тем меньше время. Значит, подходящие скорости начинаются с какого-то числа, и его можно найти делением пополам.', 'Границы: 1 и наибольшая длина. Проверяй середину: успел — ищи левее, не успел — правее.', 'Деление с округлением вверх без вещественных чисел: (L + V − 1) // V.'],
  sol: { py: `n, t = map(int, input().split())
a = list(map(int, input().split()))
low, high = 1, max(a)
while low < high:
    v = (low + high) // 2
    if sum([(x + v - 1) // v for x in a]) <= t:
        high = v
    else:
        low = v + 1
print(low)
`, cpp: CPP + `int main() {
    int n;
    long long t;
    cin >> n >> t;
    vector<long long> a(n);
    for (auto& x : a) cin >> x;
    long long low = 1, high = *max_element(a.begin(), a.end());
    while (low < high) {
        long long v = (low + high) / 2, time = 0;
        for (long long x : a) time += (x + v - 1) / v;
        if (time <= t) high = v;
        else low = v + 1;
    }
    cout << low << endl;
}
` } }),
P('sorting', 3, 'Перестановка грузов', 'Циклы перестановки', {
  text: 'На складе N мест в ряд, на каждом стоит груз с номером. Все номера от 1 до N разные. Нужно, чтобы на месте 1 стоял груз 1, на месте 2 — груз 2 и так далее.\nРобот с двумя захватами за одну операцию меняет местами любые два груза. Какое наименьшее число операций нужно и сколько грузов уже стоит на своих местах?',
  in: 'В первой строке N (1 ≤ N ≤ 100 000). Во второй — номера грузов по порядку мест.', out: 'Два числа через пробел: число операций и число грузов на своих местах.',
  ex: ['5\n2 1 3 5 4', '4\n2 3 4 1'], gen: r => { const p = (n, k) => { const a = Array.from({ length: n }, (_, i) => i + 1); for (let i = 0; i < k; i++) { const x = r.int(0, n - 1), y = r.int(0, n - 1); [a[x], a[y]] = [a[y], a[x]]; } return `${n}\n${J(a)}`; }; return ['1\n1', p(10, 0), p(50, 30), p(2000, 5000), p(100000, 300000), `100000\n${J(Array.from({ length: 100000 }, (_, i) => (i + 1) % 100000 + 1))}`]; },
  ref: s => { const [n, ...a] = N(s), u = new Uint8Array(n); let c = 0, f = 0; for (let i = 0; i < n; i++) { if (a[i] === i + 1) f++; if (!u[i]) { c++; for (let j = i; !u[j]; j = a[j] - 1) u[j] = 1; } } return `${n - c} ${f}`; },
  hints: ['Возьми груз, который стоит на чужом месте, и посмотри, кто занимает его место. Потом — кто занимает место того груза. Рано или поздно круг замкнётся.', 'Круг из K грузов можно расставить за K − 1 обмен. Значит, ответ — N минус число кругов.'],
  sol: { py: `n = int(input())
a = [int(x) - 1 for x in input().split()]
used = [False] * n
cycles = 0
for i in range(n):
    if not used[i]:
        cycles += 1
        j = i
        while not used[j]:
            used[j] = True
            j = a[j]
print(n - cycles, sum(1 for i in range(n) if a[i] == i))
`, cpp: CPP + `int main() {
    int n;
    cin >> n;
    vector<int> a(n);
    int fixed_ = 0, ops = 0;
    for (int i = 0; i < n; i++) {
        cin >> a[i];
        a[i]--;
        if (a[i] == i) fixed_++;
    }
    for (int i = 0; i < n; i++) {
        while (a[i] != i) {
            swap(a[i], a[a[i]]);
            ops++;
        }
    }
    cout << ops << ' ' << fixed_ << endl;
}
` } }),
P('battery', 3, 'Маршрут с наградой', 'Динамическое программирование', {
  text: 'Робот едет по складу из левой верхней клетки в правую нижнюю и может двигаться только вправо и вниз. В каждой клетке записано число: сколько баллов робот получит за неё. Отрицательное число — штраф. Первая и последняя клетки тоже считаются.\nНайди наибольшее число баллов и маршрут, который его даёт. Если таких маршрутов несколько, выведи тот, который раньше поворачивает вправо: на первом шаге, где маршруты расходятся, у него стоит R.',
  in: 'В первой строке H и W (1 ≤ H, W ≤ 100, H + W ≥ 3). Затем H строк по W целых чисел от −100 до 100.', out: 'В первой строке — баллы. Во второй — маршрут из букв R (вправо) и D (вниз).',
  ex: ['3 3\n1 2 3\n0 9 -5\n4 1 1', '2 2\n0 0\n0 0'], gen: r => { const g = (h, w, m) => `${h} ${w}\n${Array.from({ length: h }, () => J(r.arr(w, -m, m))).join('\n')}`; return ['1 2\n-5 -6', '3 1\n1\n2\n3', g(4, 4, 2), g(10, 25, 9), g(50, 50, 100), g(100, 100, 3)]; },
  ref: s => { const [h, w, ...a] = N(s), d = new Array(h * w); for (let y = h - 1; y >= 0; y--) for (let x = w - 1; x >= 0; x--) { const i = y * w + x, R = x + 1 < w ? d[i + 1] : -Infinity, D = y + 1 < h ? d[i + w] : -Infinity; d[i] = a[i] + (R === -Infinity && D === -Infinity ? 0 : Math.max(R, D)); } let y = 0, x = 0, p = ''; while (y < h - 1 || x < w - 1) if (y === h - 1 || (x < w - 1 && d[y * w + x + 1] >= d[(y + 1) * w + x])) { p += 'R'; x++; } else { p += 'D'; y++; } return `${d[0]}\n${p}`; },
  hints: ['Для каждой клетки посчитай, сколько баллов можно собрать от неё до финиша. Иди с конца: снизу вверх и справа налево.', 'Лучшее для клетки — её число плюс большее из двух значений: справа и снизу.', 'Маршрут строй от старта: если справа не хуже, чем снизу, — R, иначе D.'],
  sol: { py: `h, w = map(int, input().split())
a = [list(map(int, input().split())) for i in range(h)]
for y in range(h - 1, -1, -1):
    for x in range(w - 1, -1, -1):
        ways = []
        if x + 1 < w:
            ways.append(a[y][x + 1])
        if y + 1 < h:
            ways.append(a[y + 1][x])
        if ways:
            a[y][x] += max(ways)
print(a[0][0])
y = x = 0
path = ''
while y < h - 1 or x < w - 1:
    if y == h - 1 or (x < w - 1 and a[y][x + 1] >= a[y + 1][x]):
        path += 'R'
        x += 1
    else:
        path += 'D'
        y += 1
print(path)
`, cpp: CPP + `int main() {
    int h, w;
    cin >> h >> w;
    vector<vector<int>> a(h, vector<int>(w));
    for (auto& row : a)
        for (int& x : row) cin >> x;
    const int NO = -1000000000;
    for (int y = h - 1; y >= 0; y--) {
        for (int x = w - 1; x >= 0; x--) {
            int right = x + 1 < w ? a[y][x + 1] : NO;
            int down = y + 1 < h ? a[y + 1][x] : NO;
            int best = max(right, down);
            if (best != NO) a[y][x] += best;
        }
    }
    cout << a[0][0] << endl;
    int y = 0, x = 0;
    string path;
    while (y < h - 1 || x < w - 1) {
        if (y == h - 1 || (x < w - 1 && a[y][x + 1] >= a[y + 1][x])) {
            path += 'R';
            x++;
        } else {
            path += 'D';
            y++;
        }
    }
    cout << path << endl;
}
` } }),
];
PROG.push(...more(P, CPP)); PROG.sort((a, b) => a.lv - b.lv);
function bfs(s) { const a = L(s), [h, w] = N(a[0]), g = a.slice(1).join(''), d = new Int32Array(h * w).fill(-1), q = [g.indexOf('S')], e = g.indexOf('E'); d[q[0]] = 0; for (let j = 0; j < q.length; j++) { const v = q[j], x = v % w; for (const [t, ok] of [[v - w, v >= w], [v + w, v + w < h * w], [v - 1, x > 0], [v + 1, x < w - 1]]) if (ok && g[t] !== '#' && d[t] < 0) { d[t] = d[v] + 1; q.push(t); } } return d[e]; }
export const progById = Object.fromEntries(PROG.map(p => [p.id, p]));
export const START = { py: '', cpp: CPP + 'int main() {\n    \n    return 0;\n}\n' };
