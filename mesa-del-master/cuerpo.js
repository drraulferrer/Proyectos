/* Crónicas D&D: la imagen de cuerpo entero de un personaje. Da el encargo para el generador de imágenes, el recorte
   de la cabeza que sirve de avatar y las seis características listas para pintar.
   Sin dependencias y sin tocar la página: script normal (window.CUERPO), probado con node --test. */
(function (g) {
  "use strict";

  var ESTILO = "Epic dark fantasy full body character art, one single character standing in a heroic pose, seen from head to boots, the head near the top of the frame and centered, the feet near the bottom, digital painting, dramatic rim light, moody purple and black background with mist, painterly detailed concept art, vertical 2:3 format, no text, no frame: ";
  var ASPECTO = "2:3";
  /* las criaturas, igual pero enteras de la cabeza a las patas o la cola: es la imagen que va al libro y la que se manda a Meshy */
  var ESTILO_CRIATURA = "Epic dark fantasy full body creature art, one single creature, its whole body visible from head to feet or tail, nothing cut off by the frame, standing on the ground in a natural pose, centered, digital painting, dramatic rim light, moody purple and black background with mist, painterly detailed concept art, vertical 2:3 format, no text, no frame: ";
  var CLAVES = ["fue", "des", "con", "int", "sab", "car"];

  function num(v) { v = typeof v === "number" ? v : parseFloat(v); return isFinite(v) ? v : 0; }
  function txt(v) { return typeof v === "string" ? v.trim() : ""; }

  /* Qué trozo de la imagen se usa de avatar: {x, y, s} en píxeles. En una imagen vertical la cabeza está arriba y
     en el centro; una cuadrada o apaisada ya es un retrato y se toma su cuadrado central. */
  function recorte(w, h) {
    w = Math.round(num(w)); h = Math.round(num(h));
    if (w <= 0 || h <= 0) return { x: 0, y: 0, s: 0 };
    if (w / h > 0.85) { var c = Math.min(w, h); return { x: Math.round((w - c) / 2), y: 0, s: c }; }
    var s = Math.round(w * 0.44);
    return { x: Math.round((w - s) / 2), y: Math.round(h * 0.03), s: s };
  }

  /* El encargo completo. Si hay una descripción en inglés ya redactada, va tal cual detrás del estilo. */
  function encargo(p, descripcion) {
    p = p || {};
    var d = txt(descripcion), quien = [txt(p.race), txt(p.cls)].filter(Boolean).join(" ") || "adventurer";
    return ESTILO + (d || quien + (txt(p.look) ? ", " + txt(p.look) : ""));
  }

  /* Con una imagen de partida manda la imagen: el texto solo dice qué encuadre se quiere y qué no puede cambiar. */
  var MISMO = "The same character as in the reference image. Keep the species, face, skin or scales, hair or horns, eye color, body shape, clothing, armor and accessories exactly as they are, and the same painting style. ";
  var PLANO_CUERPO = "Redraw it as a full body character art, one single character standing, seen from head to boots, nothing cut off by the frame, arms slightly away from the body, the head near the top of the frame and centered, the feet near the bottom, simple misty dark background, vertical 2:3 format, no text, no frame.";
  var PLANO_RETRATO = "Redraw it as a portrait, head and shoulders, centered, looking at the viewer, simple misty dark background, square format, no text, no frame.";
  var MISMA = "The same creature as in the reference image. Keep the body shape, size, number of limbs, head, skin, fur or scales, colors, weapons and markings exactly as they are, and the same painting style. ";
  var BICHO_CUERPO = "Redraw it as a full body creature art, one single creature, its whole body visible from head to feet or tail, nothing cut off by the frame, standing on the ground in a natural pose, centered, simple misty dark background, vertical 2:3 format, no text, no frame.";
  var BICHO_RETRATO = "Redraw it as a portrait of its head, centered, simple misty dark background, square format, no text, no frame.";
  function encargoDesde(p, entero, criatura) {
    var d = txt(p && p.look);
    return (criatura ? MISMA + (entero ? BICHO_CUERPO : BICHO_RETRATO) : MISMO + (entero ? PLANO_CUERPO : PLANO_RETRATO)) + (d ? " Details: " + d : "");
  }

  function encargoCriatura(nombre, aspecto, descripcion) {
    var d = txt(descripcion), n = txt(nombre) || "creature";
    return ESTILO_CRIATURA + (d || n + (txt(aspecto) ? ", " + txt(aspecto) : ", a fantasy monster"));
  }

  function caracteristicas(ab) {
    ab = ab && typeof ab === "object" ? ab : {};
    var L = CLAVES.map(function (k) {
      var v = Math.round(num(ab[k])) || 10, m = Math.floor((v - 10) / 2);
      return { k: k, v: v, mod: (m < 0 ? "−" : "+") + Math.abs(m), pct: Math.max(0, Math.min(100, Math.round((v - 5) * 100 / 20))), top: false };
    });
    var max = Math.max.apply(null, L.map(function (a) { return a.v; }));
    if (max > 10) L.forEach(function (a) { a.top = a.v === max; });
    return L;
  }

  g.CUERPO = { ESTILO: ESTILO, ESTILO_CRIATURA: ESTILO_CRIATURA, encargoCriatura: encargoCriatura, ASPECTO: ASPECTO, recorte: recorte, encargo: encargo, encargoDesde: encargoDesde, caracteristicas: caracteristicas };
})(typeof window !== "undefined" ? window : globalThis);
