/* Crónicas D&D: el guion de la partida de práctica del jugador. Aquí van los textos, el mapa y lo que pide cada paso;
   practica.js los pone en marcha contestando como lo haría el servidor de la mesa. No interviene ninguna IA.
   Sin dependencias y sin tocar la página: script normal (window.PRACTICAG), probado con node --test. */
(function (g) {
  "use strict";
  var LUGAR = g.EJEMPLO.LUGARES[0], CASILLA = g.EJEMPLO.CASILLA;

  /* tab: la pestaña donde se hace; boton: el paso se da por hecho con un botón, porque mirar no deja rastro */
  var PASOS = [
    { t: "Contesta al máster", tab: "chat", x: "Abre «Chat», lee la escena y escribe qué hace Tobías. Por ejemplo: Alumbro la barca con el farol." },
    { t: "Haz la tirada que te piden", tab: "chat", x: "El máster te pide una tirada de Percepción. Pulsa el botón «Tirar» del aviso." },
    { t: "Mueve tu figura", tab: "tablero", x: "Abre «Tablero». Toca tu figura, la del borde dorado, y después una casilla de tablas cerca de la barca." },
    { t: "Ataca", tab: "tablero", x: "Te toca. En «Tablero», elige una rata y pulsa «Tirar ataque».", danio: "Le has dado. Pulsa «Tirar el daño»." },
    { t: "Usa algo tuyo", tab: "pj", x: "La rata te ha mordido. Abre «Personaje» y luego «Mochila» para gastar la poción de curación. También vale lanzar un conjuro desde «Qué sabe»." },
    { t: "Mira tu ficha", tab: "pj", x: "En «Personaje», la vista «Ficha» tiene tu clase de armadura y tus características, y «Tirar» lanza cualquier habilidad.", boton: true }
  ];

  var DICE = {
    escena: [
      "La niebla llega al muelle de Brumaverde antes que vosotros. Al final de las tablas, una barca vacía golpea los postes, despacio. La alcaldesa Yeva Torrent levanta el farol. \"Es la barca del pescador que falta\", dice. \"Ha vuelto sola.\"",
      "Tobías, ¿qué haces?"
    ],
    trasChat: ["La alcaldesa asiente y te sigue con el farol. Las tablas crujen bajo vuestros pies.", "Algo rasca la madera, muy cerca. Tira Percepción, Tobías."],
    sira: "Sira va detrás de Tobías con la daga en la mano. Esa barca no me gusta.",
    oye: "Lo oyes con claridad: son uñas, y vienen de debajo de la barca.",
    noOye: "Oyes el agua y poco más. Es Sira quien te tira de la manga y señala la barca.",
    mapa: "He puesto el mapa en «Tablero». Acércate a la barca.",
    combate: "Dos ratas gigantes saltan de la barca y os enseñan los dientes. Empieza el combate y Tobías va primero.",
    impacta: "Le das. Tira el daño.",
    critico: "¡Crítico! Tira el daño, que va con el doble de dados.",
    falla: "La rata se aparta a tiempo. Sira la acorrala contra los cajones y vuelve a tocarte.",
    resbala: "La rata resbala en las tablas mojadas y el golpe entra. Tira el daño.",
    cae: "La rata cae al agua y no vuelve a salir.",
    rematan: "La rata queda malherida y Sira la remata.",
    muerde: "La otra rata te muerde en la pierna: ",
    respira: "Sira se pone delante y la entretiene. Es buen momento para gastar algo tuyo.",
    cura: "La poción sabe a hierro y a menta. Recuperas ",
    hechizo: "Lo que has hecho espanta a la rata, que se queda sin salida.",
    fin: "La última rata salta al agua. En el fondo de la barca queda un cabo cortado a cuchillo.",
    ficha: "Aquí para la escena. Antes de irte, mira tu ficha.",
    adios: "Ya has hecho lo que se hace en una sesión: hablar, tirar, moverte y gastar lo que llevas. En tu mesa, el resto lo decidís vosotros.",
    otra: ["Apuntado. Sigue la pista de arriba y ahora volvemos a eso.", "En tu mesa el máster te respondería a eso. Aquí sigo un guion: mira la pista de arriba.", "Buena idea para la partida de verdad. De momento, sigue la pista de arriba."]
  };

  function casilla(x, y) { return Number.isInteger(x) && Number.isInteger(y) && x >= 0 && y >= 0 ? (LUGAR.plano[y] || "").charAt(x) : ""; }
  function pisable(x, y) { var c = casilla(x, y); return !!c && c !== "#" && c !== "~"; }

  g.PRACTICAG = {
    PASOS: PASOS, DICE: DICE, pisable: pisable,
    TITULO: "Partida de práctica",
    PRUEBA: { que: "Percepción", why: "oír qué rasca la madera", cd: 12 },
    POCION: { n: "Poción de curación", c: 2, u: "Recuperas 2d4+2 puntos de golpe" },
    MAPA: { n: LUGAR.t, u: LUGAR.img, w: LUGAR.plano[0].length * CASILLA, h: LUGAR.plano.length * CASILLA, c: CASILLA },
    SITIO: { yo: [9, 7], sira: [9, 8] },
    RATAS: [{ i: "rata1", n: "Rata gigante 1", x: 16, y: 6 }, { i: "rata2", n: "Rata gigante 2", x: 16, y: 9 }],
    CA_RATA: 13, PG_RATA: 7, MORDISCO: 4
  };
})(typeof window !== "undefined" ? window : globalThis);
