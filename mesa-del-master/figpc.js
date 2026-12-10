/* Crónicas D&D: la figura 3D con textura de cada personaje, la que gira en su tarjeta.
   El .glb con textura se guarda tal cual en este navegador; al tablero y a los jugadores va la versión reducida de un solo tono. */
(function (g) {
  "use strict";
  var MAGIA = 0x46546c67, JSON_ = 0x4e4f534a;
  function esGlb(buf) {
    return !!buf && buf.byteLength >= 20 && new DataView(buf).getUint32(0, true) === MAGIA;
  }
  function jsonDe(buf) {
    if (!esGlb(buf)) return null;
    var v = new DataView(buf), n = v.getUint32(12, true);
    if (v.getUint32(16, true) !== JSON_ || 20 + n > buf.byteLength) return null;
    try { return JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 20, n))); } catch (e) { return null; }
  }
  function conTextura(buf) {
    var j = jsonDe(buf);
    if (!j || !Array.isArray(j.images) || !j.images.length || !Array.isArray(j.materials)) return false;
    return j.materials.some(function (m) { var p = m && m.pbrMetallicRoughness; return !!(p && p.baseColorTexture); });
  }
  /* la figura de la tarjeta es la que el personaje lleva en el tablero, si es una con textura */
  function dePersonaje(fig3, models, pid) {
    var f = fig3 && fig3["p:" + pid];
    if (!f) return "";
    for (var i = 0; i < models.length; i++) if (models[i].id === f.m) return models[i].tx ? f.m : "";
    return "";
  }
  /* la vuelta es una rejilla de fotogramas: su tamaño se saca de la imagen, que en otro navegador puede llegar reducida */
  function fotograma(W, H, cols, n) {
    if (!(W > 0 && H > 0 && cols > 0 && n > 0)) return null;
    return { w: W / cols, h: H / Math.ceil(n / cols) };
  }
  /* escalas para que la vuelta quepa en la cuenta sin partir píxeles: de mayor a menor */
  function escalasVuelta(w, h) {
    return [3 / 4, 2 / 3, 1 / 2, 1 / 3, 1 / 4].filter(function (k) { return Number.isInteger(w * k) && Number.isInteger(h * k); });
  }
  g.FIGPC = { esGlb: esGlb, conTextura: conTextura, dePersonaje: dePersonaje, fotograma: fotograma, escalasVuelta: escalasVuelta };
})(typeof window !== "undefined" ? window : globalThis);
