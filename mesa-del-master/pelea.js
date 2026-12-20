/* Crónicas D&D: el combate que se ve en la mesa. Cuándo toca la escena y cuándo el mapa, si lo narrado abre una pelea sin
   que el máster IA lo haya ordenado, el encargo de la ilustración, en qué escena del libro va cada una y las marcas de
   los ataques sobre el plano. Sin dependencias y sin tocar la página: script normal (window.PELEA), probado con node --test. */
(function (g) {
  "use strict";

  var TOPE = 60, MAX = 2900, ID = /^[A-Za-z0-9_-]{1,60}$/;
  var ESTILO = "Dynamic fantasy battle illustration, wide cinematic action shot, hand-painted digital art, dark fantasy mood, dramatic rim light, sense of motion and impact, clear silhouettes. No gore, no blood, no dismemberment. No words, letters, numbers, frames or interface. Landscape 16:9.";

  function arr(v) { return Array.isArray(v) ? v : []; }
  function txt(v, n) { return typeof v === "string" ? v.slice(0, n || 400) : ""; }
  function esId(v) { return typeof v === "string" && ID.test(v); }
  function num(v) { v = typeof v === "number" ? v : parseFloat(v); return isFinite(v) ? v : 0; }
  function plano(s) { return String(s == null ? "" : s).toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, ""); }
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return "&#" + c.charCodeAt(0) + ";"; }); }

  /* "" sin combate, "escena" o "mapa". La elección viaja con el combate, y así la siguen todas las pantallas. */
  function vista(C) {
    if (!C || !arr(C.list).length || !(C.round > 0)) return "";
    if (C.vista !== "mapa") return "escena";
    return C.over ? "" : "mapa"; /* terminado y visto el desenlace, ya no hay nada que alternar */
  }

  /* Lo que se ve en la tele: la vista del máster, salvo que allí se haya pedido otra. loc: { de, cid, v }. */
  function elige(v, cid, loc) { return v && loc && loc.de === v && loc.cid === cid ? loc.v : v; }
  /* La ilustración de fondo: la de este combate o, a falta de ella, la última contra alguno de los mismos rivales. */
  function fondo(arte, art, foes) {
    if (art) return art;
    var F = arr(foes).map(plano), L = arr(arte).filter(function (a) { return arr(a.foes).some(function (f) { return F.indexOf(plano(f)) >= 0; }); });
    return L.length ? L[L.length - 1].id : "";
  }

  /* ---------- combates que la IA narra sin dar la orden ---------- */
  var ABRE = /\b(tirad|tiren|tira|tiramos) (por )?(la |vuestra )?iniciativa\b|\b(comienza|empieza|estalla|arranca) (el combate|la pelea|la batalla|la lucha)\b|\bse (abalanzan?|lanzan?|arrojan?) (sobre|contra) (vosotros|el grupo)\b|\bos atacan?\b/;
  var DUDA = /\b(si|no|aun|todavia|antes de que|podria|podrian|cuando|casi)\b|\?/;
  var CIFRA = { un: 1, una: 1, uno: 1, dos: 2, tres: 3, cuatro: 4, cinco: 5, seis: 6, siete: 7, ocho: 8 };

  function cuantos(t, i) {
    var m = /([a-z]+|\d+) $/.exec(t.slice(0, i));
    if (!m) return 1;
    return Math.max(1, Math.min(12, CIFRA[m[1]] || parseInt(m[1], 10) || 1));
  }
  /* null si no parece una pelea; si lo parece, las criaturas de la lista que se nombran: [{ n, q }]. */
  function sospecha(texto, nombres) {
    if (typeof texto !== "string" || /\[COMBATE/i.test(texto)) return null;
    var frases = plano(texto).split(/(?<=[.!?\n])/);
    if (!frases.some(function (f) { return ABRE.test(f) && !DUDA.test(f); })) return null;
    var t = plano(texto), L = [];
    function busca(n, clave) {
      var m = new RegExp("\\b" + clave.replace(/[^a-z0-9 ]/g, "").split(" ").join("(?:s|es)? ") + "(?:s|es)?\\b").exec(t);
      if (!m) return;
      L = L.concat([{ n: n, q: cuantos(t, m.index), i: m.index }]);
      t = t.slice(0, m.index) + m[0].replace(/./g, "#") + t.slice(m.index + m[0].length);
    }
    var N = arr(nombres).filter(function (n) { return plano(n).length > 2; }).sort(function (a, b) { return b.length - a.length; });
    N.forEach(function (n) { busca(n, plano(n)); });
    N.forEach(function (n) { var p = plano(n).split(" "); if (p.length > 1 && p[0].length > 3) busca(n, p[0]); });
    return L.sort(function (a, b) { return a.i - b.i; }).slice(0, 4).map(function (x) { return { n: x.n, q: x.q }; });
  }

  /* ---------- la ilustración ---------- */
  function momento(e, a, b) {
    if (!e || !a || !b) return "";
    if (e.k === "heal") return a + " heals " + b + " in the middle of the fight";
    if (e.sp) return a + " casts " + e.sp + " at " + b;
    return a + (e.k === "crit" ? " lands a devastating blow on " : e.k === "miss" ? " attacks and narrowly misses " : " strikes ") + b;
  }
  /* o: { rivales: [{n, q, d}], grupo: [texto], lugar, momento, ref, limites } */
  function encargo(o) {
    var R = arr(o.rivales).slice(0, 5).map(function (r) { return r.q + " x " + txt(r.n, 60) + (r.d ? " (" + txt(r.d, 220) + ")" : ""); });
    return [ESTILO, "Enemies, prominent in the foreground: " + R.join("; ") + ".",
      o.ref ? "The main enemy must look like the creature in the reference image: same body, colors and gear." : "",
      arr(o.grupo).length ? "Facing them, the adventurers: " + arr(o.grupo).slice(0, 6).map(function (x) { return txt(x, 120); }).join("; ") + "." : "",
      o.momento ? "Moment: " + txt(o.momento, 240) + "." : "Moment: both sides clash.",
      o.lugar ? "Setting: " + txt(o.lugar, 500) + "." : "", o.limites ? "Do not show: " + txt(o.limites, 200) + "." : ""].filter(Boolean).join(" ").slice(0, MAX);
  }
  function limpia(L) {
    return arr(L).filter(function (x) { return x && esId(x.id); }).map(function (x) {
      return { id: x.id, t: num(x.t), cid: esId(x.cid) ? x.cid : "", titulo: txt(x.titulo, 120), lugar: txt(x.lugar, 120), n: num(x.n),
        foes: arr(x.foes).filter(function (f) { return typeof f === "string"; }).slice(0, 8).map(function (f) { return f.slice(0, 60); }) };
    }).slice(-TOPE);
  }

  /* Cada ilustración, a la escena del libro donde está su combate: la que nombra a sus rivales y cae más cerca del turno
     en que se jugó (n). secs: [{ x, cmb, hasta }], donde hasta es el último turno que cubre. */
  function reparte(arte, secs) {
    var S = arr(secs), out = S.map(function () { return []; }), resto = [], fin = S.length ? num(S[S.length - 1].hasta) : 0;
    function lejos(i, n) {
      var ini = i ? num(S[i - 1].hasta) : 0, h = num(S[i].hasta);
      return n > ini && n <= h ? 0 : n <= ini ? ini - n + 1 : n - h;
    }
    arr(arte).forEach(function (a) {
      var F = arr(a.foes).map(plano), I = S.map(function (s, i) { return i; }).filter(function (i) {
        var t = plano(arr(S[i].cmb).join(" ") + " " + (S[i].x || ""));
        return F.some(function (f) { return t.indexOf(f) >= 0; });
      });
      if (!I.length && a.n > 0 && a.n <= fin) I = S.map(function (s, i) { return i; });
      if (!I.length) { resto.push(a); return; }
      out[I.reduce(function (m, i) { return lejos(i, num(a.n)) < lejos(m, num(a.n)) ? i : m; })].push(a);
    });
    return { secs: out, resto: resto };
  }

  /* ---------- la narración en voz: A quien ataca, B quien recibe, W con qué ---------- */
  /* Sin adjetivos que concuerden con A o B (su género no consta) y sin cifras: los PG de los monstruos no se dicen. */
  var FRASES = {
    hit: ["¡A alcanza a BW!", "A encuentra un hueco y golpea a BW.", "B intenta cubrirse, pero A llega antes y golpeaW.", "A aciertaW y B retrocede.", "¡Impacto! A hiere a BW."],
    crit: ["¡Golpe demoledor! A descarga toda su fuerza contra BW.", "¡A ve el punto débil y lo aprovecha! B se tambalea.", "¡Directo! A destroza la defensa de B."],
    miss: ["A atacaW, pero B lo esquiva en el último instante.", "¡Falla! El ataque de A pasa rozando a B.", "B detiene el golpe de A y aguanta la posición.", "A se lanza contra BW y solo corta el aire."],
    down: ["¡A golpeaW y B se desploma!", "A remataW. B cae al suelo.", "¡Se acabó! B cae ante A."],
    spHit: ["A pronuncia las palabras de S y la magia alcanza a B.", "¡S! El conjuro de A golpea de lleno a B.", "El aire se enciende: A lanza S y B lo recibe."],
    spMiss: ["A lanza S, pero la magia se pierde junto a B.", "S brota de las manos de A y B se aparta a tiempo."],
    spDown: ["A lanza S y B se desploma bajo la magia.", "¡S! El conjuro de A derriba a B."],
    heal: ["A cura a B, que recupera el aliento.", "Las manos de A cierran las heridas de B."],
    healYo: ["B respira hondo y recobra fuerzas.", "B se recompone y vuelve a la pelea."],
    solo: ["B sufre y aprieta los dientes.", "B acusa el daño."], soloDown: ["B no aguanta más y se desploma."]
  };
  var MAL = ["Apenas se sostiene en pie.", "Un golpe más y caerá.", "Le flaquean las piernas."];
  function una(L, s) { return L[Math.abs(Math.round(num(s))) % L.length]; }
  function narra(e, q) {
    if (!e || !q || !q.b) return "";
    var yo = !q.a || q.a === q.b, baja = !!e.down, k = e.k === "heal" ? (yo ? "healYo" : "heal") : yo ? (baja ? "soloDown" : "solo") :
      e.sp ? (baja ? "spDown" : e.k === "miss" ? "spMiss" : "spHit") : baja ? "down" : FRASES[e.k] ? e.k : "hit";
    var V = { A: txt(q.a, 60), B: txt(q.b, 60), S: txt(e.sp, 60), W: q.arma && !e.sp ? " con " + txt(q.arma, 60) : "" };
    var t = una(FRASES[k], e.s).replace(/\b[ABS](?=\b|W)|W/g, function (c) { return V[c]; });
    if (!baja && k !== "heal" && k !== "healYo" && e.k !== "miss" && e.mx > 0 && e.h1 > 0 && e.h1 / e.mx <= 0.25) t += " " + una(MAL, e.s);
    return t;
  }
  function llama(n, s) { return n ? una(["N, te toca. ¿Qué haces?", "Turno de N.", "N, es tu momento.", "Todas las miradas van a N. ¿Qué haces?"], s).replace("N", function () { return txt(n, 60); }) : ""; }
  function desenlace(o, s) {
    return o === "win" ? una(["Cae el último enemigo. ¡Victoria!", "El ruido del combate se apaga. ¡Habéis vencido!"], s) : o ? una(["El grupo ha caído. Se hace el silencio.", "No queda nadie en pie. La oscuridad se cierra sobre vosotros."], s) : "";
  }

  /* El registro del tablero, contado: fuera las ayudas y los pasos, y de cada golpe, lo que pasó y no la cuenta de los dados.
     Si no cabe todo, se quedan las caídas, los críticos, los conjuros y lo demás que cambia la pelea, en su orden. */
  var SOBRA = /↳|^—|^Pronóstico|Pulsa «|no llega a nadie|avanza [\d,]+ m|se mueve [\d,]+ m|Pueden subir de nivel|no ve a |no tiene espacios|no llega cuerpo a cuerpo|pasa su turno/;
  var PESA = /\bcaen?\b|crítico|[Mm]uere|muerte|rinde|huye|lanza|cura|furia|concentración|Victoria|Derrota|[Oo]bjetivo|Aparece/;
  function cronica(log, max) {
    max = max > 0 ? max : 24;
    var L = arr(log).filter(function (l) { return typeof l === "string" && l.trim() && !SOBRA.test(l.trim()); }).map(function (l) {
      return l.trim().replace(/ Se tira iniciativa\.$/, "").replace(/\. Tira [^.]*?contra C[AD] \d+: /g, ": ").replace(/ \([\dd+−\- ]+\)/g, "").replace(/ (Le quedan|Queda con) \d+( PG)?\./g, "").slice(0, 260);
    });
    if (L.length <= max) return L;
    var fin = L.length - 1, I = L.map(function (l, i) { return i; }), P = I.filter(function (i) { return i === fin || PESA.test(L[i]); });
    if (P.length > max) P = P.slice(0, Math.floor(max / 3)).concat(P.slice(-(max - Math.floor(max / 3))));
    var quedan = max - P.length, otros = I.filter(function (i) { return P.indexOf(i) < 0; }).sort(function (a, b) { return (/falla/.test(L[a]) ? 1 : 0) - (/falla/.test(L[b]) ? 1 : 0) || a - b; }).slice(0, Math.max(0, quedan));
    return P.concat(otros).sort(function (a, b) { return a - b; }).map(function (i) { return L[i]; });
  }
  function esResultado(t) { return /^El combate (ha terminado con la (victoria|derrota) del grupo|se interrumpe sin terminar) tras /.test(txt(t, 200)); }
  /* Lo que se le pide al motor cuando el último mensaje es el resultado de un combate. */
  var REGLA = "RESULTADO DE COMBATE: el último mensaje es lo que ha pasado en el tablero, y son hechos. Empieza contando el desenlace en tres o cuatro frases con al menos dos momentos concretos de su crónica (quién derribó a quién, un crítico, un conjuro, una caída) y nombra a los heridos, los caídos, los que huyeron o se rindieron y el botín que consten. Después sigue la historia con las consecuencias de ese resultado. No cambies quién vive, muere, huye o se rinde, no digas cifras de tiradas ni de puntos de golpe, y no vuelvas a abrir este combate.";

  /* Lo que la historia sabe de un combate al cerrarlo. o: { over, ronda, lista: [{ n, pc, hp, max, huyo, muerto }], log } */
  function resultado(o) {
    if (!o || !(o.ronda > 0)) return "";
    var L = arr(o.lista), R = L.filter(function (c) { return !c.pc; }), G = L.filter(function (c) { return c.pc; });
    function di(t, F) { return F.length ? t + ": " + F.map(function (c) { return txt(c.n, 60); }).join(", ") + "." : ""; }
    function est(c) { return c.huyo === "rinde" ? "rinde" : c.huyo ? "huye" : c.hp > 0 ? "pie" : "cae"; }
    function de(F, k) { return F.filter(function (c) { return est(c) === k; }); }
    var caidos = de(G, "cae"), H = cronica(o.log);
    return [(o.over === "win" ? "El combate ha terminado con la victoria del grupo" : o.over ? "El combate ha terminado con la derrota del grupo" : "El combate se interrumpe sin terminar") + " tras " + (o.ronda === 1 ? "1 ronda" : o.ronda + " rondas") + ".",
      di("Enemigos derrotados", de(R, "cae")), di("Enemigos que huyeron", de(R, "huye")), di("Enemigos que se rindieron", de(R, "rinde")), di("Enemigos que siguen en pie", de(R, "pie")),
      di("Del grupo siguen en pie", de(G, "pie").filter(function (c) { return !(c.max > 0 && c.hp / c.max <= 0.5); })), di("Con heridas serias", de(G, "pie").filter(function (c) { return c.max > 0 && c.hp / c.max <= 0.5; })),
      di("Inconscientes", caidos.filter(function (c) { return !c.muerto; })), di("Muertos", caidos.filter(function (c) { return c.muerto; })),
      H.length ? "Crónica: " + H.join(" ") : ""].filter(Boolean).join(" ");
  }

  /* ---------- marcas sobre el plano ---------- */
  var CLASE = { hit: 1, crit: 1, miss: 1, heal: 1, dmg: 1 };
  function metros(d) { return String(Math.round(d * 10) / 10).replace(".", ",") + " m"; }
  /* e: golpe { k, n, d: metros, sp }. o: { a, b: centros, c: lado de la casilla, fs: letra, pasado: ms desde que empezó }.
     Sin pasado, el dibujo sale quieto. */
  function efecto(e, o) {
    if (!e || !o || !o.a || !o.b) return "";
    var k = CLASE[e.k] ? e.k : "dmg", a = o.a, b = o.b, c = num(o.c), fs = num(o.fs) || 12, dx = num(b.x) - num(a.x), dy = num(b.y) - num(a.y), L = Math.sqrt(dx * dx + dy * dy);
    var viva = typeof o.pasado === "number", n = Math.abs(num(e.n)), d = num(e.d);
    var r = k === "miss" ? "Falla" : k === "heal" ? "+" + n : n ? (k === "crit" ? "¡Crítico! " : "") + "−" + n : k === "crit" ? "¡Crítico!" : "";
    var h = '<g class="pe k-' + k + (e.sp ? " sp" : "") + (viva ? " nueva" : "") + '"' + (viva ? ' style="--pe-t:-' + Math.round(Math.max(0, o.pasado)) + "ms;--pe-x:" + dx + "px;--pe-y:" + dy + 'px"' : "") + ">";
    if (L > 1) h += '<line class="pe-l" x1="' + num(a.x) + '" y1="' + num(a.y) + '" x2="' + num(b.x) + '" y2="' + num(b.y) + '"/><circle class="pe-p" cx="' + num(a.x) + '" cy="' + num(a.y) + '" r="' + c * 0.14 + '"/>';
    h += '<circle class="pe-o" cx="' + num(b.x) + '" cy="' + num(b.y) + '" r="' + c * 0.5 + '"/>';
    if (d > 0 && L > 1) h += '<text class="pe-d" font-size="' + fs + '" x="' + (num(a.x) + dx / 2) + '" y="' + (num(a.y) + dy / 2 - fs * 0.5) + '">' + esc(metros(d)) + "</text>";
    if (r) h += '<text class="pe-r" font-size="' + fs * 1.5 + '" x="' + num(b.x) + '" y="' + (num(b.y) - c * 0.6) + '">' + esc(r) + "</text>";
    return h + "</g>";
  }

  g.PELEA = { vista: vista, elige: elige, fondo: fondo, sospecha: sospecha, momento: momento, encargo: encargo, limpia: limpia, reparte: reparte, narra: narra, llama: llama, desenlace: desenlace, cronica: cronica, esResultado: esResultado, REGLA: REGLA, resultado: resultado, efecto: efecto, metros: metros };
})(typeof window !== "undefined" ? window : globalThis);
