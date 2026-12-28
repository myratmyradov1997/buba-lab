// Компилятор AST Python → байткод виртуальной машины.
import { parsePython, PySyntaxError } from './pyparse.js';
import { BINOPS, CMPOPS, UNOPS, FP, PyFloat, PyBytes } from './pyobj.js';

export const OP = {}; let opN = 0;
for (const n of ['LINE', 'CONST', 'LOADF', 'STOREF', 'DELF', 'LOADC', 'STOREC', 'LOADG', 'STOREG', 'DELG', 'LOADN', 'STOREN', 'POP', 'DUP', 'DUP2', 'ROT2', 'ROT3', 'BIN', 'IBIN', 'UN', 'NOT', 'CMP', 'JMP', 'JF', 'JT', 'JFK', 'JTK', 'ATTR', 'SATTR', 'DATTR', 'INDEX', 'SINDEX', 'DINDEX', 'TUPLE', 'LIST', 'SET', 'DICT', 'LAPPEND', 'LEXTEND', 'SADD', 'DSET', 'DUPD', 'L2T', 'SLICE', 'CALL', 'CALLK', 'CALLX', 'CALLM', 'RET', 'ITER', 'FORIT', 'UNPACK', 'UNPACKX', 'MKFN', 'MKCLASS', 'TRYE', 'TRYF', 'POPB', 'ENDF', 'EXCM', 'RAISE', 'UNWJ', 'WENTER', 'WEXIT', 'IMPORT', 'FROMI', 'STARI', 'YIELD', 'FMT', 'JOIN', 'ASSERT', 'CELL', 'DEFINE',
  // операции C++
  'JMPT', 'CLOAD', 'CSTORE', 'CCALL', 'CCALLP', 'CRET', 'CFN2', 'CFN1', 'CFN3', 'CNEW', 'CGLOAD', 'CGSTORE', 'CDUPX', 'CSWITCH', 'CREF', 'CCHK', 'YFROM']) OP[n] = opN++;

export class Code {
  constructor(name, file) { this.name = name; this.file = file; this.ops = []; this.args = []; this.lines = []; this.slots = []; this.params = []; this.npos = 0; this.varIdx = -1; this.kwIdx = -1; this.cells = []; this.free = []; this.isGen = false; this.isClass = false; this.isModule = false; }
}

class Scope {
  constructor(kind, parent, code) { this.kind = kind; this.parent = parent; this.code = code; this.locals = new Map(); this.globals = new Set(); this.nonlocals = new Set(); this.cellNames = new Set(); this.freeNames = new Map(); this.tmpN = 0; this.excTmp = []; this.loops = []; this.depth = 0; }
  slot(n) { let s = this.locals.get(n); if (s === undefined) { s = this.code.slots.length; this.code.slots.push(n); this.locals.set(n, s); } return s; }
  tmp() { return this.slot('.' + this.tmpN++); }
}

