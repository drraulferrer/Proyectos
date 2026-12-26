/* Crónicas D&D: copia local para abrir la app sin conexión.
   Con red, la página se abre en su última versión: si la copia guardada ya es la publicada sale ella, sin descargarla otra vez, y si no,
   la de la red. Sin red o con la red lenta, sale la copia y, si luego cambia, avisa.
   Imágenes, sonidos y datos se guardan la primera vez que se usan y se refrescan en segundo plano. Los módulos con ?v= y las fuentes
   no cambian sin cambiar de dirección: una vez comprobados, solo se vuelven a pedir al cabo de un día.
   Las llamadas a motores de IA y a Kie.ai nunca pasan por aquí. */
var V = "cronicas-v6";
var ESPERA = 3000; // ms que se espera a la red antes de abrir la copia guardada
var ASOMO = 300; // ms que se espera a saber qué versión está publicada antes de empezar a bajar la página por si acaso
var HORA = 3600000; // lo que valen los módulos: la marca publicada solo mira la página, y uno que cambie sin cambiar su ?v= no puede tardar más
var DIA = 86400000; // lo que vale una comprobación: después se vuelve a pedir por detrás
var BASE = ["manifest.webmanifest", "img/app/icono-192.png", "img/app/icono-512.png", "img/app/sobre.jpg", "img/app/lacre.webp", "img/app/papel.jpg"];
/* El servidor redirige /index.html a /. Una respuesta que llega tras una redirección lleva la marca «redirected», y el navegador
   se niega a abrir una página con ella si se la entrega el service worker: la carga fallaba una vez hasta que la copia se renovaba.
   Por eso la página se guarda y se entrega siempre como una respuesta nueva, sin esa marca. */
function limpia(res) {
  if (!res || !res.redirected) return Promise.resolve(res);
  return res.blob().then(function (b) { return new Response(b, { status: res.status, statusText: res.statusText, headers: res.headers }); });
}
/* Qué versión hay publicada lo dice GET /api/version: la página llega sin marca y no se puede comparar sin bajarla entera.
   Aquí se apunta cada respuesta como un tramo { m: marca, d: desde, h: hasta } en el que esa marca estuvo publicada. Lo que se bajó
   entero dentro de un tramo es de esa versión seguro; lo que se bajó a caballo de una publicación queda fuera y se vuelve a pedir.
   La copia de GitHub Pages no tiene /api, así que no hay tramos y todo se pide a la red como siempre. */
var TRAMOS = "tramos.json", tramos = null, cola = Promise.resolve();
var FIJO = /[?&]v=[0-9.]+(&|$)|\/fuentes\/[^\/?]+\.(otf|woff2)$/;
/* En estos dominios la raíz es la portada y no la app: lo que diga /api/version no habla de ella. */
var PORTADA = /^(www\.)?cronicasdnd\.com$/;
function leeTramos(c) {
  if (tramos) return Promise.resolve(tramos);
  return c.match(TRAMOS).then(function (r) { return r ? r.json() : []; }).catch(function () { return []; })
    .then(function (L) { return tramos = tramos || L; });
}
/* La marca valía en algún momento entre que se preguntó (ini) y se supo (fin): el tramo empieza en fin y se alarga hasta ini. */
function apunta(c, m, ini, fin) {
  return cola = cola.then(function () { return leeTramos(c); }).then(function (L) {
    var u = L[L.length - 1];
    return u && fin < u.h ? sinFuturo(c, fin).then(function () { return []; }) : L; // el reloj ha retrocedido: lo apuntado ya no vale
  }).then(function (L) {
    var u = L[L.length - 1];
    tramos = u && u.m === m ? L.slice(0, -1).concat({ m: m, d: u.d, h: Math.max(u.h, ini) }) : L.concat({ m: m, d: fin, h: ini }).slice(-12);
    return c.put(TRAMOS, new Response(JSON.stringify(tramos)));
  }).catch(function () {});
}
/* Una copia bajada "después" de saberse la marca nueva es de un reloj que se ha atrasado: su hora no vale. */
function sinFuturo(c, fin) {
  return c.match("index.html").then(function (hit) {
    if (!hit || !(visto(hit)[1] > fin)) return;
    var h = new Headers(hit.headers); h.delete("x-visto");
    return hit.blob().then(function (b) { return c.put("index.html", new Response(b, { status: hit.status, statusText: hit.statusText, headers: h })); });
  });
}
function apuntaDe(c, res, ini) {
  var fin = Date.now();
  if (!res.ok || PORTADA.test(location.hostname)) return Promise.resolve("");
  return res.json().then(function (j) {
    var m = j && j.data && j.data.p || "";
    if (m) apunta(c, m, ini, fin); // se guarda en "cola": quien contesta a la página no espera al disco
    return m;
  });
}
function pregunta(c) {
  var ini = Date.now();
  return fetch("api/version", { cache: "no-store" }).then(function (res) { return apuntaDe(c, res, ini); }).catch(function () { return ""; });
}
/* Copia de una respuesta con la hora a la que se bajó. Es una respuesta nueva, así que tampoco lleva la marca «redirected». */
function sella(b, res, ini, mesa) {
  var h = new Headers(res.headers);
  h.set("x-visto", ini + "," + Date.now());
  h.set("x-mesa", mesa || "");
  return new Response(b, { status: res.status, statusText: res.statusText, headers: h });
}
function guarda(c, r, res, ini) { return res.blob().then(function (b) { return c.put(r, sella(b, res, ini)); }); }
/* Al instalarse con la app ya abierta, sus módulos están en la memoria del navegador: se copian de ahí, sin red. Si esa página es la misma
   que se acaba de bajar, son de la versión publicada; si no, se guardan sin comprobar y se pedirán en la visita siguiente. */
