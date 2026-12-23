/* Crónicas D&D: entrada en vídeo de un PNJ.
   Cinco segundos de vídeo hechos a partir de su retrato, para el momento en que entra en escena: al enseñarlo a los
   jugadores, la pantalla de mesa pone el vídeo en vez de la foto. Lo genera Kie.ai (Kling 4.5, en borrador de 480p)
   con la clave del máster y se guarda solo en este navegador, que es el mismo que abre la pantalla de mesa.
   Aquí va lo que se puede probar sin navegador: el encargo, el coste, el estado y cuándo sale el vídeo. */
(function (g) {
  "use strict";

  var MODELO = "kling-4.5-preview/image-to-video";
  var SEG = 5; // segundos de la entrada
  var CREDITOS_S = 11.8; // créditos por segundo en borrador de 480p (medido el 23-dic-2026: 59 por 5 s)
  var MILESIMAS = 5; // milésimas de dólar por crédito (0,005 $); en enteros para que 59 créditos den 0,30 y no 0,29
  var MIN = 20000; // bytes: por debajo, la descarga ha fallado
  var MAX = 40 * 1024 * 1024; // bytes: por encima, no es el vídeo que se pidió

  var ENCARGO = "This is a " + SEG + "-second video, one continuous shot that starts exactly on the image. " +
    "The character in the portrait comes to life for a dramatic entrance: they breathe, turn their eyes slowly toward the viewer and hold a confident look, " +
    "while hair and clothes stir and the light flickers. The camera pushes in very slowly. " +
    "The character stays in place, keeps the same face, clothes and pose, and nobody speaks. Nothing new appears and nothing is removed. " +
    "Keep the exact art style, colours and lighting of the image. No text, no captions, no titles, no logos. " +
    "No nudity, nothing sexual. Sound: quiet ambience only, no speech, no music.";

  /* Lo que se manda a Kie. La duración va siempre: sin ella cobra hasta 30 segundos. */
  function encargo(url) {
    return { model: MODELO, input: { prompt: ENCARGO, first_frame_url: String(url || ""), draft: true, resolution: "480p", duration: SEG } };
  }

  function coste() {
    var c = Math.round(SEG * CREDITOS_S), d = (Math.round(c * MILESIMAS / 10) / 100).toFixed(2).replace(".", ",");
    return { creditos: c, texto: "unos " + c + " créditos de Kie.ai (" + d + " $)" };
  }

  function clave(id) { return "ent-" + id; }

  function version(n) { var v = n && n.ent ? +n.ent.v : 0; return v > 0 ? v : 0; }

  /* nada | haciendo | hecho. Una tarea apuntada manda: hay que recogerla aunque ya hubiera un vídeo. */
  function estado(n) {
    if (!n || !n.ent) return "nada";
    if (n.ent.job) return "haciendo";
    return version(n) ? "hecho" : "nada";
  }

  /* El botón de la ficha: qué dice, si necesita la clave de Kie y si está apagado. */
  function boton(e, fallo) {
    if (e === "haciendo") return fallo ? { texto: "Reintentar su entrada", kie: false, off: false } : { texto: "Haciendo su entrada…", kie: false, off: true };
    if (e === "hecho") return { texto: "Quitar su entrada en vídeo", kie: false, off: false };
    return { texto: "Crear su entrada en vídeo", kie: true, off: false };
  }

  function cabe(bytes) { return typeof bytes === "number" && bytes >= MIN && bytes <= MAX; }

  /* La clave de lo que debe sonar en la pantalla de mesa, o vacío si toca la foto.
     Cambia con cada vez que se enseña y con cada versión del vídeo, para no reiniciarlo al repintar. */
  function sale(o) {
    var x = o || {}, v = version(x.pnj);
    if (!x.tv || x.quieto || !v) return "";
    return String(x["enseña"] || "") + "|" + v;
  }

  g.ENTRADAJEFE = { MODELO: MODELO, SEG: SEG, MAX: MAX, encargo: encargo, coste: coste, clave: clave, estado: estado, boton: boton, cabe: cabe, sale: sale };
})(typeof window !== "undefined" ? window : globalThis);
