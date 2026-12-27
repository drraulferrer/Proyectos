import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const CODIGO = readFileSync(new URL("../sw.js", import.meta.url), "utf8");

/* Monta el service worker con una caché, una red y unas ventanas de mentira. */
function montar({ guardada, red, falla, tarda }) {
  let abrir; const puerta = new Promise((ok) => { abrir = ok; });
  const oyentes = {}, mensajes = [], almacen = new Map(), esperas = [];
  if (guardada) almacen.set("index.html", guardada);
  const cache = {
    match: async (k) => { const r = almacen.get(typeof k === "string" ? k : k.url); return r ? r.clone() : undefined; },
    put: async (k, v) => { almacen.set(typeof k === "string" ? k : k.url, v); },
    addAll: async () => {},
  };
  const self = {
    addEventListener: (t, f) => { oyentes[t] = f; },
    skipWaiting: async () => {},
    clients: { claim: async () => {}, matchAll: async () => [{ postMessage: (m) => mensajes.push(m) }] },
  };
  const caches = { open: async () => cache, keys: async () => [], delete: async () => true, match: (k) => cache.match(k) };
  const fetch = async () => { if (tarda) await puerta; if (falla) throw new Error("sin red"); return red.clone(); };
  const reloj = [];
  new Function("self", "caches", "fetch", "location", "setTimeout", "URL", "Response", "Promise", CODIGO)(
    self, caches, fetch, { origin: "https://app.test" }, (f) => { reloj.push(f); }, URL, Response, Promise);
  const pedir = async (ruta) => {
    let respuesta;
    oyentes.fetch({
      request: { url: "https://app.test" + ruta, method: "GET", mode: "navigate" },
      respondWith: (p) => { respuesta = p; },
      waitUntil: (p) => { esperas.push(p); },
    });
    if (tarda) { await new Promise((ok) => setImmediate(ok)); reloj.splice(0).forEach((f) => f()); }
    const r = await respuesta;
    if (tarda) { const leido = await r.text(); abrir(); await Promise.all(esperas); reloj.splice(0).forEach((f) => f()); await new Promise((ok) => setImmediate(ok)); return leido; }
    await Promise.all(esperas);
    reloj.splice(0).forEach((f) => f());
    await new Promise((ok) => setImmediate(ok));
    return r;
  };
  const instalar = async () => { let p; oyentes.install({ waitUntil: (x) => { p = x; } }); await p; };
  return { pedir, instalar, mensajes, almacen };
}

const pagina = (texto, etag) => new Response(texto, { status: 200, headers: etag ? { etag } : {} });

test("con red, la página nueva se abre a la primera aunque haya copia guardada, y no hace falta avisar", async () => {
  const sw = montar({ guardada: pagina("vieja", "a"), red: pagina("nueva", "b") });
  assert.equal(await (await sw.pedir("/")).text(), "nueva");
  assert.equal(await sw.almacen.get("index.html").text(), "nueva");
  assert.deepEqual(sw.mensajes, []);
});

test("si la versión es la misma no se avisa", async () => {
  const sw = montar({ guardada: pagina("igual", "a"), red: pagina("igual", "a") });
  assert.equal(await (await sw.pedir("/?m=abc")).text(), "igual");
  assert.deepEqual(sw.mensajes, []);
});

test("si la red tarda, sale la copia y, sin cabecera de versión, se compara el contenido para avisar", async () => {
  const cambia = montar({ guardada: pagina("uno"), red: pagina("dos"), tarda: true });
  assert.equal(await cambia.pedir("/"), "uno");
  assert.deepEqual(cambia.mensajes, [{ t: "version" }]);
  const igual = montar({ guardada: pagina("uno"), red: pagina("uno"), tarda: true });
  await igual.pedir("/");
  assert.deepEqual(igual.mensajes, []);
});

