// Примеры для лаборатории: короткие, рабочие, на двух языках.
import { py, cpp } from './snips.js';
const WALLS = [[1200, 8, 2400, 16], [1200, 1492, 2400, 16], [8, 750, 16, 1500], [2392, 750, 16, 1500]].map(([x, y, w, h]) => ({ type: 'wall', x, y, w, h, z: 100 }));
const line = { x: 430, y: 750, th: 0 };
export const SAMPLES = [
  { id: 'sensors', t: 'Все датчики на экран', d: 'Печатает показания, их же видно на плоттере', field: 'desk', objs: [{ type: 'cube', x: 850, y: 450, n: 2, color: '#e8b730' }],
    py: () => py(['us', 'sharp', 'oled'], `
line_l, line_r = ADC(Pin(26)), ADC(Pin(27))

while True:
    left, right = line_l.read_u16(), line_r.read_u16()
    near, far = distance(), sharp_cm()
    print(f"left:{left // 100} right:{right // 100} us:{near:.1f} sharp:{far:.1f}")
    oled.fill(0)
    oled.text(f"L{left:5} R{right:5}", 0, 0)
    oled.text(f"US    {near:5.1f} cm", 0, 12)
    oled.text(f"SHARP {far:5.1f} cm", 0, 24)
    oled.show()
    sleep_ms(100)
`), cpp: () => cpp(['us', 'sharp', 'oled'], `
void setup() {
  Serial.begin(115200);
  analogReadResolution(16);
  sonarBegin();
  displayBegin();
}

void loop() {
  int left = analogRead(26), right = analogRead(27);
  float near = distanceCm(), far = sharpCm();
  Serial.printf("left:%d right:%d us:%.1f sharp:%.1f\\n", left / 100, right / 100, near, far);
  display.clearDisplay();
  display.setCursor(0, 0);
  display.printf("L %d  R %d", left, right);
  display.setCursor(0, 12);
  display.printf("US    %.1f cm", near);
  display.setCursor(0, 24);
  display.printf("SHARP %.1f cm", far);
  display.display();
  delay(100);
}
`) },
  { id: 'pd', t: 'Езда по линии с ПД-регулятором', d: 'Меняй коэффициенты и смотри на графики', field: 'oval', start: { x: 900, y: 250, th: 0 },
    py: () => py(['mot', 'line'], `
POWER, KP, KD = 38, 0.35, 1.6

old = 0
while True:
    left, right = read_line()       # 0 белое, 100 чёрное
    error = left - right            # плюс: линия слева
    u = KP * error + KD * (error - old)
    old = error
    drive(POWER - u, POWER + u)
    print(f"error:{error:.0f} u:{u:.0f}")
    sleep_ms(5)
`), cpp: () => cpp(['mot', 'line'], `
const float POWER = 38, KP = 0.35, KD = 1.6;
float oldError = 0;

void setup() {
  Serial.begin(115200);
  motorsBegin();
  analogReadResolution(16);
}

void loop() {
  float error = normLine(analogRead(26)) - normLine(analogRead(27));   // плюс: линия слева
  float u = KP * error + KD * (error - oldError);
  oldError = error;
  drive(POWER - u, POWER + u);
  Serial.printf("error:%.0f u:%.0f\\n", error, u);
  delay(5);
}
`) },
  { id: 'odo', t: 'Квадрат по энкодерам', d: 'Расстояния и повороты в отсчётах', field: 'square', start: { x: 500, y: 1000, th: 0 },
    py: () => py(['mot', 'enc', 'go'], `
for side in range(4):
    go(400)
    sleep_ms(200)
    turn(-90)
    sleep_ms(200)
    print("сторона", side + 1, "готова")
`), cpp: () => cpp(['mot', 'enc', 'go'], `
void setup() {
  Serial.begin(115200);
  motorsBegin();
  encodersBegin();
  for (int side = 0; side < 4; side++) {
    go(400);
    delay(200);
    turn(-90);
    delay(200);
    Serial.printf("сторона %d готова\\n", side + 1);
  }
}

void loop() {}
`) },
  { id: 'avoid', t: 'Не врезаться', d: 'Едет, пока впереди свободно, иначе поворачивает', field: 'white', start: { x: 500, y: 750, th: 0 }, objs: [{ type: 'box', x: 1300, y: 760, w: 120, h: 300, z: 120 }, { type: 'box', x: 1750, y: 350, w: 300, h: 100, z: 120 }, { type: 'can', x: 900, y: 1150, r: 33 }, ...WALLS],
    py: () => py(['mot', 'us'], `
while True:
    near = distance()                       # None: эха нет, впереди пусто
    if near is not None and near < 25:
        drive(35, -35)      # поворот на месте вправо
        sleep_ms(350)
    else:
        drive(45, 45)
    sleep_ms(40)
`), cpp: () => cpp(['mot', 'us'], `
void setup() {
  motorsBegin();
  sonarBegin();
}

void loop() {
  if (distanceCm() < 25) {
    drive(35, -35);         // поворот на месте вправо
    delay(350);
  } else {
    drive(45, 45);
  }
  delay(40);
}
`) },
  { id: 'grip', t: 'Захватить и перенести кубик', d: 'Нужен П-образный хват: он установится сам', field: 'sort', start: { x: 500, y: 750, th: 0 }, cfg: { grip: 'p' }, objs: [{ type: 'cube', x: 900, y: 750, n: 1, color: '#d24b3a' }],
    py: () => py(['mot', 'enc', 'go', 'servo', 'grip'], `
release()          # рамка вверх
go(325)            # кубик внутри выреза
grab()             # рамка вниз
go(700)
release()
go(-250)
`), cpp: () => cpp(['mot', 'enc', 'go', 'servo', 'grip'], `
void setup() {
  motorsBegin();
  encodersBegin();
  servoBegin();
  release();        // рамка вверх
  go(325);          // кубик внутри выреза
  grab();           // рамка вниз
  go(700);
  release();
  go(-250);
}

void loop() {}
`) },
  { id: 'lift', t: 'Поставить кубик на кубик', d: 'Клешня с подъёмником: она установится сама', field: 'sort', start: { x: 500, y: 750, th: 0 }, cfg: { grip: 'lift' }, objs: [{ type: 'cube', x: 588, y: 750, n: 1, color: '#3f8fd2' }, { type: 'cube', x: 1000, y: 750, n: 1, color: '#e8b730' }],
    py: () => py(['mot', 'enc', 'go', 'us', 'lift'], `
lift(0)
claw(True)               # взять синий кубик
lift(50)
go(distance_med(7) * 10 - 80, 35)
while distance_med(5) > 2.7:
    go(5, 20)
lift(40)                 # высота кубика 40 мм
claw(False)
go(-150)
`), cpp: () => cpp(['mot', 'enc', 'go', 'us', 'lift'], `
void setup() {
  motorsBegin();
  encodersBegin();
  sonarBegin();
  liftBegin();
  lift(0);
  claw(true);              // взять синий кубик
  lift(50);
  go(distanceMed() * 10 - 80, 35);
  while (distanceMed() > 2.7) go(5, 20);
  lift(40);                // высота кубика 40 мм
  claw(false);
  go(-150);
}

void loop() {}
`) },
  { id: 'gyro', t: 'Держать курс по гироскопу', d: 'Толкни или поверни робота рукой: он вернётся', field: 'white', start: { x: 900, y: 750, th: 0 },
    py: () => py(['mot', 'imu'], `
target = heading()

while True:
    error = (target - heading() + 180) % 360 - 180   # от -180 до 180
    u = max(-45, min(45, error * 2.2))
    if abs(error) > 2:
        u += 12 if u > 0 else -12                    # преодолеваем трение
        drive(u, -u)
    else:
        drive(0, 0)
    print(f"error:{error:.1f}")
    sleep_ms(20)
`), cpp: () => cpp(['mot', 'imu'], `
float target;

void setup() {
  Serial.begin(115200);
  motorsBegin();
  imuBegin();
  target = heading();
}

void loop() {
  float error = fmod(target - heading() + 540, 360) - 180;   // от -180 до 180
  float u = constrain(error * 2.2, -45, 45);
  if (fabs(error) > 2) {
    u += u > 0 ? 12 : -12;                                   // преодолеваем трение
    drive(u, -u);
  } else {
    drive(0, 0);
  }
  Serial.printf("error:%.1f\\n", error);
  delay(20);
}
`) },
  { id: 'cores', t: 'Два ядра', d: 'Одно ведёт по линии, второе мигает и считает секунды', field: 'oval', start: { x: 900, y: 250, th: 0 },
    py: () => py(['mot', 'line', 'rgb'], `
import _thread

seconds = 0

def show():                      # работает на втором ядре
    global seconds
    while True:
        fill((0, 0, 40) if seconds % 2 else (0, 40, 0))
        sleep_ms(1000)
        seconds += 1

_thread.start_new_thread(show, ())

old, shown = 0, 0
while True:                      # первое ядро занято только линией
    left, right = read_line()
    error = left - right
    u = 0.35 * error + 1.6 * (error - old)
    old = error
    drive(38 - u, 38 + u)
    if shown != seconds:
        shown = seconds
        print("прошло секунд:", shown)
    sleep_ms(5)
`), cpp: () => cpp(['mot', 'line', 'rgb'], `
volatile int seconds = 0;        // общая переменная двух ядер
int shown = 0;
float oldError = 0;

void setup() {                   // первое ядро: линия
  Serial.begin(115200);
  motorsBegin();
  analogReadResolution(16);
}

void loop() {
  float error = normLine(analogRead(26)) - normLine(analogRead(27));
  float u = 0.35 * error + 1.6 * (error - oldError);
  oldError = error;
  drive(38 - u, 38 + u);
  if (shown != seconds) {
    shown = seconds;
    Serial.printf("прошло секунд: %d\\n", shown);
  }
  delay(5);
}

void setup1() {                  // второе ядро: светодиоды и время
  leds.begin();
}

void loop1() {
  if (seconds % 2) fillAll(0, 0, 40);
  else fillAll(0, 40, 0);
  delay(1000);
  seconds++;
}
`) },
  { id: 'fsm', t: 'Каркас олимпиадной программы', d: 'Старт по кнопке, состояния, индикация, проверка времени', field: 'crosses', start: { x: 230, y: 450, th: 0 },
    py: () => py(['btn', 'rgb', 'mot', 'enc', 'go', 'line', 'follow'], `
WAIT, RUN, FINISH = 0, 1, 2      # состояния
state, crosses, started = WAIT, 0, 0

while True:
    if state == WAIT:
        fill((0, 0, 40))         # синий: готов к старту
        wait_button(sb1)
        fill((0, 0, 0))
        started = ticks_ms()
        state = RUN

    elif state == RUN:
        follow_to_cross()
        crosses += 1
        go(50)                   # съезжаем с поперечной линии
        show_count(crosses)
        print("перекрёсток", crosses, "время", ticks_diff(ticks_ms(), started) / 1000)
        if crosses == 4:
            state = FINISH

    elif state == FINISH:
        drive(0, 0)
        fill((0, 40, 0))         # зелёный: закончил
        break
`), cpp: () => cpp(['btn', 'rgb', 'mot', 'enc', 'go', 'line', 'follow'], `
enum State { WAIT, RUN, FINISH };
State state = WAIT;
int crosses = 0;
unsigned long started = 0;

void setup() {
  Serial.begin(115200);
  pinMode(12, INPUT);
  leds.begin();
  motorsBegin();
  encodersBegin();
  analogReadResolution(16);
}

void loop() {
  if (state == WAIT) {
    fillAll(0, 0, 40);           // синий: готов к старту
    waitButton(12);
    fillAll(0, 0, 0);
    started = millis();
    state = RUN;
  } else if (state == RUN) {
    followToCross();
    crosses++;
    go(50);                      // съезжаем с поперечной линии
    showCount(crosses);
    Serial.printf("перекрёсток %d, время %.1f\\n", crosses, (millis() - started) / 1000.0);
    if (crosses == 4) state = FINISH;
  } else {
    drive(0, 0);
    fillAll(0, 40, 0);           // зелёный: закончил
  }
}
`) },
];
export const LAB_START = line;
