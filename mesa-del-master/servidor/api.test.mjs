/* Pruebas del servidor del sitio de jugadores.
   Se ejecutan con:  node --test mesa-del-master/servidor/
   D1 se sustituye por SQLite en memoria (node:sqlite), con la misma interfaz. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import { atender, LIM, tirar, deMesa } from "../functions/api/[[ruta]].js";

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
    filas: () => {
      const s = db.prepare(sql);
      if (s.columns().length) return { results: s.all(...args), meta: { changes: 0 } };
      const r = s.run(...args);
      return { results: [], meta: { last_row_id: Number(r.lastInsertRowid), changes: Number(r.changes) } };
    },
  });
  // como en D1: un solo viaje, una transacción (si una sentencia falla no queda ninguna) y cada resultado con sus filas
  const lote = async (L) => {
    db.exec("BEGIN");
    try {
      const R = L.map((s) => s.filas());
      db.exec("COMMIT");
      return R;
    } catch (e) {
      db.exec("ROLLBACK");
      throw e;
    }
  };
  return { prepare: (sql) => sentencia(sql, []), batch: lote, raw: db };
}

function cliente(env) {
  return async (metodo, ruta, cuerpo, token, ip) => {
    const h = { "content-type": "application/json" };
    if (ip) h["cf-connecting-ip"] = ip;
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
  assert.deepEqual(v.data.jugadores, [{ id: j.data.id, nombre: "Ana", pj: "Lía", pide: "", rsvp: "" }]);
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
  assert.deepEqual(L.find((x) => x.id === a.id), { id: a.id, nombre: "Ana", pj: "", pide: "Lía", rsvp: "si" });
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

/* ---- cuenta del máster ---- */
const CLAVE = "contraseña-larga-1";
async function conCuenta() {
  const env = { DB: d1(), CLAVE_ALTA: "dragón" };
  const api = cliente(env);
  const r = await api("POST", "cuentas", { usuario: "Raul", clave: CLAVE, alta: "dragón" });
  return { env, api, token: r.data.token, rec: r.data.rec, r };
}

test("registrarse abre sesión, da un código de recuperación y no guarda la contraseña", async () => {
  const { env, r } = await conCuenta();
  assert.equal(r.estado, 200);
  assert.equal(r.data.usuario, "raul");
  assert.match(r.data.token, /^s_[0-9a-f]{48}$/);
  assert.match(r.data.rec, /^([a-z0-9]{5}-){3}[a-z0-9]{5}$/);
  const todo = JSON.stringify(env.DB.raw.prepare("SELECT * FROM cuentas").all()) + JSON.stringify(env.DB.raw.prepare("SELECT * FROM sesiones").all());
  assert.equal(todo.includes(CLAVE), false);
  assert.equal(todo.includes(r.data.token), false);
  assert.equal(todo.includes(r.data.rec), false);
});

test("registrarse exige la clave de alta, un usuario válido y una contraseña de 10 caracteres", async () => {
  const api = cliente({ DB: d1(), CLAVE_ALTA: "dragón" });
  assert.equal((await api("POST", "cuentas", { usuario: "ana", clave: CLAVE })).estado, 403);
  assert.equal((await api("POST", "cuentas", { usuario: "a", clave: CLAVE, alta: "dragón" })).estado, 400);
  assert.equal((await api("POST", "cuentas", { usuario: "ana", clave: "corta", alta: "dragón" })).estado, 400);
  assert.equal((await api("POST", "cuentas", { usuario: "ana", clave: CLAVE, alta: "dragón" })).estado, 200);
  assert.equal((await api("POST", "cuentas", { usuario: "ANA", clave: CLAVE, alta: "dragón" })).estado, 409);
});

test("entrar con la contraseña correcta; con la errónea, el mismo error exista o no el usuario", async () => {
  const { api } = await conCuenta();
  const ok = await api("POST", "sesiones", { usuario: " RAUL ", clave: CLAVE });
  assert.equal(ok.estado, 200);
  assert.match(ok.data.token, /^s_/);
  const mal = await api("POST", "sesiones", { usuario: "raul", clave: "otra-contraseña" });
  const nadie = await api("POST", "sesiones", { usuario: "nadie", clave: CLAVE });
  assert.equal(mal.estado, 401);
  assert.equal(nadie.estado, 401);
  assert.equal(mal.error, nadie.error);
});

test("sin clave de alta en el servidor no hay registro", async () => {
  const r = await cliente({ DB: d1() })("POST", "cuentas", { usuario: "ana", clave: CLAVE });
  assert.equal(r.estado, 403);
});

test("muchos fallos sobre una cuenta la bloquean un cuarto de hora, sin decir que existe", async () => {
  const { env, api } = await conCuenta();
  for (let i = 0; i < LIM.fallos; i++) assert.equal((await api("POST", "sesiones", { usuario: "raul", clave: "mala-mala-mala" }, "", "10.0.0." + i)).estado, 401);
  const bloqueada = await api("POST", "sesiones", { usuario: "raul", clave: CLAVE }, "", "10.1.0.1");
  const nadie = await api("POST", "sesiones", { usuario: "nadie", clave: CLAVE }, "", "10.1.0.2");
  assert.equal(bloqueada.estado, 401);
  assert.equal(bloqueada.error, nadie.error);
  env.DB.raw.exec("UPDATE cuentas SET tfallo=tfallo-" + (LIM.bloqueo + 1000));
  assert.equal((await api("POST", "sesiones", { usuario: "raul", clave: CLAVE }, "", "10.1.0.3")).estado, 200);
});

test("quien ya ha entrado desde un navegador sigue pudiendo entrar aunque otros bloqueen su cuenta", async () => {
  const { env, api } = await conCuenta();
  const e = (await api("POST", "sesiones", { usuario: "raul", clave: CLAVE })).data.equipo;
  assert.match(e, /^e_[0-9a-f]{48}$/);
  assert.equal(JSON.stringify(env.DB.raw.prepare("SELECT * FROM equipos").all()).includes(e), false, "solo se guarda el resumen");
  for (let i = 0; i <= LIM.fallos; i++) await api("POST", "sesiones", { usuario: "raul", clave: "mala-mala-mala" }, "", "10.4.0." + i);
  assert.equal((await api("POST", "sesiones", { usuario: "raul", clave: CLAVE }, "", "10.5.0.1")).estado, 401);
  assert.equal((await api("POST", "sesiones", { usuario: "raul", clave: CLAVE, equipo: "e_" + "0".repeat(48) }, "", "10.5.0.2")).estado, 401);
  const ok = await api("POST", "sesiones", { usuario: "raul", clave: CLAVE, equipo: e }, "", "10.5.0.3");
  assert.equal(ok.estado, 200);
  assert.equal(ok.data.equipo, e, "se conserva el mismo");
  assert.equal((await api("POST", "sesiones", { usuario: "raul", clave: CLAVE }, "", "10.5.0.4")).estado, 401, "entrar no abre la cuenta a los demás");
});

test("un navegador conocido no da intentos sin fin ni sirve para otra cuenta", async () => {
  const { env, api } = await conCuenta();
  const e = (await api("POST", "sesiones", { usuario: "raul", clave: CLAVE })).data.equipo;
  for (let i = 0; i <= LIM.fallos; i++) await api("POST", "sesiones", { usuario: "raul", clave: "mala-mala-mala" }, "", "10.6.0." + i);
  for (let i = 0; i < LIM.fallosEquipo; i++) await api("POST", "sesiones", { usuario: "raul", clave: "mala-mala-mala", equipo: e }, "", "10.7.0." + i);
  assert.equal((await api("POST", "sesiones", { usuario: "raul", clave: CLAVE, equipo: e }, "", "10.8.0.1")).estado, 401);
  await api("POST", "cuentas", { usuario: "ana", clave: CLAVE, alta: "dragón" }, "", "10.8.0.2");
  const otra = await api("POST", "sesiones", { usuario: "ana", clave: CLAVE, equipo: e }, "", "10.8.0.3");
  assert.equal(otra.estado, 200);
  assert.notEqual(otra.data.equipo, e);
  env.DB.raw.prepare("UPDATE equipos SET t=?").run(Date.now() - LIM.equipo - 1000);
  env.DB.raw.exec("UPDATE cuentas SET fallos=0,tfallo=0");
  assert.notEqual((await api("POST", "sesiones", { usuario: "raul", clave: CLAVE, equipo: e }, "", "10.8.0.4")).data.equipo, e, "caduca");
});

test("se recuerdan unos pocos navegadores por cuenta y se olvidan al borrarla o cambiar la contraseña", async () => {
  const { env, api, token, rec } = await conCuenta();
  const n = () => env.DB.raw.prepare("SELECT COUNT(*) AS n FROM equipos").get().n;
  for (let i = 0; i < LIM.equipos + 3; i++) await api("POST", "sesiones", { usuario: "raul", clave: CLAVE });
  assert.equal(n(), LIM.equipos);
  const r = await api("POST", "cuentas/recuperar", { usuario: "raul", rec, clave: "otra-contraseña-larga" });
  assert.equal(r.estado, 200);
  assert.match(r.data.equipo, /^e_/);
  assert.equal(n(), 1);
  assert.equal((await api("DELETE", "cuentas", { clave: "otra-contraseña-larga" }, r.data.token)).estado, 200);
  assert.equal(n(), 0);
});

test("cerrar las demás sesiones deja abierta solo la que lo pide", async () => {
  const { env, api, token } = await conCuenta();
  const b = (await api("POST", "sesiones", { usuario: "raul", clave: CLAVE })).data;
  await api("POST", "cuentas", { usuario: "ana", clave: CLAVE, alta: "dragón" });
  assert.equal((await api("POST", "sesiones/cerrar", {})).estado, 401);
  const r = await api("POST", "sesiones/cerrar", { equipo: b.equipo }, b.token);
  assert.deepEqual([r.estado, r.data.cerradas], [200, 1]);
  assert.equal((await api("GET", "panel", undefined, token)).estado, 401);
  assert.equal((await api("GET", "panel", undefined, b.token)).estado, 200);
  assert.equal(env.DB.raw.prepare("SELECT COUNT(*) AS n FROM sesiones").get().n, 2, "la de otra cuenta sigue");
  assert.equal(env.DB.raw.prepare("SELECT COUNT(*) AS n FROM equipos").get().n, 2);
});

test("una sola IP se frena antes de poder bloquear una cuenta", async () => {
  const { api } = await conCuenta();
  for (let i = 0; i < LIM.frenoIp; i++) assert.equal((await api("POST", "sesiones", { usuario: "raul", clave: "mala-mala-mala" }, "", "10.9.9.9")).estado, 401);
  assert.equal((await api("POST", "sesiones", { usuario: "raul", clave: CLAVE }, "", "10.9.9.9")).estado, 429);
  assert.equal((await api("POST", "sesiones", { usuario: "raul", clave: CLAVE }, "", "10.9.9.8")).estado, 200);
});

test("los intentos a la vez se cuentan todos", async () => {
  const { env, api } = await conCuenta();
  await Promise.all(Array.from({ length: 8 }, (_, i) => api("POST", "sesiones", { usuario: "raul", clave: "mala-mala-" + i }, "", "10.2.0.1")));
  assert.equal(env.DB.raw.prepare("SELECT fallos FROM cuentas").get().fallos, 8);
  assert.equal(env.DB.raw.prepare("SELECT n FROM frenos WHERE k='10.2.0.1'").get().n, 8);
});

test("acertar no gasta el cupo de intentos de la IP", async () => {
  const { env, api } = await conCuenta();
  for (let i = 0; i < 15; i++) assert.equal((await api("POST", "sesiones", { usuario: "raul", clave: CLAVE }, "", "10.3.0.1")).estado, 200);
  assert.equal(env.DB.raw.prepare("SELECT n FROM frenos WHERE k='10.3.0.1'").get().n, 0);
});

test("diez fallos desde la misma IP frenan también la clave de alta", async () => {
  const api = cliente({ DB: d1(), CLAVE_ALTA: "dragón" });
  for (let i = 0; i < LIM.frenoIp; i++) assert.equal((await api("POST", "mesas", { alta: "prueba" + i })).estado, 403);
  assert.equal((await api("POST", "mesas", { alta: "dragón" })).estado, 429);
});

test("el panel se guarda, se lee y solo lo ve su cuenta", async () => {
  const { api, token } = await conCuenta();
  assert.equal((await api("GET", "panel")).estado, 401);
  assert.equal((await api("PUT", "panel", { datos: { a: 1 }, v: 0 })).estado, 401);
  const vacio = await api("GET", "panel", undefined, token);
  assert.deepEqual(vacio.data, { datos: null, v: 0, t: 0 });
  const g = await api("PUT", "panel", { datos: { panel: { secreto: "el rey es un doble" } }, v: 0 }, token);
  assert.equal(g.estado, 200);
  assert.equal(g.data.v, 1);
  const l = await api("GET", "panel", undefined, token);
  assert.equal(l.data.datos.panel.secreto, "el rey es un doble");
  assert.equal((await api("GET", "panel?v=1", undefined, token)).data.igual, true);
  const otra = await api("POST", "cuentas", { usuario: "otra", clave: CLAVE, alta: "dragón" });
  assert.equal((await api("GET", "panel", undefined, otra.data.token)).data.datos, null);
  assert.equal((await api("GET", "panel", undefined, "d_" + "0".repeat(48))).estado, 401);
});

test("guardar sobre una versión vieja da conflicto, salvo que se fuerce", async () => {
  const { api, token } = await conCuenta();
  await api("PUT", "panel", { datos: { n: 1 }, v: 0 }, token);
  await api("PUT", "panel", { datos: { n: 2 }, v: 1 }, token);
  const viejo = await api("PUT", "panel", { datos: { n: 3 }, v: 1 }, token);
  assert.equal(viejo.estado, 409);
  assert.equal((await api("GET", "panel", undefined, token)).data.datos.n, 2);
  const f = await api("PUT", "panel", { datos: { n: 3 }, v: 1, forzar: true }, token);
  assert.equal(f.data.v, 3);
});

test("el panel tiene tope de tamaño", async () => {
  const { api, token } = await conCuenta();
  assert.equal((await api("PUT", "panel", { datos: { x: "a".repeat(LIM.panel) }, v: 0 }, token)).estado, 413);
  assert.equal((await api("PUT", "panel", { datos: [1], v: 0 }, token)).estado, 400);
});

test("salir invalida la sesión", async () => {
  const { api, token } = await conCuenta();
  assert.equal((await api("DELETE", "sesiones", undefined, token)).estado, 200);
  assert.equal((await api("GET", "panel", undefined, token)).estado, 401);
});

test("una sesión caducada no vale", async () => {
  const { env, api, token } = await conCuenta();
  env.DB.raw.exec("UPDATE sesiones SET caduca=caduca-" + (LIM.sesion + 1000));
  assert.equal((await api("GET", "panel", undefined, token)).estado, 401);
});

test("el código de recuperación cambia la contraseña, cierra las otras sesiones y se renueva", async () => {
  const { api, token, rec } = await conCuenta();
  assert.equal((await api("POST", "cuentas/recuperar", { usuario: "raul", rec: "aaaaa-bbbbb-ccccc-ddddd", clave: "nueva-contraseña-2" })).estado, 401);
  const r = await api("POST", "cuentas/recuperar", { usuario: "raul", rec: rec.toUpperCase(), clave: "nueva-contraseña-2" });
  assert.equal(r.estado, 200);
  assert.notEqual(r.data.rec, rec);
  assert.equal((await api("GET", "panel", undefined, token)).estado, 401);
  assert.equal((await api("GET", "panel", undefined, r.data.token)).estado, 200);
  assert.equal((await api("POST", "sesiones", { usuario: "raul", clave: CLAVE })).estado, 401);
  assert.equal((await api("POST", "sesiones", { usuario: "raul", clave: "nueva-contraseña-2" })).estado, 200);
  assert.equal((await api("POST", "cuentas/recuperar", { usuario: "raul", rec, clave: "tercera-contraseña" })).estado, 401);
});

test("borrar la cuenta pide la contraseña y se lleva el panel", async () => {
  const { env, api, token } = await conCuenta();
  await api("PUT", "panel", { datos: { n: 1 }, v: 0 }, token);
  assert.equal((await api("DELETE", "cuentas", { clave: "no-es-esta-clave" }, token)).estado, 403);
  assert.equal((await api("DELETE", "cuentas", { clave: CLAVE }, token)).estado, 200);
  for (const t of ["cuentas", "sesiones", "paneles"]) assert.equal(env.DB.raw.prepare("SELECT COUNT(*) AS n FROM " + t).get().n, 0);
});

test("con sesión de máster se crea una mesa sin repetir la clave de alta", async () => {
  const { api, token } = await conCuenta();
  assert.equal((await api("POST", "mesas", {})).estado, 403);
  assert.equal((await api("POST", "mesas", {}, token)).estado, 200);
});

/* ---- dados en el chat ---- */
async function conJugador(pj) {
  const m = await montar();
  const j = await m.api("POST", "mesas/" + m.id + "/jugadores", { nombre: "Ana", pj: pj || "Lía" });
  return { ...m, jid: j.data.id, jtk: j.data.token };
}

