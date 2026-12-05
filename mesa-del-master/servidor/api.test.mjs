/* Pruebas del servidor del sitio de jugadores.
   Se ejecutan con:  node --test mesa-del-master/servidor/
   D1 se sustituye por SQLite en memoria (node:sqlite), con la misma interfaz. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import { atender, LIM } from "../functions/api/[[ruta]].js";

function d1() {
  const db = new DatabaseSync(":memory:");
  db.exec(readFileSync(new URL("./esquema.sql", import.meta.url), "utf8"));
  const sentencia = (sql, args) => ({
    bind: (...a) => sentencia(sql, a),
    first: async () => db.prepare(sql).get(...args) ?? null,
    all: async () => ({ results: db.prepare(sql).all(...args) }),
    run: async () => {
      const r = db.prepare(sql).run(...args);
      return { meta: { last_row_id: Number(r.lastInsertRowid), changes: Number(r.changes) } };
    },
  });
  return { prepare: (sql) => sentencia(sql, []), batch: async (L) => Promise.all(L.map((s) => s.run())), raw: db };
}

function cliente(env) {
  return async (metodo, ruta, cuerpo, token) => {
    const h = { "content-type": "application/json" };
    if (token) h.authorization = "Bearer " + token;
    const r = await atender(new Request("https://mesa.test/api/" + ruta, { method: metodo, headers: h, body: cuerpo === undefined ? undefined : typeof cuerpo === "string" ? cuerpo : JSON.stringify(cuerpo) }), env);
    return { estado: r.status, ...(await r.json()) };
  };
}
async function montar(extra) {
  const env = { DB: d1(), ...extra };
  const api = cliente(env);
  const m = await api("POST", "mesas", extra && extra.CLAVE_ALTA ? { alta: extra.CLAVE_ALTA } : {});
  return { env, api, id: m.data.id, clave: m.data.clave };
}

test("ping responde sin base de datos", async () => {
  const r = await cliente({})("GET", "ping");
  assert.equal(r.ok, true);
  assert.equal(r.data.db, false);
});

test("crear mesa devuelve código y clave, y guarda solo el resumen", async () => {
  const { env, id, clave } = await montar();
  assert.match(id, /^[a-z0-9]{12}$/);
  assert.match(clave, /^d_[0-9a-f]{48}$/);
  const fila = env.DB.raw.prepare("SELECT clave FROM mesas WHERE id=?").get(id);
  assert.notEqual(fila.clave, clave);
  assert.match(fila.clave, /^[0-9a-f]{64}$/);
});

test("con CLAVE_ALTA no se crea una mesa sin ella", async () => {
  const api = cliente({ DB: d1(), CLAVE_ALTA: "dragón" });
  assert.equal((await api("POST", "mesas", {})).estado, 403);
  assert.equal((await api("POST", "mesas", { alta: "otra" })).estado, 403);
  assert.equal((await api("POST", "mesas", { alta: "dragón" })).estado, 200);
});

test("publicar exige la clave del máster", async () => {
  const { api, id, clave } = await montar();
  const snap = { v: 1, title: "La mina perdida" };
  assert.equal((await api("PUT", "mesas/" + id, { snap })).estado, 403);
  assert.equal((await api("PUT", "mesas/" + id, { snap }, "d_" + "0".repeat(48))).estado, 403);
  const j = await api("POST", "mesas/" + id + "/jugadores", { nombre: "Ana" });
  assert.equal((await api("PUT", "mesas/" + id, { snap }, j.data.token)).estado, 403);
  assert.equal((await api("PUT", "mesas/" + id, { snap }, clave)).estado, 200);
  const v = await api("GET", "mesas/" + id);
  assert.equal(v.data.snap.title, "La mina perdida");
  assert.ok(v.data.t > 0);
});

test("lo publicado tiene un tamaño máximo y debe ser un objeto", async () => {
  const { api, id, clave } = await montar();
  assert.equal((await api("PUT", "mesas/" + id, { snap: { x: "a".repeat(LIM.snap) } }, clave)).estado, 413);
  assert.equal((await api("PUT", "mesas/" + id, { snap: "texto" }, clave)).estado, 400);
  assert.equal((await api("PUT", "mesas/" + id, "{mal", clave)).estado, 400);
});

test("una mesa que no existe da 404, también con códigos mal formados", async () => {
  const { api } = await montar();
  assert.equal((await api("GET", "mesas/aaaaaaaaaaaa")).estado, 404);
  assert.equal((await api("GET", "mesas/' OR 1=1 --")).estado, 404);
  assert.equal((await api("GET", "otra")).estado, 404);
});

test("entrar devuelve una clave propia y la lista no la enseña", async () => {
  const { api, id } = await montar();
  assert.equal((await api("POST", "mesas/" + id + "/jugadores", { nombre: "   " })).estado, 400);
  const j = await api("POST", "mesas/" + id + "/jugadores", { nombre: " Ana\u0007 ", pj: "Lía" });
  assert.match(j.data.token, /^j_[0-9a-f]{48}$/);
  const v = await api("GET", "mesas/" + id);
  assert.deepEqual(v.data.jugadores, [{ id: j.data.id, nombre: "Ana", pj: "Lía", rsvp: "" }]);
  assert.equal(JSON.stringify(v).includes(j.data.token), false);
});

test("la mesa se llena a los doce jugadores", async () => {
  const { env, api, id } = await montar();
  for (let i = 0; i < LIM.jugadores; i++) {
    assert.equal((await api("POST", "mesas/" + id + "/jugadores", { nombre: "J" + i })).estado, 200);
    env.DB.raw.exec("UPDATE jugadores SET t=t-120000"); // como si hubieran entrado hace dos minutos
  }
  assert.equal((await api("POST", "mesas/" + id + "/jugadores", { nombre: "Trece" })).estado, 429);
});

test("cada jugador cambia solo lo suyo y la respuesta se valida", async () => {
  const { api, id, clave } = await montar();
  const a = (await api("POST", "mesas/" + id + "/jugadores", { nombre: "Ana" })).data;
  const b = (await api("POST", "mesas/" + id + "/jugadores", { nombre: "Blas" })).data;
  assert.equal((await api("PATCH", "mesas/" + id + "/yo", { rsvp: "si" })).estado, 401);
  assert.equal((await api("PATCH", "mesas/" + id + "/yo", { rsvp: "si" }, clave)).estado, 401);
  assert.equal((await api("PATCH", "mesas/" + id + "/yo", { rsvp: "tal vez" }, a.token)).estado, 400);
  assert.equal((await api("PATCH", "mesas/" + id + "/yo", { rsvp: "si", pj: "Lía" }, a.token)).estado, 200);
  const L = (await api("GET", "mesas/" + id)).data.jugadores;
  assert.deepEqual(L.find((x) => x.id === a.id), { id: a.id, nombre: "Ana", pj: "Lía", rsvp: "si" });
  assert.equal(L.find((x) => x.id === b.id).rsvp, "");
});

test("el chat es solo para quien ha entrado", async () => {
  const { api, id, clave } = await montar();
  const otra = await montar();
  const ajeno = (await otra.api("POST", "mesas/" + otra.id + "/jugadores", { nombre: "Intruso" })).data;
  assert.equal((await api("GET", "mesas/" + id + "/chat")).estado, 401);
  assert.equal((await api("POST", "mesas/" + id + "/chat", { texto: "hola" })).estado, 401);
  assert.equal((await api("GET", "mesas/" + id + "/chat", undefined, ajeno.token)).estado, 401);
  const a = (await api("POST", "mesas/" + id + "/jugadores", { nombre: "Ana" })).data;
  assert.equal((await api("POST", "mesas/" + id + "/chat", { texto: "  " }, a.token)).estado, 400);
  assert.equal((await api("POST", "mesas/" + id + "/chat", { texto: "<b>hola</b>" }, a.token)).estado, 200);
  assert.equal((await api("POST", "mesas/" + id + "/chat", { texto: "Bienvenidos" }, clave)).estado, 200);
  const c = (await api("GET", "mesas/" + id + "/chat", undefined, a.token)).data;
  assert.deepEqual(c.mensajes.map((m) => [m.nombre, m.dm, m.texto]), [["Ana", false, "<b>hola</b>"], ["Máster", true, "Bienvenidos"]]);
  assert.equal(c.yo, a.id);
  const d = (await api("GET", "mesas/" + id + "/chat?desde=" + c.mensajes[0].id, undefined, clave)).data;
  assert.equal(d.mensajes.length, 1);
  assert.equal(d.yo, "dm");
});

test("los mensajes se recortan y tienen un ritmo máximo por autor", async () => {
  const { api, id } = await montar();
  const a = (await api("POST", "mesas/" + id + "/jugadores", { nombre: "Ana" })).data;
  await api("POST", "mesas/" + id + "/chat", { texto: "x".repeat(LIM.texto + 50) }, a.token);
  const c = (await api("GET", "mesas/" + id + "/chat", undefined, a.token)).data;
  assert.equal(c.mensajes[0].texto.length, LIM.texto);
  for (let i = 1; i < LIM.porMinuto; i++) assert.equal((await api("POST", "mesas/" + id + "/chat", { texto: "m" + i }, a.token)).estado, 200);
  assert.equal((await api("POST", "mesas/" + id + "/chat", { texto: "uno más" }, a.token)).estado, 429);
});

test("solo el máster borra mensajes y expulsa; el expulsado pierde el acceso", async () => {
  const { api, id, clave } = await montar();
  const a = (await api("POST", "mesas/" + id + "/jugadores", { nombre: "Ana" })).data;
  await api("POST", "mesas/" + id + "/chat", { texto: "hola" }, a.token);
  const mid = (await api("GET", "mesas/" + id + "/chat", undefined, a.token)).data.mensajes[0].id;
  assert.equal((await api("DELETE", "mesas/" + id + "/chat/" + mid, undefined, a.token)).estado, 403);
  assert.equal((await api("DELETE", "mesas/" + id + "/chat/" + mid, undefined, clave)).estado, 200);
  assert.equal((await api("GET", "mesas/" + id + "/chat", undefined, clave)).data.total, 0);
  assert.equal((await api("DELETE", "mesas/" + id + "/jugadores/" + a.id, undefined, a.token)).estado, 403);
  assert.equal((await api("DELETE", "mesas/" + id + "/jugadores/" + a.id, undefined, clave)).estado, 200);
  assert.equal((await api("GET", "mesas/" + id + "/chat", undefined, a.token)).estado, 401);
});

test("cerrar la mesa lo borra todo y solo puede hacerlo el máster", async () => {
  const { env, api, id, clave } = await montar();
  const a = (await api("POST", "mesas/" + id + "/jugadores", { nombre: "Ana" })).data;
  await api("POST", "mesas/" + id + "/chat", { texto: "hola" }, a.token);
  assert.equal((await api("DELETE", "mesas/" + id, undefined, a.token)).estado, 403);
  assert.equal((await api("DELETE", "mesas/" + id, undefined, clave)).estado, 200);
  assert.equal((await api("GET", "mesas/" + id)).estado, 404);
  for (const t of ["mesas", "jugadores", "mensajes"]) assert.equal(env.DB.raw.prepare("SELECT COUNT(*) AS n FROM " + t).get().n, 0);
});

test("sin tablas el error lo dice y no filtra detalles", async () => {
  const vacia = new DatabaseSync(":memory:");
  const db = d1();
  db.prepare = (sql) => {
    const s = (a) => ({ bind: (...b) => s(b), first: async () => vacia.prepare(sql).get(...a), all: async () => ({ results: [] }), run: async () => vacia.prepare(sql).run(...a) });
    return s([]);
  };
  const r = await cliente({ DB: db })("POST", "mesas", {});
  assert.equal(r.estado, 503);
  assert.match(r.error, /esquema\.sql/);
});

test("las respuestas llevan CORS y no se guardan en caché", async () => {
  const r = await atender(new Request("https://mesa.test/api/ping"), {});
  assert.equal(r.headers.get("access-control-allow-origin"), "*");
  assert.equal(r.headers.get("cache-control"), "no-store");
  const o = await atender(new Request("https://mesa.test/api/mesas", { method: "OPTIONS" }), {});
  assert.equal(o.status, 204);
});

test("no entran más de cinco jugadores nuevos por minuto en una mesa", async () => {
  const { api, id } = await montar();
  for (let i = 0; i < LIM.altasPorMinuto; i++) assert.equal((await api("POST", "mesas/" + id + "/jugadores", { nombre: "J" + i })).estado, 200);
  assert.equal((await api("POST", "mesas/" + id + "/jugadores", { nombre: "Otro" })).estado, 429);
});

test("nadie se llama como el máster y los nombres van en una línea", async () => {
  const { api, id } = await montar();
  for (const n of ["Máster", "MASTER", " el máster ", "D.M."]) assert.equal((await api("POST", "mesas/" + id + "/jugadores", { nombre: n })).estado, 400);
  const j = (await api("POST", "mesas/" + id + "/jugadores", { nombre: "Ana\nMaría" })).data;
  assert.equal((await api("PATCH", "mesas/" + id + "/yo", { nombre: "Máster" }, j.token)).estado, 400);
  assert.equal((await api("GET", "mesas/" + id)).data.jugadores[0].nombre, "Ana María");
});

test("el chat de una mesa tiene un ritmo máximo entre todos", async () => {
  const { env, api, id, clave } = await montar();
  const ins = env.DB.raw.prepare("INSERT INTO mensajes(mesa,de,nombre,dm,texto,t) VALUES(?,?,?,?,?,?)");
  for (let i = 0; i < LIM.mesaPorMinuto; i++) ins.run(id, "x" + i, "X", 0, "m", Date.now());
  assert.equal((await api("POST", "mesas/" + id + "/chat", { texto: "hola" }, clave)).estado, 429);
});

test("las mesas creadas y nunca publicadas caducan; las publicadas no", async () => {
  const { env, api, id, clave } = await montar();
  const otra = (await api("POST", "mesas", {})).data;
  await api("PUT", "mesas/" + id, { snap: { v: 1 } }, clave);
  env.DB.raw.exec("UPDATE mesas SET creada=creada-" + (LIM.caduca + 1000));
  await api("POST", "mesas", {});
  assert.equal((await api("GET", "mesas/" + id)).estado, 200);
  assert.equal((await api("GET", "mesas/" + otra.id)).estado, 404);
});

test("el tamaño de lo publicado se mide en bytes", async () => {
  const { api, id, clave } = await montar();
  assert.equal((await api("PUT", "mesas/" + id, { snap: { x: "ñ".repeat(LIM.snap / 2) } }, clave)).estado, 413);
});
