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
const lleno = () => ({ models: Array.from({ length: 16 }, (_, i) => ({ id: "f" + i, n: "x" })), fig3: { "p:a": { m: "f0" }, "p:ido": { m: "f2" } }, party: [{ id: "a" }], stories: [{ mesa: { id: "m1", clave: "k" } }, {}] });

test("la figura de un personaje borrado se borra al guardar otra, también en la mesa, y no antes", async () => {
  const S = lleno(), t = monta(S);
  assert.equal(t.fgLleno(), false); assert.equal(S.models.length, 16); assert.deepEqual(t.borradas, []);
  await t.v3Keep({ datos: "d", tris: 9 }, "Nueva", "p:a"); await new Promise((r) => setTimeout(r, 5));
  assert.equal(S.models.length, 16); assert.ok(!S.models.some((m) => m.id === "f2")); assert.ok(!("p:ido" in S.fig3));
  assert.equal(S.fig3["p:a"].m, "fnueva"); assert.deepEqual(t.borradas, ["m3:f2", "m3s:f2"]); assert.deepEqual(t.pedidas, ["DELETE mesas/m1/modelos/f2"]);
});

test("ningún aviso manda ya a un sitio que no está a la vista", () => {
  assert.ok(!html.includes("el máximo por mesa")); assert.ok(!html.includes("S.models.length>=16"));
});