function deLaMemoria(url) {
  return fetch(url, { cache: "only-if-cached", mode: "same-origin" }).then(function (res) { return res.ok ? res : null; }, function () { return null; });
}
function recoge(c, texto, cuando) {
  return self.clients.matchAll({ type: "window", includeUncontrolled: true }).then(function (L) {
    var w = L.filter(function (x) { return /\/(index\.html)?$/.test(new URL(x.url).pathname); })[0];
    return w && deLaMemoria(w.url).then(function (res) { return res && res.text(); }).then(function (t) {
      var ini = t && neutra(t) === neutra(texto) ? cuando : 0;
      return Promise.all((texto.match(/(src|href)="[^":]+\?v=[0-9.]+"/g) || []).map(function (x) {
        var url = new URL(x.replace(/^[^"]*"|"$/g, ""), w.url).href;
        return c.match(url).then(function (hit) {
          return hit || deLaMemoria(url).then(function (res) { return res && guarda(c, url, res, ini); });
        });
      }));
    });
  }).catch(function () {});
}
function visto(res) { return (res.headers.get("x-visto") || "").split(",").map(Number); }
function versionDe(L, res) {
  var x = visto(res);
  return L.reduce(function (m, t) { return x[1] && t.d <= x[0] && x[1] <= t.h ? t.m : m; }, "");
}
function reciente(res, dura) { var hace = Date.now() - visto(res)[1]; return hace >= 0 && hace < (dura || DIA); }
self.addEventListener("install", function (e) {
  e.waitUntil(caches.open(V).then(function (c) {
    var ini, texto = "";
    return c.addAll(BASE).then(function () { return pregunta(c); })
      .then(function () { ini = Date.now(); return fetch("./", { cache: "reload" }); })
      .then(function (res) { if (res && res.ok) return res.blob().then(function (b) {
        var copia = sella(b, res, ini);
        return copia.clone().text().then(function (t) { texto = t; return c.put("index.html", copia); });
      }); })
      .then(function () { return recoge(c, texto, ini); })
      .then(function () { return pregunta(c); }).then(function () { return cola; });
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
/* La copia, con el manifiesto que el servidor pone en esa dirección (functions/_middleware.js): Safari en iPhone se queda con el del HTML. */
function mesaDe(u) { return (/(?:^\?|&)m=([a-z0-9]{12})(?:&|$)/.exec(u.search || "") || [])[1] || ""; }
function paraMesa(hit, mesa) {
  if (hit.headers.get("x-mesa") === mesa) return limpia(hit); // sin apuntar, es de una versión anterior y puede ser de cualquier mesa
  return hit.text().then(function (t) {
    return new Response(neutra(t).replace('rel="manifest" href="manifest.webmanifest"', 'rel="manifest" href="' + (mesa ? "/api/mesas/" + mesa + "/manifest" : "manifest.webmanifest") + '"'),
      { status: hit.status, statusText: hit.statusText, headers: hit.headers });
  });
}
function avisar() {
  self.clients.matchAll({ type: "window" }).then(function (L) { L.forEach(function (w) { w.postMessage({ t: "version" }); }); });
}
/* Con red, una versión nueva se abre a la primera, sin recargar dos veces. Si se sabe de qué versión es la copia, se pregunta cuál está
   publicada: si es la misma sale la copia; si es otra, o tarda en saberse, la página se pide a la red. */
function abre(e, c, hit, version, mesa) {
  var e1 = { servida: false, corte: new AbortController() }, bajada = null;
  function baja() { return bajada = bajada || deRed(e, c, hit, version, mesa, e1); }
  if (!version) return baja();
  var igual = pregunta(c).then(function (m) { return m === version; });
  var asomo = new Promise(function (ok) { setTimeout(function () { ok(false); }, ASOMO); });
  return Promise.race([igual, asomo]).then(function (si) {
    if (si) { e.waitUntil(cola); return true; }
    var red = baja();
    return Promise.race([igual.then(function (tarde) { return tarde || red; }), red]);
  }).then(function (res) {
    if (res !== true) return res;
    e1.servida = true;
    if (reciente(hit)) e1.corte.abort(); // si ya se estaba bajando por si acaso, sobra
    else if (!bajada) e.waitUntil(baja().catch(function () {}));
    return paraMesa(hit.clone(), mesa);
  });
}
/* Si la red no responde en ESPERA milisegundos o falla, sale la copia guardada y, si luego llega otra versión, se avisa. */
function deRed(e, c, hit, version, mesa, e1) {
  var r = e.request, ini = Date.now();
  /* La copia se clona antes de entregarla: cuando responda la red, el navegador ya habrá leído su cuerpo
     y no se podría comparar. Sin esto la comparación fallaba en silencio y la copia no se renovaba nunca. */
  var vieja = hit ? hit.clone() : null;
  var net = fetch(r, { signal: e1.corte.signal }).then(function (res) {
    if (!res.ok) return limpia(res);
    return res.blob().then(function (b) {
      var copia = sella(b, res, ini, mesa);
      var marca = function (x) { return x.headers.get("etag") || x.headers.get("last-modified"); };
      var igual = !hit ? Promise.resolve(true) : marca(hit) && marca(res) ? Promise.resolve(marca(hit) === marca(res)) :
        Promise.all([vieja.text(), copia.clone().text()]).then(function (t) { return neutra(t[0]) === neutra(t[1]); });
      return igual.then(function (mismo) {
        /* Se ha publicado otra versión y aun así ha llegado la página de antes: esta copia no se da por comprobada. */
        if (mismo && version && tramos && tramos.length && tramos[tramos.length - 1].m !== version) copia.headers.delete("x-visto");
        return c.put("index.html", copia.clone()).then(function () {
          if (!mismo && e1.servida) setTimeout(avisar, 3000);
          return copia;
        });
      });
    });
  });
  if (!hit) return net;
  e.waitUntil(net.catch(function () {}));
  var tiempo = new Promise(function (ok) { setTimeout(function () { ok(null); }, ESPERA); });
  var buena = net.then(function (res) { return res.ok ? res : null; }, function () { return null; });
  return Promise.race([buena, tiempo]).then(function (res) {
    if (res) return res;
    e1.servida = true;
    return paraMesa(hit.clone(), mesa);
  });
}
self.addEventListener("fetch", function (e) {
  var r = e.request, u = new URL(r.url);
  if (r.method !== "GET" || u.origin !== location.origin) return;
  if (/\/api\/version$/.test(u.pathname)) { // va a la red como el resto de /api; solo se toma nota de lo que contesta
    var t0 = Date.now();
    e.respondWith(fetch(r).then(function (res) {
      var otra = res.clone();
      e.waitUntil(caches.open(V).then(function (c) { return apuntaDe(c, otra, t0); }).then(function () { return cola; }).catch(function () {}));
      return res;
    }));
    return;
  }
  if (/\/api\//.test(u.pathname)) return; // el sitio de jugadores nunca se sirve de la copia
  if (/\.mp4$/.test(u.pathname)) return; // el vídeo se pide por trozos y una copia entera no sirve para eso: lo lleva el navegador
  var app = /\/(index\.html)?$/.test(u.pathname);
  if (r.mode === "navigate" && !app) return; // otras páginas, como el manual, las abre el navegador sin pasar por la copia
  if (app) {
    e.respondWith(caches.open(V).then(function (c) {
      return Promise.all([c.match("index.html"), leeTramos(c)]).then(function (x) {
        return abre(e, c, x[0], x[0] ? versionDe(x[1], x[0]) : "", mesaDe(u));
      });
    }));
    return;
  }
  var fijo = FIJO.test(u.pathname + u.search);
  e.respondWith(caches.open(V).then(function (c) {
    return Promise.all([c.match(r), fijo ? leeTramos(c) : []]).then(function (x) {
      var hit = x[0], ini = Date.now();
      if (hit && fijo && versionDe(x[1], hit) && reciente(hit, HORA)) return hit;
      var net = fetch(r, fijo ? { cache: "no-cache" } : undefined).then(function (res) {
        if (res.ok && fijo) e.waitUntil(guarda(c, r, res.clone(), ini).catch(function () {}));
        else if (res.ok) c.put(r, res.clone());
        return res;
      });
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
