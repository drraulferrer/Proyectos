/* Crónicas D&D: lleva personajes y figuras 3D al arcade (arcade.cronicasdnd.com).
   Un .json con la forma de la copia del panel, { party: [...] }, que el arcade ya sabe leer, pero solo con las cifras de la ficha:
   ni notas, ni historia, ni quién juega. La figura va dentro, en «glb», como un .glb en base64: el original con sus texturas si este
   navegador lo guarda, y si no, la malla del tablero, de un solo tono. Con esa, en «colores» van las imágenes con las que el arcade la pinta:
   unas vistas de la vuelta de la tarjeta y la de cuerpo entero de la que salió. */
(function (g) {
  "use strict";
  var CAMPOS = ["name", "race", "cls", "level", "ac", "max", "init", "speed", "ab", "atk", "dmg", "satk", "sdc"];
  var TONO = [0.6445, 0.5906, 0.5089, 1]; // 0xd2cabd en lineal, el de las figuras del tablero 3D
  var CUARTO = Math.PI / 2, TROZO = 32768;

  function llano(t) { return String(t || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase(); }
  function nombre(n) { return "arcade-" + (llano(n).replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60) || "personaje"); }

  /* La ficha guarda el daño pero no con qué arma: es la de la mochila que tira esos dados. Gana el nombre más largo ("Garrote grande" antes que "Garrote"). */
  function arma(p, armas) {
    var d = /\d+d\d+/.exec(String(p.dmg || "")), M = Array.isArray(p.mochila) ? p.mochila : [], r = null;
    if (!d) return null;
    M.some(function (o) {
      var n = llano(o && o.n);
      var a = (armas || []).filter(function (x) { return n.indexOf(llano(x.n)) >= 0; }).sort(function (x, y) { return y.n.length - x.n.length; })[0];
      if (a && a.d === d[0]) r = a;
      return !!r;
    });
    return r;
  }
  function ficha(p, armas) {
    var o = {}, w = arma(p, armas);
    CAMPOS.forEach(function (k) { if (p[k] != null && p[k] !== "") o[k] = p[k]; });
    if (w) { o.wpn = w.n; o.dmg = String(p.dmg).trim() + " " + w.t; } // el arcade lee el tipo de daño detrás de los dados
    return o;
  }
  /* La hoja que ve el jugador (HOJA.publica) y su mochila, con los nombres de la ficha del máster. Null si no tiene clase: el arcade no sabría qué hacer con ella. */
  function deHoja(h, mochila) {
    var id = (h && h.id) || {};
    if (!h || !id.cls) return null;
    return { name: h.n, race: id.esp, cls: id.cls, level: h.niv, ac: h.ca, max: h.pg, init: h.ini, speed: h.vel, ab: h.ab, atk: h.atk, dmg: h.dmg, satk: h.satk, sdc: h.sdc, mochila: mochila };
  }
  function base64(b) {
    var s = "";
    for (var i = 0; i < b.length; i += TROZO) s += String.fromCharCode.apply(null, b.subarray(i, i + TROZO));
    return btoa(s);
  }
  /* Qué fotogramas de la vuelta se mandan: VISTAS, repartidos, y en qué sitio de la hoja está cada uno. W y H: lo que mide un fotograma; n y cols: la
     vuelta de giro3d.js; giro: los cuartos de vuelta que lleva la figura en el tablero, que la malla trae puestos y la vuelta no. */
  var VISTAS = 8;
  function vistas(W, H, n, cols, giro) {
    var w = Math.floor(W), h = Math.floor(H), t = [], i, k;
    if (!(w > 0 && h > 0)) return null;
    for (i = 0; i < VISTAS; i++) { k = Math.floor((i * n) / VISTAS); t.push({ x: (k % cols) * W, y: Math.floor(k / cols) * H }); }
    return { n: VISTAS, de: n, w: w, h: h, cuartos: (((giro | 0) % 4) + 4) % 4, trozos: t };
  }
  /* L: [{ p: personaje, glb: bytes o nada, colores: { vuelta, cuerpo } o nada }] */
  function fichero(L, armas) {
    return { cronicas: "arcade", v: 1, party: L.map(function (x) {
      var o = ficha(x.p, armas);
      return x.glb ? Object.assign({}, o, { glb: base64(x.glb) }, x.colores ? { colores: x.colores } : {}) : o;
    }) };
  }

  /* La malla de pie, girada como en el tablero, centrada y con la base en el suelo. Las mismas cuentas que vista3d.js. */
  function coloca(pos, eje, giro) {
    var n = pos.length, r = new Float32Array(n), a = (giro | 0) * CUARTO, c = Math.round(Math.cos(a)), s = Math.round(Math.sin(a));
    var mi = [Infinity, Infinity, Infinity], ma = [-Infinity, -Infinity, -Infinity], i, k;
    for (i = 0; i < n; i += 3) {
      var x = pos[i], y = pos[i + 1], z = pos[i + 2], v = eje === 1 ? [x, z, -y] : eje === 2 ? [x, -z, y] : [x, y, z];
      v = [v[0] * c + v[2] * s, v[1], v[2] * c - v[0] * s];
      for (k = 0; k < 3; k++) { r[i + k] = v[k]; mi[k] = Math.min(mi[k], v[k]); ma[k] = Math.max(ma[k], v[k]); }
    }
    var q = [(mi[0] + ma[0]) / 2, mi[1], (mi[2] + ma[2]) / 2];
    for (i = 0; i < n; i++) r[i] -= q[i % 3];
    return r;
  }
  function normales(p, idx) {
    var n = new Float32Array(p.length), i, k;
    for (i = 0; i < idx.length; i += 3) {
      var a = idx[i] * 3, b = idx[i + 1] * 3, c = idx[i + 2] * 3;
      var ux = p[b] - p[a], uy = p[b + 1] - p[a + 1], uz = p[b + 2] - p[a + 2], vx = p[c] - p[a], vy = p[c + 1] - p[a + 1], vz = p[c + 2] - p[a + 2];
      var N = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx];
      for (k = 0; k < 3; k++) { n[a + k] += N[k]; n[b + k] += N[k]; n[c + k] += N[k]; }
    }
    for (i = 0; i < n.length; i += 3) {
      var l = Math.hypot(n[i], n[i + 1], n[i + 2]);
      if (l > 0) { n[i] /= l; n[i + 1] /= l; n[i + 2] /= l; } else { n[i] = 0; n[i + 1] = 1; n[i + 2] = 0; }
    }
    return n;
  }
  function limites(p) {
    var mi = [Infinity, Infinity, Infinity], ma = [-Infinity, -Infinity, -Infinity];
    for (var i = 0; i < p.length; i++) { mi[i % 3] = Math.min(mi[i % 3], p[i]); ma[i % 3] = Math.max(ma[i % 3], p[i]); }
    return { min: mi, max: ma };
  }
  /* malla: { pos, idx } de figura3d.js. eje y giro: los de la figura en el tablero. Devuelve los bytes de un .glb 2.0. */
  function glb(malla, eje, giro) {
    var pos = coloca(malla.pos, eje, giro), nor = normales(pos, malla.idx), idx = Uint16Array.from(malla.idx), L = limites(pos);
    var nv = pos.length / 3, tam = pos.byteLength, ti = idx.byteLength, bin = tam * 2 + Math.ceil(ti / 4) * 4;
    var j = JSON.stringify({
      asset: { version: "2.0", generator: "Cronicas D&D" }, scene: 0, scenes: [{ nodes: [0] }], nodes: [{ mesh: 0 }],
      meshes: [{ primitives: [{ attributes: { POSITION: 0, NORMAL: 1 }, indices: 2, material: 0 }] }],
      materials: [{ pbrMetallicRoughness: { baseColorFactor: TONO, metallicFactor: 0.05, roughnessFactor: 0.7 }, doubleSided: true }],
      accessors: [{ bufferView: 0, componentType: 5126, count: nv, type: "VEC3", min: L.min, max: L.max }, { bufferView: 1, componentType: 5126, count: nv, type: "VEC3" }, { bufferView: 2, componentType: 5123, count: idx.length, type: "SCALAR" }],
      bufferViews: [{ buffer: 0, byteOffset: 0, byteLength: tam, target: 34962 }, { buffer: 0, byteOffset: tam, byteLength: tam, target: 34962 }, { buffer: 0, byteOffset: tam * 2, byteLength: ti, target: 34963 }],
      buffers: [{ byteLength: bin }]
    });
    while (j.length % 4) j += " "; // todo el texto es ASCII: un carácter, un byte
    var b = new Uint8Array(28 + j.length + bin), v = new DataView(b.buffer);
    [0x46546c67, 2, b.length, j.length, 0x4e4f534a].forEach(function (x, i) { v.setUint32(i * 4, x, true); });
    b.set(new TextEncoder().encode(j), 20);
    var o = 20 + j.length;
    v.setUint32(o, bin, true); v.setUint32(o + 4, 0x004e4942, true);
    b.set(new Uint8Array(pos.buffer), o + 8); b.set(new Uint8Array(nor.buffer), o + 8 + tam); b.set(new Uint8Array(idx.buffer), o + 8 + tam * 2);
    return b;
  }
  /* ---- la figura original ---- */
  /* Lo que el arcade puede abrir y mover (js/entreno.js y js/vista/propia.js de su repositorio): 300.000 triángulos por figura y 80 MB por
     fichero, que en base64 son 60. ORIGINAL: bytes de una figura; GRUPO: los de todas las originales de un mismo fichero. */
  var ORIGINAL = 24e6, GRUPO = 48e6, TRIS = 300000, CABECERA = 20;
  /* b: los bytes de un .glb 2.0. Devuelve { j: su descripción, fin: dónde acaba } o null si no lo es. */
  function partes(b) {
    if (!b || !(b.length >= CABECERA) || !b.buffer) return null;
    var v = new DataView(b.buffer, b.byteOffset, b.byteLength), n = v.getUint32(12, true);
    if (v.getUint32(0, true) !== 0x46546c67 || v.getUint32(4, true) !== 2 || v.getUint32(16, true) !== 0x4e4f534a || CABECERA + n > b.length) return null;
    try { return { j: JSON.parse(new TextDecoder().decode(b.subarray(CABECERA, CABECERA + n))), fin: CABECERA + n }; } catch (e) { return null; }
  }
  function triangulos(j) {
    var A = j.accessors || [], M = (j.meshes || []).map(function (m) {
      return (m.primitives || []).reduce(function (s, p) { var a = A[p.indices != null ? p.indices : (p.attributes || {}).POSITION]; return s + (a ? a.count / 3 : 0); }, 0);
    });
    return (j.nodes || []).reduce(function (s, n) { return s + (n.mesh != null ? M[n.mesh] || 0 : 0); }, 0);
  }
  /* ¿Puede ir la original al arcade? Comprimida no: el arcade no lleva con qué abrirla. */
  function cabe(b) {
    if (!b || b.length > ORIGINAL) return false;
    var p = partes(b), n = p && !(p.j.extensionsRequired || []).some(function (x) { return /draco|meshopt|basisu/i.test(x); }) ? triangulos(p.j) : 0;
    return n > 0 && n <= TRIS;
  }
  /* La original puesta como en el tablero: las mismas vueltas que coloca(), en un nodo por encima de los suyos. No cambia los bytes que recibe. */
  function gira(b, eje, giro) {
    var p = partes(b), t = (((giro | 0) % 4) + 4) % 4, e = eje === 1 ? -CUARTO / 2 : eje === 2 ? CUARTO / 2 : 0, a = (t * CUARTO) / 2;
    if (!p || (!e && !t)) return b;
    var j = p.j, N = (j.nodes || []).slice(), k = j.scene | 0;
    var E = (j.scenes || []).map(function (s, i) {
      if (i !== k) return s;
      N.push({ rotation: [Math.cos(a) * Math.sin(e), Math.sin(a) * Math.cos(e), -Math.sin(a) * Math.sin(e), Math.cos(a) * Math.cos(e)], children: s.nodes || [] });
      return Object.assign({}, s, { nodes: [N.length - 1] });
    });
    var d = new TextEncoder().encode(JSON.stringify(Object.assign({}, j, { nodes: N, scenes: E }))), n = Math.ceil(d.length / 4) * 4, resto = b.subarray(p.fin);
    var r = new Uint8Array(CABECERA + n + resto.length).fill(32, CABECERA, CABECERA + n), v = new DataView(r.buffer);
    [0x46546c67, 2, r.length, n, 0x4e4f534a].forEach(function (x, i) { v.setUint32(i * 4, x, true); });
    r.set(d, CABECERA); r.set(resto, CABECERA + n);
    return r;
  }

  /* El paso directo: el panel abre el arcade en otra pestaña, el arcade pide el personaje y el panel se lo manda, sin servidor. Cada uno comprueba
     de qué pestaña y de qué web le hablan. El arcade vive al lado del panel: app.<dominio> y arcade.<dominio>; en otra dirección no hay botón. */
  function web(origen) { return origen.indexOf("//app.") > 0 ? origen.replace("//app.", "//arcade.") : ""; }
  /* v: la ventana del panel; tengo: lo que se hace cuando el arcade dice que lo ha recibido. Devuelve null si el navegador no deja abrir la pestaña.
     Hay que llamarla en la misma pulsación; lo que tarda en prepararse se entrega después. */
  function puente(v, tengo) {
    var sitio = web(v.location.origin), w = sitio ? v.open(sitio + "/?trae=panel", "_blank") : null, dato = null, pedido = false;
    if (!w) return null;
    function manda() { if (pedido && dato) w.postMessage(dato, sitio); }
    function oye(e) {
      if (e.source !== w || e.origin !== sitio || !e.data) return;
      if (e.data.arcade === "pide") { pedido = true; manda(); }
      if (e.data.arcade === "tengo") { suelta(); tengo(); }
    }
    function suelta() { dato = null; v.removeEventListener("message", oye); }
    v.addEventListener("message", oye);
    return { entrega: function (t) { dato = { arcade: "ficha", texto: t }; manda(); }, falla: function () { dato = { arcade: "falla" }; manda(); }, suelta: suelta };
  }
  g.ARCADE = { ORIGINAL: ORIGINAL, GRUPO: GRUPO, cabe: cabe, gira: gira, web: web, deHoja: deHoja, puente: puente, fichero: fichero, glb: glb, vistas: vistas, nombre: nombre, arma: arma };
})(typeof window !== "undefined" ? window : globalThis);
