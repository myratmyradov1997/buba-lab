// Числа, строки и форматирование: каждая строка вывода на чипе и в тренажёре должна совпасть.
// node tests/chip/lang.mjs [py|cpp]
import { readFileSync } from 'node:fs'; import { Session } from '../../src/vm/session.js'; import { ChipSession } from './chip.mjs'; import { makeConfig } from '../../src/sim/robot.js'; import { getField } from '../../src/content/runner.js'; import { SSD1306_PY } from '../../src/content/ssd1306.js';
const PY = readFileSync(new URL('lang-py.txt', import.meta.url), 'utf8').trimEnd().split('\n'); // по выражению на строке
const CPP = `1 / 3|1.0 / 3|7 / 2|-7 / 2|-7 % 3|5.0f / 2|3.14159f|3.14159, 4|2.675, 2|0.5, 0|1.5, 0|2.5, 0|-0.004f|1e10|5e9f|-1e12|NAN|1.0 / 0.0|100000L * 30000|(int32_t)3000000000UL|(uint8_t)300|(int8_t)200|(int16_t)40000|(uint16_t)-1|-1 >> 1|1u - 2|255, HEX|-1, HEX|5, BIN|8, OCT|'A'|(int)'A'|'A' + 1|(char)('A' + 1)|true|String(3.14159)|String(3.14159, 3)|String(42) + "x"|String(255, HEX)|String("abc").length()|String("abc").substring(1)|String("a,b").indexOf(',')|String("abc").toUpperCase|String("42").toInt()|String("2.5x").toFloat()|String('c')|String(1.0f / 3, 6)|abs(-5)|abs(-2.5)|min(3, 7)|max(2, 1)|constrain(150, 0, 100)|map(512, 0, 1023, 0, 180)|map(-5, 0, 10, 0, 100)|sq(5)|round(2.5)|round(-2.5)|sqrt(2)|pow(2, 10)|sin(1.0)|atan2(1.0, -1.0)|fmod(-7.0, 3.0)|floor(-1.5)|ceil(1.2)|PI, 6|DEG_TO_RAD, 8|(int)3.99|(int)-3.99|(long)1e9|0x7fffffff + 0|sizeof(int)|sizeof(double)|sizeof(long)|3 > 2|!5|~5|1 << 10|7 & 3|5 ^ 1|10 > 5 ? 1.5 : 2|millis() < 100000|bitRead(5, 2)|lowByte(0x1234)|highByte(0x1234)|isDigit('5')|String(2.25, 1)|String(0.125)|String(-1.005, 2)|String(-7)|String(-1, HEX)|String(5, BIN)|0.1f, 10|1.0 / 7, 8|-2.5, 0|4294967040.0|0.999, 2|0.995, 2|99.995, 2|1e-9, 12|(float)1e-3, 3|100.0f / 3|60000 / 16|23.0 * 1.8 + 32|(int)(0.1 + 0.7) * 10|(int)((0.1 + 0.7) * 10)`.split('|').filter(x => !x.endsWith('toUpperCase'));
const FMT = ['"%5.1f|%-5d|%05d", 2.25, 7, 42', '"%.2f %.2f %.2f", 2.675, 0.125, 0.375', '"%.0f %.0f %.0f", 0.5, 1.5, 2.5', '"%x %X %o %#x", 255, 255, 8, 255', '"%e %g %g", 12345.678, 0.00001234, 1234567.0', '"%s|%10s|%-10s|%.2s", "abc", "abc", "abc", "abc"', '"%c%c %%", 65, \'b\'', '"%+d %+.1f % d", 5, -2.0, 7', '"%ld %lu %u", -5L, 4000000000UL, 7u', '"%*d|%-*d|", 5, 42, 5, 42', '"%6.2f|%-8.3f|%08.3f", -3.14159, 2.71828, -1.5', '"%d %i", -2147483647, 12', '"%f", 1.0 / 3', '"%5s|%5c|", "ab", \'x\'', '"%.3f", 1e-4', '"%lld", 1234567890123LL', '"%hhu %hd", 300, 70000', '"%5.3d|%.0f|%#.0f|%#g", 7, 2.5, 3.0, 1.0', '"%g %g %g %g", 0.0, 100000.0, 1000000.0, 0.0001', '"%.3g|%10.2e|%-10.1f|", 3.14159, 1234.5, 2.25', '"%E %G", 1.5, 1e-10', '"%5d|%+5d|% 05d", -42, 42, 42', '"%.1f %.1f %.1f %.1f", 0.05, 0.15, 0.25, 0.35', '"%f %f", 1.0 / 0.0, -1.0 / 0.0'];
const kinds = process.argv[2] ? [process.argv[2]] : ['py', 'cpp']; let bad = 0, n = 0; const near = (a, b) => { // последний знак синусов и логарифмов у RP2040, RP2350 и компьютера может отличаться
  const re = /-?\d+\.\d+(?:e[+-]?\d+)?/g, x = (a || '').match(re), y = (b || '').match(re); return x && y && x.length === y.length && a.replace(re, '#') === b.replace(re, '#') && x.every((v, i) => Math.abs(v - y[i]) <= 2.5e-7 * Math.max(Math.abs(v), 1e-1)); };
