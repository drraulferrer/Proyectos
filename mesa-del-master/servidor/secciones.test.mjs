import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import "../secciones.js";

const X = globalThis.SECCIONES;
const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");

test("Personajes se reparte en cuatro páginas y crear con ayuda cuelga de la primera", () => {
  assert.deepEqual(X.menu("personajes").map((x) => x[1]), ["Personajes", "Descansos", "Repartir entre historias", "Figuras 3D"]);
  assert.equal(X.entrada("personajes", "ayuda"), "lista");
  assert.equal(X.entrada("personajes", "desc"), "desc");
});

test("una página desconocida lleva a la primera de su sección", () => {
  assert.equal(X.pagina("personajes", "nada"), "lista");
  assert.equal(X.pagina("ajustes", "constructor"), "cuenta");
  assert.equal(X.pagina("ajustes", "libros"), "libros");
  assert.equal(X.pagina("inventada", "x"), "");
});

test("si la página elegida no tiene nada que enseñar se pasa a la primera que sí", () => {
  const vacias = new Set(["cuenta", "mundo"]);
  const hay = (p) => !vacias.has(p);
  assert.equal(X.visible("ajustes", "cuenta", hay), "ia");
  assert.equal(X.visible("historias", "mundo", hay), "lista");
  assert.equal(X.visible("historias", "gen", hay), "gen");
  assert.equal(X.visible("ajustes", "cuenta", () => false), "cuenta");
});

test("se sabe en qué página está cada bloque", () => {
  assert.equal(X.donde("rest-box").seccion, "personajes");
  assert.equal(X.donde("rest-box").pagina, "desc");
  assert.equal(X.donde("no-existe"), null);
});

test("los bloques existen en la página y no se repiten", () => {
  const ids = X.todas().flatMap((s) => X.bloques(s).flatMap((b) => b[1]));
  assert.equal(new Set(ids).size, ids.length);
  for (const id of ids) assert.ok(html.includes(`id="${id}"`), id);
});

test("secIr se puede llamar desde cualquier bloque de la página y siempre a una página que existe", () => {
  assert.ok(html.includes("window.secIr=secIr"));
  const usos = [...html.matchAll(/secIr\("(\w+)","(\w+)"\)/g)];
  assert.ok(usos.length >= 6);
  for (const [, s, p] of usos) assert.equal(X.pagina(s, p), p, `${s}/${p}`);
});

test("las explicaciones se encienden y se apagan en Ajustes, no en el menú lateral", () => {
  assert.deepEqual(X.donde("aj-help"), { seccion: "ajustes", pagina: "cont" });
  const lateral = html.slice(html.indexOf('<aside class="side"'), html.indexOf("</aside>"));
  assert.ok(lateral.length > 100);
  assert.ok(!lateral.includes("btn-help"));
});

test("/jugar abre la mesa de juego sin tocar el enlace de los jugadores", () => {
  const r = readFileSync(new URL("../_redirects", import.meta.url), "utf8").split("\n").filter(Boolean);
  assert.deepEqual(r, ["/jugar /#mesa 302", "/jugar/ /#mesa 302"]);
});
