// Расчёт небольших схем: узловые потенциалы, неявный шаг по времени, диоды методом Ньютона.
// Элементы: {k:'R'|'C',a,b,v} {k:'D',a,b,led} {k:'S',a,b,f(t)} ключ {k:'V',a,b,f(t),r} источник с внутренним сопротивлением {k:'I',a,b,f(t)} ток из a в b
const DI = { d: [4e-9, 0.0491], led: [1e-18, 0.0517] }, CAP = 1e3;
function solve(A, b, n) {
  for (let i = 0; i < n; i++) { let p = i; for (let r = i + 1; r < n; r++) if (Math.abs(A[r][i]) > Math.abs(A[p][i])) p = r; if (p !== i) { [A[i], A[p]] = [A[p], A[i]]; [b[i], b[p]] = [b[p], b[i]]; } const d = A[i][i] || 1e-30; for (let r = i + 1; r < n; r++) { const f = A[r][i] / d; if (!f) continue; for (let c = i; c < n; c++) A[r][c] -= f * A[i][c]; b[r] -= f * b[i]; } }
  for (let i = n - 1; i >= 0; i--) { let s = b[i]; for (let c = i + 1; c < n; c++) s -= A[i][c] * b[c]; b[i] = s / (A[i][i] || 1e-30); } return b;
}
// dc: в начале конденсаторы уже заряжены (установившийся режим), иначе разряжены
export function simulate(els, T, steps = 1000, dc = false) {
  const names = [...new Set(els.flatMap(e => [e.a, e.b]))].filter(x => x !== 'GND'), n = names.length, ix = Object.fromEntries(names.map((x, i) => [x, i])); ix.GND = -1; const dt = T / steps, L = els.map(e => ({ ...e, i: ix[e.a], j: ix[e.b], u: 0, q: 0 })); let V = new Array(n).fill(0); const at = (x, v = V) => x < 0 ? 0 : v[x];
  const out = { T, dt, steps, t: [], v: Object.fromEntries([...names, 'GND'].map(x => [x, []])), i: {} }; L.forEach(e => { if (e.id) out.i[e.id] = []; });
  for (let s = 0; s <= steps; s++) {
    const t = s * dt; for (let it = 0; it < 120; it++) {
      const A = Array.from({ length: n }, (_, i) => { const r = new Array(n).fill(0); r[i] = 1e-10; return r; }), b = new Array(n).fill(0); const G = (e, g) => { if (e.i >= 0) A[e.i][e.i] += g; if (e.j >= 0) A[e.j][e.j] += g; if (e.i >= 0 && e.j >= 0) { A[e.i][e.j] -= g; A[e.j][e.i] -= g; } }, J = (e, c) => { if (e.i >= 0) b[e.i] += c; if (e.j >= 0) b[e.j] -= c; };
      for (const e of L) if (e.k === 'R') G(e, 1 / e.v); else if (e.k === 'S') G(e, e.f(t) ? 10 : 1e-10); else if (e.k === 'V') { const g = 1 / e.r; G(e, g); J(e, g * e.f(t)); } else if (e.k === 'I') J(e, -e.f(t)); else if (e.k === 'C') { const g = e.v / dt; if (s) { G(e, g); J(e, g * e.q); } else if (!dc) G(e, CAP); } else { const [Is, vt] = DI[e.led ? 'led' : 'd'], x = Math.exp(Math.min(e.u / vt, 60)), g = Is / vt * x + 1e-10; e.g = g; e.c = Is * (x - 1) - g * e.u; G(e, g); J(e, -e.c); }
      const N = solve(A, b, n); let d = 0; for (let i = 0; i < n; i++) d = Math.max(d, Math.abs(N[i] - V[i])); V = N; for (const e of L) if (e.k === 'D') { const [Is, vt] = DI[e.led ? 'led' : 'd'], u = at(e.i) - at(e.j), vc = vt * Math.log(vt / (1.414 * Is)); let w = u; if (u > vc && Math.abs(u - e.u) > 2 * vt) { if (e.u > 0) { const k = 1 + (u - e.u) / vt; w = k > 0 ? e.u + vt * Math.log(k) : vc; } else w = vt * Math.log(u / vt); } d = Math.max(d, Math.abs(w - e.u), Math.abs(w - u)); e.u = w; } if (d < 1e-6) break;
    }
    out.t.push(t); names.forEach((x, i) => out.v[x].push(V[i])); out.v.GND.push(0); for (const e of L) { const u = at(e.i) - at(e.j); if (e.id) out.i[e.id].push(e.k === 'R' ? u / e.v : e.k === 'S' ? u * (e.f(t) ? 10 : 1e-10) : e.k === 'V' ? (e.f(t) - u) / e.r : e.k === 'I' ? e.f(t) : e.k === 'C' ? (s ? e.v * (u - e.q) / dt : 0) : e.g * u + e.c); if (e.k === 'C') e.q = u; }
  }
  const k = t => Math.max(0, Math.min(steps, Math.round(t / dt))); const cut = (a, t0, t1) => a.slice(k(t0), k(t1) + 1);
  return Object.assign(out, { at: (x, t) => out.v[x][k(t)], range: (x, t0 = 0, t1 = T) => { const c = cut(out.v[x], t0, t1); return [Math.min(...c), Math.max(...c)]; }, mean: (x, t0 = 0, t1 = T) => { const c = cut(out.v[x], t0, t1); return c.reduce((p, q) => p + q, 0) / c.length; }, peak: (id, t0 = 0, t1 = T) => Math.max(...cut(out.i[id], t0, t1).map(Math.abs)), cur: (id, t) => out.i[id][k(t)] });
}