test("tirar entiende las expresiones habituales y rechaza las demás", () => {
  for (let i = 0; i < 200; i++) {
    const m = /^🎲 2d6\+3: \[(\d), (\d)\] \+ 3 = (\d+)$/.exec(tirar("2d6+3"));
    assert.ok(m);
    assert.ok(+m[1] >= 1 && +m[1] <= 6 && +m[2] >= 1 && +m[2] <= 6);
    assert.equal(+m[3], +m[1] + +m[2] + 3);
  }
  assert.match(tirar(" D20 "), /^🎲 d20: \[\d+\] = \d+$/);
  assert.match(tirar("1d20+1d4-1"), /= -?\d+$/);
  for (const mala of ["", "hola", "2d", "d1", "101d6", "2d6+", "1d2000", "2d6;drop"]) assert.throws(() => tirar(mala));
});

test("/roll se tira en el servidor y nadie puede escribir una tirada a mano", async () => {
  const { api, id, jtk } = await conJugador();
  assert.equal((await api("POST", "mesas/" + id + "/chat", { texto: "/roll 1d20+2" }, jtk)).estado, 200);
  assert.equal((await api("POST", "mesas/" + id + "/chat", { texto: "🎲 1d20: [20] = 20" }, jtk)).estado, 200);
  assert.equal((await api("POST", "mesas/" + id + "/chat", { texto: "/roll patata" }, jtk)).estado, 400);
  const L = (await api("GET", "mesas/" + id + "/chat", undefined, jtk)).data.mensajes;
  assert.match(L[0].texto, /^🎲 1d20\+2: \[\d+\] \+ 2 = \d+$/);
  assert.equal(L[1].texto, "1d20: [20] = 20");
});

test("la tirada secreta solo la ve el máster y solo él puede hacerla", async () => {
  const { api, id, clave, jtk } = await conJugador();
  assert.equal((await api("POST", "mesas/" + id + "/chat", { texto: "/secreta 1d20" }, jtk)).estado, 403);
  assert.equal((await api("POST", "mesas/" + id + "/chat", { texto: "/roll 1d20", secreta: true }, clave)).estado, 200);
  await api("POST", "mesas/" + id + "/chat", { texto: "hola" }, clave);
  const dm = (await api("GET", "mesas/" + id + "/chat", undefined, clave)).data;
  const j = (await api("GET", "mesas/" + id + "/chat", undefined, jtk)).data;
  assert.equal(dm.mensajes.length, 2);
  assert.equal(dm.mensajes[0].secreta, true);
  assert.equal(j.mensajes.length, 1);
  assert.equal(j.total, 1);
  assert.equal(j.mensajes[0].texto, "hola");
});

/* ---- tablero en vivo ---- */
const TAB = { n: "Cripta", w: 700, h: 420, c: 70, mv: true, dr: true, tk: [{ i: "t1", x: 1, y: 1, n: "Lía", pj: true }, { i: "t2", x: 3, y: 3, n: "Goblin", pj: false }] };
const PNG = "data:image/png;base64,iVBORw0KGgo=";

test("solo el máster publica el tablero y solo los miembros lo ven", async () => {
  const { api, id, clave, jtk } = await conJugador();
  assert.equal((await api("PUT", "mesas/" + id + "/tablero", { estado: TAB }, jtk)).estado, 403);
  assert.deepEqual((await api("GET", "mesas/" + id + "/tablero", undefined, jtk)).data, { estado: null, v: 0 });
  const r = await api("PUT", "mesas/" + id + "/tablero", { estado: TAB, imgk: "m1.9", img: PNG }, clave);
  assert.equal(r.data.v, 1);
  assert.equal((await api("GET", "mesas/" + id + "/tablero")).estado, 401);
  const v = await api("GET", "mesas/" + id + "/tablero", undefined, jtk);
  assert.equal(v.data.estado.tk.length, 2);
  assert.equal(v.data.imgk, "m1.9");
  assert.equal(v.data.jugadas, undefined);
  assert.equal((await api("GET", "mesas/" + id + "/tablero?v=1", undefined, jtk)).data.igual, true);
  assert.equal((await api("GET", "mesas/" + id + "/tablero/img", undefined, jtk)).data.img, PNG);
  assert.equal((await api("GET", "mesas/" + id + "/tablero/img")).estado, 401);
});

test("la imagen se conserva mientras sea la misma y se rechaza si no es una imagen", async () => {
  const { api, id, clave } = await conJugador();
  await api("PUT", "mesas/" + id + "/tablero", { estado: TAB, imgk: "m1.9", img: PNG }, clave);
  assert.equal((await api("PUT", "mesas/" + id + "/tablero", { estado: TAB, imgk: "m1.9" }, clave)).data.falta, false);
  assert.equal((await api("GET", "mesas/" + id + "/tablero/img", undefined, clave)).data.img, PNG);
  assert.equal((await api("PUT", "mesas/" + id + "/tablero", { estado: TAB, imgk: "m2.5" }, clave)).data.falta, true);
  assert.equal((await api("GET", "mesas/" + id + "/tablero/img", undefined, clave)).estado, 404);
  assert.equal((await api("PUT", "mesas/" + id + "/tablero", { estado: TAB, imgk: "x", img: "data:text/html;base64,PHNjcmlwdD4=" }, clave)).estado, 400);
  assert.equal((await api("PUT", "mesas/" + id + "/tablero", { estado: TAB, imgk: "x", img: "javascript:alert(1)" }, clave)).estado, 400);
  assert.equal((await api("PUT", "mesas/" + id + "/tablero", { estado: { x: "a".repeat(LIM.tablero) } }, clave)).estado, 413);
});

test("con hexágonos caben más filas: el servidor cuenta las mismas que el tablero", async () => {
  await import("../cuadricula.js");
  const { api, id, clave, jtk } = await conJugador();
  const ruta = "mesas/" + id + "/tablero/jugadas", estado = { ...TAB, hx: true };
  const filas = globalThis.CUADRICULA.filas(estado);
  assert.ok(filas > Math.ceil(TAB.h / TAB.c));
  await api("PUT", "mesas/" + id + "/tablero", { estado }, clave);
  assert.equal((await api("POST", ruta, { tipo: "mover", tok: "t1", x: 2, y: filas - 1 }, jtk)).estado, 200);
  assert.equal((await api("POST", ruta, { tipo: "mover", tok: "t1", x: 2, y: filas }, jtk)).estado, 400);
});

test("un jugador mueve solo la ficha de su personaje, dentro del mapa y con permiso", async () => {
  const { api, id, clave, jtk } = await conJugador();
  const ruta = "mesas/" + id + "/tablero/jugadas";
  assert.equal((await api("POST", ruta, { tipo: "mover", tok: "t1", x: 2, y: 2 }, jtk)).estado, 404);
  await api("PUT", "mesas/" + id + "/tablero", { estado: TAB }, clave);
  assert.equal((await api("POST", ruta, { tipo: "mover", tok: "t1", x: 2, y: 2 }, jtk)).estado, 200);
  assert.equal((await api("POST", ruta, { tipo: "mover", tok: "t2", x: 2, y: 2 }, jtk)).estado, 403);
  assert.equal((await api("POST", ruta, { tipo: "mover", tok: "t1", x: 10, y: 2 }, jtk)).estado, 400);
  assert.equal((await api("POST", ruta, { tipo: "mover", tok: "t1", x: 1.5, y: 2 }, jtk)).estado, 400);
  assert.equal((await api("POST", ruta, { tipo: "mover", tok: "t1", x: 2, y: 2 }, clave)).estado, 403);
  assert.equal((await api("POST", ruta, { tipo: "mover", tok: "t1", x: 2, y: 2 })).estado, 403);
  await api("PUT", "mesas/" + id + "/tablero", { estado: { ...TAB, mv: false } }, clave);
  assert.equal((await api("POST", ruta, { tipo: "mover", tok: "t1", x: 2, y: 2 }, jtk)).estado, 403);
});

test("quien no lleva personaje no mueve nada", async () => {
  const m = await montar();
  const j = await m.api("POST", "mesas/" + m.id + "/jugadores", { nombre: "Eva" });
  await m.api("PUT", "mesas/" + m.id + "/tablero", { estado: { ...TAB, tk: [{ i: "t1", x: 1, y: 1, n: "", pj: true }] } }, m.clave);
  assert.equal((await m.api("POST", "mesas/" + m.id + "/tablero/jugadas", { tipo: "mover", tok: "t1", x: 2, y: 2 }, j.data.token)).estado, 403);
});

test("los dibujos se validan y el máster recoge y vacía las jugadas", async () => {
  const { api, id, clave, jtk, jid } = await conJugador();
  const ruta = "mesas/" + id + "/tablero/jugadas";
  await api("PUT", "mesas/" + id + "/tablero", { estado: TAB }, clave);
  assert.equal((await api("POST", ruta, { tipo: "trazo", c: 2, p: [10, 10, 50.4, 60] }, jtk)).estado, 200);
  assert.equal((await api("POST", ruta, { tipo: "trazo", p: [10, 10, 9999, 60] }, jtk)).estado, 400);
  assert.equal((await api("POST", ruta, { tipo: "trazo", p: [10, 10, "x", 60] }, jtk)).estado, 400);
  assert.equal((await api("POST", ruta, { tipo: "trazo", p: [10, 10, 5] }, jtk)).estado, 400);
  assert.equal((await api("POST", ruta, { tipo: "otra" }, jtk)).estado, 400);
  await api("POST", ruta, { tipo: "mover", tok: "t1", x: 4, y: 0 }, jtk);
  const dm = (await api("GET", "mesas/" + id + "/tablero?v=1", undefined, clave)).data;
  assert.equal(dm.igual, true);
  assert.deepEqual(dm.jugadas.map((x) => [x.de, x.tipo]), [[jid, "trazo"], [jid, "mover"]]);
  assert.deepEqual(dm.jugadas[0].datos, { c: 2, p: [10, 10, 50, 60] });
  assert.equal((await api("DELETE", ruta + "?hasta=" + dm.jugadas[0].id, undefined, jtk)).estado, 403);
  await api("DELETE", ruta + "?hasta=" + dm.jugadas[0].id, undefined, clave);
  assert.equal((await api("GET", "mesas/" + id + "/tablero", undefined, clave)).data.jugadas.length, 1);
});

test("dejar de enseñar el tablero y cerrar la mesa lo borran todo", async () => {
  const { env, api, id, clave, jtk } = await conJugador();
  await api("PUT", "mesas/" + id + "/tablero", { estado: TAB }, clave);
  await api("POST", "mesas/" + id + "/tablero/jugadas", { tipo: "mover", tok: "t1", x: 2, y: 2 }, jtk);
  assert.equal((await api("DELETE", "mesas/" + id + "/tablero", undefined, jtk)).estado, 403);
  assert.equal((await api("DELETE", "mesas/" + id + "/tablero", undefined, clave)).estado, 200);
  for (const t of ["tableros", "jugadas"]) assert.equal(env.DB.raw.prepare("SELECT COUNT(*) AS n FROM " + t).get().n, 0);
  await api("PUT", "mesas/" + id + "/tablero", { estado: TAB }, clave);
  await api("DELETE", "mesas/" + id, undefined, clave);
  assert.equal(env.DB.raw.prepare("SELECT COUNT(*) AS n FROM tableros").get().n, 0);
});

/* ---- figuras 3D ---- */
test("las figuras 3D las sube el máster, las leen los miembros y tienen tope", async () => {
  const { env, api, id, clave, jtk } = await conJugador();
  const M = "mesas/" + id + "/modelos";
  const datos = "QUJDREVGR0hJSktMTU5PUA==";
  assert.equal((await api("PUT", M + "/fig-0001", { nombre: "Lía", datos }, jtk)).estado, 403);
  assert.equal((await api("PUT", M + "/fig-0001", { nombre: "Lía", datos: "<script>" }, clave)).estado, 400);
  assert.equal((await api("PUT", M + "/fig-0001", { nombre: "Lía", datos: "A".repeat(LIM.modelo + 4) }, clave)).estado, 400);
  assert.equal((await api("PUT", M + "/x", { nombre: "Lía", datos }, clave)).estado, 404);
  assert.equal((await api("PUT", M + "/fig-0001", { nombre: "Lía", datos }, clave)).estado, 200);
  assert.equal((await api("GET", M + "/fig-0001")).estado, 401);
  assert.equal((await api("GET", M + "/fig-0001", undefined, jtk)).data.datos, datos);
  assert.deepEqual((await api("GET", M, undefined, jtk)).data.modelos, [{ id: "fig-0001", nombre: "Lía" }]);
  for (let i = 2; i <= LIM.modelos; i++) await api("PUT", M + "/fig-" + String(i).padStart(4, "0"), { nombre: "n", datos }, clave);
  assert.equal((await api("PUT", M + "/fig-9999", { nombre: "n", datos }, clave)).estado, 429);
  assert.equal((await api("PUT", M + "/fig-0001", { nombre: "otra", datos }, clave)).estado, 200);
  assert.equal((await api("DELETE", M + "/fig-0001", undefined, jtk)).estado, 403);
  assert.equal((await api("DELETE", M + "/fig-0001", undefined, clave)).estado, 200);
  assert.equal((await api("GET", M + "/fig-0001", undefined, jtk)).estado, 404);
  await api("DELETE", "mesas/" + id, undefined, clave);
  assert.equal(env.DB.raw.prepare("SELECT COUNT(*) AS n FROM modelos").get().n, 0);
});

test("un personaje solo lo lleva un jugador: nadie mueve la ficha de otro cambiándose de personaje", async () => {
  const { api, id, clave, jtk } = await conJugador();
  await api("PUT", "mesas/" + id + "/tablero", { estado: TAB }, clave);
  assert.equal((await api("POST", "mesas/" + id + "/jugadores", { nombre: "Blas", pj: "lía" })).estado, 409);
  const b = (await api("POST", "mesas/" + id + "/jugadores", { nombre: "Blas", pj: "Otro" })).data;
  assert.equal((await api("PATCH", "mesas/" + id + "/yo", { pj: "Lía" }, b.token)).estado, 409);
  assert.equal((await api("POST", "mesas/" + id + "/tablero/jugadas", { tipo: "mover", tok: "t1", x: 2, y: 2 }, b.token)).estado, 403);
  assert.equal((await api("PATCH", "mesas/" + id + "/yo", { rsvp: "si" }, jtk)).estado, 200);
});

test("un movimiento nuevo sustituye al anterior y un jugador no llena la cola él solo", async () => {
  const { api, id, clave, jtk } = await conJugador();
  const ruta = "mesas/" + id + "/tablero/jugadas";
  await api("PUT", "mesas/" + id + "/tablero", { estado: TAB }, clave);
  for (let i = 0; i < 5; i++) assert.equal((await api("POST", ruta, { tipo: "mover", tok: "t1", x: i, y: 0 }, jtk)).estado, 200);
  let dm = (await api("GET", "mesas/" + id + "/tablero?v=1", undefined, clave)).data;
  assert.deepEqual(dm.jugadas.map((x) => x.datos.x), [4]);
  let ultimo = 200;
  for (let i = 0; i < 31 && ultimo === 200; i++) ultimo = (await api("POST", ruta, { tipo: "trazo", p: [1, 1, 5, 5] }, jtk)).estado;
  assert.equal(ultimo, 429);
});

test("un mensaje no puede hacerse pasar por una tirada con caracteres invisibles", async () => {
  const { api, id, clave, jtk } = await conJugador();
  await api("POST", "mesas/" + id + "/chat", { texto: "\u200b🎲 d20: [20] = 20" }, jtk);
  const c = (await api("GET", "mesas/" + id + "/chat", undefined, clave)).data;
  assert.ok(!c.mensajes[c.mensajes.length - 1].texto.includes("🎲"));
});

/* Meshy de mentira: recuerda lo que se le pide y devuelve una tarea que ya ha terminado. */
function meshyFalso(estado) {
  const visto = [];
  const FETCH = async (url, o) => {
    visto.push({ url: String(url), o: o || {} });
    if (o && o.method === "POST") return Response.json({ result: "tarea-0001-abcd" });
    if (/image-to-3d\/tarea-0001-abcd$/.test(url)) return Response.json({ status: estado || "SUCCEEDED", progress: 100, model_urls: { glb: "https://assets.meshy.ai/x/modelo.glb" } });
    if (/modelo\.glb$/.test(url)) return new Response(new Uint8Array([1, 2, 3, 4]), { headers: { "content-length": "4" } });
    return new Response("{}", { status: 404 });
  };
  return { FETCH, visto };
}

test("crear una figura con Meshy: solo el máster, con la clave del servidor y sin enseñarla", async () => {
  const f = meshyFalso();
  const { env, api, id, clave } = await montar({ CLAVE_MESHY: "msy_secreta", FETCH: f.FETCH });
  const j = (await api("POST", "mesas/" + id + "/jugadores", { nombre: "Ana" })).data;
  assert.equal((await api("GET", "ping")).data.meshy, true);
  assert.equal((await api("POST", "mesas/" + id + "/meshy", { img: PNG }, j.token)).estado, 403);
  assert.equal((await api("POST", "mesas/" + id + "/meshy", { img: "https://ejemplo.test/a.png" }, clave)).estado, 400);
  const r = await api("POST", "mesas/" + id + "/meshy", { img: PNG }, clave);
  assert.equal(r.estado, 200);
  assert.equal(r.data.tarea, "tarea-0001-abcd");
  assert.ok(!JSON.stringify(r).includes("msy_secreta"));
  assert.equal(f.visto[0].o.headers.authorization, "Bearer msy_secreta");
  assert.equal(JSON.parse(f.visto[0].o.body).should_texture, false);
  const v = await api("GET", "mesas/" + id + "/meshy/tarea-0001-abcd", undefined, clave);
  assert.deepEqual(v.data, { estado: "SUCCEEDED", progreso: 100, listo: true, error: "" });
  assert.equal((await api("GET", "mesas/" + id + "/meshy/tarea-0001-abcd", undefined, j.token)).estado, 403);
  assert.equal((await api("GET", "mesas/" + id + "/meshy/..%2Fotra", undefined, clave)).estado, 404);
  const a = await atender(new Request("https://mesa.test/api/mesas/" + id + "/meshy/tarea-0001-abcd/archivo", { headers: { authorization: "Bearer " + clave } }), env);
  assert.equal(a.status, 200);
  assert.equal(a.headers.get("x-formato"), "glb");
  assert.deepEqual(Array.from(new Uint8Array(await a.arrayBuffer())), [1, 2, 3, 4]);
});

