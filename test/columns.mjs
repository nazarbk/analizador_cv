// Comprueba la lectura de PDF a columnas con src/extract.js (el mismo código que corre en el navegador).
// Uso: python3 test/make_columns.py && node test/columns.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const NM = [path.join(ROOT, 'node_modules'), process.env.CV_NODE_MODULES, '/opt/npm-tools/node_modules'].find(p => p && fs.existsSync(path.join(p, 'pdfjs-dist')));
const pdfjs = await import(pathToFileURL(path.join(NM, 'pdfjs-dist/legacy/build/pdf.mjs')).href);
globalThis.window = globalThis;
globalThis.CV_LIBS = { pdfjs: async () => Object.assign({}, pdfjs, { getDocument: o => pdfjs.getDocument(Object.assign({ verbosity: 0 }, o)) }) };
(0, eval)(fs.readFileSync(path.join(ROOT, 'src/extract.js'), 'utf8'));

const DIR = path.join(ROOT, 'test/files/columns');
const norm = s => s.replace(/\s+/g, ' ').trim();
let fails = 0;
for (const f of fs.readdirSync(DIR).filter(f => f.endsWith('.pdf')).sort()) {
  const exp = JSON.parse(fs.readFileSync(path.join(DIR, f.replace('.pdf', '.json')), 'utf8'));
  const buf = fs.readFileSync(path.join(DIR, f));
  const { text, meta } = await window.CVExtract.fromPdf(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength));
  const lines = text.split('\n').map(norm).filter(Boolean);
  const errs = [];
  if (!!meta.columns !== exp.columns) errs.push(`columnas: ${meta.columns} (esperado ${exp.columns})`);
  if (exp.blocks) {
    // cada línea esperada aparece sola en una línea y en el orden previsto
    const want = exp.blocks.flat().map(norm);
    const pos = want.map(w => lines.indexOf(w));
    want.forEach((w, i) => { if (pos[i] < 0) errs.push('no aparece como línea propia: «' + w + '»'); });
    for (let i = 1; i < pos.length; i++) if (pos[i] >= 0 && pos[i - 1] >= 0 && pos[i] < pos[i - 1]) { errs.push(`orden: «${want[i]}» va antes que «${want[i - 1]}»`); break; }
  }
  console.log((errs.length ? '✗ ' : '✓ ') + f + (errs.length ? '\n    ' + errs.slice(0, 4).join('\n    ') + (process.env.DEBUG ? '\n' + lines.join('\n') : '') : ''));
  fails += errs.length ? 1 : 0;
}
console.log(fails ? fails + ' casos fallan' : 'todo bien');
process.exit(fails ? 1 : 0);
