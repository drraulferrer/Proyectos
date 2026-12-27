/* Modo activo: reglas de los Puntos de Impulso, conteo sobre poses inventadas y rutas del servidor. */
import { test } from "node:test";
import assert from "node:assert/strict";
import "../activo.js";
import "../activo-pose.js";
const A = globalThis.ACTIVO, P = globalThis.ACTIVO_POSE;

test("el perfil se limpia y sin permiso no vale", () => {
  assert.equal(A.perfil(null), null);
  assert.equal(A.perfil({ mov: "pie", max: { sentadillas: 10 } }), null, "falta aceptar");
  const p = A.perfil({ ok: true, mov: "volando", usa: ["sentadillas", "burpees"], max: { sentadillas: 9999, plancha: -4 }, rango: { sentadillas: [170, 100], plancha: "x" } });
  assert.equal(p.mov, "pie");
  assert.deepEqual(p.usa, ["sentadillas"]);
  assert.equal(p.max.sentadillas, A.EJ.sentadillas.tope);
  assert.equal(p.max.plancha, A.EJ.plancha.def, "una marca imposible vuelve a la de partida");
  assert.deepEqual(p.rango, { sentadillas: [170, 100] });
});
test("la serie corta es la mitad de lo cómodo y la larga, lo cómodo", () => {
  const p = A.perfil({ ok: true, mov: "pie", usa: ["sentadillas"], max: { sentadillas: 15 } });
  assert.equal(A.meta(p, "sentadillas", false), 8);
  assert.equal(A.meta(p, "sentadillas", true), 15);
  const flojo = A.perfil({ ok: true, usa: ["sentadillas"], max: { sentadillas: 2 } });
  assert.equal(A.meta(flojo, "sentadillas", false), 2);
  assert.equal(A.meta(flojo, "sentadillas", true), 2, "nunca se pide más de lo cómodo");
  assert.equal(A.perfil({ ok: true, usa: [], max: { marcha: 1 } }).max.marcha, A.EJ.marcha.min, "una marca muy baja se queda en el mínimo, no salta a la de partida");
});
test("cada ejercicio tiene variante de pie, con apoyo y en silla", () => {
  for (const k of Object.keys(A.EJ)) for (const m of ["pie", "apoyo", "silla"]) assert.ok(A.EJ[k].n[m], k + " " + m);
});
test("premio: corta 1, larga 2, y desde la cuarta serie la mitad", () => {
  assert.equal(A.premio({ larga: false, previas: 0, nueva: true, saldo: 0 }), 1);
  assert.equal(A.premio({ larga: true, previas: 2, nueva: false, saldo: 0 }), 2);
  assert.equal(A.premio({ larga: true, previas: 3, nueva: false, saldo: 0 }), 1);
  assert.equal(A.premio({ larga: false, previas: 3, nueva: true, saldo: 0 }), 1, "la primera de un ejercicio nuevo redondea a favor");
  assert.equal(A.premio({ larga: false, previas: 3, nueva: false, saldo: 0 }), 0);
  assert.equal(A.premio({ larga: true, previas: 0, nueva: true, saldo: 4 }), 1, "la cartera no pasa de 5");
  assert.equal(A.premio({ reto: 3, previas: 9, nueva: false, saldo: 0 }), 3, "un reto paga lo que dijo el máster");
});
test("un ritmo imposible no pasa y el honor no se mide", () => {
  assert.equal(A.creible("sentadillas", 10, 9000), true);
  assert.equal(A.creible("sentadillas", 10, 2000), false);
  assert.equal(A.creible("plancha", 30, 31000), true);
  assert.equal(A.creible("plancha", 30, 5000), false);
});
test("los seis bonificadores y a qué tirada valen", () => {
  assert.equal(A.BONOS.length, 6);
  assert.equal(A.bonoDe("Atletismo").id, "fuerza");
  assert.equal(A.bonoDe("sigilo").id, "destreza");
  assert.equal(A.bonoDe("Salvación de Constitución").id, "aguante");
  assert.equal(A.bonoDe("Constitución"), null, "la prueba de Constitución no es la salvación");
  assert.equal(A.bonoDe("Persuasión"), null);
});
test("el reto del máster se limpia", () => {
  assert.equal(A.reto({ ej: "burpees" }), null);
  const r = A.reto({ ej: "marcha", larga: true, texto: "  Huida <b>del derrumbe</b> ", pi: 9, min: 500 });
  assert.deepEqual(r, { ej: "marcha", larga: true, texto: "Huida bdel derrumbe/b", pi: 3, min: 30 });
});

