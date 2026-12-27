import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import "../version.js";
import { atender } from "../functions/api/[[ruta]].js";

const V = globalThis.VERSION;
const html = fs.readFileSync(new URL("../index.html", import.meta.url), "utf8");
function montar(L) {
  let t = 0, avisos = 0, pedidas = 0;
  const m = V.vigila({ ahora: () => t, avisa: () => { avisos++; }, pide: () => { pedidas++; const x = L.length > 1 ? L.shift() : L[0]; return x instanceof Error ? Promise.reject(x) : Promise.resolve(x); } });
  return { ...m, pasa: (ms) => { t += ms; }, avisos: () => avisos, pedidas: () => pedidas };
}

test("al volver a la app avisa si lo publicado ha cambiado, y si no, calla", async () => {
  const m = montar(["a", "a", "b"]);
  await m.mira();
  m.pasa(V.MIN); await m.mira(true); assert.equal(m.avisos(), 0);
  m.pasa(V.MIN); await m.mira(true); assert.equal(m.avisos(), 1);
});

test("no pregunta dos veces en el mismo minuto", async () => {
  const m = montar(["a"]);
  await m.mira(); m.pasa(1000); await m.mira(true);
  assert.equal(m.pedidas(), 1);
});

test("con «Luego» no insiste hasta que se vuelve a la app o sale otra versión", async () => {
  const m = montar(["a", "b", "b", "b", "c"]);
  await m.mira(); m.pasa(V.MIN); await m.mira(); assert.equal(m.avisos(), 1);
  m.luego(); m.pasa(V.CADA); await m.mira(); assert.equal(m.avisos(), 1);
  m.pasa(1000); await m.mira(true); assert.equal(m.avisos(), 2, "al volver, aunque no toque preguntar todavía");
  m.luego(); m.pasa(V.CADA); await m.mira(); assert.equal(m.avisos(), 2);
  m.pasa(V.CADA); await m.mira(); assert.equal(m.avisos(), 3, "otra versión");
});

test("sin red no avisa ni espera un minuto para volver a preguntar", async () => {
  const m = montar(["a", new Error("sin red"), "", "b"]);
  await m.mira(); m.pasa(V.MIN);
  await m.mira(true); await m.mira(true); assert.equal(m.avisos(), 0);
  await m.mira(true); assert.equal(m.avisos(), 1);
});

const pide = async (ASSETS) => (await atender(new Request("https://mesa.test/api/version"), ASSETS ? { ASSETS } : {})).json();
test("el servidor dice qué página está publicada, con su marca o con su huella", async () => {
  assert.equal((await pide({ fetch: async () => new Response("", { headers: { etag: 'W/"abc123"' } }) })).data.p, "abc123");
  const h = (x) => ({ fetch: async () => new Response(x) });
  const a = (await pide(h("uno"))).data.p, b = (await pide(h("dos"))).data.p;
  assert.match(a, /^[0-9a-f]{64}$/);
  assert.notEqual(a, b);
  assert.equal((await pide()).data.p, "");
  assert.equal((await pide({ fetch: async () => new Response("", { status: 500 }) })).data.p, "");
});

test("la página pregunta al volver a primer plano, que es lo que hace el iPhone en vez de recargar", () => {
  assert.match(html, /<script src="version\.js\?v=\d+"><\/script>/);
  assert.match(html, /visibilitychange/);
  assert.match(html, /VERSION\.vigila\(/);
});

test("el aviso se ve en la página del jugador, que oculta todo lo que no es suyo", () => {
  const regla = /body\.ps-on>\*:not\(([^)]*)\)\{display:none!important\}/.exec(html);
  assert.ok(regla, "ha cambiado la regla que oculta el panel");
  assert.ok(regla[1].split(",").includes("#nueva-v"), "el aviso queda oculto para quien juega");
});

test("el aviso se cuelga de la ventana que tapa la app, vuelve a la página al cerrarla y espera si la cámara cuenta", () => {
  const caja = (n) => ({ n, hijos: [], appendChild(b) { b.parentNode?.hijos.splice(b.parentNode.hijos.indexOf(b), 1); this.hijos.push(b); b.parentNode = this; }, contains(x) { return x === this || x?.en === this; } });
  const body = caja("body"), A = caja("a"), B = caja("b"), doc = { body, activeElement: null, abiertas: [], camara: false, querySelectorAll() { return this.abiertas; }, getElementById(id) { return id === "ac-v" && this.camara ? {} : null; } };
  const b = { parentNode: null }; let n = 0; const poner = () => { V.cuelga(b, doc); return b.parentNode.n; };
  assert.equal(poner(), "body");
  doc.abiertas = [A]; assert.equal(poner(), "a");
  const f = A.appendChild; A.appendChild = function (x) { n++; f.call(this, x); }; poner(); assert.equal(n, 0, "si ya está en su sitio no se mueve: el lector de pantalla lo repetiría");
  A.hijos = []; b.parentNode = null; assert.equal(poner(), "a", "vuelve si la ventana se ha redibujado");
  doc.abiertas = [A, B]; assert.equal(poner(), "b"); doc.activeElement = { en: A }; assert.equal(poner(), "a", "con dos abiertas, la que se está usando");
  doc.activeElement = null; const todas = doc.querySelectorAll; doc.querySelectorAll = function (q) { if (/:modal/.test(q)) throw new SyntaxError(q); return this.abiertas; }; b.parentNode = null; assert.equal(poner(), "b", "un Safari que no entiende :modal también lo enseña"); doc.querySelectorAll = todas;
  doc.camara = true; assert.equal(poner(), "body"); doc.camara = false; doc.abiertas = []; assert.equal(poner(), "body");
});
test("la página usa ese sitio mientras el aviso está puesto y lo suelta al quitarlo", () => {
  assert.match(html, /VERSION\.cuelga\(b,document\)/); assert.match(html, /clearInterval\(NV\)/); assert.match(html, /version\.js\?v=2/);
});