// какие имена присваиваются внутри функции (без захода во вложенные)
function assigned(body, set, gl, nl) {
  const tgt = e => { if (!e) return; if (e.t === 'Name') set.add(e.id); else if (e.t === 'Tuple' || e.t === 'List') e.items.forEach(tgt); else if (e.t === 'Star') tgt(e.e); else walkE(e); };
  const walkE = e => {
    if (!e || typeof e !== 'object') return; if (Array.isArray(e)) { e.forEach(walkE); return; }
    if (e.t === 'Walrus') { set.add(e.name); walkE(e.value); return; }
    if (e.t === 'Lambda' || e.t === 'GenExp' || e.t === 'ListComp' || e.t === 'SetComp' || e.t === 'DictComp') return;
    if (e.t === undefined && !('e' in e) && !('v' in e)) return;
    for (const k in e) if (k !== 'l' && k !== 't' && typeof e[k] === 'object') walkE(e[k]);
  };
  const st = s => { switch (s.t) {
    case 'Assign': s.targets.forEach(tgt); walkE(s.value); break; case 'Aug': tgt(s.target); walkE(s.value); break;
    case 'For': tgt(s.target); walkE(s.iter); s.body.forEach(st); s.orelse.forEach(st); break; case 'While': walkE(s.test); s.body.forEach(st); s.orelse.forEach(st); break;
    case 'If': walkE(s.test); s.body.forEach(st); s.orelse.forEach(st); break; case 'Def': case 'Class': set.add(s.name); break;
    case 'Try': s.body.forEach(st); s.handlers.forEach(h => { if (h.name) set.add(h.name); h.body.forEach(st); }); s.orelse.forEach(st); s.fin.forEach(st); break;
    case 'With': s.items.forEach(i => { walkE(i.e); tgt(i.as); }); s.body.forEach(st); break;
    case 'Import': s.names.forEach(n => set.add(n.as || n.n.split('.')[0])); break; case 'FromImport': s.names.forEach(n => set.add(n.as || n.n)); break;
    case 'Global': s.names.forEach(n => gl.add(n)); break; case 'Nonlocal': s.names.forEach(n => nl.add(n)); break; case 'Del': s.targets.forEach(tgt); break;
    case 'Expr': walkE(s.e); break; case 'Return': walkE(s.v); break;
  } };
  body.forEach(st);
}
function hasYield(body) { let r = false; const w = e => { if (r || !e || typeof e !== 'object') return; if (Array.isArray(e)) { e.forEach(w); return; } if (e.t === 'Yield' || e.t === 'YieldFrom') { r = true; return; } if (e.t === 'Def' || e.t === 'Lambda' || e.t === 'Class' || e.t === 'GenExp') return; for (const k in e) if (typeof e[k] === 'object') w(e[k]); }; w(body); return r; }
// имена, используемые во вложенных функциях (для ячеек замыкания)
function usedInNested(node) {
  const res = new Set(); const names = (e) => { if (!e || typeof e !== 'object') return; if (Array.isArray(e)) { e.forEach(names); return; } if (e.t === 'Name') res.add(e.id); if (e.t === 'Nonlocal') e.names.forEach(n => res.add(n)); if (e.t === 'Aug' && e.target.t === 'Name') res.add(e.target.id); for (const k in e) if (typeof e[k] === 'object') names(e[k]); };
  const w = e => { if (!e || typeof e !== 'object') return; if (Array.isArray(e)) { e.forEach(w); return; }
    if (e.t === 'Def' || e.t === 'Lambda') { names(e.body); (e.params || []).forEach(p => w(p.def)); (e.decs || []).forEach(w); return; }
    if (e.t === 'Class') { names(e.body); return; }
    if (['GenExp', 'ListComp', 'SetComp', 'DictComp'].includes(e.t)) { names([e.elt, e.key, e.val, e.gens.map(g => [g.ifs, g.target]), e.gens.slice(1).map(g => g.iter)]); w(e.gens[0].iter); return; }
    for (const k in e) if (typeof e[k] === 'object') w(e[k]); }; w(node); return res;
}

export class Compiler {
  constructor(file) { this.file = file; this.line = 0; }
  err(m, l, h) { throw new PySyntaxError(m, l || this.line, 1, h); }
  emit(op, arg) { const c = this.s.code; c.ops.push(op); c.args.push(arg); c.lines.push(this.line); return c.ops.length - 1; }
  here() { return this.s.code.ops.length; }
  patch(i, v = this.here()) { this.s.code.args[i] = v; }
  module(ast) {
    const code = new Code('<module>', this.file); code.isModule = true; this.s = new Scope('module', null, code);
    this.body(ast.body); this.emit(OP.CONST, null); this.emit(OP.RET); return code;
  }
  body(b) { for (const s of b) this.stmt(s); }