/* ---- poses inventadas: 33 puntos en metros, y hacia abajo ---- */
const punto = (x, y, z = 0, v = 1) => ({ x, y, z, visibility: v });
function base() { return Array.from({ length: 33 }, () => punto(0, 0)); }
const pon = (L, a, b, p) => { L[a] = p; L[b] = { ...p, z: p.z + 0.2 }; };
const gira = (o, d, g) => punto(o.x + d * Math.cos((g * Math.PI) / 180), o.y + d * Math.sin((g * Math.PI) / 180));
/* de pie y de perfil: la rodilla forma el ángulo que se pida y la cadera queda encima del tobillo, como en quien no se cae */
function pierna(ang) {
  const m = (180 - ang) / 2, L = base(), rod = punto(0, 0.4), cad = gira(rod, 0.4, -90 - m), tob = gira(rod, 0.4, 90 + m);
  pon(L, 25, 26, rod); pon(L, 23, 24, cad); pon(L, 27, 28, tob); pon(L, 11, 12, punto(cad.x, cad.y - 0.5));
  pon(L, 13, 14, punto(cad.x, cad.y - 0.25)); pon(L, 15, 16, punto(cad.x, cad.y)); L[0] = punto(cad.x, cad.y - 0.7);
  return L;
}
const manos = (L, izq, der) => { const M = L.slice(); M[15] = punto(0, izq ? -1.2 : 0.2); M[16] = punto(0, der ? -1.2 : 0.2); return M; };
function corre(c, pasos, dt = 100) { let t = c.t || 0; for (const x of pasos) { t += dt; c = P.paso(c, x, t); } return c; }
const rampa = (a, b, n = 6) => Array.from({ length: n }, (_, i) => a + ((b - a) * (i + 1)) / n);
const arranca = (ej, o = {}) => corre(P.crear(ej, "pie", { gesto: "izq", ...o }), [[manos(pierna(172), true, false)], [manos(pierna(172), true, false)], [manos(pierna(172), true, false)], [manos(pierna(172), true, false)]]);

