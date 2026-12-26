/* El chat se pregunta cada 5 segundos desde cada pantalla abierta. D1 cobra por fila leída: contar los mensajes de la mesa en cada
   pregunta eran hasta 500 filas. El recuento se guarda y solo se rehace al escribir o borrar. */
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
const cuentaMensajes = (DB) => DB.sql.filter((x) => /(COUNT|MIN|SUM)\(.*FROM mensajes/i.test(x)).length;
const deVerdad = (DB, tope) => { const r = DB.raw.prepare("SELECT MIN(id) AS a, COUNT(*) AS n FROM mensajes WHERE dm<=?").get(tope); return [r.a || 0, r.n]; };
const lee = async (api, ruta, k) => { const r = await api("GET", ruta + "/chat?desde=0", undefined, k); assert.equal(r.estado, 200, r.error); return [r.data.primero, r.data.total]; };

test("preguntar por el chat no cuenta los mensajes de la mesa", async () => {
  const { DB, api, ruta, dm, ana } = await montar();
  await api("POST", ruta + "/chat", { texto: "hola" }, ana);
  for (const k of [dm, ana]) { await lee(api, ruta, k); assert.equal(cuentaMensajes(DB), 0); }
});

test("lo que se devuelve es lo mismo que contando, al escribir, tirar en secreto y borrar", async () => {
  const { DB, api, ruta, dm, ana } = await montar();
  const igual = async (que) => { assert.deepEqual(await lee(api, ruta, dm), deVerdad(DB, 2), que + " (máster)"); assert.deepEqual(await lee(api, ruta, ana), deVerdad(DB, 1), que + " (jugador)"); };
  await igual("chat vacío");
  const L = [];
  for (const [b, k] of [[{ tirada: { d: "1d20", m: 0 }, secreta: true }, dm], [{ texto: "uno" }, ana], [{ texto: "dos" }, dm], [{ texto: "tres" }, ana]]) {
    const r = await api("POST", ruta + "/chat", b, k); if (r.estado === 200) L.push(r.data.id); await igual("tras escribir");
  }
  DB.raw.prepare("INSERT INTO mensajes(mesa,de,nombre,dm,texto,t) SELECT mesa,'dm','Máster',2,'oculta',0 FROM mensajes LIMIT 1").run();
  await api("POST", ruta + "/chat", { texto: "cuatro" }, dm); await igual("con una tirada oculta");
  assert.notDeepEqual(deVerdad(DB, 1), deVerdad(DB, 2));
  for (const id of L) { assert.equal((await api("DELETE", ruta + "/chat/" + id, undefined, dm)).estado, 200); await igual("tras borrar"); }
});

test("una mesa de antes de este cambio, sin recuento guardado, se cuenta una vez y ya no más", async () => {
  const { DB, api, ruta, dm, ana } = await montar();
  await api("POST", ruta + "/chat", { texto: "hola" }, ana);
  DB.raw.exec("DROP TABLE chat_cuentas");
  assert.deepEqual(await lee(api, ruta, ana), deVerdad(DB, 1));
  assert.deepEqual(await lee(api, ruta, dm), deVerdad(DB, 2));
  assert.equal(cuentaMensajes(DB), 0);
  DB.raw.exec("DROP TABLE chat_cuentas");
  assert.equal((await api("POST", ruta + "/chat", { texto: "otra" }, ana)).estado, 200);
  assert.deepEqual(await lee(api, ruta, ana), deVerdad(DB, 1));
});

test("se siguen guardando los últimos 500 y el recuento lo sabe", async () => {
  const { DB, api, ruta, ana } = await montar();
  const mesa = ruta.split("/")[1], pon = DB.raw.prepare("INSERT INTO mensajes(mesa,de,nombre,dm,texto,t) VALUES(?,'x','X',0,'viejo',1)");
  for (let i = 0; i < 503; i++) pon.run(mesa);
  pon.run("otra-mesa");
  await api("POST", ruta + "/chat", { texto: "nuevo" }, ana);
  const de = (m) => DB.raw.prepare("SELECT MIN(id) AS a, COUNT(*) AS n FROM mensajes WHERE mesa=?").get(m);
  assert.deepEqual({ ...de(mesa) }, { a: 5, n: 500 });
  assert.equal(de("otra-mesa").n, 1);
  assert.deepEqual(await lee(api, ruta, ana), [5, 500]);
});

test("al borrar la mesa se va también su recuento", async () => {
  const { DB, api, ruta, dm, ana } = await montar();
  await api("POST", ruta + "/chat", { texto: "hola" }, ana);
  assert.equal(DB.raw.prepare("SELECT COUNT(*) AS n FROM chat_cuentas").get().n, 1);
  assert.equal((await api("DELETE", ruta, undefined, dm)).estado, 200);
  assert.equal(DB.raw.prepare("SELECT COUNT(*) AS n FROM chat_cuentas").get().n, 0);
});
