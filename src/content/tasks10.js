// Модуль 10. Тренировочные туры: большие задачи с жеребьёвкой. Условия придуманы для тренажёра по образцу регионального этапа.
import { py } from './snips.js';
import { TOUR } from './fields.js';
import { inRect } from './tasks5.js';
import { run, ENC, US, SV, LD, mv, free, shuffle, hitsRect, sum } from './tasks6.js';
const own = `<p class="note">Задача придумана для тренажёра по образцу регионального этапа. На олимпиаде условие будет другим, но умения нужны те же. Пройди её в разделе <a href="#exam">«Зачёт»</a>: с таймером и жеребьёвкой.</p>`;
const row = (a, b) => `<tr><td>${a}</td><td>${b}</td></tr>`;
const line1 = j => (j.screen()[0] || '').trim().replace(/\s+/g, ' ');
const PRESS = 1000;
// критерий с пояснением, которое нужно только при ошибке
const put = (j, id, ok, why) => j.set(id, ok, ok ? '' : why);
// робот ждал кнопку и потом поехал
const startCrit = (j, pts = 2) => { let early = false, went = false; j.crit('s', 'Старт только после кнопки SB1', pts); j.press(PRESS, 1, 200); j.on(t => { if (!j.still()) { if (t < PRESS) early = true; else went = true; } }); j.end(() => put(j, 's', went && !early, early ? 'робот поехал до кнопки' : went ? '' : 'робот не поехал')); };
const FIN = [2050, 600, 300, 300];
const LOOKP = `def look():
    """0 — пусто, 1 — кубик, 2 — башенка."""
    if sharp_cm() < 32:
        return 2
    return 1 if distance_med() < 32 else 0
`, LOOKC = `// 0 — пусто, 1 — кубик, 2 — башенка
int look() {
  if (sharpCm() < 32) return 2;
  return distanceMed() < 32 ? 1 : 0;
}

`, SHOWP = `def show(text):
    oled.fill(0)
    oled.text(text, 0, 0)
    oled.show()
`, SHOWC = `void show(const String &text) {
  display.clearDisplay();
  display.setCursor(0, 0);
  display.print(text);
  display.display();
}

`;
const G = ['btn', 'rgb', 'mot', 'enc', 'go', 'line', 'follow', 'cross', 'us', 'sharp', 'oled'], GS = ['btn', 'mot', 'enc', 'go', 'line', 'follow', 'cross', 'us', 'sharp', 'oled', 'servo', 'grip'], GC = ['btn', 'mot', 'enc', 'go', 'line', 'follow', 'cross', 'us', 'oled'];
const B1 = '  pinMode(SB1, INPUT);\n', OL = '  displayBegin();\n';
// перекрытые кварталы: оба прямых пути закрыты, но объезд есть
const cityScene = r => { const E = []; for (let y = 0; y < 3; y++) for (let x = 0; x < 4; x++) { if (x < 3) E.push([x, y, x + 1, y]); if (y < 2) E.push([x, y, x, y + 1]); } const K = e => e.join(); for (;;) { const cut = shuffle(r, E.length).slice(0, 4).map(i => E[i]), S = new Set(cut.map(K)), open = (a, b, c, d) => !S.has(K([Math.min(a, c), Math.min(b, d), Math.max(a, c), Math.max(b, d)])); const L1 = [[0, 2, 1, 2], [1, 2, 2, 2], [2, 2, 3, 2], [3, 2, 3, 1], [3, 1, 3, 0]].every(e => open(...e)), L2 = [[0, 2, 0, 1], [0, 1, 0, 0], [0, 0, 1, 0], [1, 0, 2, 0], [2, 0, 3, 0]].every(e => open(...e)); if (L1 || L2) continue; const seen = new Set(['0,2']), q = [[0, 2]]; while (q.length) { const [x, y] = q.shift(); for (const [a, b] of [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]]) if (a >= 0 && b >= 0 && a < 4 && b < 3 && !seen.has(`${a},${b}`) && open(x, y, a, b)) { seen.add(`${a},${b}`); q.push([a, b]); } } if (!seen.has('3,0')) continue; const { X, Y } = TOUR.city; return { objs: cut.map(([a, b, c, d]) => ({ type: 'box', w: 100, h: 100, z: 80, m: 0.4, x: (X[a] + X[c]) / 2, y: (Y[b] + Y[d]) / 2, color: '#e07b2f' })) }; } };
export const M10 = [
  { id: 'green', t: 'Теплица', lv: 3, limit: 180, big: true, field: 'greenhouse', start: { x: 200, y: 750, th: 0 }, exam: 'Тренировочный тур, 9 класс', sk: ['1.1 Линия', '1.3 Поперечные линии', '1.6 Поворот', '1.10 ИК и УЗ датчики', 'Массивы', 'Дисплей'], goal: 'Объехать четыре ряда грядок, показать, что растёт слева и справа, и в конце вывести итог.',
    scene: r => { let k; do k = Array.from({ length: 8 }, () => Math.floor(r() * 3)); while (k.filter(v => v).length < 3 || k.filter(v => !v).length < 1); const objs = []; k.forEach((n, i) => { if (n) objs.push({ type: 'cube', n, x: TOUR.beds[i >> 1] + (r() - 0.5) * 16, y: (i % 2 ? 1050 : 450) + (r() - 0.5) * 16, th: (r() - 0.5) * 16, color: n === 1 ? '#4aa564' : '#2f7d46' }); }); return { objs, data: k }; },
    text: `<ol><li>По кнопке SB1 робот выезжает из «СТАРТА» по линии.</li><li>У каждого из четырёх рядов он останавливается на поперечной линии и осматривает две грядки: слева и справа по ходу. На грядке может быть пусто, росток (кубик) или куст (башенка из двух кубиков).</li><li>Результат ряда — в первой строке экрана: два числа через пробел, левая грядка и правая. 0 — пусто, 1 — росток, 2 — куст. Пример: <code>0 2</code>. Робот стоит на поперечной линии ряда с этой надписью не меньше секунды. Если надпись менялась, засчитывается последняя.</li><li>В зоне «ФИНИШ» робот останавливается и показывает итог: в первой строке число ростков и число кустов, например <code>3 2</code>. Светодиодов горит столько, сколько пустых грядок.</li></ol><p>Растения задевать нельзя. Время — 180 секунд.</p>${sum}${row('Старт по кнопке', 2)}${row('Ряды 1–4', '3 × 4')}${row('Растения на местах', 4)}${row('Остановка на финише', 3)}${row('Итог на экране', 5)}${row('Пустые грядки на светодиодах', 3)}</table>${own}`,
    know: `<p>От оси колёс до середины грядки 300 мм. HC-SR04 стоит на 44 мм впереди оси, поэтому растение он видит примерно в 24 см. Пустая грядка — это больше 32 см или нет эха.</p><p>Sharp смотрит на высоте 60 мм: кубик высотой 40 мм он не видит, башенку видит.</p>`,
    hints: ['Один ряд — это функция: повернуть налево, измерить, повернуть на 180°, измерить, повернуть вперёд, показать, подождать.', 'Все восемь значений складывай в массив: по нему в конце считается итог.', 'До финиша после четвёртого ряда ещё одна поперечная линия.'],
    st: { py: py(G, `
${LOOKP}
${SHOWP}
beds = []                     # что растёт на грядках

wait_button(sb1)
next_cross()
turn(-90)
beds.append(look())           # грядка слева
print(beds)
# осмотри правую грядку, покажи результат и поезжай дальше
`), cpp: run(G, `${B1}  waitButton(SB1);
  nextCross();
  turn(-90);
  beds[0] = look();           // грядка слева
  Serial.println(beds[0]);
  // осмотри правую грядку, покажи результат и поезжай дальше
`, ENC + US + LD + OL, `int beds[8];                  // что растёт на грядках

${LOOKC}${SHOWC}`) },
    sol: { py: py(G, `
${LOOKP}
${SHOWP}
beds = []                     # что растёт на грядках

def inspect():
    """Стоим на поперечной линии ряда, смотрим вдоль дороги."""
    turn(-90, 45)
    left = look()
    turn(180, 45)
    right = look()
    turn(-90, 45)
    beds.extend([left, right])
    show("%d %d" % (left, right))
    sleep_ms(1200)

wait_button(sb1)
for i in range(4):
    next_cross(50)
    inspect()
next_cross(50)
show("%d %d" % (beds.count(1), beds.count(2)))
show_count(beds.count(0))
`), cpp: run(G, `${B1}  waitButton(SB1);
  for (int i = 0; i < 4; i++) {
    nextCross(50);
    inspect(i);
  }
  nextCross(50);
  show(String(count(1)) + " " + String(count(2)));
  showCount(count(0));
`, ENC + US + LD + OL, `int beds[8];                  // что растёт на грядках

${LOOKC}${SHOWC}// стоим на поперечной линии ряда, смотрим вдоль дороги
void inspect(int i) {
  turn(-90, 45);
  beds[2 * i] = look();
  turn(180, 45);
  beds[2 * i + 1] = look();
  turn(-90, 45);
  show(String(beds[2 * i]) + " " + String(beds[2 * i + 1]));
  delay(1200);
}

int count(int kind) {
  int n = 0;
  for (int b : beds) if (b == kind) n++;
  return n;
}

`) },
    judge(j) { const K = j.ses.scene.data; startCrit(j); TOUR.beds.forEach((x, i) => j.crit('r' + i, `Ряд ${i + 1}: на экране содержимое двух грядок`, 3)); j.crit('m', 'Растения на местах', 4); j.crit('f', 'Робот остановился в зоне «ФИНИШ»', 3); j.crit('e', 'Итог: число ростков и кустов', 5); j.crit('l', 'Светодиодов горит столько, сколько пустых грядок', 3); const last = ['', '', '', '']; let cur = '', held = 0, fin = 0; const right = i => last[i] === `${K[2 * i]} ${K[2 * i + 1]}`; // ответ ряда — последняя надпись, простоявшая секунду
      j.on(() => { const P = j.sim.phys, i = TOUR.beds.findIndex(x => Math.abs(P.x - x) < 90), at = i >= 0 && Math.abs(P.y - 750) < 90; TOUR.beds.forEach((x, k) => { if (k !== i && last[k] && right(k)) j.pass('r' + k); }); if (!j.still()) { fin = held = 0; return; } if (at) { const t = line1(j); held = t && t === cur ? held + 1 : 0; cur = t; if (held >= 95) last[i] = t; } if (hitsRect(j, ...FIN) && ++fin === 250) j.finish(); });
      j.end(() => { let nx = 0; for (let i = 0; i < 4; i++) if (right(i)) { nx++; j.pass('r' + i); } else j.fail('r' + i, last[i] ? `на экране «${last[i]}», верно «${K[2 * i]} ${K[2 * i + 1]}»` : 'робот не остановился или экран пуст'); const at = hitsRect(j, ...FIN) && j.still(), cnt = v => K.filter(q => q === v).length, n = Array.from({ length: 8 }, (_, i) => j.led(i)).filter(c => c !== 'off').length, moved = j.sim.objs.filter(o => mv(o) > 8).length; put(j, 'f', at); put(j, 'm', nx + (at ? 1 : 0) > 0 && !moved, moved ? `сдвинуто: ${moved}` : ''); const s = line1(j); put(j, 'e', at && s === `${cnt(1)} ${cnt(2)}`, at ? `на экране «${s}», верно «${cnt(1)} ${cnt(2)}»` : 'робот не на финише'); put(j, 'l', at && n === cnt(0), at ? `горит ${n}, пустых ${cnt(0)}` : 'робот не на финише'); }); } },
  { id: 'sorter', t: 'Сортировочная', lv: 4, limit: 240, big: true, field: 'sorting', cfg: { grip: 'p' }, start: { x: 200, y: 750, th: 0 }, exam: 'Тренировочный тур, 9–11 класс', sk: ['1.1 Линия', 'Сервопривод', '1.10 ИК и УЗ датчики', 'Навигация на известном поле', 'Дисплей'], goal: 'Развезти три груза по складам: низкие — на склад 1, высокие — на склад 2.',
    scene: r => { let k; do k = [0, 1, 2].map(() => 1 + Math.floor(r() * 2)); while (k[0] === k[1] && k[1] === k[2]); return { objs: k.map((n, i) => ({ type: 'cube', n, x: TOUR.src[i] + (r() - 0.5) * 8, y: 270, th: (r() - 0.5) * 8, color: n === 1 ? '#3f8fd2' : '#d24b3a' })), data: k }; },
    text: `<ol><li>По кнопке SB1 робот выезжает из «СТАРТА».</li><li>На площадках А, Б и В стоят грузы: низкие (один кубик) и высокие (башенка из двух). Какие где — решает жребий.</li><li>Низкие грузы отвези на синий склад 1, высокие — на красный склад 2. Груз засчитан, если он касается своего склада, а робот его не держит.</li><li>Остановись в зоне «ФИНИШ». В первой строке экрана — высота грузов А, Б, В в кубиках через пробел, например <code>1 2 2</code>.</li></ol><p>Время — 240 секунд.</p>${sum}${row('Старт по кнопке', 2)}${row('Грузы на своих складах', '6 × 3')}${row('Остановка на финише', 4)}${row('Высоты на экране', 5)}</table>${own}`,
    know: `<p>На одном складе могут оказаться два груза. Второй сдвинет первый глубже, места хватит.</p><p>Высокий груз может помешать рамке. Подъедь вплотную, пока корпус не коснётся груза, и только потом опускай рамку.</p><p>Перекрёстки по порядку от «СТАРТА»: А, Б, В. Склад 1 — под перекрёстком А, склад 2 — под В.</p>`,
    hints: ['Напиши функцию drive_to(номер перекрёстка): она помнит, где робот сейчас и куда смотрит.', 'Измеряй высоту, пока до груза больше 10 см: слишком близко Sharp ошибается.', 'После разгрузки отъедь назад с поднятой рамкой и только потом разворачивайся.'],
    st: { py: py(GS, `
${SHOWP}
kinds = []                    # высота грузов А, Б, В

release()
wait_button(sb1)
next_cross()                  # перекрёсток А
turn(-90)
# измерь высоту груза, захвати его и отвези на нужный склад
`), cpp: run(GS, `${B1}  release();
  waitButton(SB1);
  nextCross();                // перекрёсток А
  turn(-90);
  // измерь высоту груза, захвати его и отвези на нужный склад
`, ENC + US + SV + OL, `int kinds[3];                 // высота грузов А, Б, В

${SHOWC}`) },
    sol: { py: py(GS, `
${SHOWP}
kinds = []                    # высота грузов А, Б, В
place = -1                    # перекрёсток: 0 — А, 1 — Б, 2 — В
head = 0                      # куда смотрим: 0 вправо, 90 вниз, 180 влево, 270 вверх

def face(angle):
    global head
    d = (angle - head + 180) % 360 - 180
    if d:
        turn(d, 40)
    head = angle

def drive_to(goal):
    global place
    if goal != place:
        face(0 if goal > place else 180)
        for _ in range(abs(goal - place)):
            next_cross(50)
        place = goal

def follow_mm(mm, power=45):
    reset_ticks()
    while (ticks[0] + ticks[1]) / 2 < mm * TICKS_MM:
        line_step(power)
    drive(0, 0)
    sleep_ms(150)

def load():
    """Стоим на перекрёстке лицом к площадке. Возвращает высоту груза."""
    follow_mm(220)
    kind = 2 if sharp_cm() < 32 else 1
    while distance_med(3) > 2.9:
        go(max(8, min(120, distance_med(3) * 10 - 50)), 25)
    go(28, 20)                # прижимаемся к грузу
    grab()
    return kind

release()
wait_button(sb1)
for i in range(3):
    drive_to(i)
    face(270)
    kinds.append(load())
    face(90)
    next_cross(45)            # обратно на главную линию
    drive_to(0 if kinds[i] == 1 else 2)
    face(90)
    follow_mm(330)
    release()
    go(-150)
    face(270)
    next_cross(45)
drive_to(3)
show("%d %d %d" % tuple(kinds))
`), cpp: run(GS, `${B1}  release();
  waitButton(SB1);
  for (int i = 0; i < 3; i++) {
    driveTo(i);
    face(270);
    kinds[i] = load();
    face(90);
    nextCross(45);            // обратно на главную линию
    driveTo(kinds[i] == 1 ? 0 : 2);
    face(90);
    followMm(330);
    release();
    go(-150);
    face(270);
    nextCross(45);
  }
  driveTo(3);
  show(String(kinds[0]) + " " + String(kinds[1]) + " " + String(kinds[2]));
`, ENC + US + SV + OL, `int kinds[3];                 // высота грузов А, Б, В
int place = -1;               // перекрёсток: 0 — А, 1 — Б, 2 — В
int head = 0;                 // куда смотрим: 0 вправо, 90 вниз, 180 влево, 270 вверх

${SHOWC}void face(int angle) {
  int d = (angle - head + 540) % 360 - 180;
  if (d) turn(d, 40);
  head = angle;
}

void driveTo(int goal) {
  if (goal == place) return;
  face(goal > place ? 0 : 180);
  for (int i = 0; i < abs(goal - place); i++) nextCross(50);
  place = goal;
}

void followMm(float mm, float power = 45) {
  resetTicks();
  while ((ticksL + ticksR) / 2 < mm * TICKS_MM) lineStep(power);
  drive(0, 0);
  delay(150);
}

// стоим на перекрёстке лицом к площадке; возвращает высоту груза
int load() {
  followMm(220);
  int kind = sharpCm() < 32 ? 2 : 1;
  while (distanceMed() > 2.9) go(constrain(distanceMed() * 10 - 50, 8.0f, 120.0f), 25);
  go(28, 20);                 // прижимаемся к грузу
  grab();
  return kind;
}

`) },
    judge(j) { const K = j.ses.scene.data, Z = [[450, 1130, 300, 300], [1250, 1130, 300, 300]]; startCrit(j); 'АБВ'.split('').forEach((s, i) => j.crit('g' + i, `Груз ${s} на складе ${K[i]}`, 6)); j.crit('f', 'Робот остановился в зоне «ФИНИШ»', 4); j.crit('e', 'На экране высоты трёх грузов', 5); let fin = 0; j.on(() => { if (j.still() && hitsRect(j, ...FIN)) { if (++fin === 250) j.finish(); } else fin = 0; });
      j.end(() => { let n = 0; j.sim.objs.forEach((o, i) => { const at = q => inRect(o, ...Z[q - 1], false), ok = at(K[i]) && free(j, o); if (ok) n++; put(j, 'g' + i, ok, mv(o) < 20 ? 'не перевезён' : at(3 - K[i]) ? `стоит на складе ${3 - K[i]}` : ok ? '' : `в точке (${Math.round(o.x)}; ${Math.round(o.y)})`); }); const at = n > 0 && j.still() && hitsRect(j, ...FIN), s = line1(j); put(j, 'f', at, n ? '' : 'засчитывается, если перевезён хотя бы один груз'); put(j, 'e', at && s === K.join(' '), at ? `на экране «${s}», верно «${K.join(' ')}»` : 'робот не на финише'); }); } },
  { id: 'streets', t: 'Перекрытые улицы', lv: 5, limit: 180, big: true, field: 'streets', start: { x: TOUR.city.X[0], y: TOUR.city.Y[2], th: -90 }, scene: cityScene, exam: 'Тренировочный тур, 10–11 класс', sk: ['Поиск в ширину', 'Навигация на известном поле', '1.3 Поперечные линии', '1.10 Расстояние', 'Массивы'], goal: 'Доехать по улицам от «ДОМА» до «БАШНИ» и вернуться, объезжая перекрытые кварталы.',
    text: `<ol><li>Улицы — сетка 4 × 3 перекрёстка, между соседними 450 мм. Робот стоит на перекрёстке «ДОМ», смотрит вверх и ждёт SB1.</li><li>Четыре квартала перекрыты: посередине стоит оранжевый блок. Какие — решает жребий. Объезд всегда есть.</li><li>Доедь до перекрёстка «БАШНЯ», остановись не меньше чем на секунду и покажи в первой строке экрана, сколько кварталов проехал.</li><li>Вернись на перекрёсток «ДОМ» и остановись.</li></ol><p>Блоки задевать нельзя. Время — 180 секунд.</p>${sum}${row('Старт по кнопке', 2)}${row('Остановка у «БАШНИ»', 9)}${row('Число кварталов на экране', 4)}${row('Возвращение', 9)}${row('Ни один блок не сдвинут', 5)}</table>${own}`,
    know: `<p>Храни карту: какие кварталы точно перекрыты. На каждом перекрёстке найди кратчайший путь по известной карте, повернись к следующему кварталу и проверь его дальномером. Если перекрыт — запиши и ищи путь заново.</p><p>Поиск в ширину удобно пускать <b>от цели</b>: тогда для каждого перекрёстка сразу известен следующий шаг.</p><p>От оси колёс до блока 175 мм, датчик увидит его примерно в 13 см.</p>`,
    hints: ['Перекрёсток — пара (столбец, строка). Направления: вправо (1, 0), вниз (0, 1), влево (−1, 0), вверх (0, −1).', 'Квартал — пара перекрёстков. Чтобы (a, b) и (b, a) были одним кварталом, ставь меньший первым.', 'Обратно едешь с готовой картой, но непроверенные кварталы всё равно проверяй.'],
    st: { py: py(GC, `
${SHOWP}
DIRS = [(1, 0), (0, 1), (-1, 0), (0, -1)]     # вправо, вниз, влево, вверх
blocked = set()               # перекрытые кварталы
pos, head = (0, 2), 3         # стоим у «ДОМА», смотрим вверх

wait_button(sb1)
print("впереди", distance_med(), "см")
# найди путь и поезжай
`), cpp: run(GC, `${B1}  waitButton(SB1);
  Serial.println(distanceMed());
  // найди путь и поезжай
`, ENC + US + OL, `const int DX[] = {1, 0, -1, 0}, DY[] = {0, 1, 0, -1};     // вправо, вниз, влево, вверх
bool blocked[4][3][4];        // [столбец][строка][направление] — квартал перекрыт
int x = 0, y = 2, head = 3;   // стоим у «ДОМА», смотрим вверх

${SHOWC}`) },
    sol: { py: py(GC, `
${SHOWP}
DIRS = [(1, 0), (0, 1), (-1, 0), (0, -1)]     # вправо, вниз, влево, вверх
blocked = set()               # перекрытые кварталы
pos, head = (0, 2), 3         # стоим у «ДОМА», смотрим вверх
passed = 0

def block(a, b):
    """Один и тот же квартал с обеих сторон."""
    return (min(a, b), max(a, b))

def next_step(goal):
    """Поиск в ширину от цели: куда ехать из pos."""
    step = {goal: None}
    queue = [goal]
    for p in queue:
        for dx, dy in DIRS:
            q = (p[0] + dx, p[1] + dy)
            if 0 <= q[0] < 4 and 0 <= q[1] < 3 and q not in step and block(p, q) not in blocked:
                step[q] = p
                queue.append(q)
    return step[pos]

def travel(goal):
    global pos, head, passed
    while pos != goal:
        q = next_step(goal)
        d = DIRS.index((q[0] - pos[0], q[1] - pos[1]))
        quarter = (d - head + 1) % 4 - 1          # -1, 0, 1 или 2 четверти оборота
        if quarter:
            turn(90 * quarter, 45)
        head = d
        if distance_med() < 22:
            blocked.add(block(pos, q))
            continue
        next_cross(50)
        pos = q
        passed += 1

wait_button(sb1)
travel((3, 0))
show(str(passed))
sleep_ms(1300)
travel((0, 2))
`), cpp: run(GC, `${B1}  waitButton(SB1);
  travel(3, 0);
  show(String(passed));
  delay(1300);
  travel(0, 2);
`, ENC + US + OL, `const int DX[] = {1, 0, -1, 0}, DY[] = {0, 1, 0, -1};     // вправо, вниз, влево, вверх
bool blocked[4][3][4];        // [столбец][строка][направление] — квартал перекрыт
int x = 0, y = 2, head = 3;   // стоим у «ДОМА», смотрим вверх
int passed = 0;

${SHOWC}bool inside(int a, int b) { return a >= 0 && a < 4 && b >= 0 && b < 3; }

// поиск в ширину от цели: в какую сторону ехать из (x, y)
int nextStep(int gx, int gy) {
  int way[4][3], qx[12], qy[12], n = 1;
  for (int i = 0; i < 4; i++) for (int k = 0; k < 3; k++) way[i][k] = -1;
  qx[0] = gx;
  qy[0] = gy;
  way[gx][gy] = 4;
  for (int i = 0; i < n; i++)
    for (int d = 0; d < 4; d++) {
      int a = qx[i] + DX[d], b = qy[i] + DY[d];
      if (!inside(a, b) || way[a][b] >= 0 || blocked[qx[i]][qy[i]][d]) continue;
      way[a][b] = (d + 2) % 4;                    // обратно, к цели
      qx[n] = a;
      qy[n++] = b;
    }
  return way[x][y];
}

void travel(int gx, int gy) {
  while (x != gx || y != gy) {
    int d = nextStep(gx, gy), quarter = (d - head + 5) % 4 - 1;   // -1, 0, 1 или 2 четверти оборота
    if (quarter) turn(90 * quarter, 45);
    head = d;
    if (distanceMed() < 22) {
      blocked[x][y][d] = blocked[x + DX[d]][y + DY[d]][(d + 2) % 4] = true;
      continue;
    }
    nextCross(50);
    x += DX[d];
    y += DY[d];
    passed++;
  }
}

`) },
    judge(j) { const { X, Y } = TOUR.city; startCrit(j); j.crit('b', 'Робот остановился у «БАШНИ» не меньше чем на секунду', 9); j.crit('n', 'На экране число проеханных кварталов', 4); j.crit('h', 'Робот вернулся к «ДОМУ» и остановился', 9); j.crit('m', 'Ни один блок не сдвинут', 5); let node = '0,2', n = 0, st = 0, said = '', want = 0, back = 0; j.on(() => { const P = j.sim.phys; for (let a = 0; a < 4; a++) for (let b = 0; b < 3; b++) if (Math.hypot(P.x - X[a], P.y - Y[b]) < 70 && node !== `${a},${b}`) { node = `${a},${b}`; if (j.c('b').state === null) n++; } if (!j.still()) { st = back = 0; return; } if (node === '3,0' && Math.hypot(P.x - X[3], P.y - Y[0]) < 90) { if (++st >= 95 && j.c('b').state === null) { j.pass('b'); want = n; } if (st >= 95 && line1(j)) said = line1(j); } if (j.c('b').state && node === '0,2' && Math.hypot(P.x - X[0], P.y - Y[2]) < 90 && ++back === 100) { j.pass('h'); j.finish(); } });
      j.end(() => { const [a, b] = node.split(',').map(Number), got = j.c('b').state; if (!got) j.fail('b', `последний перекрёсток: столбец ${a + 1}, строка ${b + 1}`); if (!j.c('h').state) put(j, 'h', !!got && j.still() && node === '0,2' && Math.hypot(j.sim.phys.x - X[0], j.sim.phys.y - Y[2]) < 90, got ? 'робот не стоит на перекрёстке «ДОМ»' : 'сначала нужно доехать до «БАШНИ»'); put(j, 'n', !!got && said === String(want), got ? `на экране «${said}», верно ${want}` : ''); const moved = j.sim.objs.filter(o => mv(o) > 5).length; put(j, 'm', n > 0 && !moved, moved ? `сдвинуто: ${moved}` : ''); }); } },
];
