/* Estados con duración. Cada luchador guarda conds (los nombres, como siempre) y dur {estado: {h, de, i, f}}:
   h  ronda en la que acaba · de  de quién es el turno que marca la cuenta · i  su iniciativa, por si sale del combate
   f  acaba al terminar ese turno, no al empezarlo.
   Una ronda va de un turno al mismo turno de la ronda siguiente, como en las reglas. */
(function (g) {
  "use strict";
  var TOPE = 100;
  /* SRD 5.2.1: 1 minuto son 10 rondas. Lo que dura más de un combate (Telaraña, Escudo de fe) va sin cuenta. */
  var CONJURO = { "Bendición": { n: 10 }, "Fuego feérico": { n: 10 }, "Inmovilizar persona": { n: 10 }, "Risa horrible": { n: 10 }, "Terror": { n: 10 }, "Dormir": { n: 10 },
    "Saeta guía": { fin: "lanza" }, "Burla dañina": { fin: "objetivo" } };

  function lista(C) { return C && Array.isArray(C.list) ? C.list : []; }
  function puesto(C, id) { return lista(C).map(function (x) { return x.id; }).indexOf(id); }
  /* El sitio de quien marca la cuenta; si ya no está, el de su iniciativa. */
  function sitio(C, d) {
    var p = d.de ? puesto(C, d.de) : 0;
    if (p >= 0) return p;
    var L = lista(C), k = L.map(function (x) { return (x.init == null ? -99 : x.init) <= (d.i == null ? 99 : d.i); }).indexOf(true);
    return k < 0 ? L.length : k;
  }
  function marca(C, id) { var x = lista(C)[puesto(C, id)]; return x ? { de: id, i: x.init == null ? 0 : x.init } : {}; }

  /* o: {n: rondas desde el turno actual} o {fin: id}, hasta el final de su siguiente turno. */
  function crea(C, o) {
    var r = C.round || 0;
    if (o.fin) {
      var p = puesto(C, o.fin);
      return p < 0 ? null : Object.assign({ h: !r ? 1 : p > puesto(C, C.turnId) ? r : r + 1, f: 1 }, marca(C, o.fin));
    }
    var n = Math.floor(Number(o.n));
    if (!(n > 0)) return null;
    return Object.assign({ h: (r || 1) + Math.min(n, TOPE) }, r ? marca(C, C.turnId) : {});
  }
  function acaba(C, d) {
    if (!C.round || C.round < d.h) return false;
    if (C.round > d.h) return true;
    var ahora = puesto(C, C.turnId), s = sitio(C, d);
    return d.f ? ahora > s : ahora >= s;
  }
  function vencidos(C) {
    return lista(C).reduce(function (T, x) {
      return T.concat((x.conds || []).filter(function (k) { return x.dur && x.dur[k] && acaba(C, x.dur[k]); }).map(function (k) { return { id: x.id, k: k }; }));
    }, []);
  }
  function sinClave(o, k) { return Object.keys(o || {}).reduce(function (r, x) { if (x !== k) r[x] = o[x]; return r; }, {}); }
  function quita(x, k) { return { conds: (x.conds || []).filter(function (v) { return v !== k; }), dur: sinClave(x.dur, k) }; }
  function pon(x, k, d) {
    var L = x.conds || [], dur = sinClave(x.dur, k);
    if (d) dur[k] = d;
    return { conds: L.indexOf(k) < 0 ? L.concat(k) : L.slice(), dur: dur };
  }
  function texto(d, ronda) {
    if (!d) return "";
    var n = d.h - Math.max(1, ronda || 0);
    return n < 1 ? "acaba esta ronda" : n === 1 ? "1 ronda" : n + " rondas";
  }
  /* V: [{k: estado, n: nombre}]. Una frase corta: el detalle ya queda en el registro del combate. */
  function aviso(V) {
    var K = V.map(function (x) { return x.k; }).filter(function (k, i, L) { return L.indexOf(k) === i; });
    if (K.length > 2 || V.length > 4) return "Han terminado " + V.length + " estados.";
    return K.map(function (k) {
      var N = V.filter(function (x) { return x.k === k; }).map(function (x) { return x.n; });
      return "Termina «" + k + "» en " + (N.length > 1 ? N.slice(0, -1).join(", ") + " y " : "") + N[N.length - 1] + ".";
    }).join(" ");
  }
  function limpia(dur, conds) {
    if (!dur || typeof dur !== "object") return {};
    return (Array.isArray(conds) ? conds : []).reduce(function (r, k) {
      var d = Object.prototype.hasOwnProperty.call(dur, k) ? dur[k] : null;
      if (!d || typeof d !== "object" || !isFinite(d.h) || typeof d.h !== "number") return r;
      r[k] = Object.assign({ h: Math.floor(d.h) }, typeof d.de === "string" ? { de: d.de.slice(0, 40) } : {}, typeof d.i === "number" && isFinite(d.i) ? { i: d.i } : {}, d.f ? { f: 1 } : {});
      return r;
    }, {});
  }

  g.RONDAS = { CONJURO: CONJURO, TOPE: TOPE, crea: crea, vencidos: vencidos, pon: pon, quita: quita, texto: texto, aviso: aviso, limpia: limpia };
})(typeof window !== "undefined" ? window : globalThis);
