/* El cupo de figuras 3D. Se ejecuta el código de verdad de index.html. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import "../figpc.js";
const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");
const trozo = (a, b) => { const i = html.indexOf(a); assert.ok(i >= 0, "falta " + a); return html.slice(i, html.indexOf(b, i + a.length)); };

function monta(S) {
  const borradas = [], pedidas = [];
  const f = new Function("S", "FP", "FG", "V3", "TBD", "idbDel", "idbPut", "uid", "touch", "v3Bar", "sjMesa", "v3Have", "psApi", "v3Model", "$",
    trozo("function fgBorra(", "\nfunction fgDrop(") + trozo("function v3Keep(", "\n") + ";return{v3Keep,fgLleno}")(
    S, globalThis.FIGPC, { img: {} }, { cache: {} }, { up: {} }, (k) => borradas.push(k), () => Promise.resolve(), () => "nueva", () => {}, () => {},
    (s) => s.mesa, () => Promise.resolve({ f2: 1 }), (m, r) => { pedidas.push(m + " " + r); return Promise.resolve(); }, (id) => S.models.find((x) => x.id === id), (q) => (q === "#fg-in" ? { addEventListener() {} } : null));
  return { ...f, borradas, pedidas };
}
const lleno = () => ({ models: Array.from({ length: 48 }, (_, i) => ({ id: "f" + i, n: "x" })), fig3: { "p:a": { m: "f0" }, "p:ido": { m: "f2" } }, party: [{ id: "a" }], stories: [{ mesa: { id: "m1", clave: "k" } }, {}] });

test("la figura de un personaje borrado se borra al guardar otra, también en la mesa, y no antes", async () => {
  const S = lleno(), t = monta(S);
  assert.equal(t.fgLleno(), false); assert.equal(S.models.length, 48); assert.deepEqual(t.borradas, []);
  await t.v3Keep({ datos: "d", tris: 9 }, "Nueva", "p:a"); await new Promise((r) => setTimeout(r, 5));
  assert.equal(S.models.length, 48); assert.ok(!S.models.some((m) => m.id === "f2")); assert.ok(!("p:ido" in S.fig3));
  assert.equal(S.fig3["p:a"].m, "fnueva"); assert.deepEqual(t.borradas, ["m3:f2", "m3s:f2", "m3o:f2"]); assert.deepEqual(t.pedidas, ["DELETE mesas/m1/modelos/f2"]);
});

test("ningún aviso manda ya a un sitio que no está a la vista", () => {
  assert.ok(!html.includes("el máximo por mesa")); assert.ok(!html.includes("S.models.length>=16"));
});

test("el panel guarda 48 y el aviso dice la misma cifra", () => {
  const F = globalThis.FIGPC, m = (n) => Array.from({ length: n }, (_, i) => ({ id: "f" + i }));
  assert.equal(F.CUPO, 48);
  assert.equal(F.lleno(m(47), {}, [], ""), false); assert.equal(F.lleno(m(48), {}, [], ""), true);
  assert.ok(!/Ya hay 16 figuras/.test(html)); assert.ok(!html.includes("S.models.length>15"));
});

test("el tope de cada mesa es el del servidor", () => {
  const api = readFileSync(new URL("../functions/api/[[ruta]].js", import.meta.url), "utf8");
  assert.equal(globalThis.FIGPC.MESA, Number(/modelos: (\d+), \/\/ figuras por mesa/.exec(api)[1]));
});

/* v3Up de verdad, con una mesa simulada que rechaza la figura 17 como hace el servidor */
function mesa(ids) {
  const en = new Set(ids), pedidas = [], TBD = { up: {}, have: {} }, h = Object.fromEntries(ids.map((i) => [i, 1]));
  const v3Up = new Function("TBD", "FP", "v3Have", "v3Local", "v3Model", "psApi", "setTimeout", trozo("function v3Hueco(", "\n") + "\n" + trozo("function v3Up(", "\n/*") + ";return v3Up")(
    TBD, globalThis.FIGPC, () => Promise.resolve(h), (i) => Promise.resolve("datos" + i), () => null,
    (m, r) => { const id = r.split("/").pop(); pedidas.push(m + " " + id); if (m === "DELETE") en.delete(id); else { if (en.size >= 16 && !en.has(id)) return Promise.reject(new Error("429")); en.add(id); } return Promise.resolve(); }, () => {});
  return { sube: async (L) => { v3Up({ id: "m", clave: "k" }, { tk: L.map((m) => ({ m })) }); await new Promise((r) => setTimeout(r, 15)); }, en, pedidas, h };
}
const ids = (a, b) => Array.from({ length: b - a }, (_, i) => "f" + (a + i));

test("con la mesa llena, las figuras nuevas del tablero entran y salen las que no están en él", async () => {
  const t = mesa(ids(0, 16));
  await t.sube(["f0", "f1", "f20", "f21"]);
  assert.equal(t.en.size, 16);
  for (const f of ["f0", "f1", "f20", "f21"]) assert.ok(t.en.has(f), f);
  assert.equal(t.pedidas.filter((x) => /^DELETE/.test(x)).length, 2);
  await t.sube(["f2"]); await t.sube(["f3"]);
  assert.ok(t.en.has("f2") && t.en.has("f3"), "una que salió vuelve a subir");
});

test("con más de 16 en el mismo tablero no se quita ninguna de las que se ven", async () => {
  const t = mesa(ids(0, 16));
  await t.sube(ids(0, 18));
  assert.deepEqual(t.pedidas.filter((x) => /^DELETE/.test(x)), []);
  assert.equal(t.en.size, 16);
});

test("si hay sitio, no se borra nada", async () => {
  const t = mesa(ids(0, 5));
  await t.sube(["f9"]);
  assert.deepEqual(t.pedidas, ["PUT f9"]);
});
