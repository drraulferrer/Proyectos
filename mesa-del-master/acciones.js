/* Crónicas D&D: qué puede hacer un personaje en su turno, y un primer turno escrito con sus números.
   Las acciones comunes son las del SRD 5.2.1 (CC BY 4.0), resumidas aquí. Lo propio de cada personaje llega en d.L, la lista
   de «Qué sabe» (psSabeL): { n, w: accion|adicional|reaccion|fuera|siempre, d, lv, u: { q, max }, srd }.
   d = { vel, atk, dmg, satk, sdc, niv, L, esp: [[quedan, tiene]], moch: [{ n, c }], st: [estados] }.
   Script normal (window.ACCIONES), probado con servidor/acciones.test.mjs. */
(function (g) {
  "use strict";
  var COMUNES = [
    ["Correr", "Este turno te mueves el doble."],
    ["Destrabarse", "Te alejas sin que te den un ataque de oportunidad en todo el turno."],
    ["Esquivar", "Hasta tu próximo turno, quien veas atacarte tira con desventaja y tú tienes ventaja en las salvaciones de Destreza."],
    ["Ayudar", "Un aliado tira con ventaja su siguiente ataque contra un enemigo que tengas al lado, o su siguiente prueba con una habilidad que tú domines."],
    ["Esconderse", "Prueba de Destreza (Sigilo) con CD 15. Necesitas mucha oscuridad o buena cobertura, y que ningún enemigo te vea."],
    ["Preparar", "Di qué esperas y qué harás cuando pase. Lo haces en ese momento, con tu reacción."],
    ["Buscar", "Prueba de Sabiduría para notar algo que no está a la vista."],
    ["Estudiar", "Prueba de Inteligencia para recordar algo o entender lo que tienes delante."],
    ["Influir", "Intentas que una criatura haga algo: di cómo le hablas y el máster dice si hay que tirar."],
    ["Utilizar", "Usas un objeto que pide una acción. Desenvainar o abrir una puerta mientras haces otra cosa no la gasta."]
  ];
  var OPORTUNIDAD = ["Ataque de oportunidad", "Si un enemigo que ves se aleja de tu lado sin destrabarse, le das un golpe cuerpo a cuerpo."];

  function arr(v) { return Array.isArray(v) ? v : []; }
  function es(n) { return String(Math.round(n * 10) / 10).replace(".", ","); }
  function vel(d) { var v = Number(d.vel); return v >= 0 && isFinite(v) && d.vel != null ? v : 9; }
  function casillas(m) { var n = Math.floor(m / 1.5); return n + (n === 1 ? " casilla" : " casillas"); }
  function tirada(k) { k = Math.round(Number(k)) || 0; return "tira un d20" + (k > 0 ? " y suma " + k : k < 0 ? " y resta " + -k : ""); }
  function tiene(st, re) { return arr(st).some(function (s) { return re.test(String(s)); }); }

  /* Por qué no puede usarlo ahora, o "". Sin datos de espacios no se niega nada. */
  function pega(x, esp) {
    if (x.u && x.u.max) return x.u.q > 0 ? "" : "No te quedan usos.";
    if (x.lv > 0 && Array.isArray(esp) && esp.length) return esp.slice(x.lv - 1).some(function (e) { return e && e[0] > 0; }) ? "" : "No te quedan espacios de conjuro.";
    return "";
  }
  function suyas(d, w) { return arr(d.L).filter(function (x) { return x && x.n && x.w === w; }).map(function (x) { return { n: x.n, d: x.d || "", no: pega(x, d.esp), u: x.u || null, lv: x.lv }; }); }
  function comun(x) { return { n: x[0], d: x[1], no: "" }; }
  function pociones(d) {
    return arr(d.moch).filter(function (o) { return o && /^poci[oó]n de curaci[oó]n/i.test(o.n) && o.c !== 0; })
      .map(function (o) { return { n: o.n, d: "Te la bebes, o se la das a alguien que tengas al lado.", no: "" }; });
  }
  function movimiento(d) {
    var v = vel(d);
    if (!v || tiene(d.st, /^(Agarrad|Apresad|Paralizad|Petrificad|Inconsciente)/i)) return "Ahora no puedes moverte.";
    return (tiene(d.st, /^Derribad/i) ? "Estás en el suelo: levantarte te cuesta " + es(v / 2) + " m de los " + es(v) + " que tienes." : "Hasta " + es(v) + " m (" + casillas(v) + "), y puedes repartirlos antes y después de actuar.") +
      " Por terreno difícil, cada metro cuesta dos.";
  }

  function opciones(d) {
    d = d || {};
    return [
      { k: "mover", n: "Movimiento", t: movimiento(d), L: [] },
      { k: "accion", n: "Acción", t: "Una por turno. Atacar también la gasta.", L: suyas(d, "accion").concat(COMUNES.map(comun)) },
      { k: "adicional", n: "Acción adicional", t: "Una por turno, solo si algo te la da.", L: suyas(d, "adicional").concat(pociones(d)) },
      { k: "reaccion", n: "Reacción", t: "Una por ronda, también en el turno de otro.", L: suyas(d, "reaccion").concat(comun(OPORTUNIDAD)) }
    ];
  }

  /* El truco con el que ataca, si tiene uno y no pega mejor con el arma. */
  function truco(d) {
    if (d.satk == null || (d.atk != null && Number(d.atk) > Number(d.satk))) return null;
    return arr(d.L).reduce(function (hay, x) {
      if (hay || !x || x.lv !== 0 || x.w !== "accion") return hay;
      var t = String(x.d || ""), dan = /(\d+d\d+) de daño/.exec(t), sal = /salvación de (Fuerza|Destreza|Constitución|Inteligencia|Sabiduría|Carisma)/.exec(t), atq = /ataque de conjuro/.test(t);
      if (!dan || (!atq && !(sal && d.sdc != null))) return null;
      return { n: x.n, dan: dan[1], sal: atq ? "" : sal[1], alc: /^\d+(,\d+)? m$/.test(x.srd && x.srd[5]) ? x.srd[5] : "" };
    }, null);
  }

  function primero(d) {
    d = d || {};
    var T = truco(d), v = vel(d), P = [], niv = Number(d.niv) || 1, hay = function (w) { return suyas(d, w).filter(function (x) { return !x.no; }); };
    var nombra = function (x) { return x.n + (x.u && x.u.max ? " (te quedan " + x.u.q + ")" : ""); };
    P.push({ n: "Muévete", t: "Tienes " + es(v) + " m, que son " + casillas(v) + ". " + (T && T.alc ? "Con ponerte a " + T.alc + " o menos de un enemigo te basta: no te arrimes." : "Acércate hasta tener un enemigo a tu alcance.") });
    if (T) P.push({ n: "Lanza " + T.n, t: (T.sal ? "El enemigo hace una salvación de " + T.sal + " contra tu CD " + d.sdc + "; si falla, " : "Elige a un enemigo y " + tirada(d.satk) + ". Si llegas a su CA, ") + (niv < 5 ? "le haces " + T.dan + " de daño." : "tira el daño del conjuro.") + " Es un truco, no gasta nada." });
    else P.push({ n: "Ataca", t: "Elige a un enemigo y " + tirada(d.atk) + ". Si llegas a su CA, " + (d.dmg ? "le haces " + d.dmg + " de daño." : "tira el daño de tu arma.") });
    var G = hay("accion").filter(function (x) { return x.lv === 1 && /\dd\d.*de daño/.test(x.d); })[0], e = arr(d.esp)[0];
    if (G) P.push({ n: "Si la cosa se pone fea", t: "Cambia ese ataque por " + G.n + ". Gasta un espacio de conjuro" + (e && e[0] > 0 ? "; de nivel 1 te " + (e[0] === 1 ? "queda 1" : "quedan " + e[0]) : "") + "." });
    var A = hay("adicional").slice(0, 2).map(nombra);
    if (A.length) P.push({ n: "Si algo te da una acción adicional", t: "En el mismo turno puedes usar además " + A.join(" o ") + "." });
    var R = hay("reaccion").slice(0, 2).map(nombra);
    P.push({ n: "Guarda la reacción", t: "Si un enemigo se aleja de tu lado, puedes darle un ataque de oportunidad." + (R.length ? " También la gastas en " + R.join(" o ") + "." : "") });
    return P;
  }

  function aviso(k, n) {
    n = String(n || "").replace(/[\u0000-\u001f]/g, " ").trim().slice(0, 100);
    return k === "reaccion" ? "Uso mi reacción: " + n + "." : "En mi turno: " + n + " (" + (k === "adicional" ? "acción adicional" : "acción") + ").";
  }

  g.ACCIONES = { opciones: opciones, primero: primero, aviso: aviso };
})(typeof window !== "undefined" ? window : globalThis);