test("no cuenta hasta el gesto de arranque que se ha pedido", () => {
  let c = P.crear("sentadillas", "pie", { gesto: "izq" });
  c = corre(c, [...rampa(172, 85), ...rampa(85, 172)].map((a) => [pierna(a)]));
  assert.equal(c.n, 0); assert.equal(c.fase, "gesto");
  c = corre(c, Array(5).fill([manos(pierna(172), false, true)]));
  assert.equal(c.fase, "gesto", "la otra mano no vale");
  c = corre(c, Array(5).fill([manos(pierna(172), true, false)]));
  assert.equal(c.fase, "cuenta");
});
test("cuenta sentadillas enteras y avisa en positivo de las cortas", () => {
  let c = arranca("sentadillas");
  for (let i = 0; i < 3; i++) c = corre(c, [...rampa(172, 90), ...rampa(90, 172)].map((a) => [pierna(a)]));
  assert.equal(c.n, 3);
  c = corre(c, [...rampa(172, 130), ...rampa(130, 172)].map((a) => [pierna(a)]));
  assert.equal(c.n, 3); assert.match(c.aviso, /^Casi/);
});
test("el temblor cerca del umbral no suma y lo demasiado rápido tampoco", () => {
  let c = arranca("sentadillas");
  c = corre(c, rampa(172, 105).concat([112, 105, 113, 104, 112, 105], rampa(105, 172)).map((a) => [pierna(a)]));
  assert.equal(c.n, 1);
  let r = arranca("sentadillas");
  for (let i = 0; i < 10; i++) r = corre(r, [[pierna(85)], [pierna(172)]], 60);
  assert.ok(r.n <= 3, "10 en 1,2 s: " + r.n);
});
test("los umbrales son los del recorrido calibrado", () => {
  let c = arranca("sentadillas", { rango: [172, 130] });
  c = corre(c, [...rampa(172, 135), ...rampa(135, 172)].map((a) => [pierna(a)]));
  assert.equal(c.n, 1);
});
/* lo que da el detector con el móvil en el suelo y de frente: la rodilla parece doblada de pie y poco doblada abajo, pero la cadera sí baja */
function frente(k, pies = 0.9) {
  const L = base(), alto = 0.76 - 0.28 * k;
  for (const [i, x] of [[0, 0.12], [1, -0.12]]) { L[23 + i] = punto(x, 0); L[25 + i] = punto(x, alto * 0.5, -0.12 - 0.1 * k); L[27 + i] = punto(x, alto, 0.02, pies); L[11 + i] = punto(x, -0.5); L[15 + i] = punto(x, 0.1); }
  L[0] = punto(0, -0.7); return L;
}
const arrancaF = (o) => corre(P.crear("sentadillas", "pie", { gesto: "izq" }), Array(8).fill([manos(frente(0, o), true, false)]));
const bajaysube = (tope, pies) => [...rampa(0, tope), ...rampa(tope, 0), 0, 0].map((k) => [frente(k, pies)]);
test("de frente y con el móvil en el suelo cuenta por lo que baja la cadera", () => {
  let c = arrancaF(); for (let i = 0; i < 5; i++) c = corre(c, bajaysube(1)); assert.equal(c.n, 5);
  c = corre(c, bajaysube(0.25)); assert.equal(c.n, 5, "un amago no vale"); c = corre(c, Array(40).fill([frente(0)])); assert.equal(c.n, 5, "de pie no suma");
});
test("con los pies mal vistos sigue contando, y si no se ven dice qué falta", () => {
  let c = arrancaF(0.35); for (let i = 0; i < 3; i++) c = corre(c, bajaysube(1, 0.35)); assert.equal(c.n, 3);
  c = corre(c, [[frente(0, 0.1)]]); assert.match(c.aviso, /pies/);
});
test("en la marcha cada pierna se compara consigo misma, porque una puede verse más corta", () => {
  const L0 = (a, b) => { const L = frente(0); L[25] = punto(0.12, 0.4 * a); L[26] = punto(-0.12, 0.31 * b); return L; };
  let c = corre(P.crear("marcha", "pie", { gesto: "izq" }), Array(8).fill([manos(L0(1, 1), true, false)]));
  for (let i = 0; i < 4; i++) c = corre(c, [[1, 1], [0.6, 1], [0.1, 1], [0.6, 1], [1, 1], [1, 0.6], [1, 0.1], [1, 0.6], [1, 1]].map(([a, b]) => [L0(a, b)]));
  assert.equal(c.n, 8);
});
test("levantar una sola pierna no es una sentadilla", () => {
  let c = arrancaF(); const una = (k) => { const L = frente(0); L[27] = punto(0.12, 0.76 - 0.4 * k); return [L]; };
  c = corre(c, [...rampa(0, 1), ...rampa(1, 0)].map(una)); assert.equal(c.n, 0);
});
test("si hay alguien detrás cuenta a quien está delante; con dos a la par, espera", () => {
  const plano = (t, x = 0.5) => { const L = base(); for (const i of [0, 1]) { L[11 + i] = punto(x, 0.3); L[23 + i] = punto(x, 0.3 + t); } return L; };
  assert.equal(P.principal([plano(0.1, 0.9), plano(0.25)]), 1); assert.equal(P.principal([plano(0.24, 0.2), plano(0.25, 0.8)]), -1);
  assert.equal(P.principal([plano(0.25, 0.5), plano(0.24, 0.52)]), 0, "el detector a veces ve dos veces a la misma persona"); assert.equal(P.principal(undefined), -1);
  let c = arrancaF(), t = c.t; for (const x of bajaysube(1)) { t += 100; c = P.paso(c, [frente(0), x[0]], t, [plano(0.1, 0.9), plano(0.25)]); }
  assert.equal(c.n, 1); assert.equal(c.cual, 1);
});
test("con dos personas delante, sin nadie o mal visto, la cuenta espera", () => {
  let c = arranca("sentadillas");
  c = corre(c, [...rampa(172, 85), ...rampa(85, 172)].map((a) => [pierna(a), pierna(172)]));
  assert.equal(c.n, 0); assert.match(c.aviso, /una persona/);
  c = corre(c, [[]]); assert.match(c.aviso, /cuerpo entero/);
  c = corre(c, [[pierna(90).map((p) => ({ ...p, visibility: 0.1 }))]]); assert.match(c.aviso, /cuerpo entero/);
});
function tabla(recta) {
  const L = base(), h = punto(0, 0), cad = punto(0.5, recta ? 0.03 : 0.3), t = punto(1.3, 0.05);
  pon(L, 11, 12, h); pon(L, 23, 24, cad); pon(L, 25, 26, punto(0.9, 0.04)); pon(L, 27, 28, t); pon(L, 13, 14, punto(0, 0.25)); pon(L, 15, 16, punto(0.1, 0.3));
  return L;
}
test("la plancha suma segundos en postura y se detiene fuera de ella", () => {
  let c = corre(arranca("plancha"), Array(30).fill([tabla(true)]));
  assert.ok(c.n >= 2.8 && c.n <= 3, String(c.n));
  const antes = c.n; c = corre(c, Array(20).fill([tabla(false)]));
  assert.ok(c.n - antes < 0.2);
  c = corre(c, Array(20).fill([pierna(175)])); assert.ok(c.n - antes < 0.2, "de pie no es una plancha");
  c = corre(c, Array(10).fill([tabla(true)])); assert.ok(c.n > antes + 0.7, "sigue donde estaba");
  const d = P.paso(c, [tabla(true)], c.t + 60000); assert.ok(d.n - c.n < 0.51, "un parón del vídeo no regala tiempo");
});
function marcha(izq, der) {
  const L = base(), una = (h, r, t, a) => { const z = L[h].z; L[r] = { ...gira(L[h], 0.4, 90 - (180 - a)), z }; L[t] = punto(L[r].x, L[r].y + 0.4, z); };
  pon(L, 23, 24, punto(0, 0)); pon(L, 11, 12, punto(0, -0.5)); una(23, 25, 27, izq); una(24, 26, 28, der); return L;
}
test("la marcha suma los pasos de las dos piernas aunque se crucen", () => {
  let c = arranca("marcha"); const S = rampa(172, 100), B = rampa(100, 172);
  for (let i = 0; i < 4; i++) c = corre(c, S.map((a, j) => [marcha(a, i ? B[j] : 172)]).concat(S.map((a, j) => [marcha(B[j], a)])));
  assert.equal(c.n, 8 - 1, "la última pierna aún no ha bajado");
});
test("con pocas imágenes por segundo la marcha pide ir más despacio, y deja de pedirlo si se recupera", () => {
  let c = corre(arranca("marcha"), Array(12).fill([marcha(172, 172)]), 300); assert.match(c.aviso, /despacio/);
  c = corre(c, Array(20).fill([marcha(172, 172)]), 66); assert.equal(c.aviso, "");
  const s = corre(arranca("sentadillas"), Array(12).fill([pierna(172)]), 300); assert.doesNotMatch(s.aviso, /despacio/, "las sentadillas tienen margen");
});
test("en la marcha, que el detector mueva también la otra pierna ni suma ni pide ir más despacio", () => {
  let c = arranca("marcha"), av = new Set();
  for (let i = 0; i < 4; i++) for (const [a, b] of [[172, 172], [110, 172], [110, 112], [172, 112], [172, 172], [172, 172], [172, 172]]) { c = corre(c, [[marcha(a, b)]], 100); av.add(c.aviso); }
  assert.equal(c.n, 4); assert.ok(![...av].some((x) => /Más despacio/.test(x)), [...av].join("|"));
});
test("la pantalla se mantiene encendida mientras graba la cámara, aunque el ajuste esté quitado", () => {
  const h = readFileSync(new URL("../index.html", import.meta.url), "utf8"), u = readFileSync(new URL("../activo-ui.js", import.meta.url), "utf8");
  assert.match(h, /siempre:function\(\)\{return dspMesa\(\)\|\|acGraba\(\)\},quiere:function\(\)\{return dspMesa\(\)\|\|acGraba\(\)\|\|/);
  assert.match(u, /cam = null; x\.pantalla\(\)/); assert.match(u, /t: 0 \}; x\.pantalla\(\)/);
});
test("la calibración devuelve cuántas y el recorrido propio", () => {
  let c = arranca("sentadillas", { calibra: true });
  for (let i = 0; i < 4; i++) c = corre(c, [...rampa(172, 118), ...rampa(118, 172)].map((a) => [pierna(a)]));
  const r = P.calibrado(c); assert.equal(r.n, 4);
  assert.ok(Math.abs(r.rango[1] - 118) < 5 && r.rango[0] > 165, JSON.stringify(r.rango));
});