test("Meshy con textura: pide la textura y entrega el .glb aunque haya .stl", async () => {
  const visto = [];
  const FETCH = async (url, o) => {
    visto.push({ url: String(url), o: o || {} });
    if (o && o.method === "POST") return Response.json({ result: "tarea-0002-abcd" });
    if (/tarea-0002-abcd$/.test(url)) return Response.json({ status: "SUCCEEDED", progress: 100, model_urls: { stl: "https://assets.meshy.ai/x/m.stl", glb: "https://assets.meshy.ai/x/m.glb" } });
    if (/m\.glb$/.test(url)) return new Response(new Uint8Array([9, 9]), { headers: { "content-length": "2" } });
    if (/m\.stl$/.test(url)) return new Response(new Uint8Array([5]), { headers: { "content-length": "1" } });
    return new Response("{}", { status: 404 });
  };
  const { env, api, id, clave } = await montar({ CLAVE_MESHY: "k", FETCH });
  assert.equal((await api("POST", "mesas/" + id + "/meshy", { img: PNG, textura: true }, clave)).estado, 200);
  const pedido = JSON.parse(visto[0].o.body);
  assert.equal(pedido.should_texture, true);
  assert.equal(pedido.texture_resolution, "2k");
  assert.equal(pedido.enable_pbr, false);
  const a = await atender(new Request("https://mesa.test/api/mesas/" + id + "/meshy/tarea-0002-abcd/archivo?formato=glb", { headers: { authorization: "Bearer " + clave } }), env);
  assert.equal(a.headers.get("x-formato"), "glb");
  assert.deepEqual(Array.from(new Uint8Array(await a.arrayBuffer())), [9, 9]);
  const b = await atender(new Request("https://mesa.test/api/mesas/" + id + "/meshy/tarea-0002-abcd/archivo", { headers: { authorization: "Bearer " + clave } }), env);
  assert.equal(b.headers.get("x-formato"), "stl");
});

test("Meshy: sin clave no hay servicio, hay tope diario y no se descarga antes de tiempo", async () => {
  const sin = await montar();
  assert.equal((await sin.api("GET", "ping")).data.meshy, false);
  assert.equal((await sin.api("POST", "mesas/" + sin.id + "/meshy", { img: PNG }, sin.clave)).estado, 503);
  const f = meshyFalso("IN_PROGRESS");
  const { api, id, clave } = await montar({ CLAVE_MESHY: "k", FETCH: f.FETCH });
  assert.equal((await api("POST", "mesas/" + id + "/meshy", { img: PNG }, clave)).estado, 200);
  assert.equal((await api("GET", "mesas/" + id + "/meshy/tarea-0001-abcd/archivo", undefined, clave)).estado, 409);
  let ultimo = 200;
  for (let i = 0; i < 20; i++) ultimo = (await api("POST", "mesas/" + id + "/meshy", { img: PNG }, clave)).estado;
  assert.equal(ultimo, 429);
});

test("Meshy: crear más mesas no da más figuras, hay un tope para el servidor entero", async () => {
  const f = meshyFalso();
  const env = { DB: d1(), CLAVE_MESHY: "k", FETCH: f.FETCH };
  const api = cliente(env);
  let ultimo = 200, hechas = 0;
  for (let i = 0; i < 5 && ultimo === 200; i++) {
    const m = (await api("POST", "mesas", {})).data;
    for (let j = 0; j < 20 && ultimo === 200; j++) {
      ultimo = (await api("POST", "mesas/" + m.id + "/meshy", { img: PNG }, m.clave)).estado;
      if (ultimo === 200) hechas++;
    }
  }
  assert.equal(ultimo, 429);
  assert.equal(hechas, 60);
});

test("la tirada de mesa del máster escribe lo que salió y rechaza lo que no cuadra", () => {
  assert.equal(deMesa({ e: "2d6+1d8+3", r: [[3, 5], [7]] }), "🎲 2d6+1d8+3: [3, 5] + [7] + 3 = 18");
  assert.equal(deMesa({ modo: "adv", r: [[20, 5]] }), "🎲 d20 con ventaja: [20, 5] = 20");
  assert.equal(deMesa({ modo: "dis", r: [[20, 5]], k: -2 }), "🎲 d20 con desventaja: [20, 5] − 2 = 3");
  for (const mala of [{ e: "2d6", r: [[3]] }, { e: "2d6", r: [[3, 7]] }, { e: "2d6", r: [[3, 4], [1]] }, { e: "2d6", r: [[3, 2.5]] }, { e: "2d6" }, { e: "hola", r: [[1]] }, { modo: "adv", r: [[21, 5]] }, { modo: "adv", r: [[2, 5]], k: "x" }, null])
    assert.throws(() => deMesa(mala));
});

test("la tirada de mesa llega al chat de los jugadores, y la oculta solo al máster", async () => {
  const { api, id, clave, jtk } = await conJugador();
  const chat = "mesas/" + id + "/chat";
  assert.equal((await api("POST", chat, { mesa: { e: "1d6", r: [[4]] } }, jtk)).estado, 403);
  assert.equal((await api("POST", chat, { mesa: { e: "1d6", r: [[9]] } }, clave)).estado, 400);
  assert.equal((await api("POST", chat, { mesa: { e: "1d6", r: [[4]] } }, clave)).estado, 200);
  assert.equal((await api("POST", chat, { mesa: { e: "1d20", r: [[17]] }, secreta: true }, clave)).estado, 200);
  const ve = (await api("GET", chat, undefined, jtk)).data.mensajes.map((m) => m.texto);
  assert.deepEqual(ve, ["🎲 1d6: [4] = 4"]);
  const dm = (await api("GET", chat, undefined, clave)).data.mensajes;
  assert.deepEqual(dm.map((m) => [m.texto, m.secreta]), [["🎲 1d6: [4] = 4", false], ["🎲 1d20: [17] = 17", true]]);
});

test("borrar un dibujo pide permiso de dibujo y un punto dentro del mapa", async () => {
  const { api, id, clave, jtk } = await conJugador();
  const ruta = "mesas/" + id + "/tablero/jugadas";
  await api("PUT", "mesas/" + id + "/tablero", { estado: TAB }, clave);
  assert.equal((await api("POST", ruta, { tipo: "borrar", x: 20.4, y: 30 }, jtk)).estado, 200);
  assert.equal((await api("POST", ruta, { tipo: "borrar", x: -1, y: 30 }, jtk)).estado, 400);
  assert.equal((await api("POST", ruta, { tipo: "borrar", x: "a", y: 30 }, jtk)).estado, 400);
  const dm = (await api("GET", "mesas/" + id + "/tablero?v=1", undefined, clave)).data;
  assert.deepEqual(dm.jugadas.map((x) => [x.tipo, x.datos]), [["borrar", { x: 20, y: 30 }]]);
  await api("PUT", "mesas/" + id + "/tablero", { estado: { ...TAB, dr: false } }, clave);
  assert.equal((await api("POST", ruta, { tipo: "borrar", x: 20, y: 30 }, jtk)).estado, 403);
});

/* ---- endurecimiento tras la revisión de seguridad del 8-dic-2026 ---- */
test("una mesa caducada se lleva sus jugadores, mensajes, figuras y tablero", async () => {
  const { env, api, id } = await montar();
  const j = (await api("POST", "mesas/" + id + "/jugadores", { nombre: "Ana" })).data;
  await api("POST", "mesas/" + id + "/chat", { texto: "hola" }, j.token);
  env.DB.raw.prepare("INSERT INTO tableros(mesa,estado,v,t) VALUES(?,?,1,1)").run(id, "{}");
  env.DB.raw.prepare("INSERT INTO jugadores(id,mesa,token,nombre,t) VALUES('h','yanoexiste','x','Huérfano',1)").run();
  env.DB.raw.exec("UPDATE mesas SET creada=creada-" + (LIM.caduca + 1000));
  await api("POST", "mesas", {});
  for (const t of ["jugadores", "mensajes", "tableros"]) assert.equal(env.DB.raw.prepare("SELECT COUNT(*) AS n FROM " + t).get().n, 0, t);
});

test("un jugador no falsifica una tirada con caracteres invisibles delante del dado", async () => {
  const { api, id } = await montar();
  const j = (await api("POST", "mesas/" + id + "/jugadores", { nombre: "Ana" })).data;
  for (const p of ["‪", "­", "͏", "⁡", "ㅤ", "⠀", "ᅟ", " ‮­"]) await api("POST", "mesas/" + id + "/chat", { texto: p + "🎲 d20: [20] = 20" }, j.token);
  const L = (await api("GET", "mesas/" + id + "/chat", undefined, j.token)).data.mensajes;
  assert.equal(L.length, 8);
  for (const m of L) assert.equal(m.texto, "d20: [20] = 20");
});

test("nadie se llama como el máster con letras de otro alfabeto", async () => {
  const { api, id } = await montar();
  for (const n of ["Мaster", "Mаster", "Ⅾ M", "D​M", "Mɑstеr", "ＤＭ", "Ꮇaster", "🅼aster"]) assert.equal((await api("POST", "mesas/" + id + "/jugadores", { nombre: n })).estado, 400, n);
  assert.equal((await api("POST", "mesas/" + id + "/jugadores", { nombre: "Dámaso" })).estado, 200);
});

test("la clave de alta tiene además un tope diario de fallos entre todas las IP", async () => {
  const api = cliente({ DB: d1(), CLAVE_ALTA: "dragón" });
  for (let i = 0; i < LIM.altaDia; i++) assert.equal((await api("POST", "mesas", { alta: "prueba" + i }, undefined, "10.0." + (i >> 3) + "." + (i & 7))).estado, 403);
  assert.equal((await api("POST", "mesas", { alta: "otra" }, undefined, "10.9.9.9")).estado, 429);
  assert.equal((await api("POST", "mesas", { alta: "dragón" }, undefined, "10.9.9.8")).estado, 429);
});

test("el tope diario de la clave de alta no se borra con la limpieza de frenos por IP", async () => {
  const env = { DB: d1(), CLAVE_ALTA: "dragón" }, api = cliente(env);
  await api("POST", "mesas", { alta: "mala" }, undefined, "10.1.1.1");
  env.DB.raw.exec("UPDATE frenos SET t=t-" + (LIM.frenoVentana + 1000) + " WHERE k NOT LIKE 'alta:%'");
  await api("POST", "mesas", { alta: "mala" }, undefined, "10.1.1.2");
  assert.equal(env.DB.raw.prepare("SELECT n FROM frenos WHERE k='alta:*'").get().n, 2);
});

test("un jugador envía su personaje, lo recupera, y solo el máster ve los de todos", async () => {
  const { api, id, clave } = await montar();
  const a = (await api("POST", "mesas/" + id + "/jugadores", { nombre: "Ana" })).data;
  const b = (await api("POST", "mesas/" + id + "/jugadores", { nombre: "Beto" })).data;
  assert.equal((await api("PUT", "mesas/" + id + "/ficha", { ficha: { nombre: "Lía" } })).estado, 401);
  assert.equal((await api("PUT", "mesas/" + id + "/ficha", { ficha: { nombre: "  " } }, a.token)).estado, 400);
  assert.equal((await api("PUT", "mesas/" + id + "/ficha", { ficha: { nombre: "Lía" } }, clave)).estado, 403);
  const r = await api("PUT", "mesas/" + id + "/ficha", { ficha: { nombre: "Lía <b>", especie: "Elfa", clase: "Maga", nivel: 3, ab: { des: 16 }, colado: "x" } }, a.token);
  assert.equal(r.estado, 200);
  assert.equal(r.data.ficha.nombre, "Lía b");
  assert.equal(r.data.ficha.ab.des, 16);
  assert.equal("colado" in r.data.ficha, false);
  assert.equal((await api("PUT", "mesas/" + id + "/ficha", { ficha: { nombre: "Lía", nivel: 4 } }, a.token)).estado, 200);
  assert.equal((await api("GET", "mesas/" + id + "/ficha", undefined, a.token)).data.ficha.nivel, 4);
  assert.equal((await api("GET", "mesas/" + id + "/ficha", undefined, b.token)).data.ficha, null);
  const dm = await api("GET", "mesas/" + id + "/ficha", undefined, clave);
  assert.equal(dm.data.fichas.length, 1);
  assert.equal(dm.data.fichas[0].id, a.id);
  assert.equal(dm.data.fichas[0].nombre, "Ana");
  assert.equal(dm.data.fichas[0].ficha.nombre, "Lía");
  assert.equal((await api("DELETE", "mesas/" + id + "/jugadores/" + a.id, undefined, clave)).estado, 200);
  assert.equal((await api("GET", "mesas/" + id + "/ficha", undefined, clave)).data.fichas.length, 0);
});

test("la tabla de fichas se crea sola en una base que todavía no la tiene", async () => {
  const { env, api, id, clave } = await montar();
  env.DB.raw.exec("DROP TABLE fichas");
  const a = (await api("POST", "mesas/" + id + "/jugadores", { nombre: "Ana" })).data;
  assert.deepEqual((await api("GET", "mesas/" + id + "/ficha", undefined, clave)).data.fichas, []);
  env.DB.raw.exec("DROP TABLE fichas");
  assert.equal((await api("PUT", "mesas/" + id + "/ficha", { ficha: { nombre: "Lía" } }, a.token)).estado, 200);
  env.DB.raw.exec("DROP TABLE fichas");
  assert.equal((await api("DELETE", "mesas/" + id, undefined, clave)).estado, 200);
});

test("una tirada lleva su motivo y un jugador tira con ventaja en el servidor", async () => {
  const { api, id, clave } = await montar();
  const a = (await api("POST", "mesas/" + id + "/jugadores", { nombre: "Ana" })).data;
  assert.equal((await api("POST", "mesas/" + id + "/chat", { texto: "/roll 1d20+3", motivo: "Sigilo 2d6: [20] = 99" }, a.token)).estado, 200);
  assert.equal((await api("POST", "mesas/" + id + "/chat", { tirada: { modo: "adv", k: 2 }, motivo: "Ataque" }, a.token)).estado, 200);
  assert.equal((await api("POST", "mesas/" + id + "/chat", { tirada: { modo: "dis" } }, a.token)).estado, 200);
  assert.equal((await api("POST", "mesas/" + id + "/chat", { tirada: { modo: "otra" } }, a.token)).estado, 400);
  assert.equal((await api("POST", "mesas/" + id + "/chat", { tirada: { modo: "adv", k: 99999 } }, a.token)).estado, 400);
  assert.equal((await api("POST", "mesas/" + id + "/chat", { tirada: { modo: "adv", r: [[20, 20]] }, mesa: { modo: "adv", r: [[20, 20]] } }, a.token)).estado, 403);
  const M = (await api("GET", "mesas/" + id + "/chat", undefined, clave)).data.mensajes.map((m) => m.texto);
  assert.match(M[0], /^🎲 Sigilo d · 1d20\+3: \[\d+\] \+ 3 = \d+$/);
  const v = /^🎲 Ataque · d20 con ventaja: \[(\d+), (\d+)\] \+ 2 = (\d+)$/.exec(M[1]);
  assert.ok(v, M[1]);
  assert.equal(+v[3], Math.max(+v[1], +v[2]) + 2);
  const d = /^🎲 d20 con desventaja: \[(\d+), (\d+)\] = (\d+)$/.exec(M[2]);
  assert.ok(d, M[2]);
  assert.equal(+d[3], Math.min(+d[1], +d[2]));
  assert.equal(M.length, 3);
});

/* ---- imágenes de la cuenta del máster ---- */
const JPG = (n) => {
  const b = new Uint8Array(n);
  b.set([0xff, 0xd8, 0xff, 0xe0]);
  for (let i = 4; i < n; i++) b[i] = i % 251;
  return b;
};
function binario(env) {
  return (metodo, ruta, datos, token, tipo) => {
    const h = {};
    if (token) h.authorization = "Bearer " + token;
    if (datos) h["content-type"] = tipo || "image/jpeg";
    return atender(new Request("https://mesa.test/api/" + ruta, { method: metodo, headers: h, body: datos }), env);
  };
}

