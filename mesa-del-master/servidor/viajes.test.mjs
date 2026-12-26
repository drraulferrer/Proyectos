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
