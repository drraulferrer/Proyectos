// Códice prohibido del modo +18: enfermedades de fantasía y saberes amatorios.
// Enfermedades: inspiradas en la «Lista de ITS» de Wikipedia en español (consulta del 22-dic-2026) y llevadas a la fantasía.
//   Fuera del chiste: el VIH y los demás retrovirus, la sífilis congénita, la meningococemia y la hepatitis C.
// Saberes: ideas del Kama Sutra de Vatsyayana, traducción de 1883 (Project Gutenberg, 27827), contadas sin detalle explícito.
//   Quedan fuera los pasajes sobre chicas jóvenes, los forzados y los golpes. Todo ocurre entre adultos que quieren.
(function (g) {
  "use strict";
  var PUEBLOS = ["Hadas", "Elfos", "Gnomos", "Enanos", "Medianos", "Orcos", "Dracónidos", "Tieflings", "Tritones"];
  // de cada 100 contagios, cuántos salen de cada grupo
  var GRUPOS = [{ n: "Habituales", w: 60 }, { n: "Recientes", w: 25 }, { n: "Ocasionales", w: 15 }];
  // grupo, pueblo, nombre, enfermedad real, efecto (dis, adv, ac o save), por qué pasa, remedio
  var ENF = [
    [0, 0, "Silencio de la reina hada", "Clamidiasis", "adv", "le han salido dos alitas mustias, no lo sabe, y todo el mundo le ve venir", "Rocío de campanilla recogido por alguien que sepa guardar un secreto."],
    [0, 3, "Galería sellada", "Linfogranuloma venéreo", "ac", "se le ha hinchado la ingle como un saco de mineral y anda encogido", "Caldo de la abuela enana, que además pregunta con quién has estado."],
    [0, 2, "Fuga de la caldera", "Gonorrea", "adv", "corre a la letrina en mitad de la guardia", "Una junta nueva, dos oraciones y no volver a esa posada."],
    [0, 3, "Gotera de la mina honda", "Infección gonocócica", "save", "cada gota le arranca una maldición y le corta la concentración", "Cerveza negra hervida con azufre. La primera jarra ya no cura a nadie."],
    [0, 1, "Rosa sin espinas", "Sífilis temprana", "ac", "luce una marca redonda que no duele y la enseña bajando la guardia", "Moho sagrado del templo, en ayunas y sin discutir."],
    [0, 0, "Máscara del bufón feérico", "Sífilis tardía", "save", "cada mañana parece una dolencia distinta y ya no sabe contra qué resistirse", "Espejo de la verdad y moho sagrado en dosis de ogro."],
    [0, 7, "Mordisco del diablillo", "Chancroide", "dis", "tiene un diablillo agarrado donde no se debe y se dobla en cada golpe", "Agua bendita, con el diablillo mirando hacia otro lado."],
    [0, 5, "Pintura de guerra traidora", "Donovanosis", "dis", "una pintura roja que no se puso nadie le tira de la piel al moverse", "Barro de ciénaga sagrada y repintarse entero."],
    [0, 3, "Termitas de la barba baja", "Ftiriasis (ladillas)", "ac", "se ha quitado la armadura de cintura para abajo", "Afeitado ritual. El enano negará que ocurriera."],
    [0, 6, "Muda ardiente", "Herpes genital", "adv", "se le levantan las escamas por donde menos conviene, y vuelve cada luna", "Ceniza tibia hasta que la muda se calme. Volverá."],
    [0, 7, "Los ocho besos del infierno", "Herpesvirus", "dis", "le arde el labio en ocho idiomas y no acierta ni a insultar", "Hielo de Estigia envuelto en un pañuelo limpio."],
    [0, 0, "Verbena de duendecillos", "Tricomoniasis", "dis", "hay una fiesta en sus calzones y no le han invitado", "Flauta de encantador: salen en fila y bailando."],
    [1, 4, "Levadura de la abuela mediana", "Candidiasis", "adv", "huele a pan recién hecho y todos se le arriman", "Yogur bendecido. No es para comer."],
    [1, 2, "Engranaje mudo", "Mycoplasma genitalium", "dis", "algo ha dejado de hacer clic por dentro y pierde el compás", "Aceite de relojero bendecido. Se bebe, no se unta."],
    [1, 5, "Meada de lava", "Ureaplasma", "dis", "pelea con las rodillas juntas", "Barro frío, aplicado con dignidad."],
    [1, 4, "Huerto de coliflores", "Condiloma acuminado", "ac", "le ha brotado la cosecha y la armadura ya no cierra", "Un druida con hoz pequeña y pulso firme."],
    [2, 5, "Venganza del pollo asado", "Campilobacteriosis", "adv", "el pollo contraataca desde dentro y abre la guardia", "Tres días de arroz y ningún festín tribal."],
    [2, 1, "Melancolía de media luna", "Citomegalovirus", "save", "suspira mirando al horizonte y no oye los avisos", "Tres noches sin poesía y una infusión de hoja de plata."],
    [2, 7, "Caldero revuelto", "Criptosporidiosis", "save", "le burbujea la tripa y solo piensa en la salida", "Hervir el agua, aunque la jure bendita un demonio."],
    [2, 8, "Canto de sirena constipada", "Gardnerella", "adv", "el aroma a puerto anuncia por dónde viene", "Baño de espuma de mar, lejos de la lonja."],
    [2, 5, "Tambores de la tribu inquieta", "Giardiasis", "adv", "le retumban las tripas y delatan su posición", "Ahumarse sobre salvia hasta que callen los tambores."],
    [2, 6, "Tez de oro viejo", "Hepatitis B", "ac", "se ha puesto dorado y va sin armadura para que se vea", "Reposo, nada de vino y dejar de decir que es linaje."],
    [2, 2, "Corro de setas", "Infección por hongos", "save", "le ha crecido un corro y a medianoche bailan encima", "Mantenerse seco y pedir a las setas que se muden."],
    [2, 4, "Queso de la cripta", "Listeriosis", "save", "el queso compartido en la cama tenía ideas propias", "Exorcismo de despensa."],
    [2, 2, "Tuercas sueltas", "Micoplasmas genitales", "adv", "se rasca con un destornillador en mitad del combate", "Imán bendecido y una noche sin inventar nada."],
    [2, 8, "Percebes de abordaje", "Molusco contagioso", "ac", "le han colonizado el casco y no hay coraza que encaje", "Rascador de quilla y mucha delicadeza."],
    [2, 6, "Escama impostora", "Virus del papiloma humano", "save", "una escama que no es suya le susurra que todo va bien", "Unas pinzas de plata y un hechizo aprendido de joven."],
    [2, 4, "Huevo de basilisco poco hecho", "Salmonelosis", "adv", "se queda de piedra justo cuando le atacan", "Caldo claro y pedir el huevo cuajado."],
    [2, 6, "Ascua tapada", "Micobacteriosis", "dis", "la tos le saca humo y le desvía el golpe", "Carbón consagrado, una cucharada antes de cada comida."],
    [2, 3, "Minería sin licencia", "Sarna", "dis", "alguien muy pequeño le abre túneles bajo la piel", "Azufre del bueno y hervir todas las mantas del clan."],
    [2, 1, "Rescoldo del solsticio", "Vaginitis", "save", "algo le arde a fuego lento y pierde el hilo", "Bálsamo de helecho nocturno. A los elfos varones también les pasa, a su manera."],
    [2, 8, "Marea baja", "Vaginosis bacteriana", "save", "las gaviotas le siguen y no le dejan pensar", "Perlas disueltas en vinagre. Las gaviotas se van solas."]];

  // qué hace en combate cada tipo de enfermedad
  var EFECTO = { dis: "ataca con desventaja", adv: "los ataques contra él tienen ventaja", ac: "−2 a la CA", save: "−2 a las tiradas de salvación" };

  var TIPOS = ["Abrazos", "Besos", "Posturas", "Riendas"];
  // tipo, nombre, nombre en la fuente, capítulo (parte II), descripción, bono, embarazo, ETS, extra
  var SAB = [
    [0, "El roce del claro del bosque", "Touching embrace", "II", "Dos viajeros se cruzan en un sendero donde cabía un ejército y, qué casualidad, se tocan.", -1, 0, 0, ""],
    [0, "El paso de los dos centinelas", "Rubbing embrace", "II", "Hacen la ronda hombro con hombro y tardan tres horas en dar una vuelta a la muralla.", -1, 0, 0, ""],
    [0, "La hiedra de la dríade", "Twining of a creeper", "II", "Una parte es el roble y la otra, la hiedra. El roble no piensa moverse de ahí.", 0, 0, 0.2, ""],
    [0, "La escalada del árbol del mundo", "Climbing of a tree", "II", "Un pie aquí, otro allá y arriba, que en la copa espera un beso.", 1, 0, 0.2, "tumbo"],
    [0, "El granero del mediano", "Mixture of sesamum seed with rice", "II", "Tan revueltos como dos sacos de grano volcados. A ver quién los separa ahora.", 0, 0, 0.5, ""],
    [0, "La leche y la miel de las hadas", "Milk and water embrace", "II", "Se abrazan como si quisieran ocupar la misma silla, y a menudo la ocupan.", 0, 0, 0.5, "bendice"],
    [0, "El cepo del trampero", "Embrace of the thighs", "II", "Quien cae en este cepo pide que nadie avise al guardabosques.", 1, 0, 0.5, ""],
    [0, "Coraza contra coraza", "Embrace of the breasts", "II", "Pecho con pecho, como dos paladines que se saludan y no encuentran el momento de soltarse.", 0, 0, 0.2, ""],
    [0, "La comunión de los oráculos", "Embrace of the forehead", "II", "Frente con frente, se leen el pensamiento. Los dos estaban pensando lo mismo.", -1, 0, 0, "bendice"],

    [1, "El beso del juramento", "Straight kiss", "III", "Directo, de frente y sin florituras, como firman los paladines.", 0, 0, 0.2, ""],
    [1, "El beso de las dos lunas", "Bent kiss", "III", "Cada cabeza se inclina hacia un lado. Con yelmo no sale.", 0, 0, 0.2, ""],
    [1, "El beso del retratista elfo", "Turned kiss", "III", "Una mano en la barbilla, un cuarto de giro, buena luz. El elfo lo repite siete veces por si acaso.", 1, 0, 0.2, ""],
    [1, "El sello de lacre enano", "Pressed kiss", "III", "Se aprieta, se espera a que enfríe y queda firmado ante el clan.", 1, 0, 0.5, ""],
    [1, "El reparto del botín", "Kiss of the upper lip", "III", "El labio de arriba para ti, el de abajo para mí, y nadie ha discutido el reparto.", 0, 0, 0.5, ""],
    [1, "El duelo de bardos", "Fighting of the tongue", "III", "Dos lenguas muy entrenadas y ningún verso. El público pide otra.", 2, 0, 0.5, ""],
    [1, "El beso que para las guerras", "Kiss that turns away", "III", "Se da en mitad de una discusión sobre mapas. Nadie recuerda ya dónde estaba el frente.", 1, 0, 0.2, ""],
    [1, "El beso del espejo encantado", "Kiss showing the intention", "III", "Se besa el reflejo y se espera. El espejo suele opinar.", -1, 0, 0, ""],
    [1, "El besamanos de la reina hada", "Demonstrative kiss", "III", "Un dedo, solo un dedo, y toda la corte abanicándose.", 0, 0, 0, ""],
    [1, "La apuesta de los gnomos", "Wager of the kiss", "III", "Gana quien atrape antes el labio de la otra parte. Quien pierde exige la revancha, y otra.", 0, 0, 0.5, "ventaja"],

    [2, "Las puertas del alba", "Widely opened position", "VI", "La fortaleza abre de par en par y no ha hecho falta ariete.", 1, 1, 1, ""],
    [2, "El bostezo de la dragona", "Yawning position", "VI", "La dragona se despereza, abre las alas y el caballero olvida a qué venía.", 1, 1, 1, ""],
    [2, "El trono de Indrani", "Position of Indrani", "VI", "Postura de reina de los cielos. La fuente avisa de que solo se aprende practicando.", 3, 1, 1, "agujetas"],
    [2, "Dos espadas en una vaina", "Clasping position, side", "VI", "De lado, frente a frente y estirados: cabe hasta en el catre de una galera.", 0, 1, 1, ""],
    [2, "El río y su cauce", "Clasping position, supine", "VI", "Uno se deja llevar y el otro hace de orilla. Se cambian los papeles en cada recodo.", 0, 1, 1, ""],
    [2, "El anillo de la sierpe", "Pressing position", "VI", "Cuando ya parecía que no se podía estar más cerca, la sierpe aprieta un poco.", 1, 1, 1, ""],
    [2, "Las raíces del viejo roble", "Twining position", "VI", "Una pierna se cruza y echa raíces. Levantarse queda para la primavera.", 0, 1, 1, "bendice"],
    [2, "La yegua feérica", "Mare's position", "VI", "Nadie se mueve y pasa de todo. Las hadas tardan cien años en dominarla.", 2, 1, 1, "agujetas"],
    [2, "Las dos almenas", "Rising position", "VI", "Dos torres en alto y la bandera izada. El castillo se rinde encantado.", 1, 1, 1, ""],
    [2, "Las alforjas del buhonero", "Yawning position, legs on shoulders", "VI", "Piernas al hombro y camino adelante, que el mercado está lejos.", 2, 1, 1, "agujetas"],
    [2, "El escudo plegado", "Pressed position", "VI", "Rodillas al pecho, como un escudero que esquiva una bola de fuego. Esta no la esquiva.", 1, 1, 1, ""],
    [2, "El arquero elfo", "Half pressed position", "VI", "Una pierna recogida y la otra estirada: la figura exacta de tensar el arco.", 1, 1, 1, ""],
    [2, "La caña que se parte", "Splitting of a bamboo", "VI", "Ahora esta pierna al hombro, ahora la otra. Hay que llevar la cuenta y nadie la lleva.", 2, 1, 1, "tumbo"],
    [2, "El clavo del maestro herrero", "Fixing of a nail", "VI", "Hace falta pulso, puntería y un clérigo de guardia.", 3, 1, 1, "agujetas"],
    [2, "El cangrejo de la marisma", "Crab's position", "VI", "Todo recogido, y se avanza de lado si hace falta huir.", 0, 1, 1, ""],
    [2, "El petate bien atado", "Packed position", "VI", "Todo cruzado y apretado, como el equipaje de quien lleva diez campañas.", 1, 1, 1, ""],
    [2, "El loto de la monja guerrera", "Lotus-like position", "VI", "Piernas en loto, respiración honda y el monasterio entero fingiendo que medita.", 1, 1, 1, "bendice"],
    [2, "El giro de la llave maestra", "Turning position", "VI", "Media vuelta sin soltarse. Los ladrones la practican antes con cerraduras.", 3, 1, 1, "tumbo"],
    [2, "El baño de las ondinas", "Congress in water", "VI", "En el agua todo pesa menos y sale mejor. Los sacerdotes lo desaconsejan, los peces también.", 0, 1, 1, "ventaja"],
    [2, "La columna del templo", "Supported congress", "VI", "De pie y contra una columna. El templo aguantó mil años, a ver esta noche.", 1, 1, 1, ""],
    [2, "El nido del grifo", "Suspended congress", "VI", "Una espalda contra el muro, un par de brazos fuertes y la otra parte en vilo.", 3, 1, 1, "tumbo"],
    [2, "La esfinge", "Congress of a cow", "VI", "A cuatro apoyos y mirada al frente. Propone un acertijo y no espera la respuesta.", 1, 1, 1, ""],
    [2, "El salto de la mantícora", "Jump of a tiger", "VI", "Se toma carrerilla, se ruge y se calcula mal la altura de la cama.", 2, 1, 1, "tumbo"],
    [2, "La pantera desplazadora", "Congress of a cat", "VI", "Parecía que estaba en un lado y estaba en el otro. Hay arañazos.", 1, 1, 1, ""],
    [2, "El brinco del ciervo blanco", "Congress of a deer", "VI", "Ligero, nervioso y con una oreja puesta en la puerta de la tienda.", 0, 1, 1, ""],
    [2, "El paso del mamut", "Pressing of an elephant", "VI", "Lento, solemne y se nota en el piso de abajo.", 1, 1, 1, "bendice"],
    [2, "La carga del jabalí dorado", "Rubbing of a boar", "VI", "Cabeza gacha y para adelante. De la mesilla no quedó nada.", 2, 1, 1, "agujetas"],
    [2, "La cabalgata del pegaso", "Mounting of a horse", "VI", "Al paso, al trote y, con suerte, despegando.", 1, 1, 1, ""],

    [3, "La amazona al mando", "Acting the part of a man", "VIII", "Cambian las tornas: quien estaba debajo lleva las riendas y da las órdenes.", 1, 1, 1, ""],
    [3, "Las tenazas de la forja", "Pair of tongs", "VIII", "Se agarra el hierro mientras está caliente y no se suelta hasta que canta.", 2, 1, 1, ""],
    [3, "La peonza gnoma", "Top", "VIII", "Un giro completo, con planos y todo. La fuente insiste en practicar antes.", 3, 1, 1, "tumbo"],
    [3, "El columpio de la druida", "Swing", "VIII", "Una parte sube, la otra gira y las lianas se encargan del resto.", 2, 1, 1, ""]];

  // cada entrada tiene su lámina en img/codice/, con el nombre en minúsculas y sin tildes
  function lamina(n) { return "img/codice/" + plano(n).replace(/[^a-z0-9]+/g, "-") + ".webp"; }
  var pox = ENF.map(function (e) { return { g: GRUPOS[e[0]].n, pueblo: PUEBLOS[e[1]], n: e[2], real: e[3], ef: e[4], x: e[5], cura: e[6], img: lamina(e[2]) }; });
  var pos = SAB.map(function (s) { return { t: TIPOS[s[0]], n: s[1], src: s[2], cap: s[3], x: s[4], b: s[5], pr: s[6], et: s[7], ex: s[8], img: lamina(s[1]) }; });

  // Elige una enfermedad de `libres` (nombres). Las que no son del códice salen una de cada cuatro veces;
  // en el resto pesa el grupo y, dentro de él, todas por igual.
  function elige(libres, azar) {
    var r = azar || Math.random, uno = function (L) { return L[Math.min(L.length - 1, Math.floor(r() * L.length))]; };
    var mias = pox.filter(function (p) { return libres.indexOf(p.n) >= 0; }), nombres = mias.map(function (p) { return p.n; });
    var otras = libres.filter(function (n) { return nombres.indexOf(n) < 0; });
    if (!mias.length) return otras.length ? uno(otras) : "";
    if (otras.length && r() < 0.25) return uno(otras);
    var G = GRUPOS.filter(function (x) { return mias.some(function (p) { return p.g === x.n; }); });
    var x = r() * G.reduce(function (a, y) { return a + y.w; }, 0), el = G[G.length - 1];
    for (var i = 0; i < G.length; i++) { x -= G[i].w; if (x < 0) { el = G[i]; break; } }
    return uno(mias.filter(function (p) { return p.g === el.n; })).n;
  }
  // la que sabe todo el mundo, sin modificadores
  var INICIAL = "El río y su cauce";
  // lo que había antes del códice, por si algún personaje lo lleva todavía
  var VIEJAS = { "Picor de sátiro": "Verbena de duendecillos", "Ladillas de grifo": "Levadura de la abuela mediana", "Fiebre de la ninfa": "Termitas de la barba baja", "Escozor del íncubo": "Rescoldo del solsticio",
    "El misionero": INICIAL, "Marcha atrás": "El paso de los dos centinelas", "Funda de tripa de cordero": "El roce del claro del bosque", "La carretilla enana": "La caña que se parte", "El dragón dormido": "La comunión de los oráculos",
    "El puente colgante": "El clavo del maestro herrero", "El abrazo del oso lechuza": "El paso del mamut", "El molinillo gnomo": "La peonza gnoma", "El loto élfico": "El baño de las ondinas" };
  function alDia(L) {
    return (Array.isArray(L) ? L : []).map(function (n) { return VIEJAS[n] || n; }).filter(function (n, i, T) { return T.indexOf(n) === i; });
  }
  function plano(s) { return String(s || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, ""); }
  // filtra por texto y por grupo (pueblo en las enfermedades, tipo en los saberes)
  function busca(que, q, grupo) {
    var t = plano(q).trim();
    return (que === "pox" ? pox : pos).filter(function (o) {
      return (!grupo || (o.pueblo || o.t) === grupo) && (!t || plano([o.n, o.x, o.cura, o.real, o.pueblo, o.t].join(" ")).indexOf(t) >= 0);
    });
  }
  // lo que le queda a un personaje al quitarle una enfermedad o una postura; la de partida no se olvida
  function quita(p, que, n) {
    return ((que === "pox" ? p.ets : p.pos) || []).filter(function (k) { return k !== n || (que === "pos" && k === INICIAL); });
  }
  var TONO = " Cada pueblo arrastra sus propias enfermedades venéreas, como " + [0, 8, 9, 13].map(function (i) { return "«" + pox[i].n + "» (" + pox[i].pueblo.toLowerCase() + ")"; }).join(", ") + ".";
  g.CODICE = { PUEBLOS: PUEBLOS, GRUPOS: GRUPOS, EFECTO: EFECTO, TIPOS: TIPOS, pox: pox, pos: pos, elige: elige, busca: busca, quita: quita, alDia: alDia, INICIAL: INICIAL, VIEJAS: VIEJAS, TONO: TONO };
})(window);
