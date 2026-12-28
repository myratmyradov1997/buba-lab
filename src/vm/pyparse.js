// Токенизатор и парсер Python (подмножество, соответствующее MicroPython).
// Результат — AST из простых объектов {t: тип, l: строка, ...}.
import { FP, ELL } from './pyobj.js'; import { parse } from './mpfloat.js';

export class PySyntaxError extends Error {
  constructor(msg, line, col, hint) { super(msg); this.line = line; this.col = col; this.hint = hint || ''; this.type = /^(?:в отступе смешаны|отступ не совпадает|лишний отступ)/.test(msg) ? 'IndentationError' : 'SyntaxError'; }
}

const KW = new Set(['False','None','True','and','as','assert','async','await','break','class','continue','def','del','elif','else','except','finally','for','from','global','if','import','in','is','lambda','nonlocal','not','or','pass','raise','return','try','while','with','yield']);
const OPS3 = ['**=','//=','>>=','<<=','...'];
const OPS2 = ['**','//','>>','<<','<=','>=','==','!=','->','+=','-=','*=','/=','%=','&=','|=','^=','@=',':='];
const OPS1 = '+-*/%@&|^~<>()[]{},:.;=';
const isIdStart = c => /[A-Za-z_\u0080-\uffff]/.test(c);
const isId = c => /[A-Za-z0-9_\u0080-\uffff]/.test(c);

