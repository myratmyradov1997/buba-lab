// Сверка с настоящим роботом: программа измеряет датчики линии и моторы, тренажёр подстраивает модель под эти числа.
import { py, cpp } from './snips.js';
const other = c => [...c.lines].sort((a, b) => a.y - b.y).filter((s, i, A) => i === 0 || i === A.length - 1).map(s => s.pin).filter(p => p !== null && p !== undefined);
export function checkProgram(c, lang) {
  const [l, r] = [...other(c), 26, 27].slice(0, 2), big = c.oled === '128x64'; let s;
  if (lang === 'py') {
    s = py(['btn', 'mot', 'enc', ...(c.oled ? ['oled'] : [])], `
line_left, line_right = ADC(${l}), ADC(${r})

def show(*lines):
    """Строки на экран и в консоль."""
    for text in lines:
        print(text)
${c.oled ? `    oled.fill(0)
    for i, text in enumerate(lines):
        oled.text(text, 0, 8 * i)
    oled.show()
` : ''}
def average():
    a = b = 0
    for _ in range(200):
        a += line_left.read_u16()
        b += line_right.read_u16()
        sleep_ms(2)
    return a // 200, b // 200

show("1 WHITE, SB1")          # оба датчика над белым
wait_button(sb1)
white = average()
show("2 BLACK, SB1")          # оба датчика над чёрным
wait_button(sb1)
black = average()
show("3 RUN 1 m, SB1")        # впереди метр свободного места
wait_button(sb1)
sleep_ms(1000)

start = [0, 0]                # мощность, с которой колесо трогается
for i in range(2):
    reset_ticks()
    while start[i] < 50 and abs(ticks[i]) < 4:
        start[i] += 1
        drive(start[i] * (1 - i), start[i] * i)
        sleep_ms(80)
    drive(0, 0)
    sleep_ms(500)

drive(60, 60)                 # скорость колёс при 60 %
sleep_ms(700)
reset_ticks()
sleep_ms(700)
speed = [round(t / TICKS_MM / 0.7) for t in ticks]
drive(0, 0)

show("W %d %d" % white, "B %d %d" % black, "V %d %d" % tuple(speed), "S %d %d" % tuple(start))
`);
    return big ? s.replace('SSD1306_I2C(128, 32', 'SSD1306_I2C(128, 64') : s;
  }
  s = cpp(['btn', 'mot', 'enc', ...(c.oled ? ['oled'] : [])], `
const int LINE_L = ${l}, LINE_R = ${r};
long white[2], black[2];
int start[2] = {0, 0}, speed[2];

// строка на экран и в консоль
void show(const String &text) {
  Serial.println(text);
${c.oled ? '  display.println(text);\n  display.display();\n' : ''}}

void page() {
${c.oled ? '  display.clearDisplay();\n  display.setCursor(0, 0);\n' : ''}}

void average(long *out) {
  out[0] = out[1] = 0;
  for (int i = 0; i < 200; i++) {
    out[0] += analogRead(LINE_L);
    out[1] += analogRead(LINE_R);
    delay(2);
  }
  out[0] /= 200;
  out[1] /= 200;
}

void setup() {
  Serial.begin(115200);
  pinMode(SB1, INPUT);
  motorsBegin();
  encodersBegin();
${c.oled ? '  displayBegin();\n' : ''}  analogReadResolution(16);
  page();
  show("1 WHITE, SB1");        // оба датчика над белым
  waitButton(SB1);
  average(white);
  page();
  show("2 BLACK, SB1");        // оба датчика над чёрным
  waitButton(SB1);
  average(black);
  page();
  show("3 RUN 1 m, SB1");      // впереди метр свободного места
  waitButton(SB1);
  delay(1000);

  for (int i = 0; i < 2; i++) { // мощность, с которой колесо трогается
    resetTicks();
    while (start[i] < 50 && abs(i ? ticksR : ticksL) < 4) {
      start[i]++;
      drive(i ? 0 : start[i], i ? start[i] : 0);
      delay(80);
    }
    drive(0, 0);
    delay(500);
  }

  drive(60, 60);               // скорость колёс при 60 %
  delay(700);
  resetTicks();
  delay(700);
  speed[0] = round(ticksL / TICKS_MM / 0.7);
  speed[1] = round(ticksR / TICKS_MM / 0.7);
  drive(0, 0);

  page();
  show("W " + String(white[0]) + " " + String(white[1]));
  show("B " + String(black[0]) + " " + String(black[1]));
  show("V " + String(speed[0]) + " " + String(speed[1]));
  show("S " + String(start[0]) + " " + String(start[1]));
}

void loop() {
}
`); return big ? s.replace('display(128, 32', 'display(128, 64') : s;
}
export const ROWS = [['w', 'Белое', 'W', 300, 40000], ['b', 'Чёрное', 'B', 5000, 65535], ['v', 'Скорость при 60 %, мм/с', 'V', 60, 1500], ['s', 'Трогается с мощности, %', 'S', 1, 50]];
export const TYPICAL = { w: [4100, 4100], b: [48000, 48000], v: [182, 182], s: [13, 13] };
// четыре строки «W … … / B … … / V … … / S … …» из консоли или с экрана
export function parseCheck(text) { const u = {}; for (const [k, , c] of ROWS) { const m = [...text.matchAll(new RegExp(`(?:^|\\s)${c}\\s+(\\d+)\\s+(\\d+)`, 'g'))].pop(); if (!m) return null; u[k] = [+m[1], +m[2]]; } return u; }
export function badCheck(u) { for (const [k, n, , lo, hi] of ROWS) for (const i of [0, 1]) if (!(u[k][i] >= lo && u[k][i] <= hi)) return `${n}, ${i ? 'правый' : 'левый'}: ${u[k][i]} не похоже на правду. Обычно от ${lo} до ${hi}.`; return null; }
// что видно по числам
export function advice(u) {
  const o = [], sides = ['Левый', 'Правый']; for (const i of [0, 1]) { if (u.b[i] < u.w[i] * 2.5) o.push(`${sides[i]} датчик линии плохо отличает чёрное от белого. Проверь высоту над полем и винты.`); if (u.v[i] < TYPICAL.v[i] * 0.7) o.push(`${sides[i]} мотор медленнее обычного. Проверь заряд батареи и не трётся ли колесо.`); if (u.s[i] > 18) o.push(`${sides[i]} мотор трогается только с ${u.s[i]} %. Проверь, не зажата ли ось.`); }
  const d = Math.round((u.v[0] / u.v[1] - 1) * 100); if (Math.abs(d) >= 3) o.push(`${d > 0 ? 'Левый' : 'Правый'} мотор быстрее на ${Math.abs(d)} %. Без энкодеров робот будет уходить ${d > 0 ? 'вправо' : 'влево'}.`);
  const k = Math.abs(u.w[0] - u.w[1]) + Math.abs(u.b[0] - u.b[1]); if (k > 4000) o.push('Датчики линии заметно разные: калибруй каждый отдельно.'); if (!o.length) o.push('Робот близок к модели.'); return o;
}
