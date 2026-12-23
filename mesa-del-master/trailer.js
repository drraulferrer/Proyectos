/* Crónicas D&D: tráiler de la sesión 0.
   Diez segundos de vídeo hechos a partir de la portada de la historia, para abrir la invitación que reciben los jugadores.
   Lo genera Kie.ai (Kling 4.5, en borrador de 480p) con la clave del máster. El vídeo que devuelve pesa varios megas y
   trae sonido; la app lo recomprime en el navegador, sin sonido, para que quepa en una fila de la base de datos.
   Aquí va lo que se puede probar sin navegador: el encargo, el coste, las claves, los topes y el estado de la tarjeta. */
(function (g) {
  "use strict";

  var MODELO = "kling-4.5-preview/image-to-video";
  var SEG = 10; // segundos del tráiler
  var CREDITOS_S = 11.8; // créditos por segundo en borrador de 480p (medido el 23-dic-2026: 59 por 5 s)
  var USD = 0.005; // dólares por crédito
  var MAX = 1900000; // caracteres del vídeo en base64: el mismo tope que en el servidor (LIM.trailer)
  var VID = /^data:video\/mp4;base64,[A-Za-z0-9+/]+=*$/;
  var CLAVE = /^trailer-\d{1,16}$/;
  // De más a menos compatible. Sin MP4 no se graba: WebM no se ve en todos los iPhone.
  var TIPOS = ["video/mp4;codecs=avc1.42E01E", "video/mp4;codecs=avc1", "video/mp4"];

  var ENCARGO = "This is a " + SEG + "-second video, one continuous shot that starts exactly on the image. " +
    "The camera pushes in very slowly and steadily toward the centre of the scene. " +
    "Only ambient motion: mist and smoke drift, water flows, flames and lights flicker, leaves, cloth and banners stir in the wind, clouds move. " +
    "Any people or creatures in the image barely move and nobody speaks. Nothing new appears and nothing is removed. " +
    "Keep the exact art style, colours and lighting of the image. No text, no captions, no titles, no logos. " +
    "No nudity, nothing sexual. Sound: quiet ambience only, no speech, no music.";

  /* Lo que se manda a Kie. La duración va siempre: sin ella cobra hasta 30 segundos. */
  function entrada(url) {
    return { model: MODELO, input: { prompt: ENCARGO, first_frame_url: String(url || ""), draft: true, resolution: "480p", duration: SEG } };
  }

  function coste() {
    var c = Math.round(SEG * CREDITOS_S), d = (c * USD).toFixed(2).replace(".", ",");
    return { creditos: c, texto: "unos " + c + " créditos de Kie.ai (" + d + " $)" };
  }

  function claveLocal(id) { return "tra-" + id; }
  /* La clave con la que se publica; vacía mientras no hay un tráiler terminado. */
  function clavePublica(s) {
    var v = s && s.tra && !s.tra.job ? +s.tra.v : 0;
    return v > 0 ? "trailer-" + v : "";
  }
  function esClave(k) { return typeof k === "string" && CLAVE.test(k); }

  /* nada | haciendo (hay una tarea de Kie en marcha, también al rehacerlo) | hecho */
  function estado(s) {
    var t = s && s.tra;
    return !t ? "nada" : t.job ? "haciendo" : t.v ? "hecho" : "nada";
  }

  function cabe(d) { return typeof d === "string" && d.length < MAX && VID.test(d); }

  /* Bits por segundo para grabar: que el resultado ocupe como mucho el 80 % del tope. Cada intento baja un 40 %. */
  function caudal(seg, intento) {
    var s = Math.max(1, +seg || SEG), tope = Math.floor(MAX * 0.75 * 0.8 * 8 / s);
    return Math.round(Math.min(1000000, tope) * Math.pow(0.6, Math.max(0, +intento || 0)));
  }

  /* soporta(tipo): MediaRecorder.isTypeSupported. Devuelve el tipo con el que grabar, o null si el navegador no puede. */
  function tipo(soporta) {
    if (typeof soporta !== "function") return null;
    for (var i = 0; i < TIPOS.length; i++) if (soporta(TIPOS[i])) return TIPOS[i];
    return null;
  }

  g.TRAILER = { MODELO: MODELO, SEG: SEG, MAX: MAX, entrada: entrada, coste: coste, claveLocal: claveLocal, clavePublica: clavePublica,
    esClave: esClave, estado: estado, cabe: cabe, caudal: caudal, tipo: tipo };
})(typeof window !== "undefined" ? window : globalThis);
