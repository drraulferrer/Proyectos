/* Crónicas D&D: las dos imágenes de cada lugar. El tablero es el mapa sobre el que se juega y se mueven las figuras, en
   planta pura; la ambientación es una ilustración en perspectiva que se enseña al empezar la escena. Aquí van los dos
   encargos para el generador de imágenes y lo que le falta a cada mapa. Sin dependencias y sin tocar la página: script
   normal (window.ESCENA), probado con node --test. */
(function (g) {
  "use strict";

  /* Probado en Kie.ai el 8-dic-2026 con una posada y un embarcadero: Seedream 5 Lite dibuja este encargo en planta pura
     y a color. Seedream 4.5 devuelve vistas isométricas con cualquier encargo que nombre objetos, y por eso el tablero
     se pide siempre al Lite, elija el máster el modelo que elija para lo demás. Las frases en negativo sobre la
     perspectiva ("no isometric") no ayudan. */
  var MODELO_TABLERO = "seedream/5-lite-text-to-image";
  var TABLERO = "Top-down battle map for a tabletop roleplaying game, drawn as a floor plan seen from exactly 90 degrees overhead, like an architect's plan painted in color. Pure plan view: walls are thick dark bands in cross-section, roofs removed, floors show their material (wooden planks, flagstones, packed earth), doors are gaps in the wall, stairs are parallel steps, furniture, boats and other objects are seen only from above as flat footprints, water is flat blue-green with thin ripples, vegetation is seen from above as clumps. Hand-painted, muted fantasy colors, soft even light, clear walkable floor areas, consistent scale. The image has no words, letters, numbers, labels, grid lines, characters or creatures anywhere. Landscape 16:9, the map fills the frame. Location: ";
  var AMBIENTE = "Atmospheric fantasy illustration of a place, wide establishing shot seen at eye level or from a slightly raised three-quarter view, with depth and perspective, cinematic lighting, hand-painted digital art, dark fantasy mood, rich detailed textures. The image has no words, letters or labels and no characters or creatures. Landscape 16:9. Location: ";

  function txt(v) { return typeof v === "string" ? v : ""; }

  /* El lugar que describe un prompt: lo que queda al quitarle el estilo del tablero o el de la ambientación. */
  function descripcion(p) {
    var s = txt(p).trim();
    [TABLERO, AMBIENTE].forEach(function (e) { if (s.indexOf(e.trim()) === 0) s = s.slice(e.trim().length).trim(); });
    return s;
  }

  /* Los dos encargos de un mismo lugar. Solo el tablero fija modelo; la ambientación usa el que tenga el máster. */
  function encargos(desc) {
    var d = descripcion(desc);
    return { tablero: { prompt: TABLERO + d, model: MODELO_TABLERO }, ambiente: { prompt: AMBIENTE + d } };
  }

  /* La portada de una historia. La ven los jugadores en la invitación: sale de la introducción para ellos y, si no hay, de
     la escena inicial; la sinopsis del máster puede llevar secretos y solo se usa si no hay nada más. */
  var PORTADA = "Epic fantasy book cover illustration, one striking scene with a clear focal point, sense of place and adventure, cinematic lighting, hand-painted digital art, dark fantasy mood, rich detailed textures, darker and calmer on the left third. The image has no words, letters, titles, logos or frame. Landscape 16:9. Scene: ";
  function portada(s) {
    s = s && typeof s === "object" ? s : {};
    var d = [s.zero, s.hook, s.desc].map(txt).map(function (x) { return x.replace(/\s+/g, " ").trim(); }).filter(Boolean)[0] || "";
    var t = txt(s.title).trim();
    return PORTADA + [t, d.slice(0, 900)].filter(Boolean).join(". ");
  }

  /* Qué le falta a un mapa. Un mapa con imagen guardada pero sin la marca cen es anterior a los tableros cenitales: su
     imagen suele estar en perspectiva, así que vale de ambientación y lo que le falta es el tablero. Un mapa enlazado
     por URL lo puso el máster a mano y no se toca. */
  function estado(m) {
    var src = m && m.src, idb = !!src && src.t === "idb";
    if (!src) return { tablero: true, ambiente: true, antiguo: false };
    if (!idb) return { tablero: false, ambiente: false, antiguo: false };
    var antiguo = !m.cen;
    return { tablero: antiguo, ambiente: !antiguo && !m.amb, antiguo: antiguo };
  }

  /* Todo lo que se generó para un mapa y no está entre esas claves: su tablero, su ilustración y su plano de tinta.
     Que el mapa lleve la marca de un plano no basta: la marca viaja con la historia y la imagen puede no haber llegado.
     Un tablero cenital hace de plano en el libro, así que con él no hace falta pedir otro. V_PLANO: el de libro.js. */
  var V_PLANO = "2:";
  function faltas(maps, claves) {
    var K = {}; (Array.isArray(claves) ? claves : []).forEach(function (k) { K[String(k)] = 1; });
    return (Array.isArray(maps) ? maps : []).filter(function (m) { return m && m.id && m.src; }).map(function (m) {
      var tablero = m.src.t === "idb" && !K[m.id], a = claveAmb(m);
      return { id: m.id, tablero: tablero, ambiente: !!a && !K[a],
        plano: !m.cen && !tablero && txt(m.plan).indexOf(V_PLANO) === 0 && !K["plan-" + m.id] };
    }).filter(function (x) { return x.tablero || x.ambiente || x.plano; });
  }

  /* La clave de IndexedDB de la imagen de ambientación de un mapa; "" si no tiene. */
  function claveAmb(m) {
    if (!m || !m.id) return "";
    if (m.amb) return "amb-" + m.id;
    return estado(m).antiguo ? String(m.id) : "";
  }

  function mapaDe(t) { var q = /\[MAPA:\s*([^\]]+)\]/i.exec(txt(t)); return q ? q[1].trim() : ""; }

  /* Modelos de imagen de Kie.ai que se ofrecen en Ajustes para personajes, PNJ y ambientación. Los tableros siguen
     siempre con MODELO_TABLERO. Cada modelo admite parámetros distintos (docs.kie.ai, market): Seedream acepta quality,
     Nano Banana 2 y GPT Image 2 piden resolution y no conocen quality. */
  var MODELOS_IMAGEN = [
    { id: "seedream/4.5-text-to-image", n: "Seedream 4.5" },
    { id: MODELO_TABLERO, n: "Seedream 5 Lite" },
    { id: "nano-banana-2", n: "Nano Banana 2 (Google)" },
    { id: "gpt-image-2-text-to-image", n: "GPT Image 2 (OpenAI)" }
  ];
  function kieInput(model, prompt, aspect) {
    var i = { prompt: String(prompt == null ? "" : prompt).slice(0, 2900), aspect_ratio: aspect };
    if (/^seedream\//.test(model)) i.quality = "basic";
    else if (model === "nano-banana-2") { i.resolution = "1K"; i.output_format = "jpg"; }
    else if (/^gpt-image/.test(model)) i.resolution = "1K";
    return i;
  }

  /* Con una imagen de partida (url pública) cada modelo tiene su propia variante y su propio nombre de campo. */
  var CON_IMAGEN = {
    "seedream/4.5-text-to-image": ["seedream/4.5-edit", "image_urls"],
    "seedream/5-lite-text-to-image": ["seedream/5-lite-image-to-image", "image_urls"],
    "nano-banana-2": ["nano-banana-2", "image_input"],
    "gpt-image-2-text-to-image": ["gpt-image-2-image-to-image", "input_urls"],
  };
  function kieReferencia(model, prompt, aspect, url) {
    var v = Object.prototype.hasOwnProperty.call(CON_IMAGEN, model) ? CON_IMAGEN[model] : null;
    if (!v) return null;
    var input = kieInput(model, prompt, aspect);
    input[v[1]] = [url];
    return { model: v[0], input: input };
  }

  g.ESCENA = { MODELO_TABLERO: MODELO_TABLERO, MODELOS_IMAGEN: MODELOS_IMAGEN, kieInput: kieInput, kieReferencia: kieReferencia, TABLERO: TABLERO, AMBIENTE: AMBIENTE, descripcion: descripcion, portada: portada, encargos: encargos, estado: estado, claveAmb: claveAmb, faltas: faltas, mapaDe: mapaDe };
})(typeof window !== "undefined" ? window : globalThis);
