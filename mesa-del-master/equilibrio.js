/* Crónicas D&D: qué cubre un grupo y qué le falta.
   Una clase cubre papeles (2: es lo suyo; 1: puede hacerlo) y las habilidades y conjuros de la ficha, si se conocen, mandan
   sobre la clase. Los papeles siguen el reparto de las guías de composición de grupo; no son una regla del juego.
   Un miembro es { nombre, clase, hab: [[habilidad, bono]] o nada si no se sabe, conj: [conjuro], de }. */
(function (g) {
  "use strict";
  var PAPELES = [
    { k: "frente", n: "Primera línea", t: "Aguanta golpes y protege a los demás", base: true },
    { k: "cura", n: "Curación", t: "Devuelve puntos de golpe y levanta a quien cae", base: true },
    { k: "control", n: "Control", t: "Frena, inmoviliza o aparta a los enemigos", base: true },
    { k: "explora", n: "Exploración", t: "Se adelanta sin ser visto y encuentra trampas", base: true },
    { k: "social", n: "Trato con la gente", t: "Convence, engaña o intimida", base: true },
    { k: "dano", n: "Daño a un enemigo", t: "Tumba rápido a un solo objetivo" },
    { k: "area", n: "Daño en área", t: "Alcanza a varios enemigos a la vez" },
    { k: "apoyo", n: "Apoyo", t: "Mejora a sus compañeros" },
    { k: "saber", n: "Saber", t: "Conocimiento arcano, Historia, Naturaleza y Religión" },
    { k: "util", n: "Magia fuera del combate", t: "Adivinar, viajar, abrir paso" }
  ];
  var CLASES = {
    "Bárbaro": { frente: 2, dano: 2 },
    "Bardo": { control: 2, social: 2, apoyo: 2, util: 2, cura: 1, saber: 1, explora: 1 },
    "Brujo": { dano: 2, social: 2, control: 1, area: 1, util: 1 },
    "Clérigo": { cura: 2, apoyo: 2, util: 2, frente: 1, control: 1, area: 1, dano: 1 },
    "Druida": { cura: 2, control: 2, area: 2, util: 2, apoyo: 1 },
    "Explorador": { explora: 2, dano: 2, frente: 1, control: 1, cura: 1 },
    "Guerrero": { frente: 2, dano: 2 },
    "Hechicero": { area: 2, dano: 1, control: 1, social: 1, apoyo: 1, util: 1 },
    "Mago": { control: 2, area: 2, saber: 2, util: 2, apoyo: 1, dano: 1 },
    "Monje": { dano: 2, explora: 2, frente: 1 },
    "Paladín": { frente: 2, dano: 2, apoyo: 2, cura: 1, social: 1 },
    "Pícaro": { explora: 2, dano: 2, social: 1 },
    "Artífice": { saber: 2, apoyo: 2, util: 2, frente: 1, cura: 1, explora: 1, dano: 1 }
  };
  var RAIZ = [["Bárbaro", /\bbarbar[oa]\b/], ["Bardo", /\bbard[oa]\b/], ["Brujo", /\bbruj[oa]\b/], ["Clérigo", /\bclerig[oa]\b/], ["Druida", /\bdruid(a|esa)\b/],
    ["Explorador", /\bexplorador(a)?\b/], ["Guerrero", /\bguerrer[oa]\b/], ["Hechicero", /\bhechicer[oa]\b/], ["Mago", /\bmag[oa]\b/], ["Monje", /\bmonj[ea]\b/],
    ["Paladín", /\bpaladin(a)?\b/], ["Pícaro", /\bpicar[oa]\b/], ["Artífice", /\bartifice\b/]];
  var SIN_MAGIA = ["Guerrero", "Bárbaro", "Pícaro", "Monje"], TRATO = ["Persuasión", "Engaño", "Intimidación"], SABER = ["Conocimiento arcano", "Historia", "Naturaleza", "Religión"];
  var ANTES = ["Percepción", "Sigilo", "Persuasión", "Investigación", "Perspicacia"];
  var CURAN = /\bcur(ar|acion)\b|buenas bayas|revivir/, REPETIDA = 8, MAX_HUECOS = 5;

  function flat(v) { return String(v == null ? "" : v).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim(); }
  function clasesDe(t) { t = flat(t); return RAIZ.filter(function (x) { return x[1].test(t); }).map(function (x) { return x[0]; }); }
  function nombres(m) { return Array.isArray(m.hab) ? m.hab.map(function (h) { return h[0]; }) : null; }
  function cuantas(L, de) { return de.filter(function (x) { return L.indexOf(x) >= 0; }).length; }

  /* Lo que las habilidades y los conjuros conocidos cambian de lo que se espera de la clase. */
  function ajusta(m, N) {
    var H = nombres(m), R = Object.assign({}, N);
    if (H) {
      var trato = cuantas(H, TRATO), saber = cuantas(H, SABER);
      R.social = trato ? Math.max(N.social || 0, trato > 1 ? 2 : 1) : 0;
      R.saber = Math.min(2, saber);
      R.explora = H.indexOf("Sigilo") < 0 ? 0 : Math.max(N.explora || 0, cuantas(H, ["Percepción", "Investigación"]) ? 2 : 1);
    }
    if (R.cura && Array.isArray(m.conj) && m.conj.length && clasesDe(m.clase).indexOf("Paladín") < 0 && !m.conj.some(function (c) { return CURAN.test(flat(c)); })) R.cura = 0;
    return R;
  }
  function niveles(m) {
    var N = {};
    clasesDe(m.clase).forEach(function (c) { Object.keys(CLASES[c]).forEach(function (k) { N[k] = Math.max(N[k] || 0, CLASES[c][k]); }); });
    return ajusta(m, N);
  }
  function papelesDe(m) { var N = niveles(m); return PAPELES.filter(function (p) { return N[p.k]; }); }

  /* Un personaje puede llegar por varios sitios (grupo, ficha enviada, propuesta): cuenta el primero. */
  function unicos(M) {
    var ya = {};
    return (Array.isArray(M) ? M : []).filter(function (m) { var k = m && flat(m.nombre); if (!k || ya["_" + k]) return false; ya["_" + k] = 1; return true; });
  }
  function nombreRepetido(M, n) { return M.some(function (m) { return flat(m.nombre) === flat(n); }); }
  function repetidas(M) {
    return Object.keys(CLASES).map(function (c) {
      return { clase: c, quien: M.filter(function (m) { return clasesDe(m.clase).indexOf(c) >= 0; }).map(function (m) { return m.nombre; }) };
    }).filter(function (x) { return x.quien.length > 1; });
  }
  function analiza(M, HAB) {
    M = unicos(M);
    var N = M.map(niveles);
    var P = PAPELES.map(function (p) {
      var Q = M.map(function (m, i) { return { nombre: m.nombre, nivel: N[i][p.k] || 0 }; }).filter(function (x) { return x.nivel; });
      return Object.assign({}, p, { quien: Q.sort(function (a, b) { return b.nivel - a.nivel; }) });
    });
    var H = (HAB || []).map(function (n) {
      var Q = [];
      M.forEach(function (m) { (m.hab || []).forEach(function (h) { if (h[0] === n) Q.push({ nombre: m.nombre, m: h[1] }); }); });
      return { n: n, quien: Q.sort(function (a, b) { return b.m - a.m; }) };
    });
    var faltan = P.filter(function (p) { return p.base && !p.quien.length; }).map(function (p) { return p.n; }), repes = repetidas(M);
    return { n: M.length, papeles: P, hab: H, faltan: faltan, repes: repes, ok: M.length > 0 && !faltan.length && !repes.length,
      sinHab: M.filter(function (m) { return !Array.isArray(m.hab); }).map(function (m) { return m.nombre; }),
      sinClase: M.filter(function (m) { return !clasesDe(m.clase).length; }).map(function (m) { return m.nombre; }) };
  }
  /* Las habilidades que nadie tiene, primero las que sostienen un papel básico. */
  function huecosHab(M, HAB) {
    var F = analiza(M, HAB).hab.filter(function (h) { return !h.quien.length; }).map(function (h) { return h.n; });
    return ANTES.filter(function (n) { return F.indexOf(n) >= 0; }).concat(F.filter(function (n) { return ANTES.indexOf(n) < 0; }));
  }

  function mejor(M) {
    var B = {};
    M.map(niveles).forEach(function (N) { Object.keys(N).forEach(function (k) { B[k] = Math.max(B[k] || 0, N[k]); }); });
    return B;
  }
  /* Puntos que suma cada clase a un grupo empezado. Se añaden a los de las respuestas del jugador, que siguen pesando. */
  function puntos(M, clases) {
    M = unicos(M);
    if (!M.length) return {};
    var B = mejor(M), R = {}, usadas = ocupadas(M);
    clases.forEach(function (c) {
      var N = CLASES[c] || {};
      R[c] = PAPELES.reduce(function (s, p) {
        var hay = B[p.k] || 0, da = N[p.k] || 0;
        return s + (da <= hay ? 0 : hay ? 1 : p.base ? 2 * da : 0.5 * da);
      }, usadas.indexOf(c) >= 0 ? -REPETIDA : 0);
    });
    return R;
  }
  function ocupadas(M) {
    var U = unicos(M).reduce(function (L, m) { return L.concat(clasesDe(m.clase)); }, []);
    return Object.keys(CLASES).filter(function (c) { return U.indexOf(c) >= 0; });
  }
  /* Las clases que se le ofrecen a la IA: sin las ocupadas, salvo que el jugador la nombre o no quede ninguna que le valga. */
  function libres(clases, M, r) {
    r = r || {};
    var U = ocupadas(M), pide = clasesDe(r.idea), L = clases.filter(function (c) { return U.indexOf(c) < 0 || pide.indexOf(c) >= 0; });
    var vale = r.magia === "nada" ? L.some(function (c) { return SIN_MAGIA.indexOf(c) >= 0; }) : L.length;
    return vale ? L : clases.slice();
  }

  /* Cuántas habilidades puede sumar una combinación: cada clase elige las suyas entre las que nadie tiene. */
  function alcance(combo, cl, faltan) {
    var F = faltan.slice();
    combo.slice().sort(function (a, b) { return cl[a].sk.length - cl[b].sk.length; }).forEach(function (c) {
      var coge = F.filter(function (h) { return cl[c].sk.indexOf(h) >= 0; }).slice(0, cl[c].n);
      F = F.filter(function (h) { return coge.indexOf(h) < 0; });
    });
    return faltan.length - F.length;
  }
  function nota(M, combo, cl, faltan) {
    var L = M.concat(combo.map(function (c) { return { nombre: c, clase: c }; })), B = mejor(L);
    var curan = L.filter(function (m) { return niveles(m).cura; }).length;
    return PAPELES.reduce(function (s, p) { var n = B[p.k] || 0; return s + (p.base ? [0, 7, 10][n] : [0, 2, 3][n]); }, 0) + (curan > 1 ? 2 : 0) + alcance(combo, cl, faltan) / 2;
  }
  function combina(L, k) {
    if (!k) return [[]];
    return L.reduce(function (R, x, i) { return R.concat(combina(L.slice(i + 1), k - 1).map(function (c) { return [x].concat(c); })); }, []);
  }
  /* Las tres mejores formas de completar el grupo con «huecos» personas más. */
  function completa(M, huecos, cl, HAB) {
    M = unicos(M);
    var k = Math.min(huecos, MAX_HUECOS), U = ocupadas(M), L = Object.keys(cl).filter(function (c) { return CLASES[c] && U.indexOf(c) < 0; }), F = huecosHab(M, HAB);
    if (k < 1 || L.length < k) return [];
    return combina(L, k).map(function (c) { return { c: c, p: nota(M, c, cl, F) }; })
      .sort(function (a, b) { return b.p - a.p; }).slice(0, 3).map(function (x) { return x.c; });
  }

  function encargo(M, HAB) {
    var A = analiza(M, HAB);
    if (!A.n) return "";
    var F = A.hab.filter(function (h) { return !h.quien.length; }).map(function (h) { return h.n; });
    return "Clases ya ocupadas, que no se repiten salvo que el jugador la pida con sus palabras: " + (ocupadas(M).join(", ") || "ninguna") + "." +
      (A.faltan.length ? " Nadie cubre todavía: " + A.faltan.join(", ") + "." : " Los papeles básicos ya están cubiertos.") +
      (F.length && !A.sinHab.length ? " Habilidades que nadie tiene: " + F.join(", ") + "." : "") +
      " Entre las clases que encajen con lo que pide el jugador, elige la que tape más huecos.";
  }

  g.EQUILIBRIO = { PAPELES: PAPELES, clasesDe: clasesDe, papelesDe: papelesDe, unicos: unicos, nombreRepetido: nombreRepetido, analiza: analiza, huecosHab: huecosHab, puntos: puntos, libres: libres, completa: completa, encargo: encargo };
})(typeof window !== "undefined" ? window : globalThis);
