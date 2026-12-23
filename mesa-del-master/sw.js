/* Crónicas D&D: copia local para abrir la app sin conexión.
   Con red, la página se abre en su última versión; sin red o con la red lenta, desde la copia guardada, y si luego cambia, avisa.
   Imágenes, sonidos y datos se guardan la primera vez que se usan y se refrescan en segundo plano.
   Las llamadas a motores de IA y a Kie.ai nunca pasan por aquí. */
var V = "cronicas-v6";
var ESPERA = 3000; // ms que se espera a la red antes de abrir la copia guardada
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
/* El enlace de una mesa sale del servidor con el manifiesto de esa mesa; el panel, con el suyo. Es la misma versión
   de la página, así que esa línea no cuenta al comparar la copia guardada con la que llega de la red. */
function neutra(t) { return t.replace(/\/api\/mesas\/[a-z0-9]{12}\/manifest/, "manifest.webmanifest"); }
function avisar() {
  self.clients.matchAll({ type: "window" }).then(function (L) { L.forEach(function (w) { w.postMessage({ t: "version" }); }); });
}
self.addEventListener("fetch", function (e) {
  var r = e.request, u = new URL(r.url);
  if (r.method !== "GET" || u.origin !== location.origin) return;
  if (/\/api\//.test(u.pathname)) return; // el sitio de jugadores nunca se sirve de la copia
  if (/\.mp4$/.test(u.pathname)) return; // el vídeo se pide por trozos y una copia entera no sirve para eso: lo lleva el navegador
  var app = /\/(index\.html)?$/.test(u.pathname);
  if (r.mode === "navigate" && !app) return; // otras páginas, como el manual, las abre el navegador sin pasar por la copia
  if (app) {
    /* Con red, la página se pide primero a la red: así una versión nueva se abre a la primera, sin recargar dos veces.
       Si la red no responde en ESPERA milisegundos o falla, sale la copia guardada y, si luego llega otra versión, se avisa. */
    e.respondWith(caches.open(V).then(function (c) {
      return c.match("index.html").then(function (hit) {
        /* La copia se clona antes de entregarla: cuando responda la red, el navegador ya habrá leído su cuerpo
           y no se podría comparar. Sin esto la comparación fallaba en silencio y la copia no se renovaba nunca. */
        var vieja = hit ? hit.clone() : null, servida = false;
        var net = fetch(r).then(limpia).then(function (res) {
          if (!res.ok) return res;
          var marca = function (x) { return x.headers.get("etag") || x.headers.get("last-modified"); };
          var igual = !hit ? Promise.resolve(true) : marca(hit) && marca(res) ? Promise.resolve(marca(hit) === marca(res)) :
            Promise.all([vieja.text(), res.clone().text()]).then(function (t) { return neutra(t[0]) === neutra(t[1]); });
          return igual.then(function (mismo) {
            return c.put("index.html", res.clone()).then(function () {
              if (!mismo && servida) setTimeout(avisar, 3000);
              return res;
            });
          });
        });
        if (!hit) return net;
        e.waitUntil(net.catch(function () {}));
        var tiempo = new Promise(function (ok) { setTimeout(function () { ok(null); }, ESPERA); });
        var buena = net.then(function (res) { return res.ok ? res : null; }, function () { return null; });
        return Promise.race([buena, tiempo]).then(function (res) {
          if (res) return res;
          servida = true;
          return limpia(hit);
        });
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
/* Avisos con la app cerrada. El navegador obliga a enseñar algo en cada uno, aunque no se entienda lo que llega.
   El mismo tipo de aviso de la misma mesa sustituye al anterior. */
self.addEventListener("push", function (e) {
  var d = {};
  try { d = (e.data && e.data.json()) || {}; } catch (z) { d = {}; }
  var m = /^[a-z0-9]{12}$/.test(d.m || "") ? d.m : "";
  e.waitUntil(self.registration.showNotification("Crónicas D&D", {
    body: typeof d.x === "string" && d.x ? d.x.slice(0, 200) : "Hay novedades en tu mesa.",
    tag: String(d.k || "mesa") + m, icon: "img/app/icono-192.png", lang: "es", data: { m: m }
  }));
});
self.addEventListener("notificationclick", function (e) {
  var m = (e.notification.data && e.notification.data.m) || "";
  e.notification.close();
  e.waitUntil(self.clients.matchAll({ type: "window", includeUncontrolled: true }).then(function (L) {
    var w = L.filter(function (x) { return new URL(x.url).searchParams.get("m") === m; })[0];
    return m && w ? w.focus() : self.clients.openWindow(m ? "./?m=" + m : "./");
  }));
});
