// Сеанс: робот + виртуальная машина + консоль. Используется интерфейсом и автопроверкой.
import { VM } from './vm.js';
import { installRuntime } from './pyrt.js';
import { compileCpp, fmtC } from './cgen.js';
import { CError } from './cparse.js';
import { LIB } from './crt.js';
import { Sim } from '../sim/board.js';
import { ArmSim } from '../sim/arm.js';

export class Session {
  constructor({ field, cfg, scene, seed, real, files = {}, lang = 'py', out }) {
    this.scene = scene; this.sim = new (cfg.arm ? ArmSim : Sim)({ field, cfg, scene, seed, real }); this.text = ''; this.lines = []; this.userOut = out; this.lang = lang;
    this.vm = new VM(this.sim, (s, k) => this.print(s, k)); this.sim.vm = this.vm; installRuntime(this.vm); this.sim.onNotice = (s, l) => this.print('Робот: ' + s + '\n', l === 'warn' ? 'warn' : 'hint'); this.vm.stdin = []; for (const k in files) this.vm.files.set(k, files[k]);
  }
  print(s, k = 'out') { if (k === 'out') this.text += s; this.lines.push([k, s]); if (this.lines.length > 5000) this.lines.splice(0, 1000); if (this.userOut) this.userOut(s, k); }
  start() {
    if (this.lang === 'py') return this.vm.start('main.py'); const vm = this.vm, src = vm.files.get('main.ino'); let p;
    try { p = compileCpp(src, 'main.ino'); } catch (e) { if (!(e instanceof CError)) throw e; vm.lang = 'cpp'; vm.halted = true; vm.exitReason = 'error'; vm.error = { type: 'SyntaxError', msg: e.message, line: e.line, file: 'main.ino', hint: e.hint }; this.print(`Ошибка компиляции, строка ${e.line}: ${e.message}\n`, 'err'); if (e.hint) this.print('Подсказка: ' + e.hint + '\n', 'hint'); return false; }
    for (const w of p.warn) this.print(`Предупреждение, строка ${w.l}: ${w.m}\n`, 'warn'); p.newIo = LIB.newIo; vm.startCpp(p);
    vm.cVars = () => { const f = vm.top, out = []; if (f && f.code.types) f.code.slots.forEach((n, i) => { if (!n.startsWith('.') && f.loc[i] !== undefined && n !== 'this') out.push({ n, v: fmtC(f.loc[i], f.code.types[i]), k: 'local', t: f.code.types[i].n || '' }); }); p.gInfo.forEach((g, i) => { if (!g.cst && g.t.k !== 'obj') out.push({ n: g.n, v: fmtC(vm.cg[i], g.t), k: 'global', t: g.t.n || '' }); }); return out; }; return true;
  }
  // прогнать ms миллисекунд модельного времени
  run(ms) { const end = this.vm.t + ms * 1000; this.advance(end); }
  advance(end) { const vm = this.vm; if (!vm.halted) vm.run(end); if (vm.halted && vm.t < end) { vm.t = end; this.sim.sync(end); } }
}
