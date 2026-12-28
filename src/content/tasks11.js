// Модуль 11. Найди ошибку: рабочие программы, в которых испорчено одно место.
import { py } from './snips.js';
import { M1 } from './tasks1.js'; import { M2 } from './tasks2.js'; import { M3, pose } from './tasks3.js'; import { M4 } from './tasks4.js'; import { run, ENC, SV, LD } from './tasks6.js';
const OLD = [...M1, ...M2, ...M3, ...M4], from = id => { const { field, start, scene, objs, cfg, limit, noise, mu, slip, judge } = OLD.find(t => t.id === id), o = { field, start, scene, objs, cfg, limit, noise, mu, slip, judge }; for (const k in o) if (o[k] === undefined) delete o[k]; return o; };
// портим решение: каждая пара [как правильно, как в заготовке] должна встретиться ровно один раз
const spoil = (s, pairs) => { for (const [a, b] of pairs) { if (s.split(a).length !== 2) throw new Error('tasks11: не найдено место «' + a + '»'); s = s.replace(a, () => b); } return s; };
const bug = (p, pp, c, cp) => ({ sol: { py: p, cpp: c }, st: { py: spoil(p, pp), cpp: spoil(c, cp) } });
const ONE = `<p class="note">Программа почти рабочая, ошибка в одном месте. Комментарии верные. Сначала запусти и посмотри, что происходит, потом ищи причину. <a href="#ref/errors">Как искать ошибку</a></p>`;
export const M11 = [
  { id: 'bugloop', t: 'Мигнул один раз', lv: 1, limit: 9, field: 'desk', start: { x: 600, y: 450, th: -90 }, sk: ['Циклы'], goal: 'Светодиод HL8 должен мигнуть пять раз, а мигает один.', text: `<p>По замыслу HL8 загорается на 400 мс и гаснет на 400 мс, и так пять раз. Найди, почему выходит иначе, и исправь.</p>${ONE}`,
    know: `<p>В Python повторяются только строки с отступом под <code>for</code>. В C++ повторяется то, что в фигурных скобках. Без скобок повторяется одна команда.</p>`, hints: ['Пройди программу кнопкой «Шаг». Какие строки выполняются пять раз?', 'Python: сравни отступы строк под for. C++: найди, где кончается тело цикла.'], after: 'Команда «погасить» стояла вне цикла. Светодиод пять раз подряд зажигали, хотя он уже горел, и только один раз погасили.',
    ...bug(py([], `
leds = NeoPixel(Pin(22), 8)

for i in range(5):
    leds[0] = (40, 0, 0)      # зажечь
    leds.write()
    sleep_ms(400)
    leds[0] = (0, 0, 0)       # погасить
    leds.write()
    sleep_ms(400)
`), [['    leds[0] = (0, 0, 0)       # погасить\n    leds.write()\n    sleep_ms(400)', 'leds[0] = (0, 0, 0)           # погасить\nleds.write()\nsleep_ms(400)']], `#include <Adafruit_NeoPixel.h>
Adafruit_NeoPixel leds(8, 22, NEO_GRB + NEO_KHZ800);

void light(int red) {
  leds.setPixelColor(0, red, 0, 0);
  leds.show();
  delay(400);
}

void setup() {
  leds.begin();
  for (int i = 0; i < 5; i++) {
    light(40);                // зажечь
    light(0);                 // погасить
  }
}

void loop() {
}
`, [['i++) {\n    light(40);                // зажечь\n    light(0);                 // погасить\n  }', 'i++)\n    light(40);                // зажечь\n    light(0);                 // погасить']]),
    judge(j) { j.crit('n', 'HL8 загорелся пять раз', 2); j.crit('p', 'Горит и гаснет примерно по 400 мс'); let on = false, at = 0, n = 0; const seg = []; j.on(t => { const v = j.led(0) !== 'off'; if (v === on) return; if (n) seg.push(t - at); at = t; on = v; if (v) n++; }); j.end(() => { j.set('n', n === 5 && !on, `загорелся: ${n}`); j.set('p', n > 1 && seg.every(s => Math.abs(s - 400) < 60), n > 1 ? '' : 'мигание одно, сравнить не с чем'); }); } },
  { id: 'bugcount', t: 'Лишние нажатия', lv: 1, ...from('count'), sk: ['Обработка событий'], goal: 'Счётчик показывает больше нажатий, чем было.', text: `<p>Программа считает нажатия SB1 и показывает число в двоичном виде, HL8 — младший бит. Нажимают один раз, а счётчик прибавляет сразу несколько. Исправь.</p>${ONE}`,
    know: `<p>Контакты кнопки при нажатии и отпускании несколько миллисекунд дрожат. Это дребезг. Программа быстрая и успевает принять его за новые нажатия.</p>`, hints: ['Открой «Осциллограф» и посмотри на GP12 в момент нажатия.', 'После каждого изменения кнопки нужно немного подождать, 20–50 мс.'], after: 'В программе не было паузы на дребезг. Кнопка дрожала, и каждое касание контактов считалось нажатием. Пауза 30 мс после нажатия и после отпускания это убирает.',
    ...bug(py([], `
sb1 = Pin(12, Pin.IN)         # нажата = 1
leds = NeoPixel(Pin(22), 8)
n = 0

while True:
    while not sb1.value():    # ждём нажатия
        pass
    n += 1
    for i in range(8):
        leds[i] = (40, 0, 0) if (n >> i) & 1 else (0, 0, 0)
    leds.write()
    sleep_ms(30)
    while sb1.value():        # ждём отпускания
        pass
    sleep_ms(30)
`), [['    leds.write()\n    sleep_ms(30)\n', '    leds.write()\n'], ['        pass\n    sleep_ms(30)\n', '        pass\n'], ['from time import sleep_ms\n', '']], `#include <Adafruit_NeoPixel.h>
Adafruit_NeoPixel leds(8, 22, NEO_GRB + NEO_KHZ800);
const int SB1 = 12;           // нажата = HIGH
int n = 0;

void setup() {
  leds.begin();
  pinMode(SB1, INPUT);
}

void loop() {
  while (!digitalRead(SB1)) {}   // ждём нажатия
  n++;
  for (int i = 0; i < 8; i++) leds.setPixelColor(i, bitRead(n, i) ? 40 : 0, 0, 0);
  leds.show();
  delay(30);
  while (digitalRead(SB1)) {}    // ждём отпускания
  delay(30);
}
`, [['  leds.show();\n  delay(30);\n', '  leds.show();\n'], ['// ждём отпускания\n  delay(30);\n', '// ждём отпускания\n']]) },
  { id: 'bugscope', t: 'Счётчик не растёт', lv: 2, limit: 12, field: 'desk', start: { x: 600, y: 450, th: -90 }, sk: ['Обработка событий'], goal: 'По каждому нажатию должен загораться ещё один светодиод, а их число не растёт.', text: `<p>Функция <code>add()</code> прибавляет единицу к счётчику, <code>show()</code> зажигает столько светодиодов, сколько было нажатий SB1. Нажимай SB1 и смотри, что пишет консоль. Исправь ошибку.</p>${ONE}`,
    know: `<p>Переменная, созданная внутри функции, живёт только внутри неё. В Python, чтобы менять внешнюю переменную, внутри функции пишут <code>global</code>. В C++ строка с типом, например <code>int count = …</code>, создаёт новую переменную, даже если внешняя с таким именем уже есть.</p>`, hints: ['Прочитай сообщение в консоли или поставь точку останова в add() и посмотри вкладку «Переменные».', 'Сколько в программе переменных с именем count?'], after: 'Функция add() работала со своей местной переменной count, а внешняя не менялась. В Python нужна строка global count, в C++ — убрать тип int перед count.',
    ...bug(py(['btn'], `
leds = NeoPixel(Pin(22), 8)
count = 0                     # сколько было нажатий

def add():
    global count
    count = count + 1

def show():
    for i in range(8):
        leds[i] = (0, 40, 0) if i < count else (0, 0, 0)
    leds.write()

while True:
    wait_button(sb1)
    add()
    show()
`), [['    global count\n', '']], `#include <Adafruit_NeoPixel.h>
Adafruit_NeoPixel leds(8, 22, NEO_GRB + NEO_KHZ800);
const int SB1 = 12;           // нажата = HIGH
int count = 0;                // сколько было нажатий

void waitButton(int pin) {
  while (!digitalRead(pin)) delay(5);
  delay(30);                  // пережидаем дребезг
  while (digitalRead(pin)) delay(5);
  delay(30);
}

void add() {
  int before = count;
  count = before + 1;
}

void show() {
  for (int i = 0; i < 8; i++) leds.setPixelColor(i, 0, i < count ? 40 : 0, 0);
  leds.show();
}

void setup() {
  Serial.begin(115200);
  leds.begin();
  pinMode(SB1, INPUT);
}

void loop() {
  waitButton(SB1);
  add();
  show();
  Serial.println(count);
}
`, [['  count = before + 1;', '  int count = before + 1;']]),
    judge(j) { j.crit('n', 'После каждого нажатия горит столько светодиодов, сколько было нажатий', 2); const N = 5 + Math.floor(j.rnd() * 3), got = []; let t = 800; for (let k = 1; k <= N; k++) { j.press(t, 1, 150); const kk = k; j.at(t + 480, () => { got.push([kk, j.lit()]); }); t += 800 + j.rnd() * 300; } j.end(() => { const bad = got.find(([a, b]) => a !== b); j.set('n', got.length === N && !bad, bad ? `нажатий ${bad[0]}, горит ${bad[1]}` : ''); }); } },
  { id: 'bugdiv', t: 'Стена в бесконечности', lv: 2, ...from('sharp'), sk: ['АЦП'], goal: 'Программа печатает расстояние по датчику Sharp, но числа совсем не похожи на правду.', text: `<p>Стена стоит в 12–60 см от датчика, судья передвигает её. Программа переводит показания АЦП в вольты, а вольты — в сантиметры. Найди, где теряется точность.</p>${ONE}`,
    know: `<p>Целочисленное деление отбрасывает дробную часть: 30 000 из 65 535 — это 0, а не 0,46. В Python так делит <code>//</code>, а в C++ обычный знак <code>/</code>, если оба числа целые.</p>`, hints: ['Напечатай промежуточные значения: сумму, потом напряжение.', 'Какое напряжение получится, если среднее 30 000? Посчитай по шагам, как это делает программа.'], after: 'Среднее делилось на 65535 нацело, и выходил 0 вольт. Если хотя бы одно число дробное или в Python стоит / вместо //, дробная часть сохраняется.',
    ...bug(py([], `
sharp = ADC(28)

def volts():
    """Напряжение на датчике: среднее из 20 измерений."""
    total = 0
    for _ in range(20):
        total += sharp.read_u16()
    return total / 20 / 65535 * 3.3

while True:
    u = volts()
    print(27.726 * max(u, 0.01) ** -1.2045)   # формула для Sharp
    sleep_ms(100)
`), [['total / 20 / 65535 * 3.3', 'total // 20 // 65535 * 3.3']], `const int SHARP = 28;

// напряжение на датчике: среднее из 20 измерений
float volts() {
  long total = 0;
  for (int i = 0; i < 20; i++) total += analogRead(SHARP);
  return total / 20.0 / 65535 * 3.3;
}

void setup() {
  Serial.begin(115200);
  analogReadResolution(16);
}

void loop() {
  float u = max(volts(), 0.01f);
  Serial.println(27.726 * pow(u, -1.2045));   // формула для Sharp
  delay(100);
}
`, [['total / 20.0 / 65535 * 3.3', 'total / 20 / 65535 * 3.3']]) },
  { id: 'bugdist', t: 'Вдвое дальше', lv: 2, ...from('dist500'), sk: ['1.9 Движение на заданное расстояние'], goal: 'Робот должен проехать 500 мм, а проезжает около метра.', text: `<p>Программа считает отсчёты энкодеров и останавливается, когда пройдено 500 мм. Энкодеры считают верно, моторы исправны. Где ошибка?</p>${ONE}`,
    know: `<p>За один оборот колесо проходит длину своей окружности: 2πR. Радиус колеса Бубы 31,4 мм, энкодер даёт 825,5 отсчёта за оборот.</p>`, hints: ['Посчитай на бумаге, сколько миллиметров проходит колесо за один оборот.', 'Сравни с тем, что стоит в формуле TICKS_MM.'], after: 'В формуле длины окружности потеряли двойку: πR вместо 2πR. Отсчётов на миллиметр получалось вдвое больше, и робот ехал вдвое дальше.',
    ...bug(py(['mot', 'enc'], `
def go(mm):
    """Проехать вперёд mm миллиметров."""
    reset_ticks()
    goal = mm * TICKS_MM
    while True:
        rest = goal - (ticks[0] + ticks[1]) / 2
        if rest <= 0:
            break
        power = min(40, 15 + rest * 0.07)     # у цели едем тише
        drive(power, power)
        sleep_ms(3)
    drive(0, 0)

go(500)
`), [['825.5 / (2 * pi * 31.4)', '825.5 / (pi * 31.4)']], run(['mot', 'enc'], '  go(500);\n', ENC, `// проехать вперёд mm миллиметров
void go(float mm) {
  resetTicks();
  float goal = mm * TICKS_MM;
  while (true) {
    float rest = goal - (ticksL + ticksR) / 2.0;
    if (rest <= 0) break;
    float power = min(40, 15 + rest * 0.07);     // у цели едем тише
    drive(power, power);
    delay(3);
  }
  drive(0, 0);
}

`), [['825.5 / (2 * PI * 31.4)', '825.5 / (PI * 31.4)']]) },
  { id: 'bugsign', t: 'Уехал и не вернулся', lv: 2, ...from('dist500'), sk: ['Принципы работы с энкодерами', 'Прерывания'], goal: 'Робот должен остановиться через 500 мм, а едет без остановки.', text: `<p>Программа похожа на прошлую, но сломана по-другому: робот вообще не останавливается. Посмотри, что происходит с отсчётами энкодеров.</p>${ONE}`,
    know: `<p>Моторы стоят зеркально. Когда робот едет вперёд, у левого энкодера в момент фронта на A сигнал B равен 1, а у правого 0. Знаки в обработчиках поэтому разные.</p>`, hints: ['Открой вкладку «Переменные» во время движения: как меняются отсчёты слева и справа?', 'Чему равно среднее двух чисел, если одно растёт, а другое убывает?'], after: 'Правое колесо считало назад. Среднее левых и правых отсчётов оставалось около нуля, и робот «думал», что стоит на месте.',
    ...bug(py(['mot', 'enc'], `
reset_ticks()
goal = 500 * TICKS_MM
while True:
    rest = goal - (ticks[0] + ticks[1]) / 2
    if rest <= 0:
        break
    power = min(40, 15 + rest * 0.07)         # у цели едем тише
    drive(power, power)
    sleep_ms(3)
drive(0, 0)
`), [['ticks[1] += -1 if right_b.value() else 1', 'ticks[1] += 1 if right_b.value() else -1']], run(['mot', 'enc'], `  resetTicks();
  float goal = 500 * TICKS_MM;
  while (true) {
    float rest = goal - (ticksL + ticksR) / 2.0;
    if (rest <= 0) break;
    float power = min(40, 15 + rest * 0.07);     // у цели едем тише
    drive(power, power);
    delay(3);
  }
  drive(0, 0);
`, ENC), [['ticksR += digitalRead(7) ? -1 : 1;', 'ticksR += digitalRead(7) ? 1 : -1;']]) },
  { id: 'bugerr', t: 'Боится линии', lv: 2, ...from('pd-two'), sk: ['1.1 Движение по линии на двух датчиках'], goal: 'Робот должен ехать по змейке, а на первом же повороте съезжает с линии.', text: `<p>Датчики откалиброваны, моторы исправны. Но едва линия уходит в сторону, робот поворачивает от неё, а не к ней.</p>${ONE}`,
    know: `<p>Если левый датчик видит больше чёрного, линия слева и нужно повернуть влево: левое колесо медленнее, правое быстрее.</p>`, hints: ['Мысленно поставь робота так, чтобы линия была под левым датчиком. Какой знак у error? А у u?', 'Какое колесо при этом поедет быстрее?'], after: 'Ошибка вычислялась с обратным знаком. Регулятор не возвращал робота на линию, а уводил от неё. Исправить можно и в формуле ошибки, и в вызове drive.',
    ...bug(py(['mot', 'line'], `
POWER, KP, KD = 55, 0.4, 1.8
previous = 0

while True:
    left, right = read_line()
    error = left - right              # плюс: линия слева
    u = KP * error + KD * (error - previous)
    previous = error
    drive(POWER - u, POWER + u)       # u больше нуля — поворот влево
    sleep_ms(4)
`), [['error = left - right ', 'error = right - left ']], run(['mot', 'line'], '', '', `const float POWER = 55, KP = 0.4, KD = 1.8;
float previous = 0;

`).replace(/void loop\(\) \{\s*\}/, `void loop() {
  float left = normLine(analogRead(LINE_L)), right = normLine(analogRead(LINE_R));
  float error = left - right;         // плюс: линия слева
  float u = KP * error + KD * (error - previous);
  previous = error;
  drive(POWER - u, POWER + u);        // u больше нуля — поворот влево
  delay(4);
}`), [['error = left - right;', 'error = right - left;']]) },
  { id: 'bugstall', t: 'Не доехал до конца', lv: 3, ...from('dist500'), sk: ['1.9 Движение на заданное расстояние', 'П-регулятор'], goal: 'Робот тормозит плавно, но встаёт, не доехав до отметки 500 мм.', text: `<p>Чем ближе цель, тем меньше мощность. Сначала всё хорошо, но перед самой отметкой робот останавливается, а программа так и не заканчивается.</p>${ONE}`,
    know: `<p>Мотору нужна наименьшая мощность, чтобы преодолеть трение. У Бубы это примерно 10–14 %. Если дать меньше, мотор гудит, но колесо стоит.</p>`, hints: ['Открой «Графики», отметь «Тяга» и посмотри на неё в конце пути.', 'Какая мощность получится по формуле, когда осталось 20 мм?', 'Добавь к формуле постоянную часть.'], after: 'Мощность была пропорциональна оставшемуся пути и у цели становилась меньше порога трогания. Постоянная добавка 15 % помогает доехать до конца.',
    ...bug(py(['mot', 'enc'], `
reset_ticks()
goal = 500 * TICKS_MM
while True:
    rest = goal - (ticks[0] + ticks[1]) / 2
    if rest <= 0:
        break
    power = min(40, 15 + rest * 0.07)
    drive(power, power)
    sleep_ms(3)
drive(0, 0)
`), [['min(40, 15 + rest * 0.07)', 'min(40, rest * 0.07)']], run(['mot', 'enc'], `  resetTicks();
  float goal = 500 * TICKS_MM;
  while (true) {
    float rest = goal - (ticksL + ticksR) / 2.0;
    if (rest <= 0) break;
    float power = min(40, 15 + rest * 0.07);
    drive(power, power);
    delay(3);
  }
  drive(0, 0);
`, ENC), [['min(40, 15 + rest * 0.07)', 'min(40, rest * 0.07)']]) },
  { id: 'bugecho', t: 'Стоит и не едет', lv: 3, limit: 14, field: 'white', start: { x: 300, y: 750, th: 0 }, scene: r => ({ objs: [{ type: 'box', w: 120, h: 500, z: 200, m: 1.2, x: 1170 + r() * 200, y: 750, color: '#c98b4a' }] }), sk: ['1.10 Расстояние до объекта, УЗ-датчик'], goal: 'Робот должен подъехать к коробке и встать в 10 см от неё, а он даже не трогается.', text: `<p>Коробка стоит в 70–90 см. Чтобы измерять чаще, программа ждёт эхо не дольше 3 мс: это примерно полметра. Если поставить робота ближе, всё работает, а издалека — нет.</p>${ONE}`,
    know: `<p>Если эха нет, <code>time_pulse_us</code> в MicroPython возвращает отрицательное число, а <code>pulseIn</code> в Arduino — ноль. Это не расстояние, а сообщение «ничего не слышно».</p>`, hints: ['Напечатай расстояние до начала движения.', 'Что должна вернуть функция, если эха нет: очень близко или очень далеко?'], after: 'Отсутствие эха превращалось в расстояние около нуля, и робот считал, что коробка вплотную. Нет эха — значит, впереди пусто: функция должна вернуть большое число.',
    ...bug(py(['mot'], `
trig, echo = Pin(9, Pin.OUT, value=0), Pin(8, Pin.IN)

def distance():
    """Расстояние, см. Эхо ждём не дольше 3 мс."""
    trig.on()
    sleep_us(10)
    trig.off()
    t = time_pulse_us(echo, 1, 3000)
    if t < 0:                 # эха нет
        return 999
    return t / 58

def distance_med():
    """Медиана трёх измерений: убирает случайные выбросы."""
    values = []
    for _ in range(3):
        values.append(distance())
        sleep_ms(12)          # ждём, пока стихнет эхо
    return sorted(values)[1]

while True:
    d = distance_med()
    if d <= 10.8:
        break
    power = max(16, min(50, (d - 10) * 2.5))
    drive(power, power)
drive(0, 0)
`), [['    if t < 0:                 # эха нет\n        return 999\n', '']], run(['mot'], `  while (true) {
    float d = distanceMed();
    if (d <= 10.8) break;
    float power = constrain((d - 10) * 2.5, 16, 50);
    drive(power, power);
  }
  drive(0, 0);
`, '  pinMode(TRIG, OUTPUT);\n  pinMode(ECHO, INPUT);\n', `const int TRIG = 9, ECHO = 8;

// расстояние, см; эхо ждём не дольше 3 мс
float distance() {
  digitalWrite(TRIG, HIGH);
  delayMicroseconds(10);
  digitalWrite(TRIG, LOW);
  unsigned long t = pulseIn(ECHO, HIGH, 3000);
  if (t == 0) return 999;     // эха нет
  return t / 58.0;
}

// медиана трёх измерений: убирает случайные выбросы
float distanceMed() {
  float a = distance();
  delay(12);                  // ждём, пока стихнет эхо
  float b = distance();
  delay(12);
  float c = distance();
  delay(12);
  return max(min(a, b), min(max(a, b), c));
}

`), [['  if (t == 0) return 999;     // эха нет\n', '']]),
    judge(j) { j.crit('d', 'Остановка в 10 ± 2 см от коробки', 2); j.crit('t', 'Коробка не сдвинута'); j.end(() => { const o = j.sim.objs[0], d = j.sim.truthDist(1), w = j.sim.stat.dist, m = Math.hypot(o.x - o.x0, o.y - o.y0); j.set('d', j.still() && w > 100 && Math.abs(d - 10) <= 2, w < 20 ? 'робот не тронулся' : j.still() ? `расстояние ${d.toFixed(1)} см` : 'робот едет'); j.set('t', w > 100 && m < 2, w < 20 ? 'робот не тронулся' : m >= 2 ? `сдвинута на ${Math.round(m)} мм` : ''); }); } },
  { id: 'bugcross', t: 'Пять линий за одну', lv: 3, ...from('cross-count'), sk: ['1.3 Подсчёт поперечных линий'], goal: 'Робот должен остановиться на пятой поперечной линии, а останавливается на первой.', text: `<p>На первой же линии загораются сразу пять светодиодов. Датчики при этом видят её правильно.</p>${ONE}`,
    know: `<p>Линия шириной 30 мм проходит под датчиками примерно за 0,2 секунды. За это время цикл выполняется десятки раз. Считать нужно не «датчики на чёрном», а момент, когда они <b>стали</b> на чёрном.</p>`, hints: ['Сколько раз выполнится n += 1, пока датчики над линией?', 'Для чего в программе переменная on_cross? Когда она меняется?'], after: 'Переменная on_cross не запоминала, что эта линия уже посчитана. Прибавлять нужно только при переходе с белого на чёрное, а потом ждать, пока линия кончится.',
    ...bug(py(['mot', 'line', 'follow', 'rgb'], `
n = 0
on_cross = False              # стоим ли сейчас на поперечной линии
while n < 5:
    l, r = line_step(38)
    if l > 70 and r > 70:
        if not on_cross:
            on_cross = True   # эту линию уже посчитали
            n += 1
            show_count(n)
    elif l < 50 or r < 50:
        on_cross = False
drive(0, 0)
`), [['            on_cross = True   # эту линию уже посчитали\n', '']], run(['mot', 'line', 'follow', 'rgb'], `  int n = 0;
  bool onCross = false;       // стоим ли сейчас на поперечной линии
  while (n < 5) {
    lineStep(38);
    if (lineL > 70 && lineR > 70) {
      if (!onCross) {
        onCross = true;       // эту линию уже посчитали
        n++;
        showCount(n);
      }
    } else if (lineL < 50 || lineR < 50) {
      onCross = false;
    }
  }
  drive(0, 0);
`, LD), [['        onCross = true;       // эту линию уже посчитали\n', '']]) },
  { id: 'buggrab', t: 'Забыл кубик', lv: 3, limit: 14, field: 'white', cfg: { grip: 'p' }, start: { x: 600, y: 750, th: 0 }, objs: [{ type: 'cube', x: 694, y: 750, color: '#e8b730' }], sk: ['Сервопривод'], goal: 'Робот должен опустить рамку и отвезти кубик назад на 400 мм, а уезжает без него.', text: `<p>Кубик уже стоит под рамкой хвата. Робот опускает рамку, едет назад и потом поднимает её. Кубик остаётся на прежнем месте. Почему?</p>${ONE}`,
    know: `<p>Команда серве выполняется мгновенно, а сама серва поворачивается: на 75° у MG996R уходит около четверти секунды и больше. Программа за это время успевает уйти далеко вперёд.</p>`, hints: ['Посмотри в 3D на замедлении ×0,25: где робот, когда рамка коснулась поля?', 'После команды серве дай ей время повернуться.'], after: 'Робот поехал сразу после команды серве, и рамка опустилась уже позади кубика. Пауза около 0,7 секунды даёт серве закончить поворот.',
    ...bug(py(['mot', 'enc', 'servo'], `
UP, DOWN = 60, 135            # углы рамки

set_angle(UP)
sleep_ms(700)
set_angle(DOWN)               # опускаем рамку
sleep_ms(700)
reset_ticks()
while ticks[0] > -400 * TICKS_MM:
    drive(-60, -60)           # назад на 400 мм
    sleep_ms(3)
drive(0, 0)
sleep_ms(200)
set_angle(UP)                 # отпускаем кубик
sleep_ms(700)
`), [['# опускаем рамку\nsleep_ms(700)\n', '# опускаем рамку\n']], run(['mot', 'enc', 'servo'], `  setAngle(UP);
  delay(700);
  setAngle(DOWN);             // опускаем рамку
  delay(700);
  resetTicks();
  while (ticksL > -400 * TICKS_MM) {
    drive(-60, -60);          // назад на 400 мм
    delay(3);
  }
  drive(0, 0);
  delay(200);
  setAngle(UP);               // отпускаем кубик
  delay(700);
`, ENC + SV, `const int UP = 60, DOWN = 135;   // углы рамки

`), [['// опускаем рамку\n  delay(700);\n', '// опускаем рамку\n']]),
    judge(j) { j.crit('k', 'Кубик отвезён назад на 400 ± 60 мм', 2); j.crit('f', 'Робот остановился, рамка поднята'); j.end(() => { const o = j.sim.objs[0], m = o.x0 - o.x; j.set('k', Math.abs(m - 400) <= 60, `кубик сдвинут на ${Math.round(m)} мм`); j.set('f', j.sim.stat.dist > 200 && j.still() && j.sim.body.tilt > 50); }); } },
  { id: 'bugwrap', t: 'Крутится без конца', lv: 4, limit: 10, field: 'square', start: { x: 700, y: 750, th: -90 }, cfg: {}, sk: ['Гироскоп', '1.6 Поворот на угол'], goal: 'Робот должен повернуть влево на 90°, а вращается и не останавливается.', text: `<p>Поворот вправо эта программа делает правильно. А влево — нет, хотя датчик ориентации исправен.</p>${ONE}`,
    know: `<p>Курс идёт по кругу: после 359° снова 0°. От 10° до 350° всего 20°, а простая разность даёт 340°.</p>`, hints: ['Курс в начале 0°. Чему равна цель и может ли датчик показать такое число?', 'Разность углов нужно привести к промежутку от −180° до 180°.'], after: 'Цель была −90°, а датчик показывает от 0 до 360. Разность никогда не становилась маленькой. Если привести её к промежутку от −180° до 180°, поворот работает в обе стороны.',
    ...bug(py(['mot', 'imu'], `
def turn_to(target):
    """Повернуться на заданный курс."""
    while True:
        error = target - heading()
        error = (error + 180) % 360 - 180     # кратчайший поворот
        if abs(error) < 1:
            break
        power = min(30, 12 + abs(error) * 0.35)
        if error > 0:
            drive(power, -power)              # вправо
        else:
            drive(-power, power)              # влево
        sleep_ms(8)
    drive(0, 0)

turn_to(heading() - 90)
`), [['        error = (error + 180) % 360 - 180     # кратчайший поворот\n', '']], run(['mot', 'imu'], '  turnTo(heading() - 90);\n', '  imuBegin();\n', `// повернуться на заданный курс
void turnTo(float target) {
  while (true) {
    float error = target - heading();
    while (error > 180) error -= 360;         // кратчайший поворот
    while (error < -180) error += 360;
    if (fabs(error) < 1) break;
    float power = min(30, 12 + fabs(error) * 0.35);
    if (error > 0) drive(power, -power);      // вправо
    else drive(-power, power);                // влево
    delay(8);
  }
  drive(0, 0);
}

`), [['    while (error > 180) error -= 360;         // кратчайший поворот\n    while (error < -180) error += 360;\n', '']]),
    judge(j) { j.crit('a', 'Поворот влево на 90 ± 3°', 2); j.crit('s', 'Робот остановился'); let sum = 0; j.end(() => { const a = pose(j, j.task.start).a; sum = a; j.set('a', Math.abs(a + 90) <= 3, `повернулся на ${a.toFixed(0)}°`); j.set('s', j.still() && Math.abs(sum) > 20, j.still() ? '' : 'робот вращается'); }); } },
];
