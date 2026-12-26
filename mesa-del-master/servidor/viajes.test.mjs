/* Cuántos viajes a la base hace cada petición de las que se repiten cada pocos segundos.
   En Cloudflare cada viaje es una ida y vuelta por la red: es lo que más tarda de toda la respuesta. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import { atender } from "../functions/api/[[ruta]].js";

function d1() {
  const raw = new DatabaseSync(":memory:");
  raw.exec(readFileSync(new URL("./esquema.sql", import.meta.url), "utf8"));
  const D = { raw, viajes: 0, sql: [] };
  const haz = (sql, args) => {
    D.sql.push(sql);
    const s = raw.prepare(sql);
    if (s.columns().length) return { results: s.all(...args), meta: { changes: 0 } };
    const r = s.run(...args);
    return { results: [], meta: { last_row_id: Number(r.lastInsertRowid), changes: Number(r.changes) } };
  };
  const viaje = async (fn) => (D.viajes++, fn());
  const sentencia = (sql, args) => ({
    haz: () => haz(sql, args),
    bind: (...a) => sentencia(sql, a),
    first: () => viaje(() => haz(sql, args).results[0] ?? null),
    all: () => viaje(() => haz(sql, args)),
    run: () => viaje(() => haz(sql, args)),
  });
  D.prepare = (sql) => sentencia(sql, []);
  D.batch = (L) =>
    viaje(() => {
      raw.exec("BEGIN");
      try {
        const R = L.map((s) => s.haz());
        raw.exec("COMMIT");
        return R;
      } catch (e) {
        raw.exec("ROLLBACK");
        throw e;
      }
    });
  return D;
}
async function montar() {
  const DB = d1();
  const env = { DB, CLAVE_ALTA: "alta" };
  const api = async (metodo, ruta, cuerpo, token) => {
    DB.viajes = 0;
    DB.sql = [];
    const r = await atender(new Request("https://mesa.test/api/" + ruta, { method: metodo, headers: token ? { authorization: "Bearer " + token } : {}, body: cuerpo === undefined ? undefined : JSON.stringify(cuerpo) }), env);
    return { estado: r.status, viajes: DB.viajes, ...(await r.json()) };
  };
  const m = (await api("POST", "mesas", { alta: "alta" })).data;
  const j = (await api("POST", "mesas/" + m.id + "/jugadores", { nombre: "Ana" })).data;
  await api("PUT", "mesas/" + m.id, { snap: { title: "Banco" } }, m.clave);
  return { DB, api, ruta: "mesas/" + m.id, dm: m.clave, ana: j.token, jid: j.id };
}
const igualViajes = (r, n, que) => assert.deepEqual([r.estado, r.viajes], [200, n], que + ": " + (r.error || ""));

test("la mesa y quién llama se leen en un viaje, y lo demás solo después de comprobar el permiso", async () => {
  const { DB, api, ruta, dm, ana } = await montar();
  for (const que of ["notas", "guia", "origen", "sonido", "vista", "ficha", "banderas", "modelos"]) {
    igualViajes(await api("GET", ruta + "/" + que, undefined, ana), 2, que + " del jugador");
    igualViajes(await api("GET", ruta + "/" + que, undefined, dm), 2, que + " del máster");
    for (const tk of [undefined, "j_" + "0".repeat(48)]) {
      const r = await api("GET", ruta + "/" + que, undefined, tk);
      assert.deepEqual([r.estado, r.viajes], [401, 1], que + " sin permiso");
      assert.ok(DB.sql.every((q) => /FROM (mesas|jugadores) WHERE/.test(q)), "sin permiso no se lee nada más");
    }
  }
});

test("lo publicado, que puede pesar 300 KB, no viaja en cada petición", async () => {
  const { DB, api, ruta, ana } = await montar();
  await api("GET", ruta + "/chat", undefined, ana);
  assert.ok(!DB.sql.some((q) => /SELECT[^(]*\bsnap\b/.test(q)));
});

test("el panel del máster: abrir la sesión, saber la versión y traerlo es un viaje; guardarlo, dos", async () => {
  const { DB, api } = await montar();
  const T = (await api("POST", "cuentas", { usuario: "raul", clave: "clave-de-prueba", alta: "alta" })).data.token;
  igualViajes(await api("GET", "panel", undefined, T), 1, "sin panel");
  const datos = { panel: { rev: "a", 2: "b", 1: "c", txt: 'é🎲"\ud800' } };
  igualViajes(await api("PUT", "panel", { datos, v: 0 }, T), 2, "primer guardado");
  igualViajes(await api("PUT", "panel", { datos, v: 1 }, T), 2, "segundo guardado");
  const r = await api("GET", "panel?v=1", undefined, T);
  igualViajes(r, 1, "una versión vieja");
  assert.deepEqual([r.data.datos, r.data.v], [datos, 2]);
  const igual = await api("GET", "panel?v=2", undefined, T);
  igualViajes(igual, 1, "la misma versión");
  assert.deepEqual([igual.data.igual, igual.data.datos], [true, undefined]);
  assert.equal((await api("PUT", "panel", { datos, v: 1 }, T)).estado, 409);
  assert.equal((await api("PUT", "panel", { datos }, T)).estado, 409);
  igualViajes(await api("PUT", "panel", { datos, v: 1, forzar: true }, T), 3, "forzado");
  // una fila estropeada a mano se sirve como si no hubiera panel, no como una respuesta rota
  DB.raw.exec("UPDATE paneles SET datos='{mal'");
  assert.equal((await api("GET", "panel", undefined, T)).data.datos, null);
  assert.equal((await api("GET", "panel", undefined, "s_" + "0".repeat(48))).estado, 401);
  igualViajes(await api("GET", "imagenes", undefined, T), 2, "imágenes");
});

const PEREZOSAS = ["pedidos_pj", "dados", "votos", "hablando", "vistas", "pausas", "reacciones", "pruebas"];
test("el chat, que cada pantalla pide cada 5 segundos, son dos viajes, y crea solo las tablas que falten", async () => {
  const { DB, api, ruta, dm, ana } = await montar();
  await api("PUT", ruta, { snap: { title: "Banco", fe: ["2099-01-01"] } }, dm);
  await api("PUT", ruta + "/votos", { v: { "2099-01-01": "si" } }, ana);
  await api("POST", ruta + "/chat", { texto: "/secreta d20" }, dm);
  await api("POST", ruta + "/chat", { texto: "hola" }, ana);
  for (const que of ["/chat", "/chat?desde=1"]) {
    igualViajes(await api("GET", ruta + que, undefined, ana), 2, que);
    igualViajes(await api("GET", ruta + que, undefined, dm), 2, que + " del máster");
  }
  const jug = await api("GET", ruta + "/chat", undefined, ana), jefe = await api("GET", ruta + "/chat", undefined, dm);
  assert.deepEqual([jug.data.mensajes.length, jug.data.total, jefe.data.mensajes.length, jefe.data.total], [1, 1, 2, 2], "la tirada secreta solo la ve el máster");
  assert.deepEqual(jug.data.jugadores[0].fe, { "2099-01-01": "si" });
  // una base ya desplegada puede no tener ninguna, o solo algunas
  for (const faltan of [PEREZOSAS, ...PEREZOSAS.map((t) => [t])]) {
    for (const t of faltan) DB.raw.exec("DROP TABLE " + t);
    const r = await api("GET", ruta + "/chat", undefined, ana);
    assert.equal(r.estado, 200, "sin " + faltan);
    assert.equal(r.data.mensajes.length, 1);
    igualViajes(await api("GET", ruta + "/chat", undefined, ana), 2, "ya creadas");
  }
  for (const tk of [undefined, "j_" + "0".repeat(48)]) assert.deepEqual([(await api("GET", ruta + "/chat", undefined, tk)).estado, DB.viajes], [401, 1]);
  igualViajes(await api("GET", ruta), 2, "abrir la mesa con votación");
});

test("si falta una tabla que no se crea sola, el error sigue siendo el de siempre", async () => {
  const { DB, api, ruta, ana } = await montar();
  DB.raw.exec("DROP TABLE mensajes");
  const callado = console.error;
  console.error = () => {};
  const r = await api("GET", ruta + "/chat", undefined, ana);
  console.error = callado;
  assert.deepEqual([r.estado, r.error], [503, "A la base de datos le faltan las tablas (servidor/esquema.sql)."]);
});

test("escribir en el chat son tres viajes, y si hay que crear una tabla el mensaje no sale dos veces", async () => {
  const { DB, api, ruta, dm, ana } = await montar();
  const a = await api("POST", ruta + "/chat", { texto: "uno" }, ana);
  igualViajes(a, 3, "un jugador");
  await api("POST", ruta + "/hablando", { si: true }, ana);
  DB.raw.exec("DROP TABLE hablando");
  const b = await api("POST", ruta + "/chat", { texto: "dos" }, ana);
  assert.equal(b.estado, 200);
  const c = await api("POST", ruta + "/chat", { texto: "/secreta d20" }, dm);
  igualViajes(c, 3, "el máster");
  const M = DB.raw.prepare("SELECT id,texto,dm FROM mensajes ORDER BY id").all();
  assert.deepEqual(M.map((m) => m.id), [a.data.id, b.data.id, c.data.id]);
  assert.deepEqual(M.map((m) => m.dm), [0, 0, 2]);
});

test("el tablero, que se pide cada dos segundos y medio, son dos viajes, y mover una ficha, cuatro", async () => {
  const { DB, api, ruta, dm, ana, jid } = await montar();
  await api("POST", ruta + "/jugadores/" + jid + "/pj", { pj: "Ana" }, dm);
  const estado = { w: 700, h: 500, c: 70, mv: true, dr: true, tk: [{ i: "t1", pj: true, n: "Ana" }] };
  igualViajes(await api("GET", ruta + "/tablero", undefined, ana), 2, "sin tablero");
  const p = await api("PUT", ruta + "/tablero", { estado, imgk: "k" }, dm);
  igualViajes(p, 2, "publicarlo");
  assert.deepEqual(p.data, { v: 1, falta: true });
  igualViajes(await api("POST", ruta + "/tablero/jugadas", { tipo: "mover", tok: "t1", x: 1, y: 1 }, ana), 4, "mover");
  igualViajes(await api("POST", ruta + "/tablero/jugadas", { tipo: "mover", tok: "t1", x: 2, y: 1 }, ana), 4, "mover otra vez");
  const a = await api("GET", ruta + "/tablero?v=0", undefined, ana);
  igualViajes(a, 2, "una versión vieja");
  assert.deepEqual(a.data, { estado, v: 1, imgk: "k" }, "al jugador no se le dan las jugadas en cola");
  const d = await api("GET", ruta + "/tablero?v=1", undefined, dm);
  igualViajes(d, 2, "el máster, ya al día");
  assert.deepEqual([d.data.igual, d.data.jugadas.map((j) => j.datos)], [true, [{ tok: "t1", x: 2, y: 1 }]]);
  await api("GET", ruta + "/tablero?v=1");
  assert.equal(DB.viajes, 1, "sin permiso no se lee el tablero");
});
