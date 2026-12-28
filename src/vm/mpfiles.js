// Файлы во флеш-памяти Pico. Поведение взято из LittleFS в MicroPython 1.29 (extmod/vfs_lfsx.c, vfs_lfsx_file.c, py/stream.c):
// данные хранятся байтами, запись попадает на флеш при flush() и close(), каталог отсортирован по именам.
import { NType, PyBytes, PyList, PyTuple, PyIter, perr, int, typeName } from './pyobj.js';
const enc = new TextEncoder(), dec = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }), latin = u => { let s = ''; for (const c of u) s += String.fromCharCode(c); return s; };

export function installFiles(vm, bytesOf) {
  const bin = new Set(), dirs = new Set(), opened = new Set(); let cwd = '';
  const err = (n, hint) => perr('OSError', n, hint);
  const path = p => { if (typeof p !== 'string') { if (p instanceof PyBytes) p = latin(p.b); else throw perr('TypeError', `can't convert '${typeName(p)}' object to str implicitly`, 'Имя файла — это строка в кавычках.'); } const a = []; for (const x of (p[0] === '/' ? p : cwd + '/' + p).split('/')) { if (x === '..') a.pop(); else if (x && x !== '.') a.push(x); } return a.join('/'); };
  const up = p => p.includes('/') ? p.slice(0, p.lastIndexOf('/')) : '', isDir = d => d === '' || dirs.has(d) || [...vm.files.keys()].some(k => k.startsWith(d + '/'));
  const load = n => { const s = vm.files.get(n); return bin.has(n) ? Uint8Array.from(s, c => c.charCodeAt(0)) : enc.encode(s); };
  const save = f => { const u = f.buf.subarray(0, f.len); let s; try { s = dec.decode(u); bin.delete(f.name); } catch { s = latin(u); bin.add(f.name); } vm.files.set(f.name, s); f.dirty = false; };
  const chk = f => { if (f.closed) throw perr('ValueError', f.mem ? 'I/O operation on closed file' : undefined, `Файл ${f.name} уже закрыт. Открой его заново.`); };
  const out = (f, u) => { if (f.$t === TBin || f.$t === TByt) return new PyBytes(u.slice()); try { return dec.decode(u); } catch { throw perr('UnicodeError', undefined, 'В файле не текст. Открой его как двоичный: open(имя, "rb").'); } };
  const take = (f, n) => { const u = f.buf.subarray(f.pos, Math.min(f.len, f.pos + n)); f.pos += u.length; return u; };
  const line = (f, max = -1) => { chk(f); let e = f.pos; while (e < f.len && (max < 0 || e - f.pos < max)) if (f.buf[e++] === 10) break; return out(f, take(f, e - f.pos)); };
  const len = s => typeof s === 'string' ? s.length : s.b.length;
  const M = {
    read: (vm, f, a) => { chk(f); let n = a.length && a[0] !== null ? int(a[0]) : -1; if (n < 0) return out(f, take(f, f.len)); if (f.$t === TText || f.$t === TStr) { let e = f.pos; for (; n > 0 && e < f.len; n--) { e++; while (e < f.len && (f.buf[e] & 0xc0) === 0x80) e++; } n = e - f.pos; } return out(f, take(f, n)); },
    readinto: (vm, f, a) => { chk(f); const b = a[0] instanceof PyBytes ? a[0].b : bytesOf(vm, a[0]), u = take(f, Math.min(b.length, a.length > 1 ? int(a[1]) : b.length)); b.set(u); return u.length; },
    readline: (vm, f, a) => line(f, a.length ? int(a[0]) : -1),
    readlines: (vm, f) => { const r = []; for (;;) { const s = line(f); if (!len(s)) return new PyList(r); r.push(s); } },
    write: (vm, f, a) => {
      chk(f); if (typeof a[0] !== 'string' && !(a[0] instanceof PyBytes) && !(a[0] && a[0].a && a[0].code)) throw perr('TypeError', 'object with buffer protocol required', 'В файл записываются строки. Преврати число в строку: str(x).');
      if (!f.w) vm.sim && vm.sim.notice && vm.sim.notice('ro' + f.name, `Файл ${f.name} открыт для чтения. Чтобы записывать, открой его так: open('${f.name}', 'w').`);
      const u = typeof a[0] === 'string' ? enc.encode(a[0]) : bytesOf(vm, a[0]); if (f.app) f.pos = f.len; const end = f.pos + u.length; if (end > 1.4e6) throw err(28, 'На Pico закончилось место для файлов.');
      if (end > f.buf.length) { const b = new Uint8Array(Math.max(end, f.buf.length * 2, 256)); b.set(f.buf.subarray(0, f.len)); f.buf = b; } f.buf.set(u, f.pos); f.pos = end; f.len = Math.max(f.len, end); f.dirty = true; return f.mem ? u.length : vm.busy(60 + u.length * 2, u.length);
    },
    flush: (vm, f) => { chk(f); if (!f.dirty) return null; save(f); return vm.busy(5000, null); },
    close: (vm, f) => { if (f.closed) return null; f.closed = true; opened.delete(f); if (!f.dirty) return null; save(f); if (vm.onFile) vm.onFile(f.name); return vm.busy(5000, null); },
    seek: (vm, f, a) => { chk(f); const w = a.length > 1 ? int(a[1]) : 0, p = int(a[0]) + (w === 1 ? f.pos : w === 2 ? f.len : 0); if (p < 0) throw err(22); f.pos = p; return p; },
    tell: (vm, f) => { chk(f); return f.pos; }, __enter__: (vm, f) => f, __exit__: (vm, f) => M.close(vm, f),
  };
  const TText = new NType('TextIOWrapper', null, M), TBin = new NType('FileIO', null, M);
  // файлы в памяти: io.StringIO и io.BytesIO
  const MM = { ...M, write: (vm, f, a) => { const r = M.write(vm, f, a); return r; }, flush: (vm, f) => { chk(f); return null; }, close: (vm, f) => { f.closed = true; return null; }, getvalue: (vm, f) => { chk(f); return out(f, f.buf.subarray(0, f.len)); } }, mem = T => (vm, a) => { const v = a.length && typeof a[0] !== 'number' ? a[0] : null, u = v === null ? new Uint8Array(0) : typeof v === 'string' ? enc.encode(v) : bytesOf(vm, v).slice(); return { $t: T(), name: '', w: true, app: false, buf: u, len: u.length, pos: 0, closed: false, dirty: false, mem: true }; };
  const TStr = new NType('StringIO', mem(() => TStr), MM), TByt = new NType('BytesIO', mem(() => TByt), MM);
  for (const T of [TText, TBin, TStr, TByt]) { T.next = (vm, f) => { const s = line(f); return len(s) ? s : undefined; }; T.iter = (vm, f) => new PyIter(() => T.next(vm, f)); }
  TText.str = () => '<io.TextIOWrapper>'; TBin.str = () => '<io.FileIO>'; TStr.str = () => '<io.StringIO 0x20001a40>'; TByt.str = () => '<io.BytesIO 0x20001a40>';
  const open = (name, mode = 'r') => {
    const n = path(name); let acc = null, plus = false, b = false; for (const c of mode) { if ('rwxa'.includes(c)) { if (acc || plus) throw perr('ValueError', undefined, 'Режим открытия: r — чтение, w — запись заново, a — дописать в конец.'); acc = c; } else if (c === '+') plus = true; else if (c === 'b') b = true; else if (c === 't') b = false; } acc = acc || 'r';
    if (isDir(n)) throw err(21, `${name} — это папка, а не файл.`); const has = vm.files.has(n); if (!has && acc === 'r') throw err(2, `Файла ${name} нет на Pico (ошибка ENOENT). Проверь имя или сначала создай файл.`); if (!isDir(up(n))) throw err(2, `Папки ${up(n)} нет на Pico. Создай её: os.mkdir('${up(n)}').`); if (has && acc === 'x') throw err(17, `Файл ${name} уже есть.`);
    const buf = has && acc !== 'w' ? load(n) : new Uint8Array(0), f = { $t: b ? TBin : TText, name: n, w: acc !== 'r' || plus, app: acc === 'a', buf, len: buf.length, pos: 0, closed: false, dirty: has && acc === 'w' }; if (!has) vm.files.set(n, ''); opened.add(f); return f;
  };
  vm.closeFiles = () => { for (const f of opened) { if (f.dirty) save(f); f.closed = true; } opened.clear(); }; // так же поступает MicroPython при перезапуске
  const list = d => { const r = new Map(); for (const k of [...vm.files.keys(), ...dirs]) if (d === '' ? true : k.startsWith(d + '/')) { const s = d === '' ? k : k.slice(d.length + 1), i = s.indexOf('/'), n = i < 0 ? s : s.slice(0, i); if (n) r.set(n, isDir(d === '' ? n : d + '/' + n)); } return [...r].sort((a, b) => a[0] < b[0] ? -1 : 1); };
  const where = a => { const d = a.length ? path(a[0]) : cwd; if (!isDir(d)) throw err(vm.files.has(d) ? 20 : 2, `Папки ${d} нет на Pico.`); return d; };
  const none = n => err(2, `Файла ${n} нет на Pico (ошибка ENOENT).`);
  const remove = (vm, a) => { const n = path(a[0]); if (vm.files.has(n)) { vm.files.delete(n); bin.delete(n); if (vm.onFile) vm.onFile(n); return null; } if (n === '' || !isDir(n)) throw n === '' ? err(22) : none(n); if (list(n).length) throw err(39, `Папка ${n} не пустая: сначала удали из неё файлы.`); dirs.delete(n); return null; };
  const os = {
    listdir: (vm, a) => new PyList(list(where(a)).map(x => x[0])), remove, unlink: remove, rmdir: remove, getcwd: () => '/' + cwd,
    ilistdir: (vm, a) => { const d = where(a), l = list(d); let i = 0; return new PyIter(() => { const x = l[i++]; return x && new PyTuple([x[0], x[1] ? 16384 : 32768, 0, x[1] ? 0 : load(d === '' ? x[0] : d + '/' + x[0]).length]); }); },
    mkdir: (vm, a) => { const n = path(a[0]); if (vm.files.has(n) || isDir(n)) throw err(17, `${n} уже есть на Pico.`); if (!isDir(up(n))) throw err(2); dirs.add(n); return null; },
    chdir: (vm, a) => { const n = path(a[0]); if (!isDir(n)) throw err(2, `Папки ${n} нет на Pico.`); if (n) dirs.add(n); cwd = n; return null; },
    rename: (vm, a) => { const x = path(a[0]), y = path(a[1]); if (vm.files.has(x)) { if (isDir(y)) throw err(21); if (!isDir(up(y))) throw err(2); const v = vm.files.get(x), b = bin.has(x); vm.files.delete(x); vm.files.set(y, v); bin.delete(x); if (b) bin.add(y); else bin.delete(y); return null; } if (!x || !isDir(x)) throw none(x); for (const k of [...vm.files.keys()]) if (k.startsWith(x + '/')) { vm.files.set(y + k.slice(x.length), vm.files.get(k)); vm.files.delete(k); } for (const k of [...dirs]) if (k === x || k.startsWith(x + '/')) { dirs.delete(k); dirs.add(y + k.slice(x.length)); } dirs.add(y); return null; },
    stat: (vm, a) => { const n = path(a[0]), t = Math.floor(vm.t / 1e6) + vm.epoch; if (vm.files.has(n)) return new PyTuple([32768, 0, 0, 0, 0, 0, load(n).length, t, t, t]); if (!isDir(n)) throw none(n); return new PyTuple([16384, 0, 0, 0, 0, 0, 0, n === '' ? 0 : t, n === '' ? 0 : t, n === '' ? 0 : t]); },
    statvfs: () => { const u = 2 + list('').length * 2; return new PyTuple([4096, 4096, 640, 640 - u, 640 - u, 0, 0, 0, 0, 255]); },
  };
  return { open, os, TText, TBin, TStr, TByt };
}
