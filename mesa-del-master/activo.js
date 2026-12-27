/* Crónicas D&D: modo activo. Reglas de los Puntos de Impulso (PI): se ganan con series de ejercicio y se gastan en bonificadores.
   Aquí solo hay cuentas puras, compartidas por la página y el servidor, y probadas con node --test.
   El perfil (movilidad, ejercicios y marcas de cada jugador) se queda en su dispositivo: el servidor solo recibe la serie hecha. */
(function (g) {
  "use strict";

  var PI = { cartera: 5, turno: 2, mitad: 3, descanso: 600000, dia: 8, sesion: 43200000 };

  /* min y tope: lo menos y lo más que se admite como marca cómoda. ms: lo que tarda, como poco, cada repetición. */
  var EJ = {
    sentadillas: { u: "repeticiones", def: 10, min: 2, tope: 40, ms: 700, n: { pie: "Sentadillas", apoyo: "Sentadillas con la mano en una silla", silla: "Estirar las piernas sentado" } },
    flexiones: { u: "repeticiones", def: 8, min: 2, tope: 40, ms: 700, n: { pie: "Flexiones en el suelo", apoyo: "Flexiones contra la pared o la mesa", silla: "Empujar los brazos al frente" } },
    plancha: { u: "segundos", def: 30, min: 5, tope: 90, ms: 900, seg: true, n: { pie: "Plancha", apoyo: "Plancha contra la pared o la mesa", silla: "Sostener los brazos al frente" } },
    marcha: { u: "pasos", def: 40, min: 6, tope: 120, ms: 250, n: { pie: "Marcha en el sitio", apoyo: "Marcha con la mano en una silla", silla: "Marcha sentado" } }
  };
  var MOV = [["pie", "De pie"], ["apoyo", "Con apoyo"], ["silla", "En silla"]];

  /* a: tiradas a las que da ventaja. sola: la aplica el servidor. Las demás las aplica el máster y las marca en su registro. */
  var BONOS = [
    { id: "danio", n: "+1d4 al daño de tu próximo ataque", c: 1, sola: true },
    { id: "fuerza", n: "Ventaja en una prueba de Fuerza o Atletismo", c: 1, sola: true, a: ["Atletismo", "Fuerza"] },
    { id: "destreza", n: "Ventaja en Sigilo o Acrobacias", c: 1, sola: true, a: ["Sigilo", "Acrobacias"] },
    { id: "aguante", n: "Ventaja en una salvación de Constitución", c: 1, sola: true, a: ["Salvación de Constitución"] },
    { id: "pgt", n: "Puntos de golpe temporales iguales a tu nivel", c: 2 },
    { id: "repetir", n: "Repetir una tirada de ataque fallada", c: 2 }
  ];

  function ent(v, a, b, d) { v = Math.round(+v); return isFinite(v) && v >= a ? Math.min(v, b) : d; }
  function llano(v) { return String(v == null ? "" : v).toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/\s+/g, " ").trim(); }
  function bono(id) { return BONOS.filter(function (b) { return b.id === id; })[0] || null; }
  function bonoDe(que) {
    var q = llano(que);
    return BONOS.filter(function (b) { return b.a && b.a.some(function (x) { return llano(x) === q; }); })[0] || null;
  }

  function perfil(o) {
    if (!o || typeof o !== "object" || o.ok !== true) return null;
    var max = o.max && typeof o.max === "object" ? o.max : {}, ran = o.rango && typeof o.rango === "object" ? o.rango : {};
    var p = { ok: true, mov: EJ.plancha.n[o.mov] ? o.mov : "pie", usa: (Array.isArray(o.usa) ? o.usa : []).filter(function (k) { return Object.prototype.hasOwnProperty.call(EJ, k); }), max: {}, rango: {} };
    Object.keys(EJ).forEach(function (k) {
      p.max[k] = Math.max(EJ[k].min, ent(max[k], 1, EJ[k].tope, EJ[k].def));
      var r = ran[k];
      if (Array.isArray(r) && r.length === 2 && r.every(function (x) { return typeof x === "number" && x >= 0 && x <= 180; }) && Math.abs(r[0] - r[1]) >= 12) p.rango[k] = r.slice();
    });
    return p;
  }
  /* La serie corta es la mitad de lo que se hace cómodo; la larga, eso mismo. Nunca se pide más que lo cómodo. */
  function meta(p, ej, larga) { return Math.max(EJ[ej].min, Math.ceil(larga ? p.max[ej] : p.max[ej] / 2)); }

  function premio(o) {
    var v = o.reto ? o.reto : o.larga ? 2 : 1;
    if (!o.reto && o.previas >= PI.mitad) v = o.nueva ? Math.ceil(v / 2) : Math.floor(v / 2);
    return Math.max(0, Math.min(v, PI.cartera - Math.max(0, o.saldo)));
  }
  function creible(ej, n, ms) { return ms >= n * EJ[ej].ms; }

  function reto(o) {
    if (!o || typeof o !== "object" || !Object.prototype.hasOwnProperty.call(EJ, o.ej)) return null;
    return { ej: o.ej, larga: o.larga === true, texto: String(o.texto || "").replace(/[\u0000-\u001f<>]/g, "").trim().slice(0, 160), pi: ent(o.pi, 1, 3, 2), min: ent(o.min, 1, 30, 0) };
  }

  g.ACTIVO = { PI: PI, EJ: EJ, MOV: MOV, BONOS: BONOS, bono: bono, bonoDe: bonoDe, perfil: perfil, meta: meta, premio: premio, creible: creible, reto: reto };
})(typeof window !== "undefined" ? window : globalThis);
