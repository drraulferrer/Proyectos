/* Lo que hay en la carpeta para trabajar (pruebas, esquema, configuración) no se sirve en la web. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { onRequest, oculto } from "../functions/_middleware.js";

test("las pruebas, el esquema y la configuración no se sirven", () => {
  for (const r of ["/servidor/LEEME.md", "/servidor/esquema.sql", "/servidor/", "/SERVIDOR/api.test.mjs", "/servidor%2Flocal.mjs", "/wrangler.toml", "/ARRANQUE.md", "/arranque.md", "/functions/api/[[ruta]].js"])
    assert.equal(oculto(r), true, r);
});

test("lo que usa la app se sigue sirviendo", () => {
  for (const r of ["/", "/index.html", "/modelo-aventura.md", "/manual.html", "/saneo.js", "/api/ping", "/img/app/icono-192.png", "/servidores.js"])
    assert.equal(oculto(r), false, r);
});

test("el filtro responde 404 a lo oculto y deja pasar lo demás", async () => {
  const ctx = (u) => ({ request: new Request("https://app.test" + u), next: async () => new Response("pasa") });
  const no = await onRequest(ctx("/servidor/esquema.sql"));
  assert.equal(no.status, 404);
  assert.equal(await (await onRequest(ctx("/api/ping"))).text(), "pasa");
});

test("las rutas de las funciones incluyen la API y lo oculto, y nada más", () => {
  const r = JSON.parse(readFileSync(new URL("../_routes.json", import.meta.url), "utf8"));
  assert.equal(r.version, 1);
  assert.ok(r.include.includes("/api/*"));
  for (const x of ["/servidor/*", "/wrangler.toml", "/ARRANQUE.md"]) assert.ok(r.include.includes(x), x);
  assert.ok(!r.include.includes("/*"));
});
