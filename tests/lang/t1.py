import math, json
class A:
    n = 0
    def __init__(self, x, *r, k=5, **kw):
        self.x = x; self.r = r; self.k = k; self.kw = kw; A.n += 1
    def __repr__(self): return "A(%d)" % self.x
    def __add__(self, o): return A(self.x + o.x)
    def __eq__(self, o): return isinstance(o, A) and self.x == o.x
    def __lt__(self, o): return self.x < o.x
    def __len__(self): return self.x
    def __getitem__(self, i):
        if i >= 3: raise IndexError
        return i * self.x
    @property
    def dbl(self): return self.x * 2
    @staticmethod
    def st(a): return a + 1
    @classmethod
    def mk(cls, v): return cls(v)
class B(A):
    def __init__(self, x):
        super().__init__(x, 1, 2, z=3)
        self.b = True
    def __repr__(self): return "B<" + super().__repr__() + ">"
a = A(3, 4, 5, k=6, m=7); b = B(9)
print(a, b, a + b, a == A(3), a.r, a.k, a.kw, A.n, len(a), list(a), a.dbl, A.st(1), A.mk(8), sorted([b, a]), b.kw)
def gen(n):
    for i in range(n):
        x = yield i * i
        if x: print("got", x)
print(list(gen(5)), sum(gen(4)), [x for x in gen(6) if x % 2], {k: v for k, v in zip("abc", gen(3))}, {x % 3 for x in range(9)})
g = gen(3); print(next(g), g.send("hi"), next(g), next(g, "end"))
def outer():
    c = 0
    def inc(d=1):
        nonlocal c
        c += d
        return c
    return inc
f = outer(); f(); f(5); print(f())
def tr(x):
    try:
        if x == 0: return "ret"
        if x == 1: raise ValueError("bad")
        if x == 2: 1 // 0
        if x == 3: [][1]
        if x == 4: {}["k"]
        return "ok"
    except ValueError as e: return "VE " + str(e)
    except (ZeroDivisionError, IndexError) as e: return type(e).__name__
    except KeyError as e: return repr(e.args)
    else: return "else"
    finally: print("fin", x, end=" ")
print([tr(i) for i in range(6)])
for i in range(5):
    try:
        if i == 1: continue
        if i == 3: break
        print(i, end=";")
    finally: print("f%d" % i, end=" ")
else: print("no")
print()
for i in range(2): pass
else: print("else ok")
x = 0
while x < 3: x += 1
else: print("while else", x)
print(7 // 2, -7 // 2, -7 % 3, 7 % -3, 2 ** 10, 2 ** 70, 1 << 40, -5 >> 1, ~5, 5 & 3 | 8 ^ 1, 10 ** 18 + 1, (1 << 64) - 1)
print("%5d|%-5s|%05.1f|%x|%s" % (42, "ab", 3.14159, 255, [1, "a"]), "{:>6}|{:<6}|{:^6}|{:06.2f}|{:b}|{:#x}|{:,}".format("a", "b", "c", 3.14159, 5, 255, 1234567), f"{x:3d} {x!r} {x + 1} {'q' * 2} {3.0:.1f} {x=}" if False else f"{x:3d} {x!r} {x + 1} {'q' * 2} {3.0:.1f}")
s = "Привет, Robot"; print(s[0], s[-1], s[2:5], s[::-1], s.upper(), s.split(", "), s.find("Ro"), "ab" in "cab", ",".join(["1", "2"]), " x ".strip() + "|", "a-b-c".replace("-", "+"), len(s))
l = [3, 1, 2]; l.sort(reverse=True); l.append(5); l[1:2] = [9, 9]; l.insert(0, 0); del l[1]; print(l, l.index(9), l.count(9), l.pop(), l.pop(0), l, min(l), max(l), sum(l), l * 2, [0] * 3, l[-1], l + [1], 9 in l)
l2 = l; l2 += [7]; print(l, l is l2, [1, 2] < [1, 3], (1, 2) == (1, 2))
d = {"a": 1, "b": [1, 2]}; d["c"] = 3; d.update(e=5); print(d, d.get("z"), d.get("z", 0), "a" in d, list(d.keys()), list(d.items()), d.pop("a"), len(d)); 
for i, (k, v) in enumerate(d.items(), 1): print(i, k, v, end="; ")
print()
a, *m, z = [1, 2, 3, 4]; p, (q, r) = 1, (2, 3); print(a, m, z, p, q, r); a, z = z, a; print(a, z)
print(sorted(["bb", "a", "ccc"], key=len), sorted([3, 1, 2], key=lambda v: -v), list(map(lambda v, w: v + w, [1, 2], [3, 4])), list(filter(None, [0, 1, 2])), any([0, 1]), all([]), list(reversed([1, 2])), abs(-3), round(2.5), round(3.5), divmod(7, 2), bin(5), hex(255), ord("A"), chr(66), int("0x1f", 16), int("-12"), int(3.9), bool([]), 1 if x > 5 else 2)
print(1 < 2 < 3, 1 < 3 < 2, not 1, 1 and 0, 0 or "z", None is None, 5 != 4, True + True, math.floor(2.7), math.ceil(2.1), int(math.sqrt(16)))
def kw(a, b=2, *args, c=3, **k): return (a, b, args, c, sorted(k.items()))
print(kw(1), kw(1, 5, 6, 7, c=8, d=9), kw(*[1, 2, 3], **{"c": 4, "x": 5}), (lambda *a, **k: (a, k))(1, z=2))
global_v = 10
def chg():
    global global_v
    global_v += 1
chg(); print(global_v, json.dumps({"a": [1, 2.5, None, True]}), json.loads('{"x": [1, 2]}')["x"][1])
class Ctx:
    def __enter__(self): print("in", end=" "); return 5
    def __exit__(self, *a): print("out", a[0] is None, end=" "); return True
with Ctx() as c: print(c, end=" ")
with Ctx(): raise ValueError
print("after"); print([[i * j for j in range(3)] for i in range(3)], [(i, j) for i in range(3) for j in range(i)], (y := 5) + y)
def fib(n): return n if n < 2 else fib(n - 1) + fib(n - 2)
print(fib(15)); print(bytes([1, 2, 65]), bytearray(b"ab")[0], b"\x40" + b"z", "a\tb\\n", 'it\'s', """multi
line""", 0b101, 0xFF, 1_000)
print(*[1, 2, 3], sep="-"); print("a" "b", end="!\n"); assert True
try: assert 1 == 2, "msg"
except AssertionError as e: print("AE", e)
try:
    try: raise KeyError("k")
    except KeyError: raise RuntimeError("second")
except RuntimeError as e: print(e)