test("la página de una mesa y la del panel, que solo se distinguen en el manifiesto, cuentan como la misma versión", async () => {
  const panel = '<link rel="manifest" href="manifest.webmanifest"><body>v1', mesa = '<link rel="manifest" href="/api/mesas/abcd1234efgh/manifest"><body>v1';
  const igual = montar({ guardada: pagina(panel), red: pagina(mesa), tarda: true });
  assert.equal(await igual.pedir("/?m=abcd1234efgh"), mesa, "la copia sale con el manifiesto de la mesa que se abre");
  assert.deepEqual(igual.mensajes, []);
  const vuelta = montar({ guardada: pagina(mesa), red: pagina(panel), tarda: true });
  assert.equal(await vuelta.pedir("/"), panel, "y el panel, con el suyo aunque la copia sea de una mesa");
  assert.deepEqual(vuelta.mensajes, []);
  const nueva = montar({ guardada: pagina(panel), red: pagina(mesa.replace("v1", "v2")), tarda: true });
  await nueva.pedir("/?m=abcd1234efgh");
  assert.deepEqual(nueva.mensajes, [{ t: "version" }], "una versión nueva de verdad sí avisa");
});

test("la espera a la red está acotada a unos segundos", () => {
  assert.match(CODIGO, /var ESPERA = 3000;/);
});

test("sin copia guardada se espera a la red y no se avisa", async () => {
  const sw = montar({ red: pagina("primera", "a") });
  assert.equal(await (await sw.pedir("/")).text(), "primera");
  assert.equal(await sw.almacen.get("index.html").text(), "primera");
  assert.deepEqual(sw.mensajes, []);
});

test("sin red, la copia guardada sigue abriendo la app", async () => {
  const sw = montar({ guardada: pagina("vieja", "a"), falla: true });
  assert.equal(await (await sw.pedir("/")).text(), "vieja");
  assert.deepEqual(sw.mensajes, []);
});

test("una respuesta de error de la red no pisa la copia", async () => {
  const sw = montar({ guardada: pagina("vieja", "a"), red: new Response("caído", { status: 503 }) });
  assert.equal(await (await sw.pedir("/")).text(), "vieja");
  assert.equal(await sw.almacen.get("index.html").text(), "vieja");
  assert.deepEqual(sw.mensajes, []);
});

test("otra página, como el manual, no se sirve de la copia de la app ni la pisa", async () => {
  const sw = montar({ guardada: pagina("app", "a"), red: pagina("manual", "m") });
  assert.equal(await sw.pedir("/manual.html?m=abc"), undefined);
  assert.equal(await sw.almacen.get("index.html").text(), "app");
  assert.deepEqual(sw.mensajes, []);
});

test("la copia se renueva aunque el navegador ya haya leído la página guardada antes de que responda la red", async () => {
  const sw = montar({ guardada: pagina("vieja"), red: pagina("nueva"), tarda: true });
  assert.equal(await sw.pedir("/"), "vieja");
  assert.equal(await sw.almacen.get("index.html").text(), "nueva");
  assert.deepEqual(sw.mensajes, [{ t: "version" }]);
});

/* Una respuesta que llegó tras una redirección, como la de /index.html → / en Cloudflare Pages.
   El navegador se niega a abrir una página con una respuesta así si se la entrega el service worker. */
function redirigida(texto, etag) {
  const r = pagina(texto, etag);
  Object.defineProperty(r, "redirected", { value: true });
  r.clone = () => redirigida(texto, etag);
  return r;
}

test("una respuesta redirigida se guarda limpia, sin la marca de redirección", async () => {
  const sw = montar({ guardada: pagina("vieja", "a"), red: redirigida("nueva", "b") });
  await sw.pedir("/index.html");
  const copia = sw.almacen.get("index.html");
  assert.equal(copia.redirected, false);
  assert.equal(copia.headers.get("etag"), "b");
  assert.equal(await copia.text(), "nueva");
});

test("sin copia guardada, una respuesta redirigida se entrega limpia", async () => {
  const sw = montar({ red: redirigida("primera", "a") });
  const r = await sw.pedir("/index.html");
  assert.equal(r.redirected, false);
  assert.equal(await r.text(), "primera");
});

test("una copia redirigida guardada por una versión anterior se entrega limpia", async () => {
  const sw = montar({ guardada: redirigida("vieja", "a"), falla: true });
  const r = await sw.pedir("/");
  assert.equal(r.redirected, false);
  assert.equal(await r.text(), "vieja");
});

