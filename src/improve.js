/* CV mejorado sin IA: aplica arreglos seguros y deterministas a los datos editables del CV.
   improve(edit, { offerTerms, lang }) -> { edit, changes, pending }
   Regla: nunca se inventa información. Solo se reordena, se limpia o se reformula el arranque de una
   línea con un patrón fijo. Lo que necesita datos de la persona (cifras, niveles) va a «pending». */
(function (root) {
  'use strict';
  const fold = s => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
  const clone = o => JSON.parse(JSON.stringify(o));
  const bulletsOf = desc => String(desc || '').split('\n').map(l => l.replace(/^\s*[•·\-*–]\s*/, '').trim()).filter(Boolean);
  const cap = s => s ? s.charAt(0).toUpperCase() + s.slice(1) : s;
  const hasNumber = b => /\d/.test(b.replace(/\b(19|20)\d{2}\b/g, ''));

  // Arranques débiles -> verbo en pasado. Solo patrones que dan una frase correcta sin conocer el resto.
  // Orden: los más concretos primero.
  const NOUN_VERB_ES = [
    ['la gestion de', 'Gestioné'], ['la coordinacion de', 'Coordiné'], ['la elaboracion de', 'Elaboré'], ['la supervision de', 'Supervisé'],
    ['el desarrollo de', 'Desarrollé'], ['el diseno de', 'Diseñé'], ['el control de', 'Controlé'], ['la planificacion de', 'Planifiqué'],
    ['la organizacion de', 'Organicé'], ['la implantacion de', 'Implanté'], ['la implementacion de', 'Implementé'], ['el seguimiento de', 'Hice el seguimiento de'],
    ['la redaccion de', 'Redacté'], ['la preparacion de', 'Preparé'], ['el mantenimiento de', 'Mantuve'], ['la atencion a', 'Atendí a'], ['la atencion al', 'Atendí al'],
    ['la formacion de', 'Formé a'], ['el analisis de', 'Analicé'], ['la creacion de', 'Creé'], ['la venta de', 'Vendí'], ['la gestion del', 'Gestioné el'], ['la gestion de la', 'Gestioné la']
  ];
  const RULES_ES = [
    // «Responsable de la gestión de X» -> «Gestioné X»; «Responsable de X» -> «Me encargué de X»
    { re: /^(responsable|encargad[oa]) de\s+/, nouns: true, fallback: 'Me encargué de ' },
    { re: /^(realizacion|elaboracion) de\s+/, to: 'Elaboré ' },
    { re: /^participacion en\s+/, to: 'Participé en ' },
    { re: /^colaboracion en\s+/, to: 'Colaboré en ' },
    { re: /^(apoyo|ayuda) (en|a la|al)\s+/, to: m => 'Di apoyo ' + (m[2] === 'en' ? 'en ' : m[2] + ' ') },
    { re: /^tareas de\s+/, to: 'Realicé tareas de ' },
    { re: /^funciones de\s+/, to: 'Desempeñé funciones de ' }
  ];
  const RULES_EN = [
    { re: /^(was )?responsible for\s+/, to: 'Handled ' },
    { re: /^in charge of\s+/, to: 'Led ' },
    { re: /^(helped|assisted) with\s+/, to: 'Supported ' },
    { re: /^worked on\s+/, to: 'Contributed to ' },
    { re: /^involved in\s+/, to: 'Contributed to ' }
  ];

  function strengthen(line, lang) {
    const f = fold(line);
    for (const r of lang === 'en' ? RULES_EN : RULES_ES) {
      const m = f.match(r.re);
      if (!m) continue;
      let rest = line.slice(m[0].length);
      // la regla de «responsable de» deja un gerundio en inglés o un sustantivo en español: lo convertimos si sabemos
      if (r.nouns) {
        const fr = fold(rest);
        const hit = NOUN_VERB_ES.slice().sort((a, b) => b[0].length - a[0].length).find(([n]) => fr.startsWith(n + ' '));
        if (hit) return hit[1] + ' ' + rest.slice(hit[0].length).trim();
        return r.fallback + rest;
      }
      return (typeof r.to === 'function' ? r.to(m) : r.to) + rest;
    }
    return null;
  }

  // Fecha «MM/AAAA», «AAAA» o «Actualidad» -> número ordenable (actual = infinito)
  function dateKey(s) {
    const t = fold(s);
    if (!t.trim()) return null;
    if (/actualidad|present|hoy|now|heute/.test(t)) return Infinity;
    const m = t.match(/(?:(\d{1,2})\s*[\/.-]\s*)?((?:19|20)\d{2})/);
    return m ? +m[2] * 12 + (m[1] ? +m[1] : 12) : null;
  }

  function improve(edit0, o) {
    o = o || {};
    const lang = o.lang === 'en' ? 'en' : 'es';
    const edit = clone(edit0);
    const changes = [], pending = [];
    const add = (what, detail, before, after) => changes.push({ what, detail, before, after });

    // 3) Experiencia: de la más reciente a la más antigua
    if (Array.isArray(edit.exp) && edit.exp.length > 1) {
      const keyed = edit.exp.map((e, i) => ({ e, i, k: dateKey(e.end) ?? dateKey(e.start) }));
      if (keyed.every(x => x.k != null)) {
        const sorted = keyed.slice().sort((a, b) => (b.k - a.k) || (dateKey(b.e.start) || 0) - (dateKey(a.e.start) || 0) || a.i - b.i);
        if (sorted.some((x, i) => x.i !== i)) { edit.exp = sorted.map(x => x.e); add('Orden de la experiencia', 'Puestos ordenados del más reciente al más antiguo, como esperan los ATS y los reclutadores.'); }
      }
    }
    // 1b) Titular que en realidad es un puesto antiguo («Dependienta, Moda Levante S.L.»): se cambia por el más reciente
    const ex0 = edit.exp && edit.exp[0];
    const oldHead = String(edit.headline || '').trim();
    if (oldHead && ex0 && ex0.title && fold(oldHead) !== fold(ex0.title) &&
        edit.exp.slice(1).some(e => e.company && fold(oldHead).includes(fold(e.company)))) {
      edit.headline = ex0.title;
      if (edit.draft) edit.draft = edit.draft.replace(oldHead, ex0.title);
      add('Titular', 'Era un puesto anterior; ahora muestra tu puesto más reciente.', oldHead, ex0.title);
    }
    // 1) Titular (tras ordenar): si falta, el puesto más reciente
    if (!String(edit.headline || '').trim() && edit.exp && edit.exp[0] && edit.exp[0].title) {
      edit.headline = edit.exp[0].title;
      add('Titular', 'Añadido bajo tu nombre con tu puesto más reciente.', '', edit.headline);
    }
    // 2) Perfil: si falta, se usa el borrador (con huecos entre corchetes para completar)
    if (!String(edit.summary || '').trim() && String(edit.draft || '').trim()) {
      add('Perfil profesional', 'Añadido un perfil de borrador con tus datos. Completa lo que va entre corchetes.', '', edit.draft);
    }
    // 4) Viñetas: una idea por línea, arranque con verbo, sin repeticiones
    let rewritten = 0, split = 0, dups = 0, noNumber = 0;
    (edit.exp || []).forEach(e => {
      let bs = bulletsOf(e.desc);
      // párrafo largo sin viñetas -> una viñeta por frase
      if (bs.length === 1 && bs[0].split(/\s+/).length > 35) {
        const parts = bs[0].split(/(?<=[.;])\s+(?=[A-ZÁÉÍÓÚÑ])/).map(s => s.replace(/[;]$/, '.').trim()).filter(Boolean);
        if (parts.length > 1) { bs = parts; split++; }
      }
      const seen = new Set();
      bs = bs.filter(b => { const k = fold(b).replace(/[^a-z0-9]/g, ''); if (seen.has(k)) { dups++; return false; } seen.add(k); return true; });
      bs = bs.map(b => {
        const s = strengthen(b, lang);
        if (s && s !== b) { rewritten++; add('Viñeta reformulada', (e.title || 'Puesto') + (e.company ? ' · ' + e.company : ''), b, cap(s)); return cap(s); }
        return cap(b);
      });
      if (bs.length && !bs.some(hasNumber)) noNumber++;
      e.desc = bs.map(b => '• ' + b).join('\n');
    });
    if (split) add('Descripciones en viñetas', split === 1 ? 'Un párrafo largo se ha dividido en viñetas, una por frase.' : split + ' párrafos largos se han dividido en viñetas, una por frase.');
    if (dups) add('Líneas repetidas', (dups === 1 ? 'Quitada 1 línea repetida' : 'Quitadas ' + dups + ' líneas repetidas') + ' dentro de un mismo puesto.');
    // 5) Habilidades: sin duplicados y, si hay oferta, primero las que pide
    const skills = String(edit.skills || '').split(/[,;\n]/).map(s => s.trim()).filter(Boolean);
    const uniq = skills.filter((s, i) => skills.findIndex(t => fold(t) === fold(s)) === i);
    const terms = (o.offerTerms || []).map(fold);
    let ordered = uniq;
    if (terms.length) {
      const inOffer = s => terms.some(t => fold(s) === t || fold(s).includes(t) || t.includes(fold(s)));
      ordered = uniq.filter(inOffer).concat(uniq.filter(s => !inOffer(s)));
    }
    if (uniq.length !== skills.length) add('Habilidades', skills.length - uniq.length === 1 ? 'Quitada 1 habilidad repetida.' : 'Quitadas ' + (skills.length - uniq.length) + ' habilidades repetidas.');
    if (ordered.some((s, i) => s !== uniq[i])) add('Habilidades', 'Primero las que pide la oferta: es lo que el reclutador busca de un vistazo.');
    edit.skills = ordered.join(', ');

    // Lo que no se puede hacer automáticamente
    if (noNumber) pending.push(noNumber === 1 ? 'Un puesto no tiene ninguna cifra. Añade al menos un resultado medible (%, €, plazos, volumen).' : noNumber + ' puestos no tienen ninguna cifra. Añade al menos un resultado medible en cada uno (%, €, plazos, volumen).');
    if (rewritten) pending.push('Revisa las ' + (rewritten === 1 ? 'viñeta reformulada' : rewritten + ' viñetas reformuladas') + ': el verbo se elige por un patrón fijo y puede no ser el más preciso.');
    const noLevel = (edit.langs || []).filter(l => l.name && !String(l.level || '').trim());
    if (noLevel.length) pending.push('Indica tu nivel de ' + noLevel.map(l => l.name.toLowerCase()).join(', ') + ' (A1–C2 o nativo).');
    if (!String(edit.linkedin || '').trim()) pending.push('Añade tu perfil de LinkedIn si lo tienes.');
    return { edit, changes, pending };
  }

  const api = { improve, _internals: { strengthen, dateKey } };
  root.CVImprove = api;
  if (typeof module !== 'undefined') module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
