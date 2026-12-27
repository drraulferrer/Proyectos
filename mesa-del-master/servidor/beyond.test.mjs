import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import "../beyond.js";
import "../ficha.js";

const B = globalThis.BEYOND;
const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");

test("clase, especie y trasfondo pasan al nombre que usa el panel", () => {
  assert.equal(B.clase("Fighter"), "Guerrero");
  assert.equal(B.clase("Fighter / Wizard"), "Guerrero / Mago");
  assert.equal(B.especie("Wood Elf"), "Elfo de los bosques");
  assert.equal(B.trasfondo(" Sage "), "Erudito");
});

test("los dracónidos de otros manuales se reconocen como dracónidos", () => {
  assert.equal(B.especie("Dragonborn"), "Dracónido");
  assert.equal(B.especie("Chromatic Dragonborn"), "Dracónido cromático");
  assert.equal(B.especie("Blue Dragonborn"), "Dracónido (Blue)");
  assert.equal(B.especie("Sea Elf"), "Elfo (Sea)");
  assert.equal(B.especie(B.especie("Blue Dragonborn")), "Dracónido (Blue)");
});

test("lo que no conoce, o ya está en español, se queda igual", () => {
  assert.equal(B.clase("Blood Hunter"), "Blood Hunter");
  assert.equal(B.clase("Guerrero"), "Guerrero");
  assert.equal(B.especie("constructor"), "constructor");
  assert.equal(B.especie(null), "");
});

test("las doce clases de la SRD tienen el nombre del creador de personajes", () => {
  for (const en of ["barbarian", "bard", "warlock", "cleric", "druid", "ranger", "fighter", "sorcerer", "wizard", "monk", "paladin", "rogue"]) {
    assert.ok(html.includes(`"${B.clase(en)}":{hd:`), en);
  }
});

test("los rasgos físicos de la hoja sirven para el retrato", () => {
  assert.equal(B.aspecto({ gender: "Female", hair: "Red", eyes: "Green", appearance: "Scar on  the brow" }), "Female, pelo: Red, ojos: Green, Scar on the brow");
  assert.equal(B.aspecto({ hair: "None", skin: "Blue scales" }), "piel: Blue scales");
  assert.equal(B.aspecto({}), "");
  assert.ok(B.aspecto({ appearance: "x".repeat(900) }).length <= 400);
});

test("un personaje importado antes se repasa una sola vez", () => {
  const p = { race: "Human", cls: "Fighter", bg: "" };
  const r = B.repasar(p);
  assert.deepEqual(r, { race: "Humano", cls: "Guerrero" });
  assert.equal(B.repasar({ ...p, ...r }), null);
  assert.equal(B.repasar({ race: "Elfo", cls: "Mago" }), null);
  assert.equal(B.repasar(null), null);
});

test("la figura 3D se ofrece aunque falte la imagen, y Editar lleva al formulario", () => {
  assert.ok(!html.includes("FGB.meshy()&&p.body"));
  assert.ok(html.includes("function pcVer("));
});

test("la especie ya traducida no se vuelve a traducir, aunque lleve dentro una palabra inglesa", () => {
  // «Elfo oscuro (drow)» crecía en cada repintado del panel
  const T = [...readFileSync(new URL("../beyond.js", import.meta.url), "utf8").match(/var ESPECIES = \{[^}]*\}/)[0].matchAll(/: "([^"]+)"/g)].map((m) => m[1]);
  assert.ok(T.includes("Elfo oscuro (drow)") && T.length > 15);
  for (const x of T) { assert.equal(B.especie(x), x); assert.equal(B.repasar({ race: x }), null, x); }
  assert.equal(B.especie("Dark Elf"), "Elfo oscuro (drow)");
});

test("la que ya se había repetido se arregla sola, y una variante de verdad conserva su apellido", () => {
  const D = "Elfo oscuro (drow)";
  for (const n of [1, 2, 4, 30]) assert.deepEqual(B.repasar({ race: D + " (" + Array(n).fill("Elfo oscuro").join(" ") + ")" }), { race: D });
  assert.equal(B.especie(D + " (Elfo oscuro Elfo osc"), D, "cortada a 60 letras al importar");
  const v = B.especie("Drow Noble");
  assert.equal(v, D + " (Noble)"); assert.equal(B.especie(v), v); assert.equal(B.repasar({ race: v }), null);
});

test("de un PDF sin campos la IA saca también el trasfondo, el aspecto y la historia", () => {
  const q = html.match(/var IMPQ="(.*)";/)[1];
  for (const k of ["trasfondo", "aspecto", "historia"]) { assert.ok(q.includes(`\\"${k}\\":`), k); assert.ok(html.includes(`str(j.${k},`), k); }
});
