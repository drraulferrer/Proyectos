/* Crónicas D&D: la hoja de personaje del sitio de jugadores.
   Tres cosas pasan por aquí: la ficha que un jugador envía desde la invitación (limpia), la hoja que el máster
   publica de cada personaje del grupo (publica: solo lo que se juega, nunca sus notas ni la historia personal) y
   las tiradas que salen de esa hoja. También el registro de un combate terminado, que va al diario.
   La usan la página y el servidor (functions/api), así que no toca el documento: script normal (HOJA), probado
   con node --test. */
(function (g) {
  "use strict";

  var ABK = ["fue", "des", "con", "int", "sab", "car"];
  var ABL = { fue: "Fuerza", des: "Destreza", con: "Constitución", int: "Inteligencia", sab: "Sabiduría", car: "Carisma" };
  var LIM = { corto: 60, historia: 1200, lista: 24, linea: 400, motivo: 30, conj: 50, equipo: 30, uso: 200 };

  function txt(v, n) { return typeof v === "string" ? v.replace(/[<>&"`]/g, "").replace(/[\u0000-\u0009\u000b-\u001f\u007f]/g, " ").replace(/[ \t]+/g, " ").trim().slice(0, n).trim() : ""; }
  function ent(v, a, b, d) { var n = typeof v === "number" ? v : typeof v === "string" && v.trim() !== "" ? Number(v) : NaN; return isFinite(n) ? Math.max(a, Math.min(b, Math.round(n))) : d; }
  function esObj(v) { return !!v && typeof v === "object" && !Array.isArray(v); }
  function caracts(ab) { var r = {}; ab = esObj(ab) ? ab : {}; ABK.forEach(function (k) { r[k] = ent(ab[k], 1, 30, 10); }); return r; }
  function mod(v) { return Math.floor((ent(v, 1, 30, 10) - 10) / 2); }
  function bono(nivel) { return 2 + Math.floor((ent(nivel, 1, 20, 1) - 1) / 4); }
  function expr(m) { m = ent(m, -99, 99, 0); return "1d20" + (m > 0 ? "+" + m : m < 0 ? String(m) : ""); }
  function sub(a, b, n) { return [a, b, n ? "nivel " + n : ""].filter(Boolean).join(", "); }
  function conSub(clase, s) { return clase && s ? clase + " (" + s + ")" : clase; }
  function lista(v, n) { return (Array.isArray(v) ? v : []).map(function (x) { return txt(x, n); }).filter(Boolean).slice(0, LIM.lista); }

  function objeto(x) {
    var o = { n: txt(x && x.n, LIM.corto) }, u = txt(x && x.u, LIM.uso);
    if (!o.n) return null;
    if (x.c != null) o.c = ent(x.c, 0, 9999, 0);
    if (u) o.u = u;
    return o;
  }

  /* Lo que un jugador envía. Devuelve una ficha nueva o null si no hay nombre. */
  function limpia(v) {
    if (!esObj(v)) return null;
    var nombre = txt(v.nombre, LIM.corto);
    if (!nombre) return null;
    var f = { nombre: nombre, especie: txt(v.especie, LIM.corto), clase: txt(v.clase, LIM.corto), trasfondo: txt(v.trasfondo, LIM.corto),
      nivel: ent(v.nivel, 1, 20, 1), ca: ent(v.ca, 1, 40, 10), pg: ent(v.pg, 1, 999, 10), ab: caracts(v.ab), historia: txt(v.historia, LIM.historia) };
    /* Lo que solo llega con una ficha importada: en qué es competente y a qué velocidad se mueve. */
    var sv = ABK.filter(function (k) { return Array.isArray(v.sv) && v.sv.indexOf(k) >= 0; }), sk = lista(v.sk, 40), vel = typeof v.vel === "number" && isFinite(v.vel) ? Math.max(0, Math.min(99, Math.round(v.vel * 10) / 10)) : null;
    if (sv.length) f.sv = sv;
    if (sk.length) f.sk = sk;
    if (vel != null) f.vel = vel;
    /* Y lo que trae un personaje hecho con ayuda (dotacion.js): subclase, conjuros, equipo y daño del arma. */
    var su = txt(v.sub, LIM.corto), conj = (Array.isArray(v.conj) ? v.conj : []).map(function (x) { return txt(x, 50); }).filter(Boolean).slice(0, LIM.conj), eq = (Array.isArray(v.equipo) ? v.equipo : []).slice(0, LIM.equipo).map(objeto).filter(Boolean);
    if (su) f.sub = su;
    if (conj.length) f.conj = conj;
    if (eq.length) f.equipo = eq;
    if (typeof v.dmg === "string" && /^\d{1,2}d\d{1,2}([+-]\d{1,2})?$/.test(v.dmg)) f.dmg = v.dmg;
    return f;
  }
  function resumen(f) { return f ? f.nombre + (sub(f.especie, f.clase, f.nivel) ? " (" + sub(f.especie, f.clase, f.nivel) + ")" : "") : ""; }

  /* La hoja que se publica de un personaje del panel del máster (con sus campos ya calculados). */
  function publica(p) {
    p = esObj(p) ? p : {};
    var niv = ent(p.level, 1, 20, 1), h = { n: txt(p.name, LIM.corto), sub: sub(txt(p.race, LIM.corto), conSub(txt(p.cls, LIM.corto), txt(p.sub, LIM.corto)), niv), niv: niv,
      ca: ent(p.ac, 0, 60, 10), pg: ent(p.max, 0, 9999, 0), vel: ent(p.speed, 0, 99, 9), ini: ent(p.init, -20, 40, 0), pp: ent(p.pp, 0, 60, 10), bono: bono(niv),
      ab: caracts(p.ab), sv: lista(p.sv, 3).filter(function (k) { return ABK.indexOf(k) >= 0; }), sk: lista(p.sk, 40) };
    // por separado, para la ficha en PDF (fichapdf.js)
    var id = { esp: txt(p.race, LIM.corto), cls: txt(p.cls, LIM.corto), sub: txt(p.sub, LIM.corto), bg: txt(p.bg, LIM.corto) };
    if (id.esp || id.cls || id.bg) h.id = id;
    if (p.atk != null) h.atk = ent(p.atk, -20, 60, 0);
    if (txt(p.dmg, 30)) h.dmg = txt(p.dmg, 30);
    if (txt(p.cast, 3) && p.satk != null) { h.satk = ent(p.satk, -20, 60, 0); h.sdc = ent(p.sdc, 0, 60, 8); }
    var conj = lista(p.spells, 50), dotes = lista(p.feats, 60), rasgos = txt(Array.isArray(p.traits) ? p.traits.join(", ") : p.traits, LIM.linea);
    if (conj.length) h.conj = conj;
    if (dotes.length) h.dotes = dotes.slice(0, 8);
    if (rasgos) h.rasgos = rasgos;
    // la dote Alerta suma la competencia a la iniciativa; una ficha importada o escrita a mano puede no llevarla puesta
    if (dotes.indexOf("Alerta") >= 0 && h.ini === mod(h.ab.des)) h.ini += h.bono;
    // la clase y sus rasgos, para que el móvil busque qué hace cada uno
    var cls = txt(p.cls, LIM.corto), clsf = lista(p.clsf, LIM.corto);
    if (cls && clsf.length) { h.cls = cls; h.clsf = clsf; }
    return h;
  }
  /* La misma forma, a partir de la ficha que envió el jugador, para que la vea antes de que el máster la añada. */
  var LANZA = { "Bardo": "car", "Brujo": "car", "Clérigo": "sab", "Druida": "sab", "Explorador": "sab", "Hechicero": "car", "Mago": "int", "Paladín": "car" };
  function deEnviada(f) {
    if (!f) return null;
    var b = bono(f.nivel), h = { n: f.nombre, sub: sub(f.especie, conSub(f.clase, f.sub), f.nivel), niv: f.nivel, ca: f.ca, pg: f.pg, vel: f.vel == null ? 9 : f.vel, ini: mod(f.ab.des), pp: 10 + mod(f.ab.sab) + ((f.sk || []).indexOf("Percepción") >= 0 ? b : 0), bono: b, ab: caracts(f.ab), sv: (f.sv || []).slice(), sk: (f.sk || []).slice(),
      id: { esp: f.especie || "", cls: f.clase || "", sub: f.sub || "", bg: f.trasfondo || "" } };
    if (f.dmg) { h.dmg = f.dmg; h.atk = b + Math.max(mod(f.ab.fue), mod(f.ab.des)); }
    if (f.conj) {
      h.conj = f.conj.slice();
      if (Object.prototype.hasOwnProperty.call(LANZA, f.clase)) { h.satk = b + mod(f.ab[LANZA[f.clase]]); h.sdc = 8 + h.satk; }
    }
    return h;
  }

  /* Las tiradas que ofrece una hoja. SKL es la tabla de habilidades de la página: [[nombre, característica], …]. */
  function tiradas(h, SKL) {
    var b = h.bono || bono(h.niv), sv = h.sv || [], sk = h.sk || [], otras = [{ n: "Iniciativa", m: h.ini || 0 }];
    if (h.atk != null) otras.push({ n: "Ataque", m: h.atk });
    if (h.satk != null) otras.push({ n: "Ataque de conjuro", m: h.satk });
    return {
      car: ABK.map(function (k) { return { k: k, n: ABL[k], m: mod(h.ab[k]) }; }),
      sal: ABK.map(function (k) { return { k: k, n: ABL[k], m: mod(h.ab[k]) + (sv.indexOf(k) >= 0 ? b : 0), c: sv.indexOf(k) >= 0 }; }),
      hab: (SKL || []).map(function (x) { var c = sk.indexOf(x[0]) >= 0; return { n: x[0], m: mod(h.ab[x[1]]) + (c ? b : 0), c: c }; }),
      otras: otras
    };
  }
  /* El motivo acompaña a la tirada en el chat: solo letras, para que no se confunda con los dados ni con el resultado. */
  function motivo(v) { return typeof v === "string" ? v.replace(/[^A-Za-zÁÉÍÓÚÜÑáéíóúüñ ]/g, "").replace(/ +/g, " ").trim().slice(0, LIM.motivo).trim() : ""; }

  /* El registro de un combate: { ronda, over, t, lista: [{ n, pc, hp, huyo }] }. */
  function pelea(d) {
    d = esObj(d) ? d : {};
    var L = Array.isArray(d.lista) ? d.lista : [], P = L.filter(function (c) { return c && c.pc; }), E = L.filter(function (c) { return c && !c.pc; });
    if (!(d.ronda >= 1) || !P.length || !E.length) return null;
    var cuenta = {}, orden = [];
    E.forEach(function (c) { var n = txt(String(c.n || "").replace(/\s+\d+$/, ""), LIM.corto) || "Enemigo"; if (!cuenta[n]) { cuenta[n] = 0; orden.push(n); } cuenta[n]++; });
    var cr = Array.isArray(d.cronica) ? d.cronica.filter(function (x) { return typeof x === "string"; }).join(" ").slice(0, 1200) : "";
    var o = { t: +d.t || 0, fin: d.over === "win" || d.over === "lose" ? d.over : "", r: ent(d.ronda, 1, 999, 1),
      foes: orden.slice(0, 12).map(function (n) { return (cuenta[n] > 1 ? cuenta[n] + " " : "") + n; }).join(", ").slice(0, 300),
      down: P.filter(function (c) { return !(c.hp > 0); }).map(function (c) { return txt(c.n, LIM.corto); }).filter(Boolean).join(", ").slice(0, 300),
      pcs: P.map(function (c) { return txt(c.n, LIM.corto); }).filter(Boolean).join(", ").slice(0, 300) };
    if (cr) o.cr = cr;
    return o;
  }
  function peleaTexto(r) {
    if (!r) return "";
    var rondas = r.r + (r.r === 1 ? " ronda" : " rondas"), caidos = r.down ? String(r.down).split(", ") : [];
    return (r.fin === "win" ? "Victoria en " + rondas : r.fin === "lose" ? "Derrota en " + rondas : "Combate interrumpido tras " + rondas) + " contra " + (r.foes || "enemigos sin nombre") + "." +
      (caidos.length ? (caidos.length > 1 ? " Cayeron " + caidos.slice(0, -1).join(", ") + " y " + caidos[caidos.length - 1] : " Cayó " + caidos[0]) + "." : "");
  }

  /* Los campos de un personaje del grupo a partir de la ficha enviada. La página añade id, historia y estado. */
  function aPc(f, jugador) {
    var p = { name: f.nombre, race: f.especie, cls: f.clase, bg: f.trasfondo, player: txt(jugador, 40), level: f.nivel, ac: f.ca, hp: f.pg, max: f.pg, ab: caracts(f.ab), bio: f.historia };
    if (f.sv) p.sv = f.sv.slice();
    if (f.sk) p.sk = f.sk.slice();
    if (f.vel != null) p.speed = f.vel;
    if (f.sub) p.sub = f.sub;
    if (f.conj) p.spells = f.conj.slice();
    if (f.equipo) p.mochila = f.equipo.map(function (x) { return { n: x.n, c: x.c == null ? null : x.c, u: x.u || "" }; });
    if (f.dmg) p.dmg = f.dmg;
    return p;
  }

  g.HOJA = { ABK: ABK, ABL: ABL, LIM: LIM, limpia: limpia, resumen: resumen, publica: publica, deEnviada: deEnviada, tiradas: tiradas, motivo: motivo,
    mod: mod, bono: bono, expr: expr, pelea: pelea, peleaTexto: peleaTexto, aPc: aPc };
})(typeof window !== "undefined" ? window : globalThis);
