import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import "../equilibrio.js";
import "../visor-grupo.js";
const E = globalThis.EQUILIBRIO, V = globalThis.VISORGRUPO;
const HAB = ["Atletismo", "Sigilo", "Medicina"];
const M = [{ nombre: "Kaelen", clase: "Guerrero", hab: [["Atletismo", 5]] }, { nombre: "Nyx", clase: "Clérigo", hab: [["Medicina", 4], ["Atletismo", -1]] }];
const A = E.analiza(M, HAB);
const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");

test("el sector empieza arriba y su radio depende del nivel", () => {
  assert.equal(V.sector(0, 4, 2), "M190,150L119.3,79.3A100,100 0 0 1 260.7,79.3Z");
  assert.equal(V.sector(0, 4, 1), "M190,150L154.6,114.6A50,50 0 0 1 225.4,114.6Z");
});
test("la rueda dibuja un sector por papel cubierto, y los del personaje resaltado solo si lo hay", () => {
  const n = (h, c) => (h.match(new RegExp('<path class="' + c + '"', "g")) || []).length;
  const cubiertos = A.papeles.filter((p) => p.quien.length).length, deKaelen = A.papeles.filter((p) => p.quien.some((q) => q.nombre === "Kaelen")).length;
  assert.equal(n(V.rueda(A), "vg-g"), cubiertos);
  assert.equal(n(V.rueda(A), "vg-s"), 0);
  assert.equal(n(V.rueda(A, "Kaelen"), "vg-s"), deKaelen);
  assert.match(V.rueda(A, "Nyx"), /class="s">Nyx</);
});
test("la rueda escribe lo básico que falta y se puede leer sin verla", () => {
  const r = V.rueda(A);
  assert.match(r, />falta</);
  assert.match(r, /aria-label="[^"]*Curación: Nyx/);
  assert.match(r, /Exploración: nadie/);
});
test("la matriz tiene una columna por personaje y dice quién está resaltado", () => {
  const t = V.matriz(M, A, "Nyx");
  assert.equal((t.match(/data-eq-sel=/g) || []).length, 2);
  assert.match(t, /data-eq-sel="Nyx" aria-pressed="true"/);
  assert.match(t, /colspan="2">Nadie/);
  assert.match(t, /En parte<\/span>/);
});
test("la barra es el mejor bono, con mínimo visible y sin salirse", () => {
  const h = V.habilidades(A, "Nyx");
  assert.match(h, /width:50%/);
  assert.match(h, /left:4%/);
  assert.match(h, /Kaelen \+5, Nyx −1/);
  assert.match(h, /class="no">Nadie/);
  assert.match(V.habilidades({ hab: [{ n: "X", quien: [{ nombre: "a", m: 17 }] }] }), /width:100%/);
});
test("los nombres no pueden meter HTML", () => {
  const malo = [{ nombre: '"><img src=x>', clase: "Mago", hab: [["Sigilo", 1]], pic: '" onerror="x' }], B = E.analiza(malo, HAB), n = malo[0].nombre;
  const todo = V.rueda(B, n) + V.matriz(malo, B, n) + V.habilidades(B, n);
  assert.ok(!todo.includes("<img src=x"));
  assert.ok(!todo.includes('" onerror'));
});
test("la página carga los dibujos y los usa en el visor", () => {
  assert.match(html, /<script src="visor-grupo\.js\?v=\d+"><\/script>/);
  assert.match(html, /VG\.rueda\(/);
});
test("las barras de una misma fila empiezan a la misma altura aunque los nombres ocupen más líneas", () => {
  assert.match(html, /\.vg-h li\{[^}]*align-content:start/);
});
