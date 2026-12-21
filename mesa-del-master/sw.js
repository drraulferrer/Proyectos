/* Crónicas D&D: copia local para abrir la app sin conexión.
   La página se abre desde la última copia guardada y se refresca por detrás; si cambia, la página avisa.
   Imágenes, sonidos y datos se guardan la primera vez que se usan y se refrescan en segundo plano.
   Las llamadas a motores de IA y a Kie.ai nunca pasan por aquí. */
var V = "cronicas-v5";
var BASE = ["manifest.webmanifest", "img/app/icono-192.png", "img/app/icono-512.png", "img/app/sobre.jpg", "img/app/lacre.webp", "img/app/papel.jpg"];
/* El servidor redirige /index.html a /. Una respuesta que llega tras una redirección lleva la marca «redirected», y el navegador
   se niega a abrir una página con ella si se la entrega el service worker: la carga fallaba una vez hasta que la copia se renovaba.
   Por eso la página se guarda y se entrega siempre como una respuesta nueva, sin esa marca. */
function limpia(res) {
  if (!res || !res.redirected) return Promise.resolve(res);
  return res.blob().then(function (b) { return new Response(b, { status: res.status, statusText: res.statusText, headers: res.headers }); });
}
self.addEventListener("install", function (e) {
  e.waitUntil(caches.open(V).then(function (c) {
    return c.addAll(BASE).then(function () { return fetch("./", { cache: "reload" }); }).then(limpia)
      .then(function (res) { if (res && res.ok) return c.put("index.html", res); });
  }).then(function () { return self.skipWaiting(); }));
});
self.addEventListener("activate", function (e) {
  e.waitUntil(caches.keys().then(function (K) {
    return Promise.all(K.filter(function (k) { return k !== V; }).map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});
function avisar() {
  self.clients.matchAll({ type: "window" }).then(function (L) { L.forEach(function (w) { w.postMessage({ t: "version" }); }); });
}
self.addEventListener("fetch", function (e) {
  var r = e.request, u = new URL(r.url);
  if (r.method !== "GET" || u.origin !== location.origin) return;
  if (/\/api\//.test(u.pathname)) return; // el sitio de jugadores nunca se sirve de la copia
  var app = /\/(index\.html)?$/.test(u.pathname);
  if (r.mode === "navigate" && !app) return; // otras páginas, como el manual, las abre el navegador sin pasar por la copia
  if (app) {
    /* La página se sirve al instante de la copia guardada y se refresca por detrás.
       Si la red trae una versión distinta, se avisa a la página para que ofrezca recargar. */
    e.respondWith(caches.open(V).then(function (c) {
      return c.match("index.html").then(function (hit) {
        /* La copia se clona antes de entregarla: cuando responda la red, el navegador ya habrá leído su cuerpo
           y no se podría comparar. Sin esto la comparación fallaba en silencio y la copia no se renovaba nunca. */
        var vieja = hit ? hit.clone() : null;
        var net = fetch(r).then(limpia).then(function (res) {
          if (!res.ok) return res;
          var marca = function (x) { return x.headers.get("etag") || x.headers.get("last-modified"); };
          var igual = !hit ? Promise.resolve(true) : marca(hit) && marca(res) ? Promise.resolve(marca(hit) === marca(res)) :
            Promise.all([vieja.text(), res.clone().text()]).then(function (t) { return t[0] === t[1]; });
          return igual.then(function (mismo) {
            return c.put("index.html", res.clone()).then(function () {
              if (!mismo) setTimeout(avisar, 3000);
              return res;
            });
          });
        });
        if (hit) { e.waitUntil(net.catch(function () {})); return limpia(hit); }
        return net;
      });
    }));
    return;
  }
  e.respondWith(caches.open(V).then(function (c) {
    return c.match(r).then(function (hit) {
      var net = fetch(r).then(function (res) { if (res.ok) c.put(r, res.clone()); return res; });
      if (hit) { e.waitUntil(net.catch(function () {})); return hit; }
      return net;
    });
  }));
});