  // имена
  resolve(n) {
    const s = this.s; if (s.kind === 'module') return ['g'];
    if (s.globals.has(n)) return ['g'];
    if (s.kind === 'class') { const f = this.free(n, s); return s.names.has(n) ? ['n'] : f !== null ? ['c', f] : ['g']; }
    if (s.locals.has(n) && !s.nonlocals.has(n)) return [s.cellNames.has(n) ? 'c' : 'f', s.locals.get(n)];
    const f = this.free(n, s); return f !== null ? ['c', f] : ['g'];
  }
  free(n, s) { // найти имя во внешней функции; вернуть слот ячейки
    if (s.freeNames.has(n)) return s.freeNames.get(n);
    let p = s.parent; while (p && p.kind === 'class') p = p.parent; if (!p || p.kind === 'module') return null;
    let slot; if (p.globals.has(n)) return null; if (p.locals.has(n) && !p.nonlocals.has(n) && !n.startsWith('.')) { slot = p.locals.get(n); if (!p.cellNames.has(n)) return null; } else { slot = this.free(n, p); if (slot === null) return null; }
    const my = s.code.slots.length; s.code.slots.push(n); s.freeNames.set(n, my); s.code.free.push([slot, my]); return my;
  }
  load(n) { (this.s.done || (this.s.done = new Set())).add(n); const [k, i] = this.resolve(n); this.emit({ g: OP.LOADG, n: OP.LOADN, f: OP.LOADF, c: OP.LOADC }[k], k === 'g' || k === 'n' ? n : i); }
  store(n) { (this.s.done || (this.s.done = new Set())).add(n); const [k, i] = this.resolve(n); this.emit({ g: OP.STOREG, n: OP.STOREN, f: OP.STOREF, c: OP.STOREC }[k], k === 'g' || k === 'n' ? n : i); }

  assign(t) {
    switch (t.t) {
      case 'Name': this.store(t.id); break;
      case 'Attr': this.expr(t.e); this.emit(OP.SATTR, t.name); break;
      case 'Index': this.expr(t.e); this.sub(t.ix); this.emit(OP.SINDEX); break;
      case 'Tuple': case 'List': {
        const k = t.items.findIndex(x => x.t === 'Star');
        if (k < 0) this.emit(OP.UNPACK, t.items.length); else this.emit(OP.UNPACKX, [k, t.items.length - k - 1]);
        for (const x of t.items) this.assign(x.t === 'Star' ? x.e : x); break;
      }
      default: this.err('нельзя присвоить значение этому выражению', t.l);
    }
  }
  sub(ix) { if (ix.t === 'Slice') { for (const x of [ix.a, ix.b, ix.c]) x ? this.expr(x) : this.emit(OP.CONST, null); this.emit(OP.SLICE); } else this.expr(ix); }