const HEAD = `import math, time, machine, random
def f(a):
    return a
def g(a, b, c=3):
    return a
def h(*, k):
    return k
class Cls:
    pass
def raise_():
    raise ValueError('беда', 1)
def raise2():
    raise ValueError
def raise3():
    raise 5
def assert_():
    assert 1 == 2, 'не равно'
def unpack2():
    a, b = 1, 2, 3
def unpack3():
    a, b = [1]
def local_():
    print(zzz)
    zzz = 1
def rec():
    return rec()
def random_():
    random.shuffle([1, 2])
def show(n, s):
    try:
        r = eval(s)
        print('<%d>' % n, r)
    except Exception as e:
        print('<%d>' % n, type(e).__name__, e)
def run(n, s):
    try:
        exec(s, {'math': math, 'f': f})
        print('<%d>' % n, 'принято')
    except Exception as e:
        print('<%d>' % n, type(e).__name__)
`, PART = 150; // строки с >>> — это программы: важно, принимает ли их плата и что они выводят
const py = (list, k0) => HEAD + list.map((x, i) => x.startsWith('>>> ') ? `print('<${k0 + i}>'); run(${k0 + i}, ${JSON.stringify(x.slice(4).replaceAll('⏎', '\n'))})` : `show(${k0 + i}, ${JSON.stringify(x)})`).join('\n') + `\nprint('<end>')\n`;
const cpp = `void setup() {\n  Serial.begin(115200);\n${[...CPP.map(x => `println(${x})`), ...FMT.map(x => `printf(${x})`)].map((x, i) => `  Serial.print("<${i}> "); Serial.${x};${x.startsWith('printf') ? ' Serial.println();' : ''}`).join('\n')}\n  Serial.println("<end>");\n}\nvoid loop() { delay(100); }\n`;
const [SI, SN] = (process.env.SHARD || '1/1').split('/').map(Number); // SHARD=1/3 — только каждая третья порция, чтобы считать части одновременно
for (const lang of kinds) for (let k0 = 0; k0 < (lang === 'py' ? PY.length : 1); k0 += PART) {
  if (k0 / PART % SN !== SI - 1) continue;
  const list = lang === 'py' ? PY.slice(k0, k0 + PART) : [...CPP, ...FMT], src = lang === 'py' ? py(list, k0) : cpp, P = { field: getField('white'), cfg: makeConfig(), scene: { start: { x: 600, y: 400, th: 0 } }, seed: 1, lang }; let image; if (lang === 'cpp') { const { wrap } = await import('./gate.mjs'); const b = await wrap('lang', src); if (!b.ok) { console.log('не собралась', b.err.join('\n'), b.raw); process.exit(1); } image = b.uf2; }
  const out = async s => { await s.start(); for (let t = 0; t < 20000 && !s.text.includes('<end>'); t += 20) s.run(20); if (!s.text.includes('<end>')) { bad++; console.log('не дошла до конца:', s.text.slice(-200), s.vm.error || ''); } const o = {}; for (const m of s.text.matchAll(/<(\d+)> ?([^\n]*(?:\n(?!<(?:\d+|end)>)[^\n]*)*)/g)) o[m[1]] = (o[m[1]] || '') + m[2].trimEnd().replace(/\r/g, '').replace(/\nTraceback \(most recent call last\):(?:\n  File .*)*\n\w+(?:: .*)?/g, '').replace(/^SyntaxError .*$/m, 'SyntaxError').replace(/ at (?:0x)?[0-9a-f]{8}/g, ' at #'); return o; };
  const A = await out(new Session({ ...P, files: { [lang === 'py' ? 'main.py' : 'main.ino']: src } })), B = await out(new ChipSession({ ...P, src, image, ssd: SSD1306_PY })); list.forEach((x, i) => { i += k0; n++; if (A[i] !== B[i] && !near(A[i], B[i])) { bad++; console.log(`${lang} ${x}\n     тренажёр: ${JSON.stringify(A[i])}\n     чип:      ${JSON.stringify(B[i])}`); } });
}
console.log(`язык: строк ${n}, отличаются ${bad}`); process.exit(bad ? 1 : 0);
