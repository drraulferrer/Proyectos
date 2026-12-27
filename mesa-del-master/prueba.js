/* Crónicas D&D: «Probar como jugador». Hace una copia de una historia para recorrerla sin tocar la partida y apunta
   lo que un jugador echa en falta por el camino. Sin dependencias y sin tocar la página: script normal
   (window.PRUEBA), probado con node --test. */
(function (g) {
  "use strict";
  /* Todo lo que guarda la página en una prueba cuelga de esta clave, no de la de la partida. */
  var CLAVE = "mesa-master-prueba", MAX_NOTA = 600, MAX_NOTAS = 60;
  var FALTA = { texto: "el texto para leer", mapa: "el mapa", criaturas: "alguna criatura del combate" };

  function arr(v) { return Array.isArray(v) ? v : []; }
  function txt(v, n) { return typeof v === "string" ? v.slice(0, n || 200) : ""; }
  function sin(o, claves) { return Object.keys(o).reduce(function (r, k) { if (claves.indexOf(k) < 0) r[k] = o[k]; return r; }, {}); }

  function descansado(p, sid) {
    return Object.assign({}, p, { story: sid, status: "activo", hp: p.max, used: [0, 0, 0, 0, 0, 0, 0, 0, 0], feat: {}, hdUsed: 0 });
  }
  /* Se quedan los PNJ y las figuras sueltas; el grupo se coloca de nuevo y los enemigos de otro combate sobran. */
  function limpiaMapa(m) {
    return Object.assign({}, m, { tokens: arr(m.tokens).filter(function (t) { return t && (!t.ref || String(t.ref).indexOf("npc:") === 0); }) });
  }

  /* Sale en modo copiloto: la IA no narra ni gasta hasta que se pida en la prueba.
     e: { cap: capítulo por el que se empieza, grupo: ids de sus personajes, prestado: fichas para una historia sin grupo } */
  function copia(S, sid, e) {
    var x = e || {}, o = JSON.parse(JSON.stringify(S)), s = arr(o.stories).filter(function (y) { return y && y.id === sid; })[0];
    if (!s) return null;
    var C = arr(s.chapters), cap = C[x.cap] ? x.cap : 0, P = arr(s.places);
    var suyos = arr(o.party).filter(function (p) { return p && arr(x.grupo).indexOf(p.id) >= 0; });
    var usados = P.concat(C).map(function (y) { return y && y.map; }).filter(Boolean);
    var M = arr(o.maps).filter(function (m) { return m && (m.story === sid || usados.indexOf(m.id) >= 0); }).map(limpiaMapa);
    var hay = function (id) { return M.some(function (m) { return m.id === id; }); };
    var mapa = [C[cap] && C[cap].map].concat(P.map(function (p) { return p && p.map; })).filter(function (id) { return id && hay(id); })[0] || null;
    var hist = Object.assign(sin(s, ["live", "log", "escAtras", "hid"]), {
      zeroDone: true, mapId: mapa, sessions: cap ? arr(s.sessions) : [],
      chapters: C.map(function (c, i) { return Object.assign({}, c, { st: i < cap ? "hecho" : i === cap ? "curso" : "pend" }); }),
      places: P.map(function (p) { return sin(p, ["encT"]); })
    });
    return Object.assign({}, o, {
      stories: [hist], storyId: sid, mapId: mapa, maps: M, notes: "", activity: [],
      party: (suyos.length ? suyos : arr(x.prestado)).map(function (p) { return descansado(p, sid); }),
      combat: { round: 0, turnId: null, list: [], auto: true },
      ia: Object.assign({}, o.ia, { mode: "copiloto", log: [], old: [], summary: cap ? txt(o.ia && o.ia.summary, 20000) : "", sid: sid })
    });
  }

  /* ---------- lo que se va apuntando ---------- */
  function nuevo(sid, titulo, t0) { return { sid: sid, t: txt(titulo), t0: t0 || 0, esc: [], notas: [] }; }

  function falta(a, mapas, criaturas) {
    var m = arr(mapas).filter(function (y) { return y && y.id === a.o.map; })[0], F = [];
    if (!txt(a.o.read, 9).trim()) F.push("texto");
    if (!m || !m.src) F.push("mapa");
    if (arr(criaturas).length) F.push("criaturas");
    return F;
  }
  function escena(r, a, mapas, criaturas) {
    if (!r || !a) return r;
    var ya = r.esc.filter(function (e) { return e.id === a.o.id; })[0];
    if (ya) return r.esc[r.esc.length - 1] === ya ? r : Object.assign({}, r, { esc: r.esc.filter(function (e) { return e !== ya; }).concat([ya]) });
    return Object.assign({}, r, { esc: r.esc.concat([{ id: a.o.id, t: txt(a.o.title) || "Sin título", falta: falta(a, mapas, criaturas) }]) });
  }
  function ultima(r) { return r.esc[r.esc.length - 1]; }

  /* El combate es de la última escena. C: el de la página, ya terminado; grupo: [{hp}] */
  function combate(r, C, grupo) {
    var u = r && ultima(r);
    if (!u || !C || !C.over) return r;
    var cb = { g: C.over === "win", r: C.round | 0, c: arr(grupo).filter(function (p) { return !(p.hp > 0); }).length };
    if (JSON.stringify(cb) === JSON.stringify(u.cb)) return r;
    return Object.assign({}, r, { esc: r.esc.slice(0, -1).concat([Object.assign({}, u, { cb: cb })]) });
  }
  function nota(r, v) {
    var x = txt(v, MAX_NOTA).trim(), u = r && ultima(r);
    return x ? Object.assign({}, r, { notas: r.notas.concat([{ e: u ? u.t : "", x: x }]).slice(-MAX_NOTAS) }) : r;
  }

  function lista(L) { return L.length > 1 ? L.slice(0, -1).join(", ") + " y " + L[L.length - 1] : L.join(""); }
  function comoFue(cb) {
    var en = " en " + cb.r + (cb.r === 1 ? " ronda" : " rondas");
    return cb.g ? "el grupo gana" + en + (cb.c ? ", con " + cb.c + (cb.c === 1 ? " personaje a 0 PG" : " personajes a 0 PG") : "") : "el grupo cae" + en;
  }
  function deEscena(e) {
    var L = [];
    if (e.falta.length) L.push((e.falta.length > 1 && e.falta[0] !== "texto" ? "faltan " : "falta ") + lista(e.falta.map(function (k) { return FALTA[k]; })));
    if (e.cb) L.push(comoFue(e.cb));
    return e.t + ": " + (L.length ? L.join("; ") : "sin nada que señalar") + ".";
  }
  function resumen(r, lugares) {
    var V = r.esc.map(function (e) { return e.id; }), no = arr(lugares).filter(function (p) { return p && V.indexOf(p.id) < 0; }).map(function (p) { return txt(p.title) || "Sin título"; });
    var L = r.esc.map(deEscena);
    if (no.length) L.push("Sin visitar: " + lista(no) + ".");
    if (r.notas.length) L = L.concat(["", "Notas:"], r.notas.map(function (n) { return (n.e ? n.e + ": " : "") + n.x; }));
    return L.join("\n");
  }

  function lee(raw) {
    var o;
    try { o = JSON.parse(raw); } catch (e) { return null; }
    if (!o || typeof o.sid !== "string" || !o.sid) return null;
    return { sid: o.sid, t: txt(o.t), t0: +o.t0 || 0,
      esc: arr(o.esc).filter(function (e) { return e && typeof e.id === "string"; }).map(function (e) {
        var r = { id: e.id, t: txt(e.t), falta: arr(e.falta).filter(function (k) { return Object.prototype.hasOwnProperty.call(FALTA, k); }) };
        return e.cb && typeof e.cb === "object" ? Object.assign(r, { cb: { g: !!e.cb.g, r: e.cb.r | 0, c: e.cb.c | 0 } }) : r;
      }),
      notas: arr(o.notas).filter(function (n) { return n && typeof n.x === "string"; }).map(function (n) { return { e: txt(n.e), x: n.x.slice(0, MAX_NOTA) }; }) };
  }

  g.PRUEBA = { CLAVE: CLAVE, MAX_NOTA: MAX_NOTA, copia: copia, nuevo: nuevo, escena: escena, combate: combate, nota: nota, resumen: resumen, lee: lee };
})(typeof window !== "undefined" ? window : globalThis);
