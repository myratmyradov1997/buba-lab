// Небольшие модули прошивки MicroPython 1.29: heapq, errno, binascii, re, io, а также Signal и RTC из machine.
// heapq повторяет extmod/modheapq.c (порядок элементов в списке такой же), re понимает ровно то же, что re1.5 на плате.
import * as O from './pyobj.js';
const { NType, PyBytes, PyList, PyTuple, PyFunc, PyBound, PyNative, PyInst, perr, int, truth } = O;

function regex(vm, src) { // шаблон re1.5 → регулярное выражение JavaScript; {n}, \b и (?=…) на плате нет
  if (typeof src !== 'string') src = String.fromCharCode(...src.b); let r = '', i = 0; const bad = h => { throw perr('ValueError', 'error in regex', h || 'Плата понимает . [ ] ^ $ ? * + | ( ) (?: ) и классы \\d \\w \\s.'); }, esc = c => /[dDsSwW]/.test(c) ? '\\' + c : /[\w\s]/.test(c) ? c : '\\' + c;
  while (i < src.length) {
    const c = src[i++]; if (c === '\\') { if (i >= src.length) bad(); r += esc(src[i++]); }
    else if (c === '[') { let s = '['; if (src[i] === '^') { s += '^'; i++; } let first = true; for (;;) { if (i >= src.length) bad('Не закрыта квадратная скобка.'); const x = src[i++]; if (x === ']' && !first) break; first = false; if (x === '\\') { if (i >= src.length) bad(); s += esc(src[i++]); } else s += x === '[' || x === ']' || x === '^' ? '\\' + x : x; } r += s + ']'; }
    else if (c === '(' && src[i] === '?') { if (src[i + 1] !== ':') bad(); r += '(?:'; i += 2; } else if (c === '{' || c === '}') r += '\\' + c; else r += c;
  }
  try { return new RegExp(r, 'gs'); } catch { return bad(); }
}