test("al instalarse guarda la página limpia aunque la red la traiga redirigida", async () => {
  const sw = montar({ red: redirigida("instalada", "a") });
  await sw.instalar();
  const copia = sw.almacen.get("index.html");
  assert.equal(copia.redirected, false);
  assert.equal(await copia.text(), "instalada");
});

/* Una red de verdad en pequeño: lo publicado cambia, /api/version dice su marca y cada petición queda apuntada.
   El reloj es de mentira para poder mirar qué pasa un día después. */
function mundo({ api = true, copia } = {}) {
  let ahora = 1e12, pub = "A", red = true, rezaga = "";
  const oyentes = {}, mensajes = [], almacen = new Map(copia || []), pedidas = [], alBajar = [], ventanas = [], http = new Map();
  const clave = (k) => new URL(typeof k === "string" ? k : k.url, "https://app.test/").href;
  const cache = {
    match: async (k) => { const r = almacen.get(clave(k)); return r ? r.clone() : undefined; },
    put: async (k, v) => { almacen.set(clave(k), new Response(await v.arrayBuffer(), { status: v.status, headers: v.headers })); },
    addAll: async () => {},
  };
  const self = {
    addEventListener: (t, f) => { oyentes[t] = f; }, skipWaiting: async () => {},
    clients: { claim: async () => {}, matchAll: async () => ventanas.map((url) => ({ url, postMessage: (m) => mensajes.push(m) })) },
  };
  const html = (v, m) => '<link rel="manifest" href="' + (m ? "/api/mesas/" + m + "/manifest" : "manifest.webmanifest") + '"><script src="uno.js?v=' + (v === "A" ? 1 : 2) + '"></script>' + v;
  const contesta = (u) => {
    const v = u.pathname !== "/api/version" && rezaga || pub;
    if (u.pathname === "/api/version") return api ? Response.json({ data: { p: "marca-" + v } }) : new Response("", { status: 404 });
    if (u.pathname === "/") return new Response(html(v, (/[?&]m=([a-z0-9]{12})/.exec(u.search) || [])[1]), { headers: { "content-type": "text/html" } });
    return new Response(u.pathname + " de " + v);
  };
  const fetch = async (k, o) => {
    const u = new URL(clave(k)); ahora += 5;
    if (o && o.cache === "only-if-cached") { const h = http.get(u.href); if (!h) throw new TypeError("no está"); return new Response(h); }
    if (!red) throw new Error("sin red");
    pedidas.push(u.pathname + u.search);
    const r = contesta(u); if (alBajar.length && u.pathname === "/") alBajar.shift()();
    ahora += 5; return r;
  };
  class Reloj extends Date { static now() { return ahora; } }
  let plazos = [];
  const arranca = () => new Function("self", "caches", "fetch", "location", "setTimeout", "Date", CODIGO)(self,
    { open: async () => cache, keys: async () => [], delete: async () => true }, fetch, { origin: "https://app.test", hostname: "app.test", href: "https://app.test/sw.js" }, (f, ms) => { plazos.push([ms, f]); }, Reloj);
  arranca();
  const pide = async (ruta, mode = "no-cors") => {
    let resp; const esperas = [];
    ahora += 1000; oyentes.fetch({ request: { url: "https://app.test" + ruta, method: "GET", mode }, respondWith: (p) => { resp = p; }, waitUntil: (p) => { esperas.push(p); } });
    const r = await resp, t = r && (await r.text()); for (let i = 0; i < esperas.length; i++) await esperas[i];
    return t;
  };
  /* Una visita entera: la página, su módulo y la pregunta de version.js al terminar. Devuelve lo que se ve y lo que se pidió. */
  const visita = async (ruta = "/") => {
    pedidas.length = 0; plazos = [];
    const pagina = await pide(ruta, "navigate"), src = /src="([^"]+)"/.exec(pagina)[1], modulo = await pide("/" + src);
    await pide("/api/version").catch(() => {});
    return { pagina, modulo, pedidas: pedidas.slice() };
  };
  const instala = async () => { let p; oyentes.install({ waitUntil: (x) => { p = x; } }); await p; };
  return { visita, instala, pide, html, http, ventanas, mensajes, almacen, alBajar, pedidas, pasa: (ms) => { ahora += ms; }, publica: (v, paginaDe) => { pub = v; rezaga = paginaDe || ""; }, corta: () => { red = false; }, renace: arranca };
}

