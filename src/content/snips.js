// Готовые куски программ для заготовок и авторских решений. Подключение — «Как в практикуме».
const P = {
  btn: `sb1, sb2 = Pin(12, Pin.IN), Pin(13, Pin.IN)  # нажата = 1

def wait_button(button):
    while not button.value():
        sleep_ms(5)
    sleep_ms(30)              # пережидаем дребезг
    while button.value():
        sleep_ms(5)
    sleep_ms(30)`,
  rgb: `leds = NeoPixel(Pin(22), 8)   # HL8...HL15 = номера 0...7

def fill(color):
    leds.fill(color)
    leds.write()

def show_count(n, color=(0, 40, 0)):
    for i in range(8):
        leds[i] = color if i < n else (0, 0, 0)
    leds.write()`,
  mot: `L1, L2 = PWM(Pin(10)), PWM(Pin(11))   # левый мотор, X1
R1, R2 = PWM(Pin(14)), PWM(Pin(15))   # правый мотор, X2
for pin in (L1, L2, R1, R2):
    pin.freq(20000)

def motor(a, b, power):
    """power от -100 до 100; ноль тормозит."""
    power = max(-100, min(100, power))
    duty = int(abs(power) * 65535 / 100)
    if power >= 0:
        a.duty_u16(65535)
        b.duty_u16(65535 - duty)
    else:
        a.duty_u16(65535 - duty)
        b.duty_u16(65535)

def drive(left, right):
    motor(L1, L2, left)
    motor(R1, R2, right)`,
  enc: `ticks = array('i', [0, 0])   # отсчёты левого и правого колеса
left_b, right_b = Pin(3, Pin.IN), Pin(7, Pin.IN)

def on_left(pin):
    ticks[0] += 1 if left_b.value() else -1

def on_right(pin):
    ticks[1] += -1 if right_b.value() else 1

Pin(2, Pin.IN).irq(on_left, Pin.IRQ_RISING, hard=True)
Pin(6, Pin.IN).irq(on_right, Pin.IRQ_RISING, hard=True)

TICKS_MM = 825.5 / (2 * pi * 31.4)   # отсчётов на миллиметр пути

def reset_ticks():
    ticks[0] = 0
    ticks[1] = 0`,
  go: `def move(left_mm, right_mm, power=40):
    """Левое и правое колёса проходят заданный путь, скорости согласованы."""
    reset_ticks()
    tl, tr = abs(left_mm) * TICKS_MM, abs(right_mm) * TICKS_MM
    sl = 1 if left_mm >= 0 else -1
    sr = 1 if right_mm >= 0 else -1
    target = max(tl, tr)
    begin = ticks_ms()
    while ticks_diff(ticks_ms(), begin) < 12000:
        l = abs(ticks[0]) / tl if tl else 1   # доля выполненного пути
        r = abs(ticks[1]) / tr if tr else 1
        done = (l + r) / 2
        if done >= 1:
            break
        rest = (1 - done) * target
        p = min(power, 14 + rest * 0.12, 16 + done * target * 0.2)
        e = (r - l) * target * 0.6
        drive(sl * (p + e) * (tl / target), sr * (p - e) * (tr / target))
        sleep_ms(4)
    drive(0, 0)
    sleep_ms(120)

def go(mm, power=40):
    move(mm, mm, power)

def turn(deg, power=30):
    """Плюс — вправо, минус — влево."""
    arc = pi * 179 * deg / 360
    move(arc, -arc, power)`,
  line: `line_left, line_right = ADC(26), ADC(27)
WHITE, BLACK = 4000, 48000     # результат калибровки

def norm(raw):
    """0 — белое, 100 — чёрное."""
    return max(0, min(100, (raw - WHITE) * 100 / (BLACK - WHITE)))

def read_line():
    return norm(line_left.read_u16()), norm(line_right.read_u16())`,
  follow: `prev_error = 0

def line_step(power=35, kp=0.35, kd=1.6):
    """Один шаг ПД-регулятора; возвращает показания датчиков."""
    global prev_error
    l, r = read_line()
    error = l - r                 # плюс: линия слева
    u = kp * error + kd * (error - prev_error)
    prev_error = error
    drive(power - u, power + u)
    sleep_ms(4)
    return l, r

def follow_to_cross(power=35):
    """Едем по линии до поперечной линии."""
    while True:
        l, r = line_step(power)
        if l > 70 and r > 70:
            return`,
  us: `trig, echo = Pin(9, Pin.OUT, value=0), Pin(8, Pin.IN)

def distance():
    """Расстояние по ультразвуку, см. None — нет эха."""
    trig.on()
    sleep_us(10)
    trig.off()
    t = time_pulse_us(echo, 1, 30000)
    return t / 58 if t > 0 else None

def distance_med(n=5):
    """Медиана нескольких измерений."""
    values = []
    for _ in range(n):
        d = distance()
        values.append(999 if d is None else d)
        sleep_ms(12)
    values.sort()
    return values[n // 2]`,
  sharp: `sharp = ADC(28)

def sharp_cm():
    """Расстояние по Sharp: усредняем и переводим вольты в сантиметры."""
    total = 0
    for _ in range(20):
        total += sharp.read_u16()
    u = total / 20 * 3.3 / 65535
    return 27.726 * u ** -1.2045`,
  oled: `from ssd1306 import SSD1306_I2C
i2c = I2C(0, sda=Pin(4), scl=Pin(5), freq=400000)
oled = SSD1306_I2C(128, 32, i2c)`,
  imu: `i2c = I2C(0, sda=Pin(4), scl=Pin(5), freq=400000)
IMU = 0x29
i2c.writeto_mem(IMU, 0x3D, b'\\x08')   # режим IMU: гироскоп и акселерометр
sleep_ms(30)

def heading():
    """Курс 0...360 градусов, растёт по часовой стрелке."""
    d = i2c.readfrom_mem(IMU, 0x1A, 2)
    return (d[0] | d[1] << 8) / 16`,
  servo: `servo = PWM(Pin(20))
servo.freq(50)

def set_angle(angle):
    """0...225 градусов = 580...2450 мкс."""
    us = 580 + angle * (2450 - 580) / 225
    servo.duty_ns(int(us * 1000))`,
  lift: `lift_servo, claw_servo = PWM(Pin(20)), PWM(Pin(21))
lift_servo.freq(50)
claw_servo.freq(50)

def servo_angle(servo, angle):
    """0...225 градусов = 580...2450 мкс."""
    servo.duty_ns(int((580 + angle * 1870 / 225) * 1000))

height = 0

def lift(mm):
    """Поднять клешню: 0 — внизу (45 градусов), 60 мм — вверху (135)."""
    global height
    servo_angle(lift_servo, 45 + mm * 1.5)
    sleep_ms(int(abs(mm - height) * 9) + 150)
    height = mm

def claw(closed):
    servo_angle(claw_servo, 135 if closed else 45)
    sleep_ms(400)`,
  grip: `def grab():
    set_angle(135)      # рамка опущена
    sleep_ms(700)

def release():
    set_angle(60)       # рамка поднята
    sleep_ms(700)`,
  arm: `def make_servo(pin):
    s = PWM(Pin(pin))
    s.freq(50)
    return s

shoulder, elbow, lifter = make_servo(16), make_servo(17), make_servo(18)

def angle(s, deg):
    """0...180 градусов = 500...2500 мкс."""
    s.duty_ns(int((500 + deg * 2000 / 180) * 1000))`,
  ik: `BASE_X, BASE_Y, L = 112, 290, 160   # ось плеча и длина звена, мм

def joints(x, y):
    """Обратная задача: углы серв плеча и локтя для точки (x, y)."""
    dx, dy = x - BASE_X, BASE_Y - y
    bend = acos((dx * dx + dy * dy - 2 * L * L) / (2 * L * L))
    return degrees(atan2(dx, dy) - bend / 2) + 135, degrees(bend)`,
  armgo: `HOME = 102, 235          # здесь рука сложена и стоит в зоне 1
tool = [102, 235, 40]     # где сейчас инструмент: x, y, высота

def move_to(x, y, speed=250):
    """По прямой, новая точка каждые 20 мс."""
    x0, y0, _ = tool
    n = int(sqrt((x - x0) ** 2 + (y - y0) ** 2) / speed / 0.02) + 1
    for i in range(1, n + 1):
        a, b = joints(x0 + (x - x0) * i / n, y0 + (y - y0) * i / n)
        angle(shoulder, a)
        angle(elbow, b)
        sleep_ms(20)
    tool[0], tool[1] = x, y
    sleep_ms(200)

def lift(z):
    """Высота инструмента над полем: 0...60 мм, 3 градуса сервы на миллиметр."""
    angle(lifter, z * 3)
    sleep_ms(int(abs(z - tool[2]) * 13) + 60)
    tool[2] = z`,
  mag: `magnet = Pin(21, Pin.OUT, value=0)

def take(x, y, z=5):
    """Взять шашку, верх которой на высоте z."""
    move_to(x, y)
    lift(z)
    magnet.on()
    sleep_ms(80)
    lift(25)

def put(x, y, z=5):
    """Опустить шашку: её верх окажется на высоте z."""
    move_to(x, y)
    lift(z)
    magnet.off()
    sleep_ms(80)
    lift(25)`,
  sheet: `import camera

def to_mm(u, v):
    """Точка снимка → координаты устройства."""
    return u / 2 - 80, 240 - v / 2

def find_sheet(photo):
    """Где лежит лист: точка метки 27 и поворот в радианах."""
    m = {k: to_mm(u, v) for k, u, v, a in photo.markers()}
    (x0, y0), (x1, y1) = m[27], m[28]
    return x0, y0, atan2(y1 - y0, x1 - x0)

def cell(n, k):
    """Столбец n и строка k (А = 1) → координаты устройства."""
    x0, y0, t = sheet
    x, y = 28 * n, 28 * k
    return x0 + x * cos(t) - y * sin(t), y0 + x * sin(t) + y * cos(t)`,
  look: `def color_at(photo, x, y):
    """Цвет шашки в точке (x, y) или None, если её там нет."""
    r, g, b = photo.rgb((x + 80) * 2, (240 - y) * 2)
    hi, lo = max(r, g, b), min(r, g, b)
    if hi - lo < 50:
        return None                 # серое, белое или чёрное
    if r == hi:
        if g > 0.6 * r:
            return "yellow"
        return "purple" if b > 0.6 * r else "red"
    return "green" if g == hi else "blue"

def scan(photo):
    """Все шашки на поле: список (столбец, строка, цвет)."""
    found = []
    for n in range(9):
        for k in range(1, 7):
            c = color_at(photo, *cell(n, k))
            if c:
                found.append((n, k, c))
    return found`,
  pen: `def segment(x0, y0, x1, y1):
    """Отрезок маркером: подъехать, опустить, провести, поднять."""
    move_to(x0, y0)
    lift(0)
    move_to(x1, y1, 120)
    lift(10)`,
  circle: `def circle(xc, yc, r, speed=120):
    move_to(xc + r, yc)
    lift(0)
    n = int(2 * pi * r / speed / 0.02)      # точек через 20 мс
    for i in range(n + 1):
        t = 2 * pi * i / n
        a, b = joints(xc + r * cos(t), yc + r * sin(t))
        angle(shoulder, a)
        angle(elbow, b)
        sleep_ms(20)
    sleep_ms(200)
    lift(10)`,
  dark: `import camera

def is_dark(photo, x, y):
    """Чёрное ли место (x, y) на бланке."""
    return sum(photo.rgb((x + 80) * 2, (240 - y) * 2)) < 250`,
  cross: `def next_cross(power=45):
    """Доехать до перекрёстка и встать на него осью колёс."""
    follow_to_cross(power)
    go(74)                  # 62 мм до датчиков и половина линии`,
};
const NEEDS = { rgb: ['neo'], enc: ['arr', 'pi'], go: ['pi'] }; 
// строка, с которой в готовой заготовке начинается место для ученика
export const mainLine = new Map(); const nl = s => s.split('\n').length - 1;
export function py(parts, main) {
  const body = parts.map(p => P[p]).join('\n\n') + (parts.length ? '\n\n' : '') + main.replace(/^\n/, ''); const has = r => r.test(body); const m = ['Pin', 'PWM', 'ADC', 'I2C', 'Timer', 'time_pulse_us', 'disable_irq', 'enable_irq'].filter(n => new RegExp('\\b' + n + '\\b').test(body)); const t = ['sleep', 'sleep_ms', 'sleep_us', 'ticks_ms', 'ticks_us', 'ticks_diff', 'ticks_add'].filter(n => new RegExp('\\b' + n + '\\b').test(body)); const h = [];
  if (m.length) h.push('from machine import ' + m.join(', ')); if (t.length) h.push('from time import ' + t.join(', ')); if (has(/\bNeoPixel\b/)) h.push('from neopixel import NeoPixel'); if (has(/\barray\(/)) h.push('from array import array'); const mt = ['pi', 'sin', 'cos', 'acos', 'atan2', 'sqrt', 'radians', 'degrees'].filter(n => new RegExp('\\b' + n + '\\b').test(body)); if (mt.length) h.push('from math import ' + mt.join(', ')); const own = []; const rest = body.replace(/^import \w+\n+/gm, l => { own.push(l.trim()); return ''; }); h.push(...own); const head = h.length ? h.join('\n') + '\n\n' : '', out = head + rest.trimEnd() + '\n'; if (parts.length) mainLine.set(out, nl(head) + nl((parts.map(p => P[p]).join('\n\n') + '\n\n').replace(/^import \w+\n+/gm, '')) + 1); return out;
}
void NEEDS;
const C = {
  btn: `const int SB1 = 12, SB2 = 13;   // нажата = HIGH

void waitButton(int pin) {
  while (!digitalRead(pin)) delay(5);
  delay(30);                    // пережидаем дребезг
  while (digitalRead(pin)) delay(5);
  delay(30);
}`,
  rgb: `#include <Adafruit_NeoPixel.h>
Adafruit_NeoPixel leds(8, 22, NEO_GRB + NEO_KHZ800);   // HL8...HL15 = 0...7

void fillAll(int r, int g, int b) {
  for (int i = 0; i < 8; i++) leds.setPixelColor(i, r, g, b);
  leds.show();
}

void showCount(int n) {
  for (int i = 0; i < 8; i++) leds.setPixelColor(i, 0, i < n ? 40 : 0, 0);
  leds.show();
}`,
  mot: `void motorsBegin() {
  analogWriteFreq(20000);
  analogWriteRange(1000);
}

// power от -100 до 100; ноль тормозит
void motor(int a, int b, float power) {
  power = constrain(power, -100, 100);
  int duty = fabs(power) * 10;
  analogWrite(a, power >= 0 ? 1000 : 1000 - duty);
  analogWrite(b, power >= 0 ? 1000 - duty : 1000);
}

void drive(float left, float right) {
  motor(10, 11, left);    // X1
  motor(14, 15, right);   // X2
}`,
  enc: `volatile long ticksL = 0, ticksR = 0;
void onLeft()  { ticksL += digitalRead(3) ? 1 : -1; }
void onRight() { ticksR += digitalRead(7) ? -1 : 1; }

void encodersBegin() {
  pinMode(2, INPUT); pinMode(3, INPUT); pinMode(6, INPUT); pinMode(7, INPUT);
  attachInterrupt(digitalPinToInterrupt(2), onLeft, RISING);
  attachInterrupt(digitalPinToInterrupt(6), onRight, RISING);
}

const float TICKS_MM = 825.5 / (2 * PI * 31.4);   // отсчётов на миллиметр

void resetTicks() {
  noInterrupts();
  ticksL = ticksR = 0;
  interrupts();
}`,
  go: `// Левое и правое колёса проходят заданный путь, скорости согласованы
void moveWheels(float leftMm, float rightMm, float power) {
  resetTicks();
  float tl = fabs(leftMm) * TICKS_MM, tr = fabs(rightMm) * TICKS_MM;
  int sl = leftMm >= 0 ? 1 : -1, sr = rightMm >= 0 ? 1 : -1;
  float target = max(tl, tr);
  unsigned long begin = millis();
  while (millis() - begin < 12000) {
    float l = tl > 0 ? abs(ticksL) / tl : 1;
    float r = tr > 0 ? abs(ticksR) / tr : 1;
    float done = (l + r) / 2;
    if (done >= 1) break;
    float p = min(power, min(14 + (1 - done) * target * 0.12f, 16 + done * target * 0.2f));
    float e = (r - l) * target * 0.6;
    drive(sl * (p + e) * tl / target, sr * (p - e) * tr / target);
    delay(4);
  }
  drive(0, 0);
  delay(120);
}

void go(float mm, float power = 40) { moveWheels(mm, mm, power); }

// плюс — вправо, минус — влево
void turn(float deg, float power = 30) {
  float arc = PI * 179 * deg / 360;
  moveWheels(arc, -arc, power);
}`,
  line: `const int LINE_L = 26, LINE_R = 27;
const float WHITE_LVL = 4000, BLACK_LVL = 48000;   // результат калибровки

// 0 — белое, 100 — чёрное
float normLine(int raw) {
  return constrain((raw - WHITE_LVL) * 100 / (BLACK_LVL - WHITE_LVL), 0, 100);
}`,
  follow: `float prevError = 0, lineL, lineR;

// один шаг ПД-регулятора
void lineStep(float power = 35, float kp = 0.35, float kd = 1.6) {
  lineL = normLine(analogRead(LINE_L));
  lineR = normLine(analogRead(LINE_R));
  float error = lineL - lineR;          // плюс: линия слева
  float u = kp * error + kd * (error - prevError);
  prevError = error;
  drive(power - u, power + u);
  delay(4);
}

void followToCross(float power = 35) {
  do lineStep(power); while (!(lineL > 70 && lineR > 70));
}`,
  us: `const int TRIG = 9, ECHO = 8;

void sonarBegin() { pinMode(TRIG, OUTPUT); pinMode(ECHO, INPUT); }

// расстояние, см; 999 — нет эха
float distanceCm() {
  digitalWrite(TRIG, HIGH);
  delayMicroseconds(10);
  digitalWrite(TRIG, LOW);
  unsigned long t = pulseIn(ECHO, HIGH, 30000);
  return t ? t / 58.0 : 999;
}

float distanceMed() {
  float v[5];
  for (int i = 0; i < 5; i++) { v[i] = distanceCm(); delay(12); }
  for (int i = 0; i < 4; i++)
    for (int j = 0; j < 4 - i; j++)
      if (v[j] > v[j + 1]) { float t = v[j]; v[j] = v[j + 1]; v[j + 1] = t; }
  return v[2];
}`,
  sharp: `const int SHARP = 28;

float sharpCm() {
  long total = 0;
  for (int i = 0; i < 20; i++) total += analogRead(SHARP);
  float u = total / 20.0 * 3.3 / 65535;
  return 27.726 * pow(u, -1.2045);
}`,
  oled: `#include <Wire.h>
#include <Adafruit_SSD1306.h>
Adafruit_SSD1306 display(128, 32, &Wire);

void displayBegin() {
  Wire.setSDA(4);
  Wire.setSCL(5);
  display.begin(SSD1306_SWITCHCAPVCC, 0x3C);
  display.clearDisplay();
  display.setTextColor(SSD1306_WHITE);
}`,
  imu: `#include <Wire.h>
const int IMU = 0x29;

void imuBegin() {
  Wire.setSDA(4);
  Wire.setSCL(5);
  Wire.begin();
  Wire.beginTransmission(IMU);
  Wire.write(0x3D);            // регистр режима
  Wire.write(0x08);            // IMU: гироскоп и акселерометр
  Wire.endTransmission();
  delay(30);
}

float heading() {              // 0...360, растёт по часовой стрелке
  Wire.beginTransmission(IMU);
  Wire.write(0x1A);
  Wire.endTransmission(false);
  Wire.requestFrom(IMU, 2);
  int lo = Wire.read(), hi = Wire.read();
  return (lo | hi << 8) / 16.0;
}`,
  servo: `#include <Servo.h>
Servo servo;

void servoBegin() { servo.attach(20, 580, 2450); }

// 0...225 градусов = 580...2450 мкс
void setAngle(float angle) {
  servo.writeMicroseconds(580 + angle * (2450 - 580) / 225);
}`,
  lift: `#include <Servo.h>
Servo liftServo, clawServo;
float height = 0;

// 0...225 градусов = 580...2450 мкс
void servoAngle(Servo &s, float angle) { s.writeMicroseconds(580 + angle * 1870 / 225); }

// поднять клешню: 0 — внизу (45 градусов), 60 мм — вверху (135)
void lift(float mm) {
  servoAngle(liftServo, 45 + mm * 1.5);
  delay(fabs(mm - height) * 9 + 150);
  height = mm;
}

void claw(bool closed) {
  servoAngle(clawServo, closed ? 135 : 45);
  delay(400);
}

void liftBegin() {
  liftServo.attach(20, 580, 2450);
  clawServo.attach(21, 580, 2450);
}`,
  grip: `void grab()    { setAngle(135); delay(700); }   // рамка опущена
void release() { setAngle(60);  delay(700); }   // рамка поднята`,
  arm: `#include <Servo.h>
Servo shoulder, elbow, lifter;

void angle(Servo &s, float deg);

void armBegin() {
  shoulder.attach(16, 500, 2500);
  elbow.attach(17, 500, 2500);
  lifter.attach(18, 500, 2500);
  angle(shoulder, 45);     // сложенное положение
  angle(elbow, 160);
  angle(lifter, 120);
}

// 0...180 градусов = 500...2500 мкс
void angle(Servo &s, float deg) {
  s.writeMicroseconds(500 + deg * 2000 / 180);
}`,
  ik: `const float BASE_X = 112, BASE_Y = 290, L = 160;   // ось плеча и длина звена, мм

// обратная задача: углы серв плеча и локтя для точки (x, y)
void joints(float x, float y, float &a, float &b) {
  float dx = x - BASE_X, dy = BASE_Y - y;
  float bend = acos((dx * dx + dy * dy - 2 * L * L) / (2 * L * L));
  a = (atan2(dx, dy) - bend / 2) * RAD_TO_DEG + 135;
  b = bend * RAD_TO_DEG;
}`,
  armgo: `const float HOME_X = 102, HOME_Y = 235;   // здесь рука сложена и стоит в зоне 1
float nowX = 102, nowY = 235, nowZ = 40;  // где сейчас инструмент

// по прямой, новая точка каждые 20 мс
void moveTo(float x, float y, float speed = 250) {
  float x0 = nowX, y0 = nowY, a, b;
  int n = sqrt((x - x0) * (x - x0) + (y - y0) * (y - y0)) / speed / 0.02 + 1;
  for (int i = 1; i <= n; i++) {
    joints(x0 + (x - x0) * i / n, y0 + (y - y0) * i / n, a, b);
    angle(shoulder, a);
    angle(elbow, b);
    delay(20);
  }
  nowX = x;
  nowY = y;
  delay(200);
}

// высота инструмента над полем: 0...60 мм, 3 градуса сервы на миллиметр
void lift(float z) {
  angle(lifter, z * 3);
  delay(fabs(z - nowZ) * 13 + 60);
  nowZ = z;
}`,
  mag: `const int MAGNET = 21;

// взять шашку, верх которой на высоте z
void take(float x, float y, float z = 5) {
  moveTo(x, y);
  lift(z);
  digitalWrite(MAGNET, HIGH);
  delay(80);
  lift(25);
}

// опустить шашку: её верх окажется на высоте z
void put(float x, float y, float z = 5) {
  moveTo(x, y);
  lift(z);
  digitalWrite(MAGNET, LOW);
  delay(80);
  lift(25);
}`,
  sheet: `#include <Camera.h>
float sheetX = 0, sheetY = 0, sheetA = 0;   // точка метки 27 и поворот листа

// найти лист по меткам 27 и 28 на последнем снимке
void findSheet() {
  float x1 = 224, y1 = 0;
  for (int i = 0; i < camera.count(); i++) {
    float x = camera.x(i) / 2 - 80, y = 240 - camera.y(i) / 2;
    if (camera.id(i) == 27) { sheetX = x; sheetY = y; }
    if (camera.id(i) == 28) { x1 = x; y1 = y; }
  }
  sheetA = atan2(y1 - sheetY, x1 - sheetX);
}

// столбец n и строка k (А = 1) → координаты устройства
void cell(int n, int k, float &x, float &y) {
  float a = 28 * n, b = 28 * k;
  x = sheetX + a * cos(sheetA) - b * sin(sheetA);
  y = sheetY + a * sin(sheetA) + b * cos(sheetA);
}`,
  look: `// цвет шашки в точке (x, y): R, G, B, Y, P или 0, если её там нет
char colorAt(float x, float y) {
  int u = (x + 80) * 2, v = (240 - y) * 2;
  int r = camera.red(u, v), g = camera.green(u, v), b = camera.blue(u, v);
  int hi = max(r, max(g, b)), lo = min(r, min(g, b));
  if (hi - lo < 50) return 0;            // серое, белое или чёрное
  if (r == hi) {
    if (g > 0.6 * r) return 'Y';
    return b > 0.6 * r ? 'P' : 'R';
  }
  return g == hi ? 'G' : 'B';
}

char field[10][7];     // field[столбец][строка]: цвет или 0

void scan() {
  float x, y;
  for (int n = 0; n < 9; n++)
    for (int k = 1; k <= 6; k++) {
      cell(n, k, x, y);
      field[n][k] = colorAt(x, y);
    }
}`,
  pen: `// отрезок маркером: подъехать, опустить, провести, поднять
void segment(float x0, float y0, float x1, float y1) {
  moveTo(x0, y0);
  lift(0);
  moveTo(x1, y1, 120);
  lift(10);
}`,
  circle: `void circle(float xc, float yc, float r, float speed = 120) {
  float a, b;
  moveTo(xc + r, yc);
  lift(0);
  int n = 2 * PI * r / speed / 0.02;       // точек через 20 мс
  for (int i = 0; i <= n; i++) {
    float t = 2 * PI * i / n;
    joints(xc + r * cos(t), yc + r * sin(t), a, b);
    angle(shoulder, a);
    angle(elbow, b);
    delay(20);
  }
  delay(200);
  lift(10);
}`,
  dark: `#include <Camera.h>
// чёрное ли место (x, y) на бланке
bool isDark(float x, float y) {
  int u = (x + 80) * 2, v = (240 - y) * 2;
  return camera.red(u, v) + camera.green(u, v) + camera.blue(u, v) < 250;
}`,
  cross: `// доехать до перекрёстка и встать на него осью колёс
void nextCross(float power = 45) {
  followToCross(power);
  go(74);                   // 62 мм до датчиков и половина линии
}`,
};
export function cpp(parts, main) { const all = parts.map(p => C[p]).join('\n\n') + (parts.length ? '\n\n' : '') + main.replace(/^\n/, ''); const inc = []; const body = all.replace(/^#include .*\n/gm, l => { if (!inc.includes(l)) inc.push(l); return ''; }); const head = inc.join('') + (inc.length ? '\n' : ''), out = head + body.trimEnd() + '\n'; if (parts.length) { const pre = nl((parts.map(p => C[p]).join('\n\n') + '\n\n').replace(/^#include .*\n/gm, '')), at = main.replace(/^\n/, '').search(/^void setup\(/m); mainLine.set(out, nl(head) + pre + 1 + (at > 0 && main.length > 1500 ? nl(main.replace(/^\n/, '').slice(0, at)) : 0)); } return out; }
