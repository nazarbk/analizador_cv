// node test/improve.test.js
const assert = require('assert');
const { improve, _internals: { strengthen, dateKey } } = require('../src/improve.js');

const S = (a, b, lang) => assert.strictEqual(strengthen(a, lang), b, a);
S('Responsable de la gestión de proveedores y compras', 'Gestioné proveedores y compras');
S('Responsable del almacén de Sevilla', null); // «del» no encaja con «de\s+»: se deja como está
S('Responsable de atención al cliente en tienda', 'Me encargué de atención al cliente en tienda');
S('Encargada de la coordinación de eventos', 'Coordiné eventos');
S('Realización de informes mensuales', 'Elaboré informes mensuales');
S('Participación en el proyecto de migración', 'Participé en el proyecto de migración');
S('Tareas de limpieza y reposición', 'Realicé tareas de limpieza y reposición');
S('Gestioné un presupuesto de 180.000 €', null);
S('Responsible for onboarding new clients', 'Handled onboarding new clients', 'en');
S('Worked on the payments API', 'Contributed to the payments API', 'en');

assert.ok(dateKey('Actualidad') === Infinity);
assert.ok(dateKey('03/2021') > dateKey('12/2020'));
assert.strictEqual(dateKey(''), null);

const edit = {
  name: 'Ana', headline: '', summary: '', draft: 'Analista con 6 años de experiencia. [Añade aquí tu logro más destacado con una cifra.]', linkedin: '',
  exp: [
    { title: 'Analista', company: 'Retail', start: '01/2019', end: '02/2022', desc: '• Responsable de la elaboración de informes\n• Responsable de la elaboración de informes\n• limpieza de datos' },
    { title: 'Analista Senior', company: 'Logística', start: '03/2022', end: 'Actualidad', desc: '• Automaticé 40 informes semanales' }
  ],
  skills: 'Excel, Python, excel, SQL, Power BI',
  langs: [{ name: 'Inglés', level: 'Avanzado (C1)' }, { name: 'Francés', level: '' }]
};
const r = improve(edit, { offerTerms: ['SQL', 'Power BI'] });
assert.strictEqual(r.edit.headline, 'Analista Senior');
assert.strictEqual(r.edit.exp[0].title, 'Analista Senior', 'la más reciente primero');
assert.strictEqual(r.edit.exp[1].desc, '• Elaboré informes\n• Limpieza de datos');
assert.strictEqual(r.edit.skills, 'SQL, Power BI, Excel, Python');
assert.ok(r.pending.some(p => /francés/.test(p)));
assert.ok(r.pending.some(p => /cifra/.test(p)));
assert.ok(r.pending.some(p => /LinkedIn/.test(p)));
assert.strictEqual(edit.exp[0].title, 'Analista', 'no modifica el original');
// párrafo largo -> viñetas
const p = improve({ exp: [{ title: 'X', desc: 'Atendí a clientes en tienda y gestioné la caja durante los turnos de mañana y tarde. Repuse el género del almacén y controlé el inventario semanal con el equipo. Formé a cuatro personas nuevas en el uso del TPV y en los protocolos de devoluciones.' }], skills: '' });
assert.strictEqual(p.edit.exp[0].desc.split('\n').length, 3);
// titular que era un puesto antiguo
const t = improve({ headline: 'Dependienta, Moda Levante S.L.', draft: 'Dependienta, Moda Levante S.L. con 9 años.', exp: [
  { title: 'Dependienta', company: 'Moda Levante S.L.', start: '01/2018', end: '05/2020', desc: '' },
  { title: 'Encargada de tienda', company: 'Zapaterías Turia', start: '06/2020', end: 'Actualidad', desc: '' }], skills: '' });
assert.strictEqual(t.edit.headline, 'Encargada de tienda');
assert.strictEqual(t.edit.draft, 'Encargada de tienda con 9 años.');
// CV vacío: no rompe
improve({}); improve({ exp: [], skills: '', langs: [] });
console.log('improve ok');
