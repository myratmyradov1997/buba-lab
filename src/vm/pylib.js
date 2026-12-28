// Модули обычного Python, которых нет в MicroPython: нужны только в задачах с проверкой на тестах.
export const PYLIB = {
  'collections.py': `
class deque:
    def __init__(self, it=(), maxlen=None):
        self._a = list(it)
        self._h = 0
        self.maxlen = maxlen
        self._cut()
    def _cut(self):
        if self.maxlen is not None:
            while len(self) > self.maxlen:
                self.popleft()
    def append(self, x):
        self._a.append(x)
        if self.maxlen is not None:
            self._cut()
    def appendleft(self, x):
        if self._h:
            self._h -= 1
            self._a[self._h] = x
        else:
            n = len(self._a) + 8
            self._a = [None] * n + self._a
            self._h = n - 1
            self._a[n - 1] = x
        if self.maxlen is not None and len(self) > self.maxlen:
            self._a.pop()
    def pop(self):
        if len(self) == 0:
            raise IndexError('pop from an empty deque')
        return self._a.pop()
    def popleft(self):
        h = self._h
        if h >= len(self._a):
            raise IndexError('pop from an empty deque')
        x = self._a[h]
        self._a[h] = None
        self._h = h + 1
        if self._h > 4096 and self._h * 2 > len(self._a):
            self._a = self._a[self._h:]
            self._h = 0
        return x
    def extend(self, it):
        for x in it:
            self.append(x)
    def clear(self):
        self._a = []
        self._h = 0
    def __len__(self):
        return len(self._a) - self._h
    def __bool__(self):
        return len(self._a) > self._h
    def __iter__(self):
        return iter(self._a[self._h:])
    def __getitem__(self, i):
        n = len(self._a) - self._h
        if i < 0:
            i += n
        if i < 0 or i >= n:
            raise IndexError('deque index out of range')
        return self._a[self._h + i]
    def __setitem__(self, i, v):
        n = len(self._a) - self._h
        if i < 0:
            i += n
        if i < 0 or i >= n:
            raise IndexError('deque index out of range')
        self._a[self._h + i] = v
    def __repr__(self):
        t = 'deque(' + repr(list(self))
        return t + (')' if self.maxlen is None else ', maxlen=' + str(self.maxlen) + ')')
class defaultdict:
    def __init__(self, f=None, d=None):
        self._f = f
        self._d = dict(d) if d else {}
    def __getitem__(self, k):
        if k not in self._d:
            if self._f is None:
                raise KeyError(k)
            self._d[k] = self._f()
        return self._d[k]
    def __setitem__(self, k, v):
        self._d[k] = v
    def __delitem__(self, k):
        del self._d[k]
    def __contains__(self, k):
        return k in self._d
    def __len__(self):
        return len(self._d)
    def __iter__(self):
        return iter(self._d)
    def keys(self):
        return self._d.keys()
    def values(self):
        return self._d.values()
    def items(self):
        return self._d.items()
    def get(self, k, x=None):
        return self._d.get(k, x)
    def pop(self, k):
        return self._d.pop(k)
class Counter(defaultdict):
    def __init__(self, it=()):
        self._f = int
        self._d = {}
        for x in it:
            self._d[x] = self._d.get(x, 0) + 1
    def __getitem__(self, k):
        return self._d.get(k, 0)
    def most_common(self, n=None):
        r = sorted(self._d.items(), key=lambda t: -t[1])
        return r if n is None else r[:n]
OrderedDict = dict
`,
  'heapq.py': `
def _up(h, i):
    x = h[i]
    while i > 0:
        p = (i - 1) >> 1
        if x < h[p]:
            h[i] = h[p]
            i = p
        else:
            break
    h[i] = x
def _down(h, i):
    n = len(h)
    x = h[i]
    while True:
        c = 2 * i + 1
        if c >= n:
            break
        if c + 1 < n and h[c + 1] < h[c]:
            c += 1
        if h[c] < x:
            h[i] = h[c]
            i = c
        else:
            break
    h[i] = x
def heappush(h, x):
    h.append(x)
    _up(h, len(h) - 1)
def heappop(h):
    x = h.pop()
    if h:
        x, h[0] = h[0], x
        _down(h, 0)
    return x
def heapify(h):
    for i in range(len(h) // 2 - 1, -1, -1):
        _down(h, i)
def heappushpop(h, x):
    if h and h[0] < x:
        x, h[0] = h[0], x
        _down(h, 0)
    return x
def nlargest(n, it):
    return sorted(it, reverse=True)[:n]
def nsmallest(n, it):
    return sorted(it)[:n]
`,
  'bisect.py': `
def bisect_left(a, x, lo=0, hi=None):
    if hi is None:
        hi = len(a)
    while lo < hi:
        m = (lo + hi) // 2
        if a[m] < x:
            lo = m + 1
        else:
            hi = m
    return lo
def bisect_right(a, x, lo=0, hi=None):
    if hi is None:
        hi = len(a)
    while lo < hi:
        m = (lo + hi) // 2
        if x < a[m]:
            hi = m
        else:
            lo = m + 1
    return lo
bisect = bisect_right
def insort(a, x):
    a.insert(bisect_right(a, x), x)
insort_right = insort
def insort_left(a, x):
    a.insert(bisect_left(a, x), x)
`,
  'itertools.py': `
def accumulate(it):
    s = None
    for x in it:
        s = x if s is None else s + x
        yield s
def permutations(it, r=None):
    a = list(it)
    n = len(a)
    r = n if r is None else r
    def go(cur, used):
        if len(cur) == r:
            yield tuple(cur)
            return
        for i in range(n):
            if not used & (1 << i):
                for t in go(cur + [a[i]], used | (1 << i)):
                    yield t
    return go([], 0)
def combinations(it, r):
    a = list(it)
    def go(s, cur):
        if len(cur) == r:
            yield tuple(cur)
            return
        for i in range(s, len(a)):
            for t in go(i + 1, cur + [a[i]]):
                yield t
    return go(0, [])
def product(*its, repeat=1):
    ls = [list(x) for x in its] * repeat
    def go(k, cur):
        if k == len(ls):
            yield tuple(cur)
            return
        for x in ls[k]:
            for t in go(k + 1, cur + [x]):
                yield t
    return go(0, [])
def groupby(it, key=None):
    cur = []
    k = None
    for x in it:
        q = x if key is None else key(x)
        if cur and q != k:
            yield k, cur
            cur = []
        k = q
        cur.append(x)
    if cur:
        yield k, cur
def chain(*its):
    for a in its:
        for x in a:
            yield x
`,
  'functools.py': `
def reduce(f, it, *init):
    it = iter(it)
    s = init[0] if init else next(it)
    for x in it:
        s = f(s, x)
    return s
def lru_cache(f=None, maxsize=None):
    def deco(g):
        memo = {}
        def w(*a):
            if a not in memo:
                memo[a] = g(*a)
            return memo[a]
        return w
    return deco(f) if callable(f) else deco
cache = lru_cache
`,
};
