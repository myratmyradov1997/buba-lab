// Сборка всех программ C++ настоящим компилятором для Pico 2 (ядро arduino-pico).
// node tests/chip/compile.mjs [id…]      нужен arduino-cli с ядром rp2040:rp2040 и библиотеки Adafruit SSD1306, GFX, NeoPixel.
// Программы собираются по одной и с низким приоритетом; SHARD=2/4 — вторая четверть списка, CJOBS — потоков у компилятора. Удачные сборки запоминаются в tmp/chip/ok.json, повторный запуск их пропускает.
import fs from 'node:fs'; import path from 'node:path'; import crypto from 'node:crypto'; import { spawn } from 'node:child_process'; import { fileURLToPath } from 'node:url';
import { programs } from './programs.mjs';
const CLI = process.env.ARDUINO_CLI || ['/Applications/Arduino IDE.app/Contents/Resources/app/lib/backend/resources/arduino-cli', '/opt/homebrew/bin/arduino-cli', '/usr/local/bin/arduino-cli', '/usr/bin/arduino-cli'].find(f => fs.existsSync(f)) || 'arduino-cli';
export const TMP = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../tmp/chip'); fs.mkdirSync(TMP, { recursive: true });
const quiet = process.platform === 'darwin' ? ['/usr/sbin/taskpolicy', '-c', 'utility'] : ['nice', '-n', '19'];
export const PICO2 = 'rp2040:rp2040:rpipico2', PICO = 'rp2040:rp2040:rpipico:freq=125';
// files — дополнительные файлы проекта, props — свойства сборки; возвращает {ok, err, uf2}
export function build(name, src, { fqbn = PICO2, files = {}, props = [], keep = false } = {}) {
  const id = name.replace(/\W/g, '_'), tag = fqbn.split(':')[2], dir = path.join(TMP, 'src-' + tag, id), out = path.join(TMP, 'out-' + tag, id), bp = path.join(TMP, 'build-' + tag); fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(dir, { recursive: true }); fs.writeFileSync(path.join(dir, id + '.ino'), src); for (const [n, s] of Object.entries(files)) fs.writeFileSync(path.join(dir, n), s);
  const a = [...quiet, CLI, 'compile', '--jobs', process.env.CJOBS || '1', '--fqbn', fqbn, '--warnings', 'default', '--build-path', bp, ...props.flatMap(p => ['--build-property', p]), ...(keep ? ['--output-dir', out] : []), dir];
  return new Promise(res => { let s = ''; const p = spawn(a[0], a.slice(1)); p.stdout.on('data', d => { s += d; }); p.stderr.on('data', d => { s += d; }); p.on('close', c => { const L = s.split('\n'), err = L.filter(l => /error|undefined reference|warning/i.test(l) && l.includes(id)).map(l => l.replace(/^.*?([\w.]+:\d+)/, '$1')); fs.rmSync(dir, { recursive: true, force: true }); res({ name, ok: c === 0, err, raw: c ? s.slice(-2500) : '', uf2: path.join(out, id + '.ino.uf2') }); }); });
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const [sn, sk] = (process.env.SHARD || '1/1').split('/').map(Number), only = process.argv.slice(2), file = path.join(TMP, 'ok.json'), done = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file)) : {}, P = programs('cpp').filter(p => !only.length || only.some(o => p.name.includes(o))).filter((_, i) => i % sk === sn - 1); let bad = 0, warn = 0;
  for (const p of P) { const k = crypto.createHash('sha1').update(p.code).digest('hex'); if (done[k]) { if (done[k] !== 1) { warn++; console.log('warn', p.name, '\n   ' + done[k].join('\n   ')); } continue; } const r = await build(p.name, p.code); if (r.ok) { done[k] = r.err.length ? r.err.slice(0, 6) : 1; fs.writeFileSync(file, JSON.stringify(done)); } else bad++; if (!r.ok || r.err.length) { warn++; console.log(r.ok ? 'warn' : 'FAIL', p.name, '\n   ' + (r.err.slice(0, 6).join('\n   ') || r.raw)); } }
  console.log(`настоящий компилятор: программ ${P.length}, не собрались ${bad}, с предупреждениями ${warn - bad}`); process.exitCode = bad ? 1 : 0;
}
