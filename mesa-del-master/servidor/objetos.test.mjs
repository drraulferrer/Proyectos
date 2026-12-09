import { test } from "node:test";
import assert from "node:assert/strict";
import "../objetos.js";

const O = globalThis.OBJETOS;

test("limpiar deja un objeto con sus campos y valores válidos", () => {
  const o = O.limpia({ id: "x1", n: "  Espada de la marea ", k: "arma", r: "rara", sint: 1, q: "Ataque +1; el agua no la oxida", a: "hoja verdosa", d: "en la cripta", libro: "Guía del DM", pic: "p1", raro: "<b>" });
  assert.deepEqual(o, { id: "x1", n: "Espada de la marea", k: "arma", r: "rara", sint: true, q: "Ataque +1; el agua no la oxida", a: "hoja verdosa", d: "en la cripta", libro: "Guía del DM", pic: "p1" });
  assert.equal(O.limpia({ n: "Cosa", k: "nave espacial", r: "épica rarísima" }).k, "otro");
  assert.equal(O.limpia({ n: "Cosa", r: "épica rarísima" }).r, "");
  assert.equal(O.limpia({ n: "" }), null);
  assert.equal(O.limpia(null), null);
  assert.equal(O.limpia({ n: "x".repeat(200) }).n.length, 80);
});

test("leer la respuesta de la IA: tipos y rarezas en cualquier forma, manual y sin repetidos", () => {
  const L = O.leer({ objetos: [
    { nombre: "Espada de la marea", tipo: "Arma", rareza: "Rara", sintonizacion: "sí", que: "Ataque +1", aspecto: "hoja verde", donde: "la cripta", manual: "Guía del Dungeon Master" },
    { nombre: "Anillo del faro", tipo: "anillo mágico", rareza: "poco común", sintonizacion: false, manual: "propio" },
    { nombre: "espada de la marea", tipo: "arma" },
    "Poción de respirar bajo el agua",
    { tipo: "arma" },
  ] }, ["Anillo del faro"]);
  assert.deepEqual(L.map((o) => o.n), ["Espada de la marea", "Poción de respirar bajo el agua"]);
  assert.equal(L[0].k, "arma"); assert.equal(L[0].r, "rara"); assert.equal(L[0].sint, true); assert.equal(L[0].libro, "Guía del Dungeon Master");
  assert.equal(L[1].k, "pocion");
  assert.deepEqual(O.leer(null), []);
});

test("el encargo a la IA pide los objetos de la historia con los manuales aceptados", () => {
  const t = O.encargo({ titulo: "La marea negra", texto: "Un faro y una cripta.", libros: "OBJETOS MÁGICOS DE ESTA PARTIDA: solo los de la SRD 5.2.1.", ya: ["Anillo del faro"], nivel: 3 });
  assert.match(t, /JSON/);
  assert.match(t, /SRD 5\.2\.1/);
  assert.match(t, /Anillo del faro/);
  assert.match(t, /nivel 3/);
  assert.match(t, /La marea negra/);
});

test("el prompt de imagen pinta el objeto solo, sin texto, con su aspecto", () => {
  const p = O.prompt({ n: "Espada de la marea", k: "arma", a: "hoja verdosa con conchas incrustadas" });
  assert.match(p, /no text/i);
  assert.ok(p.endsWith("Espada de la marea, a weapon, hoja verdosa con conchas incrustadas"));
  assert.ok(O.prompt({ n: "Anillo" }).endsWith("Anillo, a magic item"));
  assert.ok(O.prompt({ n: "Anillo" }, "a silver ring shaped like a lighthouse").endsWith("a silver ring shaped like a lighthouse"));
});

test("la línea de detalle junta tipo, rareza, sintonización y manual", () => {
  assert.equal(O.linea({ n: "x", k: "anillo", r: "rara", sint: true, libro: "Guía del DM" }), "Anillo · rara · requiere sintonización · Guía del DM");
  assert.equal(O.linea({ n: "x", k: "otro", libro: "propio" }), "Objeto · Propio");
  assert.equal(O.linea({ n: "x" }), "Objeto");
});

test("al botín va el nombre, la rareza y lo que hace", () => {
  assert.equal(O.alBotin({ n: "Espada de la marea", r: "rara", q: "Ataque +1" }), "Espada de la marea (rara): Ataque +1");
  assert.equal(O.alBotin({ n: "Llave" }), "Llave");
});
