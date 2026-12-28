// Второе ядро: _thread в Python и setup1/loop1 в C++. Эмулятор чипа считает только одно ядро, поэтому поведение проверяется здесь.
import { Session } from '../src/vm/session.js'; import { makeConfig } from '../src/sim/robot.js'; import { getField } from '../src/content/runner.js';
const run = async (lang, src, ms) => { const s = new Session({ field: getField('white'), cfg: makeConfig(), scene: { start: { x: 600, y: 400, th: 0 } }, seed: 1, lang, files: { [lang === 'py' ? 'main.py' : 'main.ino']: src } }); await s.start(); for (let t = 0; t < ms && !s.vm.halted; t += 20) s.run(20); return { out: s.text.trim(), all: s.lines.map(x => x[1]).join(''), halted: s.vm.halted, sim: s.sim }; };
let bad = 0; const eq = (n, a, b) => { if (JSON.stringify(a) !== JSON.stringify(b)) { bad++; console.log(`FAIL ${n}\n  есть: ${JSON.stringify(a)}\n  надо: ${JSON.stringify(b)}`); } };
const PY = `import _thread, time
lock = _thread.allocate_lock(); n = 0; done = False
def w(k, c):
    global n, done
    print('id', _thread.get_ident(), k)
    for i in range(c):
        with lock: n += 1
        time.sleep_us(50)
    done = True
print(_thread.start_new_thread(w, ('a', 200)), _thread.get_ident())
try: _thread.start_new_thread(w, ('b', 1))
except OSError as e: print(e)
for i in range(200):
    with lock: n += 1
    time.sleep_us(70)
while not done: pass
print(n, lock.locked())
def bad(): time.sleep_ms(5); 1 / 0
time.sleep_ms(1); _thread.start_new_thread(bad, ()); time.sleep_ms(10)
def ex(): _thread.exit()
_thread.start_new_thread(ex, ()); time.sleep_ms(1)
def late():
    for i in range(3): time.sleep_ms(100); print('t', i)
_thread.start_new_thread(late, ()); print('main end')
`;
let r = await run('py', PY, 2000); eq('поток', r.out, '2 1\nid 2 a\ncore1 in use\n400 False\nmain end\nt 0\nt 1\nt 2'); eq('ошибка в потоке', /Unhandled exception in thread started by <function bad>[\s\S]*ZeroDivisionError: divide by zero/.test(r.all), true); eq('программа закончилась вместе с потоком', r.halted, true);
r = await run('py', `import _thread, time
from machine import Pin, PWM
def blink():
    p = Pin(25, Pin.OUT)
    while True: p.toggle(); time.sleep_ms(50)
_thread.start_new_thread(blink, ())
a, b = PWM(Pin(8), freq=1000), PWM(Pin(9), freq=1000)
a.duty_u16(30000); t = time.ticks_us(); c = 0
while time.ticks_diff(time.ticks_us(), t) < 300000: c += 1
print(c > 1000, time.ticks_diff(time.ticks_us(), t) < 300100)
`, 1000); eq('оба ядра идут в одном времени', r.out, 'True True');
r = await run('cpp', `volatile int n = 0, k = 0;
void setup() { Serial.begin(115200); }
void loop() { delay(100); Serial.print(get_core_num()); Serial.print(' '); Serial.print(n); Serial.print(' '); Serial.println(k); }
void setup1() { k = get_core_num(); }
void loop1() { n++; delay(10); }`, 320); eq('setup1 и loop1', r.out.replace(/\r/g, ''), '0 10 1\n0 20 1\n0 30 1');
r = await run('py', "from machine import WDT\nfrom time import sleep_ms\nw = WDT(timeout=100)\nfor i in range(5): sleep_ms(60); w.feed()\nprint('жив')\nwhile True: pass", 1000); eq('сторожевой таймер', [r.out, r.halted, /Сторожевой таймер/.test(r.all), r.sim.t >= 399e3 && r.sim.t <= 421e3], ['жив', true, true, true]);
// отладка: точка останова в потоке, шаги по тому же ядру, переменные этого ядра
const dbg = async (lang, src, line, kinds) => { const file = lang === 'py' ? 'main.py' : 'main.ino', s = new Session({ field: getField('white'), cfg: makeConfig(), scene: { start: { x: 600, y: 400, th: 0 } }, seed: 1, lang, files: { [file]: src } }); await s.start(); const vm = s.vm, log = []; vm.onPause = (f, l) => log.push(l); vm.setBreaks(file, new Set([line])); const go = () => { for (let i = 0; i < 200 && !(vm.flags & 8) && !vm.halted; i++) s.run(5); }; go(); const v = vm.vars().filter(x => x.n === 'k').map(x => x.v).join(); for (const k of kinds) { if (k === 'clear') { vm.setBreaks(file, new Set()); continue; } vm.resume(k); go(); } vm.resume('run'); s.run(50); return [log, v, !!vm.error]; };
eq('отладка потока', await dbg('py', `import _thread, time
def w():
    k = 7
    time.sleep_ms(3)
    k += 1
    k += 1
    k += 1
    while True: time.sleep_ms(9)
_thread.start_new_thread(w, ())
while True:
    time.sleep_us(100)
`, 5, ['over', 'over']), [[5, 6, 7], '7', false]);
eq('отладка главного ядра при потоке', await dbg('py', `import _thread, time
def w():
    while True:
        time.sleep_us(30)
_thread.start_new_thread(w, ())
k = 1
k = 2
k = 3
while True: pass
`, 6, ['over', 'into']), [[6, 7, 8], '', false]);
eq('поток кончился во время шага', await dbg('py', `import _thread, time
def w():
    time.sleep_ms(1)
    k = 5
_thread.start_new_thread(w, ())
n = 0
while True:
    time.sleep_ms(1)
`, 4, ['clear', 'over']).then(x => [x[0].length, x[0][0], x[2]]), [2, 4, false]);
eq('отладка loop1', await dbg('cpp', `void setup() {}
void loop() { delay(1); }
void loop1() {
  int k = 3;
  k++;
  k++;
  delay(5);
}`, 5, ['over', 'clear']), [[5, 6], '3', false]);
console.log(`второе ядро: ошибок ${bad}`); process.exit(bad ? 1 : 0);
