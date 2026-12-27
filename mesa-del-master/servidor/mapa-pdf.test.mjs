/* El mapa en PDF a escala real (mapa-pdf.js): una pulgada por casilla, hojas que cubren el mapa y un fichero bien formado. */
import { test } from "node:test";
import assert from "node:assert/strict";
import "../pdfbase.js";
import "../mapa-pdf.js";

const Q = globalThis.MAPAPDF, latin = (b) => Buffer.from(b).toString("latin1");
const JPG = "\xff\xd8\xff\xe0 mapa \x00\x80\xff\xd9";
const D = { nombre: "Cripta de la Ñ", cols: 30, filas: 20, papel: "a4", rejilla: true, muros: [[7, 3, 0, 2], [2, 2, 1, 3], [1, 1, 1, 1]], salas: [{ n: 1, x: 1, y: 1, w: 4, h: 4 }], foto: () => ({ w: 700, h: 1000, b: JPG }) };

test("las hojas cubren todas las casillas una sola vez", () => {
  for (const [c, f] of [[30, 20], [20, 15], [40, 28], [7, 10], [1, 1], [71, 3]]) for (const p of ["a4", "carta"]) {
    const R = Q.hojas(c, f, p), V = {};
    for (const h of R.L) for (let y = h.y; y < h.y + h.h; y++) for (let x = h.x; x < h.x + h.w; x++) V[x + "," + y] = (V[x + "," + y] || 0) + 1;
    assert.equal(Object.keys(V).length, c * f); assert.ok(Object.values(V).every((n) => n === 1));
    assert.equal(new Set(R.L.map((h) => h.n)).size, R.L.length);
    assert.ok(R.nx * 72 <= R.ancho - 72 + .01 && R.ny * 72 <= R.alto - 72 + .01, "deja media pulgada de margen por lado");
  }
});

test("se elige la orientación que gasta menos papel", () => {
  assert.equal(Q.hojas(10, 7, "a4").apaisado, true); assert.equal(Q.hojas(10, 7, "a4").L.length, 1);
  assert.equal(Q.hojas(7, 10, "a4").apaisado, false);
  assert.equal(Q.hojas(30, 20, "a4").L.length, 9);
});

test("las hojas vacías no se imprimen y un papel desconocido es A4", () => {
  const R = Q.hojas(14, 10, "sobre", (h) => h.x >= 7);
  assert.equal(R.papel, "a4"); assert.deepEqual(R.L.map((h) => h.n), ["A1"]);
});

test("el PDF tiene la página de montaje más las hojas, y cada objeto donde dice el índice", () => {
  const b = Q.crea(D), s = latin(b);
  assert.ok(s.startsWith("%PDF-1.7") && s.endsWith("%%EOF\n"));
  assert.match(s, /\/Type \/Pages \/Count 10 /);
  const xref = +/startxref\n(\d+)/.exec(s)[1], filas = s.slice(xref).match(/\d{10} 00000 n/g);
  assert.ok(s.slice(xref).startsWith("xref"));
  filas.forEach((f, i) => assert.ok(s.slice(+f.slice(0, 10)).startsWith(i + 1 + " 0 obj"), "objeto " + (i + 1)));
  assert.equal(s.split("/Subtype /Image").length - 1, 10);
  assert.ok(s.includes("/Length " + JPG.length + " >>\nstream\n" + JPG + "\nendstream"), "el JPEG va byte a byte");
});

test("una hoja entera mide 504 × 720 puntos: una pulgada por casilla", () => {
  const s = latin(Q.crea({ ...D, cols: 7, filas: 10, muros: [], salas: [] }));
  assert.ok(s.includes("q 504 0 0 720 "));
});

test("la puerta que cae en el corte sale en las dos hojas; los muros finos, solo si no hay dibujo", () => {
  const s = (d) => latin(Q.crea({ ...D, cols: 14, filas: 10, salas: [], ...d }));
  const cuenta = (t) => t.split(" 0.55 g ").length + t.split("\n0.55 g ").length - 2;
  assert.equal(cuenta(s({ muros: [[7, 3, 0, 2]] })), 2); assert.equal(cuenta(s({ muros: [[3, 3, 0, 2]] })), 1);
  assert.ok(!s({ muros: [[3, 3, 0, 1]] }).includes("\n0 G 5 w")); assert.ok(s({ muros: [[3, 3, 0, 1]], foto: null }).includes("0 G 5 w"));
});

test("un mapa enorme se rechaza en vez de gastar cientos de hojas, y el fichero lleva un nombre sencillo", () => {
  assert.throws(() => Q.crea({ ...D, cols: 200, filas: 200 }), /hojas/);
  assert.equal(Q.nombre("Cripta de la Ñ"), "Cripta-de-la-N-a-escala.pdf"); assert.equal(Q.nombre("¿?"), "Mapa-a-escala.pdf");
});