export function tokenize(src, startLine = 1) {
  const toks = [];
  let i = 0, line = startLine, lineStart = 0, depth = 0;
  const indents = [0];
  const n = src.length;
  let bol = true;
  const err = (m, h) => { throw new PySyntaxError(m, line, i - lineStart + 1, h); };
  const push = (k, v, col) => toks.push({ k, v, l: line, c: col });
  while (i < n) {
    if (bol && depth === 0) {
      let w = 0, tabs = false, spaces = false;
      while (i < n && (src[i] === ' ' || src[i] === '\t')) { if (src[i] === '\t') { w = (w >> 3 << 3) + 8; tabs = true; } else { w++; spaces = true; } i++; }
      if (i >= n) break;
      if (src[i] === '\r') { i++; continue; }
      if (src[i] === '\n') { i++; line++; lineStart = i; continue; }
      if (src[i] === '#') { while (i < n && src[i] !== '\n') i++; continue; }
      if (tabs && spaces) err('в отступе смешаны табуляция и пробелы', 'Используй только пробелы: 4 на каждый уровень.');
      const top = indents[indents.length - 1];
      if (w > top) { indents.push(w); push('INDENT', w, 1); }
      else if (w < top) {
        while (indents[indents.length - 1] > w) { indents.pop(); push('DEDENT', w, 1); }
        if (indents[indents.length - 1] !== w) err('отступ не совпадает ни с одним внешним уровнем', 'Выровняй строку по началу блока, к которому она относится.');
      }
      bol = false;
    }
    const c = src[i], col = i - lineStart + 1;
    if (c === ' ' || c === '\t' || c === '\r' || c === '\ufeff') { i++; continue; }
    if (c === '\u00a0') err('в коде есть неразрывный пробел', 'Он появляется при копировании из документов. Удали его и поставь обычный пробел.');
    if (c === '#') { while (i < n && src[i] !== '\n') i++; continue; }
    if (c === '\\' && /^\\\r?\n/.test(src.slice(i, i + 3))) { i += src[i + 1] === '\r' ? 3 : 2; line++; lineStart = i; continue; }
    if (c === '\n') {
      if (depth === 0) { if (toks.length && toks[toks.length - 1].k !== 'NL') push('NL', '\n', col); bol = true; }
      i++; line++; lineStart = i; continue;
    }
    // строки
    const sm = /^([rRbBfFuU]{0,2})('''|"""|'|")/.exec(src.slice(i, i + 5));
    if (sm) { readString(sm, col); continue; }
    if (/[0-9]/.test(c) || (c === '.' && /[0-9]/.test(src[i + 1] || ''))) {
      const m = /^(0[xX][0-9a-fA-F_]+|0[bB][01_]+|0[oO][0-7_]+|(\d[\d_]*)?\.?\d*([eE][+-]?\d+)?)/.exec(src.slice(i));
      let s = m[0]; i += s.length;
      if (i < n && isIdStart(src[i]) && !(src[i] === 'j')) err(`имя не может начинаться с цифры: «${s + /^[\w\u0080-\uffff]*/.exec(src.slice(i))[0]}»`);
      s = s.replace(/_/g, '');
      if (/^0[xXbBoO]/.test(s)) push('INT', s.length > 14 ? BigInt(s) : Number(s), col);
      else if (/[.eE]/.test(s)) push('FLOAT', FP.dbl ? parseFloat(s) : parse(s), col);
      else {
        if (/^0\d/.test(s) && !/^0+$/.test(s)) err('целое число не может начинаться с нуля', 'Для восьмеричных чисел пиши 0o17, для двоичных 0b101.');
        push('INT', s.length > 15 ? BigInt(s) : Number(s), col);
      }
      continue;
    }
    if (isIdStart(c)) {
      let j = i; while (j < n && isId(src[j])) j++;
      const w = src.slice(i, j); i = j;
      push(KW.has(w) ? 'KW' : 'ID', w, col); continue;
    }
    const s3 = src.slice(i, i + 3), s2 = src.slice(i, i + 2);
    if (OPS3.includes(s3)) { push('OP', s3, col); i += 3; continue; }
    if (OPS2.includes(s2)) { push('OP', s2, col); i += 2; continue; }
    if (OPS1.includes(c)) {
      if ('([{'.includes(c)) depth++;
      if (')]}'.includes(c)) { depth--; if (depth < 0) err(`лишняя закрывающая скобка «${c}»`); }
      push('OP', c, col); i++; continue;
    }
    if (c === '!' ) err('неожиданный символ «!»', 'Для отрицания используй not, для «не равно» — !=.');
    if ('«»“”„‘’'.includes(c)) err(`типографская кавычка ${c}`, 'В программе нужны обычные кавычки " или \'.');
    if ('–—−'.includes(c)) err('вместо минуса стоит тире', 'Набери знак «-» с клавиатуры.');
    err(`неожиданный символ «${c}»`);
  }
  if (depth > 0) throw new PySyntaxError('не закрыта скобка', line, 1, 'Проверь пары скобок ( ), [ ], { } выше по тексту.');
  if (toks.length && toks[toks.length - 1].k !== 'NL') push('NL', '\n', 1);
  while (indents.length > 1) { indents.pop(); push('DEDENT', 0, 1); }
  push('EOF', '', 1);
  return toks;

  function readString(sm, col) {
    const prefix = sm[1].toLowerCase(), q = sm[2], raw = prefix.includes('r'), bytes = prefix.includes('b'), f = prefix.includes('f');
    const l0 = line; i += sm[0].length;
    let out = '', parts = f ? [] : null;
    for (;;) {
      if (i >= n || (q.length === 1 && src[i] === '\n')) { throw new PySyntaxError('строка не закрыта кавычкой', l0, col, `Добавь ${q} в конце текста.`); }
      if (src.startsWith(q, i)) { i += q.length; break; }
      let ch = src[i];
      if (ch === '\n') { line++; lineStart = i + 1; }
      if (f && ch === '{') {
        if (src[i + 1] === '{') { out += '{'; i += 2; continue; }
        // выражение f-строки
        let d = 0, j = i + 1, str = null;
        for (; j < n; j++) {
          const x = src[j];
          if (str) { if (x === str) str = null; continue; }
          if (x === '"' || x === "'") { str = x; continue; }
          if ('([{'.includes(x)) d++;
          else if (')]}'.includes(x)) { if (d === 0 && x === '}') break; d--; }
          else if (d === 0 && (x === ':' || (x === '!' && src[j + 1] !== '='))) break;
        }
        if (!FP.dbl) { let e = 0, k = i + 1; while (k < n && (e || !(src[k] === ':' || src[k] === '}' || (src[k] === '!' && /^[rs][:}]/.test(src.slice(k + 1, k + 3)))))) { if (src[k] === '[' || src[k] === '{') e++; else if (src[k] === ']' || src[k] === '}') e--; k++; } if (k !== j) throw new PySyntaxError('такое выражение внутри f-строки плата не понимает', line, i - lineStart + 1, 'В скобках f-строки на Pico нельзя писать двоеточие, фигурные скобки и другие сложные выражения. Сначала сохрани значение в переменную, потом подставь её.'); }
        let expr = src.slice(i + 1, j), eq = null;
        if (!expr.trim()) throw new PySyntaxError('пустые скобки {} в f-строке', line, i - lineStart + 1);
        if (/[^=!<>]=\s*$/.test(expr) && (FP.dbl || expr.endsWith('='))) { eq = expr; expr = expr.replace(/=\s*$/, ''); }
        let conv = null, spec = null;
        if (src[j] === '!') { conv = src[j + 1]; j += 2; }
        if (src[j] === ':') {
          let k = j + 1, dd = 0; while (k < n && !(src[k] === '}' && dd === 0)) { if (src[k] === '{') dd++; if (src[k] === '}') dd--; k++; }
          spec = src.slice(j + 1, k); j = k;
        }
        if (src[j] !== '}') throw new PySyntaxError('в f-строке не закрыта скобка }', line, i - lineStart + 1);
        if (out || eq) { parts.push(out + (eq || '')); out = ''; }
        const sub = new Parser(tokenize('(' + expr + ')', line)); const node = sub.expr();
        let specNode = null;
        if (spec !== null) {
          if (spec.includes('{')) { const t2 = tokenize('f' + JSON.stringify(spec), line); specNode = new Parser(t2).atom(); }
          else specNode = { t: 'Const', v: spec, l: line };
        }
        parts.push({ e: node, conv: conv || (eq && spec === null && FP.dbl ? 'r' : null), spec: specNode });
        i = j + 1; continue;
      }
      if (f && ch === '}') { if (src[i + 1] !== '}') throw new PySyntaxError('одиночная } в f-строке', line, i - lineStart + 1, 'Чтобы напечатать фигурную скобку, удвой её: }}'); out += '}'; i += 2; continue; }
      if (ch === '\\' && !raw) {
        const e = src[i + 1]; i += 2;
        const map = { n: '\n', t: '\t', r: '\r', '\\': '\\', "'": "'", '"': '"', a: '\x07', b: '\b', f: '\f', v: '\v' };
        if (e in map) out += map[e];
        else if (e === '\n') { line++; lineStart = i; }
        else if (e === 'x') { out += String.fromCharCode(parseInt(src.substr(i, 2), 16)); i += 2; }
        else if (e === 'u') { out += String.fromCharCode(parseInt(src.substr(i, 4), 16)); i += 4; }
        else if (/[0-7]/.test(e)) { const m = /^[0-7]{1,3}/.exec(src.slice(i - 1)); out += String.fromCharCode(parseInt(m[0], 8)); i += m[0].length - 1; }
        else out += '\\' + e;
        continue;
      }
      out += ch; i++;
    }
    if (f) { if (out) parts.push(out); toks.push({ k: 'FSTR', v: parts, l: l0, c: col }); }
    else toks.push({ k: bytes ? 'BYTES' : 'STR', v: out, l: l0, c: col });
  }
}

const BINP = { '|': 1, '^': 2, '&': 3, '<<': 4, '>>': 4, '+': 5, '-': 5, '*': 6, '/': 6, '//': 6, '%': 6, '@': 6 };
const CMP = new Set(['<', '>', '==', '>=', '<=', '!=']);
const AUG = new Set(['+=','-=','*=','/=','//=','%=','&=','|=','^=','>>=','<<=','**=','@=']);

export class Parser {
  constructor(toks) { this.k = toks; this.p = 0; }
  get tok() { return this.k[this.p]; }
  err(m, h, t = this.tok) { throw new PySyntaxError(m, t.l, t.c, h); }
  is(v) { const t = this.tok; return (t.k === 'OP' || t.k === 'KW') && t.v === v; }
  eat(v) { if (this.is(v)) { this.p++; return true; } return false; }
  need(v, m, h) { if (!this.eat(v)) this.err(m || `ожидалось «${v}», а встретилось ${this.show()}`, h); }
  show() { const t = this.tok; return t.k === 'NL' ? 'конец строки' : t.k === 'EOF' ? 'конец программы' : t.k === 'INDENT' ? 'лишний отступ' : t.k === 'DEDENT' ? 'конец блока' : `«${t.v}»`; }
  id(what = 'имя') { const t = this.tok; if (t.k !== 'ID') this.err(t.k === 'KW' ? `«${t.v}» — служебное слово, его нельзя использовать как ${what}` : `ожидалось ${what}, а встретилось ${this.show()}`); this.p++; return t.v; }

  program() {
    const body = [];
    while (this.tok.k !== 'EOF') {
      if (this.tok.k === 'NL') { this.p++; continue; }
      if (this.tok.k === 'INDENT') this.err('лишний отступ в начале строки', 'Отступ нужен только внутри блока после двоеточия.');
      this.stmt(body);
    }
    return { t: 'Module', body, l: 1 };
  }
  block(what) {
    if (!this.eat(':')) this.err(`после «${what}» не хватает двоеточия`, `Строка с ${what} должна заканчиваться символом «:».`);
    const body = [];
    if (this.tok.k !== 'NL') { this.simple(body); return body; }
    this.p++;
    if (this.tok.k !== 'INDENT') this.err(`после «${what}:» нужен блок с отступом`, 'Сдвинь следующие строки на 4 пробела. Если блок пока пустой, напиши pass.');
    this.p++;
    while (this.tok.k !== 'DEDENT' && this.tok.k !== 'EOF') { if (this.tok.k === 'NL') { this.p++; continue; } if (this.tok.k === 'INDENT') this.err('лишний отступ', 'Строки одного блока должны начинаться на одном уровне.'); this.stmt(body); }
    if (this.tok.k === 'DEDENT') this.p++;
    return body;
  }
  stmt(out) {
    const t = this.tok, l = t.l;
    if (t.k === 'KW') switch (t.v) {
      case 'if': { this.p++; out.push(this.ifRest(l)); return; }
      case 'while': { this.p++; const test = this.condExpr(); const body = this.block('while'); let orelse = []; if (this.eat('else')) orelse = this.block('else'); out.push({ t: 'While', test, body, orelse, l }); return; }
      case 'for': { this.p++; const target = this.targetList(); this.need('in', 'в цикле for не хватает слова in', 'Правильно: for i in range(10):'); const iter = this.exprList(); const body = this.block('for'); let orelse = []; if (this.eat('else')) orelse = this.block('else'); out.push({ t: 'For', target, iter, body, orelse, l }); return; }
      case 'def': out.push(this.def([])); return;
      case 'class': out.push(this.cls([])); return;
      case 'try': {
        this.p++; const body = this.block('try'), handlers = []; let orelse = [], fin = [];
        while (this.is('except')) { const hl = this.tok.l; this.p++; let type = null, name = null; if (!this.is(':')) { type = this.expr(); if (this.eat('as')) name = this.id(); } handlers.push({ type, name, body: this.block('except'), l: hl }); }
        if (this.eat('else')) orelse = this.block('else');
        if (this.eat('finally')) fin = this.block('finally');
        if (!handlers.length && !fin.length) this.err('после try нужен блок except или finally');
        out.push({ t: 'Try', body, handlers, orelse, fin, l }); return;
      }
      case 'with': {
        this.p++; const items = []; do { const e = this.expr(); let as = null; if (this.eat('as')) as = this.target(); items.push({ e, as }); } while (this.eat(','));
        out.push({ t: 'With', items, body: this.block('with'), l }); return;
      }
      case 'elif': case 'else': this.err(`«${t.v}» без своего if`, 'Проверь отступ: else и elif стоят на том же уровне, что и if.'); break;
      case 'except': case 'finally': this.err(`«${t.v}» без своего try`); break;
      case 'async': { this.p++; const l = t.l; if (this.is('def')) { out.push(this.def([], true)); return; } if (!this.inAsync) this.err('async for и async with работают только внутри async def'); const r = []; this.stmt(r); out.push(...this.asyncStmt(r[0], l)); return; }
    }
    if (this.is('@')) {
      const decs = [];
      while (this.eat('@')) { decs.push(this.expr()); if (this.tok.k === 'NL') this.p++; }
      if (this.is('def')) out.push(this.def(decs)); else if (this.is('class')) out.push(this.cls(decs)); else this.err('после декоратора нужна функция или класс');
      return;
    }
    this.simple(out);
  }
  ifRest(l) {
    const test = this.condExpr(); const body = this.block('if'); let orelse = [];
    if (this.is('elif')) { const l2 = this.tok.l; this.p++; orelse = [this.ifRest(l2)]; }
    else if (this.eat('else')) { if (this.is('if')) this.err('вместо «else if» в Python пишут elif'); orelse = this.block('else'); }
    return { t: 'If', test, body, orelse, l };
  }
  condExpr() {
    const e = this.namedExpr();
    if (this.is('=')) this.err('в условии стоит «=» вместо «==»', 'Одно = присваивает значение, два == сравнивают.');
    return e;
  }
  namedExpr() {
    if (this.tok.k === 'ID' && this.k[this.p + 1].k === 'OP' && this.k[this.p + 1].v === ':=') { const l = this.tok.l, name = this.id(); this.p++; return { t: 'Walrus', name, value: this.expr(), l }; }
    return this.expr();
  }
  params(end) {
    const ps = []; let star = false, seenDef = false;
    while (!this.is(end)) {
      if (this.eat('**')) { ps.push({ name: this.id(), kind: 'kw' }); if (end !== ':' && this.eat(':')) this.expr(); this.eat(','); break; }
      if (this.eat('*')) { if (this.is(',')) star = true; else { ps.push({ name: this.id(), kind: 'var' }); star = true; if (end !== ':' && this.eat(':')) this.expr(); } if (!this.eat(',')) break; continue; }
      if (this.is('/')) { if (!FP.dbl) this.err('знак / в списке параметров плата не понимает', 'Убери его: на Pico все параметры можно передавать и по имени, и по порядку.'); this.p++; if (!this.eat(',')) break; continue; }
      const p = { name: this.id('имя параметра'), kind: star ? 'kwonly' : 'pos', def: null };
      if (end !== ':' && this.eat(':')) this.expr();
      if (this.eat('=')) { p.def = this.expr(); seenDef = true; } else if (seenDef && !star) this.err('параметр без значения по умолчанию стоит после параметра со значением');
      if (ps.some(q => q.name === p.name)) this.err(`параметр ${p.name} повторяется дважды`);
      ps.push(p);
      if (!this.eat(',')) break;
    }
    return ps;
  }
  // async with и async for раскладываются на обычные команды с await, как это делает компилятор MicroPython
  asyncStmt(s, l) {
    const N = id => ({ t: 'Name', id, l }), C = v => ({ t: 'Const', v, l }), call = (o, m, ...args) => ({ t: 'YieldFrom', l, e: { t: 'Call', f: { t: 'Attr', e: o, name: m, l }, args, kw: [], star: false, l } }), set = (x, value) => ({ t: 'Assign', targets: [x], value, l }), k = this.aN = (this.aN || 0) + 1;
    if (s.t === 'With') return s.items.reduceRight((body, it, i) => { const m = `_aw${k}_${i}`, ok = m + 'k', er = m + 'e'; return [set(N(m), it.e), it.as ? set(it.as, call(N(m), '__aenter__')) : { t: 'Expr', e: call(N(m), '__aenter__'), l }, set(N(ok), C(true)), { t: 'Try', l, orelse: [], body: [{ t: 'Try', l, orelse: [], fin: [], body, handlers: [{ type: N('BaseException'), name: er, l, body: [set(N(ok), C(false)), { t: 'If', l, test: { t: 'Not', e: call(N(m), '__aexit__', { t: 'Call', f: N('type'), args: [N(er)], kw: [], star: false, l }, N(er), C(null)), l }, body: [{ t: 'Raise', e: null, l }], orelse: [] }] }] }], handlers: [], fin: [{ t: 'If', l, test: N(ok), body: [{ t: 'Expr', e: call(N(m), '__aexit__', C(null), C(null), C(null)), l }], orelse: [] }] }]; }, s.body);
    if (s.t === 'For') { const m = `_af${k}`; return [set(N(m), { t: 'Call', f: { t: 'Attr', e: s.iter, name: '__aiter__', l }, args: [], kw: [], star: false, l }), { t: 'While', l, test: C(true), orelse: [], body: [{ t: 'Try', l, orelse: [], fin: [], body: [set(s.target, call(N(m), '__anext__'))], handlers: [{ type: N('StopAsyncIteration'), name: null, l, body: [...s.orelse, { t: 'Break', l }] }] }, ...s.body] }]; }
    this.err('после async нужно def, for или with');
  }
  def(decs, async = false) {
    const l = this.tok.l; this.p++; const name = this.id('имя функции');
    this.need('(', 'после имени функции нужны круглые скобки', `Правильно: def ${name}():`); const params = this.params(')'); this.need(')');
    if (this.eat('->')) this.expr();
    const was = [this.inAsync, this.inDef]; this.inAsync = async; this.inDef = true; const body = this.block('def'); [this.inAsync, this.inDef] = was; return { t: 'Def', name, params, body, decs, l, async };
  }
  cls(decs) {
    const l = this.tok.l; this.p++; const name = this.id('имя класса'); const bases = [];
    if (this.eat('(')) { while (!this.is(')')) { bases.push(this.expr()); if (!this.eat(',')) break; } this.need(')'); }
    return { t: 'Class', name, bases, body: this.block('class'), decs, l };
  }
  simple(out) {
    for (;;) {
      out.push(this.small());
      if (this.eat(';')) { if (this.tok.k === 'NL') { this.p++; return; } continue; }
      if (this.tok.k === 'NL') { this.p++; return; }
      if (this.tok.k === 'EOF') return;
      const prev = this.k[this.p - 1];
      if (prev && prev.k === 'ID' && (this.tok.k === 'STR' || this.tok.k === 'INT' || this.tok.k === 'ID' || this.tok.k === 'FSTR')) {
        if (prev.v === 'print') this.err('после print нужны круглые скобки', 'Правильно: print("текст")');
        this.err(`непонятная запись рядом с «${prev.v}»`, 'Возможно, пропущен знак операции, запятая или скобки.');
      }
      if (this.is(':')) this.err('лишнее двоеточие');
      this.err(`лишнее в конце строки: ${this.show()}`);
    }
  }
  small() {
    const t = this.tok, l = t.l;
    if (t.k === 'KW') switch (t.v) {
      case 'pass': this.p++; return { t: 'Pass', l };
      case 'break': this.p++; return { t: 'Break', l };
      case 'continue': this.p++; return { t: 'Continue', l };
      case 'return': { this.p++; let v = null; if (this.tok.k !== 'NL' && !this.is(';')) v = this.exprList(); return { t: 'Return', v, l }; }
      case 'raise': { this.p++; let e = null; if (this.tok.k !== 'NL' && !this.is(';')) { e = this.expr(); if (this.eat('from')) this.expr(); } return { t: 'Raise', e, l }; }
      case 'global': case 'nonlocal': { this.p++; const names = [this.id()]; while (this.eat(',')) names.push(this.id()); return { t: t.v === 'global' ? 'Global' : 'Nonlocal', names, l }; }
      case 'del': { this.p++; const ts = [this.postfix()]; while (this.eat(',')) ts.push(this.postfix()); return { t: 'Del', targets: ts, l }; }
      case 'assert': { this.p++; const e = this.expr(); let m = null; if (this.eat(',')) m = this.expr(); return { t: 'Assert', e, m, l }; }
      case 'import': { this.p++; const names = []; do { let n = this.id('имя модуля'); while (this.eat('.')) n += '.' + this.id(); let as = null; if (this.eat('as')) as = this.id(); names.push({ n, as }); } while (this.eat(',')); return { t: 'Import', names, l }; }
      case 'from': {
        this.p++; let m = this.id('имя модуля'); while (this.eat('.')) m += '.' + this.id(); this.need('import');
        if (this.eat('*')) return { t: 'FromImport', m, star: true, names: [], l };
        const par = this.eat('('); const names = [];
        do { if (par && this.is(')')) break; const n = this.id(); let as = null; if (this.eat('as')) as = this.id(); names.push({ n, as }); } while (this.eat(','));
        if (par) this.need(')'); return { t: 'FromImport', m, names, l };
      }
    }
    const e = this.is('yield') ? this.yieldExpr() : this.exprListStar();
    if (this.tok.k === 'OP') {
      if (AUG.has(this.tok.v)) { const op = this.tok.v.slice(0, -1); this.p++; this.checkTarget(e, true); return { t: 'Aug', target: e, op, value: this.is('yield') ? this.yieldExpr() : this.exprList(), l }; }
      if (this.is(':') && (e.t === 'Name' || e.t === 'Attr' || e.t === 'Index')) { // аннотация типа
        this.p++; this.expr(); if (this.eat('=')) return { t: 'Assign', targets: [e], value: this.exprList(), l }; return { t: 'Pass', l };
      }
      if (this.is('=')) {
        const targets = [e]; let value = null;
        while (this.eat('=')) { const v = this.is('yield') ? this.yieldExpr() : this.exprListStar(); if (this.is('=')) targets.push(v); else value = v; }
        targets.forEach(x => this.checkTarget(x)); return { t: 'Assign', targets, value, l };
      }
    }
    return { t: 'Expr', e, l };
  }
  checkTarget(e, aug) {
    if (e.t === 'Name' || e.t === 'Attr' || e.t === 'Index') return;
    if (!aug && (e.t === 'Tuple' || e.t === 'List')) { e.items.forEach(x => this.checkTarget(x)); return; }
    if (!aug && e.t === 'Star') return this.checkTarget(e.e);
    const what = { Const: 'числу или строке', Call: 'результату вызова функции', Bin: 'выражению', Cmp: 'сравнению' }[e.t] || 'этому выражению';
    throw new PySyntaxError(`нельзя присвоить значение ${what}`, e.l, 1, 'Слева от знака = должно стоять имя переменной.');
  }
  yieldExpr() { const l = this.tok.l; this.p++; if (this.eat('from')) return { t: 'YieldFrom', e: this.expr(), l }; if (this.tok.k === 'NL' || this.is(')')) return { t: 'Yield', e: null, l }; return { t: 'Yield', e: this.exprList(), l }; }
  exprEnd() { const t = this.tok; return t.k === 'NL' || t.k === 'EOF' || (t.k === 'OP' && (t.v === ')' || t.v === ']' || t.v === '}' || t.v === '=' || t.v === ':' || t.v === ';' || AUG.has(t.v))); }
  exprListStar() { return this.exprList(true); }
  exprList(star = true) {
    const l = this.tok.l; const one = () => (star && this.is('*')) ? (this.p++, { t: 'Star', e: this.orExpr(1), l }) : this.namedExpr();
    const e = one(); if (!this.is(',')) return e;
    const items = [e]; while (this.eat(',')) { if (this.exprEnd()) break; items.push(one()); } return { t: 'Tuple', items, l };
  }
  target() { const e = this.postfix(); this.checkTarget(e); return e; }
  targetList() {
    const l = this.tok.l; const one = () => { if (this.eat('*')) return { t: 'Star', e: this.postfix(), l }; const e = this.postfix(); this.checkTarget(e); return e; };
    const e = one(); if (!this.is(',')) return e; const items = [e]; while (this.eat(',')) { if (this.is('in')) break; items.push(one()); } return { t: 'Tuple', items, l };
  }
  expr() {
    if (this.is('lambda')) { const l = this.tok.l; this.p++; const params = this.params(':'); this.need(':'); return { t: 'Lambda', params, body: this.expr(), l }; }
    const e = this.or();
    if (this.is('if')) { const l = this.tok.l; this.p++; const c = this.or(); this.need('else', 'в условном выражении «a if условие else b» не хватает else'); return { t: 'IfExp', c, a: e, b: this.expr(), l }; }
    return e;
  }
  or() { let e = this.and(); while (this.is('or')) { const l = this.tok.l; this.p++; e = { t: 'Or', a: e, b: this.and(), l }; } return e; }
  and() { let e = this.not(); while (this.is('and')) { const l = this.tok.l; this.p++; e = { t: 'And', a: e, b: this.not(), l }; } return e; }
  not() { if (this.is('not')) { const l = this.tok.l; this.p++; return { t: 'Not', e: this.not(), l }; } return this.cmp(); }
  cmp() {
    const a = this.orExpr(1); const ops = [], items = [a]; const l = this.tok.l;
    for (;;) {
      const t = this.tok; let op = null;
      if (t.k === 'OP' && CMP.has(t.v)) { op = t.v; this.p++; }
      else if (this.is('in')) { op = 'in'; this.p++; }
      else if (this.is('is')) { this.p++; op = this.eat('not') ? 'is not' : 'is'; }
      else if (this.is('not') && this.k[this.p + 1].v === 'in') { this.p += 2; op = 'not in'; }
      else break;
      ops.push(op); items.push(this.orExpr(1));
    }
    return ops.length ? { t: 'Cmp', ops, items, l } : a;
  }
  orExpr(min) {
    let a = this.unary();
    for (;;) { const t = this.tok; const p = t.k === 'OP' ? BINP[t.v] : 0; if (!p || p < min) return a; this.p++; const b = this.orExpr(p + 1); a = fold({ t: 'Bin', op: t.v, a, b, l: t.l }); }
  }
  unary() {
    const t = this.tok;
    if (t.k === 'OP' && (t.v === '-' || t.v === '+' || t.v === '~')) { this.p++; const e = this.unary(); if (e.t === 'Const' && t.v === '-' && typeof e.v === 'number' && !e.neg) return { t: 'Const', v: -e.v, float: e.float, neg: true, l: t.l }; return { t: 'Un', op: t.v, e, l: t.l }; }
    return this.power();
  }
  noSpread() { if (!FP.dbl) this.err('распаковку **d внутри словаря плата не понимает', 'Создай копию и дополни её: e = d.copy(); e.update(другой_словарь).'); }
  power() { const a = this.postfix(); if (this.is('**')) { const l = this.tok.l; this.p++; return { t: 'Bin', op: '**', a, b: this.unary(), l }; } return a; }
  postfix() {
    if (this.is('await')) { const l = this.tok.l; if (!this.inAsync && (FP.dbl || !this.inDef)) this.err('await работает только внутри async def', 'Объяви функцию так: async def имя(): — и запусти её через asyncio.run(имя()).'); this.p++; return { t: 'YieldFrom', e: this.postfix(), l, aw: true }; }
    let e = this.atom();
    for (;;) {
      const l = this.tok.l;
      if (this.eat('.')) { e = { t: 'Attr', e, name: this.tok.k === 'KW' ? this.k[this.p++].v : this.id('имя свойства или метода'), l }; }
      else if (this.eat('(')) e = this.callArgs(e, l);
      else if (this.eat('[')) { const ix = this.subscript(); this.need(']', 'не закрыта квадратная скобка'); e = { t: 'Index', e, ix, l }; }
      else return e;
    }
  }
  callArgs(f, l) {
    const args = [], kw = []; let star = false;
    while (!this.is(')')) {
      if (this.tok.k === 'NL' || this.tok.k === 'EOF') this.err('не закрыта круглая скобка');
      if (this.eat('*')) { args.push({ t: 'Star', e: this.expr(), l }); star = true; }
      else if (this.eat('**')) { kw.push({ n: null, v: this.expr() }); star = true; }
      else if (this.tok.k === 'ID' && this.k[this.p + 1].k === 'OP' && this.k[this.p + 1].v === '=') { const n = this.id(); this.p++; kw.push({ n, v: this.expr() }); }
      else {
        const e = this.namedExpr();
        if (this.is('for')) { const g = this.compFor({ t: 'GenExp', elt: e, l }); args.push(g); }
        else { if (kw.length && kw[kw.length - 1].n) this.err('обычный аргумент стоит после именованного', 'Сначала перечисли обычные аргументы, затем имя=значение.'); args.push(e); }
      }
      if (!this.eat(',')) { if (!this.is(')')) this.err(`внутри скобок вызова ожидалась запятая или «)», а встретилось ${this.show()}`); break; }
    }
    this.need(')', 'не закрыта круглая скобка'); return { t: 'Call', f, args, kw, star, l };
  }
  subscript() {
    const l = this.tok.l; const one = () => {
      let a = null, b = null, c = null, sl = false;
      if (!this.is(':')) a = this.expr();
      if (this.eat(':')) { sl = true; if (!this.is(':') && !this.is(']') && !this.is(',')) b = this.expr(); if (this.eat(':')) { if (!this.is(']') && !this.is(',')) c = this.expr(); } }
      return sl ? { t: 'Slice', a, b, c, l } : a;
    };
    const e = one(); if (!this.is(',')) return e; const items = [e]; while (this.eat(',')) { if (this.is(']')) break; items.push(one()); } return { t: 'Tuple', items, l };
  }
  compFor(node) {
    node.gens = [];
    while (this.is('for')) { this.p++; const target = this.targetList(); this.need('in'); const iter = this.or(); const ifs = []; while (this.eat('if')) ifs.push(this.orNoCond()); node.gens.push({ target, iter, ifs }); }
    return node;
  }
  orNoCond() { return this.or(); }
  atom() {
    const t = this.tok, l = t.l;
    switch (t.k) {
      case 'INT': this.p++; return { t: 'Const', v: t.v, l };
      case 'FLOAT': this.p++; return { t: 'Const', v: t.v, float: true, l };
      case 'ID': this.p++; return { t: 'Name', id: t.v, l };
      case 'BYTES': { let s = ''; while (this.tok.k === 'BYTES') { s += this.tok.v; this.p++; } return { t: 'Bytes', v: s, l }; }
      case 'STR': case 'FSTR': {
        const parts = []; let f = false;
        while (this.tok.k === 'STR' || this.tok.k === 'FSTR') { if (this.tok.k === 'FSTR') { f = true; parts.push(...this.tok.v); } else parts.push(this.tok.v); this.p++; }
        return f ? { t: 'FStr', parts, l } : { t: 'Const', v: parts.join(''), l };
      }
      case 'KW':
        if (t.v === 'None') { this.p++; return { t: 'Const', v: null, l }; }
        if (t.v === 'True') { this.p++; return { t: 'Const', v: true, l }; }
        if (t.v === 'False') { this.p++; return { t: 'Const', v: false, l }; }
        if (t.v === 'lambda') return this.expr();
        this.err(`служебное слово «${t.v}» стоит не на месте`);
        break;
      case 'OP':
        if (t.v === '...') { this.p++; return { t: 'Const', v: ELL, l }; }
        if (t.v === '(') {
          this.p++; if (this.eat(')')) return { t: 'Tuple', items: [], l };
          if (this.is('yield')) { const y = this.yieldExpr(); this.need(')'); return y; }
          const first = this.is('*') ? (this.p++, { t: 'Star', e: this.orExpr(1), l }) : this.namedExpr();
          if (this.is('for')) { const g = this.compFor({ t: 'GenExp', elt: first, l }); this.need(')'); return g; }
          if (this.is(',')) { const items = [first]; while (this.eat(',')) { if (this.is(')')) break; items.push(this.eat('*') ? { t: 'Star', e: this.orExpr(1), l } : this.namedExpr()); } this.need(')', 'не закрыта круглая скобка'); return { t: 'Tuple', items, l, par: true }; }
          this.need(')', `не закрыта круглая скобка: встретилось ${this.show()}`); return first;
        }
        if (t.v === '[') {
          this.p++; if (this.eat(']')) return { t: 'List', items: [], l };
          const first = this.eat('*') ? { t: 'Star', e: this.orExpr(1), l } : this.namedExpr();
          if (this.is('for')) { const g = this.compFor({ t: 'ListComp', elt: first, l }); this.need(']'); return g; }
          const items = [first]; while (this.eat(',')) { if (this.is(']')) break; items.push(this.eat('*') ? { t: 'Star', e: this.orExpr(1), l } : this.namedExpr()); }
          this.need(']', `не закрыта квадратная скобка: встретилось ${this.show()}`); return { t: 'List', items, l };
        }
        if (t.v === '{') {
          this.p++; if (this.eat('}')) return { t: 'Dict', keys: [], vals: [], l };
          if (this.is('**')) { this.noSpread(); this.p++; const keys = [null], vals = [this.orExpr(1)]; return this.dictRest(keys, vals, l); }
          const first = this.expr();
          if (this.eat(':')) {
            const v = this.expr();
            if (this.is('for')) { const g = this.compFor({ t: 'DictComp', key: first, val: v, l }); this.need('}'); return g; }
            return this.dictRest([first], [v], l);
          }
          if (this.is('for')) { const g = this.compFor({ t: 'SetComp', elt: first, l }); this.need('}'); return g; }
          const items = [first]; while (this.eat(',')) { if (this.is('}')) break; items.push(this.expr()); } this.need('}'); return { t: 'Set', items, l };
        }
        if (t.v === '=') this.err('знак «=» стоит не на месте', 'Для сравнения используй ==.');
        break;
    }
    if (t.k === 'NL' || t.k === 'EOF') this.err('выражение не закончено', 'После знака операции или запятой нужно ещё одно значение.');
    this.err(`неожиданно встретилось ${this.show()}`);
  }
  dictRest(keys, vals, l) {
    while (this.eat(',')) { if (this.is('}')) break; if (this.is('**')) { this.noSpread(); this.p++; keys.push(null); vals.push(this.orExpr(1)); continue; } keys.push(this.expr()); this.need(':', 'в словаре после ключа нужно двоеточие'); vals.push(this.expr()); }
    this.need('}', 'не закрыта фигурная скобка'); return { t: 'Dict', keys, vals, l };
  }
}

function fold(n) { return n; }

export function parsePython(src) { return new Parser(tokenize(src)).program(); }
