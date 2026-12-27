/* Crónicas D&D: cómo pelea una criatura, en frases cortas para el máster.
   Sale de sus cifras y de las del grupo, sin IA. Script normal (window.TACTICA), probado con node --test. */
(function (g) {
  "use strict";
  var TOPE = 4, MUCHOS = 6; // más golpes que esos para tumbar a alguien no orientan
  /* Los que no eligen a quién atacan. Un muerto viviente de VD 3 o más ya tiene criterio (tumulario, vampiro). */
  var SIN_PLAN = ["Bestia", "Enjambre", "Cieno", "Planta", "Autómata"];
  var TIPOS = SIN_PLAN.concat(["Aberración", "Celestial", "Dragón", "Elemental", "Feérico", "Gigante", "Humanoide", "Infernal", "Monstruosidad", "Muerto viviente"]);
  var RASGO = {
    grab: "Agarra a alguien y no lo suelta: los demás le atacan con ventaja.",
    knock: "Derriba primero: los demás atacan con ventaja a quien está en el suelo.",
    poison: "Reparte los ataques: quien queda envenenado ataca con desventaja.",
    breath: "Empieza con el aliento si pilla a dos o más, y lo repite en cuanto lo recarga.",
    regen: "Si está malherido, se aparta un turno: regenera 10 PG al empezar el suyo.",
    nimble: "Ataca y se esconde: el siguiente ataque que reciba tiene desventaja.",
    undying: "Al caer a 0 PG puede seguir en pie: no des el golpe por definitivo.",
    frenzy: "Con la mitad de sus PG gana un ataque: ahí es más peligroso."
  };

  function lista(v) { return Array.isArray(v) ? v : []; }
  function plano(t) { return String(t == null ? "" : t).toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim(); }
  function cifra(n) { return String(Math.round(n * 10) / 10).replace(".", ","); }

  function media(f) {
    var t = 0, re = /([+-]?)(?:(\d*)d(\d+)|(\d+))/gi, q = String(f || "").replace(/−/g, "-").replace(/\s+/g, ""), m;
    while ((m = re.exec(q))) t += (m[1] === "-" ? -1 : 1) * (m[3] ? (+m[2] || 1) * (+m[3] + 1) / 2 : +m[4]);
    return t;
  }
  /* En tanto por ciento. El 1 natural falla siempre y el 20 acierta siempre. */
  function acierta(atk, ca) { return Math.max(5, Math.min(95, (21 + atk - ca) * 5)); }

  function datos(nombre, filas, desc) {
    var k = plano(nombre), x = lista(filas).filter(function (r) { return plano(r[0]) === k; })[0];
    if (x) return { tipo: x[2] || "", vel: x[12] || "" };
    var tipo = TIPOS.filter(function (t) { return plano(desc).indexOf(plano(t) + ",") === 0; })[0] || "";
    var v = tipo ? /[\d,]+ m\b.*$/.exec(String(desc)) : null;
    return { tipo: tipo, vel: v ? v[0] : "" };
  }
  function metros(vel, modo) {
    var m = new RegExp(modo ? modo + " ([\\d,]+) m" : "^([\\d,]+) m").exec(String(vel || ""));
    return m ? parseFloat(m[1].replace(",", ".")) : 0;
  }
  function sinPlan(m) {
    if (m.tipo === "Muerto viviente") return m.vd < 3;
    return m.tipo ? SIN_PLAN.indexOf(m.tipo) >= 0 : !!m.terco && !m.jefe;
  }

  function posicion(m) {
    var anda = metros(m.vel), vuela = metros(m.vel, "vuela"), nada = metros(m.vel, "nada"), excava = metros(m.vel, "excava"), trepa = metros(m.vel, "trepa");
    if (m.lanza === "div") return "Se queda detrás y cura a los suyos cuando bajan de la mitad de sus PG.";
    if (m.lanza) return "Lanza sus conjuros desde detrás de los suyos, a dos o más personajes si están juntos.";
    if (m.lejos) return "Dispara desde lejos y a cubierto: con un enemigo al lado tira con desventaja.";
    if (vuela) return "Vuela " + cifra(vuela) + " m: ataca y se aparta, aunque al alejarse da un ataque de oportunidad.";
    if (excava) return "Excava " + cifra(excava) + " m: puede salir del suelo al lado de alguien.";
    if (nada > anda) return "Nada " + cifra(nada) + " m: le conviene pelear en el agua.";
    if (trepa) return "Trepa " + cifra(trepa) + " m: puede llegar por la pared o el techo.";
    if (anda && anda <= 6) return "Solo se mueve " + cifra(anda) + " m: rinde más cerrando una puerta o un pasillo.";
    return "";
  }
  function rasgo(m) {
    if (m.kit === "pack") return m.juntos > 1 ? "Va con otro a por el mismo personaje: ataca con ventaja mientras tenga un aliado en pie." : "";
    return Object.prototype.hasOwnProperty.call(RASGO, m.kit) ? RASGO[m.kit] : "";
  }
  function blanco(m, H) {
    var V = lista(H).filter(function (h) { return h && h.pg > 0; }), dm = media(m.dmg);
    if (sinPlan(m)) {
      var c = V.filter(function (h) { return typeof h.m === "number"; }).sort(function (a, b) { return a.m - b.m; })[0];
      return "Ataca a quien tenga más cerca" + (c ? ": " + c.nombre + ", a " + cifra(c.m) + " m." : ".");
    }
    var k = V.filter(function (h) { return h.conc; })[0];
    if (k) return k.nombre + " se concentra en " + k.conc + ": cada golpe puede cortar el conjuro.";
    if (!V.length || dm <= 0) return "";
    var nota = function (h) { return acierta(m.atk, h.ca) * Math.min(1, dm / h.pg); };
    var t = V.slice().sort(function (a, b) { return nota(b) - nota(a); })[0], n = Math.ceil(t.pg / dm);
    return "Su mejor blanco es " + t.nombre + ": CA " + t.ca + ", acierta el " + acierta(m.atk, t.ca) + " % de las veces" +
      (n <= MUCHOS ? " y con " + (n === 1 ? "un golpe medio" : n + " golpes medios") + (n === 1 ? " queda" : " cae") + " a 0 PG." : ".");
  }
  /* El mismo cuarto de los PG con el que el combate automático tira la moral. */
  function retirada(m) {
    var q = Math.floor(m.max / 4), que = sinPlan(m) ? "huye." : "huye o se rinde.";
    if (m.terco) return "Pelea hasta caer.";
    if (q < 1) return "";
    return m.pg <= q ? "Está en las últimas: " + que : "Con " + q + " PG" + (q > 1 ? " o menos, " : ", ") + que;
  }

  /* m: {ca, pg, max, atk, dmg, vd, tipo, vel, kit, lanza, lejos, terco, jefe, juntos}. H: [{nombre, ca, pg, m: metros, conc}] */
  function consejos(m, H) { return [blanco(m, H), rasgo(m), posicion(m), retirada(m)].filter(Boolean).slice(0, TOPE); }

  g.TACTICA = { consejos: consejos, datos: datos, media: media, acierta: acierta };
})(typeof window !== "undefined" ? window : globalThis);
