/* La página del jugador adelanta en la cabecera las peticiones de la primera pantalla. Se ejecuta el código de verdad de index.html
   con un navegador de mentira: lo adelantado se usa una vez, no se comparte entre accesos y nunca deja peor que pedirlo después. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");
const trozo = (a, b) => { const i = html.indexOf(a); assert.ok(i >= 0, "falta " + a); return html.slice(i, html.indexOf(b, i + a.length)); };
const cabeza = () => trozo("<script>/* página del jugador", "</script>").slice("<script>".length);
const MESA = "abcdefabcdef", TOKEN = "j_" + "a".repeat(48), YO = JSON.stringify({ id: "0123456789ab", token: TOKEN });
const res = (data, status = 200) => ({ ok: status < 400, status, json: () => Promise.resolve(status < 400 ? { ok: true, data } : { ok: false, error: "mal" }) });
const espera = (ms = 15) => new Promise((r) => setTimeout(r, ms));

function navegador({ search = "?m=" + MESA, yo = YO, responde = (u) => Promise.resolve(res(u)), claude } = {}) {
  const L = [], win = { fetch: 1, AbortController, claude }, rep = [], TB = {};
  const fetch = (u, o) => { L.push({ u, m: o.method || "GET", tk: (o.headers || {}).authorization || "", cache: o.cache, signal: o.signal }); return responde(u, L.length); };
  const localStorage = { getItem: (k) => (k === "mesa-master-v1-ps-" + MESA ? yo : null) };
  new Function("window", "location", "localStorage", "fetch", "AbortController", cabeza())(win, { search }, localStorage, fetch, AbortController);
  const psApi = new Function("window", "fetch", "AbortController", "psRoot", "chPoll", "tbPoll", "recPoll", "TB",
    "var PRAC=null;" + trozo("var PS_TOPE=", "function psCopy(") + ";return psApi")(win, fetch, AbortController, () => "", () => rep.push("chat"), () => rep.push("tablero"), () => rep.push("recursos"), TB);
  return { L, psApi, rep, win, TB };
}

test("quien ya está en la mesa adelanta la mesa, el chat, el tablero y los recursos, con su acceso", () => {
  const { L } = navegador();
  assert.deepEqual(L.map((x) => [x.u, x.tk]), [["api/mesas/" + MESA, ""], ...["/chat", "/tablero?v=0", "/recursos"].map((r) => ["api/mesas/" + MESA + r, "Bearer " + TOKEN])]);
  assert.ok(L.every((x) => x.m === "GET" && x.cache === "no-store"));
});

test("con una invitación sin abrir solo se adelanta lo público; en el panel, nada", () => {
  assert.deepEqual(navegador({ yo: null }).L.map((x) => x.u), ["api/mesas/" + MESA]);
  assert.deepEqual(navegador({ yo: '{"id":"x","token":"y"}' }).L.map((x) => x.u), ["api/mesas/" + MESA]);
  assert.deepEqual(navegador({ yo: "{roto" }).L.map((x) => x.u), ["api/mesas/" + MESA]);
  assert.equal(navegador({ search: "" }).L.length, 0);
  assert.equal(navegador({ search: "?m=ABC" }).L.length, 0);
  assert.equal(navegador({ claude: { use: 1 } }).L.length, 0);
});

test("psApi recoge lo adelantado una sola vez y después vuelve a pedir", async () => {
  const { L, psApi } = navegador();
  assert.equal(await psApi("GET", "mesas/" + MESA), "api/mesas/" + MESA);
  assert.equal(L.length, 4, "no ha pedido nada más");
  await psApi("GET", "mesas/" + MESA);
  assert.equal(L.length, 5);
});

test("lo adelantado no sirve a otro acceso ni a una escritura", async () => {
  const { L, psApi } = navegador();
  await psApi("GET", "mesas/" + MESA + "/chat", undefined, "j_" + "b".repeat(48));
  await psApi("GET", "mesas/" + MESA + "/chat");
  await psApi("POST", "mesas/" + MESA + "/chat", { texto: "x" }, TOKEN);
  assert.equal(L.length, 7);
});

test("tras usar algo adelantado con acceso se vuelve a preguntar al momento, para no enseñar tarde lo que llegó entre medias", async () => {
  const { psApi, rep } = navegador();
  await psApi("GET", "mesas/" + MESA);
  await espera();
  assert.deepEqual(rep, []);
  for (const r of ["/chat", "/tablero?v=0", "/recursos"]) await psApi("GET", "mesas/" + MESA + r, undefined, TOKEN);
  await espera();
  assert.deepEqual(rep, ["chat", "tablero", "recursos"]);
  await psApi("GET", "mesas/" + MESA + "/chat", undefined, TOKEN);
  await espera();
  assert.equal(rep.length, 3);
});

test("si lo adelantado falla por la red o por el servidor, se pide otra vez", async () => {
  for (const malo of [() => Promise.reject(new Error("red")), () => Promise.resolve(res(null, 500))]) {
    const { L, psApi } = navegador({ yo: null, responde: (u, n) => (n === 1 ? malo() : Promise.resolve(res("bien"))) });
    assert.equal(await psApi("GET", "mesas/" + MESA), "bien");
    assert.equal(L.length, 2);
  }
});

test("un 404 o un 401 adelantado se da por bueno: es la misma respuesta", async () => {
  const { L, psApi } = navegador({ yo: null, responde: () => Promise.resolve(res(null, 404)) });
  await assert.rejects(psApi("GET", "mesas/" + MESA), (e) => e.status === 404 && e.message === "mal");
  assert.equal(L.length, 1);
});

test("si la mesa no se pudo abrir, «Reintentar» no usa lo adelantado de hace rato", async () => {
  const { L, psApi, win } = navegador({ responde: (u) => (u.endsWith("/chat") ? new Promise(() => {}) : Promise.resolve(res(u))) }), boton = {};
  new Function("window", "chStop", "$", "esc", "PS", "psLoad", trozo("function psFail(", "\nfunction ") + ';psFail("Sin conexión")')(win, () => {}, () => boton, String, {}, () => {});
  const r = psApi("GET", "mesas/" + MESA + "/tablero?v=0", undefined, TOKEN);
  assert.equal(await r, "api/mesas/" + MESA + "/tablero?v=0");
  assert.equal(L.length, 5, "lo pide de nuevo");
});

test("la pestaña con la que se abre se decide con el tablero de ahora, no con el adelantado", async () => {
  const { psApi, TB } = navegador();
  await psApi("GET", "mesas/" + MESA + "/tablero?v=0", undefined, TOKEN);
  assert.equal(TB.ade, true);
  const PS = { abre: "decide", tab: "mesa" }, st = { cb: { r: 1 } };
  const f = new Function("PS", "TB", "psMine", "feDe", "psSite", "JUGADOR", trozo("function psAbreYa(){", "\nfunction ") + ";return psAbreYa")(
    PS, TB, () => ({ rsvp: 1 }), () => [], () => {}, { inicio: (o) => (o.combate ? "tablero" : "mesa") });
  f(); assert.equal(PS.abre, "decide");
  TB.st = st; f();
  assert.equal(PS.tab, "tablero");
  assert.match(trozo("function tbPoll(){", "\nfunction "), /if\(d\.igual\)\{psAbreYa\(\);return\}/);
});
