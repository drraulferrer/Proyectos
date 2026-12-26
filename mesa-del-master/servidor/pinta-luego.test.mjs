/* draw() solo pinta las pestañas que se ven; las ocultas se ponen al día en un hueco o al abrirlas. Se prueba el bloque real de index.html con un DOM mínimo. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");
const bloque = () => {
  const a = html.indexOf("var LUEGO="), b = html.indexOf("/* fin de LUEGO */");
  assert.ok(a > 0 && b > a, "falta el bloque LUEGO en index.html");
  return html.slice(a, b);
};
function monta(hash) {
  const tabs = Object.fromEntries(["panel", "historia", "personajes", "ajustes", "mapa"].map((t) => ["#tab-" + t, { hidden: true }]));
  const hechas = [], reloj = [], location = { hash: "#" + hash };
  const pinta = (n) => () => hechas.push(n);
  tabs["#tab-" + hash].hidden = false;
  const f = new Function("$", "location", "setTimeout", "clearTimeout", "drawPanel", "drawStory", "drawChars", bloque() + ";return{pintaOLuego,pintaLuego,alDia}");
  const api = f((s) => tabs[s] || null, location, (g) => reloj.push(g), (i) => { if (i) reloj[i - 1] = null; }, pinta("panel"), pinta("historia"), pinta("personajes"));
  const hueco = () => { while (reloj.some(Boolean)) { const i = reloj.findIndex(Boolean), g = reloj[i]; reloj[i] = null; g(); } };
  const ve = (t) => { for (const k in tabs) tabs[k].hidden = k !== "#tab-" + t; location.hash = "#" + t; };
  return { ...api, hechas, hueco, ve, location, todas: () => ["panel", "historia", "personajes"].forEach(api.pintaOLuego) };
}

test("solo se pinta al momento lo que se ve; lo oculto, una vez y en un hueco", () => {
  const m = monta("panel");
  m.todas(); m.todas(); m.todas();
  assert.deepEqual(m.hechas, ["panel", "panel", "panel"]);
  m.hueco();
  assert.deepEqual(m.hechas.slice(3).sort(), ["historia", "personajes"]);
});
test("con todas a la vista en otra parte, ninguna se paga en la acción", () => {
  const m = monta("mapa"); m.todas();
  assert.deepEqual(m.hechas, []);
  m.hueco(); assert.deepEqual(m.hechas.sort(), ["historia", "panel", "personajes"]);
});
test("Ajustes enseña cosas que pintan el panel y los personajes", () => {
  const m = monta("ajustes"); m.todas();
  assert.deepEqual(m.hechas, ["panel", "personajes"]);
});
test("al abrir una pestaña pendiente se pone al día antes de enseñarla, y no se repite después", () => {
  const m = monta("mapa"); m.todas(); m.ve("historia"); m.alDia();
  assert.deepEqual(m.hechas, ["historia"]);
  m.hueco(); assert.equal(m.hechas.filter((x) => x === "historia").length, 1);
});
test("si el enlace ya apunta a una pestaña, cuenta como visible aunque el navegador no haya cambiado aún", () => {
  const m = monta("panel"); m.location.hash = "#historia"; m.todas();
  assert.ok(m.hechas.includes("historia"));
});
test("route pone al día la pestaña que abre y draw usa el bloque", () => {
  assert.ok(html.includes('pintaOLuego("panel");drawStories();pintaOLuego("historia");pintaOLuego("personajes");'));
  assert.ok(/route=function\(\)\{routeSec\(\);[^}]*alDia/.test(html));
});