/* ---- servidor ---- */
import { readFileSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import { atender, LIM } from "../functions/api/[[ruta]].js";
function d1() {
  const db = new DatabaseSync(":memory:");
  db.exec(readFileSync(new URL("./esquema.sql", import.meta.url), "utf8"));
  const st = (sql, a) => ({
    bind: (...x) => st(sql, x), first: async () => db.prepare(sql).get(...a) ?? null, all: async () => ({ results: db.prepare(sql).all(...a) }),
    run: async () => { const r = db.prepare(sql).run(...a); return { meta: { last_row_id: Number(r.lastInsertRowid), changes: Number(r.changes) } }; },
    filas: () => { const s = db.prepare(sql); if (s.columns().length) return { results: s.all(...a), meta: { changes: 0 } }; const r = s.run(...a); return { results: [], meta: { changes: Number(r.changes) } }; },
  });
  const batch = async (L) => { db.exec("BEGIN"); try { const R = L.map((s) => s.filas()); db.exec("COMMIT"); return R; } catch (e) { db.exec("ROLLBACK"); throw e; } };
  return { prepare: (sql) => st(sql, []), batch, raw: db };
}
async function montar(on = true) {
  const env = { DB: d1() };
  const api = async (m, r, b, k) => {
    const x = await atender(new Request("https://x.test/api/" + r, { method: m, headers: { "content-type": "application/json", ...(k ? { authorization: "Bearer " + k } : {}) }, body: b === undefined ? undefined : JSON.stringify(b) }), env);
    return { estado: x.status, ...(await x.json()) };
  };
  const { id, clave } = (await api("POST", "mesas", {})).data, R = "mesas/" + id;
  await api("PUT", R, { snap: { title: "P", party: [{ name: "Lía" }] } }, clave);
  const ana = (await api("POST", R + "/jugadores", { nombre: "Ana" })).data;
  env.DB.raw.prepare("UPDATE jugadores SET pj='Lía' WHERE id=?").run(ana.id);
  if (on) assert.equal((await api("POST", R + "/activo", { on: true }, clave)).estado, 200);
  const antes = (ms) => env.DB.raw.prepare("UPDATE activo_mov SET t=t-?").run(ms);
  return { env, api, R, clave, ana, antes, ve: async (k = ana.token) => (await api("GET", R + "/chat", undefined, k)).data.activo, reg: async () => (await api("GET", R + "/activo", undefined, clave)).data,
    serie: (o = {}, k = ana.token) => api("POST", R + "/activo/serie", { ej: "sentadillas", larga: false, via: "cam", n: 5, ms: 20000, ...o }, k), gasta: (o, k = ana.token) => api("POST", R + "/activo/gasto", o, k), pon: (o) => api("POST", R + "/activo", o, clave) };
}

test("apagado por defecto: nadie gana ni gasta, y solo lo enciende el máster", async () => {
  const m = await montar(false);
  assert.deepEqual(await m.ve(), { on: false });
  assert.equal((await m.serie()).estado, 409);
  assert.equal((await m.gasta({ b: "danio" })).estado, 409);
  assert.equal((await m.api("POST", m.R + "/activo", { on: true }, m.ana.token)).estado, 403);
  assert.equal((await m.api("GET", m.R + "/activo", undefined, m.ana.token)).estado, 403);
  assert.equal((await m.api("POST", m.R + "/activo/serie", {})).estado, 401);
  await m.pon({ on: true });
  const v = await m.ve(); assert.equal(v.on, true); assert.equal(v.saldo, 0);
});
test("una serie con cámara da su punto, y la siguiente espera diez minutos", async () => {
  const m = await montar();
  assert.equal((await m.serie()).data.pi, 1);
  assert.equal((await m.ve()).saldo, 1);
  assert.ok((await m.ve()).libre > Date.now());
  assert.equal((await m.serie()).estado, 429);
  m.antes(A.PI.descanso + 1);
  assert.equal((await m.serie({ larga: true, n: 10, ms: 60000 })).data.pi, 2);
  assert.equal((await m.ve()).saldo, 3);
});
test("dos envíos a la vez de la misma serie solo pagan una", async () => {
  const m = await montar(), r = await Promise.all([m.serie(), m.serie(), m.serie()]);
  assert.deepEqual(r.map((x) => x.estado).sort(), [200, 429, 429]);
  assert.equal((await m.ve()).saldo, 1);
});
test("el servidor rechaza series imposibles o mal formadas", async () => {
  const m = await montar();
  for (const o of [{ ej: "burpees" }, { ej: "__proto__" }, { n: 0 }, { n: 1 }, { n: 9999, ms: 9e9 }, { ms: 500 }, { ms: "x" }]) assert.equal((await m.serie(o)).estado, 400, JSON.stringify(o));
  assert.equal((await m.ve()).saldo, 0);
});
test("sin cámara la aprueba el máster, y también puede anular", async () => {
  const m = await montar();
  const r = await m.serie({ via: "decl", ms: 0 }); assert.equal(r.data.pend, true);
  let v = await m.ve(); assert.equal(v.saldo, 0); assert.equal(v.pend, 1);
  const f = (await m.reg()).L[0]; assert.equal(f.st, "pend"); assert.equal(f.nombre, "Ana");
  assert.equal((await m.api("PATCH", m.R + "/activo/" + f.id, { ok: true }, m.ana.token)).estado, 403);
  assert.equal((await m.api("PATCH", m.R + "/activo/" + f.id, { ok: true }, m.clave)).estado, 200);
  assert.equal((await m.ve()).saldo, 1);
  assert.equal((await m.api("PATCH", m.R + "/activo/" + f.id, { ok: true }, m.clave)).estado, 409, "aprobar dos veces no paga dos");
  assert.equal((await m.api("PATCH", m.R + "/activo/" + f.id, { ok: false }, m.clave)).estado, 200);
  assert.equal((await m.ve()).saldo, 0);
});
async function rico(m, n = 5) { m.env.DB.raw.prepare("INSERT INTO activo_mov(id,mesa,jugador,sesion,tipo,k,n,via,st,pi,reto,turno,apl,t) SELECT 'rico'||?,mesa,?,sesion,'ej','plancha',30,'cam','ok',?,'','',1,? FROM activo").run(n, m.ana.id, n, Date.now() - 3600000); }
test("la ventaja se aplica a la tirada que ha pedido el máster, una sola vez", async () => {
  const m = await montar(); await rico(m);
  await m.api("POST", m.R + "/pruebas", { L: [{ id: "t1", j: m.ana.id, que: "Atletismo", m: 3, modo: "n", cd: 12, ver: true }, { id: "t2", j: m.ana.id, que: "Persuasión", m: 3, modo: "n" }, { id: "t3", j: m.ana.id, que: "Sigilo", m: 1, modo: "dis" }] }, m.clave);
  assert.equal((await m.gasta({ b: "fuerza", prueba: "t2" })).estado, 400);
  assert.equal((await m.gasta({ b: "fuerza", prueba: "zz" })).estado, 404);
  assert.equal((await m.ve()).saldo, 5, "lo rechazado no cuesta");
  assert.equal((await m.gasta({ b: "fuerza", prueba: "t1" })).estado, 200);
  assert.equal((await m.gasta({ b: "fuerza", prueba: "t1" })).estado, 409);
  assert.equal((await m.gasta({ b: "destreza", prueba: "t3" })).estado, 200);
  const P2 = (await m.api("GET", m.R + "/chat", undefined, m.ana.token)).data.pruebas;
  assert.equal(P2.find((x) => x.id === "t1").modo, "adv");
  assert.equal(P2.find((x) => x.id === "t3").modo, "n", "con desventaja se anulan");
  assert.equal((await m.ve()).saldo, 3);
});
test("sin tirada pedida, la ventaja tira el d20 en el servidor", async () => {
  const m = await montar(); await rico(m);
  assert.equal((await m.gasta({ b: "destreza", que: "Atletismo", k: 3 })).estado, 400);
  assert.equal((await m.gasta({ b: "destreza", que: "Sigilo", k: 500 })).estado, 400);
  assert.equal((await m.gasta({ b: "destreza", que: "sigilo", k: 3 })).estado, 200);
  const L = (await m.api("GET", m.R + "/chat", undefined, m.ana.token)).data.mensajes;
  assert.ok(L.some((x) => /^🎲 Sigilo .*d20 con ventaja: \[\d+, \d+\] \+ 3 = \d+$/.test(x.texto)), JSON.stringify(L.map((x) => x.texto)));
});
test("dos gastos a la vez no dejan la cartera en negativo", async () => {
  const m = await montar(); await rico(m, 1);
  const r = await Promise.all([m.gasta({ b: "danio" }), m.gasta({ b: "destreza", que: "Sigilo", k: 0 })]);
  assert.deepEqual(r.map((x) => x.estado).sort(), [200, 409]);
  assert.equal((await m.ve()).saldo, 0);
});
const TAB = { v: 1, w: 100, h: 100, fichas: [] };
const CB = { r: 2, t: "Lía", pcs: [{ n: "Lía", hp: 9, max: 10, ac: 14, atk: 5, dmg: "1d8+3", st: [] }], obj: [{ i: "m1", n: "Trasgo", b: "" }], pd: { n: "Lía", i: "m1", c: false } };
test("el +1d4 entra en la siguiente tirada de daño y se gasta", async () => {
  const m = await montar(); await rico(m);
  const p = await m.api("PUT", m.R + "/tablero", { estado: { ...TAB, cb: CB } }, m.clave); assert.equal(p.estado, 200, p.error);
  assert.equal((await m.gasta({ b: "danio" })).estado, 200);
  assert.equal((await m.gasta({ b: "danio" })).estado, 409, "no se guarda más de uno");
  assert.equal((await m.ve()).danio, true);
  assert.equal((await m.api("POST", m.R + "/tablero/jugadas", { tipo: "danio" }, m.ana.token)).estado, 200);
  const L = (await m.api("GET", m.R + "/chat", undefined, m.ana.token)).data.mensajes.map((x) => x.texto);
  assert.ok(L.some((x) => /1d8\+3\+1d4: /.test(x)), JSON.stringify(L));
  assert.equal((await m.ve()).danio, false);
});
test("en un turno de combate se gastan dos puntos como mucho", async () => {
  const m = await montar(); await rico(m);
  await m.api("PUT", m.R + "/tablero", { estado: { ...TAB, cb: CB } }, m.clave);
  assert.equal((await m.gasta({ b: "danio" })).estado, 200);
  assert.equal((await m.gasta({ b: "pgt" })).estado, 409);
  await m.api("PUT", m.R + "/tablero", { estado: { ...TAB, cb: { ...CB, r: 3 } } }, m.clave);
  assert.equal((await m.gasta({ b: "pgt" })).estado, 200);
  assert.equal((await m.reg()).L.filter((x) => x.apl === false).length, 2, "lo que aplica el máster queda por marcar, y el daño hasta que se tire");
});
test("en una escena sin Impulso se gana, pero no se gasta", async () => {
  const m = await montar(); await rico(m); await m.pon({ on: true, sin: true });
  const r = await m.gasta({ b: "danio" }); assert.equal(r.estado, 409); assert.match(r.error, /sin Impulso/);
  assert.equal((await m.serie()).estado, 200);
  await m.pon({ on: true, sin: false }); assert.equal((await m.gasta({ b: "danio" })).estado, 200);
});
test("el reto de escena paga una vez por persona, sin esperar turno, y caduca", async () => {
  const m = await montar(); await m.serie();
  await m.pon({ on: true, reto: { ej: "marcha", texto: "Huida del derrumbe", pi: 3, min: 5 } });
  const v = await m.ve(); assert.equal(v.reto.texto, "Huida del derrumbe"); assert.equal(v.reto.hecho, false);
  assert.equal((await m.serie({ reto: v.reto.id })).estado, 400, "no es el ejercicio del reto");
  assert.equal((await m.serie({ reto: "otro", ej: "marcha", n: 20 })).estado, 409);
  assert.equal((await m.serie({ reto: v.reto.id, ej: "marcha", n: 20 })).data.pi, 3);
  assert.equal((await m.ve()).reto.hecho, true); assert.equal((await m.ve()).saldo, 4);
  assert.equal((await m.serie({ reto: v.reto.id, ej: "marcha", n: 20 })).estado, 409);
  await m.pon({ on: true, sin: true }); assert.ok((await m.ve()).reto, "tocar otro interruptor no quita el reto");
  const e = JSON.parse(m.env.DB.raw.prepare("SELECT d FROM activo").get().d); e.reto.hasta = Date.now() - 1; m.env.DB.raw.prepare("UPDATE activo SET d=?").run(JSON.stringify(e));
  assert.equal((await m.ve()).reto, null);
});
test("los puntos caducan con la sesión y hay tope diario por salud", async () => {
  const m = await montar(); await rico(m);
  await m.pon({ on: false }); assert.deepEqual(await m.ve(), { on: false });
  await m.pon({ on: true }); assert.equal((await m.ve()).saldo, 0);
  for (let i = 0; i < A.PI.dia - 1; i++) { assert.equal((await m.serie()).estado, 200, "serie " + i); m.antes(A.PI.descanso + 1); }
  const r = await m.serie(); assert.equal(r.estado, 429); assert.match(r.error, /hoy/);
  m.env.DB.raw.prepare("UPDATE activo SET t=t-?").run(A.PI.sesion + 1);
  assert.deepEqual(await m.ve(), { on: false }, "una sesión olvidada se cierra sola");
});
test("lo del modo activo se borra con quien se va y con la mesa", async () => {
  const m = await montar(); await m.serie(); const n = (t) => m.env.DB.raw.prepare("SELECT COUNT(*) AS n FROM " + t).get().n;
  await m.api("DELETE", m.R + "/jugadores/" + m.ana.id, undefined, m.clave); assert.equal(n("activo_mov"), 0);
  assert.equal(n("activo"), 1); await m.api("DELETE", m.R, undefined, m.clave); assert.equal(n("activo"), 0);
});
