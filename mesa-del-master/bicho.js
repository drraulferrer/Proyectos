/* Crónicas D&D: la ficha completa de las criaturas y lo que les hace cada tipo de daño. Los datos son
   data/srd-fichas.json (SRD 5.2.1 en español, CC BY 4.0), por nombre:
   { t tipo, ca, ini, pg, v velocidad, c [[valor, salvación] × 6], h habilidades, r resistencias, vu vulnerabilidades,
     im inmunidades («daños; estados»), e equipo, s sentidos, i idiomas, vd, ra rasgos, ac acciones, ad adicionales,
     re reacciones, le legendarias }, y cada apartado es [[nombre, texto]].
   Módulo puro (window.BICHO); pruebas en servidor/bicho.test.mjs. */
(function (g) {
  "use strict";

  var TIPOS = ["ácido", "contundente", "cortante", "frío", "fuego", "fuerza", "necrótico", "perforante", "psíquico", "radiante", "relámpago", "trueno", "veneno"];
  var AB = ["Fue", "Des", "Con", "Int", "Sab", "Car"];
  var PARTES = [["ra", "Atributos"], ["ac", "Acciones"], ["ad", "Acciones adicionales"], ["re", "Reacciones"], ["le", "Acciones legendarias"]];
  var CONJURO = { "Descarga de fuego": "fuego", "Rayo de escarcha": "frío", "Toque helado": "necrótico", "Descarga sobrenatural": "fuerza", "Llama sagrada": "radiante",
    "Burla dañina": "psíquico", "Proyectil mágico": "fuerza", "Saeta guía": "radiante", "Manos ardientes": "fuego", "Ola atronadora": "trueno", "Rayo abrasador": "fuego",
    "Hacer añicos": "trueno", "Arma espiritual": "fuerza", "Bola de fuego": "fuego", "Relámpago": "relámpago" };
  var ORBE = ["ácido", "frío", "fuego", "relámpago", "trueno", "veneno"]; // quien lanza orbe cromático elige el tipo
  /* Armas de la SRD: los dados que tiran y el tipo de daño. La más larga primero, para no confundir «Hacha de mano» con «Hacha». */
  var ARMAS = [["bastón", "1d6 1d8", "contundente"], ["daga", "1d4", "perforante"], ["garrote grande", "1d8", "contundente"], ["garrote", "1d4", "contundente"], ["hacha de mano", "1d6", "cortante"],
    ["hoz", "1d4", "cortante"], ["jabalina", "1d6", "perforante"], ["lanza de caballería", "1d10", "perforante"], ["lanza", "1d6 1d8", "perforante"], ["martillo ligero", "1d4", "contundente"],
    ["maza a dos manos", "2d6", "contundente"], ["maza", "1d6", "contundente"], ["arco corto", "1d6", "perforante"], ["ballesta ligera", "1d8", "perforante"], ["dardo", "1d4", "perforante"],
    ["honda", "1d4", "contundente"], ["alabarda", "1d10", "cortante"], ["cimitarra", "1d6", "cortante"], ["espada corta", "1d6", "perforante"], ["espada larga", "1d8 1d10", "cortante"],
    ["espadón", "2d6", "cortante"], ["estoque", "1d8", "perforante"], ["guja", "1d10", "cortante"], ["hacha a dos manos", "1d12", "cortante"], ["hacha de guerra", "1d8 1d10", "cortante"],
    ["látigo", "1d4", "cortante"], ["lucero del alba", "1d8", "perforante"], ["mangual", "1d8", "contundente"], ["martillo de guerra", "1d8 1d10", "contundente"], ["pica", "1d10", "perforante"],
    ["pico de guerra", "1d8 1d10", "perforante"], ["tridente", "1d8 1d10", "perforante"], ["arco largo", "1d8", "perforante"], ["ballesta de mano", "1d6", "perforante"],
    ["ballesta pesada", "1d10", "perforante"], ["cerbatana", "1", "perforante"], ["mosquete", "1d12", "perforante"], ["pistola", "1d10", "perforante"]];
  /* Hasta el 28-dic-2026 el bestiario tenía estos dos nombres cambiados entre sí: una criatura guardada antes se reconoce por sus PG. */
  var CAMBIADAS = { "espectro|67": "Aparición", "aparicion|22": "Espectro" };

  function llano(s) { return String(s == null ? "" : s).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/\s+/g, " ").trim(); }
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function signo(n) { return n >= 0 ? "+" + n : "−" + Math.abs(n); }

  var de = null, indice = null;
  function busca(D, nombre, pg) {
    if (!D) return null;
    if (de !== D) {
      indice = Object.keys(D).reduce(function (o, k) { o[llano(k)] = D[k]; return o; }, Object.create(null));
      de = D;
    }
    var n = llano(nombre).replace(/\s*\(.*\)/, "").replace(/\s+\d+$/, ""), otra = CAMBIADAS[n + "|" + pg];
    return (otra && D[otra]) || indice[n] || null;
  }

  function lista(t) { return String(t || "").split(/,\s*/).map(function (x) { return x.trim(); }).filter(Boolean); }
  function deDano(t) { return lista(t).filter(function (x) { return TIPOS.indexOf(x) >= 0; }); }
  function defensas(f) {
    var im = String((f && f.im) || "").replace(";", ",");
    return { r: deDano(f && f.r), i: deDano(im), v: deDano(f && f.vu),
      e: lista(im).map(function (x) { return x.replace(/\s*\(.*$/, ""); }).filter(function (x) { return TIPOS.indexOf(x) < 0; }) };
  }

  /* partes: [[cantidad, tipo]]. Sin tipo o sin ficha, el daño pasa entero. */
  function dano(partes, f) {
    var z = defensas(f), avisos = [], n = 0;
    partes.forEach(function (p) {
      var c = p[0], t = p[1], d = "daño de " + t;
      if (/^(contundente|cortante|necrótico|perforante|psíquico|radiante)$/.test(t)) d = "daño " + t;
      if (z.i.indexOf(t) >= 0) { c = 0; avisos.push("Inmune al " + d + ": nada."); }
      else {
        if (z.r.indexOf(t) >= 0) { c = Math.floor(c / 2); avisos.push("Resiste el " + d + ": la mitad."); }
        if (z.v.indexOf(t) >= 0) { c *= 2; avisos.push("Vulnerable al " + d + ": el doble."); }
      }
      n += c;
    });
    return { n: n, t: avisos.length ? " " + avisos.join(" ") : "" };
  }

  function conjuro(n, f) {
    if (n !== "Orbe cromático") return CONJURO[n] || "";
    return ORBE.reduce(function (a, t) { return dano([[12, t]], f).n > dano([[12, a]], f).n ? t : a; });
  }

  function arma(p) {
    if (TIPOS.indexOf(p && p.dt) >= 0) return p.dt;
    if (p && p.dt === "nada") return ""; // quien dirige ha dejado el tipo sin indicar
    var dado = (/\d+d\d+/i.exec(String((p && p.dmg) || "")) || [""])[0].toLowerCase(), t = "";
    if (!dado) return "";
    (Array.isArray(p.mochila) ? p.mochila : []).forEach(function (o) {
      var n = llano(o && o.n), a = t ? null : ARMAS.filter(function (x) { return n.indexOf(llano(x[0])) === 0; })[0];
      if (a && a[1].split(" ").indexOf(dado) >= 0) t = a[2];
    });
    return t;
  }

  /* Tipo de daño del golpe de una criatura: el de la acción que tira esos dados, antes la que se llama igual. */
  function golpe(f, nombre, dmg) {
    var dado = String(dmg || "").replace(/\s/g, "").toLowerCase(), n = llano(nombre), rx = /\((\d+d\d+(?:\s*[+−-]\s*\d+)?)\) de daño (?:de )?([a-záéíóú]+)/;
    var A = ((f && f.ac) || []).map(function (a) { var m = rx.exec(a[1]); return m && TIPOS.indexOf(m[2]) >= 0 ? { n: llano(a[0]).replace(/\s*\(.*$/, ""), d: m[1].replace(/\s/g, ""), t: m[2] } : null; }).filter(Boolean);
    var x = A.filter(function (a) { return n.indexOf(a.n) >= 0; })[0] || A.filter(function (a) { return a.d === dado; })[0];
    return x ? x.t : "";
  }
  function aliento(f) {
    var a = ((f && f.ac) || []).filter(function (x) { return /^aliento/i.test(x[0]) && /de daño/.test(x[1]); })[0], m = a && /de daño (?:de )?([a-záéíóú]+)/.exec(a[1]);
    return m && TIPOS.indexOf(m[1]) >= 0 ? m[1] : "";
  }

  function inmune(f, estado) {
    var E = defensas(f).e, k = llano(estado);
    if (k === "dormido") return E.indexOf("inconsciente") >= 0 || E.indexOf("cansancio") >= 0;
    return E.some(function (x) { return llano(x) === k; });
  }

  /* Una línea para quien dirige, delante del botón de atacar. */
  function resumen(f) {
    var z = defensas(f);
    return [z.v.length && "Vulnerable a " + z.v.join(", "), z.r.length && "Resiste " + z.r.join(", "), z.i.length && "Inmune a " + z.i.join(", ")].filter(Boolean).join(". ");
  }

  function html(f) {
    if (!f) return "";
    var dato = function (r, t) { return t ? "<p><b>" + r + "</b> " + esc(t) + "</p>" : ""; };
    return '<div class="bch"><p class="sub">' + esc(f.t) + '</p><p><b>CA</b> ' + esc(f.ca) + ' · <b>PG</b> ' + esc(f.pg) + ' · <b>Iniciativa</b> ' + signo(+f.ini || 0) + '</p>' + dato("Velocidad", f.v) +
      '<table><thead><tr><th></th>' + AB.map(function (a) { return "<th>" + a + "</th>"; }).join("") + "</tr></thead><tbody>" +
      [["Valor", function (x) { return +x[0]; }], ["Mod.", function (x) { return signo(Math.floor((x[0] - 10) / 2)); }], ["Salv.", function (x) { return signo(+x[1]); }]].map(function (r) {
        return "<tr><th>" + r[0] + "</th>" + (f.c || []).map(function (x) { return "<td>" + r[1](x) + "</td>"; }).join("") + "</tr>";
      }).join("") + "</tbody></table>" +
      dato("Habilidades", f.h) + dato("Vulnerabilidades", f.vu) + dato("Resistencias", f.r) + dato("Inmunidades", f.im) + dato("Equipo", f.e) + dato("Sentidos", f.s) + dato("Idiomas", f.i) + dato("VD", f.vd) +
      PARTES.map(function (P) {
        return (f[P[0]] || []).length ? "<h4>" + P[1] + "</h4>" + f[P[0]].map(function (x) { return "<p>" + (x[0] ? "<b>" + esc(x[0]) + ".</b> " : "") + esc(x[1]) + "</p>"; }).join("") : "";
      }).join("") + "</div>";
  }

  /* Lo que necesita quien narra: qué la frena y qué sabe hacer. */
  function ia(n, f) {
    if (!f) return "";
    var corta = function (t, k) { return t.length > k ? t.slice(0, k).replace(/\s+\S*$/, "") + "…" : t; }, noms = function (k) { return (f[k] || []).map(function (x) { return x[0]; }).filter(Boolean).join(", "); };
    return corta(["- " + n + ": " + f.t, resumen(f), f.s && "Sentidos: " + f.s,
      (f.ra || []).length && "Atributos: " + f.ra.map(function (x) { return x[0] + " (" + corta(x[1], 90) + ")"; }).slice(0, 4).join("; "),
      noms("ac") && "Acciones: " + corta(noms("ac"), 200), noms("ad") && "Adicionales: " + noms("ad"), noms("re") && "Reacciones: " + noms("re"), noms("le") && "Legendarias: " + corta(noms("le"), 90)].filter(Boolean).join(". "), 890);
  }

  g.BICHO = { golpe: golpe, aliento: aliento, TIPOS: TIPOS, busca: busca, defensas: defensas, dano: dano, conjuro: conjuro, arma: arma, inmune: inmune, resumen: resumen, html: html, ia: ia };
})(typeof window !== "undefined" ? window : globalThis);