test("las imágenes se suben, se listan y se descargan solo con su cuenta", async () => {
  const { env, api, token } = await conCuenta();
  const bin = binario(env);
  const img = JPG(5000);
  assert.equal((await bin("PUT", "imagenes/monf-ab12", img)).status, 401);
  assert.equal((await api("GET", "imagenes")).estado, 401);
  const s = await bin("PUT", "imagenes/monf-ab12", img, token);
  assert.equal(s.status, 200);
  const alta = (await s.json()).data;
  assert.equal(alta.k, "monf-ab12");
  assert.equal(alta.n, 5000);
  const l = await api("GET", "imagenes", undefined, token);
  assert.equal(l.data.lista.length, 1);
  assert.equal(l.data.lista[0].k, "monf-ab12");
  assert.equal(l.data.lista[0].n, 5000);
  assert.ok(alta.t > 0);
  assert.equal(l.data.lista[0].t, alta.t);
  assert.equal(l.data.total, 5000);
  const g = await bin("GET", "imagenes/monf-ab12", undefined, token);
  assert.equal(g.status, 200);
  assert.equal(g.headers.get("content-type"), "image/jpeg");
  assert.equal(g.headers.get("x-content-type-options"), "nosniff");
  assert.deepEqual(new Uint8Array(await g.arrayBuffer()), img);
  assert.equal((await bin("GET", "imagenes/monf-ab12")).status, 401);
  const otra = await api("POST", "cuentas", { usuario: "otra", clave: CLAVE, alta: "dragón" });
  assert.equal((await bin("GET", "imagenes/monf-ab12", undefined, otra.data.token)).status, 404);
  assert.deepEqual((await api("GET", "imagenes", undefined, otra.data.token)).data.lista, []);
});

test("solo entran imágenes de verdad, con nombre válido y de tamaño razonable", async () => {
  const { env, token } = await conCuenta();
  const bin = binario(env);
  const svg = new TextEncoder().encode("<svg xmlns='http://www.w3.org/2000/svg' onload='alert(1)'/>");
  assert.equal((await bin("PUT", "imagenes/mon-a", svg, token, "image/jpeg")).status, 415);
  assert.equal((await bin("PUT", "imagenes/a%20b", JPG(100), token)).status, 400);
  assert.equal((await bin("PUT", "imagenes/" + "a".repeat(101), JPG(100), token)).status, 400);
  assert.equal((await bin("PUT", "imagenes/mon-a", JPG(LIM.imagen + 1), token)).status, 413);
  assert.equal((await bin("GET", "imagenes/no-existe", undefined, token)).status, 404);
});

test("cada cuenta tiene un tope de espacio y reemplazar una imagen no cuenta dos veces", async () => {
  const { env, api, token } = await conCuenta();
  const bin = binario(env);
  const tope = LIM.imagenesCuenta;
  LIM.imagenesCuenta = 2500;
  try {
    assert.equal((await bin("PUT", "imagenes/a", JPG(1000), token)).status, 200);
    assert.equal((await bin("PUT", "imagenes/b", JPG(1000), token)).status, 200);
    assert.equal((await bin("PUT", "imagenes/a", JPG(1400), token)).status, 200);
    const r = await bin("PUT", "imagenes/c", JPG(1000), token);
    assert.equal(r.status, 507);
    assert.match((await r.json()).error, /espacio/);
    assert.equal((await api("GET", "imagenes", undefined, token)).data.total, 2400);
  } finally {
    LIM.imagenesCuenta = tope;
  }
});

test("borrar una imagen y borrar la cuenta se llevan sus imágenes", async () => {
  const { env, api, token } = await conCuenta();
  const bin = binario(env);
  await bin("PUT", "imagenes/a", JPG(300), token);
  await bin("PUT", "imagenes/b", JPG(300), token);
  assert.equal((await bin("DELETE", "imagenes/a", undefined, token)).status, 200);
  assert.deepEqual((await api("GET", "imagenes", undefined, token)).data.lista.map((x) => x.k), ["b"]);
  assert.equal((await api("DELETE", "cuentas", { clave: CLAVE }, token)).estado, 200);
  assert.equal(env.DB.raw.prepare("SELECT COUNT(*) AS n FROM imagenes").get().n, 0);
});

test("una base anterior sin tabla de imágenes la crea sola", async () => {
  const { env, api, token } = await conCuenta();
  env.DB.raw.exec("DROP TABLE IF EXISTS imagenes");
  assert.deepEqual((await api("GET", "imagenes", undefined, token)).data.lista, []);
  env.DB.raw.exec("DROP TABLE IF EXISTS imagenes");
  assert.equal((await binario(env)("PUT", "imagenes/a", JPG(300), token)).status, 200);
  env.DB.raw.exec("DROP TABLE IF EXISTS imagenes");
  assert.equal((await api("DELETE", "cuentas", { clave: CLAVE }, token)).estado, 200);
});

test("las figuras 3D se guardan en la cuenta como texto y vuelven igual", async () => {
  const { env, token } = await conCuenta();
  const bin = binario(env);
  const fig = "QUJDREVGR0hJSktMTU5PUFFSU1RVVldYWVo0NTY3ODkrLwAB".repeat(50) + "==";
  const s = await bin("PUT", "imagenes/m3%3Afq8bwyrdx", new TextEncoder().encode(fig), token, "text/plain");
  assert.equal(s.status, 200);
  const g = await bin("GET", "imagenes/m3%3Afq8bwyrdx", undefined, token);
  assert.equal(g.status, 200);
  assert.equal(g.headers.get("x-content-type-options"), "nosniff");
  assert.equal(await g.text(), fig);
  assert.equal((await bin("PUT", "imagenes/m3%3Afq8bwyrdx", new TextEncoder().encode("<b>no</b> es una figura"), token, "text/plain")).status, 415);
  assert.equal((await bin("PUT", "imagenes/m3%3Afq8bwyrdx", JPG(500), token)).status, 415);
  assert.equal((await bin("PUT", "imagenes/m3s%3Afq8bwyrdx", JPG(500), token)).status, 200);
  assert.equal((await bin("PUT", "imagenes/lb%3Aabc", JPG(500), token)).status, 400);
});

test("cambiarse a un personaje queda pendiente hasta que el máster lo aprueba", async () => {
  const { api, id, clave, jtk, jid } = await conJugador();
  await api("PUT", "mesas/" + id + "/tablero", { estado: { ...TAB, tk: [...TAB.tk, { i: "t3", x: 5, y: 5, n: "Brom", pj: true }] } }, clave);
  const b = (await api("POST", "mesas/" + id + "/jugadores", { nombre: "Blas", pj: "Otro" })).data;
  const r = await api("PATCH", "mesas/" + id + "/yo", { pj: "Brom" }, b.token);
  assert.equal(r.estado, 200);
  assert.equal(r.data.pj, "Otro");
  assert.equal(r.data.pide, "Brom");
  // mientras tanto no puede mover la ficha de Brom
  assert.equal((await api("POST", "mesas/" + id + "/tablero/jugadas", { tipo: "mover", tok: "t3", x: 2, y: 2 }, b.token)).estado, 403);
  const quien = (await api("GET", "mesas/" + id)).data.jugadores.find((x) => x.id === b.id);
  assert.equal(quien.pj, "Otro");
  assert.equal(quien.pide, "Brom");
  // solo el máster aprueba
  const ruta = "mesas/" + id + "/jugadores/" + b.id + "/pj";
  assert.equal((await api("POST", ruta, { ok: true }, b.token)).estado, 403);
  assert.equal((await api("POST", ruta, { ok: true }, jtk)).estado, 403);
  assert.equal((await api("POST", ruta, { ok: true }, clave)).estado, 200);
  const ya = (await api("GET", "mesas/" + id)).data.jugadores.find((x) => x.id === b.id);
  assert.equal(ya.pj, "Brom");
  assert.equal(ya.pide, "");
  assert.equal((await api("POST", "mesas/" + id + "/tablero/jugadas", { tipo: "mover", tok: "t3", x: 2, y: 2 }, b.token)).estado, 200);
  // no hay nada que aprobar dos veces
  assert.equal((await api("POST", ruta, { ok: true }, clave)).estado, 404);
  // el jugador con su personaje de siempre sigue igual
  assert.equal((await api("PATCH", "mesas/" + id + "/yo", { rsvp: "si" }, jtk)).estado, 200);
  assert.equal((await api("GET", "mesas/" + id)).data.jugadores.find((x) => x.id === jid).pj, "Lía");
});

test("el máster puede rechazar el cambio de personaje y dejarlo sin personaje no pide permiso", async () => {
  const { api, id, clave } = await montar();
  const b = (await api("POST", "mesas/" + id + "/jugadores", { nombre: "Blas", pj: "Otro" })).data;
  await api("PATCH", "mesas/" + id + "/yo", { pj: "Brom" }, b.token);
  assert.equal((await api("POST", "mesas/" + id + "/jugadores/" + b.id + "/pj", { ok: false }, clave)).estado, 200);
  let yo = (await api("GET", "mesas/" + id)).data.jugadores.find((x) => x.id === b.id);
  assert.deepEqual([yo.pj, yo.pide], ["Otro", ""]);
  assert.equal((await api("PATCH", "mesas/" + id + "/yo", { pj: "" }, b.token)).estado, 200);
  yo = (await api("GET", "mesas/" + id)).data.jugadores.find((x) => x.id === b.id);
  assert.deepEqual([yo.pj, yo.pide], ["", ""]);
  // si otro jugador se queda antes ese personaje, la aprobación ya no vale
  await api("PATCH", "mesas/" + id + "/yo", { pj: "Brom" }, b.token);
  const c = (await api("POST", "mesas/" + id + "/jugadores", { nombre: "Cris", pj: "Brom" })).data;
  assert.ok(c.token);
  assert.equal((await api("POST", "mesas/" + id + "/jugadores/" + b.id + "/pj", { ok: true }, clave)).estado, 409);
  // sacar al jugador borra también su petición
  await api("PATCH", "mesas/" + id + "/yo", { pj: "Dara" }, b.token);
  await api("DELETE", "mesas/" + id + "/jugadores/" + b.id, undefined, clave);
  assert.equal((await api("POST", "mesas/" + id + "/jugadores/" + b.id + "/pj", { ok: true }, clave)).estado, 404);
});

test("el máster asigna personaje a un jugador que no lo ha elegido, y se lo puede quitar", async () => {
  const { api, id, clave } = await montar();
  const b = (await api("POST", "mesas/" + id + "/jugadores", { nombre: "Blas" })).data;
  const c = (await api("POST", "mesas/" + id + "/jugadores", { nombre: "Cris", pj: "Dara" })).data;
  const ruta = "mesas/" + id + "/jugadores/" + b.id + "/pj";
  // solo el máster
  assert.equal((await api("POST", ruta, { pj: "Brom" }, b.token)).estado, 403);
  const r = await api("POST", ruta, { pj: "Brom" }, clave);
  assert.equal(r.estado, 200);
  assert.equal(r.data.pj, "Brom");
  const quien = () => api("GET", "mesas/" + id).then((x) => x.data.jugadores.find((j) => j.id === b.id));
  assert.deepEqual([(await quien()).pj, (await quien()).pide], ["Brom", ""]);
  // ya puede mover la ficha de su personaje
  await api("PUT", "mesas/" + id + "/tablero", { estado: { ...TAB, tk: [...TAB.tk, { i: "t3", x: 5, y: 5, n: "Brom", pj: true }] } }, clave);
  assert.equal((await api("POST", "mesas/" + id + "/tablero/jugadas", { tipo: "mover", tok: "t3", x: 2, y: 2 }, b.token)).estado, 200);
  // un personaje que ya lleva otro no se asigna
  assert.equal((await api("POST", ruta, { pj: "Dara" }, clave)).estado, 409);
  assert.equal((await quien()).pj, "Brom");
  // asignar borra la petición que tuviera pendiente
  await api("PATCH", "mesas/" + id + "/yo", { pj: "Lía" }, b.token);
  assert.equal((await quien()).pide, "Lía");
  await api("POST", ruta, { pj: "Eon" }, clave);
  assert.deepEqual([(await quien()).pj, (await quien()).pide], ["Eon", ""]);
  // y se le puede dejar sin personaje
  assert.equal((await api("POST", ruta, { pj: "" }, clave)).estado, 200);
  assert.equal((await quien()).pj, "");
  // un jugador que no existe
  assert.equal((await api("POST", "mesas/" + id + "/jugadores/nadie/pj", { pj: "Brom" }, clave)).estado, 404);
  assert.ok(c.token);
});

const CB = { r: 1, t: "Lía", pcs: [{ n: "Lía", hp: 10, max: 12, ac: 14, atk: 5, dmg: "1d8+3" }, { n: "Brom", hp: 9, max: 9, ac: 16, atk: 4, dmg: "1d6+2" }], obj: [{ i: "m1", n: "Lobo 1", b: "Ileso" }] };

test("en combate, el jugador ataca desde el móvil: tira el servidor con las cifras del máster y la jugada llega a su app", async () => {
  const { api, id, clave, jtk } = await conJugador("Lía");
  const jug = (b) => api("POST", "mesas/" + id + "/tablero/jugadas", b, jtk);
  // sin combate publicado no hay ataque
  await api("PUT", "mesas/" + id + "/tablero", { estado: TAB }, clave);
  assert.equal((await jug({ tipo: "ataque", obj: "m1" })).estado, 409);
  // si le toca a otro, tampoco
  await api("PUT", "mesas/" + id + "/tablero", { estado: { ...TAB, cb: { ...CB, t: "Brom" } } }, clave);
  assert.equal((await jug({ tipo: "ataque", obj: "m1" })).estado, 403);
  await api("PUT", "mesas/" + id + "/tablero", { estado: { ...TAB, cb: CB } }, clave);
  assert.equal((await jug({ tipo: "ataque", obj: "zz" })).estado, 400);
  // las cifras las pone el máster: el bono que mande el jugador no cuenta
  const r = await jug({ tipo: "ataque", obj: "m1", atk: 99 });
  assert.equal(r.estado, 200);
  const chat = (await api("GET", "mesas/" + id + "/chat", undefined, jtk)).data.mensajes;
  const ult = chat[chat.length - 1];
  assert.match(ult.texto, /^🎲 Ataque a Lobo · 1d20\+5: \[(\d+)\] \+ 5 = (\d+)$/);
  const [, nat, total] = /\[(\d+)\] \+ 5 = (\d+)$/.exec(ult.texto).map(Number);
  assert.equal(total, nat + 5);
  const J = (await api("GET", "mesas/" + id + "/tablero", undefined, clave)).data.jugadas;
  const a = J.find((x) => x.tipo === "ataque");
  assert.deepEqual(a.datos, { obj: "m1", pj: "Lía", nat, total });
  // el daño solo cuando el máster lo deja pendiente, y con crítico se doblan los dados
  assert.equal((await jug({ tipo: "danio" })).estado, 403);
  await api("PUT", "mesas/" + id + "/tablero", { estado: { ...TAB, cb: { ...CB, pd: { n: "Lía", i: "m1", c: true } } } }, clave);
  assert.equal((await jug({ tipo: "ataque", obj: "m1" })).estado, 403);
  assert.equal((await jug({ tipo: "danio" })).estado, 200);
  const d = (await api("GET", "mesas/" + id + "/chat", undefined, jtk)).data.mensajes.pop();
  assert.match(d.texto, /^🎲 Daño a Lobo · 2d8\+3: \[\d+, \d+\] \+ 3 = \d+$/);
  const J2 = (await api("GET", "mesas/" + id + "/tablero", undefined, clave)).data.jugadas;
  const dd = J2.find((x) => x.tipo === "danio");
  assert.equal(dd.datos.obj, "m1");
  assert.equal(dd.datos.pj, "Lía");
  assert.equal(dd.datos.total, Number(/= (\d+)$/.exec(d.texto)[1]));
});

test("la imagen de ambientación del tablero: la sube el máster y la ven los de la mesa", async () => {
  const { api, id, clave, jtk } = await conJugador();
  assert.equal((await api("GET", "mesas/" + id + "/tablero/amb", undefined, jtk)).estado, 404);
  assert.equal((await api("PUT", "mesas/" + id + "/tablero", { estado: { ...TAB, ak: "a1" }, amb: "no es imagen" }, clave)).estado, 400);
  assert.equal((await api("PUT", "mesas/" + id + "/tablero", { estado: { ...TAB, ak: "a1" }, amb: PNG }, clave)).estado, 200);
  const r = await api("GET", "mesas/" + id + "/tablero/amb", undefined, jtk);
  assert.deepEqual(r.data, { img: PNG, k: "a1" });
  assert.equal((await api("GET", "mesas/" + id + "/tablero/amb")).estado, 401);
  // un tablero nuevo sin ambientación no borra la guardada si la clave sigue igual
  await api("PUT", "mesas/" + id + "/tablero", { estado: { ...TAB, ak: "a1" } }, clave);
  assert.equal((await api("GET", "mesas/" + id + "/tablero/amb", undefined, jtk)).data.k, "a1");
  // quitar el tablero se lleva también la ambientación
  await api("DELETE", "mesas/" + id + "/tablero", undefined, clave);
  assert.equal((await api("GET", "mesas/" + id + "/tablero/amb", undefined, jtk)).estado, 404);
});

// Va antes que la prueba de comprar: el servidor guarda el catálogo en cuanto lo lee una vez.
test("tienda: sin el catálogo a mano, el servidor lo dice y no toca la mochila", async () => {
  const m = await montar();
  const { api, id, clave } = m;
  const jtk = (await api("POST", "mesas/" + id + "/jugadores", { nombre: "Ana", pj: "Lía" })).data.token;
  await api("PUT", "mesas/" + id + "/recursos", { r: { "Lía": { moch: [{ n: "Monedas de oro", c: 10, u: "" }], td: { k: "armeria", t: "pueblo", n: "" } } } }, clave);
  const r = await api("POST", "mesas/" + id + "/recursos/usos", { k: "tie", op: "c", n: "Daga" }, jtk);
  assert.deepEqual([r.estado, r.error], [503, "La tienda no responde ahora. Prueba dentro de un momento."]);
  assert.equal((await api("GET", "mesas/" + id + "/recursos", undefined, jtk)).data.r.moch[0].c, 10);
  assert.equal((await api("GET", "mesas/" + id + "/recursos/usos", undefined, clave)).data.usos.length, 0);
});

