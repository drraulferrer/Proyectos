import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";

/* Al abrir salen del almacén del navegador decenas de imágenes casi a la vez. Repintar la app entera con cada una
   la dejaba parada: se pide un solo repintado por tanda, sin perder ninguna imagen ni molestar a quien escribe. */
const pagina = fs.readFileSync(new URL("../index.html", import.meta.url), "utf8");
const linea = (a) => { const i = pagina.indexOf(a); assert.ok(i >= 0, "falta " + a); return pagina.slice(i, pagina.indexOf("\n", i)); };

function montar() {
  const cola = [], c = { escribe: false, pintados: 0, setTimeout: (f, ms) => { cola.push([f, ms]); return cola.length; } };
  vm.runInNewContext("var pendingDraw=false;function typing(){return escribe}function draw(){pintados++}\n" + linea("var tandaT=") + "\n" + linea("function imgTanda("), c);
  return { c, cola, pasa: () => cola.splice(0).forEach(([f]) => f()) };
}

test("una tanda de imágenes se pinta con un solo repintado, sin espera añadida", () => {
  const m = montar();
  for (let i = 0; i < 63; i++) m.c.imgTanda();
  assert.equal(m.c.pintados, 0); assert.equal(m.cola.length, 1); assert.equal(m.cola[0][1], 0);
  m.pasa(); assert.equal(m.c.pintados, 1);
});

test("la imagen que llega después de pintar pide otro repintado", () => {
  const m = montar();
  m.c.imgTanda(); m.pasa(); m.c.imgTanda(); m.pasa();
  assert.equal(m.c.pintados, 2);
});

test("si al llegar la imagen alguien escribe, se deja para cuando suelte el campo", () => {
  const m = montar(); m.c.escribe = true;
  m.c.imgTanda(); assert.equal(m.c.pendingDraw, true); assert.equal(m.cola.length, 0); assert.equal(m.c.pintados, 0);
});

test("si empieza a escribir entre la llegada y el repintado, también se espera", () => {
  const m = montar();
  m.c.imgTanda(); m.c.escribe = true; m.pasa();
  assert.equal(m.c.pintados, 0); assert.equal(m.c.pendingDraw, true);
});

test("un repintado que falla no deja sin pintar a las imágenes siguientes", () => {
  const m = montar(); const pinta = m.c.draw;
  m.c.draw = () => { throw new Error("roto"); };
  m.c.imgTanda(); assert.throws(() => m.pasa(), /roto/);
  m.c.draw = pinta; m.c.imgTanda(); m.pasa(); assert.equal(m.c.pintados, 1);
});

test("todas las funciones que traen una imagen del almacén pasan por la tanda", () => {
  for (const f of ["coverOf", "monPic", "npcPic", "itPic", "pcRefUrl", "pcPic", "monBodyUrl", "sjUrl", "pcBody"]) {
    const i = pagina.indexOf("function " + f + "("), t = pagina.slice(i, pagina.indexOf("\nfunction ", i + 1));
    assert.match(t, /URL\.createObjectURL\(b\);imgTanda\(\)\}/, f);
  }
  assert.doesNotMatch(pagina, /createObjectURL\(b\);if\(typing\(\)\)pendingDraw=true;else draw\(\)/);
});

test("no depende de requestAnimationFrame, que no corre con la pestaña en segundo plano", () => {
  assert.doesNotMatch(linea("function imgTanda("), /requestAnimationFrame/);
});

test("el nombre es único: otra función igual más abajo la pisaría y las imágenes no se pintarían nunca", () => {
  assert.equal(pagina.split("function imgTanda(").length - 1, 1);
  assert.equal(pagina.match(/\btandaT=/g).length, 3);
});
