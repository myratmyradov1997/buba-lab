// Сборка одного автономного HTML: node tools/build.mjs [--dev]
import esbuild from 'esbuild'; import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), dev = process.argv.includes('--dev');
const font = (pkg, file, fam, w, uni) => { const b = fs.readFileSync(path.join(root, 'node_modules/@fontsource', pkg, 'files', file)).toString('base64'); return `@font-face{font-family:'${fam}';font-style:normal;font-weight:${w};font-display:block;src:url(data:font/woff2;base64,${b}) format('woff2');unicode-range:${uni}}`; };
const CYR = 'U+0301,U+0400-045F,U+0490-0491,U+04B0-04B1,U+2116', LAT = 'U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD';
const fonts = [400, 500, 600, 700].flatMap(w => [font('onest', `onest-cyrillic-${w}-normal.woff2`, 'Onest', w, CYR), font('onest', `onest-latin-${w}-normal.woff2`, 'Onest', w, LAT)]).concat([400, 700].flatMap(w => [font('jetbrains-mono', `jetbrains-mono-cyrillic-${w}-normal.woff2`, 'JetBrains Mono', w, CYR), font('jetbrains-mono', `jetbrains-mono-latin-${w}-normal.woff2`, 'JetBrains Mono', w, LAT)])).join('\n');
const js = await esbuild.build({ entryPoints: [path.join(root, 'src/ui/app.js')], bundle: true, minify: !dev, format: 'iife', target: ['chrome90', 'firefox90', 'safari15'], write: false, legalComments: 'none', charset: 'utf8', metafile: true, define: { __BUILD__: JSON.stringify(new Date().toISOString().slice(0, 10)) } });
// тексты лицензий библиотек, которые попали в файл
const pk = new Set(['@fontsource/onest', '@fontsource/jetbrains-mono']); for (const f of Object.keys(js.metafile.inputs)) { const m = f.match(/node_modules\/((?:@[^/]+\/)?[^/]+)\//); if (m) pk.add(m[1]); }
const lic = new Map(); for (const n of [...pk].sort()) { const d = path.join(root, 'node_modules', n), f = fs.readdirSync(d).find(x => /^licen/i.test(x)); if (!f) throw Error('нет текста лицензии: ' + n); const t = fs.readFileSync(path.join(d, f), 'utf8').trim(); lic.set(t, [...(lic.get(t) || []), n]); }
const licText = [...lic].map(([t, n]) => `${n.join(', ')}\n\n${t}`).concat('Шрифт экрана 8×8: MicroPython, font_petme128_8x8, © 2013, 2014 Damien P. George, лицензия MIT.').join('\n\n' + '='.repeat(70) + '\n\n');
const css = await esbuild.transform(fs.readFileSync(path.join(root, 'src/ui/style.css'), 'utf8'), { loader: 'css', minify: !dev, charset: 'utf8' });
let html = fs.readFileSync(path.join(root, 'src/ui/index.html'), 'utf8');
const code = js.outputFiles[0].text.replace(/<\/script/gi, '<\\/script').replace(/<!--/g, '<\\!--');
html = html.replace('/*FONTS*/', () => fonts).replace('/*CSS*/', () => css.code).replace('/*JS*/', () => code).replace('/*LIC*/', () => licText.replace(/<\/script/gi, ''));
fs.mkdirSync(path.join(root, 'output'), { recursive: true }); const out = path.join(root, 'output/buba-lab.html'); fs.writeFileSync(out, html); console.log(`${out}: ${(fs.statSync(out).size / 1048576).toFixed(2)} МБ`);
