/* Pruebas de vivo.js: lo que el máster enseña en los móviles. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import "../vivo.js";
const V = globalThis.VIVO;

test("lo enseñado conserva los saltos de línea, recorta y quita caracteres de control", () => {
  const v = V.vista({ id: "abc1", t: " La\ncarta ", s: "PNJ", x: "Uno\r\nDos\u0007\n\n\n\nTres", img: "" });
  assert.deepEqual(v, { id: "abc1", t: "La carta", s: "PNJ", x: "Uno\nDos\n\nTres", img: "" });
  assert.equal(V.vista({ id: "a", t: "x".repeat(500), x: "y".repeat(9000) }).x.length, V.MAX.texto);
});

test("sin nada que enseñar o con un identificador raro no hay vista", () => {
  for (const o of [null, 5, [], {}, { id: "a" }, { id: "../x", t: "Hola" }, { t: "Hola" }]) assert.equal(V.vista(o), null);
});

test("la imagen es de la propia app o un dato de imagen; lo demás se descarta", () => {
  const con = (img) => V.vista({ id: "a", t: "T", img }).img;
  assert.equal(con("img/pnj/ordul.webp"), "img/pnj/ordul.webp");
  assert.equal(con("data:image/jpeg;base64,AAAA"), "data:image/jpeg;base64,AAAA");
  for (const m of ["https://malo.test/a.png", "img/../x.png", "javascript:alert(1)", "data:text/html;base64,AAAA", "data:image/svg+xml;base64,AAAA", 7]) assert.equal(con(m), "");
});

test("la página carga vivo.js y el texto del diálogo habla de los móviles", () => {
  const h = readFileSync(new URL("../index.html", import.meta.url), "utf8");
  assert.match(h, /<script src="vivo\.js\?v=\d+"><\/script>/);
  assert.match(h, /id="ho-para"/);
});

test("una tirada pedida se limpia: modificador, CD y modo dentro de lo posible", () => {
  assert.deepEqual(V.prueba({ id: "p1", j: "a1", que: "Percepción", why: "ver la trampa", m: 3, cd: 13, ver: true, modo: "adv" }), { id: "p1", j: "a1", que: "Percepción", why: "ver la trampa", m: 3, cd: 13, ver: true, modo: "adv" });
  assert.deepEqual(V.prueba({ id: "p1", j: "a1", que: "Sigilo <b>", m: "x", cd: 900, modo: "otro" }), { id: "p1", j: "a1", que: "Sigilo b", why: "", m: 0, cd: 99, ver: false, modo: "n" });
  assert.equal(V.prueba({ id: "p1", j: "a1", que: "Sigilo", cd: "" }).cd, null);
  for (const o of [null, { id: "p1", que: "Sigilo" }, { id: "p1", j: "a", que: "" }, { id: "?", j: "a", que: "Sigilo" }]) assert.equal(V.prueba(o), null);
});

test("el desenlace compara con la CD y se calla si no la hay", () => {
  assert.equal(V.logra(13, 13), true);
  assert.equal(V.logra(12, 13), false);
  assert.equal(V.logra(12, null), null);
  assert.equal(V.grupo([{ tot: 15, cd: 13 }, { tot: 4, cd: 13 }, { tot: null, cd: 13 }]), "1 de 3 lo consigue. Falta 1 por tirar.");
  assert.equal(V.grupo([{ tot: 15, cd: 13 }, { tot: 14, cd: 13 }]), "2 de 2 lo consiguen.");
  assert.equal(V.grupo([{ tot: 15, cd: null }, { tot: 14, cd: null }]), "");
});

test("la apertura de sesión se queda con pocas frases enteras", () => {
  const t = "El grupo llegó a Valdehierro. Brenna abrió la cripta: olía a sal. ¿Quién tocó la campana? Nadie lo supo... Odo encendió una vela. Se fueron a dormir.";
  assert.deepEqual(V.frases(t, 4), ["El grupo llegó a Valdehierro.", "Brenna abrió la cripta: olía a sal.", "¿Quién tocó la campana?", "Nadie lo supo..."]);
  assert.deepEqual(V.frases("Sin punto final", 4), ["Sin punto final"]);
  assert.deepEqual(V.frases("- Primero.\n- Después, «¡Corred!», gritó Sira. Fin.", 4), ["Primero.", "Después, «¡Corred!», gritó Sira.", "Fin."]);
  assert.deepEqual(V.frases("El Dr. Vane pagó 1.200 po. Se marchó.", 4), ["El Dr. Vane pagó 1.200 po.", "Se marchó."]);
  assert.equal(V.frases("a".repeat(900), 4)[0].length, 320);
  for (const x of [null, "", "   ", 3]) assert.deepEqual(V.frases(x, 4), []);
});

test("una apertura lleva su marca y lo demás no", () => {
  assert.equal(V.vista({ id: "a1", t: "x", k: "rec" }).k, "rec");
  assert.equal("k" in V.vista({ id: "a1", t: "x", k: "otra" }), false);
});

test("las reacciones: solo las de la lista, y cada una se enseña una vez", () => {
  assert.ok(V.REAC.length >= 5 && V.REAC.every((r) => /^[a-z]+$/.test(r[0]) && r[1] && r[2]));
  assert.equal(V.reac("risa")[1], "😂");
  for (const x of ["nada", null, 3, "constructor"]) assert.equal(V.reac(x), null);
  const uno = V.nuevas([], [{ j: "a", k: "risa", t: 5 }, { j: "b", k: "mala", t: 6 }]);
  assert.deepEqual(uno.L.map((r) => r.j), ["a"]);
  assert.deepEqual(V.nuevas(uno.vistas, [{ j: "a", k: "risa", t: 5 }]).L, []);
  assert.equal(V.nuevas(uno.vistas, [{ j: "a", k: "risa", t: 9 }]).L.length, 1);
  assert.deepEqual(V.nuevas([], null), { L: [], vistas: [] });
});
