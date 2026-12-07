import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import "../mundo.js";
import "../mundo-mapas.js";

const M = globalThis.MUNDO, MM = globalThis.MUNDO_MAPAS;
const w = M.semilla();
const ids = MM.lista().map((m) => m.id);

test("cada mapa tiene su imagen en disco y sus nombres caen dentro de ella", () => {
  assert.ok(ids.length >= 12);
  for (const id of ids) {
    const m = MM.mapa(id);
    assert.ok(m.t && existsSync(new URL("../" + m.src, import.meta.url)), id + " tiene imagen");
    assert.ok(m.L.length, id + " tiene nombres");
    for (const l of m.L) {
      assert.ok(l.t && l.x >= 2 && l.x <= 98 && l.y >= 2 && l.y <= 98, id + ": " + l.t);
      assert.ok(["region", "lugar", "nota"].includes(l.k), l.t);
    }
    assert.equal(new Set(m.L.map((l) => l.t)).size, m.L.length, id + " no repite nombres");
  }
});

test("los nombres salen del mundo: regiones y lugares que existen, sin inventar ninguno", () => {
  const regiones = w.regions.map((r) => r.name), lugares = w.places.map((p) => p.name);
  for (const id of ids) for (const l of MM.mapa(id).L) {
    if (l.k === "lugar") assert.ok(lugares.includes(l.t), l.t + " es un lugar del mundo");
    if (l.k === "region") { assert.ok(regiones.includes(l.t), l.t + " es una región"); assert.equal(MM.mapa(l.a).t, l.t, l.t + " abre su mapa"); }
  }
});

test("los dos mapas del mundo dan paso a las diez regiones y cada región enseña sus lugares", () => {
  for (const id of MM.MUNDOS) {
    const abre = MM.mapa(id).L.filter((l) => l.k === "region").map((l) => l.a).sort();
    assert.deepEqual(abre, w.regions.map((r) => r.id).sort(), id);
  }
  for (const r of w.regions) {
    const m = MM.mapa(r.id);
    assert.equal(m.t, r.name);
    const hay = m.L.map((l) => l.t);
    for (const p of w.places.filter((p) => p.region === r.name)) assert.ok(hay.includes(p.name), p.name + " sale en " + r.name);
  }
});

test("dos nombres del mismo mapa no se pisan", () => {
  for (const id of ids) {
    const L = MM.mapa(id).L;
    for (let i = 0; i < L.length; i++) for (let j = i + 1; j < L.length; j++)
      assert.ok(Math.abs(L[i].y - L[j].y) >= 4.5 || Math.abs(L[i].x - L[j].x) >= 14, id + ": " + L[i].t + " y " + L[j].t);
  }
});

test("mover un nombre lo guarda aparte y no toca ni el mapa ni lo guardado antes", () => {
  const antes = { ...MM.mapa("r1").L.find((l) => l.t === "Almenara") };
  const p0 = {}, p1 = MM.mover(p0, "r1", "Almenara", 12.345, 140);
  assert.deepEqual(p0, {});
  assert.deepEqual(p1, { "r1|Almenara": [12.3, 98] });
  const luego = MM.etiquetas("r1", p1).find((l) => l.t === "Almenara");
  assert.deepEqual([luego.x, luego.y], [12.3, 98]);
  assert.deepEqual(MM.mapa("r1").L.find((l) => l.t === "Almenara"), antes);
  assert.equal(MM.mover(p1, "r1", "No existe", 5, 5), p1);
  assert.deepEqual(MM.recolocar(MM.mover(p1, "r2", "Salmedina", 5, 5), "r1"), { "r2|Salmedina": [5, 5] });
  assert.equal(MM.mapa("nada"), null);
  assert.deepEqual(MM.etiquetas("nada", p1), []);
});

test("el mundo conserva los nombres movidos y descarta lo que no son coordenadas", () => {
  assert.deepEqual(M.semilla().pins, {});
  const n = M.normalizar({ ...M.semilla(), pins: { "r1|Almenara": [10, 20], malo: "x", "r2|Salmedina": [1, 2, 3], "r3|X": [-5, 300], "__proto__": [1, 1] } });
  assert.deepEqual(n.pins, { "r1|Almenara": [10, 20], "r3|X": [0, 100] });
  assert.deepEqual(M.normalizar({ name: "W", pins: [] }).pins, {});
});

test("la historia abierta se pinta bajo su región en los mapas del mundo, y solo ahí", () => {
  const s = { title: "La luz del Farol Verde", region: "Ciénaga de Vela" };
  for (const id of MM.MUNDOS) {
    const h = MM.historia(id, s, w.regions), r = MM.etiquetas(id).find((l) => l.a === "r7");
    assert.equal(h.a, "r7"); assert.equal(h.x, Math.min(78, r.x)); assert.ok(h.y > r.y && h.y <= 98);
  }
  assert.equal(MM.historia("r7", s, w.regions), null);
  assert.equal(MM.historia("mundo-plano", { title: "X", region: "" }, w.regions), null);
  assert.equal(MM.historia("mundo-plano", { title: "X", region: "No existe" }, w.regions), null);
  assert.equal(MM.historia("mundo-plano", null, w.regions), null);
  const movido = MM.mover({}, "mundo-plano", "Ciénaga de Vela", 40, 40);
  assert.equal(MM.historia("mundo-plano", s, w.regions, movido).x, 40);
});

test("situar da región a los lugares sueltos de la historia y no toca los demás", () => {
  const base = M.ampliar(M.semilla(), { places: [{ name: "Embarcadero viejo" }, { name: "Otra cosa" }] });
  const s = { title: "H", places: [{ title: "Embarcadero viejo" }, { title: "Almenara" }] };
  const w2 = M.situar(base, s, "ciénaga de vela"), de = (n) => w2.places.find((p) => p.name === n).region;
  assert.equal(de("Embarcadero viejo"), "Ciénaga de Vela");
  assert.equal(de("Otra cosa"), "");
  assert.equal(de("Almenara"), "La Corona");
  assert.equal(base.places.find((p) => p.name === "Embarcadero viejo").region, "");
  assert.equal(M.situar(base, s, "No existe"), base);
});
