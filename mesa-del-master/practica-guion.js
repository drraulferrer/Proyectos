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
    { t: "Tu turno: muévete", tab: "tablero", x: "En «Tablero», toca tu figura, la del borde dorado, y después una casilla de tablas. En cada turno tienes 9 metros, que son 6 casillas." },
    { t: "Tu turno: haz una acción", tab: "tablero", x: "Tienes una por turno. Lo más corriente es atacar: en «Tablero», elige una rata y pulsa «Tirar ataque». En «Acción» están las demás.", danio: "Le has dado. Pulsa «Tirar el daño»." },
    { t: "Tu acción adicional", tab: "tablero", x: "Solo la tienes si algo te la da, como beber una poción. En «Tablero», abre «Acción adicional», toca «Poción de curación» y pulsa «Abrir la mochila». Allí, «Usar 1»." },
    { t: "Tu reacción", tab: "tablero", x: "La rata huye y tú puedes responder, una vez por ronda. En «Tablero», abre «Reacción», toca «Ataque de oportunidad» y pulsa «Decírselo al máster».", danio: "Le has dado. Pulsa «Tirar el daño»." },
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
    combate: "Dos ratas gigantes saltan de la barca. He puesto el mapa en «Tablero». Empieza el combate.",
    impacta: "Le das. Tira el daño.",
    critico: "¡Crítico! Tira el daño, que va con el doble de dados.",
    falla: "La rata se aparta a tiempo. En tu mesa ahí acabaría tu acción; aquí repite el ataque para ver el daño.",
    resbala: "La rata resbala en las tablas mojadas y el golpe entra. Tira el daño.",
    cae: "La rata cae al agua y no vuelve a salir.",
    rematan: "La rata, malherida, cae al agua y se la lleva la corriente.",
    muerde: "Una rata te muerde en la pierna antes de que Sira la aparte de una patada: ",
    turno: "Te toca, Tobías. En tu turno puedes moverte, hacer una acción y, si algo te la da, una acción adicional. Van en el orden que quieras.",
    movido: "Te has movido. Si te sobran casillas, puedes gastarlas después de actuar.",
    trasAccion: "Esa ha sido tu acción. El turno sigue siendo tuyo.",
    trasAdicional: "Beberla ha sido tu acción adicional: no te quita ni la acción ni el movimiento.",
    acciones: {
      "Correr": "Echas a correr por las tablas: este turno tienes otras seis casillas.",
      "Destrabarse": "Retrocedes sin bajar la guardia. Este turno puedes alejarte de las ratas sin que ninguna te ataque por ello.",
      "Esquivar": "Te cubres y no les quitas ojo. Hasta tu próximo turno, las ratas que veas te atacan con desventaja.",
      "Ayudar": "Distraes a una rata con el farol. Sira tendrá ventaja en su próximo ataque contra ella si la tienes al lado.",
      "Esconderse": "Te agachas tras un cajón, pero el farol de la alcaldesa te delata. Para esconderte necesitas que no te vean.",
      "Preparar": "Dime qué esperas y qué harás. Si pasa antes de tu próximo turno, lo haces con tu reacción.",
      "Buscar": "Te paras a mirar alrededor. No hay más ratas: solo estas dos.",
      "Estudiar": "Recuerdas lo que leíste en el archivo: las ratas gigantes cazan en grupo y, si se quedan solas, huyen.",
      "Influir": "Les das una voz y golpeas las tablas. Una de ellas duda, pero no se marcha.",
      "Utilizar": "Sacas de la bolsa lo que necesitas y lo usas. Eso también es una acción."
    },
    ataque: "Eso es un ataque. En «Tablero», elige una rata y pulsa «Tirar ataque».",
    conjuros: {
      "Proyectil mágico": { x: "Tres dardos salen de tu mano y aciertan sin tirada. La rata cae al agua.", baja: true },
      "Dormir": { x: "La rata da dos pasos torpes y se duerme. Sira la aparta de la pelea.", baja: true },
      "Ola atronadora": { x: "El estruendo barre las tablas y una rata sale despedida al agua.", baja: true },
      "Armadura de mago": { x: "Una luz tenue te envuelve. Mientras dure, cuesta más acertarte." }
    },
    guarda: "Guárdate la reacción. Se usa cuando algo la provoca, y ahora ninguna rata se aleja de ti.",
    noTurno: "Ahora no es tu turno. Lo que puedes gastar es la reacción.",
    espera: "De una en una. Espera a que acabe y me lo dices otra vez.",
    finTurno: "Acaba tu turno. Sira se queda guardándote la espalda.",
    tumba: "Acaba tu turno y le toca a Sira, que tumba a una de las ratas con la daga.",
    huye: "Turno de la rata que queda. Se te echa encima, falla y da media vuelta para huir. Al alejarse de tu lado te da un ataque de oportunidad.",
    oportunidad: "La alcanzas cuando se da la vuelta. En tu mesa tirarías antes el ataque; aquí te lo doy por bueno. Tira el daño.",
    otraReaccion: "Eso gasta tu reacción, y no tendrás otra hasta que empiece tu próximo turno. La rata se escapa entre las tablas.",
    cura: "La poción sabe a hierro y a menta. Recuperas ",
    fin: "El muelle se queda en silencio. En el fondo de la barca hay un cabo cortado a cuchillo.",
    ficha: "Aquí para la escena. Antes de irte, mira tu ficha.",
    adios: "Ya has hecho lo que se hace en una sesión: hablar, tirar, jugar tu turno y gastar lo que llevas. En tu mesa, el resto lo decidís vosotros.",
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
    SITIO: { yo: [9, 7], sira: [8, 7] },
    RATAS: [{ i: "rata1", n: "Rata gigante 1", x: 12, y: 3 }, { i: "rata2", n: "Rata gigante 2", x: 13, y: 5 }],
    TRUCOS_ATAQUE: ["Rayo de escarcha"], CASILLAS: 6,
    CA_RATA: 13, PG_RATA: 7, MORDISCO: 4
  };
})(typeof window !== "undefined" ? window : globalThis);
