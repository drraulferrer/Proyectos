/* Pruebas de oficios.js: las opciones que ya vienen puestas al presentar a la gente del prólogo. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import "../oficios.js";
import "../origen.js";
import "../mundo.js";

const F = globalThis.OFICIOS, O = globalThis.ORIGEN;
const pagina = readFileSync(new URL("../index.html", import.meta.url), "utf8");
const mundo = globalThis.MUNDO.semilla();
const costa = { title: "La campana hundida", desc: "Un puerto de pescadores donde la marea trae cosas que nadie ha perdido.", region: "Costa de Sal",
  npcs: [{ name: "Ordul", role: "Farero", st: "neutral" }, { name: "Vesna", role: "La antagonista", st: "neutral" }, { name: "Marek", role: "Pescador", st: "hostil" }, { name: "Lía", role: "Posadera", secret: "Es una vampira", st: "aliado" }, { name: "Tello", role: "", st: "neutral" }],
  places: [], chapters: [{ title: "El faro", note: "Una luz en el acantilado" }] };
const grupo = [{ id: "a", name: "Kaelen" }, { id: "b", name: "Hallia" }, { id: "c", name: "Skíneron" }, { id: "d", name: "Tello" }];
const D = F.datos(costa, mundo, grupo);

test("el ambiente sale de la historia y de su región", () => {
  assert.equal(F.ambientes(D)[0], "mar");
  assert.equal(F.ambientes(F.datos({ desc: "Una mina enana y sus galerías" }, null, []))[0], "subsuelo");
  assert.deepEqual(F.ambientes(F.datos({}, null, [])), []);
  assert.deepEqual(F.ambientes(F.datos(null, null, null)), []);
  assert.deepEqual(F.ambientes(F.datos({ desc: "Martillo, Marcos y marrón" }, null, [])), [], "no confunde trozos de palabra");
});

test("siempre hay opciones, también sin historia, sin mundo y sin nombre", () => {
  for (const s of [null, {}, costa, ...mundo.regions.map((r) => ({ region: r.name }))]) {
    const o = F.opciones(F.datos(s, mundo, []), { id: "x" });
    for (const k of ["of", "vin", "rec"]) {
      assert.ok(o[k].length >= 5, k);
      assert.equal(new Set(o[k]).size, o[k].length);
      assert.ok(o[k].every((t) => t.length <= O.LIM.corto && !/[{}]|undefined/.test(t)), k);
    }
  }
});

test("cada región del mundo tiene su ambiente", () => {
  for (const r of mundo.regions) assert.ok(F.ambientes(F.datos({ region: r.name }, mundo, [])).length, r.name);
});

test("a cada persona le toca algo distinto, coherente con la historia y estable", () => {
  const R = F.rellena(D, grupo);
  assert.equal(new Set(R.map((p) => p.corr.of)).size, 4);
  assert.equal(new Set(R.map((p) => p.corr.vin)).size, 4);
  assert.equal(new Set(R.map((p) => p.corr.rec)).size, 4);
  for (const p of R) {
    assert.ok(F.oficio(p.corr.of).amb === "mar", p.corr.of);
    assert.ok(F.oficio(p.corr.of).rec.includes(p.corr.rec), "lo que tiene a mano es de su oficio");
  }
  assert.deepEqual(F.rellena(D, grupo), R);
  assert.equal(grupo[0].corr, undefined, "no cambia lo que recibe");
});

test("lo que ya está escrito no se toca", () => {
  const R = F.rellena(D, [{ id: "a", corr: { of: "Reina", vin: "", rec: "" } }, { id: "b", corr: { of: "", vin: "", rec: "" } }]);
  assert.deepEqual(R[0].corr, { of: "Reina", vin: "", rec: "" });
  assert.ok(R[1].corr.of && R[1].corr.vin && R[1].corr.rec);
});

test("el trasfondo del personaje pesa", () => {
  const de = (bg) => F.oficio(F.rellena(F.datos({}, null, []), [{ id: "a", bg }])[0].corr.of).amb;
  assert.equal(de("Acólito"), "templo");
  assert.equal(de("Marinero"), "mar");
});

test("entre quienes le importan salen los PNJ, menos los enemigos, los muertos y los del propio grupo", () => {
  const t = F.opciones(D, grupo[0]).vin.join("\n");
  assert.match(t, /Ordul/);
  assert.doesNotMatch(t, /Vesna|Marek|Lía|Tello/);
  assert.doesNotMatch(F.rellena(D, grupo).map((p) => p.corr.vin).join("\n"), /Ordul/, "un PNJ se elige; no viene puesto");
  assert.match(t, /Puerto Brasa|Salmedina/, "nombra un sitio de la región");
});

test("al cambiar de oficio, lo que tiene a mano le sigue solo si era una propuesta", () => {
  const c = F.rellena(D, grupo)[0].corr, otro = F.opciones(D, grupo[0]).of.find((x) => x !== c.of);
  const n = F.cambiaOficio(c, otro);
  assert.equal(n.of, otro);
  assert.ok(F.oficio(otro).rec.includes(n.rec));
  assert.equal(F.cambiaOficio({ ...c, rec: "Un mapa mío" }, otro).rec, "Un mapa mío");
  assert.equal(F.cambiaOficio(c, "Algo inventado").rec, c.rec);
  assert.deepEqual(F.opciones(D, { id: "a", corr: { of: otro } }).rec.slice(0, 3).sort(), [...F.oficio(otro).rec].sort());
});

test("la página ofrece las opciones en el generador y en el resumen, y deja escribir", () => {
  assert.match(pagina, /<script src="oficios\.js\?v=1">/);
  assert.match(pagina, /data-ori-op="/);
  assert.match(pagina, /oriRellena\(s\)/);
});
