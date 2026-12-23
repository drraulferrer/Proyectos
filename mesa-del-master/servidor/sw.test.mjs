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
  assert.equal(await igual.pedir("/?m=abcd1234efgh"), panel);
  assert.deepEqual(igual.mensajes, []);
  const vuelta = montar({ guardada: pagina(mesa), red: pagina(panel), tarda: true });
  await vuelta.pedir("/");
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
