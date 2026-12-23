import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import "../aspecto.js";
const A = globalThis.ASPECTO;
const m = (n, look, extra) => { const x = [n, 12, 10, 1, "1/4", 3, "1d6", 1, "un golpe", null, look || "", "SRD 5.2.1", "", ""]; if (extra) x[14] = extra; return x; };
const SRD = JSON.parse(readFileSync(new URL("../data/srd-monstruos.json", import.meta.url))).m;

test("cada criatura tiene su forma: ni la escoba es un monstruo ni el guardia tiene cuernos", () => {
  const f = (n, l) => A.ficha(m(n, l), SRD).f;
  for (const n of ["Guardia", "Espía", "Matón", "Bandido", "Artista", "Capitán bandido"]) assert.equal(f(n), "persona", n);
  assert.equal(f("Escoba animada"), "objeto");
  assert.equal(f("Alfombra asfixiante"), "objeto");
  assert.equal(f("Mímico"), "objeto");
  assert.equal(f("Cieno gris"), "masa");
  assert.equal(f("Enjambre de ratas"), "enjambre");
  assert.equal(f("Turba de vecinos escocidos", "Piña de paisanos armados con cucharones"), "grupo");
  assert.equal(f("Sapo gigante"), "bestia");
  assert.equal(f("Ladilla gigante"), "bestia");
  assert.equal(f("Sátiro borracho"), "humanoide");
  assert.equal(f("Bicho inventado"), "criatura");
});

test("una criatura del bestiario que no está en la tabla usa su nombre inglés, su tamaño y su tipo", () => {
  const x = A.ficha(m("Oso polar"), SRD);
  assert.equal(x.f, "bestia");
  assert.match(x.t, /polar bear/i);
  assert.ok(SRD.every((r) => A.FORMAS.includes(A.ficha(m(r[0]), SRD).f)));
});

test("el encargo empieza por lo que se ve, pide la anatomía de su forma y prohíbe letras", () => {
  const g = A.encargo(m("Guardia"), SRD, true);
  assert.ok(g.startsWith("Subject: ") && /human/i.test(g) && /no horns/i.test(g) && /2:3/.test(g));
  assert.ok(/no letters/i.test(g) && /fully dressed/i.test(g));
  const e = A.encargo(m("Escoba animada"), SRD, true);
  assert.ok(/broom/i.test(e) && /no arms, no legs/i.test(e) && !/head to boots/i.test(e));
  assert.ok(/not humanoid/i.test(A.encargo(m("Sapo gigante"), SRD, true)));
  const r = A.encargo(m("Guardia"), SRD, false);
  assert.ok(/portrait/i.test(r) && /square/i.test(r) && !/2:3/.test(r));
});

test("lo que redacta la IA manda mientras no cambien el nombre ni el aspecto", () => {
  const v = m("Guardia", "Alguacil de la alcaldesa Virtudes, con lanza");
  const ia = A.sello(v, { f: "persona", t: "a stocky middle-aged human guard with a spear" });
  const con = m("Guardia", "Alguacil de la alcaldesa Virtudes, con lanza", ia);
  assert.ok(A.vale(con) && !A.vale(v));
  const t = A.encargo(con, SRD, true);
  assert.ok(t.includes("stocky middle-aged") && !t.includes("Virtudes"));
  const otra = m("Guardia", "Ahora con hacha", ia);
  assert.ok(!A.vale(otra) && !A.encargo(otra, SRD, true).includes("stocky"));
});

test("sin IA, el aspecto en español entra como detalle que no se escribe", () => {
  const t = A.encargo(m("Bicho inventado", "Azul y con seis patas"), SRD, true);
  assert.ok(/Azul y con seis patas/.test(t) && /never written/i.test(t));
});

test("la petición pide solo lo visible y la lectura descarta lo que no vale", () => {
  const L = [m("Guardia", "Alguacil"), m("Mímico", "")], p = A.peticion(L);
  assert.ok(p.includes("1. Guardia") && p.includes("2. Mímico") && /JSON/.test(p) && /nombres propios/.test(p) && /desnud/.test(p));
  const r = A.leer({ criaturas: [{ n: 1, forma: "persona", ingles: "\"a guard\"\nwith a spear", espanol: "x" }, { n: 2, forma: "rara", ingles: "a chest", espanol: "Un cofre con dientes." }, { n: 9, ingles: "z" }, { n: 1, ingles: "otra" }] }, L, SRD);
  assert.equal(r.length, 2);
  assert.deepEqual([r[0].i, r[0].f, r[0].t], [0, "persona", "a guard with a spear"]);
  assert.equal(r[1].f, "objeto", "una forma que no existe se sustituye por la suya");
  assert.equal(r[1].es, "Un cofre con dientes.");
  assert.deepEqual(A.leer(null, L, SRD), []);
  assert.deepEqual(A.leer({ criaturas: [{ n: 1, ingles: 7 }] }, L, SRD), []);
});

test("poner no toca la fila original, rellena huecos y solo escribe la descripción si estaba vacía", () => {
  const v = m("Mímico", "").slice(0, 11), n = A.poner(v, { f: "objeto", t: "a chest", es: "Un cofre con dientes." });
  assert.equal(v.length, 11);
  assert.equal(n[10], "Un cofre con dientes.");
  assert.ok(n[11] === "" && n[12] === "" && n[13] === "" && A.vale(n));
  assert.equal(A.poner(m("Guardia", "Alguacil"), { f: "persona", t: "a guard", es: "otra" })[10], "Alguacil");
});

test("sujeto saca del encargo lo que describe a la criatura, también si se ha cambiado a mano", () => {
  assert.equal(A.sujeto(A.encargo(m("X", "", A.sello(m("X", ""), { f: "criatura", t: "a blue thing" })), SRD, false)), "a blue thing");
  assert.equal(A.sujeto("a red dragon"), "a red dragon");
});

test("la página usa el módulo en todas las imágenes de criaturas", () => {
  const h = readFileSync(new URL("../index.html", import.meta.url), "utf8");
  assert.ok(/aspecto\.js\?v=1/.test(h) && h.includes('id="mon-redo"') && h.includes("ASP.peticion(") && h.includes("ASP.leer("));
  assert.ok(h.includes('h:["mon-all","mon-redo","mon-stop"]'), "«Rehacer» va arriba, con los demás botones de la lista");
  assert.ok(!h.includes("GENSTYLE") && !h.includes("a fantasy monster"));
});