  stmt(s) {
    this.line = s.l; const S = this.s;
    if (s.t !== 'Global' && s.t !== 'Nonlocal') this.emit(OP.LINE, s.l);
    switch (s.t) {
      case 'Expr': this.expr(s.e); this.emit(OP.POP); break;
      case 'Assign': this.expr(s.value); s.targets.forEach((t, i) => { if (i < s.targets.length - 1) this.emit(OP.DUP); this.assign(t); }); break;
      case 'Aug': {
        const f = BINOPS[s.op], t = s.target;
        if (t.t === 'Name') { this.load(t.id); this.expr(s.value); this.emit(OP.IBIN, [f, s.op]); this.store(t.id); }
        else if (t.t === 'Attr') { this.expr(t.e); this.emit(OP.DUP); this.emit(OP.ATTR, t.name); this.expr(s.value); this.emit(OP.IBIN, [f, s.op]); this.emit(OP.ROT2); this.emit(OP.SATTR, t.name); }
        else { this.expr(t.e); this.sub(t.ix); this.emit(OP.DUP2); this.emit(OP.INDEX); this.expr(s.value); this.emit(OP.IBIN, [f, s.op]); this.emit(OP.ROT3); this.emit(OP.SINDEX); }
        break;
      }
      case 'If': { const a = this.cond(s.test); this.body(s.body); if (s.orelse.length) { const j = this.emit(OP.JMP); this.patch(a); this.body(s.orelse); this.patch(j); } else this.patch(a); break; }
      case 'While': {
        const top = this.here(); this.line = s.l; const inf = s.test.t === 'Const' && s.test.v && true; const j = inf ? -1 : this.cond(s.test);
        const L = { cont: top, brk: [], depth: S.depth }; S.loops.push(L); this.body(s.body); S.loops.pop(); this.line = s.l; this.emit(OP.LINE, s.l); this.emit(OP.JMP, top); if (j >= 0) this.patch(j); this.body(s.orelse); L.brk.forEach(b => this.pjump(b)); break;
      }
      case 'For': {
        const it = S.tmp(); this.expr(s.iter); this.emit(OP.ITER); this.emit(OP.STOREF, it); const top = this.here(); const f = this.emit(OP.FORIT, [it, 0]); this.assign(s.target);
        const L = { cont: top, brk: [], depth: S.depth }; S.loops.push(L); this.body(s.body); S.loops.pop(); this.line = s.l; this.emit(OP.LINE, s.l); this.emit(OP.JMP, top); this.s.code.args[f] = [it, this.here()]; this.body(s.orelse); L.brk.forEach(b => this.pjump(b)); break;
      }
      case 'Break': case 'Continue': {
        const L = S.loops[S.loops.length - 1]; if (!L) this.err(`${s.t === 'Break' ? 'break' : 'continue'} стоит вне цикла`, s.l, 'break и continue работают только внутри while или for.');
        if (s.t === 'Continue') this.emit(OP.UNWJ, { pc: L.cont, depth: L.depth }); else L.brk.push(this.emit(OP.UNWJ, { pc: 0, depth: L.depth })); break;
      }
      case 'Return': if (S.kind !== 'fn') this.err('return стоит вне функции', s.l, 'Команда return работает только внутри def.'); s.v ? this.expr(s.v) : this.emit(OP.CONST, null); this.emit(OP.RET); break;
      case 'Pass': break;
      case 'Global': s.names.forEach(n => { const q = S.done || (S.done = new Set()); if (q.has(n) && (S.kind === 'fn' || !FP.dbl)) this.err(`имя ${n} уже использовано в функции до строки global`, s.l, 'Перенеси global в самое начало функции.'); S.globals.add(n); }); break;
      case 'Nonlocal': if (S.kind !== 'fn') this.err('nonlocal стоит вне функции', s.l, 'nonlocal нужен только во вложенной функции, для переменных самой программы пиши global.'); s.names.forEach(n => { let p = S.parent; while (p && !(p.kind === 'fn' && p.locals.has(n))) p = p.parent; if (!p) this.err(`во внешней функции нет переменной ${n}`, s.l, 'Если переменная объявлена вне функций, пиши global.'); }); break;
      case 'Def': this.fn(s, s.name, s.params, s.body, false); s.decs.slice().reverse().forEach(d => { this.expr(d); this.emit(OP.ROT2); this.emit(OP.CALL, 1); }); this.store(s.name); break;
      case 'Class': this.cls(s); s.decs.slice().reverse().forEach(d => { this.expr(d); this.emit(OP.ROT2); this.emit(OP.CALL, 1); }); this.store(s.name); break;
      case 'Raise': if (s.e) this.expr(s.e); else { const t = S.excTmp[S.excTmp.length - 1]; if (t === undefined) { if (FP.dbl) this.err('raise без исключения можно писать только внутри except', s.l); this.emit(OP.RAISE, 'none'); break; } this.emit(OP.LOADF, t); } this.emit(OP.RAISE); break;
      case 'Assert': this.expr(s.e); { const j = this.emit(OP.JT); s.m ? this.expr(s.m) : this.emit(OP.CONST, undefined); this.emit(OP.ASSERT); this.patch(j); } break;
      case 'Del': for (const t of s.targets) { if (t.t === 'Name') { const [k, i] = this.resolve(t.id); this.emit(k === 'g' ? OP.DELG : OP.DELF, k === 'g' ? t.id : i); } else if (t.t === 'Index') { this.expr(t.e); this.sub(t.ix); this.emit(OP.DINDEX); } else if (t.t === 'Attr') { this.expr(t.e); this.emit(OP.DATTR, t.name); } } break;
      case 'Import': for (const n of s.names) { this.emit(OP.IMPORT, n.n); this.store(n.as || n.n.split('.')[0]); } break;
      case 'FromImport': if (s.star) { this.emit(OP.IMPORT, s.m); this.emit(OP.STARI); } else { this.emit(OP.IMPORT, s.m); for (const n of s.names) { this.emit(OP.DUP); this.emit(OP.FROMI, [n.n, s.m]); this.store(n.as || n.n); } this.emit(OP.POP); } break;
      case 'Try': this.try_(s); break;
      case 'With': this.with_(s, 0); break;
      default: this.err('неизвестная конструкция ' + s.t);
    }
  }
  pjump(i) { this.s.code.args[i] = { ...this.s.code.args[i], pc: this.here() }; }
  try_(s) {
    const S = this.s; let fj = -1; const ftmp = s.fin.length ? S.tmp() : 0;
    if (s.fin.length) { fj = this.emit(OP.TRYF, [0, ftmp]); S.depth++; }
    if (s.handlers.length) {
      const h = this.emit(OP.TRYE, 0); S.depth++; this.body(s.body); this.emit(OP.POPB); S.depth--; this.body(s.orelse); const ends = [this.emit(OP.JMP)]; this.patch(h);
      const tmp = S.tmp(); this.emit(OP.STOREF, tmp); S.excTmp.push(tmp);
      for (const c of s.handlers) {
        this.line = c.l; let nx = -1; if (c.type) { this.emit(OP.LOADF, tmp); this.expr(c.type); this.emit(OP.EXCM); nx = this.emit(OP.JF); }
        if (c.name) { this.emit(OP.LOADF, tmp); this.store(c.name); } this.body(c.body); ends.push(this.emit(OP.JMP)); if (nx >= 0) this.patch(nx); else break;
      }
      if (s.handlers.every(c => c.type)) { this.emit(OP.LOADF, tmp); this.emit(OP.RAISE, true); }
      S.excTmp.pop(); ends.forEach(e => this.patch(e));
    } else { this.body(s.body); }
    if (s.fin.length) { this.emit(OP.POPB, true); S.depth--; this.emit(OP.CONST, null); this.emit(OP.STOREF, ftmp); this.s.code.args[fj] = [this.here(), ftmp]; this.body(s.fin); this.emit(OP.ENDF, ftmp); }
  }
  with_(s, i) {
    const S = this.s; if (i >= s.items.length) { this.body(s.body); return; } const it = s.items[i]; const ctx = S.tmp(), ft = S.tmp();
    this.expr(it.e); this.emit(OP.DUP); this.emit(OP.STOREF, ctx); this.emit(OP.WENTER); it.as ? this.assign(it.as) : this.emit(OP.POP);
    const fj = this.emit(OP.TRYF, [0, ft]); S.depth++; this.with_(s, i + 1); this.emit(OP.POPB, true); S.depth--; this.emit(OP.CONST, null); this.emit(OP.STOREF, ft); this.s.code.args[fj] = [this.here(), ft];
    this.emit(OP.WEXIT, [ctx, ft]); this.emit(OP.ENDF, ft);
  }
  cond(e) { this.expr(e); return this.emit(OP.JF); }

