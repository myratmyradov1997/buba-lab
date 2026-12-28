// Модуль 7. Манипулятор: сервы, прямая и обратная задачи, перенос шашек, цикл работы устройства.
import { py } from './snips.js';
import { fk, cellName } from '../sim/arm.js';
import { nums } from '../sim/judge.js';
import { armCfg, BASE, run, MG, ETZ, homeCrit, calm, where } from './arm.js';
const cfg = armCfg(), A = ['arm', 'ik', 'armgo', 'mag'];
const GEO = `<p>Рука — два звена по 160 мм. Ось плеча стоит в точке X = 112, Y = 290. Координаты те же, что на операционном поле: начало в центре метки 27, X идёт вдоль длинной стороны листа, Y — к основанию руки.</p>`;
export const M7 = [
  { id: 'armservo', t: 'Три сервы', lv: 1, limit: 10, ...BASE, cfg, sk: ['Сервопривод и ШИМ', 'Проектный тур: приводы'], goal: 'Поставить плечо и локоть на 90°, опустить магнит до 10 мм, затем вернуть руку в исходное положение.',
    text: `<p>Рука управляется тремя сервами: плечо на GP16, локоть на GP17, подъём на GP18. Угол задаёт длина импульса: 500 мкс — 0°, 2500 мкс — 180°.</p><p>Высота магнита над полем — угол подъёма, делённый на 3. При 120° это 40 мм.</p><p>Повернись, опусти магнит, подержи положение полсекунды. Потом подними магнит обратно на 40 мм и сложи руку: плечо 45°, локоть 160°.</p>${ETZ}`,
    know: `Серва не поворачивается мгновенно: на 60° нужно около 0,2 с. После команды подожди, иначе следующая отменит предыдущую.`,
    hints: ['Чтобы опустить магнит до 10 мм, поставь подъём на 30°.', 'Сначала поворот, потом спуск. Обратно: сначала подъём, потом поворот.'],
    st: { py: py(['arm'], `
angle(shoulder, 90)
sleep_ms(500)
# теперь локоть, подъём и возврат
`), cpp: run(['arm'], `
  angle(shoulder, 90);
  delay(500);
  // теперь локоть, подъём и возврат
`) },
    sol: { py: py(['arm'], `
angle(shoulder, 90)
angle(elbow, 90)
sleep_ms(600)
angle(lifter, 30)
sleep_ms(1100)
angle(lifter, 120)
sleep_ms(500)
angle(shoulder, 45)
angle(elbow, 160)
sleep_ms(700)
`), cpp: run(['arm'], `
  angle(shoulder, 90);
  angle(elbow, 90);
  delay(600);
  angle(lifter, 30);
  delay(1100);
  angle(lifter, 120);
  delay(500);
  angle(shoulder, 45);
  angle(elbow, 160);
  delay(700);
`) },
    judge(j) { j.crit('a', 'Плечо и локоть на 90°, магнит на высоте 10 мм, полсекунды'); j.crit('u', 'Магнит поднят обратно на 40 мм'); homeCrit(j); let q = 0, best = 0; const J = j.sim.j; j.on(() => { if (Math.abs(J[0].ang - 90) < 1.5 && Math.abs(J[1].ang - 90) < 1.5 && Math.abs(j.sim.tz - 10) < 1) { if (++q === 45) j.pass('a'); best = Math.max(best, q); } else q = 0; }); j.end(() => { if (j.c('a').state === null) j.fail('a', best ? `продержалось ${best * 10} мс` : `сейчас плечо ${J[0].ang.toFixed(0)}°, локоть ${J[1].ang.toFixed(0)}°, высота ${j.sim.tz.toFixed(0)} мм`); j.set('u', best > 0 && Math.abs(j.sim.tz - 40) < 2, `высота ${j.sim.tz.toFixed(0)} мм`); }); } },
  { id: 'armfk', t: 'Где инструмент?', lv: 2, limit: 12, ...BASE, cfg, sk: ['Кинематика', 'Тригонометрия'], goal: 'По углам серв вычислить координаты магнита.',
    text: `<p>Судья трижды присылает в консоль два числа: угол плеча и угол локтя в градусах. Ответь двумя числами: X и Y магнита в миллиметрах, с одним знаком после запятой. Руку двигать не нужно.</p>${GEO}<p>При 135° плечо смотрит прямо на лист, то есть вдоль −Y. При меньшем угле оно повёрнуто в сторону −X, при большем — в сторону +X. Угол локтя прибавляется к направлению плеча.</p>`,
    know: `<p>Это прямая задача кинематики. Направление первого звена: a = плечо − 135. Направление второго: b = a + локоть.</p><p>X = 112 + 160·sin a + 160·sin b<br>Y = 290 − 160·cos a − 160·cos b</p><p>sin и cos принимают радианы: в Python есть <code>radians()</code>, в Arduino — константа <code>DEG_TO_RAD</code>.</p>`,
    hints: ['Проверь себя: при углах 135 и 0 рука вытянута, ответ 112.0 и −30.0.', 'Читать нужно в цикле: судья пришлёт три пары.'],
    st: { py: py([], `
BASE_X, BASE_Y, L = 112, 290, 160

while True:
    s1, s2 = map(float, input().split())
    a = radians(s1 - 135)
    x = BASE_X + L * sin(a)      # пока только первое звено
    y = BASE_Y - L * cos(a)
    print(f"{x:.1f} {y:.1f}")
`), cpp: `const float BASE_X = 112, BASE_Y = 290, L = 160;

void setup() {
  Serial.begin(115200);
}

void loop() {
  if (!Serial.available()) return;
  float s1 = Serial.parseFloat(), s2 = Serial.parseFloat();
  Serial.readStringUntil('\\n');      // остаток строки
  float a = (s1 - 135) * DEG_TO_RAD;
  float x = BASE_X + L * sin(a);      // пока только первое звено
  float y = BASE_Y - L * cos(a);
  Serial.print(x, 1);
  Serial.print(" ");
  Serial.println(y, 1);
}
` },
    sol: { py: py([], `
BASE_X, BASE_Y, L = 112, 290, 160

while True:
    s1, s2 = map(float, input().split())
    a = radians(s1 - 135)
    b = a + radians(s2)
    x = BASE_X + L * sin(a) + L * sin(b)
    y = BASE_Y - L * cos(a) - L * cos(b)
    print(f"{x:.1f} {y:.1f}")
`), cpp: `const float BASE_X = 112, BASE_Y = 290, L = 160;

void setup() {
  Serial.begin(115200);
}

void loop() {
  if (!Serial.available()) return;
  float s1 = Serial.parseFloat(), s2 = Serial.parseFloat();
  Serial.readStringUntil('\\n');      // остаток строки
  float a = (s1 - 135) * DEG_TO_RAD;
  float b = a + s2 * DEG_TO_RAD;
  float x = BASE_X + L * sin(a) + L * sin(b);
  float y = BASE_Y - L * cos(a) - L * cos(b);
  Serial.print(x, 1);
  Serial.print(" ");
  Serial.println(y, 1);
}
` },
    judge(j) { const Q = [0, 1, 2].map(() => [40 + Math.floor(j.rnd() * 100), 30 + Math.floor(j.rnd() * 110)]); Q.forEach(([a, b], i) => { j.crit('p' + i, `Плечо ${a}°, локоть ${b}°`); let from = 0; j.at(600 + i * 2000, () => { from = j.ses.text.length; }); j.send(600 + i * 2000, `${a} ${b}`); j.at(2400 + i * 2000, () => { const v = nums(j.ses.text.slice(from)).slice(-2), [x, y] = fk(a, b).t; j.set('p' + i, v.length === 2 && Math.abs(v[0] - x) < 1 && Math.abs(v[1] - y) < 1, v.length === 2 ? `ответ ${v[0]} и ${v[1]}, верно ${x.toFixed(1)} и ${y.toFixed(1)}` : 'нет ответа'); if (i === 2) j.finish(); }); }); } },
  { id: 'armik', t: 'Навести на клетку', lv: 3, limit: 14, ...BASE, cfg, sk: ['Обратная задача кинематики', 'Проектный тур: координаты клеток'], goal: 'Навести магнит на центр каждой клетки, которую назовёт судья.',
    text: `<p>Судья трижды присылает два числа: столбец n и строку k (А — это 1, Б — 2, …, Е — 6). Центр клетки: X = 28·n, Y = 28·k. На каждую клетку три секунды, точность 4 мм. Опускать магнит не нужно.</p>${GEO}`,
    know: `<p>Обратная задача: известна точка, нужны углы. Пусть d — расстояние от оси плеча до точки. По теореме косинусов угол сгиба локтя:</p><p>cos β = (d² − 160² − 160²) / (2 · 160 · 160)</p><p>Звенья равны, поэтому плечо смотрит левее направления на цель ровно на β / 2.</p><p>Направление на цель: atan2(dx, dy), где dx = X − 112, dy = 290 − Y.</p>`,
    hints: ['Угол сервы плеча: направление − β / 2 + 135 градусов. Угол локтя равен β.', 'acos и atan2 возвращают радианы.', 'Проверь на клетке Г4 (4 4): dx = 0, d = 178, β ≈ 112,4°, плечо ≈ 78,8°.'],
    st: { py: py(['arm'], `
BASE_X, BASE_Y, L = 112, 290, 160

def joints(x, y):
    """Углы серв плеча и локтя для точки (x, y)."""
    dx, dy = x - BASE_X, BASE_Y - y
    d = sqrt(dx * dx + dy * dy)
    return 90, 90        # здесь нужна теорема косинусов

while True:
    n, k = map(int, input().split())
    a, b = joints(28 * n, 28 * k)
    print(a, b)
    angle(shoulder, a)
    angle(elbow, b)
`), cpp: run(['arm'], ``, '', `const float BASE_X = 112, BASE_Y = 290, L = 160;

// углы серв плеча и локтя для точки (x, y)
void joints(float x, float y, float &a, float &b) {
  float dx = x - BASE_X, dy = BASE_Y - y;
  float d = sqrt(dx * dx + dy * dy);
  a = 90;               // здесь нужна теорема косинусов
  b = 90;
}

`).replace('void loop() {\n}', `void loop() {
  if (!Serial.available()) return;
  int n = Serial.parseInt(), k = Serial.parseInt();
  Serial.readStringUntil('\\n');      // остаток строки
  float a, b;
  joints(28 * n, 28 * k, a, b);
  angle(shoulder, a);
  angle(elbow, b);
}`) },
    sol: { py: py(['arm', 'ik'], `
while True:
    n, k = map(int, input().split())
    a, b = joints(28 * n, 28 * k)
    angle(shoulder, a)
    angle(elbow, b)
`), cpp: run(['arm', 'ik'], '').replace('void loop() {\n}', `void loop() {
  if (!Serial.available()) return;
  int n = Serial.parseInt(), k = Serial.parseInt();
  Serial.readStringUntil('\\n');      // остаток строки
  float a, b;
  joints(28 * n, 28 * k, a, b);
  angle(shoulder, a);
  angle(elbow, b);
}`) },
    judge(j) { const Q = [[Math.floor(j.rnd() * 3), 1 + Math.floor(j.rnd() * 2)], [6 + Math.floor(j.rnd() * 3), 4 + Math.floor(j.rnd() * 3)], [3 + Math.floor(j.rnd() * 3), 1 + Math.floor(j.rnd() * 6)]]; Q.forEach(([n, k], i) => { j.crit('p' + i, `Магнит над клеткой ${cellName(n, k)} (${n} ${k})`); j.send(500 + i * 3000, `${n} ${k}`); j.at(3400 + i * 3000, () => { const [x, y] = j.sim.tl, d = Math.hypot(x - 28 * n, y - 28 * k); j.set('p' + i, d < 4 && j.sim.still, `магнит в точке ${x.toFixed(0)}; ${y.toFixed(0)}, до центра ${d.toFixed(1)} мм`); if (i === 2) j.finish(); }); }); } },
  { id: 'armpick', t: 'Возьми и поставь', lv: 2, limit: 25, ...BASE, cfg, scene: () => ({ men: [{ n: 3, k: 2, c: 'red' }, { n: 4, k: 3, c: 'blue' }, { n: 5, k: 4, c: 'yellow' }] }), sk: ['Электромагнит', 'Порядок операций', 'Проектный тур: перенос шашки'], goal: 'Перенести красную шашку из клетки Б3 в Д6, не сдвинув остальные, и вернуться в зону размещения.',
    text: `<p>Внутри шашки стальная шайба, поэтому её берёт электромагнит на GP21: 1 — включён, 0 — выключен. Шашка высотой 5 мм, магнит должен коснуться её сверху, то есть опуститься до 5 мм.</p><p>Функции движения уже есть: <code>move_to(x, y)</code> ведёт руку по прямой, <code>lift(z)</code> меняет высоту. Напиши порядок действий. На прямой дороге стоят две чужие шашки.</p><p>Шашка установлена, если её центр не дальше 10 мм от центра клетки.</p>${ETZ}`,
    know: `Удерживаемая шашка висит под магнитом: если магнит на высоте z, её низ на z − 5. Чтобы пройти над чужой шашкой, нужно z больше 10. Возьми с запасом: 25 мм.`,
    hints: ['Порядок: к шашке, вниз до 5, включить магнит, вверх, к цели, вниз до 5, выключить, вверх, домой.', 'Б3 — это 28 · 3 и 28 · 2, Д6 — 28 · 6 и 28 · 5.', 'После включения и выключения магнита подожди 50–100 мс.'],
    st: { py: py(['arm', 'ik', 'armgo'], `
magnet = Pin(21, Pin.OUT, value=0)

move_to(28 * 3, 28 * 2)
lift(5)
magnet.on()
# что дальше?
`), cpp: run(['arm', 'ik', 'armgo'], `
  pinMode(21, OUTPUT);
  moveTo(28 * 3, 28 * 2);
  lift(5);
  digitalWrite(21, HIGH);
  // что дальше?
`) },
    sol: { py: py(A, `
take(28 * 3, 28 * 2)
put(28 * 6, 28 * 5)
move_to(*HOME)
`), cpp: run(A, `
  take(28 * 3, 28 * 2);
  put(28 * 6, 28 * 5);
  moveTo(HOME_X, HOME_Y);
`, MG) },
    judge(j) { const [m, ...o] = j.sim.men; j.crit('m', 'Красная шашка стоит в клетке Д6', 2); calm(j, o); homeCrit(j); j.end(() => j.set('m', j.sim.in(m, 6, 5) && m.z < 1, where(j, m))); } },
  { id: 'armline', t: 'По прямой и без рывков', lv: 3, limit: 20, ...BASE, cfg, scene: () => ({ men: [{ n: 0, k: 1, c: 'green' }] }), sk: ['Интерполяция траектории', 'Скорость рабочего органа'], goal: 'Перенести шашку из А0 в А8 по прямой со скоростью от 100 до 400 мм/с.',
    text: `<p>Если сразу дать сервам конечные углы, магнит полетит по дуге и на полной скорости. Настоящее устройство стоит на полигоне свободно, и от такого рывка оно сдвинется.</p><p>Раздели путь на маленькие отрезки: каждые 20 мс решай обратную задачу для следующей точки прямой. Отклонение от прямой — не больше 4 мм.</p>${ETZ}`,
    know: `Путь 224 мм при скорости 200 мм/с займёт 1,12 с. Это 56 точек через 20 мс. Точка номер i: x = x0 + (x1 − x0) · i / 56.`,
    hints: ['Число точек: путь / скорость / 0,02.', 'Ниже 100 мм/с двигаться нельзя: ЕТЗ требует не меньше 100 мм/с, по этой скорости считают время на задачи.'],
    st: { py: py(['arm', 'ik'], `
magnet = Pin(21, Pin.OUT, value=0)

def jump(x, y):
    a, b = joints(x, y)
    angle(shoulder, a)
    angle(elbow, b)
    sleep_ms(900)

def height(z):
    angle(lifter, z * 3)
    sleep_ms(500)

jump(0, 28)
height(5)
magnet.on()
sleep_ms(80)
height(25)
jump(224, 28)          # быстро и по дуге: замени на движение по прямой
height(5)
magnet.off()
sleep_ms(80)
height(25)
jump(102, 235)
`), cpp: run(['arm', 'ik'], `
  pinMode(21, OUTPUT);
  jump(0, 28);
  height(5);
  digitalWrite(21, HIGH);
  delay(80);
  height(25);
  jump(224, 28);         // быстро и по дуге: замени на движение по прямой
  height(5);
  digitalWrite(21, LOW);
  delay(80);
  height(25);
  jump(102, 235);
`, '', `void jump(float x, float y) {
  float a, b;
  joints(x, y, a, b);
  angle(shoulder, a);
  angle(elbow, b);
  delay(900);
}

void height(float z) {
  angle(lifter, z * 3);
  delay(500);
}

`) },
    sol: { py: py(A, `
take(0, 28)
move_to(224, 28, 200)
put(224, 28)
move_to(*HOME)
`), cpp: run(A, `
  take(0, 28);
  moveTo(224, 28, 200);
  put(224, 28);
  moveTo(HOME_X, HOME_Y);
`, MG) },
    judge(j) { const m = j.sim.men[0]; j.crit('m', 'Шашка стоит в клетке А8'); j.crit('l', 'Путь прямой: отклонение не больше 4 мм'); j.crit('v', 'Скорость от 100 до 400 мм/с'); homeCrit(j); let dev = 0, mx = 0, H = [], t0 = 0, t1 = 0; j.on(t => { const s = j.sim, [x, y] = s.tl; H.push([x, y]); if (H.length > 11) H.shift(); if (!s.held) { if (!t1) H = [[x, y]]; return; } if (x > 6 && x < 218) dev = Math.max(dev, Math.abs(y - 28)); if (!t0 && x > 6) t0 = t; if (!t1 && x > 218) t1 = t; const a = H[0], k = H.length - 1; if (k > 5 && !t1) mx = Math.max(mx, Math.hypot(x - a[0], y - a[1]) / k * 100); }); j.end(() => { const av = t1 > t0 ? 212 / (t1 - t0) * 1000 : 0; j.set('m', j.sim.in(m, 8, 1), where(j, m)); j.set('l', t1 > 0 && dev <= 4, t1 ? `отклонение ${dev.toFixed(1)} мм` : 'шашка не доехала'); j.set('v', av >= 100 && mx <= 400, t1 ? `средняя ${Math.round(av)}, наибольшая ${Math.round(mx)} мм/с` : ''); }); } },
  { id: 'armtower', t: 'Башня из четырёх', lv: 3, limit: 45, ...BASE, cfg, scene: () => ({ men: [0, 1, 2, 3].map(n => ({ n, k: 1, c: ['red', 'yellow', 'green', 'blue'][n] })) }), sk: ['Циклы', 'Проектный тур: стопка шашек'], goal: 'Сложить четыре шашки из А0–А3 в стопку на клетке Г6.',
    text: `<p>Ставить шашки друг на друга нужно на заключительном этапе. Стопка бывает высотой до пяти шашек.</p><p>Каждая следующая шашка ложится на 5 мм выше предыдущей. Если опустить магнит слишком низко, серва упрётся, а если отпустить шашку высоко, она упадёт и отскочит.</p>${ETZ}`,
    know: `Магнит держит шашку за верх. Чтобы поставить шашку номер i (считая с нуля) на стопку, верх шашки должен быть на высоте 5·(i + 1).`,
    hints: ['Функция put принимает третий аргумент — высоту верха шашки.', 'Для четвёртой шашки высота 20 мм, над стопкой магнит проходит на 25 мм.'],
    st: { py: py(A, `
for i in range(4):
    take(28 * i, 28)
    put(28 * 6, 28 * 4)       # высота каждый раз одна и та же
move_to(*HOME)
`), cpp: run(A, `
  for (int i = 0; i < 4; i++) {
    take(28 * i, 28);
    put(28 * 6, 28 * 4);      // высота каждый раз одна и та же
  }
  moveTo(HOME_X, HOME_Y);
`, MG) },
    sol: { py: py(A, `
for i in range(4):
    take(28 * i, 28)
    put(28 * 6, 28 * 4, 5 * (i + 1))
move_to(*HOME)
`), cpp: run(A, `
  for (int i = 0; i < 4; i++) {
    take(28 * i, 28);
    put(28 * 6, 28 * 4, 5 * (i + 1));
  }
  moveTo(HOME_X, HOME_Y);
`, MG) },
    judge(j) { j.crit('s', 'Четыре шашки стоят стопкой на клетке Г6', 4); homeCrit(j); j.crit('p', 'Серва подъёма не упиралась в стопку'); j.end(() => { const ok = j.sim.men.filter(m => j.sim.in(m, 6, 4)), lv = new Set(ok.map(m => Math.round(m.z / 5))).size; j.part('s', lv, `в стопке ${lv}`); j.set('p', j.sim.stat.lifts > 3 && !(j.sim.stat.press > 20), j.sim.stat.press > 20 ? 'магнит давил на стопку' : ''); }); } },
  { id: 'armcycle', t: 'Цикл работы устройства', lv: 4, limit: 40, ...BASE, cfg, scene: r => ({ men: [{ n: 0, k: 2, c: 'purple' }], data: 1 + Math.floor(r() * 6) }), sk: ['Проектный тур: интерфейс и индикация', 'Кнопки, экран, светодиоды'], goal: 'Выбрать номер задачи кнопкой SB2, зажечь красный индикатор, по SB1 выполнить задачу и погасить индикатор.',
    text: `<p>Так устройство работает на туре:</p><ol><li>Участник нажимает SB2 столько раз, какой номер задачи ему нужен, от 1 до 6. Номер виден в первой строке экрана.</li><li>Если SB2 не нажимали 1,5 секунды, номер принят: загорается красный индикатор — светодиод 0.</li><li>На поле ставят шашки. Рука не двигается.</li><li>По кнопке SB1 устройство работает само.</li><li>Рука вернулась в зону размещения — красный индикатор гаснет.</li></ol><p>В этой тренировке задача № k — перенести шашку из Б0 в столбец 4 строки k.</p>${ETZ}`,
    know: `Одно нажатие — это переход с 0 на 1. Контакты дребезжат: после каждого изменения подожди 20–30 мс. Время последнего нажатия запоминай через <code>ticks_ms()</code> или <code>millis()</code>.`,
    hints: ['Первый цикл: считать нажатия, пока не пройдёт 1500 мс после последнего. Пока нажатий не было, ждать.', 'Красный индикатор: leds[0] = (60, 0, 0) и leds.write().', 'Второй цикл: ждать SB1. Затем take, put, домой и погасить светодиод.'],
    st: { py: py([...A, 'btn', 'rgb'], `
from ssd1306 import SSD1306_I2C
oled = SSD1306_I2C(128, 64, I2C(0, sda=Pin(4), scl=Pin(5), freq=400000))

def show(text):
    oled.fill(0)
    oled.text(text, 0, 0)
    oled.show()

number = 0
wait_button(sb2)
number += 1
show(str(number))
# считай нажатия, пока не пройдёт 1,5 с без новых
`), cpp: run([...A, 'btn', 'rgb'], `
  leds.begin();
  Wire.setSDA(4);
  Wire.setSCL(5);
  display.begin(SSD1306_SWITCHCAPVCC, 0x3C);
  int number = 0;
  waitButton(SB2);
  number++;
  show(number);
  // считай нажатия, пока не пройдёт 1,5 с без новых
`, MG + '  pinMode(SB1, INPUT);\n  pinMode(SB2, INPUT);\n', `#include <Wire.h>
#include <Adafruit_SSD1306.h>
Adafruit_SSD1306 display(128, 64, &Wire);

void show(int number) {
  display.clearDisplay();
  display.setTextColor(SSD1306_WHITE);
  display.setCursor(0, 0);
  display.print(number);
  display.display();
}

`) },
    sol: { py: py([...A, 'btn', 'rgb'], `
from ssd1306 import SSD1306_I2C
oled = SSD1306_I2C(128, 64, I2C(0, sda=Pin(4), scl=Pin(5), freq=400000))

def show(text):
    oled.fill(0)
    oled.text(text, 0, 0)
    oled.show()

number = 0
last = ticks_ms()
while number == 0 or ticks_diff(ticks_ms(), last) < 1500:
    if sb2.value():
        wait_button(sb2)
        number = number % 6 + 1
        show(str(number))
        last = ticks_ms()

leds[0] = (60, 0, 0)          # устройство готово и работает само
leds.write()
wait_button(sb1)
take(0, 28 * 2)
put(28 * 4, 28 * number)
move_to(*HOME)
fill((0, 0, 0))
`), cpp: run([...A, 'btn', 'rgb'], `
  leds.begin();
  Wire.setSDA(4);
  Wire.setSCL(5);
  display.begin(SSD1306_SWITCHCAPVCC, 0x3C);
  int number = 0;
  unsigned long last = millis();
  while (number == 0 || millis() - last < 1500) {
    if (digitalRead(SB2)) {
      waitButton(SB2);
      number = number % 6 + 1;
      show(number);
      last = millis();
    }
  }
  leds.setPixelColor(0, 60, 0, 0);     // устройство готово и работает само
  leds.show();
  waitButton(SB1);
  take(0, 28 * 2);
  put(28 * 4, 28 * number);
  moveTo(HOME_X, HOME_Y);
  fillAll(0, 0, 0);
`, MG + '  pinMode(SB1, INPUT);\n  pinMode(SB2, INPUT);\n', `#include <Wire.h>
#include <Adafruit_SSD1306.h>
Adafruit_SSD1306 display(128, 64, &Wire);

void show(int number) {
  display.clearDisplay();
  display.setTextColor(SSD1306_WHITE);
  display.setCursor(0, 0);
  display.print(number);
  display.display();
}

`) },
    judge(j) {
      const N = j.ses.scene.data, m = j.sim.men[0], T = Array.from({ length: N }, (_, i) => 700 + i * 600 + (i && i === N - 1 ? 800 : 0)), S = T[N - 1] + 4100; // перед последним нажатием пауза 1,4 с: номер ещё не принят
      j.crit('n', `На экране номер ${N}`); j.crit('r', 'Красный индикатор загорелся до старта и погас в конце'); j.crit('w', 'До кнопки SB1 рука не двигалась'); j.crit('m', `Шашка стоит в клетке ${cellName(4, N)}`, 2); homeCrit(j); T.forEach(t => j.press(t, 2, 180)); let on = false, early = false, dark = false; j.at(S - 100, () => { j.set('n', (j.screen()[0] || '').trim().replace(/\D/g, '') === String(N), `на экране «${(j.screen()[0] || '').trim()}»`); on = j.led(0) === 'red'; early = !!j.sim.stat.lifts || Math.hypot(j.sim.tl[0] - 102, j.sim.tl[1] - 235) > 15; j.set('w', !early); }); j.press(S, 1, 200); j.on(t => { if (t > S + 400 && !j.sim.home && j.led(0) !== 'red') dark = true; });
      j.end(() => { j.set('m', !early && j.sim.in(m, 4, N) && m.n !== 0 && j.sim.stat.lifts > 0, where(j, m)); j.set('r', on && !dark && j.led(0) !== 'red', !on ? 'перед стартом не горел' : dark ? 'погас во время работы' : j.led(0) === 'red' ? 'после финиша ещё горит' : ''); }); } },
];
