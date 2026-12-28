// Модуль 9. Маркер и порт А: по материалам проектного тура заключительного этапа 2026.
import { py } from './snips.js';
import { nums } from '../sim/judge.js';
import { armCfg, BASE, run, FIN, homeCrit } from './arm.js';
const pen = armCfg({ tool: 'pen' }), penCam = armCfg({ tool: 'pen', cam: true }), P = ['arm', 'ik', 'armgo'], G = [...P, 'pen'];
const DEG = 180 / Math.PI, dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const PEN = `<p>Вместо магнита стоит маркер. На высоте 0 он касается бумаги и рисует, выше 1 мм — нет.</p>`;
const along = (a, b, n) => Array.from({ length: n + 1 }, (_, i) => [a[0] + (b[0] - a[0]) * i / n, a[1] + (b[1] - a[1]) * i / n]);
const poly = (V, n = 50) => V.flatMap((v, i) => along(v, V[(i + 1) % V.length], n));
const cover = (S, L, tol) => { const Q = S.flat(); return L.filter(p => Q.some(q => Math.abs(q[0] - p[0]) < tol && dist(p, q) <= tol)).length / L.length; };
const near = (S, L) => { let s = 0, n = 0; for (let i = 0; i < S.length; i += Math.max(1, Math.floor(S.length / 60))) { s += Math.min(...L.map(p => dist(p, S[i]))); n++; } return s / n; }; // среднее расстояние линии до фигуры
const len = s => s.reduce((a, p, i) => i ? a + dist(p, s[i - 1]) : 0, 0);
const C = [120, 90], SQ = [[60, 30], [180, 30], [180, 150], [60, 150]], TR = [90, 210, 330].map(a => [120 + 60 * Math.cos(a / DEG), 90 + 60 * Math.sin(a / DEG)]), CI = Array.from({ length: 180 }, (_, i) => [120 + 60 * Math.cos(i / 90 * Math.PI), 90 + 60 * Math.sin(i / 90 * Math.PI)]);
const E24 = [10, 11, 12, 13, 15, 16, 18, 20, 22, 24, 27, 30, 33, 36, 39, 43, 47, 51, 56, 62, 68, 75, 82, 91];
const ohms = r => r >= 1000 ? `${String(+(r / 1000).toFixed(2)).replace('.', ',')} кОм` : `${r} Ом`;
const grid = (() => { const L = []; for (let i = 0; i <= 4; i++) L.push({ k: 'thin', a: [80 + 20 * i, 50], b: [80 + 20 * i, 130] }, { k: 'thin', a: [80, 50 + 20 * i], b: [160, 50 + 20 * i] }); 'ABCD'.split('').forEach((s, i) => L.push({ k: 'text', s, x: 90 + 20 * i, y: 42 }, { k: 'text', s: String(i + 1), x: 72, y: 60 + 20 * i })); return L; })();
export const M9 = [
  { id: 'penseg', t: 'Квадрат 120 мм', lv: 2, limit: 25, ...BASE, cfg: pen, scene: () => ({ blank: [] }), sk: ['Интерполяция траектории', 'Проектный тур: рисование'], goal: 'Нарисовать маркером квадрат со стороной 120 мм и центром в точке (120; 90).',
    text: `${PEN}<p>Углы квадрата: (60; 30), (180; 30), (180; 150) и (60; 150). Поднимай маркер, когда подъезжаешь к началу и возвращаешься домой: лишние линии портят бланк.</p>${FIN}`,
    know: `Подъехать нужно с поднятым маркером, опустить его, провести четыре стороны и снова поднять. На углах сделай короткую остановку: сервы отстают от команды, и без паузы угол скругляется.`,
    hints: ['Функция move_to() сама ждёт 0,2 с в конце пути.', 'Скорость 100–150 мм/с, третий аргумент move_to().'],
    st: { py: py(P, `
move_to(60, 30)
lift(0)
move_to(180, 30, 120)
# остальные стороны, поднять маркер, домой
`), cpp: run(P, `
  moveTo(60, 30);
  lift(0);
  moveTo(180, 30, 120);
  // остальные стороны, поднять маркер, домой
`) },
    sol: { py: py(P, `
move_to(60, 30)
lift(0)
for x, y in ((180, 30), (180, 150), (60, 150), (60, 30)):
    move_to(x, y, 120)
lift(10)
move_to(*HOME)
`), cpp: run(P, `
  moveTo(60, 30);
  lift(0);
  moveTo(180, 30, 120);
  moveTo(180, 150, 120);
  moveTo(60, 150, 120);
  moveTo(60, 30, 120);
  lift(10);
  moveTo(HOME_X, HOME_Y);
`) },
    judge(j) { const L = poly(SQ); j.crit('s', 'Все четыре стороны нарисованы', 2); j.crit('x', 'Лишних линий нет'); homeCrit(j); j.end(() => { const S = j.sim.strokes, c = cover(S, L, 4), Q = S.flat(), st = Q.filter(p => !L.some(q => dist(p, q) < 5)).length; j.set('s', c > 0.98, `нарисовано ${Math.round(c * 100)} % контура`); j.set('x', c > 0.5 && st < 8, st >= 8 ? 'есть линии вне контура' : ''); }); } },
  { id: 'penfigs', t: 'Квадрат, окружность, треугольник', lv: 4, limit: 60, ...BASE, cfg: pen, scene: () => ({ blank: [] }), exam: 'Финал, проектный тур', sk: ['Параметрическая запись окружности', 'Точность траектории'], goal: 'Нарисовать квадрат 120 мм, вписанную в него окружность с точкой в центре и вписанный в окружность равносторонний треугольник.',
    text: `${PEN}<p>Центр всех фигур — точка (120; 90). Одна вершина треугольника — вверху, в точке (120; 150). Между фигурами поднимай маркер.</p><p>Баллы, как на финале: квадрат — 1, окружность — 2 (без точки в центре или с разбросом радиуса больше 3 мм — 1), треугольник — 1. За точность: зазор между окружностью и сторонами до 5 мм — 2, между вершинами треугольника и окружностью до 5 мм — 3.</p>${FIN}`,
    know: `<p>Точки окружности: x = 120 + R·cos t, y = 90 + R·sin t, где t идёт от 0 до 2π. Здесь R = 60.</p><p>Вершины треугольника — те же формулы для углов 90°, 210° и 330°.</p>`,
    hints: ['Длина окружности 377 мм. При 120 мм/с это 3,1 с, или 157 точек через 20 мс.', 'Точка в центре: подъехать к (120; 90), опустить маркер и поднять.', 'Угол переводится в радианы: a · π / 180.'],
    st: { py: py(G, `
corners = [(60, 30), (180, 30), (180, 150), (60, 150)]
for i in range(4):
    segment(*corners[i - 1], *corners[i])
# окружность, точка в центре, треугольник
move_to(*HOME)
`), cpp: run(G, `
  segment(60, 30, 180, 30);
  segment(180, 30, 180, 150);
  segment(180, 150, 60, 150);
  segment(60, 150, 60, 30);
  // окружность, точка в центре, треугольник
  moveTo(HOME_X, HOME_Y);
`) },
    sol: { py: py([...G, 'circle'], `
def polygon(points):
    for i in range(len(points)):
        segment(*points[i - 1], *points[i])

polygon([(60, 30), (180, 30), (180, 150), (60, 150)])
circle(120, 90, 60)
move_to(120, 90)
lift(0)                       # точка в центре
lift(10)
polygon([(120 + 60 * cos(radians(a)), 90 + 60 * sin(radians(a))) for a in (90, 210, 330)])
move_to(*HOME)
`), cpp: run([...G, 'circle'], `
  segment(60, 30, 180, 30);
  segment(180, 30, 180, 150);
  segment(180, 150, 60, 150);
  segment(60, 150, 60, 30);
  circle(120, 90, 60);
  moveTo(120, 90);
  lift(0);                    // точка в центре
  lift(10);
  float x[3], y[3];
  for (int i = 0; i < 3; i++) {
    float a = (90 + 120 * i) * DEG_TO_RAD;
    x[i] = 120 + 60 * cos(a);
    y[i] = 90 + 60 * sin(a);
  }
  for (int i = 0; i < 3; i++) segment(x[i], y[i], x[(i + 1) % 3], y[(i + 1) % 3]);
  moveTo(HOME_X, HOME_Y);
`) },
    judge(j) { j.crit('q', 'Квадрат'); j.crit('c', 'Окружность с точкой в центре', 2); j.crit('t', 'Равносторонний треугольник'); j.crit('g', 'Зазор между окружностью и сторонами до 5 мм', 2); j.crit('v', 'Вершины треугольника не дальше 5 мм от окружности', 3); homeCrit(j); j.end(() => {
      const F = [poly(SQ), CI, poly(TR)], by = [[], [], []]; let dot = false; for (const s of j.sim.strokes) { if (len(s) < 4) { if (dist(s[0], C) < 6) dot = true; continue; } const d = F.map(L => near(s, L)), i = d.indexOf(Math.min(...d)); if (d[i] < 8) by[i].push(s); } const cv = by.map((S, i) => cover(S, F[i], 5)), K0 = by[1].flat(), box = i => { const v = K0.map(p => p[i]); return (Math.min(...v) + Math.max(...v)) / 2; }, O = [box(0), box(1)], rr = K0.map(p => dist(p, O)), R0 = Math.min(...rr), R1 = Math.max(...rr), okC = cv[1] > 0.97;
      j.set('q', cv[0] > 0.97, `нарисовано ${Math.round(cv[0] * 100)} %`); j.part('c', okC ? (dot && R1 - R0 <= 3 ? 2 : 1) : 0, okC ? `радиус от ${R0.toFixed(1)} до ${R1.toFixed(1)} мм${dot ? '' : ', точки в центре нет'}` : `нарисовано ${Math.round(cv[1] * 100)} %`); j.set('t', cv[2] > 0.97, `нарисовано ${Math.round(cv[2] * 100)} %`);
      const Q = by[0].flat(), K = by[1].flat(); let gap = 99; if (okC && cv[0] > 0.97) { gap = 0; for (const [i, s] of [[0, 1], [0, -1], [1, 1], [1, -1]]) { const e = Math.max(...K.map(p => p[i] * s)), w = Q.filter(p => Math.abs(p[i] - C[i] - 60 * s) < 8 && Math.abs(p[1 - i] - C[1 - i]) < 40).map(p => p[i] * s), m = w.reduce((a, b) => a + b, 0) / w.length; gap = Math.max(gap, Math.abs(e - m)); } } j.set('g', gap <= 5, gap < 99 ? `наибольший зазор ${gap.toFixed(1)} мм` : 'нужны обе фигуры'); const T = by[2].flat(); let vm = 99; if (okC && cv[2] > 0.97) vm = Math.max(...TR.map(v => { const p = T.reduce((a, b) => dist(b, v) < dist(a, v) ? b : a); return Math.min(...K.map(q => dist(p, q))); })); j.set('v', vm <= 5, vm < 99 ? `наибольшее расстояние ${vm.toFixed(1)} мм` : 'нужны обе фигуры');
    }); } },
  { id: 'penmid', t: 'Посередине между линиями', lv: 3, limit: 25, ...BASE, cfg: penCam, scene: r => { const a = 25 + r() * 50, b = a + 55 + r() * 75; return { blank: [{ k: 'line', a: [a, 5], b: [a, 175], w: 4 }, { k: 'line', a: [b, 5], b: [b, 175], w: 4 }], trim: 0.2, data: [a, b] }; }, exam: 'Финал, проектный тур', sk: ['Обработка изображения', 'Точность траектории'], goal: 'Найти на снимке две чёрные линии и нарисовать между ними отрезок 100 мм, параллельный им.',
    text: `${PEN}<p>Две линии идут вдоль оси Y, их положение случайно. Отрезок должен быть на равном расстоянии от обеих. Начни его, например, на Y = 40 и закончи на Y = 140.</p><p>Сервы в этом задании точнее обычного: ошибка в полградуса на дальнем краю даёт 3 мм, а здесь допуск всего 5 мм на разницу расстояний.</p><p>Баллы, как на финале: линия без разрывов — 1, концы одинаково удалены от линий (разница до 5 мм) — 2, отрезок прямой — 3, длина от 95 до 105 мм — 3.</p>${FIN}`,
    know: `Пройди по снимку вдоль оси X при постоянном Y и запиши все места, где темно. Линия шириной 4 мм даст несколько соседних точек. Среднее крайних точек — это середина между линиями.`,
    hints: ['Проверяй X от 5 до 230 с шагом 1 мм на Y = 90.', 'Середина: (первая тёмная + последняя тёмная) / 2.'],
    st: { py: py([...G, 'dark'], `
photo = camera.photo()
for x in range(5, 230, 5):
    if is_dark(photo, x, 90):
        print(x)
segment(120, 40, 120, 140)       # где на самом деле середина?
move_to(*HOME)
`), cpp: run([...G, 'dark'], `
  camera.photo();
  for (int x = 5; x < 230; x += 5)
    if (isDark(x, 90)) Serial.println(x);
  segment(120, 40, 120, 140);      // где на самом деле середина?
  moveTo(HOME_X, HOME_Y);
`) },
    sol: { py: py([...G, 'dark'], `
photo = camera.photo()
black = [x for x in range(5, 230) if is_dark(photo, x, 90)]
middle = (black[0] + black[-1]) / 2
segment(middle, 40, middle, 140)
move_to(*HOME)
`), cpp: run([...G, 'dark'], `
  int first = 0, last = 0;
  camera.photo();
  for (int x = 5; x < 230; x++)
    if (isDark(x, 90)) {
      if (!first) first = x;
      last = x;
    }
  float middle = (first + last) / 2.0;
  segment(middle, 40, middle, 140);
  moveTo(HOME_X, HOME_Y);
`) },
    judge(j) { const [a, b] = j.ses.scene.data; j.crit('n', 'Линия без разрывов'); j.crit('m', 'Концы одинаково удалены от линий: разница до 5 мм', 2); j.crit('p', 'Отклонение от прямой до 5 мм', 3); j.crit('l', 'Длина от 95 до 105 мм', 3); homeCrit(j); j.end(() => { const S = j.sim.strokes.filter(s => len(s) > 4), s = S.reduce((x, y) => !x || len(y) > len(x) ? y : x, null); if (!s) { for (const k of 'nmpl') j.fail(k, 'линии нет'); return; } const A = s[0], B = s[s.length - 1], L = dist(A, B), d = Math.max(...[A, B].map(p => Math.abs(Math.abs(p[0] - a) - Math.abs(b - p[0])))), dv = Math.max(...s.map(p => Math.abs((B[0] - A[0]) * (A[1] - p[1]) - (A[0] - p[0]) * (B[1] - A[1])) / (L || 1))); const mid = A[0] > a && A[0] < b; j.set('n', S.length === 1 && L > 20, S.length > 1 ? `линий: ${S.length}` : ''); j.set('m', mid && L > 20 && d <= 5, `разница ${d.toFixed(1)} мм`); j.set('p', L > 20 && dv <= 5, `отклонение ${dv.toFixed(1)} мм`); j.set('l', L >= 95 && L <= 105, `длина ${L.toFixed(1)} мм`); }); } },
  { id: 'penring', t: 'Кольцо и крест', lv: 4, limit: 40, ...BASE, cfg: penCam, scene: r => { const x = 65 + r() * 110, y = 68 + r() * 46; return { blank: [{ k: 'disc', x, y, r: 20 }, { k: 'ring', x, y, r: 50, w: 1 }], data: [x, y] }; }, exam: 'Финал, проектный тур', sk: ['Центр фигуры на изображении', 'Точность траектории'], goal: 'Найти чёрный круг, нарисовать окружность в белом кольце вокруг него и крест через его центр.',
    text: `${PEN}<p>На бланке в случайном месте чёрный круг диаметром 40 мм, вокруг него тонкая окружность диаметром 100 мм с тем же центром. Нарисуй:</p><ul><li>окружность в белом кольце, не задев ни круг, ни внешнюю окружность;</li><li>горизонтальный и вертикальный отрезки, которые проходят через круг и заканчиваются за его пределами.</li></ul><p>Баллы, как на финале: каждый отрезок (наклон до 15°) — 1, пересечение внутри круга — 2, линия не пересекла внешнюю окружность — 1, не задела круг — 1, замкнутая окружность — 3 (дуга от 270° — 2, от 180° — 1).</p>${FIN}`,
    know: `<p>Центр тяжести тёмных точек — это центр круга: сложи координаты всех тёмных точек и раздели на их число. Тонкая внешняя окружность не мешает: она расположена симметрично.</p><p>Посередине белого кольца радиус (20 + 50) / 2 = 35 мм.</p>`,
    hints: ['Проверяй точки бланка с шагом 3 мм: X от 5 до 235, Y от 10 до 170.', 'Отрезки: от центра по 27 мм в обе стороны.', 'Снимок делай до того, как рука выедет на бланк.'],
    st: { py: py([...G, 'circle', 'dark'], `
photo = camera.photo()
print(is_dark(photo, 120, 90))
xc, yc = 120, 90                 # найди настоящий центр
circle(xc, yc, 35)
# крест через центр
move_to(*HOME)
`), cpp: run([...G, 'circle', 'dark'], `
  camera.photo();
  Serial.println(isDark(120, 90));
  float xc = 120, yc = 90;       // найди настоящий центр
  circle(xc, yc, 35);
  // крест через центр
  moveTo(HOME_X, HOME_Y);
`) },
    sol: { py: py([...G, 'circle', 'dark'], `
photo = camera.photo()
sx = sy = n = 0
for x in range(5, 236, 3):
    for y in range(10, 171, 3):
        if is_dark(photo, x, y):
            sx += x
            sy += y
            n += 1
xc, yc = sx / n, sy / n
circle(xc, yc, 35)
segment(xc - 27, yc, xc + 27, yc)
segment(xc, yc - 27, xc, yc + 27)
move_to(*HOME)
`), cpp: run([...G, 'circle', 'dark'], `
  camera.photo();
  float sx = 0, sy = 0;
  int n = 0;
  for (int x = 5; x <= 235; x += 3)
    for (int y = 10; y <= 170; y += 3)
      if (isDark(x, y)) { sx += x; sy += y; n++; }
  float xc = sx / n, yc = sy / n;
  circle(xc, yc, 35);
  segment(xc - 27, yc, xc + 27, yc);
  segment(xc, yc - 27, xc, yc + 27);
  moveTo(HOME_X, HOME_Y);
`) },
    judge(j) { const O = j.ses.scene.data; j.crit('h', 'Горизонтальный отрезок проходит через круг'); j.crit('v', 'Вертикальный отрезок проходит через круг'); j.crit('x', 'Отрезки пересекаются внутри круга', 2); j.crit('o', 'Линия не пересекла внешнюю окружность'); j.crit('i', 'Линия не задела чёрный круг'); j.crit('a', 'Окружность замкнута', 3); j.end(() => {
      let H = null, V = null; const R = []; for (const s of j.sim.strokes) { const L = len(s), A = s[0], B = s[s.length - 1], D = dist(A, B); if (L < 8) continue; if (D > 0.93 * L) { const q = Math.abs(Math.atan2(B[1] - A[1], B[0] - A[0])) * DEG, th = Math.min(...s.map(p => dist(p, O))) < 20 && dist(A, O) > 20 && dist(B, O) > 20; if (th && (q < 15 || q > 165)) { H = [A, B]; continue; } if (th && Math.abs(q - 90) < 15) { V = [A, B]; continue; } } R.push(s); }
      j.set('h', !!H); j.set('v', !!V); let ok = false; if (H && V) { const [a, b] = H, [c, d] = V, m = (b[0] - a[0]) * (d[1] - c[1]) - (b[1] - a[1]) * (d[0] - c[0]), t = ((c[0] - a[0]) * (d[1] - c[1]) - (c[1] - a[1]) * (d[0] - c[0])) / m; ok = dist([a[0] + t * (b[0] - a[0]), a[1] + t * (b[1] - a[1])], O) < 20; } j.set('x', ok); const Q = R.flat(), r = Q.map(p => dist(p, O)), lo = Math.min(...r), hi = Math.max(...r), any = len(R[0] || []) > 20; j.set('o', any && hi < 49.5, any ? `наибольший радиус ${hi.toFixed(1)} мм` : 'линии нет'); j.set('i', any && lo > 20.5, any ? `наименьший радиус ${lo.toFixed(1)} мм` : 'линии нет'); const bins = new Set(Q.filter((p, i) => r[i] > 20.5 && r[i] < 49.5).map(p => Math.floor((Math.atan2(p[1] - O[1], p[0] - O[0]) + Math.PI) / (Math.PI / 60)))), g = bins.size * 3; j.part('a', g >= 354 ? 3 : g >= 270 ? 2 : g >= 180 ? 1 : 0, `дуга ${Math.min(360, g)}°`);
    }); } },
  { id: 'penmaze', t: 'Лабиринт 4 × 4', lv: 5, limit: 40, ...BASE, cfg: penCam, scene: r => { for (;;) { const W = new Set(); while (W.size < 4) { const q = Math.floor(r() * 16); if (q && q !== 15) W.add(q); } const ok = new Array(16).fill(false); for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) { const i = y * 4 + x; ok[i] = !W.has(i) && (!i || x > 0 && ok[i - 1] || y > 0 && ok[i - 4]); } if (ok[15] && !(ok[3] && ok[7] && ok[11])) return { blank: [...grid, ...[...W].map(i => ({ k: 'sq', x: 90 + 20 * (i % 4), y: 60 + 20 * Math.floor(i / 4), s: 20 }))], data: [...W] }; } }, exam: 'Финал, проектный тур', sk: ['Поиск пути', 'Обработка изображения'], goal: 'Найти на снимке стенки и провести маркером путь из клетки A1 в клетку D4, не отрывая его.',
    text: `${PEN}<p>Сетка 4 × 4, клетка 20 × 20 мм. Центр клетки A1 — точка (90; 60), столбцы A–D идут вправо, строки 1–4 — вверх. Четыре клетки закрашены: это стенки. Двигаться можно вправо, влево, вверх и вниз. Кратчайший путь всегда состоит из семи клеток.</p><p>Баллы, как на финале: 14 за полный путь, минус 2 за каждую клетку, которой не хватило до D4. Если линия задела стенку или вышла за сетку, дальше она не считается.</p>${FIN}`,
    know: `<p>Семь клеток из A1 в D4 — это три шага вправо и три вверх в каком-то порядке. Значит, достаточно идти только вправо и вверх.</p><p>Можно решить с конца: клетка подходит, если она свободна и из соседней справа или сверху можно дойти до D4.</p>`,
    hints: ['Стенка: тёмная точка в центре клетки.', 'Рекурсия: путь из (c, r) — это сама клетка плюс путь из (c + 1, r) или из (c, r + 1).', 'Маркер опусти один раз в A1 и подними в D4.'],
    st: { py: py([...P, 'dark'], `
photo = camera.photo()
for r in range(3, -1, -1):
    print(" ".join("#" if is_dark(photo, 90 + 20 * c, 60 + 20 * r) else "." for c in range(4)))
# найди путь и проведи его
`), cpp: run([...P, 'dark'], `
  camera.photo();
  for (int r = 3; r >= 0; r--) {
    for (int c = 0; c < 4; c++) Serial.print(isDark(90 + 20 * c, 60 + 20 * r) ? "# " : ". ");
    Serial.println();
  }
  // найди путь и проведи его
`) },
    sol: { py: py([...P, 'dark'], `
photo = camera.photo()

def path(c, r):
    """Список клеток от (c, r) до D4 или None."""
    if c > 3 or r > 3 or is_dark(photo, 90 + 20 * c, 60 + 20 * r):
        return None
    if c == 3 and r == 3:
        return [(3, 3)]
    rest = path(c + 1, r) or path(c, r + 1)
    return [(c, r)] + rest if rest else None

way = path(0, 0)
print(way)
move_to(90, 60)
lift(0)
for c, r in way[1:]:
    move_to(90 + 20 * c, 60 + 20 * r, 120)
lift(10)
move_to(*HOME)
`), cpp: run([...P, 'dark'], `
  camera.photo();
  // ok[c][r] — из клетки можно дойти до D4; считаем с конца
  for (int r = 3; r >= 0; r--)
    for (int c = 3; c >= 0; c--)
      ok[c][r] = !isDark(90 + 20 * c, 60 + 20 * r) && ((c == 3 && r == 3) || ok[c + 1][r] || ok[c][r + 1]);
  int c = 0, r = 0;
  moveTo(90, 60);
  lift(0);
  while (c < 3 || r < 3) {
    if (ok[c + 1][r]) c++;
    else r++;
    moveTo(90 + 20 * c, 60 + 20 * r, 120);
  }
  lift(10);
  moveTo(HOME_X, HOME_Y);
`, '', `bool ok[5][5];      // лишние строка и столбец всегда false

`) },
    judge(j) { const W = new Set(j.ses.scene.data); j.crit('p', 'Путь из A1 в D4', 14); homeCrit(j); j.end(() => { const s = j.sim.strokes.find(q => len(q) > 4) || j.sim.strokes[0]; const cellOf = p => { const c = Math.floor((p[0] - 80) / 20), r = Math.floor((p[1] - 50) / 20); return c < 0 || r < 0 || c > 3 || r > 3 ? -1 : r * 4 + c; }; if (!s || cellOf(s[0]) !== 0) return j.fail('p', s ? 'линия начинается не в A1' : 'линии нет'); const seen = new Set(); let why = ''; for (const p of s) { const c = cellOf(p); if (c < 0 || W.has(c)) { why = c < 0 ? 'линия вышла за сетку' : 'линия задела стенку'; break; } seen.add(c); } const D = new Array(16).fill(99); D[15] = 0; const q = [15]; while (q.length) { const i = q.shift(), x = i % 4, y = Math.floor(i / 4); for (const [a, b] of [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]]) { const k = b * 4 + a; if (a < 0 || b < 0 || a > 3 || b > 3 || W.has(k) || D[k] < 99) continue; D[k] = D[i] + 1; q.push(k); } } const N = Math.min(...[...seen].map(i => D[i])); j.part('p', Math.max(0, 14 - 2 * N), why || (N ? `до D4 не хватило клеток: ${N}` : 'линия дошла до D4')); }); } },
  { id: 'armohm', t: 'Сопротивление через порт А', lv: 3, limit: 6, ...BASE, cfg: armCfg(), scene: r => { const V = []; for (const k of [10, 100, 1000]) for (const e of E24) { const v = e * k; if (v >= 500 && v <= 47000) V.push(v); } const rx = V[Math.floor(r() * V.length)]; return { ohm: { rx, rk: 10000 }, data: rx }; }, exam: 'Финал, проектный тур', sk: ['Делитель напряжения', 'АЦП', 'Проектный тур: разъём А'], goal: 'Измерить сопротивление резистора, подключённого к порту А, и вывести номинал в омах.',
    text: `<p>Судья выдал резистор из ряда E24 от 500 Ом до 47 кОм. Он включён в делитель: от 3,3 В через известный резистор 10 кОм к выводу GP26, а от GP26 через неизвестный — на GND.</p><p>Выведи в консоль одно число — номинал в омах, например <code>4700</code>. На туре ответ отмечали маркером в клетках бланка.</p><p>Баллы, как на финале: ошибка до 10 % — 5, до 20 % — 3, до 30 % — 1. Ещё балл тренажёр даёт за точный номинал из ряда E24.</p>${FIN}`,
    know: `<p>Напряжение на GP26: U = 3,3 · Rx / (Rx + 10 000). Отсюда Rx = 10 000 · d / (1 − d), где d — доля: показание АЦП / 65535.</p><p>Ряд E24: 10 11 12 13 15 16 18 20 22 24 27 30 33 36 39 43 47 51 56 62 68 75 82 91. Номинал — число из ряда, умноженное на 10, 100 или 1000.</p>`,
    hints: ['Одно измерение шумит. Усредни хотя бы 200.', 'Ближайший номинал ищи по отношению, а не по разности: ошибка 100 Ом для 510 Ом велика, а для 47 кОм незаметна.', 'Отношение считай как большее, делённое на меньшее. Чем ближе к 1, тем лучше.'],
    st: { py: py([], `
port = ADC(26)
d = port.read_u16() / 65535        # доля от 3,3 В
print("доля", d)
# вычисли сопротивление и найди ближайший номинал E24
`), cpp: `void setup() {
  Serial.begin(115200);
  analogReadResolution(16);
  float d = analogRead(26) / 65535.0;      // доля от 3,3 В
  Serial.println(d, 4);
  // вычисли сопротивление и найди ближайший номинал E24
}

void loop() {
}
` },
    sol: { py: py([], `
E24 = [10, 11, 12, 13, 15, 16, 18, 20, 22, 24, 27, 30,
       33, 36, 39, 43, 47, 51, 56, 62, 68, 75, 82, 91]
port = ADC(26)
total = 0
for _ in range(500):
    total += port.read_u16()
d = total / 500 / 65535
r = 10000 * d / (1 - d)
best = min((max(r, e * k) / min(r, e * k), e * k) for e in E24 for k in (10, 100, 1000))
print(best[1])
`), cpp: `const int E24[] = {10, 11, 12, 13, 15, 16, 18, 20, 22, 24, 27, 30,
                   33, 36, 39, 43, 47, 51, 56, 62, 68, 75, 82, 91};

void setup() {
  Serial.begin(115200);
  analogReadResolution(16);
  float total = 0;
  for (int i = 0; i < 500; i++) total += analogRead(26);
  float d = total / 500 / 65535;
  float r = 10000 * d / (1 - d);
  long best = 0;
  float error = 1000;
  for (int e : E24)
    for (long k = 10; k <= 1000; k *= 10) {
      float q = r > e * k ? r / (e * k) : e * k / r;
      if (q < error) { error = q; best = e * k; }
    }
  Serial.println(best);
}

void loop() {
}
` },
    judge(j) { const R = j.ses.scene.data; j.crit('e', 'Сопротивление определено с ошибкой до 10 %', 5); j.crit('n', 'Назван точный номинал E24'); j.end(() => { const v = nums(j.ses.text).pop(), e = v === undefined ? 9 : Math.abs(v - R) / R; j.part('e', e <= 0.1 ? 5 : e <= 0.2 ? 3 : e <= 0.3 ? 1 : 0, v === undefined ? 'в консоли нет числа' : `ответ ${v} Ом, на самом деле ${ohms(R)}`); j.set('n', e < 0.001); }); } },
];
