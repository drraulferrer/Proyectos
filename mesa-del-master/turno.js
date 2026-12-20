/* Crónicas D&D: el turno de combate jugado desde el móvil de cada jugador.
   El máster publica en el tablero un resumen del combate (cb): ronda, a quién le toca, los personajes con sus cifras básicas,
   los enemigos a la vista y el daño pendiente. El jugador pide «atacar» o «tirar el daño»; el servidor tira con las cifras que
   publicó el máster, escribe la tirada en el chat (la animación sale a todos) y deja la jugada para que la app del máster la
   resuelva en el motor. Aquí solo hay cuentas puras, compartidas por la página y el servidor, y probadas con node --test. */
(function (g) {
  "use strict";

  var ID = /^[A-Za-z0-9_-]{1,40}$/;
  function num(v, a, b, d) { v = +v; return isFinite(v) ? Math.max(a, Math.min(b, Math.round(v))) : d; }
  function txt(v, n) { return typeof v === "string" ? v.replace(/[\u0000-\u001f<>]/g, "").trim().slice(0, n) : ""; }
  function bono(v) { return num(v, -20, 30, 0); }
  function d20(k) { k = bono(k); return "1d20" + (k > 0 ? "+" + k : k < 0 ? String(k) : ""); }

  /* «1d8+3», «2d6+1d4-1». Devuelve la expresión normalizada o "" si no es una tirada de dados razonable. */
  function danio(e, crit) {
    e = String(e || "").toLowerCase().replace(/\s+/g, "");
    if (!e || e.length > 30 || !/^(\d*d\d+|\d+)([+-](\d*d\d+|\d+))*$/.test(e) || e.indexOf("d") < 0) return "";
    var n = 0, ok = true;
    var out = e.replace(/(\d*)d(\d+)/g, function (m, c, s) {
      var k = c ? +c : 1;
      if (k < 1 || +s < 2 || +s > 100) ok = false;
      k = crit ? k * 2 : k; n += k;
      return k + "d" + s;
    });
    return ok && n <= 40 ? out : "";
  }

  /* El texto que escribe el servidor: «🎲 motivo · 1d20+5: [14] + 5 = 19». */
  function lee(t) {
    var m = /^🎲 (?:.{0,60} · )?[0-9d+-]+: \[(\d+)(?:, \d+)*\][^=]*= (-?\d+)$/.exec(String(t || ""));
    return m ? { nat: +m[1], total: +m[2] } : null;
  }

  function impacto(nat, total, ca) {
    if (nat === 1) return { hit: false, crit: false };
    if (nat === 20) return { hit: true, crit: true };
    return { hit: total >= ca, crit: false };
  }

  function limpia(c) {
    if (!c || typeof c !== "object" || !Array.isArray(c.pcs)) return null;
    var o = { r: num(c.r, 0, 999, 0), t: txt(c.t, 40), pcs: [], obj: [], pd: null };
    c.pcs.slice(0, 12).forEach(function (p) {
      if (!p || typeof p !== "object" || !txt(p.n, 40)) return;
      o.pcs.push({ n: txt(p.n, 40), hp: num(p.hp, -999, 9999, 0), max: num(p.max, 1, 9999, 1), ac: num(p.ac, 0, 40, 10), atk: bono(p.atk), dmg: danio(p.dmg) || "1d4",
        st: (Array.isArray(p.st) ? p.st : []).filter(function (s) { return typeof s === "string"; }).slice(0, 8).map(function (s) { return txt(s, 30); }) });
    });
    (Array.isArray(c.obj) ? c.obj : []).slice(0, 30).forEach(function (x) {
      if (x && ID.test(x.i) && txt(x.n, 40)) o.obj.push({ i: x.i, n: txt(x.n, 40), b: txt(x.b, 20) });
    });
    if (c.pd && typeof c.pd === "object" && txt(c.pd.n, 40) && o.obj.some(function (x) { return x.i === c.pd.i; })) o.pd = { n: txt(c.pd.n, 40), i: c.pd.i, c: c.pd.c === true };
    return o;
  }

  /* Lo que ve un jugador: su personaje, si le toca atacar y si tiene que tirar el daño. */
  function mio(cb, pj) {
    if (!cb || !pj) return null;
    var k = String(pj).toLowerCase(), p = null;
    cb.pcs.forEach(function (x) { if (!p && x.n.toLowerCase() === k) p = x; });
    if (!p) return null;
    var danioYa = !!(cb.pd && cb.pd.n.toLowerCase() === k);
    return { pc: p, toca: !danioYa && cb.t.toLowerCase() === k && p.hp > 0, danio: danioYa };
  }

  g.TURNO = { bono: bono, d20: d20, danio: danio, lee: lee, impacto: impacto, limpia: limpia, mio: mio };
})(typeof window !== "undefined" ? window : globalThis);