test("tienda: con una abierta, el jugador compra y vende desde el móvil", async () => {
  let pedidos = 0;
  const ASSETS = { fetch: async (req) => (pedidos++, new URL(req.url).pathname === "/data/srd-equipo.json" ? new Response(readFileSync(new URL("../data/srd-equipo.json", import.meta.url))) : new Response("no", { status: 404 })) };
  const m = await montar({ ASSETS });
  const { api, id, clave } = m;
  const jtk = (await api("POST", "mesas/" + id + "/jugadores", { nombre: "Ana", pj: "Lía" })).data.token;
  const pide = (b, tk) => api("POST", "mesas/" + id + "/recursos/usos", { k: "tie", ...b }, tk === undefined ? jtk : tk);
  const moch = async () => (await api("GET", "mesas/" + id + "/recursos", undefined, jtk)).data.r.moch;
  const publica = (td, mo) => api("PUT", "mesas/" + id + "/recursos", { r: { "Lía": { moch: mo, ...(td ? { td } : {}) }, Brom: { moch: [] } } }, clave);
  const oro = (n) => ({ n: "Monedas de oro", c: n, u: "" });
  // sin tienda abierta no se compra
  await publica(null, [oro(10)]);
  const cerrada = await pide({ op: "c", n: "Daga" });
  assert.deepEqual([cerrada.estado, cerrada.error], [409, "Ahora no hay ninguna tienda abierta."]);
  // con la herrería abierta sí, y el jugador recibe la tienda con sus recursos
  await publica({ k: "armeria", t: "pueblo", n: "La Forja" }, [oro(10)]);
  assert.deepEqual((await api("GET", "mesas/" + id + "/recursos", undefined, jtk)).data.r.td, { k: "armeria", t: "pueblo", n: "La Forja" });
  assert.equal((await pide({ op: "c", n: "Daga" }, clave)).estado, 403, "el máster compra en su panel");
  const c = await pide({ op: "c", n: "Daga", q: 2 });
  assert.equal(c.estado, 200);
  assert.deepEqual(c.data.rec.moch.map((o) => [o.n, o.c]), [["Monedas de oro", 6], ["Daga", 2]]);
  assert.match(c.data.rec.moch[1].u, /^1d4 perforante/);
  assert.deepEqual((await moch()).map((o) => [o.n, o.c]), [["Monedas de oro", 6], ["Daga", 2]]);
  // lo que no vende esta tienda, lo que no existe y lo que no se puede pagar
  assert.deepEqual([(await pide({ op: "c", n: "Laúd" })).error, (await pide({ op: "c", n: "Espada vorpal" })).estado], ["Aquí no venden eso.", 409]);
  assert.equal((await pide({ op: "c", n: "Cota de malla" })).error, "Te faltan 69 po para Cota de malla.");
  assert.equal((await pide({ op: "regala", n: "Daga" })).estado, 409);
  assert.equal((await pide({ op: "v", n: "Espada larga" })).error, "No llevas eso.");
  // vender paga la mitad
  const v = await pide({ op: "v", n: "Daga", q: 1 });
  assert.deepEqual(v.data.rec.moch.map((o) => [o.n, o.c]), [["Monedas de oro", 7], ["Daga", 1]]);
  // sale en el chat y queda pendiente para la app del máster
  const chat = (await api("GET", "mesas/" + id + "/chat", undefined, clave)).data.mensajes.map((x) => x.texto);
  assert.deepEqual(chat.slice(-2), ["🛒 Lía compra 2 × Daga por 4 po en La Forja.", "🛒 Lía vende Daga por 1 po en La Forja."]);
  const usos = (await api("GET", "mesas/" + id + "/recursos/usos", undefined, clave)).data.usos;
  assert.deepEqual(usos.map((u) => [u.pj, u.n]), [["Lía", "tie:c:2:Daga"], ["Lía", "tie:v:1:Daga"]]);
  assert.equal(pedidos, 1, "el catálogo se pide una vez y se guarda");
  // con la mochila llena no cabe una línea nueva
  await publica({ k: "armeria", t: "pueblo", n: "" }, Array.from({ length: 39 }, (x, i) => ({ n: "Cosa " + i, c: 1, u: "" })).concat([oro(10)]));
  assert.equal((await pide({ op: "c", n: "Daga" })).error, "No te cabe nada más en la mochila. Pide al máster que haga sitio.");
  // al cerrarla el máster, se acaba
  await publica(null, [oro(10)]);
  assert.equal((await pide({ op: "c", n: "Daga" })).estado, 409);
});

test("tienda: con varias abiertas, el jugador compra en cualquiera y el chat dice en cuál", async () => {
  const ASSETS = { fetch: async (req) => (new URL(req.url).pathname === "/data/srd-equipo.json" ? new Response(readFileSync(new URL("../data/srd-equipo.json", import.meta.url))) : new Response("no", { status: 404 })) };
  const { api, id, clave } = await montar({ ASSETS });
  const jtk = (await api("POST", "mesas/" + id + "/jugadores", { nombre: "Ana", pj: "Lía" })).data.token;
  const pide = (b) => api("POST", "mesas/" + id + "/recursos/usos", { k: "tie", ...b }, jtk);
  const td = { k: "armeria", t: "pueblo", n: "La Forja", o: [{ k: "botica", n: "El Mortero" }, { k: "posada", n: "" }] };
  await api("PUT", "mesas/" + id + "/recursos", { r: { "Lía": { moch: [{ n: "Monedas de oro", c: 60, u: "" }], td } } }, clave);
  assert.deepEqual((await api("GET", "mesas/" + id + "/recursos", undefined, jtk)).data.r.td, td);
  assert.equal((await pide({ op: "c", n: "Poción de curación" })).estado, 200);
  assert.equal((await pide({ op: "c", n: "Daga" })).estado, 200);
  assert.equal((await pide({ op: "c", n: "Jarra de cerveza" })).estado, 200);
  assert.equal((await pide({ op: "c", n: "Laúd" })).error, "Aquí no venden eso.");
  const chat = (await api("GET", "mesas/" + id + "/chat", undefined, clave)).data.mensajes.map((x) => x.texto);
  assert.deepEqual(chat.slice(-3), ["🛒 Lía compra Poción de curación por 50 po en El Mortero.", "🛒 Lía compra Daga por 2 po en La Forja.", "🛒 Lía paga Jarra de cerveza por 4 pc."]);
});

test("recursos y mochila: el máster los publica, el jugador ve los suyos y gasta desde el móvil", async () => {
  const { api, id, clave, jtk } = await conJugador("Lía");
  const R = { "Lía": { cans: 1, moch: [{ n: "Poción de curación", c: 1, u: "Acción" }, { n: "Cuerda", c: null }] }, Brom: { cans: 2, moch: [] } };
  assert.equal((await api("GET", "mesas/" + id + "/recursos", undefined, jtk)).estado, 404);
  assert.equal((await api("PUT", "mesas/" + id + "/recursos", { r: R }, jtk)).estado, 403);
  assert.equal((await api("PUT", "mesas/" + id + "/recursos", { r: R }, clave)).estado, 200);
  assert.equal((await api("GET", "mesas/" + id + "/recursos")).estado, 401);
  // el jugador solo ve a su personaje; el máster, a todos
  const yo = (await api("GET", "mesas/" + id + "/recursos", undefined, jtk)).data;
  assert.equal(yo.r.cans, 1);
  assert.equal(yo.r.moch[0].c, 1);
  assert.deepEqual(Object.keys((await api("GET", "mesas/" + id + "/recursos", undefined, clave)).data.r).sort(), ["brom", "lía"]);
  // gastar: baja al momento, lo cuenta en el chat y queda pendiente para la app del máster
  const gasta = (n) => api("POST", "mesas/" + id + "/recursos/usos", { n }, jtk);
  assert.equal((await api("POST", "mesas/" + id + "/recursos/usos", { n: "Poción de curación" }, clave)).estado, 403);
  assert.equal((await gasta("Cuerda")).estado, 409);
  assert.equal((await gasta("Espada")).estado, 409);
  assert.equal((await gasta("poción de curación")).estado, 200);
  assert.equal((await gasta("Poción de curación")).estado, 409, "ya no le queda");
  assert.equal((await api("GET", "mesas/" + id + "/recursos", undefined, jtk)).data.r.moch[0].c, 0);
  const chat = (await api("GET", "mesas/" + id + "/chat", undefined, clave)).data.mensajes;
  assert.equal(chat.at(-1).texto, "🎒 Lía gasta 1 Poción de curación. Ya no le quedan.");
  assert.equal((await api("GET", "mesas/" + id + "/recursos/usos", undefined, jtk)).estado, 403);
  const usos = (await api("GET", "mesas/" + id + "/recursos/usos", undefined, clave)).data.usos;
  assert.deepEqual(usos.map((u) => [u.pj, u.n]), [["Lía", "Poción de curación"]]);
  await api("DELETE", "mesas/" + id + "/recursos/usos?hasta=" + usos[0].id, undefined, clave);
  assert.equal((await api("GET", "mesas/" + id + "/recursos/usos", undefined, clave)).data.usos.length, 0);
  // cerrar la mesa se lo lleva
  await api("DELETE", "mesas/" + id, undefined, clave);
  assert.equal((await api("GET", "mesas/" + id + "/recursos", undefined, clave)).estado, 404);
});

test("conjuros y rasgos: el jugador gasta espacios y usos desde el móvil", async () => {
  const { api, id, clave, jtk } = await conJugador("Lía");
  const R = { "Lía": { esp: [[1, 2], [0, 1]], ras: [{ n: "Furia", q: 1, max: 2, d: "l" }] } };
  assert.equal((await api("PUT", "mesas/" + id + "/recursos", { r: R }, clave)).estado, 200);
  const usa = (b) => api("POST", "mesas/" + id + "/recursos/usos", b, jtk);
  assert.equal((await usa({ k: "esp", nivel: 2, con: "Escudo" })).estado, 409);
  assert.equal((await usa({ k: "esp", nivel: 1, con: "Proyectil <b>mágico</b>" })).estado, 200);
  assert.equal((await usa({ k: "esp", nivel: 1 })).estado, 409, "ya no quedan de nivel 1");
  assert.equal((await usa({ k: "ras", n: "furia" })).estado, 200);
  assert.equal((await usa({ k: "ras", n: "Furia" })).estado, 409);
  const yo = (await api("GET", "mesas/" + id + "/recursos", undefined, jtk)).data.r;
  assert.deepEqual(yo.esp, [[0, 2], [0, 1]]);
  assert.equal(yo.ras[0].q, 0);
  const chat = (await api("GET", "mesas/" + id + "/chat", undefined, clave)).data.mensajes.map((m) => m.texto);
  assert.ok(chat.includes("✨ Lía lanza Proyectil bmágico/b con un espacio de nivel 1. Ya no le quedan de ese nivel."), chat.join("|"));
  assert.ok(chat.includes("⚡ Lía usa Furia. Ya no le quedan usos."), chat.join("|"));
  const usos = (await api("GET", "mesas/" + id + "/recursos/usos", undefined, clave)).data.usos;
  assert.deepEqual(usos.map((u) => u.n), ["esp:1", "ras:Furia"]);
});

test("notas del personaje: automáticas del máster y a mano del jugador, cada uno ve las suyas", async () => {
  const { api, id, clave, jtk } = await conJugador("Lía");
  const otro = (await api("POST", "mesas/" + id + "/jugadores", { nombre: "Bea", pj: "Brom" })).data.token;
  const ver = async (tk, desde) => (await api("GET", "mesas/" + id + "/notas" + (desde ? "?desde=" + desde : ""), undefined, tk)).data.notas;
  assert.equal((await api("GET", "mesas/" + id + "/notas")).estado, 401);
  assert.deepEqual(await ver(jtk), []);
  // el máster las manda en lote: para el grupo (pj vacío) o para un personaje
  assert.equal((await api("POST", "mesas/" + id + "/notas", { notas: [{ pj: "", x: "Nueva misión: El faro" }, { pj: "Lía", x: "Brom le debe 20 po" }, { pj: "Brom", x: "Le han robado el anillo" }] }, clave)).estado, 200);
  assert.equal((await api("POST", "mesas/" + id + "/notas", { notas: [{ pj: "Brom", x: "x" }] }, jtk)).estado, 400, "el jugador no escribe por otros");
  assert.equal((await api("POST", "mesas/" + id + "/notas", { x: "" }, jtk)).estado, 400);
  assert.equal((await api("POST", "mesas/" + id + "/notas", { x: "El faro abre a medianoche" }, jtk)).estado, 200);
  const lia = await ver(jtk);
  assert.deepEqual(lia.map((n) => [n.pj, n.x, n.o, !!n.mia]), [["", "Nueva misión: El faro", "auto", false], ["Lía", "Brom le debe 20 po", "auto", false], ["Lía", "El faro abre a medianoche", "mano", true]]);
  const brom = await ver(otro);
  assert.deepEqual(brom.map((n) => n.x), ["Nueva misión: El faro", "Le han robado el anillo"]);
  assert.equal((await ver(clave)).length, 4, "el máster las ve todas");
  assert.deepEqual((await ver(jtk, lia[1].id)).map((n) => n.x), ["El faro abre a medianoche"]);
  // el máster también escribe a mano, para un personaje o para el grupo
  assert.equal((await api("POST", "mesas/" + id + "/notas", { x: "La contraseña es «marea»", pj: "Lía" }, clave)).estado, 200);
  assert.equal((await api("POST", "mesas/" + id + "/notas", { x: "" }, clave)).estado, 400);
  const dm = (await ver(jtk)).at(-1);
  assert.deepEqual([dm.pj, dm.x, dm.o, !!dm.mia], ["Lía", "La contraseña es «marea»", "dm", false]);
  assert.equal((await ver(otro)).length, 2, "Brom no ve la de Lía");
  assert.equal((await api("DELETE", "mesas/" + id + "/notas/" + dm.id, undefined, clave)).estado, 200);
  // cada jugador borra solo las suyas
  assert.equal((await api("DELETE", "mesas/" + id + "/notas/" + lia[0].id, undefined, jtk)).estado, 403);
  assert.equal((await api("DELETE", "mesas/" + id + "/notas/" + lia[2].id, undefined, otro)).estado, 403);
  assert.equal((await api("DELETE", "mesas/" + id + "/notas/" + lia[2].id, undefined, jtk)).estado, 200);
  assert.equal((await ver(jtk)).length, 2);
  await api("DELETE", "mesas/" + id, undefined, clave);
  assert.equal((await api("GET", "mesas/" + id + "/notas", undefined, clave)).estado, 404);
});

test("retratos de los personajes: los sube el máster y los ven los de la mesa", async () => {
  const { api, id, clave, jtk } = await conJugador();
  const ruta = "mesas/" + id + "/retratos/p1-123";
  assert.equal((await api("GET", ruta, undefined, jtk)).estado, 404);
  assert.equal((await api("PUT", ruta, { img: PNG }, jtk)).estado, 403);
  assert.equal((await api("PUT", ruta, { img: "no es imagen" }, clave)).estado, 400);
  assert.equal((await api("PUT", "mesas/" + id + "/retratos/mal%20nombre", { img: PNG }, clave)).estado, 404);
  assert.equal((await api("PUT", ruta, { img: PNG }, clave)).estado, 200);
  assert.deepEqual((await api("GET", ruta, undefined, jtk)).data, { img: PNG });
  assert.equal((await api("GET", ruta)).estado, 401);
  // cerrar la mesa se los lleva
  await api("DELETE", "mesas/" + id, undefined, clave);
  assert.equal((await api("GET", ruta, undefined, clave)).estado, 404);
});

test("la portada de la historia la ve quien tiene el enlace, antes de entrar; los retratos no", async () => {
  const { api, id, clave } = await conJugador();
  assert.equal((await api("PUT", "mesas/" + id + "/retratos/portada-3", { img: PNG }, clave)).estado, 200);
  assert.equal((await api("PUT", "mesas/" + id + "/retratos/p1-123", { img: PNG }, clave)).estado, 200);
  assert.deepEqual((await api("GET", "mesas/" + id + "/retratos/portada-3")).data, { img: PNG });
  assert.equal((await api("GET", "mesas/" + id + "/retratos/p1-123")).estado, 401);
  // al cambiarla, una invitación que aún apunte a la anterior recibe la nueva
  assert.equal((await api("PUT", "mesas/" + id + "/retratos/portada-9", { img: PNG }, clave)).estado, 200);
  assert.deepEqual((await api("GET", "mesas/" + id + "/retratos/portada-3")).data, { img: PNG });
});

test("sin portada subida, pedirla da 404", async () => {
  const { api, id } = await conJugador();
  assert.equal((await api("GET", "mesas/" + id + "/retratos/portada-3")).estado, 404);
});

