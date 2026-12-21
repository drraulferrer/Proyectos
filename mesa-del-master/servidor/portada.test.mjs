import { test } from "node:test";
import assert from "node:assert/strict";
import { codigoDe, enlaceDe, escenaDe, ataque } from "../portada/entrada.js";

test("codigoDe: entiende el código suelto y el enlace entero", () => {
  assert.deepEqual(codigoDe("hvgm56q45cat"), { m: "hvgm56q45cat", para: "" });
  assert.deepEqual(codigoDe("  HVGM56Q45CAT "), { m: "hvgm56q45cat", para: "" });
  assert.deepEqual(codigoDe("https://app.cronicasdnd.com/?m=hvgm56q45cat"), { m: "hvgm56q45cat", para: "" });
  assert.deepEqual(codigoDe("app.cronicasdnd.com/index.html?m=hvgm56q45cat&para=Marta%20L."), { m: "hvgm56q45cat", para: "Marta L." });
  assert.deepEqual(codigoDe("https://drraulferrer.github.io/Proyectos/mesa-del-master/?para=Ana&m=abcdefabcdef"), { m: "abcdefabcdef", para: "Ana" });
  assert.equal(codigoDe(""), null);
  assert.equal(codigoDe("hola"), null);
  assert.equal(codigoDe("https://evil.example/?m=hvgm56q45cat"), null, "solo enlaces de la app");
  assert.equal(codigoDe("hvgm56q45ca!"), null);
  // el código se enseña en grupos de cuatro: se acepta tal cual se copia o se dicta
  assert.deepEqual(codigoDe("hvgm 56q4 5cat"), { m: "hvgm56q45cat", para: "" });
  assert.deepEqual(codigoDe("HVGM-56Q4-5CAT"), { m: "hvgm56q45cat", para: "" });
  assert.equal(codigoDe("hvgm 56q4 5ca"), null);
});

test("enlaceDe: siempre lleva a la app, con el nombre si venía", () => {
  assert.equal(enlaceDe({ m: "hvgm56q45cat", para: "" }), "https://app.cronicasdnd.com/?m=hvgm56q45cat");
  assert.equal(enlaceDe({ m: "hvgm56q45cat", para: "Marta L." }), "https://app.cronicasdnd.com/?m=hvgm56q45cat&para=Marta%20L.");
});

test("escenaDe: cada tramo del d20 abre una escena", () => {
  assert.equal(escenaDe(1), "mapa");
  assert.equal(escenaDe(7), "mapa");
  assert.equal(escenaDe(8), "combate");
  assert.equal(escenaDe(14), "combate");
  assert.equal(escenaDe(15), "movil");
  assert.equal(escenaDe(20), "movil");
});

test("ataque: compara con la CA, el 20 siempre acierta y el 1 siempre falla", () => {
  assert.deepEqual(ataque(10, 5, 15), { total: 15, acierta: true, critico: false });
  assert.deepEqual(ataque(9, 5, 15), { total: 14, acierta: false, critico: false });
  assert.deepEqual(ataque(20, -9, 30), { total: 11, acierta: true, critico: true });
  assert.deepEqual(ataque(1, 30, 10), { total: 31, acierta: false, critico: false });
});

import { portadaDe } from "../functions/_middleware.js";

test("portadaDe: la raíz de www y del dominio raíz sirve la portada; el resto sigue igual", () => {
  assert.equal(portadaDe("www.cronicasdnd.com", "/"), "/portada/");
  assert.equal(portadaDe("WWW.cronicasdnd.com", "/"), "/portada/");
  assert.equal(portadaDe("cronicasdnd.com", "/"), "/portada/");
  assert.equal(portadaDe("app.cronicasdnd.com", "/"), null, "la app no cambia");
  assert.equal(portadaDe("cronicas-60f.pages.dev", "/"), null);
  assert.equal(portadaDe("www.cronicasdnd.com", "/api/ping"), null, "solo la raíz");
  assert.equal(portadaDe("www.cronicasdnd.com", "/portada/portada.js"), null);
  assert.equal(portadaDe("", "/"), null);
});