test("si lo publicado no ha cambiado, la página sale de la copia sin descargarla", async () => {
  const w = mundo(); await w.instala();
  const v = await w.visita();
  assert.equal(v.pagina, w.html("A"));
  assert.ok(!v.pedidas.includes("/"), v.pedidas.join(" "));
});

test("tras publicar, la primera visita ya enseña la versión nueva, sin aviso, y la siguiente sale de la copia", async () => {
  const w = mundo(); await w.instala(); await w.visita(); w.publica("B");
  assert.equal((await w.visita()).pagina, w.html("B"));
  assert.deepEqual(w.mensajes, []);
  const v = await w.visita();
  assert.equal(v.pagina, w.html("B"));
  assert.ok(!v.pedidas.includes("/"));
});

test("sin red abre igual, con la página y los módulos de la misma versión", async () => {
  const w = mundo(); await w.instala(); await w.visita(); w.corta();
  const v = await w.visita();
  assert.equal(v.pagina, w.html("A")); assert.equal(v.modulo, "/uno.js de A");
});

test("si se publica mientras se descarga la página, esa copia no se da por buena", async () => {
  const w = mundo(); await w.instala(); await w.visita(); w.publica("B");
  w.alBajar.push(() => w.publica("C"));
  await w.visita(); // la página es la B, pero al terminar ya está publicada la C
  assert.equal((await w.visita()).pagina, w.html("C"));
});

test("sin marca que preguntar (GitHub Pages) la página se pide siempre a la red", async () => {
  const w = mundo({ api: false }); await w.instala(); await w.visita(); w.publica("B");
  const v = await w.visita();
  assert.equal(v.pagina, w.html("B")); assert.ok(v.pedidas.includes("/"));
  assert.equal(v.pedidas.filter((x) => x === "/api/version").length, 1, "el service worker no pregunta por su cuenta");
});

test("la copia sale con el manifiesto de la mesa que se abre, como la manda el servidor", async () => {
  const w = mundo(); await w.instala(); const m = "abcd1234efgh";
  const v = await w.visita("/?m=" + m);
  assert.equal(v.pagina, w.html("A", m)); assert.ok(!v.pedidas.some((x) => x.startsWith("/?")));
  w.publica("B"); await w.visita("/?m=" + m); await w.visita("/?m=" + m);
  assert.equal((await w.visita("/")).pagina, w.html("B"));
  assert.equal((await w.visita("/?m=zzzz1234efgh")).pagina, w.html("B", "zzzz1234efgh"));
});

test("la copia se da por buena un día; después sale igual y se comprueba por detrás", async () => {
  const w = mundo(); await w.instala(); await w.visita(); w.pasa(25 * 3600e3);
  const v = await w.visita();
  assert.equal(v.pagina, w.html("A")); assert.ok(v.pedidas.includes("/"));
  assert.ok(!(await w.visita()).pedidas.includes("/"));
});

test("lo que sabe el service worker sobrevive a que el navegador lo apague", async () => {
  const w = mundo(); await w.instala(); await w.visita(); w.renace();
  assert.ok(!(await w.visita()).pedidas.includes("/"));
});

test("si la marca ya es la nueva y la página que llega es todavía la de antes, no se queda con ella", async () => {
  const w = mundo(); await w.instala(); await w.visita(); w.publica("B", "A");
  assert.equal((await w.visita()).pagina, w.html("A"));
  w.publica("B");
  assert.equal((await w.visita()).pagina, w.html("B"));
});

test("un módulo con ?v= ya comprobado sale de la copia sin volver a pedirlo", async () => {
  const w = mundo(); await w.instala(); await w.visita(); await w.visita();
  assert.deepEqual((await w.visita()).pedidas, ["/api/version", "/api/version"]);
  w.publica("B");
  const v = await w.visita();
  assert.equal(v.modulo, "/uno.js de B", "el módulo que cambia de dirección se baja");
  assert.deepEqual((await w.visita()).pedidas, ["/api/version", "/api/version"]);
});

