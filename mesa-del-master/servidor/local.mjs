/* Crónicas D&D: servidor de pruebas en tu ordenador, sin Cloudflare.
   Sirve la página y la misma API que en producción, con SQLite en memoria.
   Uso:  node mesa-del-master/servidor/local.mjs [puerto]
   Los datos se pierden al pararlo. No es para jugar: es para probar cambios. */
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { readFileSync } from "node:fs";
import { extname, join, normalize, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { DatabaseSync } from "node:sqlite";
import { atender } from "../functions/api/[[ruta]].js";
import { mesaDe } from "../functions/_middleware.js";

const RAIZ = fileURLToPath(new URL("..", import.meta.url));
const PUERTO = parseInt(process.argv[2], 10) || 8788;
const TIPOS = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".mjs": "text/javascript", ".wasm": "application/wasm", ".json": "application/json", ".jpg": "image/jpeg", ".png": "image/png", ".mp3": "audio/mpeg", ".m4a": "audio/mp4", ".webmanifest": "application/manifest+json", ".css": "text/css", ".otf": "font/otf" };

const sqlite = new DatabaseSync(":memory:");
sqlite.exec(readFileSync(new URL("./esquema.sql", import.meta.url), "utf8"));
const sentencia = (sql, args) => ({
  bind: (...a) => sentencia(sql, a),
  first: async () => sqlite.prepare(sql).get(...args) ?? null,
  all: async () => ({ results: sqlite.prepare(sql).all(...args) }),
  run: async () => {
    const s = sqlite.prepare(sql);
    // como en D1, dentro de un batch también se devuelven las filas
    if (s.columns().length) return { results: s.all(...args), meta: { changes: 0 } };
    const r = s.run(...args);
    return { results: [], meta: { last_row_id: Number(r.lastInsertRowid), changes: Number(r.changes) } };
  },
});
// en local la clave de alta es «local», salvo que se pase otra en CLAVE_ALTA
// la página, y el catálogo de la tienda que el servidor lee para atender las compras desde el móvil
const ASSETS = { fetch: async (req) => new Response(await readFile(join(RAIZ, new URL(req.url).pathname === "/data/srd-equipo.json" ? "data/srd-equipo.json" : "index.html"))) };
const env = { ASSETS, CLAVE_ALTA: process.env.CLAVE_ALTA || "local", DB: { prepare: (sql) => sentencia(sql, []), batch: async (L) => Promise.all(L.map((s) => s.run())) } };

createServer(async (req, res) => {
  try {
    const url = new URL(req.url, "http://localhost:" + PUERTO);
    if (url.pathname.startsWith("/api/")) {
      const trozos = [];
      for await (const t of req) trozos.push(t);
      const r = await atender(new Request(url, { method: req.method, headers: req.headers, body: trozos.length ? Buffer.concat(trozos) : undefined }), env);
      res.writeHead(r.status, Object.fromEntries(r.headers));
      res.end(Buffer.from(await r.arrayBuffer()));
      return;
    }
    if (/^\/jugar\/?$/.test(url.pathname)) { // lo mismo que hace _redirects en producción
      res.writeHead(302, { location: "/#mesa" });
      res.end();
      return;
    }
    const ruta = normalize(join(RAIZ, decodeURIComponent(url.pathname === "/" ? "/index.html" : url.pathname)));
    if (!ruta.startsWith(RAIZ.endsWith(sep) ? RAIZ : RAIZ + sep)) throw Object.assign(new Error("fuera"), { code: "ENOENT" });
    let datos = await readFile(ruta);
    const mesa = mesaDe(url.pathname, url.search); // lo que hace HTMLRewriter en producción
    if (mesa) datos = String(datos).replace('rel="manifest" href="manifest.webmanifest"', 'rel="manifest" href="/api/mesas/' + mesa + '/manifest"');
    res.writeHead(200, { "content-type": TIPOS[extname(ruta)] || "application/octet-stream", "cache-control": "no-store" });
    res.end(datos);
  } catch (e) {
    res.writeHead(e && e.code === "ENOENT" ? 404 : 500, { "content-type": "text/plain; charset=utf-8" });
    res.end(e && e.code === "ENOENT" ? "No existe" : "Error");
    if (!(e && e.code === "ENOENT")) console.error(e);
  }
}).listen(PUERTO, "127.0.0.1", () => console.log("Crónicas en http://localhost:" + PUERTO + "/"));
