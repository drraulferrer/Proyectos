/* Crónicas D&D: bajar los dos ficheros grandes del detector de posturas (unos 10 MB por la red).
   Hay redes que cortan a los pocos segundos lo que llega de Cloudflare. Si pasa, se piden a la copia de GitHub Pages, y lo bajado se guarda para no repetirlo. */
(function (g) {
  "use strict";
  var DET = "terceros/mediapipe/", RESERVA = "https://drraulferrer.github.io/Proyectos/mesa-del-master/", VER = "?v=1.5.0";
  var TAM = { "wasm/vision_wasm_internal.wasm": 13793926, "pose_landmarker_lite.task": 5777746 };

  function entera(pide, u, n) {
    return Promise.resolve().then(function () { return pide(u); }).then(function (r) { if (!r.ok) throw new Error("respuesta " + r.status); return r.arrayBuffer(); })
      .then(function (b) { if (b.byteLength !== n) throw new Error("incompleta: " + b.byteLength + " de " + n); return b; });
  }
  /* x = { base, pide(url), copia: { saca(url), mete(url, bytes) } } */
  function trae(f, x) {
    var n = TAM[f], u = x.base + DET + f + VER;
    return Promise.resolve().then(function () { return x.copia.saca(u); }).catch(function () { return null; }).then(function (b) {
      if (b && b.byteLength === n) return b;
      return entera(x.pide, u, n).catch(function (e) {
        console.warn("detector: la web propia no ha servido " + f + ", va la copia de GitHub", String(e && e.message || e));
        return entera(x.pide, RESERVA + DET + f + VER, n);
      }).then(function (b2) {
        return Promise.resolve().then(function () { return x.copia.mete(u, b2); }).catch(function (e) { console.warn("detector: no se ha podido guardar " + f, String(e && e.message || e)); }).then(function () { return b2; });
      });
    }).catch(function (e) { var z = new Error(f + ": " + (e && e.message || e)); z.name = "DescargaError"; throw z; });
  }
  /* En la caché del service worker (sw.js), que es la única que no se borra al actualizarse la app. */
  function cache() { return caches.keys().then(function (K) { return caches.open(K.filter(function (k) { return /^cronicas-/.test(k); })[0] || "cronicas-detector"); }); }
  function navegador() {
    return { base: new URL("./", location.href).href, pide: function (u) { return fetch(u); }, copia: {
      saca: function (u) { return cache().then(function (c) { return c.match(u); }).then(function (r) { return r ? r.arrayBuffer() : null; }); },
      mete: function (u, b) { return cache().then(function (c) { return c.put(u, new Response(b)); }); }
    } };
  }
  g.ACTIVO_RED = { TAM: TAM, trae: trae, navegador: navegador };
})(typeof window !== "undefined" ? window : globalThis);