test("un módulo bajado a caballo de una publicación no se da por bueno: se vuelve a pedir", async () => {
  const w = mundo(); await w.instala(); await w.visita(); w.publica("B", "A");
  await w.pide("/dos.js?v=2"); // la dirección es nueva y el contenido, todavía el de antes
  w.publica("B"); await w.visita();
  assert.equal(await w.pide("/dos.js?v=2"), "/dos.js de A");
  assert.equal(await w.pide("/dos.js?v=2"), "/dos.js de B");
});

test("los módulos comprobados se vuelven a pedir por detrás al cabo de una hora, por si uno cambió sin cambiar su ?v=", async () => {
  const w = mundo(); await w.instala(); await w.visita(); await w.visita(); w.pasa(59 * 60e3);
  assert.ok(!(await w.visita()).pedidas.includes("/uno.js?v=1"));
  w.pasa(2 * 60e3);
  assert.ok((await w.visita()).pedidas.includes("/uno.js?v=1"));
  assert.ok(!(await w.visita()).pedidas.includes("/uno.js?v=1"));
});

test("lo que no lleva versión en la dirección se sigue refrescando en cada uso; las fuentes, no", async () => {
  const w = mundo(); await w.instala(); await w.visita();
  for (const f of ["/img/a.webp", "/fuentes/a.otf"]) await w.pide(f);
  await w.visita(); w.pedidas.length = 0;
  for (const f of ["/img/a.webp", "/fuentes/a.otf"]) await w.pide(f);
  assert.deepEqual(w.pedidas, ["/img/a.webp"]);
});

/* El fallo de las fotos de la tienda (27-dic-2026): el catálogo se pedía sin ?v= y el móvil que ya lo tenía guardado pintaba el de antes. */
test("tras publicar, un fichero de datos sin versión sale la primera vez de la copia vieja; con su marca en la dirección llega el nuevo", async () => {
  const w = mundo(); await w.instala(); await w.visita();
  await w.pide("/data/srd-equipo.json");
  w.publica("B"); await w.visita();
  assert.equal(await w.pide("/data/srd-equipo.json"), "/data/srd-equipo.json de A");
  assert.equal(await w.pide("/data/srd-equipo.json?v=3413445331"), "/data/srd-equipo.json de B");
  w.pedidas.length = 0;
  assert.equal(await w.pide("/data/srd-equipo.json?v=3413445331"), "/data/srd-equipo.json de B");
});

test("al instalarse se queda con los módulos que acaba de bajar la página abierta, sin pedirlos a la red", async () => {
  const w = mundo(); w.ventanas.push("https://app.test/?m=abcd1234efgh");
  w.http.set("https://app.test/?m=abcd1234efgh", w.html("A", "abcd1234efgh")); w.http.set("https://app.test/uno.js?v=1", "/uno.js de A");
  await w.instala();
  assert.deepEqual(w.pedidas, ["/api/version", "/", "/api/version"]);
  assert.deepEqual((await w.visita()).pedidas, ["/api/version", "/api/version"]);
});

test("si la página abierta es de otra versión que la publicada, sus módulos no se dan por comprobados", async () => {
  const w = mundo(); w.ventanas.push("https://app.test/");
  w.http.set("https://app.test/", w.html("A")); w.http.set("https://app.test/uno.js?v=2", "a medias"); w.publica("B");
  await w.instala();
  assert.ok((await w.visita()).pedidas.includes("/uno.js?v=2"));
});

test("si el reloj se atrasa y después se publica, no se queda con la página de antes", async () => {
  const w = mundo(); await w.instala(); await w.visita(); await w.visita();
  w.pasa(-3600e3); w.publica("B"); await w.pide("/api/version"); w.pasa(2 * 3600e3); await w.pide("/api/version");
  assert.equal((await w.visita()).pagina, w.html("B"));
});

test("con el reloj atrasado y la vuelta a una versión anterior, no se da por buena la página retirada", async () => {
  const w = mundo(); await w.instala(); await w.visita(); w.pasa(2 * 3600e3); await w.visita();
  w.pasa(-3600e3); w.publica("B"); assert.equal(await w.pide("/", "navigate"), w.html("B")); // se cierra antes de que version.js pregunte
  w.publica("A"); assert.equal((await w.visita()).pagina, w.html("A"));
});
