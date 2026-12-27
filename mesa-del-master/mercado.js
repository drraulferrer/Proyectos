/* Crónicas D&D: el dinero y las tiendas dentro de la historia. tienda.js sabe qué se vende y a cuánto; aquí se decide cuándo.
   - El máster IA abre y cierra la tienda de la escena con una marca y reparte las monedas que gana el grupo con otra.
   - El generador prevé en cada capítulo una tienda para la pausa y maneras de ganar dinero.
   - Cada personaje parte con dinero según su clase, su trasfondo o su oficio.
   No toca la página ni modifica lo que recibe: devuelve mochilas nuevas. Script normal (window.MERCADO), probado con node --test.
   Necesita tienda.js; con dotacion.js usa además el oro inicial de la SRD. */
(function (g) {
  "use strict";
  var T = g.TIENDA, LIM = { mon: 400, marcas: 4 }, VARIAS = /\s*\/\/\s*/;

  /* Cómo puede llamar la IA a cada tienda, sin tildes. El orden importa: «tienda» a secas es la general. */
  var TIPOS = [["armeria", /armer|herrer|forja|arma|armadur/], ["botica", /botic|alquim|herbol|herborist|pocion|apotec/], ["templo", /templo|capilla|santuario|iglesia|monasterio/], ["libreria", /librer|escriban|pergamin|cartograf/],
    ["establo", /establo|caballeriza|cuadra|montura/], ["posada", /posada|taberna|meson|venta$/], ["astillero", /astillero|naviera|barco/], ["gremio", /gremio|contratacion|mercenari/], ["taller", /taller|artesan|instrument/],
    ["todo", /mercado|feria|bazar|zoco|^todo/], ["general", /general|tienda|colmado|almacen|ultramarinos|mercader|buhoner|aventurer/]];
  var NADA = /^(no( hay| tiene)?|ningun[ao]?|nada|sin tienda|vaci[ao]|-)?[.\s]*$/, CIERRA = /^(cerrar|cierra|cerrad[ao]|fin|salir)[.\s]*$/, TODOS = /^(el )?(grupo|todos|todas|cada uno|equipo|)$/;
  var UNIDAD = [["ppt|platino", 1000], ["po|oro", 100], ["pe|electro", 50], ["pp|plata", 10], ["pc|cobre", 1]];

  function flat(v) { return String(v == null ? "" : v).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim(); }
  function txt(v, n) { return typeof v === "string" ? v.replace(/[\u0000-\u001f<>]+/g, " ").replace(/ +/g, " ").trim().slice(0, n).trim() : ""; }
  function lista(v) { return Array.isArray(v) ? v : []; }
  function tipo(t) { t = flat(t); return (TIPOS.filter(function (x) { return x[1].test(t); })[0] || [""])[0]; }
  function poblacion(t) { t = flat(t); return /ciudad|urbe|capital/.test(t) ? "ciudad" : /aldea|caserio|granja|campament|camino/.test(t) ? "aldea" : "pueblo"; }
  function tamano(t) { return /ciudad|urbe|capital|pueblo|villa|aldea|caserio|campament/.test(flat(t)); }

  /* «12 po y 5 pp», «30 monedas de oro», «1.500 pc» → piezas de cobre; 0 si no hay una cantidad clara. */
  function pc(t) {
    t = flat(t).replace(/(\d)[.\u00a0 ](?=\d{3}(?!\d))/g, "$1").replace(/(monedas|piezas) de /g, "");
    if (/[-−]\s*\d/.test(t)) return 0;
    return UNIDAD.reduce(function (s, u) { var m = new RegExp("(\\d{1,9})\\s*(?:" + u[0] + ")\\b").exec(t); return s + (m ? +m[1] * u[1] : 0); }, 0);
  }

  /* «Mapa de la mina (3 po): marca la galería inundada; Llave de repuesto (8 pp)» */
  function propios(t) {
    return String(t || "").split(";").map(function (x) { var m = /^\s*([^(]+?)\s*\(([^)]*)\)\s*[:,.]?\s*(.*)$/.exec(x), p = m ? pc(m[2]) : 0; return p ? { n: m[1], p: p, u: m[3].replace(/\.$/, "") } : null; }).filter(Boolean);
  }
  /* «tipo | población | nombre | artículos propios», como lo escribe la IA o se edita en el capítulo. Un tipo desconocido es el nombre de la tienda. */
  function tienda(t) {
    if (typeof t !== "string") return null;
    return T.dePuestos(t.split(VARIAS).map(una).filter(Boolean));
  }
  function una(t) {
    if (typeof t !== "string" || NADA.test(flat(t))) return null;
    var P = t.split("|").map(function (x) { return x.trim(); }), k = tipo(P[0]), sinTam = P.length > 1 && !tamano(P[1]) && !P[2];
    return T.estado({ k: k || "general", t: poblacion(sinTam ? "" : P[1]), n: txt(P[2] || (sinTam ? P[1] : "") || (k ? "" : P[0]), 60), x: propios(P[3]) });
  }
  /* Varias tiendas se escriben seguidas, separadas por « // ». */
  function texto(v) { return T.puestos(v).map(textoDe).join(" // "); }
  function textoDe(e) {
    var L = [T.TIENDAS.filter(function (x) { return x.k === e.k; })[0].c, e.t, e.n].concat(e.x ? [e.x.map(function (a) { return a.n + " (" + T.precio(a.p) + ")" + (a.u ? ": " + a.u : ""); }).join("; ")] : []);
    return L.join(" | ").replace(/[ |]+$/, "");
  }

  /* Lo mismo dicho para leerlo: «La Rueca, tienda general, en una aldea. También vende: Plano de la mina (3 po)…» */
  function cuenta(v) { var P = T.puestos(v); return (P.length > 1 ? "Varias tiendas, a elegir. " : "") + P.map(cuentaDe).join(" "); }
  function cuentaDe(e) { return nombra(e) + "." + (e.x ? " También vende: " + e.x.map(function (a) { return a.n + " (" + T.precio(a.p) + ")" + (a.u ? ", " + a.u : ""); }).join("; ") + "." : ""); }

  /* ---- las marcas del máster IA ---- */
  function trozos(t, k) { var re = new RegExp("\\[" + k + ":\\s*([^\\]]*)\\]", "gi"), m, L = []; t = String(t == null ? "" : t); while ((m = re.exec(t))) L.push(m[1]); return L; }
  function lee(t) {
    var L = trozos(t, "TIENDA").filter(function (x) { return x.trim(); }), A = L.filter(function (x) { return !CIERRA.test(flat(x)); });
    /* Una marca abre una tienda; varias en la misma respuesta, todas a la vez, y manda la población de la primera. */
    return { abre: T.dePuestos(A.map(una).filter(Boolean)), cierra: L.length > 0 && !A.length };
  }
  /* La tienda que abre la IA hereda de la prevista en el capítulo el nombre, la población y los artículos propios que no haya dicho. */
  function completa(e, plan) {
    var Q = T.puestos(plan), P = T.puestos(e);
    if (!P.length || !Q.length) return e;
    return T.dePuestos(P.map(function (a) {
      var p = Q.filter(function (q) { return q.k === a.k && !(a.n && q.n && flat(a.n) !== flat(q.n)); })[0];
      return p ? { k: a.k, t: a.n ? a.t : p.t, n: a.n || p.n, x: a.x || p.x } : a;
    }));
  }
  function monedas(t) {
    return trozos(t, "MONEDAS").slice(0, LIM.marcas).map(function (x) {
      var P = x.split("|"), a = P.length > 1 ? P[0].trim() : "";
      return { a: TODOS.test(flat(a)) ? "" : txt(a, 60), pc: pc(P[P.length - 1]) };
    }).filter(function (o) { return o.pc > 0; });
  }
  /* Lo más que se lleva un personaje de una vez, en pc: una cifra disparatada de la IA no rompe los precios de la partida. */
  function tope(nivel) { return nivel >= 17 ? 5000000 : nivel >= 11 ? 1000000 : nivel >= 5 ? 100000 : 10000; }
  function nivel(p) { return Math.max(1, Math.min(20, parseInt(p && p.level, 10) || 1)); }

  function mete(mochila, n) { return T.ingresa(mochila, n); }
  /* L: lo que devuelve monedas(). Lo del grupo se reparte a partes iguales y las piezas que sobran van a los primeros. busca(nombre) → personaje. */
  function paga(P, L, busca) {
    P = lista(P);
    var suma = {};
    lista(L).forEach(function (o) {
      var quien = o.a ? [busca(o.a)].filter(Boolean) : P, c = quien.length ? Math.floor(o.pc / quien.length) : 0, r = quien.length ? o.pc % quien.length : 0;
      quien.forEach(function (p, i) { suma[p.id] = Math.min(tope(nivel(p)), (suma[p.id] || 0) + c + (i < r ? 1 : 0)); });
    });
    return P.filter(function (p) { return suma[p.id] > 0; }).map(function (p) { return { id: p.id, name: p.name || "Sin nombre", pc: suma[p.id], mochila: mete(p.mochila, suma[p.id]) }; });
  }

  /* ---- el dinero con el que se parte ----
     Con clase, el oro de su equipo inicial en la SRD; el trasfondo que no está en ella y el oficio de quien no tiene clase usan esta escala, que es
     de este proyecto. En po. Los oficios de oficios.js empiezan por un verbo, así que se miran las palabras y no la profesión. */
  var ESCALA = [[25, /noble|aristocr|mercader|comerci|especias|joyer|banquer|armador/], [5, /ermita|huerfan|mendig|pastor|rebano|campes|granj|labra|jornal|descarga|recoge|busca|limpia|pesca|baja comida|recados|lena|carbon/],
    [15, /artesan|gremi|herrer|hierra|forja|cerradur|medic|remedios|copia|escrib|erudit|sabi|acolit|soldad|guardia|marin|criminal|charlat|artist|guia|explorad|arregla|repara|cose|tine|talla|molino|cuenta/]], SUELTO = 10;
  function escala(t) { t = flat(t); return (ESCALA.filter(function (e) { return e[1].test(t); })[0] || [SUELTO])[0] * 100; }
  function deEquipo(cls, bg) { return g.DOTACION ? T.bolsa(g.DOTACION.equipo(String(cls || ""), String(bg || ""))) : 0; }
  /* SRD 5.2.1, «Equipo inicial a niveles superiores»: dinero que se suma al equipo normal. */
  function porNivel(n, azar) {
    var d = Math.floor((azar || Math.random)() * 10) + 1;
    return n >= 17 ? 2000000 + d * 25000 : n >= 11 ? 500000 + d * 25000 : n >= 5 ? 50000 + d * 2500 : 0;
  }
  function base(p, azar) {
    p = p || {};
    var clase = deEquipo(p.cls, ""), con = deEquipo(p.cls, p.bg), of = p.corr && p.corr.of;
    var x = con > clase ? con : clase + (clase && !p.bg && !of ? 0 : escala([p.bg, of].filter(Boolean).join(" ")));
    return { pc: x + porNivel(nivel(p), azar) };
  }
  /* Al empezar la historia: a quien no trae monedas, las suyas; a quien trae justo las del asistente, solo lo que añade su nivel; al resto, nada.
     Quien ya las recibió lleva p.din. */
  function reparto(P, azar) {
    return lista(P).filter(function (p) { return p && !p.din; }).map(function (p) {
      var lleva = T.bolsa(p.mochila), n = !lleva ? base(p, azar).pc : lleva === deEquipo(p.cls, p.bg) ? porNivel(nivel(p), azar) : 0;
      return { id: p.id, name: p.name || "Sin nombre", pc: n, mochila: n ? mete(p.mochila, n) : lista(p.mochila) };
    });
  }

  /* ---- el generador ---- */
  var FORMA_CAP = '"tienda":"","monedas":""';
  function encargo(o) {
    return "Dinero y tiendas. Los personajes llevan monedas y las gastan. En «monedas» de cada capítulo di, en una o dos frases, cómo puede ganar dinero el grupo y cuánto (un encargo pagado, una recompensa, un botín, un trabajo de una tarde, algo que se pueda vender), con cantidades modestas para su nivel y al menos una manera que no sea pelear. En «recompensa» de las misiones que pague alguien, pon también la cantidad. " +
      "En «tienda», pon una donde el capítulo tenga una pausa en un sitio habitado, y déjalo vacío en los demás: no la metas donde rompa la tensión. Se escribe en una línea con esta forma: tipo | población | nombre | artículos propios. El tipo es uno de estos: general, armería, taller, botica, templo, librería, establo, posada, astillero, gremio o mercado. La población es aldea, pueblo o ciudad. " +
      "Donde haya varias a mano (un mercado, una plaza, una calle de comercios), pon de dos a cuatro de tipos distintos separadas por « // », para que el grupo elija dónde entra: «herrería | pueblo | La Forja // botica | pueblo | El Mortero». " +
      "El equipo corriente ya lo tiene cada tienda con su precio, así que no lo enumeres. En «artículos propios» pon entre uno y tres que solo se vendan ahí y sirvan en esta historia (un plano, una llave, una carta, ropa para pasar por otra persona), con su precio y para qué valen, separados por punto y coma: «Plano de la mina vieja (3 po): marca la galería inundada; Llave de repuesto (8 pp): abre la verja del pozo». " +
      "Ninguno es mágico ni imprescindible: quien no lo compre tiene otra manera de seguir. El tendero sabe algo o quiere algo que enlaza con la trama. " +
      (o && o.inicio ? "En el capítulo 1 pon siempre una tienda, para que el grupo se equipe antes de partir; que lo que vende dé una idea de lo que le espera. " : "");
  }
  function leerCapitulo(x) {
    var o = {}, td = tienda(x && x.tienda), mon = txt(x && x.monedas, LIM.mon);
    if (td) o.td = td;
    if (mon && !NADA.test(flat(mon))) o.mon = mon;
    return o;
  }

  /* ---- para el máster IA ---- */
  function nombra(e) { return (T.titulo(e) + ", " + T.lugar(e).charAt(0).toLowerCase() + T.lugar(e).slice(1)); }
  /* inicio: la historia acaba de empezar y todavía no se ha jugado */
  function ctxCapitulo(c, inicio) {
    var e = c ? T.estado(c.td) : null, mon = c ? txt(c.mon, LIM.mon) : "";
    var P = e ? T.puestos(e) : [];
    return (e ? (P.length > 1 ? " [tiendas previstas, a elegir: " + P.map(nombra).join("; ") + "]" : " [tienda prevista: " + nombra(e) + "]") + (inicio ? " [está pensada para equiparse antes de partir: ofrécela en la primera escena]" : "") : "") + (mon ? " [cómo ganar monedas: " + mon + "]" : "");
  }
  function ctxDinero(P) {
    P = lista(P);
    return P.length ? "DINERO DE CADA PERSONAJE: " + P.map(function (p) { var b = T.bolsa(p.mochila); return (p.name || "Sin nombre") + ", " + (b ? T.precio(b) : "sin monedas"); }).join("; ") + "." : "";
  }
  function marcas(n) {
    return "TIENDAS: cuando el grupo llegue a un sitio donde se pueda comprar, sobre todo en la pausa que tenga una tienda prevista, o cuando alguien quiera comprar o vender, ábrela con una línea exactamente así: [TIENDA: tipo | población | nombre]. El tipo es general, armería, taller, botica, templo, librería, establo, posada, astillero, gremio o mercado, y la población, aldea, pueblo o ciudad. " +
      "Si en el sitio hay varias (un mercado, una plaza, una calle de comercios, o las que tenga previstas el capítulo), abre de dos a cuatro de tipos distintos poniendo en la misma respuesta una línea [TIENDA: …] por cada una: los jugadores eligen en cuál entran. " +
      "Los jugadores reciben el aviso «Tienda activa» en su móvil y cada jugador decide si entra. Preséntala como algo que está ahí, sin llevarlos dentro ni frenar a quien prefiera hacer otra cosa. Compran desde el móvil y el panel cobra: no narres compras que no te hayan llegado ni descuentes dinero. No la abras en un combate ni en plena persecución, y no repitas la marca si ya está abierta. Cuando el grupo se vaya, ciérrala con [TIENDA: cerrar].\n\n" +
      "MONEDAS: cuando los personajes ganen dinero (una paga, una recompensa, un botín), escríbelo en la narración y añade una línea exactamente así: [MONEDAS: nombre del personaje | 12 po], o [MONEDAS: grupo | 40 po] para repartir esa cantidad entre todos. Ponla una sola vez, cuando lo cobren y no cuando se lo prometan. El panel lo suma a su mochila. Como mucho, " + T.precio(tope(n || 1)) + " por personaje cada vez, y lo normal es bastante menos.";
  }

  /* ---- lo que se cuenta en el chat ---- */
  function aviso(v) {
    var e = T.estado(v), varias = T.puestos(e).length > 1;
    return e ? "🛒 " + (varias ? "Tiendas abiertas: " + T.nombres(e) + ". " + T.sitio(e) : "Tienda activa: " + T.titulo(e) + ". " + T.lugar(e)) + ". Quien quiera puede entrar desde su móvil; la historia sigue para los demás." : "";
  }
  function dicho(R) { R = lista(R).filter(function (x) { return x.pc > 0; }); return R.length ? "💰 " + R.map(function (x) { return x.name + " recibe " + T.precio(x.pc) + "."; }).join(" ") : ""; }

  g.MERCADO = { tienda: tienda, texto: texto, cuenta: cuenta, lee: lee, completa: completa, monedas: monedas, tope: tope, paga: paga, base: base, reparto: reparto, FORMA_CAP: FORMA_CAP, encargo: encargo, leerCapitulo: leerCapitulo,
    ctxCapitulo: ctxCapitulo, ctxDinero: ctxDinero, marcas: marcas, aviso: aviso, dicho: dicho };
})(typeof window !== "undefined" ? window : globalThis);
