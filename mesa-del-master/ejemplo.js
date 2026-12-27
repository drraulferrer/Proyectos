/* Crónicas D&D: la partida de «Jugar ahora». Tres lugares con su mapa, su texto para leer y su combate, y cuatro personajes de
   nivel 1 con la ficha entera. Aquí van los datos y cómo se montan sobre la historia de ejemplo; la página la guarda y abre la mesa.
   Los planos son la fuente de los tableros: servidor/dibuja-tableros.py pinta img/tableros/ a partir de ellos.
   Sin dependencias y sin tocar la página: script normal (window.EJEMPLO), probado con node --test. */
(function (g) {
  "use strict";
  var CASILLA = 70;
  /* # muro · ~ agua (terreno difícil) · o obstáculo que da cobertura · = tablas · . suelo · , hierba o arena */
  var TERRENO = { "#": "w", "~": "d", "o": "c" };

  var LUGARES = [
    { t: "Muelle de Brumaverde", img: "img/tableros/muelle.jpg", hint: "Muelle de madera con barcas amarradas, redes tendidas y una lonja de piedra",
      leer: "La niebla llega antes que el pueblo. Camináis sobre tablas húmedas, entre redes puestas a secar y cajas que huelen a sal. Al final del muelle una barca vacía golpea los postes, despacio, como si alguien llamara. La alcaldesa Yeva Torrent os espera junto a la lonja, con el farol en alto. \"Es la barca del pescador que falta\", dice. \"Ha vuelto sola.\" Entonces algo rasca la madera bajo vuestros pies.",
      enc: [{ n: "Rata gigante", q: 4 }],
      plano: ["..........~~~~~~~~~~~~~~", "######....~~~~~~~~~~~~~~", "#....#....~~~~~~~~~~~~~~", "#....#..==============~~", "#.......======o=======~~", "######..==============~~", "........==============~~", "........==============~~", "........==============~~", "........======o=======~~", "..oo....==============~~", "..o.....==============~~", "........==============~~", "..........~~~~~~~~~~~~~~", ",,........~~~~~~~~~~~~~~", ",,,,......~~~~~~~~~~~~~~"] },
    { t: "El faro viejo", img: "img/tableros/faro.jpg", hint: "Torre redonda de piedra con escalera de caracol, almacén en la planta baja y una trampilla",
      leer: "El faro lleva años sin luz, pero hay barro fresco en el umbral y la puerta no está cerrada. Dentro huele a aceite y a tabaco. Unos hombres cuentan monedas sobre una caja, al pie de la escalera de caracol, y ninguno parece del pueblo. Detrás de ellos, una trampilla abierta deja subir un frío de agua estancada. El que está de pie os ve, suspira y busca la empuñadura.",
      enc: [{ n: "Bandido", q: 3 }, { n: "Matón", q: 1 }],
      plano: [",,,,,,,,,,,,,,######,,,,", ",,,,,,,,,,,,###....###,,", ",,o,,,,,,,,,#........#,,", ",,,,,,,,,,,##........##,", ",,,,,,,,,,,#.......oo.#,", ",,,,,,,,,,##..........##", ",,,,,,,,,,#............#", ",,,,,,,,,,.............#", ",,,,,,,,,,.............#", ",,,,,,,,,,#............#", ",,,,,,,,,,##..........##", ",,o,,,,,,,,#.oo.......#,", ",,oo,,,,,,,##........##,", ",,,,,,,,,,,,#........#,,", ",,,,,,,,,,,,###....###,,", ",,,,,,,,,,,,,,######,,,,"] },
    { t: "Cripta inundada", img: "img/tableros/cripta.jpg", hint: "Cripta con columnas rotas, agua hasta la rodilla, sarcófagos y un altar al fondo",
      leer: "La escalera acaba ante un agua negra y fría que cubre media cripta y llega a la rodilla. Entre las columnas rotas flotan astillas de una barca. Al fondo, sobre el altar, está la campana: verde de algas, inclinada, sin cuerda ni badajo. Y aun así suena, una sola vez, y la notáis en los dientes. Cuando el eco se apaga, los sarcófagos empiezan a abrirse.",
      enc: [{ n: "Esqueleto", q: 3 }, { n: "Zombi", q: 1 }],
      plano: ["########################", "#......~~~~~~~~~~~.....#", "#......~~~~~~~~~~~.....#", "#...#..~~#~~~~#~~~..#..#", "#......~~~~~~~~~~~.....#", "#.....~~~oo~~~~~~~~....#", "#.....~~~~~~~~~~~~~..oo#", "......~~~~~~~~~~~~~..oo#", "......~~~~~~~~~~~~~..oo#", "#.....~~~~~~~~~~~~~..oo#", "#.....~~~oo~~~~~~~~....#", "#......~~~~~~~~~~~.....#", "#...#..~~#~~~~#~~~..#..#", "#......~~~~~~~~~~~.....#", "#......~~~~~~~~~~~.....#", "########################"] }
  ];

  var GRUPO = [
    { nombre: "Brenna", clase: "Guerrero", especie: "Enano", trasfondo: "Soldado", historia: "Sirvió seis años en una guarnición de montaña y lo dejó el día en que le ordenaron cerrar una puerta con gente fuera. Busca un trabajo en el que pueda dormir por las noches." },
    { nombre: "Tobías", clase: "Mago", especie: "Humano", trasfondo: "Erudito", historia: "Copiaba cartas náuticas en un archivo hasta que encontró la misma campana dibujada en tres naufragios distintos. Ha venido a Brumaverde a verla." },
    { nombre: "Sira", clase: "Pícaro", especie: "Elfo", trasfondo: "Criminal", historia: "Pasaba mercancía por la costa y conoce el faro viejo de noche. Le debe un favor al pescador que ha desaparecido, y no le gusta deber." },
    { nombre: "Hermano Odo", clase: "Clérigo", especie: "Mediano", trasfondo: "Acólito", historia: "Bendijo la campana antes de que se hundiera. Desde entonces reza con menos convicción y come con más apetito." }
  ];

  function fichas(guia, tablas) {
    return GRUPO.map(function (p) { return guia.ficha(p, 1, tablas); }).filter(Boolean);
  }

  function terreno(plano) {
    var r = {};
    plano.forEach(function (f, y) { f.split("").forEach(function (c, x) { if (TERRENO[c]) r[x + "," + y] = TERRENO[c]; }); });
    return r;
  }
  function tablero(l, sid, uid) {
    return { id: uid(), name: l.t, desc: l.hint, src: { t: "url", v: l.img }, w: l.plano[0].length * CASILLA, h: l.plano.length * CASILLA,
      cell: CASILLA, ox: 0, oy: 0, tokens: [], fx: [], ter: terreno(l.plano), story: sid };
  }

  /* s: la historia de ejemplo recién hecha. Devuelve otra, en su primer capítulo, y los mapas que hay que guardar. */
  function monta(s, uid) {
    var mapas = LUGARES.map(function (l) { return tablero(l, s.id, uid); });
    var q = (s.quests || []).map(function (x) { return Object.assign({}, x, { st: "abierta" }); });
    return { mapas: mapas, s: Object.assign({}, s, {
      ej: 1, zeroDone: true, mapId: mapas[0].id, quests: q, obj: q[0] ? { q: q[0].id, x: q[0].title } : undefined,
      chapters: s.chapters.map(function (c, i) { return Object.assign({}, c, { st: i ? "pend" : "curso", map: mapas[i] ? mapas[i].id : undefined }); }),
      places: LUGARES.map(function (l, i) { return { id: uid(), title: l.t, note: "", mapHint: l.hint, map: mapas[i].id, read: l.leer, enc: l.enc.map(function (e) { return { n: e.n, q: e.q }; }) }; })
    }) };
  }

  function busca(L) { return (Array.isArray(L) ? L : []).filter(function (s) { return s && s.ej; })[0] || null; }

  g.EJEMPLO = { LUGARES: LUGARES, GRUPO: GRUPO, CASILLA: CASILLA, fichas: fichas, monta: monta, busca: busca };
})(typeof window !== "undefined" ? window : globalThis);