export function installExtra(vm, { mod, nat, bytesOf, FS, TPin }) {
  const M = vm.nativeModules, less = (a, b) => truth(vm, O.CMPOPS['<'](vm, a, b));
  const list = h => { if (!(h instanceof PyList)) throw perr('TypeError', 'heap must be a list', 'Куча хранится в обычном списке: q = [].'); return h.a; };
  const down = (h, s, p) => { const x = h[p]; while (p > s) { const q = (p - 1) >> 1; if (!less(x, h[q])) break; h[p] = h[q]; p = q; } h[p] = x; };
  const up = (h, p) => { const s = p, n = h.length, x = h[p]; for (let c = 2 * p + 1; c < n; c = 2 * p + 1) { if (c + 1 < n && !less(h[c], h[c + 1])) c++; h[p] = h[c]; p = c; } h[p] = x; down(h, s, p); };
  if (!vm.contest) M.heapq = () => mod('heapq', { heappush: (vm, a) => { const h = list(a[0]); h.push(a[1]); down(h, 0, h.length - 1); return null; }, heappop: (vm, a) => { const h = list(a[0]); if (!h.length) throw perr('IndexError', 'empty heap', 'В куче больше нет элементов. Проверяй её так: while q:'); const x = h[0], l = h.pop(); if (h.length) { h[0] = l; up(h, 0); } return x; }, heapify: (vm, a) => { const h = list(a[0]); for (let i = h.length >> 1; i > 0;) up(h, --i); return null; } });
  M.errno = () => { const d = new O.PyDict(), o = {}; for (const k in O.ERRNO) { o[O.ERRNO[k]] = +k; d.set(+k, O.ERRNO[k]); } return mod('errno', { ...o, errorcode: d }); };
  const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/', asc = s => new PyBytes(Uint8Array.from(s, c => c.charCodeAt(0)));
  M.binascii = () => mod('binascii', {
    hexlify: (vm, a) => { const sep = a.length > 1 ? String.fromCharCode(...bytesOf(vm, a[1])) : ''; return asc([...bytesOf(vm, a[0])].map(x => x.toString(16).padStart(2, '0')).join(sep)); },
    unhexlify: (vm, a) => { const s = String.fromCharCode(...bytesOf(vm, a[0])); if (s.length % 2) throw perr('ValueError', 'odd-length string'); if (/[^0-9a-fA-F]/.test(s)) throw perr('ValueError', 'non-hex digit'); return new PyBytes(Uint8Array.from(s.match(/../g) || [], x => parseInt(x, 16))); },
    b2a_base64: (vm, a, kw) => { const b = bytesOf(vm, a[0]); let s = ''; for (let i = 0; i < b.length; i += 3) { const n = b[i] << 16 | (b[i + 1] || 0) << 8 | (b[i + 2] || 0); s += B64[n >> 18] + B64[n >> 12 & 63] + (i + 1 < b.length ? B64[n >> 6 & 63] : '=') + (i + 2 < b.length ? B64[n & 63] : '='); } return asc(s + (kw && kw.has('newline') && !truth(vm, kw.get('newline')) ? '' : '\n')); },
    a2b_base64: (vm, a) => { const s = String.fromCharCode(...bytesOf(vm, a[0])), o = []; let n = 0, k = 0, pad = false; for (const c of s) { if (c === '=') { if (k === 2 || (k === 3 && !pad)) pad = true; if (k === 3 || (k === 2 && pad === 1)) k = 0; else pad = 1; continue; } const v = B64.indexOf(c); if (v < 0) continue; n = (n << 6 | v) & 0xffffff; k++; if (k > 1) o.push(n >> (6 - 2 * (k - 1)) & 255); if (k === 4) k = 0; } if (k && !pad) throw perr('ValueError', 'incorrect padding'); return new PyBytes(Uint8Array.from(o)); },
    crc32: (vm, a) => { let c = ~(a.length > 1 ? Number(a[1]) : 0) >>> 0; for (const x of bytesOf(vm, a[0])) { c ^= x; for (let k = 0; k < 8; k++) c = c & 1 ? (c >>> 1) ^ 0xedb88320 : c >>> 1; } return (~c) >>> 0; },
  });

  const text = v => { if (typeof v === 'string') return v; if (v instanceof PyBytes) return String.fromCharCode(...v.b); throw perr('TypeError', `can't convert '${O.typeName(v)}' object to str implicitly`); }, same = (v, s) => typeof v === 'string' ? s : asc(s);
  const grp = (m, n) => { if (n < 0 || n >= m.n) throw perr('IndexError', n, `Групп в шаблоне: ${m.n - 1}.`); return m.m[n] === undefined ? null : same(m.src, m.m[n]); }, span = (m, a) => { const n = a.length ? int(a[0]) : 0; grp(m, n); return m.m.indices[n] || [-1, -1]; };
  const TMatch = new NType('match', null, { group: (vm, m, a) => grp(m, int(a[0])), groups: (vm, m) => new PyTuple(Array.from({ length: m.n - 1 }, (_, i) => grp(m, i + 1))), span: (vm, m, a) => new PyTuple(span(m, a)), start: (vm, m, a) => span(m, a)[0], end: (vm, m, a) => span(m, a)[1] }); TMatch.str = m => `<match num=${m.n}>`;
  const comp = p => p && p.$t === TRe ? p : { $t: TRe, r: regex(vm, p), n: 0 }, find = (re, s, pos, at) => { const r = new RegExp(re.r.source, at ? 'ysd' : 'gsd'); r.lastIndex = pos; const m = r.exec(text(s)); return m && { $t: TMatch, m, n: m.length, src: s }; };
  const exec = at => (vm, re, a, own) => { const t = text(a[0]); let p = 0, e = t.length; if (own && a.length > 1) p = Math.max(0, Math.min(e, int(a[1]))); if (own && a.length > 2) e = Math.max(p, Math.min(e, int(a[2]))); return find(re, e < t.length ? same(a[0], t.slice(0, e)) : a[0], p, at) || null; };
  const sub = (vm, re, a) => {
    const rep = a[0], s = a[1], t = text(s); let cnt = a.length > 2 ? int(a[2]) : 0, p = 0, out = '';
    for (;;) { const m = find(re, s, p, false); if (!m || m.m[0] === '') break; out += t.slice(p, m.m.index); const r = text(rep instanceof PyFunc || rep instanceof PyBound || rep instanceof PyNative ? vm.callSync(rep, [m]) : rep); out += r.replace(/\\(?:g<(\d+)>|(\d+)|(\\)|)/g, (x, g, d, b) => { if (b) return b; const n = g ?? d; if (n === undefined) return ''; const v = grp(m, +n); return v === null ? '' : text(v); }); p = m.m.index + m.m[0].length; if (cnt > 0 && --cnt === 0) break; }
    return p || out ? same(s, out + t.slice(p)) : s;
  };
  const TRe = new NType('re', null, { match: (vm, r, a) => exec(true)(vm, r, a, true), search: (vm, r, a) => exec(false)(vm, r, a, true), sub, split: (vm, r, a) => { const s = a[0], t = text(s), o = []; let p = 0, k = a.length > 1 ? int(a[1]) : 0; for (;;) { const m = find(r, s, p, false); if (!m || m.m[0] === '') break; o.push(same(s, t.slice(p, m.m.index))); if (m.n > 1) throw perr('NotImplementedError', 'splitting with sub-captures', 'Убери скобки из шаблона split.'); p = m.m.index + m.m[0].length; if (k > 0 && --k === 0) break; } o.push(same(s, t.slice(p))); return new PyList(o); } }); TRe.str = () => '<re 20001a40>';
  M.re = () => mod('re', { compile: (vm, a) => comp(a[0]), match: (vm, a) => exec(true)(vm, comp(a[0]), a.slice(1)), search: (vm, a) => exec(false)(vm, comp(a[0]), a.slice(1)), sub: (vm, a) => sub(vm, comp(a[0]), a.slice(1)) }); M.ure = M.re;
  M.io = () => mod('io', { StringIO: FS.TStr, BytesIO: FS.TByt, open: vm.builtins.get('open') }); M.uio = M.io;

  // второе ядро
  const TLock = new NType('lock', null, {
    acquire: (vm, o, a) => { if (!o.l) { o.l = true; return true; } if (a.length && int(a[0]) === 0) return false; if (!vm.core1) vm.sim.notice('lock', 'Программа ждёт замок (lock), который уже занят, а второго ядра нет: ждать придётся вечно.'); return vm.waitFor(() => { if (o.l) return undefined; o.l = true; return true; }, 1e15, false); },
    release: (vm, o) => { if (!o.l) throw perr('RuntimeError', undefined, 'Замок уже свободен: release() вызывают после acquire().'); o.l = false; return null; }, locked: (vm, o) => o.l, __enter__: (vm, o) => TLock.methods.acquire(vm, o, []), __exit__: (vm, o) => TLock.methods.release(vm, o),
  }); let stack = 0;
  M._thread = () => mod('_thread', {
    start_new_thread: (vm, a) => {
      const args = a[1] instanceof PyTuple || a[1] instanceof PyList ? a[1].a.slice() : null; if (!args) throw perr('TypeError', `object '${O.typeName(a[1])}' isn't a tuple or list`, 'Аргументы функции передают кортежем: start_new_thread(f, ()) или start_new_thread(f, (5,)).');
      let kw = null; if (a.length > 2) { if (!(a[2] instanceof O.PyDict)) throw perr('TypeError', 'expecting a dict for keyword args'); kw = new Map(O.toArr(vm, a[2]).map(k => [k, a[2].get(k)])); } if (vm.core1) throw perr('OSError', 'core1 in use', 'На Pico два ядра, поэтому дополнительный поток может быть только один. Дождись, пока прежний закончится.');
      let fn = a[0]; if (fn instanceof PyBound) { args.unshift(fn.self); fn = fn.fn; } if (!(fn instanceof PyFunc)) { if (!(fn instanceof PyNative)) throw perr('TypeError', `'${O.typeName(fn)}' object isn't callable`, 'Первым аргументом передают имя функции без скобок.'); fn.fn(vm, args, kw); return 2; }
      vm.launch1(vm.mkFrame(fn, args, kw), fn.name); return 2;
    },
    allocate_lock: () => ({ $t: TLock, l: false }), LockType: TLock, get_ident: vm => vm.onCore1 ? 2 : 1, stack_size: (vm, a) => { const s = stack; stack = a.length ? int(a[0]) : 0; return s; }, exit: () => { throw new O.PyErr(O.mkExc(O.EXC.SystemExit, [])); },
  });

  // machine
  const TSig = new NType('Signal', (vm, a, kw) => { const inv = kw && kw.has('invert') ? truth(vm, kw.get('invert')) : false, k2 = new Map(kw || []); k2.delete('invert'); if (a[0] && a[0].$t === TPin) { if (a.length > 1 || k2.size) throw perr('TypeError', undefined, 'Правильно: Signal(вывод, invert=True).'); return { $t: TSig, p: a[0], inv }; } if (inv && k2.has('value')) k2.set('value', truth(vm, k2.get('value')) ? 0 : 1); return { $t: TSig, p: TPin.make(vm, a, k2), inv }; }, {
    value: (vm, s, a) => { if (!a.length) return TPin.methods.value(vm, s.p, []) ^ (s.inv ? 1 : 0); TPin.methods.value(vm, s.p, [truth(vm, a[0]) !== s.inv ? 1 : 0]); return null; }, on: (vm, s) => TSig.methods.value(vm, s, [1]), off: (vm, s) => TSig.methods.value(vm, s, [0]),
  }); TSig.call = (vm, s, a) => TSig.methods.value(vm, s, a);
  const TRTC = new NType('RTC', () => ({ $t: TRTC }), { datetime: (vm, r, a) => { if (!a.length) { const d = new Date((vm.epoch + Math.floor(vm.t / 1e6)) * 1000); return new PyTuple([d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate(), (d.getUTCDay() + 6) % 7, d.getUTCHours(), d.getUTCMinutes(), d.getUTCSeconds(), 0]); } const x = O.toArr(vm, a[0]); if (x.length !== 8) throw perr('ValueError', `requested length 8 but object has length ${x.length}`, 'Нужны 8 чисел: год, месяц, день, день недели, часы, минуты, секунды, 0.'); const v = x.map(y => int(y)); vm.epoch = Date.UTC(v[0], v[1] - 1, v[2], v[4], v[5], v[6]) / 1000 - Math.floor(vm.t / 1e6); return null; } });
  const mk = M.machine; M.machine = () => { const m = mk(); for (const [k, v] of Object.entries({ Signal: TSig, RTC: TRTC, reset_cause: nat('reset_cause', () => 1), PWRON_RESET: 1, WDT_RESET: 3, soft_reset: m.ns.get('reset') })) m.ns.set(k, v); return m; }; M.umachine = M.machine;
}
