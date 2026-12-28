// Сколько аргументов принимает каждая функция и метод: взято из таблиц MicroPython 1.29 (для методов self считается первым).
// 2 — ровно два, 1-3 — от одного до трёх, 1+ — от одного; * — можно имена аргументов.
import { perr } from './pyobj.js';
const P = o => { for (const k in o) o[k] = new Map(o[k].split(', ').map(x => { const [, n, a, b, w] = /^(\S+) (\d+)(?:-(\d+)|\+)?(\*?)$/.exec(x), pl = x.includes('+'); return [n, [+a, pl ? Infinity : b ? +b : +a, !!w]]; })); return o; };
export const METHODS = P({
  str: 'find 2-4, rfind 2-4, index 2-4, rindex 2-4, join 2, split 1-3, splitlines 1+*, rsplit 1-3, startswith 2-4, endswith 2-4, strip 1-2, lstrip 1-2, rstrip 1-2, format 1+*, replace 3-4, count 2-4, partition 2, rpartition 2, center 2, lower 1, upper 1, isspace 1, isalpha 1, isdigit 1, isupper 1, islower 1, encode 1-3',
  bytes: 'hex 1-2, decode 1-3, find 2-4, rfind 2-4, index 2-4, rindex 2-4, join 2, split 1-3, splitlines 1+*, rsplit 1-3, startswith 2-4, endswith 2-4, strip 1-2, lstrip 1-2, rstrip 1-2, format 1+*, replace 3-4, count 2-4, partition 2, rpartition 2, center 2, lower 1, upper 1, isspace 1, isalpha 1, isdigit 1, isupper 1, islower 1',
  bytearray: 'append 2, extend 2, hex 1-2, decode 1-3, find 2-4, rfind 2-4, index 2-4, rindex 2-4, join 2, split 1-3, splitlines 1+*, rsplit 1-3, startswith 2-4, endswith 2-4, strip 1-2, lstrip 1-2, rstrip 1-2, format 1+*, replace 3-4, count 2-4, partition 2, rpartition 2, center 2, lower 1, upper 1, isspace 1, isalpha 1, isdigit 1, isupper 1, islower 1',
  list: 'append 2, clear 1, copy 1, count 2, extend 2, index 2-4, insert 3, pop 1-2, remove 2, reverse 1, sort 1+*',
  dict: 'clear 1, copy 1, get 2-3, items 1, keys 1, pop 2-3, popitem 1, setdefault 2-3, update 1+*, values 1',
  set: 'add 2, clear 1, copy 1, discard 2, difference 1+, difference_update 1+, intersection 2, intersection_update 2, isdisjoint 2, issubset 2, issuperset 2, pop 1, remove 2, symmetric_difference 2, symmetric_difference_update 2, union 2, update 1+',
  frozenset: 'copy 1, difference 1+, intersection 2, isdisjoint 2, issubset 2, issuperset 2, symmetric_difference 2, union 2',
  tuple: 'count 2, index 2-4',
  array: 'append 2, extend 2',
  generator: 'close 1, send 2, throw 2-4, pend_throw 2',
  int: 'to_bytes 1+*',
  Pin: 'init 1+*, value 1-2, low 1, high 1, off 1, on 1, toggle 1, irq 1+*',
  I2C: 'init 1+*, deinit 1, scan 1, start 1, stop 1, readinto 2-3, write 2, readfrom 3-4, readfrom_into 3-4, writeto 3-4, writevto 3-4, readfrom_mem 1+*, readfrom_mem_into 1+*, writeto_mem 1+*',
  Timer: 'init 1+*, deinit 1',
  ADC: 'read_u16 1',
  PWM: 'init 1+*, deinit 1, freq 1-2, duty_u16 1-2, duty_ns 1-2',
  FrameBuffer: 'fill 2, fill_rect 6, pixel 3-4, hline 5, vline 5, rect 6-7, line 6, ellipse 6-8, poly 5-6, blit 4-6, scroll 3, text 4-5',
  poll: 'register 2-3, unregister 2, modify 3, poll 1-2, ipoll 1-3',
  WDT: 'feed 1',
  lock: 'acquire 1-3, release 1, locked 1',
});
export const FUNCS = P({
  "": 'abs 1, all 1, any 1, bin 1, callable 1, chr 1, delattr 2, dir 0-1, divmod 2, getattr 2-3, setattr 3, globals 0, hasattr 2, hash 1, hex 1, id 1, input 0-1, isinstance 2, issubclass 2, iter 1, len 1, locals 0, max 1+*, min 1+*, next 1-2, oct 1, ord 1, pow 2-3, print 0+*, repr 1, round 1-2, sorted 1+*, sum 1-2',
  math: 'sqrt 1, exp 1, expm1 1, log2 1, log10 1, cosh 1, sinh 1, tanh 1, acosh 1, asinh 1, atanh 1, cos 1, sin 1, tan 1, acos 1, asin 1, atan 1, ceil 1, fabs 1, floor 1, isfinite 1, isinf 1, isnan 1, trunc 1, erf 1, erfc 1, gamma 1, lgamma 1, pow 2, atan2 2, copysign 2, fmod 2, ldexp 2, log 1-2, frexp 1, modf 1, isclose 2+*, radians 1, degrees 1, factorial 1',
  time: 'gmtime 0-1, localtime 0-1, mktime 1, time 0, time_ns 0, sleep 1, sleep_ms 1, sleep_us 1, ticks_ms 0, ticks_us 0, ticks_cpu 0, ticks_add 2, ticks_diff 2',
  random: 'getrandbits 1, seed 0-1, randrange 1-3, randint 2, choice 1, random 0, uniform 2',
  gc: 'collect 0, disable 0, enable 0, isenabled 0, mem_free 0, mem_alloc 0, threshold 0-1',
  json: 'dump 2+*, dumps 1+*, load 1, loads 1',
  struct: 'calcsize 1, unpack 2-3, unpack_from 2-3, pack 1+, pack_into 3+',
  re: 'compile 1-2, match 2-4, search 2-4, sub 3-5',
  heapq: 'heappush 2, heappop 1, heapify 1',
  binascii: 'hexlify 1-2, unhexlify 1, a2b_base64 1, b2a_base64 1+*, crc32 1-2',
  select: 'select 3-4, poll 0',
  _thread: 'get_ident 0, stack_size 0-1, start_new_thread 2-3, exit 0, allocate_lock 0',
  os: 'sync 0, uname 0, urandom 1, chdir 1, getcwd 0, listdir 0-1, mkdir 1, remove 1, rename 2, rmdir 1, unlink 1, stat 1, statvfs 1, dupterm_notify 1, ilistdir 0-1, mount 0+*, umount 1',
  micropython: 'opt_level 0-1, mem_total 0, mem_current 0, mem_peak 0, mem_info 0-1, qstr_info 0-1, stack_use 0, alloc_emergency_exception_buf 1, pystack_use 0, heap_lock 0, heap_unlock 0, heap_locked 0, kbd_intr 1, schedule 2',
});
export function arity([lo, hi, kwOk], n, kw, name, self = 0) {
  if (kw && kw.size && !kwOk) throw perr('TypeError', "function doesn't take keyword arguments", `${name}: аргументы передаются по порядку, без имён.`);
  if (kwOk ? n >= lo || (kw && kw.size) : n >= lo && n <= hi) return; const c = n - self, h = `${name}: нужно аргументов: ${lo === hi ? lo - self : hi === Infinity ? `не меньше ${lo - self}` : `от ${lo - self} до ${hi - self}`}, передано: ${c}.${self && lo === hi ? ' MicroPython считает и сам объект слева от точки, поэтому его числа на 1 больше.' : ''}`;
  throw perr('TypeError', lo === hi ? `function takes ${lo} positional arguments but ${n} were given` : n < lo ? `function missing ${lo - n} required positional arguments` : `function expected at most ${hi} arguments, got ${n}`, h);
}
export const guard = (tab, sig, name) => { if (sig) for (const k in tab) { const s = sig.get(k), f = tab[k]; if (s && typeof f === 'function') tab[k] = (vm, o, a, kw) => { arity(s, a.length + 1, kw, name + '.' + k, 1); return f(vm, o, a, kw); }; } return tab; };
