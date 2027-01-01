/* Crónicas D&D: el móvil del jugador durante la partida.
   Cuentas puras, sin tocar la página: qué PG se enseñan en la barra, por qué pestaña se abre la mesa, la lista del grupo,
   cuánto se acerca el mapa para que las casillas se puedan tocar y qué dados lleva elegidos antes de tirar. Probadas con node --test. */
(function (g) {
  "use strict";

  var CASILLA = 34, ZOOM = 4;
  function ent(v, d) { v = +v; return isFinite(v) ? Math.round(v) : d; }
  function llave(t) { return String(t || "").trim().toLowerCase(); }

  /* d: { n, pc: {hp, max} en combate, pg: [hp, max] publicados, max: el de la hoja }. hp es null si solo se sabe el máximo. */
  function vitales(d) {
    if (!d || !d.n) return null;
    var par = d.pc ? [d.pc.hp, d.pc.max] : Array.isArray(d.pg) ? d.pg : null, max = par ? ent(par[1], 0) : 0;
    if (!(max > 0)) return { n: d.n, hp: null, max: Math.max(0, ent(d.max, 0)), pc: 0, baja: false };
    var hp = ent(par[0], 0), pc = Math.max(0, Math.min(100, Math.round(hp / max * 100)));
    return { n: d.n, hp: hp, max: max, pc: pc, baja: pc <= 25 };
  }

  /* d: { tablero, combate, fecha y hoy en AAAA-MM-DD, falta: queda por contestar si viene o qué día puede }. */
  function inicio(d) {
    if (!d.tablero) return "mesa";
    if (d.combate) return "tablero";
    return !d.falta && d.fecha && d.fecha === d.hoy ? "tablero" : "mesa";
  }

  function grupo(jugadores, personajes) {
    var J = Array.isArray(jugadores) ? jugadores : [], P = (Array.isArray(personajes) ? personajes : []).filter(function (p) { return p && p.name; });
    var info = function (pj) { var p = pj && P.filter(function (x) { return llave(x.name) === llave(pj); })[0]; return p && p.info || ""; };
    var con = J.map(function (j) { return { j: j, pj: j.pj || "", info: info(j.pj) }; });
    return con.concat(P.filter(function (p) { return !J.some(function (j) { return llave(j.pj) === llave(p.name); }); })
      .map(function (p) { return { j: null, pj: p.name, info: p.info || "" }; }));
  }

  /* st: { w, h, c } del tablero; ancho y alto del hueco en píxeles; f: la figura del jugador, si tiene. */
  function encuadre(st, ancho, alto, f) {
    if (!(ancho > 0) || !st || !(st.w > 0) || !(st.c > 0)) return { z: 1, x: 0, y: 0 };
    var z = Math.max(1, Math.min(ZOOM, CASILLA * st.w / (st.c * ancho))), lado = ancho * z * st.c / st.w, s = f && f.s || 1;
    function va(n, hueco) { return Math.max(0, Math.round((n + s / 2) * lado - hueco / 2)); }
    return { z: z, x: f ? va(f.x, ancho) : 0, y: f ? va(f.y, alto) : 0 };
  }

  /* Los dados elegidos son una lista de caras, [6, 6, 20]. TOPE es lo que la animación puede enseñar de una vez. */
  var DADOS = [4, 6, 8, 10, 12, 20, 100], TOPE = 20;
  function meter(T, s) { return T.length < TOPE && DADOS.indexOf(s) >= 0 ? T.concat([s]) : T; }
  function sacar(T, s) { var i = T.lastIndexOf(s); return T.filter(function (x, k) { return k !== i; }); }
  function partes(T) {
    return DADOS.map(function (s) { return { n: T.filter(function (x) { return x === s; }).length, s: s }; }).filter(function (p) { return p.n; });
  }
  function formula(T) { return partes(T).map(function (p) { return p.n + "d" + p.s; }).join("+"); }

  /* Qué sabe el jugador de la partida. m: lo que dice el panel del máster (on, auto, turnos, toca, orden, piensa, tiradas); null si el servidor no lo cuenta. */
  function marcha(m, pausa, pj) {
    if (!m) return null;
    var r = { cl: "si", t: "Sesión en marcha", boton: "", puede: false, mio: false, pista: "", preg: "" };
    if (!m.on) return Object.assign(r, { cl: "no", t: "Sesión parada" });
    if (pausa) return Object.assign(r, { cl: "pausa", t: "Sesión en pausa" });
    if (!m.auto) return r;
    var mio = !!(m.turnos && m.toca && llave(pj) === llave(m.toca)), O = Array.isArray(m.orden) ? m.orden : [];
    if (m.turnos && m.toca) r.t += mio ? ". Te toca" : ". Le toca a " + m.toca;
    r.mio = mio;
    r.boton = m.turnos ? "Enviar mi acción" : "Enviar decisión";
    r.puede = !m.piensa && (!m.turnos || mio);
    r.pista = m.piensa ? "El máster está narrando." :
      m.tiradas ? "Falta una tirada por hacer: la historia sigue cuando salga." :
      m.turnos ? (mio ? "Escribe o dicta lo que haces y pulsa «Enviar mi acción»." : O.length > 1 ? "Orden de turnos: " + O.join(", ") + "." : "") :
      "Habladlo aquí o en persona. Si escribes algo, esa es la decisión; con la caja vacía se envía lo hablado en el chat.";
    return preguntada(r, m, pj);
  }

  /* Narración cooperativa (coop.js): quien tiene la pregunta la contesta; los demás le dejan un rato antes de decidir. */
  function preguntada(r, m, pj) {
    var q = m.pregunta;
    if (!q || !q.t || m.piensa) return r;
    if (llave(pj) !== llave(q.pj)) return q.espera ? Object.assign({}, r, { puede: false, pista: q.pj + " está inventando un detalle de la escena. Seguís en cuanto conteste." }) : r;
    return Object.assign({}, r, { preg: q.t, boton: "Enviar mi respuesta", puede: true, t: r.t + ". Tienes una pregunta",
      pista: "Pregunta para ti: " + q.t + " Inventa el detalle que quieras; lo que pase después lo cuenta el narrador." });
  }

  g.JUGADOR = { marcha: marcha, DADOS: DADOS, TOPE: TOPE, meter: meter, sacar: sacar, partes: partes, formula: formula, CASILLA: CASILLA, vitales: vitales, inicio: inicio, grupo: grupo, encuadre: encuadre };
})(typeof window !== "undefined" ? window : globalThis);
