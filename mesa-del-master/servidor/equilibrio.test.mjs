/* Equilibrio del grupo (equilibrio.js): papeles, habilidades cubiertas, repeticiones y qué clase conviene. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";
import "../hoja.js";
import "../ficha.js";
import "../progresion.js";
import "../dotacion.js";
import "../guia.js";
import "../equilibrio.js";
const E = globalThis.EQUILIBRIO, G = globalThis.GUIA;
const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");
const SKL = vm.runInNewContext(/var SKL=(\[\[.*?\]\]);/.exec(html)[1]);
const trozo = html.slice(html.indexOf("var CC_SP={"), html.indexOf("function ccM(v)"));
const caja = { SKL, ccM: (v) => Math.floor((v - 10) / 2) };
vm.runInNewContext(trozo + ";T={cl:CC_CL,sp:CC_SP,bg:CC_BG}", caja);
const T = caja.T, HAB = SKL.map((x) => x[0]), CL = Object.keys(T.cl);
const de = (...L) => L.map((c, i) => ({ nombre: "P" + (i + 1), clase: c }));
const papel = (A, k) => A.papeles.find((p) => p.k === k);

test("cada clase de la SRD tiene papeles y los nombres de habilidades son los de la app", () => {
  CL.forEach((c) => assert.ok(E.papelesDe({ clase: c }).length >= 2, c));
  assert.equal(E.analiza(de("Mago"), HAB).hab.length, 18);
});

test("reconoce la clase con subclase, multiclase, femenino o dentro de un texto", () => {
  assert.deepEqual(E.clasesDe("Clérigo (Dominio de la vida)"), ["Clérigo"]);
  assert.deepEqual(E.clasesDe("Guerrera 3 / Maga 2"), ["Guerrero", "Mago"]);
  assert.deepEqual(E.clasesDe("Elfo, Pícaro, nivel 3"), ["Pícaro"]);
  assert.deepEqual(E.clasesDe("Cazadragones"), []);
});

test("el grupo clásico cubre lo básico y no repite", () => {
  const A = E.analiza(de("Clérigo", "Guerrero", "Pícaro", "Mago"), HAB);
  assert.deepEqual(A.faltan, []);
  assert.deepEqual(A.repes, []);
  assert.equal(A.ok, true);
});

test("avisa de lo que falta y de la clase repetida, con quién la lleva", () => {
  const A = E.analiza(de("Guerrero", "Guerrero", "Bárbaro"), HAB);
  assert.equal(A.ok, false);
  assert.deepEqual(A.repes, [{ clase: "Guerrero", quien: ["P1", "P2"] }]);
  assert.ok(A.faltan.includes("Curación") && A.faltan.includes("Exploración"));
});

test("el mismo personaje no cuenta dos veces aunque esté en el grupo y en la ficha enviada", () => {
  const A = E.analiza([{ nombre: "Nyx", clase: "Mago" }, { nombre: " nyx ", clase: "Mago" }], HAB);
  assert.equal(A.n, 1);
  assert.deepEqual(A.repes, []);
});

test("si se conocen sus habilidades y conjuros, mandan sobre la clase", () => {
  const p = { nombre: "Ana", clase: "Pícaro", hab: [["Atletismo", 2], ["Percepción", 3]] };
  assert.deepEqual(papel(E.analiza([p], HAB), "explora").quien, [], "sin Sigilo no explora");
  const b = (conj) => papel(E.analiza([{ nombre: "Bo", clase: "Bardo", conj }], HAB), "cura").quien.length;
  assert.equal(b(["Burla dañina"]), 0);
  assert.equal(b(["Palabra de curación"]), 1);
  assert.equal(papel(E.analiza([{ nombre: "Pa", clase: "Paladín", conj: ["Bendición"] }], HAB), "cura").quien.length, 1, "imponer las manos");
});

test("cada habilidad dice quién la tiene, primero quien mejor la hace, y quién va sin ficha", () => {
  const A = E.analiza([{ nombre: "A", clase: "Pícaro", hab: [["Sigilo", 5]] }, { nombre: "B", clase: "Monje", hab: [["Sigilo", 7]] }, { nombre: "C", clase: "Mago" }], HAB);
  assert.deepEqual(A.hab.find((h) => h.n === "Sigilo").quien.map((q) => q.nombre), ["B", "A"]);
  assert.deepEqual(A.hab.find((h) => h.n === "Religión").quien, []);
  assert.deepEqual(A.sinHab, ["C"]);
});

test("para completar un grupo propone clases que tapan los huecos y no repiten", () => {
  const r = E.completa(de("Guerrero", "Pícaro"), 2, T.cl, HAB);
  assert.equal(r.length, 3);
  r.forEach((x) => {
    assert.equal(new Set(x).size, 2);
    assert.ok(!x.includes("Guerrero") && !x.includes("Pícaro"));
    assert.deepEqual(E.analiza(de("Guerrero", "Pícaro", ...x), HAB).faltan, [], x.join());
  });
  assert.deepEqual(E.completa(de("Mago"), 0, T.cl, HAB), []);
});

test("a la IA no se le ofrecen las clases ocupadas, salvo que el jugador la pida o no quede otra", () => {
  const M = de("Guerrero", "Mago");
  assert.ok(!E.libres(CL, M, {}).includes("Guerrero"));
  assert.ok(E.libres(CL, M, { idea: "Quiero ser una maga del hielo" }).includes("Mago"));
  assert.ok(E.libres(CL, de("Guerrero", "Bárbaro", "Pícaro", "Monje"), { magia: "nada" }).includes("Guerrero"));
  assert.equal(E.libres(CL, de(...CL), {}).length, CL.length);
});

test("la propuesta sin IA evita la clase repetida y respeta lo que pide el jugador", () => {
  const pide = (r, ...g) => G.propone(r, 1, T, 0, [], E.puntos(de(...g), CL)).clase;
  assert.equal(pide({ papel: "golpear" }), "Guerrero", "sin grupo, como siempre");
  const c = pide({ papel: "golpear" }, "Guerrero", "Pícaro", "Mago");
  assert.ok(["Paladín", "Bárbaro", "Monje"].includes(c), c);
  assert.ok(["Clérigo", "Druida"].includes(pide({}, "Guerrero", "Pícaro", "Mago")), "sin respuestas, tapa el hueco");
  assert.ok(["Guerrero", "Bárbaro", "Monje", "Pícaro"].includes(pide({ magia: "nada" }, "Guerrero", "Bárbaro", "Pícaro", "Monje")));
});

test("la ficha propuesta coge las habilidades que nadie tiene, sin perder la que define lo que pide", () => {
  const o = { clase: "Pícaro", especie: "Enano", trasfondo: "Acólito", nombre: "X", papel: "sigilo" };
  const f = G.ficha({ ...o, faltan: ["Investigación", "Intimidación"] }, 1, T);
  assert.ok(["Sigilo", "Investigación", "Intimidación"].every((x) => f.sk.includes(x)), f.sk.join());
  assert.equal(f.sk.length, G.ficha(o, 1, T).sk.length);
});

test("el encargo a la IA dice qué falta y qué clases están ocupadas", () => {
  const t = G.encargo({}, { nivel: 1, clases: CL, equilibrio: E.encargo(de("Guerrero", "Mago"), HAB) });
  assert.match(t, /EQUILIBRIO DEL GRUPO.*Curación/s);
  assert.match(t, /Guerrero, Mago/);
  assert.equal(E.encargo([], HAB), "");
});

test("la página carga el módulo y enseña el visor en «Jugadores»", () => {
  assert.match(html, /<script src="equilibrio\.js\?v=\d+"><\/script>/);
  assert.match(html, /id="sj-eq"/);
});

test("lo que falta al grupo no saca al jugador de lo que quiere hacer", () => {
  const suma = E.puntos(de("Guerrero", "Guerrero", "Hechicero"), CL);
  G.PREGUNTAS[0].ops.forEach(([papel]) => {
    const c = G.propone({ papel }, 3, T, 0, [], suma).clase;
    const sin = new Set([0, 1, 2, 3, 4, 5].map((v) => G.propone({ papel }, 3, T, v, []).clase));
    assert.ok(sin.has(c), papel + " → " + c);
  });
  assert.equal(G.propone({ papel: "golpear" }, 3, T, 0, [], suma).clase, "Paladín");
});

test("con los nombres de una especie agotados, coge otro libre", () => {
  const usados = [];
  for (let i = 0; i < 8; i++) usados.push(G.propone({ especie: "enano" }, 1, T, 0, usados).nombre);
  assert.equal(new Set(usados).size, 8);
});

test("las habilidades que sostienen un papel básico se cubren antes que las demás", () => {
  const F = E.huecosHab([{ nombre: "A", clase: "Guerrero", hab: [["Percepción", 3]] }], HAB);
  assert.deepEqual(F.slice(0, 3), ["Sigilo", "Persuasión", "Investigación"]);
  assert.equal(F.length, 17);
  assert.ok(G.ficha({ clase: "Monje", especie: "Enano", trasfondo: "Acólito", nombre: "X", papel: "golpear", faltan: F }, 3, T).sk.includes("Sigilo"));
});

test("dice si el nombre ya lo lleva otro personaje", () => {
  assert.equal(E.nombreRepetido(de("Mago"), " p1 "), true);
  assert.equal(E.nombreRepetido(de("Mago"), "Nyx"), false);
});