test("la portada propia se numera con Date.now() y también se ve sin entrar", async () => {
  const { api, id, clave } = await conJugador();
  const k = "portada-" + 1797817492748;
  assert.equal((await api("PUT", "mesas/" + id + "/retratos/" + k, { img: PNG }, clave)).estado, 200);
  assert.deepEqual((await api("GET", "mesas/" + id + "/retratos/" + k)).data, { img: PNG });
});

test("Meshy: cada mesa solo consulta y descarga las figuras que ha pedido ella", async () => {
  const f = meshyFalso();
  const env = { DB: d1(), CLAVE_MESHY: "k", FETCH: f.FETCH };
  const api = cliente(env);
  const a = (await api("POST", "mesas", {})).data;
  const b = (await api("POST", "mesas", {})).data;
  assert.equal((await api("POST", "mesas/" + a.id + "/meshy", { img: PNG }, a.clave)).estado, 200);
  assert.equal((await api("GET", "mesas/" + a.id + "/meshy/tarea-0001-abcd", undefined, a.clave)).estado, 200);
  assert.equal((await api("GET", "mesas/" + b.id + "/meshy/tarea-0001-abcd", undefined, b.clave)).estado, 404);
  assert.equal((await api("GET", "mesas/" + b.id + "/meshy/tarea-0001-abcd/archivo", undefined, b.clave)).estado, 404);
  assert.equal((await api("GET", "mesas/" + a.id + "/meshy/tarea-9999-zzzz", undefined, a.clave)).estado, 404);
  const pedidas = f.visto.filter((x) => /tarea-9999|tarea-0001-abcd$/.test(x.url) && !(x.o && x.o.method));
  assert.equal(pedidas.length, 1); // las ajenas ni siquiera llegan a Meshy
  await api("DELETE", "mesas/" + a.id, undefined, a.clave);
  assert.equal(env.DB.raw.prepare("SELECT COUNT(*) AS n FROM tareas_meshy").get().n, 0);
});

test("Meshy: no se descarga de nombres internos aunque vengan con un punto al final", async () => {
  for (const malo of ["https://localhost./x.glb", "https://foo.localhost/x.glb", "https://LOCALHOST/x.glb", "https://127.0.0.1/x.glb", "https://[::1]/x.glb", "https://algo.internal./x.glb", "https://nas.local./x.glb", "https://2130706433/x.glb", "http://assets.meshy.ai/x.glb"]) {
    const FETCH = async (url, o) => {
      if (o && o.method === "POST") return Response.json({ result: "tarea-0001-abcd" });
      if (/tarea-0001-abcd$/.test(url)) return Response.json({ status: "SUCCEEDED", progress: 100, model_urls: { glb: malo } });
      return new Response(new Uint8Array([1]), { headers: { "content-length": "1" } });
    };
    const { api, id, clave } = await montar({ CLAVE_MESHY: "k", FETCH });
    await api("POST", "mesas/" + id + "/meshy", { img: PNG }, clave);
    assert.equal((await api("GET", "mesas/" + id + "/meshy/tarea-0001-abcd/archivo", undefined, clave)).estado, 502, malo);
  }
});

/* ---- sesión en marcha: lo dice el panel del máster y caduca solo ---- */
test("los jugadores saben si la sesión está en marcha y de quién es el turno", async () => {
  const { api, env, id, clave } = await montar();
  const a = (await api("POST", "mesas/" + id + "/jugadores", { nombre: "Ana" })).data;
  env.DB.raw.exec("DROP TABLE IF EXISTS marcha");
  const ve = async (tk) => (await api("GET", "mesas/" + id + "/chat", undefined, tk)).data.marcha;
  assert.deepEqual(await ve(a.token), { on: false });
  const d = { on: true, auto: true, turnos: true, toca: "Lía", orden: ["Lía", "Beto"], piensa: false, tiradas: true };
  assert.equal((await api("POST", "mesas/" + id + "/marcha", d, a.token)).estado, 403);
  assert.equal((await api("POST", "mesas/" + id + "/marcha", d)).estado, 403);
  assert.equal((await api("POST", "mesas/" + id + "/marcha", { ...d, colado: "x" }, clave)).estado, 200);
  assert.deepEqual(await ve(a.token), d);
  await api("POST", "mesas/" + id + "/marcha", { on: true, toca: "x".repeat(500), orden: Array(90).fill("y".repeat(500)) }, clave);
  const r = await ve(a.token);
  assert.equal(r.toca.length, 60);
  assert.ok(r.orden.length === 20 && r.orden.every((n) => n.length === 60));
  env.DB.raw.prepare("UPDATE marcha SET t=t-?").run(LIM.marcha + 1);
  assert.deepEqual(await ve(a.token), { on: false }, "si el panel se cierra, la sesión deja de constar en marcha");
  await api("POST", "mesas/" + id + "/marcha", d, clave);
  await api("POST", "mesas/" + id + "/marcha", { on: false }, clave);
  assert.deepEqual(await ve(a.token), { on: false });
});
test("la pregunta de la narración cooperativa llega a los móviles recortada, y solo si está completa", async () => {
  const { api, id, clave } = await montar();
  const a = (await api("POST", "mesas/" + id + "/jugadores", { nombre: "Ana" })).data;
  const ve = async (pregunta) => { await api("POST", "mesas/" + id + "/marcha", { on: true, auto: true, pregunta }, clave); return (await api("GET", "mesas/" + id + "/chat", undefined, a.token)).data.marcha.pregunta; };
  assert.deepEqual(await ve({ pj: " Lía ", t: "¿Qué ves?", espera: true, colado: 1 }), { pj: "Lía", t: "¿Qué ves?", espera: true });
  assert.equal((await ve({ pj: "Lía", t: "x".repeat(900) })).t.length, 300);
  for (const mala of [undefined, null, "x", { pj: "Lía" }, { t: "¿?" }, { pj: 3, t: {} }]) assert.equal(await ve(mala), undefined);
});

/* ---- voz: quién está hablando ---- */
test("quien habla por el micrófono se ve en la mesa hasta que envía, calla o caduca", async () => {
  const { api, env, id, clave } = await montar();
  env.DB.raw.exec("DROP TABLE hablando"); // una base ya desplegada no la tiene: se crea sola
  const a = (await api("POST", "mesas/" + id + "/jugadores", { nombre: "Ana" })).data, b = (await api("POST", "mesas/" + id + "/jugadores", { nombre: "Beto" })).data;
  const ve = async (k) => (await api("GET", "mesas/" + id + "/chat", undefined, k)).data.hablan;
  assert.deepEqual(await ve(clave), []);
  assert.equal((await api("POST", "mesas/" + id + "/hablando", { si: true })).estado, 401);
  assert.equal((await api("POST", "mesas/" + id + "/hablando", { si: true }, clave)).estado, 403);
  assert.equal((await api("POST", "mesas/" + id + "/hablando", { si: true }, a.token)).estado, 200);
  assert.equal((await api("POST", "mesas/" + id + "/hablando", { si: true }, b.token)).estado, 200);
  assert.deepEqual((await ve(clave)).sort(), [a.id, b.id].sort());
  await api("POST", "mesas/" + id + "/chat", { texto: "Abro la puerta" }, a.token);
  assert.deepEqual(await ve(b.token), [b.id]);
  await api("POST", "mesas/" + id + "/hablando", { si: false }, b.token);
  assert.deepEqual(await ve(clave), []);
  await api("POST", "mesas/" + id + "/hablando", { si: true }, b.token);
  env.DB.raw.prepare("UPDATE hablando SET t=t-?").run(LIM.habla + 1);
  assert.deepEqual(await ve(clave), []);
  await api("POST", "mesas/" + id + "/hablando", { si: true }, b.token);
  await api("DELETE", "mesas/" + id + "/jugadores/" + b.id, undefined, clave);
  assert.equal(env.DB.raw.prepare("SELECT COUNT(*) AS n FROM hablando").get().n, 0);
});

test("la tirada que el máster pide a un personaje llega al chat con su nombre", async () => {
  const { api, id, clave } = await montar();
  assert.equal((await api("POST", "mesas/" + id + "/chat", { mesa: { e: "1d20+3", r: [[14]] }, motivo: "Lía, Sigilo" }, clave)).estado, 200);
  assert.equal((await api("GET", "mesas/" + id + "/chat", undefined, clave)).data.mensajes[0].texto, "🎲 Lía Sigilo · 1d20+3: [14] + 3 = 17");
});

test("quien no tiene personaje contesta, el máster le propone uno y al aceptarlo lo lleva", async () => {
  const { env, api, id, clave } = await montar();
  const ruta = "mesas/" + id + "/guia";
  const a = (await api("POST", "mesas/" + id + "/jugadores", { nombre: "Ana" })).data;
  const b = (await api("POST", "mesas/" + id + "/jugadores", { nombre: "Beto" })).data;
  assert.equal((await api("PUT", ruta, { gustos: { papel: "sigilo" } })).estado, 401);
  assert.equal((await api("PUT", ruta, { gustos: { papel: "sigilo" } }, clave)).estado, 403);
  assert.equal((await api("PUT", ruta, { gustos: { papel: "zzz" } }, a.token)).estado, 400);
  const r = await api("PUT", ruta, { gustos: { papel: "sigilo", idea: "Con <b>cuervo", colado: 1 } }, a.token);
  assert.deepEqual(r.data.gustos, { papel: "sigilo", idea: "Con bcuervo" });

  const dm = (await api("GET", ruta, undefined, clave)).data.guias;
  assert.equal(dm.length, 1);
  assert.equal(dm[0].id, a.id);
  assert.equal(dm[0].gustos.papel, "sigilo");
  assert.equal(dm[0].estado, "");
  assert.deepEqual((await api("GET", ruta, undefined, b.token)).data, { gustos: null, propuesta: null, estado: "", nota: "" });

  const manda = (jid, ficha, k) => api("PUT", ruta + "/" + jid, { ficha }, k);
  assert.equal((await manda(a.id, { nombre: "Sira" }, a.token)).estado, 403);
  assert.equal((await manda("ffffffffffff", { nombre: "Sira" }, clave)).estado, 404);
  assert.equal((await manda(a.id, { nombre: " " }, clave)).estado, 400);
  assert.equal((await api("POST", ruta, { ok: true }, a.token)).estado, 404);
  assert.equal((await manda(a.id, { nombre: "Sira", clase: "Pícaro", nivel: 2 }, clave)).estado, 200);
  // sin respuestas también se le puede proponer
  assert.equal((await manda(b.id, { nombre: "Orun" }, clave)).estado, 200);

  const mia = (await api("GET", ruta, undefined, a.token)).data;
  assert.equal(mia.propuesta.nombre, "Sira");
  assert.equal(mia.estado, "nueva");
  assert.equal(mia.gustos.papel, "sigilo");

  assert.equal((await api("POST", ruta, { ok: false, nota: "Mejor <con> arco" }, a.token)).estado, 200);
  const v = (await api("GET", ruta, undefined, clave)).data.guias.find((x) => x.id === a.id);
  assert.equal(v.estado, "no");
  assert.equal(v.nota, "Mejor con arco");
  // una propuesta ya rechazada no se acepta por error
  assert.equal((await api("POST", ruta, { ok: true }, a.token)).estado, 404);

  await manda(a.id, { nombre: "Sira Dos", nivel: 2 }, clave);
  const ok = await api("POST", ruta, { ok: true }, a.token);
  assert.equal(ok.estado, 200);
  assert.equal(ok.data.pj, "Sira Dos");
  assert.equal((await api("GET", "mesas/" + id + "/ficha", undefined, a.token)).data.ficha.nombre, "Sira Dos");
  assert.equal(env.DB.raw.prepare("SELECT pj FROM jugadores WHERE id=?").get(a.id).pj, "Sira Dos");
  assert.equal((await api("GET", ruta, undefined, clave)).data.guias.find((x) => x.id === a.id).estado, "si");

  // el nombre lo lleva ya otra persona: no se le quita
  await manda(b.id, { nombre: "Sira Dos" }, clave);
  assert.equal((await api("POST", ruta, { ok: true }, b.token)).estado, 409);

  await api("DELETE", "mesas/" + id + "/jugadores/" + a.id, undefined, clave);
  assert.equal(env.DB.raw.prepare("SELECT COUNT(*) AS n FROM guias WHERE jugador=?").get(a.id).n, 0);
  await api("DELETE", "mesas/" + id, undefined, clave);
  assert.equal(env.DB.raw.prepare("SELECT COUNT(*) AS n FROM guias").get().n, 0);
});

test("la tabla de guías se crea sola en una base que todavía no la tiene", async () => {
  const { env, api, id, clave } = await montar();
  const a = (await api("POST", "mesas/" + id + "/jugadores", { nombre: "Ana" })).data;
  env.DB.raw.exec("DROP TABLE guias");
  assert.deepEqual((await api("GET", "mesas/" + id + "/guia", undefined, clave)).data.guias, []);
  env.DB.raw.exec("DROP TABLE guias");
  assert.equal((await api("PUT", "mesas/" + id + "/guia", { gustos: { magia: "algo" } }, a.token)).estado, 200);
  env.DB.raw.exec("DROP TABLE guias");
  assert.equal((await api("DELETE", "mesas/" + id, undefined, clave)).estado, 200);
});

test("el sonido de la mesa lo pone el máster, lo oye quien ha entrado y se borra con la mesa", async () => {
  const { env, api, id, clave } = await montar();
  const a = (await api("POST", "mesas/" + id + "/jugadores", { nombre: "Ana" })).data;
  const r = "mesas/" + id + "/sonido";
  assert.deepEqual((await api("GET", r, undefined, a.token)).data.s, { a: "silencio", c: {}, m: "", mio: false });
  assert.equal((await api("PUT", r, { a: "bosque" }, a.token)).estado, 403);
  assert.equal((await api("PUT", r, { a: "bosque" })).estado, 403);
  assert.equal((await api("PUT", r, { a: "taberna", c: { base: [0.5, 1] }, m: "fiesta", x: "<img>" }, clave)).estado, 200);
  assert.deepEqual((await api("GET", r, undefined, a.token)).data.s, { a: "taberna", c: { base: [0.5, 1] }, m: "fiesta", mio: false });
  assert.notEqual((await api("GET", r)).estado, 200);
  env.DB.raw.prepare("UPDATE sonidos SET t=?").run(Date.now() - 6 * 60000);
  assert.equal((await api("GET", r, undefined, a.token)).data.s.a, "silencio", "caduca si el máster cierra la página");
  assert.equal((await api("DELETE", "mesas/" + id, undefined, clave)).estado, 200);
  assert.equal(env.DB.raw.prepare("SELECT COUNT(*) AS n FROM sonidos").get().n, 0);
});

test("lo que enseña el máster llega a todos o a un solo jugador, y se retira", async () => {
  const { env, api, id, clave } = await montar();
  const a = (await api("POST", "mesas/" + id + "/jugadores", { nombre: "Ana" })).data;
  const b = (await api("POST", "mesas/" + id + "/jugadores", { nombre: "Beto" })).data;
  const r = "mesas/" + id + "/vista", chat = "mesas/" + id + "/chat";
  const carta = { id: "v1", t: "La carta", x: "Uno\nDos", img: "data:image/jpeg;base64,AAAA" };
  assert.equal((await api("PUT", r, carta, a.token)).estado, 403);
  assert.equal((await api("PUT", r, carta)).estado, 403);
  assert.equal((await api("PUT", r, { id: "v1" }, clave)).estado, 400);
  assert.equal((await api("PUT", r, carta, clave)).estado, 200);
  assert.deepEqual((await api("GET", r, undefined, a.token)).data.v, { ...carta, s: "", solo: false });
  assert.equal((await api("GET", chat, undefined, b.token)).data.vista, "v1");
  assert.notEqual((await api("GET", r)).estado, 200);
  // secreto para Ana: a Beto no le llega ni el identificador
  assert.equal((await api("PUT", r, { ...carta, id: "v2", para: "nadie" }, clave)).estado, 404);
  assert.equal((await api("PUT", r, { ...carta, id: "v2", para: a.id }, clave)).estado, 200);
  assert.equal((await api("GET", r, undefined, a.token)).data.v.solo, true);
  assert.equal((await api("GET", r, undefined, b.token)).data.v, null);
  assert.equal((await api("GET", chat, undefined, a.token)).data.vista, "v2");
  assert.equal((await api("GET", chat, undefined, b.token)).data.vista, "");
  assert.equal((await api("DELETE", r, undefined, a.token)).estado, 403);
  assert.equal((await api("DELETE", r, undefined, clave)).estado, 200);
  assert.equal((await api("GET", chat, undefined, a.token)).data.vista, "");
  // si el máster se la deja puesta, caduca
  await api("PUT", r, carta, clave);
  env.DB.raw.prepare("UPDATE vistas SET t=?").run(Date.now() - LIM.vista - 1);
  assert.equal((await api("GET", chat, undefined, a.token)).data.vista, "");
  await api("PUT", r, carta, clave);
  assert.equal((await api("DELETE", "mesas/" + id, undefined, clave)).estado, 200);
  assert.equal(env.DB.raw.prepare("SELECT COUNT(*) AS n FROM vistas").get().n, 0);
});

