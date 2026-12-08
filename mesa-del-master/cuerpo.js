/* Crónicas D&D: la imagen de cuerpo entero de un personaje. Da el encargo para el generador de imágenes, el recorte
   de la cabeza que sirve de avatar y las seis características listas para pintar.
   Sin dependencias y sin tocar la página: script normal (window.CUERPO), probado con node --test. */
(function (g) {
  "use strict";

  var ESTILO = "Epic dark fantasy full body character art, one single character standing in a heroic pose, seen from head to boots, the head near the top of the frame and centered, the feet near the bottom, digital painting, dramatic rim light, moody purple and black background with mist, painterly detailed concept art, vertical 2:3 format, no text, no frame: ";
  var ASPECTO = "2:3";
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

  g.CUERPO = { ESTILO: ESTILO, ASPECTO: ASPECTO, recorte: recorte, encargo: encargo, caracteristicas: caracteristicas };
})(typeof window !== "undefined" ? window : globalThis);
