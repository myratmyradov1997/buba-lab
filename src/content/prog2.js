// Вторая часть задач на программирование: автоматы, словари, накопленные суммы, стек, волна от нескольких клеток. Формат — в prog.js.
const J = a => a.join(' '), L = s => s.trim().split('\n'), N = s => s.trim().split(/\s+/).map(Number);
export const more = (P, CPP) => [
P('calib', 1, 'Калибровка датчика', 'Наименьшее и наибольшее, целочисленное деление, ограничение', {
  text: 'Перед заездом робот провёл датчиком по полю и записал N показаний. Самое маленькое из них считают белым, самое большое — чёрным.\nПотом датчик сделал ещё M показаний. Переведи каждое в проценты черноты: белое — 0, чёрное — 100. Считай так: 100 · (x − белое) / (чёрное − белое), дробную часть отбрось. Если показание светлее белого, выведи 0, если темнее чёрного — 100.',
  in: 'В первой строке N и M (2 ≤ N, M ≤ 1000). Во второй — N целых чисел от 0 до 65535, среди них есть разные. В третьей — M целых чисел от 0 до 65535.', out: 'M чисел через пробел.',
  ex: ['5 4\n3000 41000 20000 1000 9000\n1000 21000 41000 11999', '2 3\n500 100\n50 300 900'], gen: r => [[2, 2, 0, 1], [10, 10, 0, 1000], [200, 500, 2000, 50000], [1000, 1000, 0, 65535], [1000, 1000, 30000, 31000]].map(([n, m, a, b], i) => { const x = r.arr(n, a, b); x[0] = a; x[n - 1] = b; return `${n} ${m}\n${J(x)}\n${J(r.arr(m, Math.max(0, a - (i ? 700 : 0)), Math.min(65535, b + (i ? 700 : 1))))}`; }),
  ref: s => { const l = L(s), a = N(l[1]), lo = Math.min(...a), hi = Math.max(...a); return J(N(l[2]).map(x => x <= lo ? 0 : x >= hi ? 100 : Math.floor(100 * (x - lo) / (hi - lo)))); },
  hints: ['Найди белое и чёрное по первому списку. Второй список на них не влияет.', 'Сначала ограничь показание: если x меньше белого, замени его белым, если больше чёрного — чёрным. Тогда формула сама даст 0 или 100.', 'Умножай на 100 до деления, иначе целочисленное деление даст ноль.'],
  sol: { py: `n, m = map(int, input().split())
a = list(map(int, input().split()))
white = min(a)
black = max(a)
res = []
for x in map(int, input().split()):
    x = max(white, min(black, x))
    res.append(100 * (x - white) // (black - white))
print(*res)
`, cpp: CPP + `int main() {
    int n, m;
    cin >> n >> m;
    int white = 70000, black = -1;
    for (int i = 0; i < n; i++) {
        int x;
        cin >> x;
        white = min(white, x);
        black = max(black, x);
    }
    for (int i = 0; i < m; i++) {
        int x;
        cin >> x;
        x = max(white, min(black, x));
        cout << 100 * (x - white) / (black - white) << ' ';
    }
    cout << endl;
}
` } }),
P('results', 1, 'Протокол зачёта', 'Сравнение по нескольким условиям', {
  text: 'Каждая команда сделала две попытки. За попытку записаны баллы и время в секундах. В зачёт идёт лучшая попытка: та, где больше баллов, а при равных баллах — где меньше время.\nКоманды сравнивают так же: выше та, у которой в зачётной попытке больше баллов, при равенстве — меньше время. Если совпало и время, выше та, у которой меньше номер. Найди победителя.',
  in: 'В первой строке N (1 ≤ N ≤ 1000) — число команд. В строке i четыре целых числа: баллы и время первой попытки, баллы и время второй попытки команды i. Баллы от 0 до 100, время от 0 до 300.', out: 'Номер команды-победителя, её баллы и время.',
  ex: ['3\n20 90 25 120\n25 100 10 40\n0 0 25 110', '2\n40 60 40 50\n40 50 0 10'], gen: r => ['1\n0 300 0 299', '1\n50 10 50 20', '2\n50 20 50 10\n50 10 40 5', ...[[5, 3, 3], [100, 20, 50], [1000, 100, 300], [1000, 2, 5]].map(([n, a, b]) => `${n}\n${Array.from({ length: n }, () => `${r.int(0, a)} ${r.int(0, b)} ${r.int(0, a)} ${r.int(0, b)}`).join('\n')}`)],
  ref: s => { const [n, ...a] = N(s); let b = null; for (let i = 0; i < n; i++) for (const k of [0, 2]) { const p = a[4 * i + k], t = a[4 * i + k + 1]; if (!b || p > b[1] || (p === b[1] && t < b[2])) b = [i + 1, p, t]; } return J(b); },
  hints: ['Сначала выбери лучшую из двух попыток команды, потом сравни её с лучшей командой.', 'Условие «лучше»: баллов больше ИЛИ (баллов столько же И время меньше).', 'При полном равенстве побеждает меньший номер. Значит, менять победителя нужно, только если новая команда строго лучше.'],
  sol: { py: `n = int(input())
best = None
for i in range(1, n + 1):
    p1, t1, p2, t2 = map(int, input().split())
    if p2 > p1 or (p2 == p1 and t2 < t1):
        p1, t1 = p2, t2
    if best is None or p1 > best[1] or (p1 == best[1] and t1 < best[2]):
        best = (i, p1, t1)
print(*best)
`, cpp: CPP + `int main() {
    int n;
    cin >> n;
    int num = 0, pts = -1, sec = 0;
    for (int i = 1; i <= n; i++) {
        int p1, t1, p2, t2;
        cin >> p1 >> t1 >> p2 >> t2;
        if (p2 > p1 || (p2 == p1 && t2 < t1)) {
            p1 = p2;
            t1 = t2;
        }
        if (p1 > pts || (p1 == pts && t1 < sec)) {
            num = i;
            pts = p1;
            sec = t1;
        }
    }
    cout << num << ' ' << pts << ' ' << sec << endl;
}
` } }),
P('guard', 1, 'Робот-охранник', 'Конечный автомат, разбор событий по одному', {
  text: 'Робот-охранник всегда находится в одном из состояний: WAIT (ждёт), PATROL (едет по кругу), ALARM (тревога). События:\n• B — нажали кнопку: из WAIT робот переходит в PATROL, из PATROL и ALARM — в WAIT;\n• M — датчик заметил движение: из PATROL робот переходит в ALARM, в других состояниях ничего не меняется;\n• T — сработал таймер: из ALARM робот возвращается в PATROL, в других состояниях ничего не меняется.\nВ начале робот в состоянии WAIT. Найди, в каком состоянии он окажется и сколько раз включалась тревога.',
  in: 'Одна строка из букв B, M и T длиной от 1 до 10 000.', out: 'Состояние и число тревог через пробел.', ex: ['BMTMB', 'MTBM'], gen: r => ['T', 'BMMMTTMB', ...[100, 1000, 10000].map(n => Array.from({ length: n }, () => r.pick(['B', 'M', 'T', 'M', 'T'])).join(''))],
  ref: s => { let q = 'WAIT', c = 0; for (const e of s.trim()) { if (e === 'B') q = q === 'WAIT' ? 'PATROL' : 'WAIT'; else if (e === 'M' && q === 'PATROL') { q = 'ALARM'; c++; } else if (e === 'T' && q === 'ALARM') q = 'PATROL'; } return `${q} ${c}`; },
  hints: ['Храни состояние в переменной и разбирай события по одному.', 'Для каждого события проверяй, в каком состоянии робот. Одно событие меняет состояние не больше одного раза, поэтому используй elif и else if.'],
  sol: { py: `state = 'WAIT'
alarms = 0
for e in input().strip():
    if e == 'B':
        if state == 'WAIT':
            state = 'PATROL'
        else:
            state = 'WAIT'
    elif e == 'M' and state == 'PATROL':
        state = 'ALARM'
        alarms += 1
    elif e == 'T' and state == 'ALARM':
        state = 'PATROL'
print(state, alarms)
`, cpp: CPP + `int main() {
    string s, state = "WAIT";
    cin >> s;
    int alarms = 0;
    for (char e : s) {
        if (e == 'B') {
            if (state == "WAIT") state = "PATROL";
            else state = "WAIT";
        } else if (e == 'M' && state == "PATROL") {
            state = "ALARM";
            alarms++;
        } else if (e == 'T' && state == "ALARM") {
            state = "PATROL";
        }
    }
    cout << state << ' ' << alarms << endl;
}
` } }),
P('lost', 1, 'Потеря линии', 'Самая длинная серия подряд', {
  text: 'Робот едет по прерывистой линии и N раз опрашивает датчик. Датчик видит линию, если его показание не меньше порога T.\nНайди самый длинный участок, на котором линии не было видно: сколько опросов подряд он длился и с какого опроса начался. Опросы нумеруют с единицы. Если таких участков несколько, выбери первый. Если линия была видна всегда, выведи 0 0.',
  in: 'В первой строке N и T (1 ≤ N ≤ 10 000, 0 ≤ T ≤ 1000). Во второй — N целых чисел от 0 до 1000.', out: 'Длина участка и номер его первого опроса.',
  ex: ['9 500\n800 100 200 900 50 70 499 500 10', '3 200\n200 300 400'], gen: r => ['1 1\n0', '6 500\n0 0 900 0 0 900', ...[[100, 0.3], [2000, 0.1], [10000, 0.03]].map(([n, k]) => { let b = false; return `${n} 400\n${J(Array.from({ length: n }, () => { if (r.f() < k) b = !b; return b ? r.int(0, 399) : r.int(400, 1000); }))}`; })],
  ref: s => { const [n, t, ...a] = N(s); let c = 0, b = 0, p = 0; for (let i = 0; i < n; i++) { c = a[i] < t ? c + 1 : 0; if (c > b) { b = c; p = i + 2 - c; } } return `${b} ${p}`; },
  hints: ['Веди счётчик опросов без линии. Линия появилась — обнули его.', 'Если счётчик стал больше рекорда, запомни новый рекорд и начало участка: номер опроса − счётчик + 1.', 'Обновляй рекорд внутри цикла, а не только при появлении линии: участок может дойти до конца записи.'],
  sol: { py: `n, t = map(int, input().split())
a = list(map(int, input().split()))
now = 0
best = 0
start = 0
for i in range(n):
    if a[i] < t:
        now += 1
    else:
        now = 0
    if now > best:
        best = now
        start = i + 1 - now + 1
print(best, start)
`, cpp: CPP + `int main() {
    int n, t;
    cin >> n >> t;
    int now = 0, best = 0, start = 0;
    for (int i = 1; i <= n; i++) {
        int x;
        cin >> x;
        if (x < t) now++;
        else now = 0;
        if (now > best) {
            best = now;
            start = i - now + 1;
        }
    }
    cout << best << ' ' << start << endl;
}
` } }),
P('quad', 2, 'Два канала энкодера', 'Таблица переходов, остаток от деления', {
  text: 'У энкодера два канала, A и B. Когда колесо крутится вперёд, пары AB идут по кругу: 00 → 01 → 11 → 10 → 00. Назад — в обратном порядке.\nКонтроллер записал N пар подряд. Для каждых двух соседних пар: если это шаг вперёд, прибавь к счётчику 1; если назад — отними 1; если пара не изменилась, счётчик прежний. Если изменились сразу оба канала, направление неизвестно: счётчик не меняй, но посчитай сбой.',
  in: 'В первой строке N (2 ≤ N ≤ 10 000). Во второй — N пар из нулей и единиц через пробел.', out: 'Счётчик и число сбоев.',
  ex: ['7\n00 01 11 10 00 01 01', '6\n00 10 11 00 01 00'], gen: r => { const C = ['00', '01', '11', '10'], g = (n, w) => { let i = r.int(0, 3); const a = [C[i]]; while (a.length < n) { i = (i + r.pick(w) + 4) % 4; a.push(C[i]); } return `${n}\n${J(a)}`; }; return ['2\n01 10', g(20, [1, 1, 0]), g(500, [-1, -1, 0, 1]), g(10000, [1, 1, 1, 0, -1, 2]), g(10000, [-1, -1, 0, 2])]; },
  ref: s => { const a = L(s)[1].trim().split(/\s+/), o = { '00': 0, '01': 1, 11: 2, 10: 3 }; let c = 0, b = 0; for (let i = 1; i < a.length; i++) { const d = (o[a[i]] - o[a[i - 1]] + 4) % 4; if (d === 1) c++; else if (d === 3) c--; else if (d === 2) b++; } return `${c} ${b}`; },
  hints: ['Дай каждой паре номер по кругу: 00 — 0, 01 — 1, 11 — 2, 10 — 3.', 'Разность номеров по модулю 4: 1 — шаг вперёд, 3 — назад, 2 — изменились оба канала, 0 — стоим.', 'В C++ остаток от отрицательного числа отрицательный, поэтому прибавь 4 до деления.'],
  sol: { py: `n = int(input())
order = {'00': 0, '01': 1, '11': 2, '10': 3}
a = input().split()
count = 0
errors = 0
for i in range(1, n):
    d = (order[a[i]] - order[a[i - 1]]) % 4
    if d == 1:
        count += 1
    elif d == 3:
        count -= 1
    elif d == 2:
        errors += 1
print(count, errors)
`, cpp: CPP + `int main() {
    int n;
    cin >> n;
    map<string, int> order = {{"00", 0}, {"01", 1}, {"11", 2}, {"10", 3}};
    string s;
    cin >> s;
    int prev = order[s], count = 0, errors = 0;
    for (int i = 1; i < n; i++) {
        cin >> s;
        int now = order[s];
        int d = (now - prev + 4) % 4;
        if (d == 1) count++;
        else if (d == 3) count--;
        else if (d == 2) errors++;
        prev = now;
    }
    cout << count << ' ' << errors << endl;
}
` } }),
P('odom', 2, 'Где робот', 'Одометрия, радианы, вычисления с дробями', {
  eps: 0.01, text: 'Робот стоит в точке (0; 0) и смотрит вдоль оси x. Угол θ отсчитывают против часовой стрелки. Расстояние между колёсами — B мм.\nПрограмма N раз прочитала энкодеры и для каждого раза записала путь левого колеса dl и правого dr в мм. На каждом шаге положение считают так:\n1) d = (dl + dr) / 2, a = (dr − dl) / B — поворот в радианах;\n2) x увеличивается на d · cos(θ + a / 2), y — на d · sin(θ + a / 2);\n3) θ увеличивается на a.\nНайди, где окажется робот.',
  in: 'В первой строке N и B (1 ≤ N ≤ 1000, 50 ≤ B ≤ 500). В следующих N строках по два целых числа dl и dr от −50 до 50.', out: 'x, y в миллиметрах и θ в градусах через пробел. Допустимая ошибка 0,01.',
  ex: ['2 100\n50 50\n-10 10', '3 150\n10 12\n10 12\n10 12'], gen: r => ['1 200\n0 0', '1 157\n-50 50', ...[[50, 160, 5, 20], [1000, 180, 0, 30], [1000, 140, -50, 50]].map(([n, b, p, q]) => `${n} ${b}\n${Array.from({ length: n }, () => `${r.int(p, q)} ${r.int(p, q)}`).join('\n')}`)],
  ref: s => { const [n, b, ...a] = N(s); let x = 0, y = 0, t = 0; for (let i = 0; i < n; i++) { const l = a[2 * i], r = a[2 * i + 1], d = (l + r) / 2, w = (r - l) / b; x += d * Math.cos(t + w / 2); y += d * Math.sin(t + w / 2); t += w; } return [x, y, t * 180 / Math.PI].map(v => (Math.abs(v) < 5e-7 ? 0 : v).toFixed(6)).join(' '); },
  hints: ['Функции cos и sin принимают угол в радианах. В градусы переводи только ответ: θ · 180 / π.', 'Сначала измени x и y, потом θ. Иначе поворот учтётся дважды.', 'В C++ следи за делением целых чисел: dl и dr читай сразу в double.'],
  sol: { py: `from math import cos, sin, pi
n, b = map(int, input().split())
x = 0
y = 0
th = 0
for i in range(n):
    dl, dr = map(int, input().split())
    d = (dl + dr) / 2
    a = (dr - dl) / b
    x += d * cos(th + a / 2)
    y += d * sin(th + a / 2)
    th += a
print(round(x, 6), round(y, 6), round(th * 180 / pi, 6))
`, cpp: CPP + `int main() {
    int n;
    double b;
    cin >> n >> b;
    double x = 0, y = 0, th = 0;
    for (int i = 0; i < n; i++) {
        double dl, dr;
        cin >> dl >> dr;
        double d = (dl + dr) / 2;
        double a = (dr - dl) / b;
        x += d * cos(th + a / 2);
        y += d * sin(th + a / 2);
        th += a;
    }
    cout << fixed << setprecision(6) << x << ' ' << y << ' ' << th * 180 / acos(-1.0) << endl;
}
` } }),
P('energy', 2, 'Расход энергии', 'Накопленные суммы, оценка времени работы', {
  text: 'Робот записывал, сколько энергии он тратит каждую секунду. Запись длится N секунд. Инженеры хотят узнать расход на разных участках и задали Q вопросов: сколько энергии ушло с секунды A по секунду B включительно?\nСекунд и вопросов много. Если на каждый вопрос складывать числа заново, программа не успеет.',
  in: 'В первой строке N и Q (1 ≤ N, Q ≤ 20 000). Во второй — N целых чисел от 0 до 1000. В следующих Q строках по два числа A и B (1 ≤ A ≤ B ≤ N).', out: 'Q чисел, каждое в своей строке.',
  ex: ['5 3\n10 20 30 40 50\n1 5\n2 3\n4 4', '1 1\n0\n1 1'], gen: r => [[10, 5, 0], [1000, 1000, 0], [20000, 20000, 1], [20000, 20000, 0]].map(([n, q, w]) => `${n} ${q}\n${J(r.arr(n, 0, 1000))}\n${Array.from({ length: q }, () => { const a = w ? r.int(1, 100) : r.int(1, n), b = w ? r.int(n - 100, n) : r.int(1, n); return `${Math.min(a, b)} ${Math.max(a, b)}`; }).join('\n')}`),
  ref: s => { const [n, q, ...a] = N(s), p = [0]; for (let i = 0; i < n; i++) p.push(p[i] + a[i]); return Array.from({ length: q }, (_, i) => p[a[n + 2 * i + 1]] - p[a[n + 2 * i] - 1]).join('\n'); },
  hints: ['Оцени число действий: 20 000 вопросов по 20 000 чисел — это 400 миллионов сложений.', 'Один раз посчитай p[i] — сколько энергии ушло за первые i секунд. p[0] = 0.', 'Расход с A по B — это p[B] − p[A − 1]: одно вычитание на вопрос.'],
  sol: { py: `n, q = map(int, input().split())
a = list(map(int, input().split()))
p = [0]
for x in a:
    p.append(p[-1] + x)
for i in range(q):
    l, r = map(int, input().split())
    print(p[r] - p[l - 1])
`, cpp: CPP + `int main() {
    int n, q;
    cin >> n >> q;
    vector<int> p(n + 1, 0);
    for (int i = 1; i <= n; i++) {
        int x;
        cin >> x;
        p[i] = p[i - 1] + x;
    }
    for (int i = 0; i < q; i++) {
        int l, r;
        cin >> l >> r;
        cout << p[r] - p[l - 1] << endl;
    }
}
` } }),
P('labels', 2, 'Метки на складе', 'Словарь, подсчёт и сортировка', {
  text: 'Робот проехал по складу и прочитал N меток. Метка — слово из больших латинских букв и цифр. Одна и та же метка могла встретиться несколько раз.\nВыведи все разные метки и сколько раз встретилась каждая. Сначала идут те, что встречались чаще. Метки с одинаковым количеством выводи по алфавиту, цифры стоят раньше букв.',
  in: 'В первой строке N (1 ≤ N ≤ 5000). В следующих N строках по одной метке длиной от 1 до 8 знаков.', out: 'В каждой строке метка и количество через пробел.',
  ex: ['6\nBOX\nA7\nBOX\nCAR\nA7\nBOX', '3\nB\nA10\nA2'], gen: r => { const w = k => Array.from({ length: r.int(1, k) }, () => r.pick([...'ABCDXYZ0129'])).join(''); return ['1\nZ', ...[[20, 1], [500, 2], [5000, 3], [5000, 8]].map(([n, k]) => `${n}\n${Array.from({ length: n }, () => w(k)).join('\n')}`)]; },
  ref: s => { const m = new Map(); for (const x of L(s).slice(1)) m.set(x.trim(), (m.get(x.trim()) || 0) + 1); return [...m].sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1)).map(J).join('\n'); },
  hints: ['Словарь хранит для каждой метки её количество: dict в Python, map в C++.', 'Чтобы частые шли первыми, сортируй по паре (−количество, метка). Меньшая пара окажется раньше.'],
  sol: { py: `n = int(input())
count = {}
for i in range(n):
    s = input().strip()
    count[s] = count.get(s, 0) + 1
pairs = []
for s in count:
    pairs.append((-count[s], s))
pairs.sort()
for c, s in pairs:
    print(s, -c)
`, cpp: CPP + `int main() {
    int n;
    cin >> n;
    map<string, int> count;
    for (int i = 0; i < n; i++) {
        string s;
        cin >> s;
        count[s]++;
    }
    vector<pair<int, string>> pairs;
    for (auto p : count) pairs.push_back({-p.second, p.first});
    sort(pairs.begin(), pairs.end());
    for (auto p : pairs) cout << p.second << ' ' << -p.first << endl;
}
` } }),
P('trips', 2, 'Два груза за рейс', 'Сортировка, два указателя, жадный алгоритм', {
  text: 'На складе N грузов, вес груза i — Wi граммов. За один рейс робот увозит один или два груза, если их общий вес не больше M граммов. Каждый груз по отдельности робот поднимает.\nЗа какое наименьшее число рейсов он увезёт всё?',
  in: 'В первой строке N и M (1 ≤ N ≤ 5000, 1 ≤ M ≤ 10 000). Во второй — N целых чисел от 1 до M.', out: 'Одно число — количество рейсов.',
  ex: ['5 100\n70 30 50 60 40', '4 10\n9 8 7 6'], gen: r => ['1 5\n5', '6 10\n5 5 5 5 5 5', ...[[9, 20, 1, 20], [100, 1000, 1, 1000], [5000, 10000, 3000, 7000], [5000, 10000, 1, 10000]].map(([n, m, a, b]) => `${n} ${m}\n${J(r.arr(n, a, b))}`)],
  ref: s => { const [n, m, ...a] = N(s); a.length = n; a.sort((x, y) => x - y); let i = 0, j = n - 1, c = 0; while (i <= j) { if (a[i] + a[j] <= m) i++; j--; c++; } return c; },
  hints: ['Отсортируй грузы. Самый тяжёлый всё равно придётся везти: попробуй добавить к нему самый лёгкий.', 'Если самый лёгкий не помещается вместе с самым тяжёлым, тяжёлому пары нет, он едет один.', 'Веди два номера: i с начала списка и j с конца. Когда i и j встретились, остался один груз, и ему нужен ещё рейс.'],
  sol: { py: `n, m = map(int, input().split())
w = sorted(map(int, input().split()))
i = 0
j = n - 1
trips = 0
while i <= j:
    if w[i] + w[j] <= m:
        i += 1
    j -= 1
    trips += 1
print(trips)
`, cpp: CPP + `int main() {
    int n, m;
    cin >> n >> m;
    vector<int> w(n);
    for (int i = 0; i < n; i++) cin >> w[i];
    sort(w.begin(), w.end());
    int i = 0, j = n - 1, trips = 0;
    while (i <= j) {
        if (w[i] + w[j] <= m) i++;
        j--;
        trips++;
    }
    cout << trips << endl;
}
` } }),
P('loops', 3, 'Повторы в программе', 'Стек, вложенные скобки, большие числа', {
  text: 'Программу робота записали коротко. F — проехать клетку вперёд, L и R — повернуться. Запись 3(FL) означает, что команды в скобках выполняются 3 раза: FLFLFL. Скобки могут быть вложены: 2(F3(RF)). Перед открывающей скобкой всегда стоит число от 1 до 99.\nСколько клеток робот проедет и сколько раз повернётся? Полная программа может оказаться слишком длинной, поэтому выписывать её целиком нельзя.',
  in: 'Одна правильная запись длиной от 1 до 1000 знаков.', out: 'Число проездов F и число поворотов. Каждое не больше 10¹⁵.',
  ex: ['2(F3(RF))L', '10(10(10(F)))'], gen: r => { const g = d => { let s = ''; const n = r.int(1, 4); for (let i = 0; i < n; i++) s += d && r.f() < 0.6 ? `${r.int(1, d > 3 ? 9 : 20)}(${g(d - 1)})` : r.pick(['F', 'L', 'R', 'FF']); return s; }; return ['F', 'LR', g(2), g(3), '99('.repeat(7) + 'FLR' + ')'.repeat(7), g(5), '1('.repeat(300) + 'F' + ')'.repeat(300)]; },
  ref: s => { s = s.trim(); let p = 0; const go = () => { let f = 0n, t = 0n; while (p < s.length && s[p] !== ')') { if (s[p] === 'F') { f++; p++; } else if (s[p] === 'L' || s[p] === 'R') { t++; p++; } else { let k = ''; while (s[p] !== '(') k += s[p++]; p++; const [a, b] = go(); p++; f += BigInt(k) * a; t += BigInt(k) * b; } } return [f, t]; }; return go().join(' '); },
  hints: ['Храни два счётчика: проезды и повороты на текущем уровне скобок.', 'Открылась скобка — положи в стек счётчики внешнего уровня и число повторов, а текущие обнули.', 'Закрылась скобка — умножь текущие счётчики на число повторов и прибавь к тем, что достал из стека. В C++ нужен тип long long.'],
  sol: { py: `s = input().strip()
stack = []
moves = 0
turns = 0
num = 0
for c in s:
    if c.isdigit():
        num = num * 10 + int(c)
    elif c == '(':
        stack.append((moves, turns, num))
        moves = 0
        turns = 0
        num = 0
    elif c == ')':
        m, t, k = stack.pop()
        moves = m + moves * k
        turns = t + turns * k
    elif c == 'F':
        moves += 1
    else:
        turns += 1
print(moves, turns)
`, cpp: CPP + `int main() {
    string s;
    cin >> s;
    vector<long long> sm, st, sk;
    long long moves = 0, turns = 0, num = 0;
    for (char c : s) {
        if (c >= '0' && c <= '9') {
            num = num * 10 + (c - '0');
        } else if (c == '(') {
            sm.push_back(moves);
            st.push_back(turns);
            sk.push_back(num);
            moves = 0;
            turns = 0;
            num = 0;
        } else if (c == ')') {
            moves = sm.back() + moves * sk.back();
            turns = st.back() + turns * sk.back();
            sm.pop_back();
            st.pop_back();
            sk.pop_back();
        } else if (c == 'F') {
            moves++;
        } else {
            turns++;
        }
    }
    cout << moves << ' ' << turns << endl;
}
` } }),
P('chargers', 3, 'Зарядные станции', 'Волна сразу от нескольких клеток, очередь', {
  text: 'Склад разбит на клетки: H строк, W столбцов. Знак # — стеллаж, C — зарядная станция, точка — свободная клетка. Робот ездит в соседние клетки: вверх, вниз, влево и вправо.\nНайди свободную клетку, из которой до ближайшей станции ехать дальше всего, и выведи это расстояние в клетках. Если из какой-то свободной клетки ни до одной станции не доехать, выведи −1. Если свободных клеток нет, выведи 0.',
  in: 'В первой строке H и W (1 ≤ H, W ≤ 60). В следующих H строках план склада. На плане есть хотя бы одна станция.', out: 'Одно число.',
  ex: ['3 5\nC....\n.##..\n....C', '2 4\nC.#.\n..#.'], gen: r => { const g = (h, w, k, c) => { const m = Array.from({ length: h }, () => Array.from({ length: w }, () => r.f() < k ? '#' : '.')); for (let i = 0; i < c; i++) m[r.int(0, h - 1)][r.int(0, w - 1)] = 'C'; const seen = new Set(), q = []; m.forEach((x, y) => x.forEach((v, z) => { if (v === 'C') { q.push([y, z]); seen.add(y * 99 + z); } })); while (q.length) { const [y, x] = q.pop(); for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const Y = y + a, X = x + b; if (m[Y] && m[Y][X] && m[Y][X] !== '#' && !seen.has(Y * 99 + X)) { seen.add(Y * 99 + X); q.push([Y, X]); } } } m.forEach((x, y) => x.forEach((v, z) => { if (v === '.' && !seen.has(y * 99 + z)) x[z] = '#'; })); return `${h} ${w}\n${m.map(x => x.join('')).join('\n')}`; }; return ['1 1\nC', '1 3\nC#C', '3 3\nC#.\n##.\n...', g(10, 10, 0.25, 2), g(40, 60, 0.3, 3), g(60, 60, 0.35, 5), g(60, 60, 0, 1)]; },
  ref: s => { const l = L(s), [h, w] = N(l[0]), m = l.slice(1), d = m.map(x => [...x].map(c => c === 'C' ? 0 : -1)); let q = [], best = 0; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (!d[y][x]) q.push([y, x]); for (let k = 0; k < q.length; k++) { const [y, x] = q[k]; best = Math.max(best, d[y][x]); for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const Y = y + a, X = x + b; if (Y >= 0 && X >= 0 && Y < h && X < w && m[Y][X] === '.' && d[Y][X] < 0) { d[Y][X] = d[y][x] + 1; q.push([Y, X]); } } } for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (m[y][x] === '.' && d[y][x] < 0) return -1; return best; },
  hints: ['Пускать волну из каждой клетки отдельно долго. Пусти одну волну сразу от всех станций.', 'Положи в очередь все станции с расстоянием 0 и дальше действуй как в обычном поиске в ширину.', 'После волны проверь: если у свободной клетки расстояние не появилось, ответ −1.'],
  sol: { py: `h, w = map(int, input().split())
m = [input().strip() for i in range(h)]
d = [[-1] * w for i in range(h)]
queue = []
for y in range(h):
    for x in range(w):
        if m[y][x] == 'C':
            d[y][x] = 0
            queue.append((y, x))
head = 0
best = 0
while head < len(queue):
    y, x = queue[head]
    head += 1
    best = d[y][x]
    for dy, dx in ((1, 0), (-1, 0), (0, 1), (0, -1)):
        a = y + dy
        b = x + dx
        if 0 <= a < h and 0 <= b < w and m[a][b] == '.' and d[a][b] < 0:
            d[a][b] = d[y][x] + 1
            queue.append((a, b))
for y in range(h):
    for x in range(w):
        if m[y][x] == '.' and d[y][x] < 0:
            best = -1
print(best)
`, cpp: CPP + `int main() {
    int h, w;
    cin >> h >> w;
    vector<string> m(h);
    vector<vector<int>> d(h, vector<int>(w, -1));
    queue<pair<int, int>> q;
    for (int y = 0; y < h; y++) {
        cin >> m[y];
        for (int x = 0; x < w; x++) {
            if (m[y][x] == 'C') {
                d[y][x] = 0;
                q.push({y, x});
            }
        }
    }
    int dy[4] = {1, -1, 0, 0}, dx[4] = {0, 0, 1, -1}, best = 0;
    while (!q.empty()) {
        int y = q.front().first, x = q.front().second;
        q.pop();
        best = d[y][x];
        for (int k = 0; k < 4; k++) {
            int a = y + dy[k], b = x + dx[k];
            if (a < 0 || b < 0 || a >= h || b >= w) continue;
            if (m[a][b] == '.' && d[a][b] < 0) {
                d[a][b] = d[y][x] + 1;
                q.push({a, b});
            }
        }
    }
    for (int y = 0; y < h; y++) {
        for (int x = 0; x < w; x++) {
            if (m[y][x] == '.' && d[y][x] < 0) best = -1;
        }
    }
    cout << best << endl;
}
` } }),
P('threshold', 3, 'Лучший порог', 'Подсчёт по значениям, накопленные суммы', {
  text: 'Робот учится отличать линию от поля. Датчиком измерили N точек на поле и M точек на линии. Программа выберет порог T: если показание не меньше T, это линия, иначе поле.\nНайди порог, при котором ошибок меньше всего. Ошибка — это точка поля с показанием не меньше T или точка линии с показанием меньше T. Если подходят несколько порогов, выбери наименьший.',
  in: 'В первой строке N и M (1 ≤ N, M ≤ 20 000). Во второй — N показаний на поле, в третьей — M показаний на линии. Все числа целые от 0 до 1023.', out: 'Порог T (целое число от 0 до 1024) и число ошибок.',
  ex: ['4 3\n100 200 150 420\n400 700 650', '2 2\n500 600\n300 400'], gen: r => { const g = (n, m, a, b, c, d) => `${n} ${m}\n${J(r.arr(n, a, b))}\n${J(r.arr(m, c, d))}`; return ['1 1\n0\n0', '2 1\n1023 1023\n1023', g(50, 50, 0, 600, 400, 1023), g(1000, 300, 100, 500, 450, 900), g(20000, 20000, 0, 700, 300, 1023), g(20000, 20000, 500, 1023, 0, 600)]; },
  ref: s => { const [n, m, ...a] = N(s), f = new Array(1025).fill(0), l = new Array(1025).fill(0); a.forEach((x, i) => { (i < n ? f : l)[x]++; }); let e = n, b = [0, n]; for (let t = 1; t <= 1024; t++) { e += l[t - 1] - f[t - 1]; if (e < b[1]) b = [t, e]; } return J(b); },
  hints: ['Порогов всего 1025, но проверять каждый по всем точкам долго: 1025 · 40 000 действий.', 'Посчитай, сколько раз встретилось каждое показание на поле и на линии. Получатся два массива по 1024 числа.', 'При T = 0 все точки считаются линией, ошибок N. Когда порог растёт с T до T + 1, точки со значением T начинают считаться полем: ошибок становится меньше на число точек поля с этим значением и больше на число точек линии.'],
  sol: { py: `n, m = map(int, input().split())
field = [0] * 1024
line = [0] * 1024
for x in map(int, input().split()):
    field[x] += 1
for x in map(int, input().split()):
    line[x] += 1
errors = n
best = n
best_t = 0
for t in range(1, 1025):
    errors += line[t - 1] - field[t - 1]
    if errors < best:
        best = errors
        best_t = t
print(best_t, best)
`, cpp: CPP + `int main() {
    int n, m;
    cin >> n >> m;
    vector<int> field(1024, 0), line(1024, 0);
    for (int i = 0; i < n; i++) {
        int x;
        cin >> x;
        field[x]++;
    }
    for (int i = 0; i < m; i++) {
        int x;
        cin >> x;
        line[x]++;
    }
    int errors = n, best = n, bestT = 0;
    for (int t = 1; t <= 1024; t++) {
        errors += line[t - 1] - field[t - 1];
        if (errors < best) {
            best = errors;
            bestT = t;
        }
    }
    cout << bestT << ' ' << best << endl;
}
` } }),
];