test("pedir una tirada: cada uno ve la suya, el servidor tira con el modificador del máster y solo una vez", async () => {
  const { env, api, id, clave } = await montar();
  const a = (await api("POST", "mesas/" + id + "/jugadores", { nombre: "Ana" })).data;
  const b = (await api("POST", "mesas/" + id + "/jugadores", { nombre: "Beto" })).data;
  const r = "mesas/" + id + "/pruebas", chat = "mesas/" + id + "/chat";
  const L = [{ id: "p1", j: a.id, que: "Percepción", why: "oír pasos", m: 3, cd: 13, ver: true }, { id: "p2", j: b.id, que: "Sigilo", m: -1, cd: 15, ver: false, modo: "dis" }];
  assert.equal((await api("POST", r, { L }, a.token)).estado, 403);
  assert.equal((await api("POST", r, { L: [] }, clave)).estado, 400);
  assert.equal((await api("POST", r, { L: [{ ...L[0], j: "nadie" }] }, clave)).estado, 404);
  assert.equal((await api("POST", r, { L }, clave)).estado, 200);
  assert.deepEqual((await api("GET", chat, undefined, a.token)).data.pruebas, [{ id: "p1", que: "Percepción", why: "oír pasos", m: 3, modo: "n", cd: 13 }]);
  // con la dificultad oculta, al móvil no llega la CD
  assert.deepEqual((await api("GET", chat, undefined, b.token)).data.pruebas, [{ id: "p2", que: "Sigilo", why: "", m: -1, modo: "dis" }]);
  assert.equal((await api("POST", r + "/p1", {}, b.token)).estado, 404);
  assert.equal((await api("POST", r + "/p1", {}, clave)).estado, 403);
  const t = (await api("POST", r + "/p1", { m: 99 }, a.token)).data;
  assert.equal(t.tot, t.d + 3);
  assert.equal(t.cd, 13);
  assert.equal((await api("POST", r + "/p1", {}, a.token)).estado, 409);
  const s = (await api("POST", r + "/p2", {}, b.token)).data;
  assert.equal(s.tot, s.d - 1);
  assert.equal("cd" in s, false);
  assert.equal((await api("GET", r, undefined, a.token)).estado, 403);
  const D = (await api("GET", r, undefined, clave)).data.L;
  assert.deepEqual(D.map((x) => [x.id, x.j, x.d, x.tot, x.cd]), [["p1", a.id, t.d, t.tot, 13], ["p2", b.id, s.d, s.tot, 15]]);
  const M = (await api("GET", chat, undefined, a.token)).data;
  assert.deepEqual(M.pruebas, []);
  assert.equal(M.mensajes.length, 2);
  assert.match(M.mensajes[0].texto, /^🎲 Percepción \(pedida\) · 1d20\+3: \[\d+\] \+ 3 = \d+$/);
  assert.match(M.mensajes[1].texto, /^🎲 Sigilo \(pedida\) · d20 con desventaja: \[\d+, \d+\] − 1 = -?\d+$/);
  // retirar una sin tirar
  await api("POST", r, { L: [{ ...L[0], id: "p3" }] }, clave);
  assert.equal((await api("DELETE", r + "/p3", undefined, a.token)).estado, 403);
  assert.equal((await api("DELETE", r + "/p3", undefined, clave)).estado, 200);
  assert.equal((await api("POST", r + "/p3", {}, a.token)).estado, 404);
  assert.equal((await api("DELETE", "mesas/" + id, undefined, clave)).estado, 200);
  assert.equal(env.DB.raw.prepare("SELECT COUNT(*) AS n FROM pruebas").get().n, 0);
});

test("los límites: cada jugador ve los suyos y el máster la suma, sin nombres", async () => {
  const { env, api, id, clave } = await montar();
  const a = (await api("POST", "mesas/" + id + "/jugadores", { nombre: "Ana" })).data;
  const b = (await api("POST", "mesas/" + id + "/jugadores", { nombre: "Beto" })).data;
  const r = "mesas/" + id + "/limites";
  assert.deepEqual((await api("GET", r, undefined, a.token)).data, { mio: null });
  assert.equal((await api("PUT", r, { t: { sangre: 2, raro: 2 }, x: "Payasos" }, a.token)).estado, 200);
  await api("PUT", r, { t: { sangre: 1, bichos: 1 } }, b.token);
  assert.deepEqual((await api("GET", r, undefined, a.token)).data, { mio: { t: { sangre: 2 }, x: "Payasos" } });
  const dm = (await api("GET", r, undefined, clave)).data;
  assert.deepEqual(dm, { suma: { t: { sangre: 2, bichos: 1 }, x: ["Payasos"], n: 2 }, de: 2 });
  assert.ok(!JSON.stringify(dm).includes(a.id));
  assert.equal((await api("PUT", r, { t: {} }, clave)).estado, 403);
  assert.equal((await api("GET", r)).estado, 401);
  await api("DELETE", "mesas/" + id + "/jugadores/" + a.id, undefined, clave);
  assert.equal(env.DB.raw.prepare("SELECT COUNT(*) AS n FROM limites").get().n, 1);
});

test("las banderas las escribe cada jugador para su personaje y solo las lee el máster", async () => {
  const { env, api, id, clave } = await montar();
  const r = "mesas/" + id + "/banderas";
  await api("PUT", "mesas/" + id, { snap: { v: 1, party: [{ name: "Zyra" }, { name: "Nim" }] } }, clave);
  const a = (await api("POST", "mesas/" + id + "/jugadores", { nombre: "Ana" })).data;
  const b = (await api("POST", "mesas/" + id + "/jugadores", { nombre: "Beto" })).data;
  assert.equal((await api("PUT", r, { luce: ["Trepar"] }, a.token)).estado, 409, "sin personaje no hay de quién");
  env.DB.raw.prepare("UPDATE jugadores SET pj='Zyra' WHERE id=?").run(a.id);
  const p = await api("PUT", r, { luce: ["Trepar"], conflicto: "Mi hermana", x: 1 }, a.token);
  assert.deepEqual([p.estado, p.data.mio], [200, { luce: ["Trepar"], conflicto: ["Mi hermana"] }]);
  assert.deepEqual((await api("GET", r, undefined, a.token)).data, { mio: { luce: ["Trepar"], conflicto: ["Mi hermana"] } });
  assert.deepEqual((await api("GET", r, undefined, b.token)).data, { mio: null });
  const dm = (await api("GET", r, undefined, clave)).data;
  assert.equal(dm.L.length, 1);
  assert.deepEqual([dm.L[0].pj, dm.L[0].b.luce, dm.L[0].t > 0], ["Zyra", ["Trepar"], true]);
  assert.equal((await api("GET", r)).estado, 401);
  assert.equal((await api("PUT", r, {}, clave)).estado, 403);
  env.DB.raw.prepare("UPDATE jugadores SET pj='Nim' WHERE id=?").run(a.id);
  assert.deepEqual((await api("GET", r, undefined, clave)).data.L, [], "al cambiar de personaje no pasan al nuevo");
  assert.deepEqual((await api("GET", r, undefined, a.token)).data, { mio: null });
  await api("DELETE", "mesas/" + id + "/jugadores/" + a.id, undefined, clave);
  assert.equal(env.DB.raw.prepare("SELECT COUNT(*) AS n FROM banderas").get().n, 0);
});

test("lo que sale del prólogo lo manda el máster y lo contesta cada jugador", async () => {
  const { env, api, id, clave } = await montar();
  const a = (await api("POST", "mesas/" + id + "/jugadores", { nombre: "Ana" })).data;
  const b = (await api("POST", "mesas/" + id + "/jugadores", { nombre: "Beto" })).data;
  const r = "mesas/" + id + "/origen", L = [{ id: "x1", k: "recuerdo", t: "La mentira", h: "Mintió" }, { id: "x2", k: "camino", t: "¿Buscarlo?", h: "Huyó" }];
  assert.deepEqual((await api("GET", r, undefined, a.token)).data, { L: [] });
  assert.equal((await api("PUT", r + "/" + a.id, { L }, b.token)).estado, 403);
  assert.equal((await api("PUT", r + "/nadie", { L }, clave)).estado, 404);
  assert.equal((await api("PUT", r + "/" + a.id, { L: [{ id: "x", k: "clase", t: "Guerrera", h: "h" }] }, clave)).estado, 400);
  assert.equal((await api("PUT", r + "/" + a.id, { L }, clave)).estado, 200);
  assert.deepEqual((await api("GET", r, undefined, a.token)).data.L.map((x) => x.st), ["", ""]);
  assert.deepEqual((await api("GET", r, undefined, b.token)).data, { L: [] });
  assert.equal((await api("POST", r, { r: [{ id: "x1", ok: true, t: "Mi mentira" }] }, b.token)).estado, 404);
  assert.equal((await api("POST", r, { r: [] }, clave)).estado, 403);
  assert.equal((await api("POST", r, { r: [{ id: "x1", ok: true, t: "Mi mentira" }] }, a.token)).estado, 200);
  await api("PUT", r + "/" + a.id, { L }, clave);
  const dm = (await api("GET", r, undefined, clave)).data.L;
  assert.deepEqual(dm.map((x) => [x.j, x.L.map((y) => [y.id, y.t, y.st])]), [[a.id, [["x1", "Mi mentira", "si"], ["x2", "¿Buscarlo?", ""]]]]);
  assert.equal((await api("GET", r)).estado, 401);
  await api("DELETE", "mesas/" + id + "/jugadores/" + a.id, undefined, clave);
  assert.equal(env.DB.raw.prepare("SELECT COUNT(*) AS n FROM origenes").get().n, 0);
});

const PUSH = { p: "BCVxsr7N_eNgVRqvHtD0zTZsEc6-VV-JvLexhqUzORcxaOzi6-AYWXvTBHm4bjyPjs7Vd8pZGH6SRpkNtoIAiw4", a: "BTBZMqHH6r4Tts7J_aSIgg" };
test("los avisos llegan solo a quien los activa y le tocan, y se borran con él", async () => {
  const van = [];
  const { env, api, id, clave } = await montar({ AVISA: async (u, o) => (van.push([u.split("/").pop(), o]), new Response("", { status: u.endsWith("gone") ? 410 : 201 })) });
  const [a, b, c] = await Promise.all(["Ana", "Beto", "Carla"].map(async (nombre) => (await api("POST", "mesas/" + id + "/jugadores", { nombre })).data));
  const r = "mesas/" + id + "/avisos", e = (x) => "https://fcm.googleapis.com/" + x, filas = () => env.DB.raw.prepare("SELECT punto FROM avisos ORDER BY punto").all().map((x) => x.punto.split("/").pop());
  const quienes = () => van.splice(0).map((x) => x[0]).sort();
  const pub = (await api("GET", r, undefined, a.token)).data.clave;
  assert.equal(pub.length, 87);
  assert.equal((await api("GET", r, undefined, b.token)).data.clave, pub);
  assert.equal((await api("GET", r)).estado, 401);
  assert.equal((await api("PUT", r, { e: e("dm"), ...PUSH }, clave)).estado, 403);
  assert.equal((await api("PUT", r, { e: "https://malo.test/x", ...PUSH }, a.token)).estado, 400);
  for (const [x, j] of [["ana", a], ["beto", b], ["gone", c]]) assert.equal((await api("PUT", r, { e: e(x), ...PUSH }, j.token)).estado, 200);
  const dia = new Date(Date.now() + 9 * 864e5).toISOString().slice(0, 10), snap = { title: "La campana", fe: [dia] };
  await api("PUT", "mesas/" + id, { snap }, clave);
  assert.equal(van[0][1].headers["content-encoding"], "aes128gcm");
  assert.ok(!Buffer.from(van[0][1].body).toString("latin1").includes("La campana"));
  assert.deepEqual(quienes(), ["ana", "beto", "gone"]);
  assert.deepEqual(filas(), ["ana", "beto"]);
  await api("PUT", "mesas/" + id, { snap: { ...snap, title: "Otra" } }, clave);
  assert.deepEqual(quienes(), []);
  await api("PUT", "mesas/" + id + "/votos", { v: { [dia]: "si" } }, a.token);
  const reabre = async () => { await api("PUT", "mesas/" + id, { snap: { title: "x" } }, clave); await api("PUT", "mesas/" + id, { snap }, clave); };
  await reabre();
  assert.deepEqual(quienes(), [], "dos votaciones seguidas dan un solo aviso");
  env.DB.raw.prepare("UPDATE avisos SET voto=0").run();
  await reabre();
  assert.deepEqual(quienes(), ["beto"]);
  await api("PUT", "mesas/" + id, { snap: { title: "x", next: { date: dia, time: "18:00" } } }, clave);
  assert.deepEqual(quienes(), ["ana", "beto"]);
  const L = [{ id: "x1", k: "recuerdo", t: "La mentira", h: "Mintió" }];
  await api("PUT", "mesas/" + id + "/origen/" + a.id, { L }, clave);
  assert.deepEqual(quienes(), ["ana"]);
  await api("PUT", "mesas/" + id + "/origen/" + a.id, { L }, clave);
  assert.deepEqual(quienes(), []);
  assert.equal((await api("DELETE", r, { e: e("beto") }, a.token)).estado, 200);
  assert.deepEqual(filas(), ["ana", "beto"]);
  await api("DELETE", r, { e: e("beto") }, b.token);
  assert.deepEqual(filas(), ["ana"]);
  await api("DELETE", "mesas/" + id + "/jugadores/" + a.id, undefined, clave);
  assert.deepEqual(filas(), []);
});

test("si el servicio de avisos falla, publicar funciona igual", async () => {
  const { api, id, clave } = await montar({ AVISA: async () => { throw new Error("sin red"); } });
  const a = (await api("POST", "mesas/" + id + "/jugadores", { nombre: "Ana" })).data;
  await api("PUT", "mesas/" + id + "/avisos", { e: "https://fcm.googleapis.com/x", ...PUSH }, a.token);
  assert.equal((await api("PUT", "mesas/" + id, { snap: { next: { date: "2099-01-09" } } }, clave)).estado, 200);
});

test("el código para pasar a otro sitio vale una vez, caduca y cierra el acceso anterior", async () => {
  const { env, api, id, clave } = await montar();
  const a = (await api("POST", "mesas/" + id + "/jugadores", { nombre: "Ana", pj: "Brenna" })).data, r = "mesas/" + id + "/pase";
  assert.equal((await api("POST", r, {}, clave)).estado, 403);
  assert.equal((await api("POST", r, {})).estado, 401);
  const c = (await api("POST", r, {}, a.token)).data.c;
  assert.match(c, /^[a-z2-9]{8}$/);
  assert.ok(!JSON.stringify(env.DB.raw.prepare("SELECT * FROM pases").all()).includes(c));
  assert.equal((await api("PUT", r, { c: "aaaaaaaa" })).estado, 404);
  assert.equal((await api("GET", "mesas/" + id + "/chat", undefined, a.token)).estado, 200);
  const n = (await api("PUT", r, { c: c.toUpperCase().replace(/(.{4})/, "$1 ") })).data;
  assert.equal(n.id, a.id);
  assert.equal((await api("GET", "mesas/" + id + "/chat", undefined, n.token)).estado, 200);
  assert.equal((await api("GET", "mesas/" + id + "/chat", undefined, a.token)).estado, 401);
  assert.equal((await api("PUT", r, { c })).estado, 404);
  const d = (await api("POST", r, {}, n.token)).data.c;
  env.DB.raw.prepare("UPDATE pases SET t=1").run();
  assert.equal((await api("PUT", r, { c: d })).estado, 404);
  const x = (await api("POST", r, {}, n.token)).data.c, m2 = (await api("POST", "mesas", {})).data;
  assert.equal((await api("PUT", "mesas/" + m2.id + "/pase", { c: x })).estado, 404);
});

test("el máster da a un jugador un código para volver a entrar sin sacarlo de la mesa", async () => {
  const { api, id, clave } = await montar();
  const a = (await api("POST", "mesas/" + id + "/jugadores", { nombre: "Ana", pj: "Brenna" })).data;
  const b = (await api("POST", "mesas/" + id + "/jugadores", { nombre: "Luis" })).data;
  const r = "mesas/" + id + "/jugadores/" + a.id + "/pase", usa = "mesas/" + id + "/pase";
  assert.equal((await api("POST", r, {})).estado, 403);
  assert.equal((await api("POST", r, {}, b.token)).estado, 403, "otro jugador no puede pedirlo");
  assert.equal((await api("POST", "mesas/" + id + "/jugadores/noexiste/pase", {}, clave)).estado, 404);
  const m2 = (await api("POST", "mesas", {})).data;
  assert.equal((await api("POST", "mesas/" + m2.id + "/jugadores/" + a.id + "/pase", {}, m2.clave)).estado, 404, "ni el máster de otra mesa");
  await api("POST", "mesas/" + id + "/notas", { x: "El herrero nos debe 20 po" }, a.token);
  const notas = JSON.stringify((await api("GET", "mesas/" + id + "/notas", undefined, a.token)).data);
  assert.match(notas, /herrero/);
  const c = (await api("POST", r, {}, clave)).data.c;
  assert.match(c, /^[a-z2-9]{8}$/);
  assert.equal((await api("GET", "mesas/" + id + "/chat", undefined, a.token)).estado, 200, "hasta que se usa, el acceso anterior sigue valiendo");
  const n = (await api("PUT", usa, { c })).data;
  assert.equal(n.id, a.id);
  assert.equal(JSON.stringify((await api("GET", "mesas/" + id + "/notas", undefined, n.token)).data), notas, "conserva sus notas");
  const yo = (await api("GET", "mesas/" + id, undefined, n.token)).data.jugadores;
  assert.deepEqual(yo.map((j) => [j.nombre, j.pj]), [["Ana", "Brenna"], ["Luis", ""]]);
  assert.equal((await api("GET", "mesas/" + id + "/chat", undefined, a.token)).estado, 401);
  assert.equal((await api("PUT", usa, { c })).estado, 404, "vale una sola vez");
});