  fn(node, name, params, body, isLambda) {
    // значения по умолчанию вычисляются снаружи
    const defs = params.filter(p => p.kind === 'pos' && p.def), kwd = params.filter(p => p.kind === 'kwonly' && p.def);
    defs.forEach(p => this.expr(p.def)); this.emit(OP.TUPLE, defs.length); kwd.forEach(p => this.expr(p.def)); this.emit(OP.TUPLE, kwd.length);
    const code = new Code(name, this.file); code.line = node.l; const S = new Scope('fn', this.s, code);
    for (const p of params) { S.slot(p.name); if (p.kind === 'pos') code.npos++; }
    code.params = params.map(p => ({ name: p.name, kind: p.kind })); code.varIdx = params.findIndex(p => p.kind === 'var'); code.kwIdx = params.findIndex(p => p.kind === 'kw'); code.kwonlyDefs = kwd.map(p => p.name); code.simple = params.every(p => p.kind === 'pos');
    const set = new Set(), gl = new Set(), nl = new Set(); if (!isLambda) assigned(body, set, gl, nl); gl.forEach(n => S.globals.add(n)); nl.forEach(n => S.nonlocals.add(n));
    set.forEach(n => { if (!gl.has(n) && !nl.has(n)) S.slot(n); }); const un = usedInNested(body); S.locals.forEach((i, n) => { if (un.has(n)) S.cellNames.add(n); });
    code.cells = [...S.cellNames].map(n => S.locals.get(n)); code.isGen = !!node.async || hasYield(body);
    const outer = this.s, ol = this.line; this.s = S; if (isLambda) { this.expr(body); this.emit(OP.RET); } else { this.body(body); this.emit(OP.CONST, null); this.emit(OP.RET); } this.s = outer; this.line = ol; this.emit(OP.MKFN, [code, kwd.map(p => p.name)]);
  }
  cls(s) {
    s.bases.forEach(b => this.expr(b)); this.emit(OP.TUPLE, s.bases.length); const code = new Code(s.name, this.file); code.isClass = true; const S = new Scope('class', this.s, code); S.names = new Set(); const gl = new Set(); assigned(s.body, S.names, gl, new Set());
    const outer = this.s; this.s = S; this.body(s.body); this.emit(OP.CONST, null); this.emit(OP.RET); this.s = outer; this.line = s.l; this.emit(OP.MKCLASS, code);
  }
  comp(e) { // генераторы списков как вложенные функции
    const kind = e.t; const code = new Code({ ListComp: '<listcomp>', SetComp: '<setcomp>', DictComp: '<dictcomp>', GenExp: '<genexpr>' }[kind], this.file); const S = new Scope('fn', this.s, code); S.comp = true; S.slot('.it'); code.npos = 1; code.params = [{ name: '.it', kind: 'pos' }]; code.simple = true; code.comp = true;
    const set = new Set(); assigned(e.gens.map(g => ({ t: 'For', target: g.target, iter: { t: 'Const' }, body: [], orelse: [] })), set, new Set(), new Set()); set.forEach(n => S.slot(n)); const un = usedInNested([e.elt, e.key, e.val, e.gens.map(g => g.ifs), e.gens.slice(1).map(g => g.iter)]); S.locals.forEach((i, n) => { if (un.has(n)) S.cellNames.add(n); }); code.cells = [...S.cellNames].map(n => S.locals.get(n)); code.isGen = kind === 'GenExp';
    const outer = this.s, first = e.gens[0].iter; this.emit(OP.TUPLE, 0); this.emit(OP.TUPLE, 0); this.s = S; const acc = kind === 'GenExp' ? -1 : S.tmp(); if (acc >= 0) { this.emit(kind === 'ListComp' ? OP.LIST : kind === 'SetComp' ? OP.SET : OP.DICT, 0); this.emit(OP.STOREF, acc); }
    const go = i => {
      if (i === e.gens.length) { if (kind === 'GenExp') { this.expr(e.elt); this.emit(OP.YIELD); this.emit(OP.POP); } else { this.emit(OP.LOADF, acc); if (kind === 'DictComp') { this.expr(e.key); this.expr(e.val); this.emit(OP.DSET); } else { this.expr(e.elt); this.emit(kind === 'ListComp' ? OP.LAPPEND : OP.SADD); } this.emit(OP.POP); } return; }
      const g = e.gens[i], it = S.tmp(); if (i === 0) this.emit(OP.LOADF, 0); else { this.expr(g.iter); this.emit(OP.ITER); } this.emit(OP.STOREF, it); const top = this.here(); const f = this.emit(OP.FORIT, [it, 0]); this.assign(g.target); const js = g.ifs.map(c => this.cond(c)); go(i + 1); js.forEach(j => this.patch(j, top)); this.emit(OP.JMP, top); code.args[f] = [it, this.here()];
    };
    go(0); acc >= 0 ? this.emit(OP.LOADF, acc) : this.emit(OP.CONST, null); this.emit(OP.RET); this.s = outer; this.emit(OP.MKFN, [code, []]); this.expr(first); this.emit(OP.ITER); this.emit(OP.CALL, 1);
  }
  items(list, op) { const k = list.findIndex(x => x.t === 'Star'); if (k >= 0 && !FP.dbl) this.err('распаковку *x внутри списка или кортежа плата не понимает', list[k].l, 'Сложи списки знаком +: list(x) + [1]. Звёздочка разрешена в вызове функции, f(*x), и слева от знака равно, a, *b = x.'); if (k < 0) { list.forEach(x => this.expr(x)); this.emit(op, list.length); return; } this.emit(OP.LIST, 0); for (const x of list) { if (x.t === 'Star') { this.expr(x.e); this.emit(OP.LEXTEND); } else { this.expr(x); this.emit(OP.LAPPEND); } } if (op === OP.TUPLE) this.emit(OP.L2T); if (op === OP.SET) this.emit(OP.L2T, 'set'); }
  expr(e) {
    const l0 = this.line; if (e.l) this.line = e.l;
    switch (e.t) {
      case 'Const': this.emit(OP.CONST, e.float ? new PyFloat(e.v) : e.v); break; case 'Bytes': this.emit(OP.CONST, new PyBytes(Uint8Array.from(e.v, c => c.charCodeAt(0)))); break;
      case 'Name': this.load(e.id); break;
      case 'Bin': this.expr(e.a); this.expr(e.b); this.emit(OP.BIN, BINOPS[e.op]); break;
      case 'Un': this.expr(e.e); this.emit(OP.UN, UNOPS[e.op]); break; case 'Not': this.expr(e.e); this.emit(OP.NOT); break;
      case 'And': { this.expr(e.a); const j = this.emit(OP.JFK); this.expr(e.b); this.patch(j); break; } case 'Or': { this.expr(e.a); const j = this.emit(OP.JTK); this.expr(e.b); this.patch(j); break; }
      case 'Cmp': {
        this.expr(e.items[0]); if (e.ops.length === 1) { this.expr(e.items[1]); this.emit(OP.CMP, CMPOPS[e.ops[0]]); break; } const js = [];
        e.ops.forEach((op, i) => { this.expr(e.items[i + 1]); if (i < e.ops.length - 1) { this.emit(OP.DUP); this.emit(OP.ROT3); this.emit(OP.CMP, CMPOPS[op]); js.push(this.emit(OP.JFK)); } else this.emit(OP.CMP, CMPOPS[op]); });
        const end = this.emit(OP.JMP); js.forEach(j => this.patch(j)); this.emit(OP.ROT2); this.emit(OP.POP); this.patch(end); break;
      }
      case 'IfExp': { const a = this.cond(e.c); this.expr(e.a); const j = this.emit(OP.JMP); this.patch(a); this.expr(e.b); this.patch(j); break; }
      case 'Walrus': this.expr(e.value); this.emit(OP.DUP); this.store(e.name); break;
      case 'Attr': this.expr(e.e); this.line = e.l; this.emit(OP.ATTR, e.name); break; case 'Index': this.expr(e.e); this.sub(e.ix); this.emit(OP.INDEX); break;
      case 'Tuple': this.items(e.items, OP.TUPLE); break; case 'List': this.items(e.items, OP.LIST); break; case 'Set': this.items(e.items, OP.SET); break;
      case 'Dict': this.emit(OP.DICT, e.keys.length); e.keys.forEach((k, i) => { if (k === null) { this.expr(e.vals[i]); this.emit(OP.DUPD); } else { this.expr(k); this.expr(e.vals[i]); this.emit(OP.DSET); } }); break;
      case 'ListComp': case 'SetComp': case 'DictComp': case 'GenExp': this.comp(e); break; case 'Lambda': this.fn(e, '<lambda>', e.params, e.body, true); break;
      case 'FStr': for (const p of e.parts) { if (typeof p === 'string') this.emit(OP.CONST, p); else { this.expr(p.e); p.spec ? this.expr(p.spec) : this.emit(OP.CONST, ''); this.emit(OP.FMT, p.conv); } } this.emit(OP.JOIN, e.parts.length); break;
      case 'Call': this.call(e); break; case 'Yield': if (this.s.kind !== 'fn') this.err('yield стоит вне функции'); e.e ? this.expr(e.e) : this.emit(OP.CONST, null); this.emit(OP.YIELD); break;
      case 'YieldFrom': { if (e.aw && this.s.comp) this.err('await внутри [… for …] плата не понимает', e.l, 'Собери список обычным циклом for.'); if (this.s.kind !== 'fn') this.err('yield from и await работают только внутри функции', e.l); const it = this.s.tmp(); this.expr(e.e); this.emit(OP.ITER); this.emit(OP.STOREF, it); this.emit(OP.CONST, null); const top = this.here(), f = this.emit(OP.YFROM, [it, 0]); this.emit(OP.YIELD); this.emit(OP.JMP, top); this.s.code.args[f] = [it, this.here()]; break; }
      case 'Star': this.err('звёздочка стоит не на месте', e.l); break; case 'Slice': this.sub(e); break; default: this.err('неизвестное выражение ' + e.t);
    }
    this.line = l0;
  }
  call(e) {
    const two = e.kw.find((k, i) => k.n && e.kw.findIndex(q => q.n === k.n) < i); if (two) { this.line = e.l; if (FP.dbl) this.err(`аргумент ${two.n} указан дважды`, e.l); this.emit(OP.RAISE, ['TypeError', `function got multiple values for argument '${two.n}'`, `Аргумент ${two.n} указан дважды.`]); return; }
    if (e.star) { this.expr(e.f); this.emit(OP.LIST, 0); for (const a of e.args) { if (a.t === 'Star') { this.expr(a.e); this.emit(OP.LEXTEND); } else { this.expr(a); this.emit(OP.LAPPEND); } } this.emit(OP.DICT, 0); for (const k of e.kw) { if (k.n) { this.emit(OP.CONST, k.n); this.expr(k.v); this.emit(OP.DSET); } else { this.expr(k.v); this.emit(OP.DUPD); } } this.line = e.l; this.emit(OP.CALLX); return; }
    if (e.f.t === 'Attr' && !e.kw.length) { this.expr(e.f.e); e.args.forEach(a => this.expr(a)); this.line = e.l; this.emit(OP.CALLM, [e.f.name, e.args.length]); return; }
    this.expr(e.f); if (e.f.t === 'Name' && e.f.id === 'super' && !e.args.length && this.s.kind === 'fn') { this.emit(OP.POP); this.emit(OP.LOADF, 0); this.emit(OP.CELL); return; }
    e.args.forEach(a => this.expr(a)); if (e.kw.length) { e.kw.forEach(k => this.expr(k.v)); this.line = e.l; this.emit(OP.CALLK, [e.args.length, e.kw.map(k => k.n)]); } else { this.line = e.l; this.emit(OP.CALL, e.args.length); }
  }
}
export function compilePython(src, file = 'main.py') { return new Compiler(file).module(parsePython(src)); }
