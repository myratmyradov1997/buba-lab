// Модуль 8. Шашки: камера, сдвинутый лист, поиск, цвета, метки, перестановки.
import { py } from './snips.js';
import { cellName } from '../sim/arm.js';
import { nums } from '../sim/judge.js';
import { armCfg, BASE, run, MG, SH, INC, ETZ, homeCrit, where, cells, tilted, COLORS, CRU, name0 } from './arm.js';
const cfg = armCfg({ cam: true }), A = ['arm', 'ik', 'armgo', 'mag'], S = [...A, 'sheet'], L = [...S, 'look'];
const CAMTXT = `<p>Камера висит над полем. Снимок 800 × 600 точек, 2 точки на миллиметр. Точка снимка (u, v) — это место X = u / 2 − 80, Y = 240 − v / 2 в координатах устройства.</p>`;
const CAMNOTE = `<p class="note">Модуль <code>camera</code> есть только в тренажёре, он заменяет камеру и OpenCV. На туре метки найдёт <code>cv2.aruco</code>, а цвет точки — сам кадр: <code>frame[v, u]</code>. Камеры, которые сами распознают цвета и метки, в ЕТЗ запрещены.</p>`;
const API = `<table class="mini"><tr><th>Python</th><th>C++</th><th></th></tr><tr><td><code>p = camera.photo()</code></td><td><code>camera.photo();</code></td><td>сделать снимок</td></tr><tr><td><code>r, g, b = p.rgb(u, v)</code></td><td><code>camera.red(u, v)</code>, <code>green</code>, <code>blue</code></td><td>цвет точки</td></tr><tr><td><code>p.markers()</code></td><td><code>camera.count()</code>, <code>id(i)</code>, <code>x(i)</code>, <code>y(i)</code>, <code>angle(i)</code></td><td>метки: номер, центр, угол; порядок случайный</td></tr></table>`;
const st0 = 'photo = camera.photo()\nsheet = find_sheet(photo)\n';
const line3 = P => { const [a, b, c] = P; if (P.every(p => p[0] === a[0]) || P.every(p => p[1] === a[1])) return true; const d = P.map(p => p[0] - p[1]), s = P.map(p => p[0] + p[1]); void b; void c; return d.every(v => v === d[0]) || s.every(v => v === s[0]); };
// какие перестановки одной шашки ставят три в ряд; diag — считать ли диагонали, busy — предлагать ли занятые клетки
const inRow = (P, diag) => P.every(p => p[0] === P[0][0]) || P.every(p => p[1] === P[0][1]) || (diag && line3(P));
function rowMoves(P, diag, busy) { const out = []; for (let i = 0; i < 3; i++) { const rest = P.filter((_, q) => q !== i); for (let n = 0; n < 9; n++) for (let k = 1; k <= 6; k++) { const taken = P.some(p => p[0] === n && p[1] === k); if ((busy || !taken) && inRow([...rest, [n, k]], diag)) out.push(taken); } } return out; }
export const M8 = [
  { id: 'camfind', t: 'Что видит камера', lv: 2, limit: 8, ...BASE, cfg, scene: r => { const [c] = cells(r, 1); return { men: [{ n: c[0], k: c[1], c: COLORS[Math.floor(r() * 5)] }], data: c }; }, sk: ['Обработка изображения', 'Проектный тур: поиск шашки'], goal: 'Сделать снимок и вывести в консоль столбец и строку, где стоит шашка.',
    text: `${CAMTXT}<p>На поле одна шашка, цвет и клетка случайны. Обойди 54 клетки, посмотри на цвет в центре каждой и выведи два числа: столбец 0–8 и строку 1–6 (А — это 1). Например, <code>3 2</code> для клетки Б3.</p><p>Вкладка «Камера» показывает снимок. Наведи на него курсор, чтобы увидеть координаты и цвет.</p>${CAMNOTE}`,
    know: `${API}<p>В центре пустой клетки напечатан чёрный кружок. У серого, белого и чёрного числа r, g, b почти равны. У цветной шашки наибольшее сильно отличается от наименьшего.</p>`,
    hints: ['Обратный перевод: u = (X + 80) · 2, v = (240 − Y) · 2.', 'Шашка найдена, если max(r, g, b) − min(r, g, b) больше 50.'],
    st: { py: py([], `
import camera

photo = camera.photo()
n, k = 0, 1                   # проверь все клетки, а не одну
u, v = (28 * n + 80) * 2, (240 - 28 * k) * 2
print(photo.rgb(u, v))
`), cpp: `#include <Camera.h>

void setup() {
  Serial.begin(115200);
  camera.photo();
  int n = 0, k = 1;           // проверь все клетки, а не одну
  int u = (28 * n + 80) * 2, v = (240 - 28 * k) * 2;
  Serial.printf("%d %d %d\\n", camera.red(u, v), camera.green(u, v), camera.blue(u, v));
}

void loop() {
}
` },
    sol: { py: py([], `
import camera

photo = camera.photo()
for n in range(9):
    for k in range(1, 7):
        color = photo.rgb((28 * n + 80) * 2, (240 - 28 * k) * 2)
        if max(color) - min(color) > 50:
            print(n, k)
`), cpp: `#include <Camera.h>

void setup() {
  Serial.begin(115200);
  camera.photo();
  for (int n = 0; n < 9; n++) {
    for (int k = 1; k <= 6; k++) {
      int u = (28 * n + 80) * 2, v = (240 - 28 * k) * 2;
      int r = camera.red(u, v), g = camera.green(u, v), b = camera.blue(u, v);
      if (max(r, max(g, b)) - min(r, min(g, b)) > 50) Serial.printf("%d %d\\n", n, k);
    }
  }
}

void loop() {
}
` },
    judge(j) { const [n, k] = j.ses.scene.data; j.crit('c', `Найдена клетка ${cellName(n, k)}`); j.end(() => { const v = nums(j.ses.text); j.set('c', v.length === 2 && v[0] === n && v[1] === k, v.length ? `ответ: ${v.slice(0, 6).join(' ')}, верно ${n} ${k}` : 'в консоли нет чисел'); }); } },
  { id: 'camsheet', t: 'Лист лежит криво', lv: 3, limit: 14, ...BASE, cfg, scene: r => ({ sheet: tilted(r), men: [], data: [cells(r, 1, (n, k) => n > 6 && k > 3)[0], cells(r, 1, (n, k) => n > 5 && k < 3)[0]] }), sk: ['Поворот и перенос системы координат', 'Проектный тур: метки ArUco'], goal: 'Найти по меткам, как лежит лист, и навести магнит на две клетки с точностью 5 мм.',
    text: `<p>Лист закрепляют скотчем, и он может сместиться до 5 мм и повернуться до 3°. На дальнем краю поворот на 3° даёт ошибку 13 мм: шашка уже не будет засчитана.</p><p>По углам листа напечатаны метки: 27 — начало координат, 28 — точка (224; 0). Найди их на снимке и пересчитай центры клеток.</p><p>Судья дважды пришлёт столбец и строку. На каждую клетку четыре секунды.</p>${CAMTXT}${ETZ}`,
    know: `<p>Пусть метка 27 оказалась в точке (x₀; y₀), а направление от неё к метке 28 повёрнуто на угол t. Тогда точка листа (x; y) находится здесь:</p><p>X = x₀ + x·cos t − y·sin t<br>Y = y₀ + x·sin t + y·cos t</p><p>Угол t = atan2(y₁ − y₀, x₁ − x₀).</p>${API}`,
    hints: ['Сделай снимок, пока рука сложена: иначе она закроет метки.', 'Порядок меток в списке не гарантирован, выбирай их по номеру.'],
    st: { py: py(['arm', 'ik', 'armgo'], `
import camera

photo = camera.photo()
for number, u, v, a in photo.markers():
    print(number, u / 2 - 80, 240 - v / 2, a)

while True:
    n, k = map(int, input().split())
    move_to(28 * n, 28 * k)          # верно, только если лист лежит ровно
`), cpp: run(['arm', 'ik', 'armgo'], `
  camera.photo();
  for (int i = 0; i < camera.count(); i++)
    Serial.printf("%d %.1f %.1f\\n", camera.id(i), camera.x(i) / 2 - 80, 240 - camera.y(i) / 2);
`, '', '').replace(/^/, '#include <Camera.h>\n').replace('void loop() {\n}', `void loop() {
  if (!Serial.available()) return;
  int n = Serial.parseInt(), k = Serial.parseInt();
  Serial.readStringUntil('\\n');      // остаток строки
  moveTo(28 * n, 28 * k);            // верно, только если лист лежит ровно
}`) },
    sol: { py: py(['arm', 'ik', 'armgo', 'sheet'], `
sheet = find_sheet(camera.photo())
while True:
    n, k = map(int, input().split())
    move_to(*cell(n, k))
`), cpp: run(['arm', 'ik', 'armgo', 'sheet'], '', SH).replace('void loop() {\n}', `void loop() {
  if (!Serial.available()) return;
  int n = Serial.parseInt(), k = Serial.parseInt();
  Serial.readStringUntil('\\n');      // остаток строки
  float x, y;
  cell(n, k, x, y);
  moveTo(x, y);
}`) },
    judge(j) { j.ses.scene.data.forEach(([n, k], i) => { j.crit('p' + i, `Магнит над клеткой ${cellName(n, k)} (${n} ${k})`); j.send(900 + i * 4000, `${n} ${k}`); j.at(4800 + i * 4000, () => { const [x, y] = j.sim.toSheet(...j.sim.tl), d = Math.hypot(x - 28 * n, y - 28 * k); j.set('p' + i, d < 5 && j.sim.still, `до центра клетки ${d.toFixed(1)} мм`); if (i) j.finish(); }); }); } },
  { id: 'cammove', t: 'Найди и перенеси', lv: 3, limit: 30, ...BASE, cfg, scene: r => { const [a, b] = cells(r, 2); return { sheet: tilted(r), men: [{ n: a[0], k: a[1], c: COLORS[Math.floor(r() * 5)] }], data: b }; }, sk: ['Проектный тур: пример задания 1'], goal: 'Найти шашку, перенести её в клетку, которую назвал судья, и вернуться.',
    text: `<p>Это первый пример из ЕТЗ: перенести одну шашку из произвольной клетки в заданную и вернуться в зону размещения.</p><p>Судья присылает столбец и строку цели. Лист лежит неровно, шашка — в случайной клетке.</p>${CAMTXT}${ETZ}`, know: API,
    hints: ['Функция scan(photo) вернёт список найденных шашек.', 'Координаты и для захвата, и для цели бери через cell(n, k).'],
    st: { py: py(S, `
n, k = map(int, input("Цель: ").split())
${st0}# найди шашку, перенеси её в клетку (n, k) и вернись
`), cpp: run(S, `
${INC}  // найди шашку, перенеси её в клетку (n, k) и вернись
`, MG + SH) },
    sol: { py: py(L, `
n, k = map(int, input("Цель: ").split())
${st0}a, b, color = scan(photo)[0]
take(*cell(a, b))
put(*cell(n, k))
move_to(*HOME)
`), cpp: run(L, `
${INC}  float x, y;
  scan();
  for (int i = 0; i < 9; i++)
    for (int q = 1; q <= 6; q++)
      if (field[i][q]) {
        cell(i, q, x, y);
        take(x, y);
      }
  cell(n, k, x, y);
  put(x, y);
  moveTo(HOME_X, HOME_Y);
`, MG + SH) },
    judge(j) { const [n, k] = j.ses.scene.data, m = j.sim.men[0]; j.crit('m', `Шашка перенесена из ${name0(j, m)} в ${cellName(n, k)}`, 2); homeCrit(j); j.send(500, `${n} ${k}`); j.end(() => j.set('m', j.sim.stat.lifts > 0 && j.sim.in(m, n, k), where(j, m))); } },
  { id: 'camfar', t: 'Как можно дальше', lv: 3, limit: 30, ...BASE, cfg, scene: (r, seed) => { const q = seed % 3, [a] = cells(r, 1, (n, k) => q === 1 ? n > 4 : q === 2 ? n === 4 && (k === 1 || k === 6) : n < 4); return { sheet: tilted(r), men: [{ n: a[0], k: a[1], c: 'blue' }] }; }, sk: ['Перебор вариантов', 'Проектный тур: пример задания 2'], goal: 'Переместить шашку как можно дальше, двигая её вдоль одной оси — X или Y.',
    text: `<p>Это второй пример из ЕТЗ. Шашка стоит в случайной клетке. Выбери направление, в котором она уедет дальше всего, и поставь её в крайнюю клетку поля. Столбец отбоя не используется.</p><p>Судья сравнит пройденное расстояние с наибольшим возможным для этой клетки.</p>${ETZ}`, know: `Вдоль X поле тянется на 9 клеток, вдоль Y — на 6. Вариантов всего четыре: столбец 0, столбец 8, строка А, строка Е.`,
    hints: ['Расстояния: n, 8 − n, k − 1 и 6 − k клеток. Выбери наибольшее.', 'В Python удобно взять max() от списка кортежей: (расстояние, n цели, k цели).'],
    st: { py: py(L, `
${st0}n, k, color = scan(photo)[0]
take(*cell(n, k))
put(*cell(8, k))          # а если шашка и так справа?
move_to(*HOME)
`), cpp: run(L, `
  float x, y;
  scan();
  for (int n = 0; n < 9; n++)
    for (int k = 1; k <= 6; k++)
      if (field[n][k]) {
        cell(n, k, x, y);
        take(x, y);
        cell(8, k, x, y);      // а если шашка и так справа?
        put(x, y);
      }
  moveTo(HOME_X, HOME_Y);
`, MG + SH) },
    sol: { py: py(L, `
${st0}n, k, color = scan(photo)[0]
way, a, b = max([(n, 0, k), (8 - n, 8, k), (k - 1, n, 1), (6 - k, n, 6)])
take(*cell(n, k))
put(*cell(a, b))
move_to(*HOME)
`), cpp: run(L, `
  float x, y;
  int n = 0, k = 1;
  scan();
  for (int i = 0; i < 9; i++)
    for (int q = 1; q <= 6; q++)
      if (field[i][q]) { n = i; k = q; }
  int a = 0, b = k, way = n;
  if (8 - n > way) { way = 8 - n; a = 8; b = k; }
  if (k - 1 > way) { way = k - 1; a = n; b = 1; }
  if (6 - k > way) { way = 6 - k; a = n; b = 6; }
  cell(n, k, x, y);
  take(x, y);
  cell(a, b, x, y);
  put(x, y);
  moveTo(HOME_X, HOME_Y);
`, MG + SH) },
    judge(j) { const m = j.sim.men[0]; j.crit('a', 'Шашка сдвинута вдоль одной оси и стоит в клетке'); j.crit('d', 'Расстояние наибольшее из возможных', 2); homeCrit(j); j.end(() => { const [x0, y0] = j.sim.toSheet(m.x0, m.y0), n = Math.round(x0 / 28), k = Math.round(y0 / 28), c = j.sim.cell(m), best = Math.max(n, 8 - n, k - 1, 6 - k), way = Math.abs(c.n - n) + Math.abs(c.k - k), ok = j.sim.in(m, c.n, c.k) && way > 0 && (c.n === n || c.k === k) && c.n < 9; j.set('a', ok, where(j, m)); j.set('d', ok && way === best, `пройдено клеток: ${way}, можно ${best}`); }); } },
  { id: 'camsort', t: 'Разложи по цветам', lv: 4, limit: 60, ...BASE, cfg, scene: (r, seed) => { const c = [...COLORS].sort(() => r() - 0.5); return { light: [0.8, 1, 0.62][seed % 3], sheet: tilted(r), men: cells(r, 5, n => n > 0).map(([n, k], i) => ({ n, k, c: c[i] })) }; }, sk: ['Распознавание цвета', 'Проектный тур: цвета шашек, 10–11 класс'], goal: 'Перенести пять шашек в столбец 0: красную в А, зелёную в Б, синюю в В, жёлтую в Г, пурпурную в Д.',
    text: `<p>На поле по одной шашке каждого цвета. Определи цвет каждой и поставь в нужную строку столбца 0. Он в начале пуст.</p><p>Освещение от запуска к запуску меняется, поэтому сравнивай каналы между собой, а не с постоянными числами.</p>${CAMTXT}${ETZ}`,
    know: `<p>Как различить цвета:</p><ul><li>больше всего зелёного — зелёная, синего — синяя;</li><li>больше всего красного, и зелёного тоже много — жёлтая;</li><li>больше всего красного, и синего тоже много — пурпурная;</li><li>красного много, остального мало — красная.</li></ul>${API}`,
    hints: ['Сравнивай отношения: g > 0.6 * r у жёлтой, b > 0.6 * r у пурпурной.', 'Строку удобно хранить в словаре Python или найти номер буквы в строке "RGBYP" в C++.'],
    st: { py: py(S, `
def color_at(photo, x, y):
    """Цвет шашки в точке (x, y) или None, если её там нет."""
    r, g, b = photo.rgb((x + 80) * 2, (240 - y) * 2)
    if max(r, g, b) - min(r, g, b) < 50:
        return None
    return "red"               # определи цвет

ROW = {"red": 1, "green": 2, "blue": 3, "yellow": 4, "purple": 5}

${st0}for n in range(1, 9):
    for k in range(1, 7):
        color = color_at(photo, *cell(n, k))
        if color:
            print(n, k, color)
`), cpp: run(S, `
  float x, y;
  for (int n = 1; n < 9; n++)
    for (int k = 1; k <= 6; k++) {
      cell(n, k, x, y);
      char c = colorAt(x, y);
      if (c) Serial.printf("%d %d %c\\n", n, k, c);
    }
`, MG + SH, `// цвет шашки в точке (x, y): R, G, B, Y, P или 0, если её там нет
char colorAt(float x, float y) {
  int u = (x + 80) * 2, v = (240 - y) * 2;
  int r = camera.red(u, v), g = camera.green(u, v), b = camera.blue(u, v);
  if (max(r, max(g, b)) - min(r, min(g, b)) < 50) return 0;
  return 'R';                // определи цвет
}

`) },
    sol: { py: py(L, `
ROW = {"red": 1, "green": 2, "blue": 3, "yellow": 4, "purple": 5}

${st0}for n, k, color in scan(photo):
    take(*cell(n, k))
    put(*cell(0, ROW[color]))
move_to(*HOME)
`), cpp: run(L, `
  float x, y;
  String order = "RGBYP";
  scan();
  for (int n = 1; n < 9; n++)
    for (int k = 1; k <= 6; k++)
      if (field[n][k]) {
        cell(n, k, x, y);
        take(x, y);
        cell(0, order.indexOf(field[n][k]) + 1, x, y);
        put(x, y);
      }
  moveTo(HOME_X, HOME_Y);
`, MG + SH) },
    judge(j) { j.sim.men.slice().sort((a, b) => COLORS.indexOf(a.c) - COLORS.indexOf(b.c)).forEach(m => { const k = COLORS.indexOf(m.c) + 1; j.crit(m.c, `${CRU[m.c][0].toUpperCase() + CRU[m.c].slice(1)} шашка в клетке ${cellName(0, k)}`); j.end(() => j.set(m.c, j.sim.in(m, 0, k), where(j, m))); }); homeCrit(j); } },
  { id: 'camline', t: 'Три на одной прямой', lv: 5, limit: 35, ...BASE, cfg, scene: (r, seed) => { for (;;) { const P = cells(r, 3); if (line3(P) || !rowMoves(P, true).length) continue; // робот 2: помогает только диагональ; робот 3: первая подходящая клетка занята
      if (seed % 3 === 2 && rowMoves(P, false).length) continue; if (seed % 3 === 0 && !rowMoves(P, true, true)[0]) continue; return { sheet: tilted(r), men: P.map(([n, k], i) => ({ n, k, c: ['red', 'green', 'blue'][i] })) }; } }, sk: ['Перебор вариантов', 'Проектный тур: пример задания 3'], goal: 'Переместить одну из трёх шашек так, чтобы центры всех трёх лежали на одной прямой.',
    text: `<p>Это третий пример из ЕТЗ. Прямая должна быть параллельна оси X или Y либо идти по диагонали клеток. Двигать можно только одну шашку.</p><p>Расстановка случайная, но решение есть всегда. Какую шашку двигать и куда, программа решает сама.</p>${ETZ}`,
    know: `<p>Перебери всё: 3 шашки × 54 клетки — это 162 варианта, для контроллера это мгновенно.</p><p>Три клетки лежат на одной линии, если у них одинаковы столбцы, или строки, или разности n − k, или суммы n + k.</p>`,
    hints: ['Напиши функцию, которая по трём клеткам отвечает, на одной ли они прямой.', 'Для каждой шашки перебери все свободные клетки и проверь две другие шашки вместе с этой клеткой.', 'Клетка цели не должна совпадать с занятой.'],
    st: { py: py(L, `
def in_line(a, b, c):
    """Три клетки (столбец, строка) на одной прямой?"""
    return a[0] == b[0] == c[0] or a[1] == b[1] == c[1]    # а диагонали?

${st0}men = [(n, k) for n, k, color in scan(photo)]
print(men)
# выбери шашку и клетку для неё
`), cpp: run(L, `
  int n[3], k[3], count = 0;
  scan();
  for (int i = 0; i < 9; i++)
    for (int q = 1; q <= 6; q++)
      if (field[i][q] && count < 3) { n[count] = i; k[count] = q; count++; }
  for (int i = 0; i < 3; i++) Serial.printf("%d %d\\n", n[i], k[i]);
  // выбери шашку и клетку для неё
`, MG + SH, `// три клетки на одной прямой?
bool inLine(int n1, int k1, int n2, int k2, int n3, int k3) {
  if (n1 == n2 && n2 == n3) return true;
  if (k1 == k2 && k2 == k3) return true;
  return false;            // а диагонали?
}

`) },
    sol: { py: py(L, `
def in_line(a, b, c):
    """Три клетки (столбец, строка) на одной прямой?"""
    for f in (lambda p: p[0], lambda p: p[1], lambda p: p[0] - p[1], lambda p: p[0] + p[1]):
        if f(a) == f(b) == f(c):
            return True
    return False

def solve(men):
    for i in range(3):
        a, b = men[i - 1], men[i - 2]
        for n in range(9):
            for k in range(1, 7):
                if (n, k) not in men and in_line(a, b, (n, k)):
                    return men[i], (n, k)

${st0}start, goal = solve([(n, k) for n, k, color in scan(photo)])
print(start, goal)
take(*cell(*start))
put(*cell(*goal))
move_to(*HOME)
`), cpp: run(L, `
  int n[3], k[3], count = 0;
  scan();
  for (int i = 0; i < 9; i++)
    for (int q = 1; q <= 6; q++)
      if (field[i][q] && count < 3) { n[count] = i; k[count] = q; count++; }
  float x, y;
  bool done = false;
  for (int i = 0; i < 3 && !done; i++) {
    int a = (i + 1) % 3, b = (i + 2) % 3;
    for (int c = 0; c < 9 && !done; c++)
      for (int q = 1; q <= 6 && !done; q++)
        if (!field[c][q] && inLine(n[a], k[a], n[b], k[b], c, q)) {
          cell(n[i], k[i], x, y);
          take(x, y);
          cell(c, q, x, y);
          put(x, y);
          done = true;
        }
  }
  moveTo(HOME_X, HOME_Y);
`, MG + SH, `// три клетки на одной прямой?
bool inLine(int n1, int k1, int n2, int k2, int n3, int k3) {
  if (n1 == n2 && n2 == n3) return true;
  if (k1 == k2 && k2 == k3) return true;
  if (n1 - k1 == n2 - k2 && n2 - k2 == n3 - k3) return true;
  return n1 + k1 == n2 + k2 && n2 + k2 == n3 + k3;
}

`) },
    judge(j) { j.crit('l', 'Три шашки стоят в клетках на одной прямой', 3); j.crit('o', 'Перемещена только одна шашка'); homeCrit(j); j.end(() => { const M = j.sim.men, C = M.map(m => j.sim.cell(m)), ok = M.every((m, i) => j.sim.in(m, C[i].n, C[i].k) && C[i].n < 9), mv = M.filter(m => Math.hypot(m.x - m.x0, m.y - m.y0) > 4).length; j.set('l', ok && new Set(C.map(c => c.n * 10 + c.k)).size === 3 && line3(C.map(c => [c.n, c.k])), M.map(m => { const c = j.sim.cell(m); return cellName(c.n, c.k); }).join(', ')); j.set('o', mv === 1, `перемещено шашек: ${mv}`); }); } },
  { id: 'camids', t: 'По номерам меток', lv: 4, limit: 50, ...BASE, cfg, scene: r => { const ids = []; while (ids.length < 4) { const v = 1 + Math.floor(r() * 26); if (!ids.includes(v)) ids.push(v); } return { sheet: tilted(r), men: cells(r, 4, (n, k) => k < 6).map(([n, k], i) => ({ n, k, c: ['yellow', 'blue', 'green', 'red'][i], id: ids[i], th: Math.floor(r() * 360) })) }; }, sk: ['Сортировка', 'Проектный тур: метки на шашках, 10–11 класс'], goal: 'Поставить четыре шашки в строку Е, столбцы 0–3, по возрастанию номеров меток.',
    text: `<p>На каждой шашке наклейка с меткой ArUco. Номера случайны и не повторяются, клетки тоже. Строка Е в начале пуста.</p><p>Найди метки на снимке, отсортируй шашки по номеру и расставь: меньший номер — в столбец 0.</p>${CAMTXT}${ETZ}`,
    know: `Центр метки на шашке — это центр самой шашки, поэтому клетку искать не нужно: сразу переведи точку снимка в миллиметры функцией <code>to_mm()</code>. Метки 27, 28 и 29 принадлежат листу, их пропусти.${API}`,
    hints: ['В Python список кортежей (номер, u, v, угол) сортируется по номеру обычным sorted().', 'В C++ собери номера в массив и на каждом шаге выбирай наименьший из неиспользованных.', 'Один снимок в начале: потом рука закроет часть поля.'],
    st: { py: py(S, `
${st0}for number, u, v, a in photo.markers():
    print(number, to_mm(u, v))
# отсортируй шашки и расставь их в строке Е
`), cpp: run(S, `
  for (int i = 0; i < camera.count(); i++)
    Serial.printf("%d %.1f %.1f\\n", camera.id(i), camera.x(i) / 2 - 80, 240 - camera.y(i) / 2);
  // отсортируй шашки и расставь их в строке Е
`, MG + SH) },
    sol: { py: py(S, `
${st0}men = sorted(m for m in photo.markers() if m[0] < 27)
for i, (number, u, v, a) in enumerate(men):
    take(*to_mm(u, v))
    put(*cell(i, 6))
move_to(*HOME)
`), cpp: run(S, `
  float x, y;
  int last = 0;
  for (int place = 0; place < 4; place++) {
    int best = -1;                      // наименьший номер больше предыдущего
    for (int i = 0; i < camera.count(); i++)
      if (camera.id(i) > last && camera.id(i) < 27 && (best < 0 || camera.id(i) < camera.id(best))) best = i;
    last = camera.id(best);
    take(camera.x(best) / 2 - 80, 240 - camera.y(best) / 2);
    cell(place, 6, x, y);
    put(x, y);
  }
  moveTo(HOME_X, HOME_Y);
`, MG + SH) },
    judge(j) { const M = [...j.sim.men].sort((a, b) => a.id - b.id); M.forEach((m, i) => { j.crit('m' + i, `Метка ${m.id} в клетке ${cellName(i, 6)}`); j.end(() => j.set('m' + i, j.sim.in(m, i, 6), where(j, m))); }); homeCrit(j); } },
  { id: 'cambuf', t: 'Перестановка через отбой', lv: 5, limit: 60, ...BASE, cfg, scene: r => { const ids = []; while (ids.length < 5) { const v = 1 + Math.floor(r() * 26); if (!ids.includes(v)) ids.push(v); } const s = [...ids].sort((a, b) => a - b); while (s.filter((v, i) => v === ids[i]).length > 1) ids.sort(() => r() - 0.5); return { sheet: tilted(r), men: ids.map((id, i) => ({ n: i + 2, k: 3, c: ['yellow', 'blue', 'green', 'red', 'purple'][i], id, th: Math.floor(r() * 360) })) }; }, sk: ['Циклы перестановки', 'Проектный тур: столбец отбоя'], goal: 'Расставить пять шашек В2–В6 по возрастанию номеров не больше чем за семь переносов.',
    text: `<p>Пять шашек с метками стоят подряд в клетках В2–В6 в случайном порядке. Расставь их в тех же клетках: меньший номер — в В2.</p><p>Свободных клеток среди них нет, поэтому одну шашку на время уносят в отбой, например в А9 (столбец 9, строка 1). Остальные клетки поля занимать нельзя. Каждый захват шашки считается переносом, их должно быть не больше семи.</p>${ETZ}`,
    know: `<p>Перестановка распадается на циклы. Например, шашка с места 1 должна встать на место 3, с места 3 — на место 4, а с места 4 — на место 1.</p><p>Цикл из m шашек делается за m + 1 переносов: первую — в отбой, на освободившееся место — ту, которая должна там стоять, и так далее, последней возвращается шашка из отбоя.</p><p>Для пяти шашек хватает семи переносов: худший случай — цикл из двух и цикл из трёх.</p>`,
    hints: ['Составь список: какой номер сейчас на каждом месте. И второй, отсортированный: какой должен быть.', 'Найди место, где стоит не та шашка. Унеси её в отбой: место пустое.', 'Пока пустому месту нужна шашка с другого места — неси её. Когда нужна та, что в отбое, верни её.'],
    st: { py: py(S, `
${st0}now = []                       # номер шашки на каждом из пяти мест
for i in range(5):
    x, y = cell(2 + i, 3)
    for number, u, v, a in photo.markers():
        mx, my = to_mm(u, v)
        if abs(mx - x) + abs(my - y) < 12:
            now.append(number)
goal = sorted(now)
print(now, goal)
# переставь шашки
`), cpp: run(S, `
  int now[5], goal[5];         // номер шашки на каждом из пяти мест
  float x, y;
  for (int i = 0; i < 5; i++) {
    cell(2 + i, 3, x, y);
    for (int q = 0; q < camera.count(); q++)
      if (fabs(camera.x(q) / 2 - 80 - x) + fabs(240 - camera.y(q) / 2 - y) < 12) now[i] = camera.id(q);
    Serial.println(now[i]);
  }
  // заполни goal по возрастанию и переставь шашки
`, MG + SH) },
    sol: { py: py(S, `
${st0}now = []                       # номер шашки на каждом из пяти мест
for i in range(5):
    x, y = cell(2 + i, 3)
    for number, u, v, a in photo.markers():
        mx, my = to_mm(u, v)
        if abs(mx - x) + abs(my - y) < 12:
            now.append(number)
goal = sorted(now)

def carry(a, b):
    take(*a)
    put(*b)

for start in range(5):
    if now[start] == goal[start]:
        continue
    carry(cell(2 + start, 3), cell(9, 1))      # начало цикла: в отбой
    spare, now[start] = now[start], 0
    empty = start
    while goal[empty] != spare:
        src = now.index(goal[empty])
        carry(cell(2 + src, 3), cell(2 + empty, 3))
        now[empty], now[src] = now[src], 0
        empty = src
    carry(cell(9, 1), cell(2 + empty, 3))
    now[empty] = spare
move_to(*HOME)
`), cpp: run(S, `
  int now[5], goal[5];         // номер шашки на каждом из пяти мест
  float x, y;
  for (int i = 0; i < 5; i++) {
    cell(2 + i, 3, x, y);
    for (int q = 0; q < camera.count(); q++)
      if (fabs(camera.x(q) / 2 - 80 - x) + fabs(240 - camera.y(q) / 2 - y) < 12) now[i] = camera.id(q);
    goal[i] = now[i];
  }
  for (int i = 0; i < 5; i++)
    for (int q = 0; q < 4; q++)
      if (goal[q] > goal[q + 1]) { int t = goal[q]; goal[q] = goal[q + 1]; goal[q + 1] = t; }

  for (int start = 0; start < 5; start++) {
    if (now[start] == goal[start]) continue;
    carry(2 + start, 3, 9, 1);               // начало цикла: в отбой
    int spare = now[start], empty = start;
    now[start] = 0;
    while (goal[empty] != spare) {
      int src = 0;
      while (now[src] != goal[empty]) src++;
      carry(2 + src, 3, 2 + empty, 3);
      now[empty] = now[src];
      now[src] = 0;
      empty = src;
    }
    carry(9, 1, 2 + empty, 3);
    now[empty] = spare;
  }
  moveTo(HOME_X, HOME_Y);
`, MG + SH, `void carry(int n1, int k1, int n2, int k2) {
  float x, y;
  cell(n1, k1, x, y);
  take(x, y);
  cell(n2, k2, x, y);
  put(x, y);
}

`) },
    judge(j) { const M = [...j.sim.men].sort((a, b) => a.id - b.id); j.crit('s', 'Номера в В2–В6 идут по возрастанию', 5); j.crit('t', 'Не больше семи переносов'); let used = false; j.crit('b', 'Кроме отбоя, другие клетки не заняты'); j.on(() => { for (const m of j.sim.men) if (!m.held && m.moves && !used) { const c = j.sim.cell(m); if (!(c.n === 9 || c.k === 3 && c.n > 1 && c.n < 7)) used = true; } }); homeCrit(j); j.end(() => { const ok = M.filter((m, i) => j.sim.in(m, i + 2, 3)).length, n = j.sim.stat.lifts; j.part('s', n ? ok : 0, `на местах: ${ok} из 5`); j.set('t', n > 0 && n <= 7, `переносов: ${n}`); j.set('b', n > 0 && !used); }); } },
  { id: 'camturn', t: 'Поверни шашку', lv: 4, limit: 25, ...BASE, cfg, scene: r => ({ sheet: tilted(r), men: [{ n: 2 + Math.floor(r() * 5), k: 2 + Math.floor(r() * 4), c: 'yellow', id: 1 + Math.floor(r() * 26), th: (r() < 0.5 ? -1 : 1) * (25 + r() * 50) }] }), sk: ['Углы и системы координат', 'Проектный тур: поворот шашки, 11 класс'], goal: 'Повернуть шашку в той же клетке так, чтобы метка встала ровно по листу, с точностью 10°.',
    text: `<p>Одиннадцатиклассникам на финале нужно не только ставить шашку в клетку, но и поворачивать её на заданный угол.</p><p>Поворотом магнита управляет четвёртая серва на GP19: 90° — среднее положение, больше — против часовой стрелки. Возьми шашку, подними, поверни и поставь обратно в ту же клетку. Метка на ней должна смотреть туда же, куда метки листа.</p>${ETZ}`,
    know: `<p>В списке меток последнее число — угол в градусах, против часовой стрелки. У меток листа он равен повороту листа.</p><p>Шашка поднята и опущена в одной точке, поэтому плечо и локоть своего угла не меняют: поворачивает её только серва GP19.</p>${API}`,
    hints: ['Нужный поворот: угол листа минус угол шашки. От −75° до +75°, серве хватает.', 'Поставь серву на 90° до захвата, а поворачивай, когда шашка поднята.', 'Функции take() и put() подходят: между ними поверни серву и подожди 0,5 с.'],
    st: { py: py(S, `
wrist = make_servo(19)
angle(wrist, 90)

${st0}for number, u, v, a in photo.markers():
    print(number, a)
# возьми шашку, поверни и поставь обратно
`), cpp: run(S, `
  Servo wrist;
  wrist.attach(19, 500, 2500);
  angle(wrist, 90);
  for (int i = 0; i < camera.count(); i++) Serial.printf("%d %.1f\\n", camera.id(i), camera.angle(i));
  // возьми шашку, поверни и поставь обратно
`, MG + SH) },
    sol: { py: py(S, `
wrist = make_servo(19)
angle(wrist, 90)

${st0}for number, u, v, a in photo.markers():
    if number < 27:
        x, y = to_mm(u, v)
        take(x, y)
        angle(wrist, 90 + degrees(sheet[2]) - a)
        sleep_ms(500)
        put(x, y)
move_to(*HOME)
`), cpp: run(S, `
  Servo wrist;
  wrist.attach(19, 500, 2500);
  angle(wrist, 90);
  for (int i = 0; i < camera.count(); i++)
    if (camera.id(i) < 27) {
      float x = camera.x(i) / 2 - 80, y = 240 - camera.y(i) / 2;
      take(x, y);
      angle(wrist, 90 + sheetA * RAD_TO_DEG - camera.angle(i));
      delay(500);
      put(x, y);
    }
  moveTo(HOME_X, HOME_Y);
`, MG + SH) },
    judge(j) { const m = j.sim.men[0], [n, k] = [m.x0, m.y0], c0 = j.sim.cell(m), dev = () => { let d = (m.th - j.sim.sheet.a) * 180 / Math.PI % 360; return d > 180 ? d - 360 : d < -180 ? d + 360 : d; }, a0 = dev(); void n; void k; j.crit('a', 'Метка повёрнута по листу с точностью 10°', 2); j.crit('m', `Шашка осталась в клетке ${cellName(c0.n, c0.k)}`); homeCrit(j); j.end(() => { const d = dev(); j.set('a', !m.held && Math.abs(d) <= 10, `было ${a0.toFixed(0)}°, стало ${Math.round(d) || 0}°`); j.set('m', j.sim.stat.lifts > 0 && j.sim.in(m, c0.n, c0.k), where(j, m)); }); } },
];
