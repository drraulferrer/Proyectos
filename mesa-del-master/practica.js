/* Crónicas D&D: la partida de práctica del jugador. Contesta a la página lo mismo que contestaría el servidor de la mesa,
   pero desde el navegador y con un guion (practica-guion.js): no sale ninguna petición ni se guarda nada.
   El estado no se modifica: cada paso devuelve otro. Lo que pasa «un poco después» espera en una cola con su hora.
   Sin dependencias y sin tocar la página: script normal (window.PRACTICA), probado con node --test. */
(function (g) {
  "use strict";
  var G = g.PRACTICAG, R = g.RECURSOS, D = "🎲 ", MESA = /^[a-z0-9]{12}$/;
  var ID = "practicapjs0", YO = { id: "0000000000aa", token: "j_" + new Array(49).join("0") }, OTRA = "0000000000bb", FIGURA = "figyo";
  var NO = "Esto no hace nada en la práctica. En tu mesa sí.";

  function pon(s, x) { return Object.assign({}, s, x); }
  function copia(x) { return x === undefined ? undefined : JSON.parse(JSON.stringify(x)); }
  function error(n, t) { var e = new Error(t); e.status = n; return e; }
  function motivo(v) { return g.HOJA ? g.HOJA.motivo(v) : ""; }

  /* ---------- la dirección y el aviso de la invitación ---------- */
  function lee(q) {
    q = String(q || "");
    if (!/[?&]practica=1(?:&|$)/.test(q) || /[?&]m=/.test(q)) return null;
    var m = /[?&]de=([a-z0-9]{12})(?:&|$)/.exec(q);
    return { de: m ? m[1] : "" };
  }
  function enlace(base, de) { return base + "?practica=1" + (MESA.test(String(de || "")) ? "&de=" + de : ""); }
  function ofrece(v) { return !codigo(v); }
  /* Lo que se apunta en el navegador y, dentro de una mesa, llega al máster. */
  var CODIGO = { hecha: 1, saltada: 2, no: 3 };
  var DICHO = ["No consta que haya hecho la partida de práctica.", "Ha hecho la partida de práctica.", "Ha pasado la partida de práctica saltándose pasos.", "Dice que ya conoce la app."];
  function codigo(v) { return CODIGO.hasOwnProperty(v) ? CODIGO[v] : 0; }
  function dicho(n) { return DICHO[n === 1 || n === 2 || n === 3 ? n : 0]; }
  function apunta(antes, saltos) { return saltos && antes !== "hecha" ? "saltada" : "hecha"; }

  /* ---------- los dados, con el mismo texto que escribe el servidor ---------- */
  function dado(azar, n) { return Math.min(n, Math.floor(azar() * n) + 1); }
  function tirada(expr, mot, azar) {
    var e = String(expr || "").toLowerCase().replace(/\s+/g, ""), total = 0, n = 0, partes = [], nat = 0;
    if (!e || e.length > 60 || !/^[+-]?(\d*d\d+|\d+)([+-](\d*d\d+|\d+))*$/.test(e)) throw error(400, "No entiendo esa tirada. Prueba con /roll 2d6+3.");
    e.replace(/([+-]?)(?:(\d*)d(\d+)|(\d+))/g, function (_, sg, c, caras, k) {
      var sig = sg === "-" ? -1 : 1, ini = sig < 0 ? "− " : partes.length ? "+ " : "", L = [], i;
      if (k !== undefined) { total += sig * k; partes.push(ini + (+k)); return ""; }
      c = c ? +c : 1; n += c;
      if (c < 1 || n > 40 || caras < 2 || caras > 1000) throw error(400, "Como mucho 40 dados por tirada, de 2 a 1000 caras.");
      for (i = 0; i < c; i++) L.push(dado(azar, +caras));
      nat = nat || L[0];
      total += sig * L.reduce(function (a, x) { return a + x; }, 0);
      partes.push(ini + "[" + L.join(", ") + "]");
      return "";
    });
    return { nat: nat, total: total, texto: D + (mot ? mot + " · " : "") + e + ": " + partes.join(" ") + " = " + total };
  }
  function dosDados(t, mot, azar) {
    if (t.modo !== "adv" && t.modo !== "dis") throw error(400, "Esa tirada no es válida.");
    var a = dado(azar, 20), b = dado(azar, 20), k = Math.round(+t.k) || 0, v = t.modo === "adv" ? Math.max(a, b) : Math.min(a, b);
    return { nat: v, total: v + k, texto: D + (mot ? mot + " · " : "") + "d20 con " + (t.modo === "adv" ? "ventaja" : "desventaja") + ": [" + a + ", " + b + "]" + (k ? (k > 0 ? " + " : " − ") + Math.abs(k) : "") + " = " + (v + k) };
  }
  function conSigno(k) { return k > 0 ? "+" + k : k < 0 ? String(k) : ""; }

  /* ---------- un personaje y lo que lleva ---------- */
  function conPocion(rec) {
    var r = R.limpia(rec) || R.limpia({}), P = G.POCION;
    return pon(r, { moch: [P].concat((r.moch || []).filter(function (o) { return o.n !== P.n; })).map(R.objeto) });
  }
  function percepcion(f) {
    var ab = f && f.ab, sab = ab ? (Array.isArray(ab) ? ab[4] : ab.sab) : 10, pp = f && +f.pp;
    return pp ? pp - 10 : Math.floor(((+sab || 10) - 10) / 2);
  }

  /* ---------- la partida ---------- */
  function motor(o) {
    var ahora = o.ahora || Date.now, azar = o.azar || Math.random, yo = o.grupo[0], sira = o.grupo[1], N = yo.name;
    var s = { paso: 0, L: [], cola: [], pruebas: [], tab: false, v: 1, pos: G.SITIO.yo, rec: conPocion(yo.rec), combate: null, turno: null, notas: [], nid: 0, otra: 0, saltos: 0, dado: null, rsvp: "si" };

    function dice(st, de, nombre, texto) {
      return pon(st, { L: st.L.concat([{ id: st.L.length + 1, de: de, nombre: nombre, dm: de === "dm", secreta: false, texto: texto, t: ahora() }]) });
    }
    function dm(t) { return function (st) { return dice(st, "dm", "Máster", t); }; }
    function mio(t) { s = dice(s, YO.id, "Tú", t); }
    function cambia(x) { return function (st) { return pon(st, typeof x === "function" ? x(st) : x); }; }
    function tablero(x) { return function (st) { return pon(pon(st, typeof x === "function" ? x(st) : x), { v: st.v + 1 }); }; }
    function paso(n) { return cambia({ paso: n }); }
    /* L: [[milisegundos de espera, qué pasa], …], uno detrás de otro y siempre después de lo que ya está en camino */
    function luego(L) {
      var t = s.cola.length ? s.cola[s.cola.length - 1].t : ahora();
      s = pon(s, { cola: s.cola.concat(L.map(function (x) { t += x[0]; return { t: t, f: x[1] }; })) });
    }
    function avanza(todo) {
      while (s.cola.length && (todo || s.cola[0].t <= ahora())) { var f = s.cola[0].f; s = f(pon(s, { cola: s.cola.slice(1) })); }
    }

    /* ---------- lo que sigue a cada paso ---------- */
    function trasChat() {
      luego([[1500, dm(G.DICE.trasChat[0])], [1800, function (st) { return dice(st, OTRA, "Marta", G.DICE.sira); }], [1800, dm(G.DICE.trasChat[1])],
        [300, cambia({ paso: 1, pruebas: [{ id: "prueba1", que: G.PRUEBA.que, why: G.PRUEBA.why, m: percepcion(yo.f), modo: "n", cd: G.PRUEBA.cd }] })]]);
    }
    function trasPrueba(ok) {
      s = pon(s, { pruebas: [] });
      luego([[2500, dm(ok ? G.DICE.oye : G.DICE.noOye)], [1800, dm(G.DICE.combate)],
        [200, tablero({ tab: true, combate: { r: 1, t: G.RATAS[0].n, ratas: G.RATAS, pd: null, fallos: 0 } })],
        [1800, function (st) {
          var pg = st.rec.pg || [8, 8], q = Math.max(1, Math.min(G.MORDISCO, pg[0] - 1)), con = R.gasta(st.rec, G.POCION.n) ? st.rec : conPocion(st.rec);
          return tablero({ rec: pon(con, { pg: [Math.max(1, pg[0] - q), pg[1]] }) })(dm(G.DICE.muerde + q + " de daño.")(st));
        }],
        [2800, dm(G.DICE.turno)], [3500, function (st) { return enCombate({ t: N })(pon(st, { paso: 2, turno: { mov: G.CASILLAS, movido: false, acc: false, adi: false, baja: false } })); }]]);
    }
    function enCombate(x) { return tablero(function (st) { return { combate: pon(st.combate, x) }; }); }
    /* ---------- el turno: movimiento, acción y acción adicional, en el orden que quiera ---------- */
    function gastaTurno(x) { s = pon(s, { turno: pon(s.turno, x) }); }
    function siguiente(t) { return !t.movido ? 2 : !t.acc ? 3 : !t.adi ? 4 : 5; }
    function sigueTurno() {
      var n = siguiente(s.turno);
      if (n < 5) luego([[2000, function (st) { return enCombate({ t: N })(paso(n)(st)); }]]); else finTurno();
    }
    function sinRata(obj) { return conCombate(function (c) { return { ratas: c.ratas.filter(function (x) { return x.i !== obj; }) }; }); }
    function conCombate(f) { return function (st) { return enCombate(f(st.combate))(st); }; }
    function junto(st) {
      var x = st.pos[0], y = st.pos[1], P = G.SITIO.sira, L = [[1, 0], [1, -1], [1, 1], [0, -1], [0, 1], [-1, 0], [-1, -1], [-1, 1]]
        .map(function (d) { return [x + d[0], y + d[1]]; }).filter(function (c) { return G.pisable(c[0], c[1]) && !(c[0] === P[0] && c[1] === P[1]); });
      return L[0] || [x + 1, y];
    }
    function finTurno() {
      if (s.turno.baja) luego([[2800, dm(G.DICE.finTurno)]]);
      else luego([[2800, dm(G.DICE.tumba)], [200, conCombate(function (c) { return { ratas: c.ratas.slice(0, 1) }; })]]);
      luego([[2500, function (st) {
        var c = junto(st), q = pon(st.combate.ratas[0], { x: c[0], y: c[1] });
        return enCombate({ ratas: [q], t: q.n })(st);
      }], [500, dm(G.DICE.huye)], [3500, paso(5)]]);
    }
    function trasMover(primera) {
      if (primera) { luego([[800, dm(G.DICE.movido)]]); sigueTurno(); }
    }
    function trasAtaque(obj, r) {
      var crit = r.nat === 20, da = crit || r.nat !== 1 && r.total >= G.CA_RATA, segundo = s.combate.fallos > 0;
      s = enCombate({ t: "" })(s);
      if (da || segundo) luego([[1800, dm(crit ? G.DICE.critico : da ? G.DICE.impacta : G.DICE.resbala)], [200, enCombate({ pd: { n: N, i: obj, c: crit } })]]);
      else luego([[1800, dm(G.DICE.falla)], [1200, enCombate({ t: N, fallos: 1 })]]);
    }
    function trasDanio(obj, total) {
      s = enCombate({ pd: null, t: "" })(s);
      luego([[1800, dm(total >= G.PG_RATA ? G.DICE.cae : G.DICE.rematan)], [200, sinRata(obj)]]);
      if (s.paso === 5) { finCombate(); return; }
      gastaTurno({ acc: true, baja: true });
      luego([[2500, dm(G.DICE.trasAccion)]]); sigueTurno();
    }
    /* Una acción que no es atacar con el botón: lo que pasa, y si quita una rata de en medio */
    function trasAccion(texto, baja) {
      gastaTurno({ acc: true, baja: s.turno.baja || !!baja, mov: s.turno.mov + (texto === G.DICE.acciones.Correr ? G.CASILLAS : 0) });
      luego([[1500, dm(texto)]]);
      if (baja) luego([[200, sinRata(s.combate.ratas[0].i)]]);
      luego([[3000, dm(G.DICE.trasAccion)]]); sigueTurno();
    }
    function trasAdicional(L) {
      gastaTurno({ adi: true });
      luego(L.concat([[2500, dm(G.DICE.trasAdicional)]])); sigueTurno();
    }
    function trasReaccion(n) {
      s = enCombate({ t: "" })(s);
      if (clave(n) === clave("Ataque de oportunidad")) luego([[1500, dm(G.DICE.oportunidad)], [2500, function (st) { return enCombate({ pd: { n: N, i: st.combate.ratas[0].i, c: false } })(st); }]]);
      else { luego([[1500, dm(G.DICE.otraReaccion)]]); finCombate(); }
    }
    function finCombate() {
      luego([[1800, dm(G.DICE.fin)], [200, tablero({ combate: null, turno: null })], [1500, dm(G.DICE.ficha)], [200, paso(6)]]);
    }
    function cura() {
      var r = tirada("2d4+2", motivo(G.POCION.n), azar);
      return [[1200, function (st) {
        var pg = st.rec.pg || [8, 8], a = Math.min(pg[1], pg[0] + r.total);
        return tablero({ rec: pon(st.rec, { pg: [a, pg[1]] }) })(dm(G.DICE.cura + (a - pg[0]) + " puntos de golpe.")(dm(r.texto)(st)));
      }]];
    }
    function hecho() { if (s.paso === 6 && !s.cola.length) { s = paso(7)(dm(G.DICE.adios)(s)); } }

    /* Hace el paso por el jugador: lo que estuviera en camino llega de golpe y se sigue con lo de después. */
    function salta() {
      avanza(true);
      if (s.paso < G.PASOS.length) s = pon(s, { saltos: s.saltos + 1 });
      if (s.paso === 0) trasChat();
      else if (s.paso === 1) trasPrueba(true);
      else if (s.paso === 2) { gastaTurno({ movido: true }); trasMover(true); }
      else if (s.paso === 3) trasDanio(s.combate.pd ? s.combate.pd.i : s.combate.ratas[0].i, G.PG_RATA);
      else if (s.paso === 4) { s = pon(s, { rec: R.gasta(s.rec, G.POCION.n).rec }); trasAdicional(cura()); }
      else if (s.paso === 5) trasDanio(s.combate.ratas[0].i, G.PG_RATA);
      else hecho();
      avanza(true);
    }

    /* ---------- lo que dice con «Decírselo al máster» (ACCIONES.aviso) ---------- */
    function clave(t) { return String(t).trim().toLowerCase(); }
    function busca(tabla, n) { var k = Object.keys(tabla).filter(function (x) { return clave(x) === clave(n); })[0]; return k ? tabla[k] : null; }
    function miTurno() { return !!s.turno && !!s.combate && s.combate.t === N && !s.combate.pd && !s.cola.length; }
    /* Por qué no puede gastarlo ahora, o "" */
    function pega(que) {
      if (!s.combate) return "";
      if (s.combate.pd) return "Primero tira el daño de tu ataque.";
      if (s.cola.length) return "Espera a que el máster acabe de contestar.";
      if (!miTurno()) return "Eso se hace en tu turno.";
      return s.turno[que] ? "Ya has gastado tu acción" + (que === "adi" ? " adicional" : "") + " en este turno." : "";
    }
    function anuncia(t) {
      var a = /^En mi turno: (.+) \((acción adicional|acción)\)\.$/.exec(t), re = /^Uso mi reacción: (.+)\.$/.exec(t);
      if (!s.combate || !a && !re) return false;
      if (s.cola.length) luego([[600, dm(G.DICE.espera)]]);
      else if (s.combate.pd) luego([[1200, dm("Primero tira el daño de tu ataque.")]]);
      else if (re) { if (s.paso === 5) trasReaccion(re[1]); else luego([[1200, dm(G.DICE.guarda)]]); }
      else if (!miTurno()) luego([[1200, dm(G.DICE.noTurno)]]);
      else if (a[2] === "acción") accion(a[1]);
      else if (s.turno.adi) luego([[1200, dm(pega("adi"))]]);
      else trasAdicional([[1200, dm("Hecho: " + a[1] + ".")]]);
      return true;
    }
    function accion(n) {
      if (s.turno.acc) luego([[1200, dm(pega("acc") + (s.turno.adi ? "" : " Te queda la adicional."))]]);
      else if (G.TRUCOS_ATAQUE.some(function (x) { return clave(x) === clave(n); })) luego([[1200, dm(G.DICE.ataque)]]);
      else trasAccion(busca(G.DICE.acciones, n) || "Hecho: " + n + ".");
    }

    /* ---------- lo que pide la página ---------- */
    function escribe(b) {
      b = b || {};
      var t = typeof b.texto === "string" ? b.texto.trim().slice(0, 600) : "", mot = motivo(b.motivo), orden;
      while (t.indexOf(D.trim()) === 0) t = t.slice(D.trim().length).trim();
      if (b.tirada && typeof b.tirada === "object") { mio(dosDados(b.tirada, mot, azar).texto); return; }
      if (!t) throw error(400, "El mensaje está vacío.");
      orden = /^\/(roll|r|tira|tirar)\s+(.+)$/i.exec(t);
      if (orden) { mio(tirada(orden[2], mot, azar).texto); return; }
      mio(t);
      if (anuncia(t) || s.cola.length) return;
      if (s.paso === 0) { trasChat(); return; }
      if (s.paso < G.PASOS.length) { luego([[1500, dm(G.DICE.otra[s.otra % G.DICE.otra.length])]]); s = pon(s, { otra: s.otra + 1 }); }
    }
    function prueba(id) {
      var p = s.pruebas.filter(function (x) { return x.id === id; })[0];
      if (!p) throw error(404, "El máster ha retirado esa tirada.");
      var r = tirada("1d20" + conSigno(p.m), p.que + " (pedida)", azar);
      mio(r.texto); trasPrueba(r.total >= p.cd);
      return { d: r.nat, tot: r.total, cd: p.cd };
    }
    function mueve(b) {
      if (!s.tab || b.tok !== FIGURA) throw error(403, "Solo puedes mover tu figura.");
      var x = b.x, y = b.y, ocupada = figuras().some(function (f) { return f.i !== FIGURA && f.x === x && f.y === y; });
      var T = s.turno, d = Math.max(Math.abs(x - s.pos[0]), Math.abs(y - s.pos[1]));
      if (s.combate && !miTurno()) throw error(409, s.cola.length || s.combate.pd ? pega("") : "En combate solo te mueves en tu turno.");
      if (!G.pisable(x, y) || ocupada) throw error(409, ocupada ? "Esa casilla está ocupada." : "Ahí no se puede pisar. Elige una casilla de tablas.");
      if (T && d > T.mov) throw error(409, T.mov ? "Esa casilla está a " + d + " y en este turno te " + (T.mov === 1 ? "queda 1 casilla." : "quedan " + T.mov + " casillas.") : "No te queda movimiento en este turno.");
      s = tablero({ pos: [x, y] })(s);
      if (T) { gastaTurno({ movido: true, mov: T.mov - d }); trasMover(!T.movido); }
    }
    function combate(b) {
      var c = s.combate, f = yo.f || {}, obj;
      if (!c) throw error(409, "Ahora no hay ningún combate en el tablero.");
      if (b.tipo === "danio") {
        if (!c.pd) throw error(403, "No tienes ningún daño pendiente de tirar.");
        var d = tirada(g.TURNO.danio(f.dmg, c.pd.c) || "1d4", "Daño", azar);
        mio(d.texto); trasDanio(c.pd.i, d.total); return;
      }
      if (c.t !== N || c.pd) throw error(403, c.pd ? "Primero tira el daño de tu ataque." : "Todavía no es tu turno.");
      if (pega("acc")) throw error(403, pega("acc"));
      obj = c.ratas.filter(function (x) { return x.i === b.obj; })[0];
      if (!obj) throw error(400, "Ese objetivo ya no está en el combate.");
      var r = tirada(g.TURNO.d20(f.atk), motivo("Ataque a " + obj.n), azar);
      mio(r.texto); trasAtaque(obj.i, r);
    }
    function quedan(n, que) { return n === 0 ? "Ya no quedan" + que + "." : n === 1 ? "Queda 1" + que + "." : "Quedan " + n + que + "."; }
    function gasta(b) {
      b = b || {};
      var h, con, pocion = !b.k && b.n === G.POCION.n, no = b.k === "esp" ? pega("acc") : pocion ? pega("adi") : "", k;
      if (no) throw error(409, no);
      if (b.k === "esp") {
        h = R.lanza(s.rec, b.nivel); if (!h) throw error(409, "No te quedan espacios de ese nivel.");
        con = R.objeto({ n: b.con }).n;
        mio("✨ " + N + " " + (con ? "lanza " + con + " con" : "gasta") + " un espacio de nivel " + h.nivel + ". " + quedan(h.q, " de ese nivel"));
      } else if (b.k === "ras") {
        h = R.usaRasgo(s.rec, b.n); if (!h) throw error(409, "No te quedan usos de eso.");
        mio("⚡ " + N + " usa " + h.ras.n + ". " + quedan(h.ras.q, ""));
      } else {
        h = b.k ? null : R.gasta(s.rec, b.n); if (!h) throw error(409, b.k ? NO : "No te queda de eso en la mochila.");
        mio("🎒 " + N + " gasta 1 " + h.obj.n + ". " + quedan(h.obj.c, ""));
      }
      s = pon(s, { rec: h.rec });
      if (pocion) { if (s.combate) trasAdicional(cura()); else luego(cura()); }
      else if (b.k === "esp" && s.combate) { k = busca(G.DICE.conjuros, con || ""); trasAccion(k ? k.x : "Lanzas " + (con || "el conjuro") + ".", k && k.baja); }
      return { obj: h.obj || null, rec: h.rec };
    }

    /* ---------- lo que se enseña ---------- */
    function jugadores() {
      return [{ id: YO.id, nombre: "Tú", pj: N, rsvp: s.rsvp }, { id: OTRA, nombre: "Marta", pj: sira.name, rsvp: "si" }]
        .map(function (j) { return j.id === YO.id && s.dado != null ? pon(j, { dado: s.dado }) : j; });
    }
    function figuras() {
      var P = G.SITIO.sira, c = s.combate;
      return [{ i: FIGURA, x: s.pos[0], y: s.pos[1], s: 1, n: N, k: "pc", p: "", pj: true }, { i: "figotra", x: P[0], y: P[1], s: 1, n: sira.name, k: "pc", p: "", pj: true }]
        .concat(c ? c.ratas.map(function (x) { return { i: x.i, x: x.x, y: x.y, s: 1, n: x.n, k: "mon", p: "", pj: false }; }) : []);
    }
    function resumen() {
      var c = s.combate, f = yo.f || {}, h = sira.f || {}, pg = s.rec.pg || [8, 8];
      return c && { r: c.r, t: c.t, pd: c.pd, obj: c.ratas.map(function (x) { return { i: x.i, n: x.n, b: "Ileso" }; }),
        pcs: [{ n: N, hp: pg[0], max: pg[1], ac: f.ca || 10, atk: f.atk || 0, dmg: f.dmg || "1d4", st: [] }, { n: sira.name, hp: h.pg || 8, max: h.pg || 8, ac: h.ca || 10, atk: h.atk || 0, dmg: h.dmg || "1d4", st: [] }] };
    }
    function estado() {
      var M = G.MAPA;
      return s.tab ? { n: M.n, w: M.w, h: M.h, c: M.c, gw: 1, ox: 0, oy: 0, u: M.u, k: "", mv: true, dr: false, fog: null, tk: figuras(), mk: [], cb: resumen() } : null;
    }
    function chat(desde) {
      return { mensajes: desde ? s.L.filter(function (m) { return m.id > desde; }) : s.L, total: s.L.length, primero: 1, yo: YO.id, t: 1, vista: "", pausa: 0,
        marcha: { on: false }, reac: [], hablan: [], activo: { on: false }, pruebas: s.pruebas, jugadores: jugadores() };
    }
    function portada() {
      return { t: 1, jugadores: jugadores(), snap: { v: 1, title: G.TITULO, system: "", cover: G.MAPA.u, next: {}, inv: {}, pages: [],
        party: [yo, sira].map(function (p) { return { name: p.name, info: p.info, f: p.f }; }) } };
    }
    function numero(q) { var m = /=(\d+)/.exec(q || ""); return m ? +m[1] : 0; }

    var RUTAS = {
      "GET ": portada, "GET chat": function (b, q) { return chat(numero(q)); }, "POST chat": function (b) { escribe(b); return { id: s.L.length, t: ahora() }; },
      "POST reaccion": function () { return { t: ahora() }; }, "POST hablando": function () { return {}; },
      "GET tablero": function (b, q) { return numero(q) === s.v ? { igual: true, v: s.v } : { v: s.v, estado: estado() }; },
      "POST tablero/jugadas": function (b) { b = b || {}; if (b.tipo === "mover") mueve(b); else if (b.tipo === "ataque" || b.tipo === "danio") combate(b); else throw error(409, NO); return {}; },
      "GET recursos": function () { return { r: s.rec }; }, "POST recursos/usos": gasta,
      "GET notas": function (b, q) { var d = numero(q); return { notas: s.notas.filter(function (n) { return n.id > d; }) }; },
      "POST notas": function (b) { var x = String(b && b.x || "").trim().slice(0, 500); if (!x) throw error(400, "Escribe la nota."); s = pon(s, { nid: s.nid + 1, notas: s.notas.concat([{ id: s.nid + 1, pj: N, x: x, o: "mano", t: ahora(), mia: true }]) }); return { id: s.nid }; },
      "GET guia": function () { return {}; }, "GET origen": function () { return { L: [] }; }, "GET limites": function () { return { mio: null }; }, "GET ficha": function () { return { ficha: null }; }, "GET banderas": function () { return {}; },
      "PUT dado": function (b) { s = pon(s, { dado: b && Number.isInteger(b.c) ? b.c : null }); return {}; }
    };
    function pide(m, path, b) {
      avanza(false);
      var p = String(path).replace(/^mesas\/[^\/?]+\/?/, "").split("?"), r = p[0], x;
      if ((x = /^pruebas\/([\w-]+)$/.exec(r)) && m === "POST") return prueba(x[1]);
      if ((x = /^notas\/(\d+)$/.exec(r)) && m === "DELETE") { s = pon(s, { notas: s.notas.filter(function (n) { return n.id !== +x[1]; }) }); return {}; }
      if (!RUTAS.hasOwnProperty(m + " " + r)) throw error(409, NO);
      return copia(RUTAS[m + " " + r](b, p[1]));
    }

    /* La pista de arriba: qué toca hacer, en qué pestaña y si el máster todavía está contestando. */
    function guia() {
      avanza(false);
      var P = G.PASOS[s.paso], c = s.combate;
      if (!P) return { n: G.PASOS.length, total: G.PASOS.length, fin: true, saltos: s.saltos, espera: false, boton: false, tab: "", t: "Has terminado la práctica", x: "Lo que has hecho aquí no llega a ninguna mesa. En la tuya, el máster solo verá que has practicado." };
      /* quien está en «Tablero» no ve el chat: mientras la escena sigue, aquí sale lo último que ha dicho el máster */
      var espera = s.cola.length > 0, u = s.L[s.L.length - 1], oye = s.combate && u && u.de === "dm" && u.texto.indexOf(D) !== 0 ? "El máster: " + u.texto : "El máster está contestando…";
      return { n: s.paso + 1, total: G.PASOS.length, fin: false, espera: espera, boton: !!P.boton && !espera, tab: P.tab, t: P.t, x: espera ? oye : c && c.pd && P.danio || P.x };
    }

    G.DICE.escena.forEach(function (t) { s = dm(t)(s); });
    return { pide: pide, guia: guia, salta: salta, hecho: hecho };
  }

  g.PRACTICA = { CLAVE: "mesa-master-practica", ID: ID, YO: YO, FIGURA: FIGURA, lee: lee, enlace: enlace, ofrece: ofrece, codigo: codigo, dicho: dicho, apunta: apunta, motor: motor };
})(typeof window !== "undefined" ? window : globalThis);