test("el manifiesto de una mesa abre esa mesa", async () => {
  const { env, id } = await montar();
  const m = await (await atender(new Request("https://mesa.test/api/mesas/" + id + "/manifest"), env)).json();
  assert.deepEqual([m.start_url, m.id, m.scope, m.display], ["/?m=" + id, "/?m=" + id, "/", "standalone"]);
  assert.ok(m.icons.every((i) => i.src.startsWith("/img/app/")));
});

test("el icono de un jugador lleva dentro su acceso, y el de los demás no", async () => {
  const { env, api, id, clave } = await montar();
  const a = (await api("POST", "mesas/" + id + "/jugadores", { nombre: "Ana" })).data;
  const u = "https://mesa.test/api/mesas/" + id + "/manifest";
  const pide = (M, cab) => atender(new Request(u, { method: M, headers: cab || {} }), env);
  const abre = async (cookie) => (await (await pide("GET", cookie ? { cookie } : {})).json()).start_url;
  assert.equal((await pide("POST")).status, 401);
  assert.notEqual((await pide("POST", { authorization: "Bearer " + clave })).status, 200, "el máster no es un jugador");
  const r = await pide("POST", { authorization: "Bearer " + a.token }), sc = r.headers.get("set-cookie");
  assert.deepEqual((await r.json()).data, { ya: false });
  for (const x of ["Path=/api/mesas/" + id + "/manifest", "HttpOnly", "Secure", "SameSite=Lax"]) assert.ok(sc.includes(x), x);
  const c = "otra=1; " + sc.split(";")[0];
  assert.equal(await abre(c), "/?m=" + id + "&yo=" + a.id + "." + a.token);
  assert.equal((await (await pide("GET", { cookie: c })).json()).id, "/?m=" + id, "sigue siendo la misma app");
  assert.deepEqual((await (await pide("POST", { authorization: "Bearer " + a.token, cookie: c })).json()).data, { ya: true });
  assert.equal(await abre(), "/?m=" + id);
  assert.equal(await abre("icono=j_" + "0".repeat(48)), "/?m=" + id, "un acceso que no vale no entra en el icono");
  assert.equal(await abre("icono=%22malo"), "/?m=" + id);
  const m2 = (await api("POST", "mesas", {})).data;
  const otra = await (await atender(new Request("https://mesa.test/api/mesas/" + m2.id + "/manifest", { headers: { cookie: c } }), env)).json();
  assert.equal(otra.start_url, "/?m=" + m2.id, "ni el de otra mesa");
  assert.match((await pide("DELETE")).headers.get("set-cookie"), /^icono=;.*Max-Age=0/);
  const local = await atender(new Request("http://localhost/api/mesas/" + id + "/manifest", { method: "POST", headers: { authorization: "Bearer " + a.token } }), env);
  assert.doesNotMatch(local.headers.get("set-cookie"), /Secure/, "sin https, Safari descarta una cookie Secure");
});

test("la pausa la pide cualquiera, no se guarda quién y solo la quita el máster", async () => {
  const { env, api, id, clave } = await montar();
  const a = (await api("POST", "mesas/" + id + "/jugadores", { nombre: "Ana" })).data;
  const r = "mesas/" + id + "/pausa", ve = async (k) => (await api("GET", "mesas/" + id + "/chat", undefined, k)).data.pausa;
  assert.equal(await ve(a.token), 0);
  assert.equal((await api("PUT", r, {}, a.token)).estado, 200);
  const t = await ve(clave);
  assert.ok(t > 0);
  await api("PUT", r, {}, a.token);
  assert.equal(await ve(a.token), t);
  assert.deepEqual(Object.keys(env.DB.raw.prepare("SELECT * FROM pausas").get()).sort(), ["mesa", "t"]);
  assert.equal((await api("DELETE", r, undefined, a.token)).estado, 403);
  assert.equal((await api("PUT", r, {})).estado, 401);
  assert.equal((await api("DELETE", r, undefined, clave)).estado, 200);
  assert.equal(await ve(a.token), 0);
  await api("PUT", r, {}, clave);
  env.DB.raw.prepare("UPDATE pausas SET t=1").run();
  assert.equal(await ve(a.token), 0);
});

test("las reacciones las ve toda la mesa unos segundos y no entran en el chat", async () => {
  const { env, api, id, clave } = await montar();
  const a = (await api("POST", "mesas/" + id + "/jugadores", { nombre: "Ana" })).data;
  const r = "mesas/" + id + "/reaccion", ve = async (k) => (await api("GET", "mesas/" + id + "/chat", undefined, k)).data;
  assert.deepEqual((await ve(clave)).reac, []);
  const uno = await api("POST", r, { k: "risa" }, a.token);
  assert.equal(uno.estado, 200);
  const d = await ve(clave);
  assert.deepEqual(d.reac, [{ j: a.id, k: "risa", t: uno.data.t }]);
  assert.equal(d.mensajes.length, 0);
  assert.equal((await api("POST", r, { k: "fuego" }, a.token)).estado, 429);
  assert.equal((await api("POST", r, { k: "fuego" }, clave)).estado, 200);
  assert.deepEqual((await ve(a.token)).reac.map((x) => x.j).sort(), [a.id, "dm"].sort());
  assert.equal((await api("POST", r, { k: "otra" }, clave)).estado, 400);
  assert.equal((await api("POST", r, { k: "risa" })).estado, 401);
  env.DB.raw.prepare("UPDATE reacciones SET t=t-60000").run();
  assert.deepEqual((await ve(clave)).reac, []);
});

test("quién ha practicado lo dice cada jugador y solo lo ve el máster", async () => {
  const { env, api, id, clave } = await montar();
  env.DB.raw.exec("DROP TABLE IF EXISTS practicas"); // en una base anterior la tabla se crea sola
  const a = (await api("POST", "mesas/" + id + "/jugadores", { nombre: "Ana" })).data;
  const b = (await api("POST", "mesas/" + id + "/jugadores", { nombre: "Beto" })).data;
  const r = "mesas/" + id + "/practica", chat = async (tk) => (await api("GET", "mesas/" + id + "/chat", undefined, tk)).data;
  assert.deepEqual((await chat(clave)).practicas, {});
  assert.equal((await api("PUT", r, { v: 3 }, a.token)).estado, 200);
  assert.equal((await api("PUT", r, { v: 1 }, a.token)).estado, 200);
  assert.deepEqual((await chat(clave)).practicas, { [a.id]: 1 });
  for (const tk of [a.token, b.token]) assert.ok(!/practica/.test(JSON.stringify(await chat(tk))));
  assert.ok(!/practica/.test(JSON.stringify((await api("GET", "mesas/" + id)).data)));
  for (const v of [0, 4, 1.5, "1", null]) assert.equal((await api("PUT", r, { v }, a.token)).estado, 400);
  assert.equal((await api("PUT", r, { v: 1 }, clave)).estado, 403);
  assert.equal((await api("PUT", r, { v: 1 })).estado, 403);
  await api("DELETE", "mesas/" + id + "/jugadores/" + a.id, undefined, clave);
  assert.equal(env.DB.raw.prepare("SELECT COUNT(*) AS n FROM practicas").get().n, 0);
});

test("el color de los dados lo elige cada jugador y lo ve toda la mesa", async () => {
  const { env, api, id, clave } = await montar();
  const a = (await api("POST", "mesas/" + id + "/jugadores", { nombre: "Ana" })).data;
  await api("POST", "mesas/" + id + "/jugadores", { nombre: "Beto" });
  const r = "mesas/" + id + "/dado", J = async () => (await api("GET", "mesas/" + id + "/chat", undefined, clave)).data.jugadores;
  assert.equal("dado" in (await J())[0], false);
  assert.equal((await api("PUT", r, { c: 3 }, a.token)).estado, 200);
  assert.deepEqual((await J()).map((j) => j.dado), [3, undefined]);
  assert.equal((await api("PUT", r, { c: 6 }, a.token)).estado, 200);
  assert.equal((await J())[0].dado, 6);
  for (const c of [8, -1, 1.5, "3", null]) assert.equal((await api("PUT", r, { c }, a.token)).estado, 400);
  assert.equal((await api("PUT", r, { c: 1 }, clave)).estado, 403);
  assert.equal((await api("PUT", r, { c: 1 })).estado, 403);
  await api("DELETE", "mesas/" + id + "/jugadores/" + a.id, undefined, clave);
  assert.equal(env.DB.raw.prepare("SELECT COUNT(*) AS n FROM dados").get().n, 0);
});

test("votar fechas: solo las propuestas, cada uno las suyas, y al fijar una queda apuntado quien puede", async () => {
  const { env, api, id, clave } = await montar();
  const A = "2027-01-09T18:00", B = "2027-01-10", r = "mesas/" + id + "/votos";
  const ana = (await api("POST", "mesas/" + id + "/jugadores", { nombre: "Ana" })).data;
  const bru = (await api("POST", "mesas/" + id + "/jugadores", { nombre: "Bru" })).data;
  const ces = (await api("POST", "mesas/" + id + "/jugadores", { nombre: "Ces" })).data;
  await api("PATCH", "mesas/" + id + "/yo", { rsvp: "si" }, ces.token);
  assert.equal((await api("PUT", r, { v: { [A]: "si" } }, ana.token)).estado, 409, "sin votación abierta no se vota");
  await api("PUT", "mesas/" + id, { snap: { title: "T", fe: [A, B] } }, clave);
  assert.deepEqual((await api("PUT", r, { v: { [A]: "si", [B]: "no", "2030-01-01": "si" } }, ana.token)).data.v, { [A]: "si", [B]: "no" });
  assert.equal((await api("PUT", r, { v: { [A]: "quiza" } }, bru.token)).estado, 200);
  assert.equal((await api("PUT", r, { v: { [A]: "si" } })).estado, 401);
  assert.equal((await api("PUT", r, { v: { [A]: "si" } }, clave)).estado, 401);
  const orden = (d) => d.jugadores.slice().sort((x, y) => x.nombre.localeCompare(y.nombre)); // creados en el mismo milisegundo, pueden venir en otro orden
  const L = orden((await api("GET", "mesas/" + id)).data);
  assert.deepEqual(L.map((j) => j.fe), [{ [A]: "si", [B]: "no" }, { [A]: "quiza" }, undefined]);
  assert.deepEqual(orden((await api("GET", "mesas/" + id + "/chat", undefined, clave)).data)[0].fe, { [A]: "si", [B]: "no" });
  assert.equal((await api("POST", r + "/fijar", { k: A }, ana.token)).estado, 403);
  assert.equal((await api("POST", r + "/fijar", { k: "mañana" }, clave)).estado, 400);
  assert.equal((await api("POST", r + "/fijar", { k: A }, clave)).estado, 200);
  const D = orden((await api("GET", "mesas/" + id)).data);
  assert.deepEqual(D.map((j) => [j.nombre, j.rsvp, j.fe]), [["Ana", "si", undefined], ["Bru", "quiza", undefined], ["Ces", "", undefined]]);
});

test("los votos se van con el jugador y con la mesa", async () => {
  const { env, api, id, clave } = await montar();
  const A = "2027-01-09", n = () => env.DB.raw.prepare("SELECT COUNT(*) AS n FROM votos").get().n;
  await api("PUT", "mesas/" + id, { snap: { fe: [A] } }, clave);
  const a = (await api("POST", "mesas/" + id + "/jugadores", { nombre: "Ana" })).data;
  const b = (await api("POST", "mesas/" + id + "/jugadores", { nombre: "Bru" })).data;
  for (const x of [a, b]) await api("PUT", "mesas/" + id + "/votos", { v: { [A]: "si" } }, x.token);
  assert.equal(n(), 2);
  await api("DELETE", "mesas/" + id + "/jugadores/" + a.id, undefined, clave);
  assert.equal(n(), 1);
  await api("DELETE", "mesas/" + id, undefined, clave);
  assert.equal(n(), 0);
});

test("al cambiar de día se vacían las respuestas a «¿Vienes?», y con el mismo día se conservan", async () => {
  const { api, id, clave } = await montar();
  const a = (await api("POST", "mesas/" + id + "/jugadores", { nombre: "Ana" })).data;
  const pub = (date, x) => api("PUT", "mesas/" + id, { snap: { title: "T", next: { date, time: "18:00" }, ...x } }, clave);
  const di = (v) => api("PATCH", "mesas/" + id + "/yo", { rsvp: v }, a.token);
  const va = async () => (await api("GET", "mesas/" + id)).data.jugadores[0].rsvp;
  await pub(""); await di("si");
  await pub("2027-01-09");
  assert.equal(await va(), "si", "contestó antes de que hubiera fecha: se conserva al ponerla");
  await pub("2027-01-09", { title: "Otro título", next: { date: "2027-01-09", time: "19:30" } });
  assert.equal(await va(), "si", "mismo día, otra hora");
  await pub("2027-01-23");
  assert.equal(await va(), "", "otro día");
  await di("no"); await pub("");
  assert.equal(await va(), "", "sin fecha: la respuesta era para el día que se ha quitado");
});

test("fijar una fecha votada no pierde las respuestas al publicarla", async () => {
  const { api, id, clave } = await montar();
  const a = (await api("POST", "mesas/" + id + "/jugadores", { nombre: "Ana" })).data;
  const pub = (snap) => api("PUT", "mesas/" + id, { snap }, clave);
  await pub({ next: { date: "2027-01-09", time: "" } });
  await pub({ next: { date: "", time: "" }, fe: ["2027-01-23"] });
  await api("PUT", "mesas/" + id + "/votos", { v: { "2027-01-23": "si" } }, a.token);
  await api("POST", "mesas/" + id + "/votos/fijar", { k: "2027-01-23" }, clave);
  await pub({ next: { date: "2027-01-23", time: "" } });
  assert.equal((await api("GET", "mesas/" + id)).data.jugadores[0].rsvp, "si");
});

/* ---- tráiler de la sesión 0: un vídeo corto por mesa, que sale en la invitación ---- */
const MP4 = "data:video/mp4;base64,AAAAGGZ0eXBpc29t";

test("el tráiler lo sube el máster y lo ve quien tiene el enlace, antes de entrar", async () => {
  const { api, id, clave, jtk } = await conJugador();
  const ruta = "mesas/" + id + "/trailer/trailer-1798000000000";
  assert.equal((await api("GET", ruta)).estado, 404);
  assert.equal((await api("PUT", ruta, { vid: MP4 }, jtk)).estado, 403, "un jugador no lo sube");
  assert.equal((await api("PUT", ruta, { vid: MP4 })).estado, 403, "ni quien no ha entrado");
  assert.equal((await api("PUT", ruta, { vid: PNG }, clave)).estado, 400, "una imagen no es un tráiler");
  assert.equal((await api("PUT", ruta, { vid: "data:video/mp4;base64,<script>" }, clave)).estado, 400);
  assert.equal((await api("PUT", ruta, {}, clave)).estado, 400);
  assert.equal((await api("PUT", "mesas/" + id + "/trailer/otra-cosa", { vid: MP4 }, clave)).estado, 404);
  assert.equal((await api("PUT", ruta, { vid: MP4 }, clave)).estado, 200);
  assert.deepEqual((await api("GET", ruta)).data, { vid: MP4 });
  assert.deepEqual((await api("GET", ruta, undefined, jtk)).data, { vid: MP4 });
});

test("solo hay un tráiler por mesa: el nuevo sustituye al anterior y una invitación vieja recibe el actual", async () => {
  const { api, id, clave } = await conJugador();
  const otro = MP4 + "AAAA";
  assert.equal((await api("PUT", "mesas/" + id + "/trailer/trailer-1", { vid: MP4 }, clave)).estado, 200);
  assert.equal((await api("PUT", "mesas/" + id + "/trailer/trailer-2", { vid: otro }, clave)).estado, 200);
  assert.deepEqual((await api("GET", "mesas/" + id + "/trailer/trailer-1")).data, { vid: otro });
  assert.deepEqual((await api("GET", "mesas/" + id + "/trailer/trailer-2")).data, { vid: otro });
});

test("el tráiler tiene tope de tamaño", async () => {
  const { api, id, clave } = await conJugador();
  const gordo = "data:video/mp4;base64," + "A".repeat(1900001);
  const r = await api("PUT", "mesas/" + id + "/trailer/trailer-1", { vid: gordo }, clave);
  assert.ok(r.estado === 400 || r.estado === 413, "estado " + r.estado);
  assert.equal((await api("GET", "mesas/" + id + "/trailer/trailer-1")).estado, 404);
});

test("el máster quita el tráiler, y cerrar la mesa también se lo lleva", async () => {
  const { api, id, clave, jtk } = await conJugador();
  const ruta = "mesas/" + id + "/trailer/trailer-1";
  await api("PUT", ruta, { vid: MP4 }, clave);
  assert.equal((await api("DELETE", ruta, undefined, jtk)).estado, 403);
  assert.equal((await api("DELETE", ruta, undefined, clave)).estado, 200);
  assert.equal((await api("GET", ruta)).estado, 404);
  assert.equal((await api("DELETE", ruta, undefined, clave)).estado, 200, "quitarlo dos veces no falla");
  await api("PUT", ruta, { vid: MP4 }, clave);
  await api("DELETE", "mesas/" + id, undefined, clave);
  assert.equal((await api("GET", ruta)).estado, 404);
});
