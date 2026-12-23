import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";

const raiz = new URL("../", import.meta.url);
const h = readFileSync(new URL("manual.html", raiz), "utf8");
const app = readFileSync(new URL("index.html", raiz), "utf8");

test("el sobre de ensayo es el mismo que el de la invitación: foto, lacre y carta en papel", () => {
  for (const f of ["img/app/sobre.jpg", "img/app/lacre.webp", "img/app/papel.jpg"]) {
    assert.ok(h.includes(f), f);
    assert.ok(existsSync(new URL(f, raiz)), f);
  }
  assert.ok(!/<button[^>]*id="seal"[^>]*>C<\/button>/.test(h), "ya no hay sello con una letra");
});

test("explica la carta: portada, fecha, lugar, mensaje y «Añadir al calendario»", () => {
  const entrar = h.slice(h.indexOf('<section id="entrar">'), h.indexOf('<section id="pestanas">'));
  for (const t of ["portada de la historia", "Añadir al calendario", "Reducir movimiento"]) assert.ok(entrar.includes(t), t);
});

test("las pestañas de ensayo son las mismas que las del móvil", () => {
  const nombres = [...app.matchAll(/psTabB\("[a-z]+","([^"]+)"/g)].map((m) => m[1]);
  assert.equal(nombres.length, 6);
  const demo = h.slice(h.indexOf('id="tabs"'), h.indexOf("</div>", h.indexOf('id="tabs"')));
  for (const n of nombres) assert.ok(demo.includes(">" + n + "</button>"), n);
  assert.ok(h.includes("Una vez dentro hay cinco"));
  assert.ok(h.includes('id="p-pj"'));
  assert.ok(h.includes("barra de abajo"));
});

test("cuenta cómo llegan los cambios y qué hacer si algo no aparece", () => {
  for (const t of ["Hay una versión nueva", "www.cronicasdnd.com", "Me han invitado", "se publica sola", "Publicar cambios"]) assert.ok(h.includes(t), t);
});

test("dice dónde está el código de la mesa", () => {
  assert.ok(h.includes("salen en la carta y al pie de la pestaña «La mesa»"));
});
