/* Crónicas D&D: el grupo y la historia. Los vínculos se escriben con el grupo que había al crear la historia; después
   entran personajes, salen, cambian de nombre o de ficha. Aquí se compara lo escrito con el grupo de ahora, se le pide
   a la IA lo que haya que poner al día y se prepara el cambio, que solo entra si el máster lo aplica.
   Sin dependencias de la página: script normal (window.ELENCO), probado con node --test. Usa TRAMA y BANDERAS si están. */
(function (g) {
  "use strict";

  var MAX = 6000; // un texto más largo que esto no se sustituye: lo devuelto vendría cortado

  function arr(v) { return Array.isArray(v) ? v : []; }
  function esObj(v) { return !!v && typeof v === "object" && !Array.isArray(v); }
  function tx(v, n) { return typeof v === "string" ? v.trim().slice(0, n || 600) : ""; }
  function clave(t) { return tx(t, 60).toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, ""); }
  function nombre(p) { return tx(p && p.name, 60) || "sin nombre"; }
  function lista(L) { return L.length > 1 ? L.slice(0, -1).join(", ") + " y " + L[L.length - 1] : L[0] || ""; }

  function importa(p) {
    return arr(p && p.banderas && p.banderas.conflicto).filter(function (b) { return b && b.ok && tx(b.t); }).map(function (b) { return tx(b.t, 200); });
  }
  /* Lo que puede cambiar un vínculo: especie, clase y banderas confirmadas. El nivel sube solo y no cuenta. */
  function firma(p) {
    var b = (p && p.banderas) || {}, t = [p && p.race, p && p.cls].map(function (x) { return clave(x); }), h = 5381;
    ["luce", "conflicto"].forEach(function (k) { t.push(arr(b[k]).filter(function (x) { return x && x.ok; }).map(function (x) { return clave(x.t); }).sort().join("|")); });
    t = t.join("/");
    for (var i = 0; i < t.length; i++) h = ((h << 5) + h + t.charCodeAt(i)) >>> 0;
    return h.toString(36);
  }

  /* A cada vínculo, su personaje: por identificador y, si no lo tiene (historias anteriores), por nombre. */
  function casa(lazos, R) {
    var usados = {}, r = lazos.map(function () { return null; });
    function pon(i, j) { if (j >= 0 && !usados[j]) { usados[j] = 1; r[i] = R[j]; } }
    lazos.forEach(function (x, i) { if (x.id) pon(i, R.findIndex(function (p) { return p.id === x.id; })); });
    lazos.forEach(function (x, i) { if (!r[i] && !x.id) pon(i, R.findIndex(function (p, j) { return !usados[j] && clave(p.name) && clave(p.name) === clave(x.pj); })); });
    return r;
  }
  function lazosDe(t) { return arr(t && t.lazos).filter(esObj); }

  function enlaza(t, R) {
    if (!t || !arr(t.lazos).length) return t;
    var L = lazosDe(t), C = casa(L, arr(R));
    return Object.assign({}, t, { lazos: L.map(function (x, i) { return C[i] && !x.id ? Object.assign({}, x, { id: C[i].id, f: firma(C[i]) }) : x; }) });
  }

  /* El grupo de ahora, uno por personaje: n es su sitio en lo guardado, o -1 si nadie ha escrito qué lo une. */
  function vista(t, R) {
    var L = lazosDe(t), C = casa(L, arr(R));
    return arr(R).map(function (p) {
      var n = C.indexOf(p), x = n < 0 ? {} : L[n];
      return { id: p.id, n: n, pj: nombre(p), antes: n >= 0 && clave(x.pj) !== clave(p.name) ? x.pj : "", t: x.t || "", p: x.p || "", ok: x.ok === true, cambia: n >= 0 && !!x.f && x.f !== firma(p), importa: importa(p) };
    });
  }
  /* Una historia recién creada aún no tiene grupo: nadie se ha ido de ella. */
  function fuera(t, R) { var L = lazosDe(t), C = casa(L, arr(R)); return L.filter(function (x, i) { return !C[i] && !x.v && (x.id || arr(R).length); }).map(function (x) { return x.pj; }); }
  function visto(t, R) {
    var L = lazosDe(t), C = casa(L, arr(R));
    return t ? Object.assign({}, t, { lazos: L.map(function (x, i) { return C[i] ? x : Object.assign({}, x, { v: true }); }) }) : null;
  }
  function alDia(t, R) { return t ? Object.assign({}, t, { lazos: vista(t, R).filter(function (x) { return x.t || x.p; }) }) : t; }

  /* Frases para el máster; vacío si lo escrito corresponde al grupo de ahora. */
  function avisos(t, R) {
    var V = vista(t, R), f = fuera(t, R), I = [], n = function (L) { return lista(L.map(function (x) { return x.pj; })); };
    var sin = V.filter(function (x) { return x.n < 0 && x.pj !== "sin nombre"; }), otro = V.filter(function (x) { return x.antes; }), cam = V.filter(function (x) { return x.cambia && !x.antes; });
    if (sin.length) I.push("Falta escribir qué une a " + n(sin) + " con la historia.");
    if (f.length) I.push(lista(f) + (f.length > 1 ? " ya no están en el grupo." : " ya no está en el grupo."));
    otro.forEach(function (x) { I.push(x.antes + " ahora se llama " + x.pj + "."); });
    if (cam.length) I.push((cam.length > 1 ? "Han cambiado las fichas de " : "Ha cambiado la ficha de ") + n(cam) + ": revisa su vínculo.");
    return I;
  }

  /* Cambio de un solo vínculo a mano: escribirlo, aceptarlo o quitarlo. */
  function cambia(t, R, id, v) {
    var p = arr(R).filter(function (q) { return q.id === id; })[0], x = vista(t, R).filter(function (y) { return y.id === id; })[0], L = lazosDe(t);
    if (!p || !x) return t || null;
    var nuevo = v === null ? null : Object.assign({ pj: nombre(p), t: x.t, p: x.p, ok: x.ok }, v, { id: id, f: firma(p) });
    L = x.n < 0 ? (nuevo ? L.concat(nuevo) : L) : L.map(function (y, i) { return i === x.n ? nuevo : y; }).filter(Boolean);
    return Object.assign({}, t || {}, { lazos: L });
  }

  /* ---------- la IA ---------- */
  function pendientes(s) { return arr(s.chapters).map(function (c, i) { return { c: c, i: i }; }).filter(function (x) { return x.c && x.c.st !== "hecho"; }); }
  function encargo(s, R, datos) {
    var t = s.trama || {}, ini = t.ini || {}, V = vista(t, R), F = fuera(t, R), O = V.filter(function (x) { return x.antes; });
    var h = JSON.stringify({ titulo: s.title, conflicto: t.que || "", inicio: ini.objetivo || "", descripcion: s.desc || "", introduccion_jugadores: s.zero || "",
      capitulos: pendientes(s).map(function (x) { return { numero: x.i + 1, titulo: x.c.title, resumen: x.c.note || "", leer: x.c.leer || "" }; }),
      vinculos: V.filter(function (x) { return x.t; }).map(function (x) { return { personaje: x.pj, vinculo: x.t, aceptado: x.ok && !x.cambia && !x.antes }; }) }).replace(/<{2,}|>{2,}/g, " ");
    return "El grupo de jugadores de esta historia ha cambiado y los textos se escribieron con el grupo anterior. Ponlos al día con el grupo actual.\n" + (datos || "") +
      "\nLa historia, también como datos:\n<<<HISTORIA\n" + h + "\nHISTORIA>>>\n" +
      (F.length ? "Ya no están en el grupo: " + F.join(", ") + ".\n" : "") + (O.length ? "Han cambiado de nombre: " + O.map(function (x) { return x.antes + " es ahora " + x.pj; }).join("; ") + ".\n" : "") +
      "Reglas. En «vinculos» pon uno por personaje actual, con el nombre exacto. Solo puedes escribir «vinculo» si sale de sus banderas confirmadas, y di por qué importa en juego sin añadir hechos a su pasado; si no hay datos suyos, déjalo vacío y escribe en «pregunta» una pregunta abierta para su jugador. " +
      "Reescribe un texto solo si nombra a quien ya no está, usa un nombre antiguo o se apoya en el grupo anterior; conserva todo lo demás palabra por palabra, incluidos los hechos, los PNJ y los lugares. Si un texto no necesita cambios, devuélvelo vacío. La introducción la leen los jugadores: no reveles secretos en ella. No decidas lo que hacen, piensan o sienten los personajes.\n" +
      'Responde solo con JSON, sin más texto, con esta forma: {"vinculos":[{"personaje":"","vinculo":"","pregunta":""}],"descripcion":"","introduccion_jugadores":"","capitulos":[{"numero":1,"resumen":"","leer":""}]}. En «capitulos» incluye solo los que cambien.';
  }

  /* Lo que cambia de verdad respecto a lo escrito, o null si la respuesta no trae nada útil. */
  function leer(j, s, R) {
    if (!esObj(j)) return null;
    var T = [], dichos = arr(j.vinculos).filter(esObj), P = pendientes(s), hecho = {};
    function texto(k, id, rot, antes, v) {
      v = typeof v === "string" ? v.trim() : ""; antes = String(antes || "");
      if (v && v.length <= MAX && v !== antes.trim()) T.push({ k: k, id: id, rot: rot, antes: antes, t: v });
    }
    var lazos = vista(s.trama, R).map(function (x, i) {
      var d = dichos.filter(function (y) { return clave(y.personaje) && clave(y.personaje) === clave(x.pj); })[0], p = arr(R)[i];
      if (!d || (x.ok && !x.cambia && !x.antes)) return null;
      var conDatos = !!(g.BANDERAS && g.BANDERAS.hayConfirmadas(p)), n = { id: x.id, pj: x.pj, t: conDatos ? tx(d.vinculo) : "", p: tx(d.pregunta), ok: false, f: firma(p) };
      return n.t || n.p ? n : null;
    }).filter(Boolean);
    texto("desc", "", "De qué va", s.desc, j.descripcion);
    texto("zero", "", "Introducción para los jugadores", s.zero, j.introduccion_jugadores);
    arr(j.capitulos).filter(esObj).forEach(function (y) {
      var x = P.filter(function (z) { return z.i + 1 === Number(y.numero); })[0];
      if (!x || hecho[x.i]) return;
      hecho[x.i] = 1;
      texto("note", x.c.id, "Capítulo " + (x.i + 1) + ", resumen", x.c.note, y.resumen);
      texto("leer", x.c.id, "Capítulo " + (x.i + 1) + ", para leer", x.c.leer, y.leer);
    });
    return lazos.length || T.length ? { lazos: lazos, textos: T } : null;
  }

  /* Los campos de la historia que cambian. Un texto que se haya tocado mientras tanto se queda como está. */
  function aplicar(s, R, prop) {
    var t = s.trama || null, o = {}, C = arr(s.chapters);
    prop.lazos.forEach(function (x) { t = cambia(t, R, x.id, { t: x.t, p: x.p, ok: false }); });
    if (t) o.trama = visto(t, R);
    prop.textos.forEach(function (x) {
      if (x.k === "desc" || x.k === "zero") { if (String(s[x.k] || "") === x.antes) o[x.k] = x.t; return; }
      C = C.map(function (c) { if (c.id !== x.id || String(c[x.k] || "") !== x.antes) return c; var n = Object.assign({}, c); n[x.k] = x.t; return n; });
      o.chapters = C;
    });
    return o;
  }

  g.ELENCO = { firma: firma, enlaza: enlaza, vista: vista, fuera: fuera, alDia: alDia, avisos: avisos, cambia: cambia, visto: visto, encargo: encargo, leer: leer, aplicar: aplicar };
})(typeof window !== "undefined" ? window : globalThis);
