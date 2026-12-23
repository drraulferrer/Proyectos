/* Pruebas de despierta.js: cuándo se mantiene encendida la pantalla. */
import { test } from "node:test";
import assert from "node:assert/strict";
import "../despierta.js";

const D = globalThis.DESPIERTA;
function monta(falla) {
  const m = { t: 0, quiere: true, siempre: false, pedidos: 0, sueltos: 0, doc: { visibilityState: "visible" }, ultimo: null };
  const nav = { wakeLock: { request: async () => {
    m.pedidos++;
    if (falla) throw new Error("NotAllowedError");
    const oye = [], p = { addEventListener: (_, f) => oye.push(f), release: async () => { m.sueltos++; oye.forEach((f) => f()); } };
    return (m.ultimo = p);
  } } };
  m.d = D.crea({ nav, doc: m.doc, ahora: () => m.t, quiere: () => m.quiere, siempre: () => m.siempre });
  return m;
}

test("pide el permiso una vez y lo conserva", async () => {
  const m = monta();
  assert.equal(await m.d.mira(), true);
  await m.d.mira();
  assert.equal(m.pedidos, 1);
  m.quiere = false;
  await m.d.mira();
  assert.equal(m.d.activa(), false);
  assert.equal(m.sueltos, 1);
});

test("si el sistema lo retira al salir, se vuelve a pedir al regresar", async () => {
  const m = monta();
  await m.d.mira();
  m.doc.visibilityState = "hidden";
  await m.ultimo.release();
  assert.equal(await m.d.mira(), false);
  m.doc.visibilityState = "visible";
  assert.equal(await m.d.mira(), true);
  assert.equal(m.pedidos, 2);
});

test("un móvil olvidado se duerme a la media hora, y la pantalla de mesa no", async () => {
  const m = monta();
  await m.d.mira();
  m.t = D.RATO + 1;
  assert.equal(await m.d.mira(), false);
  assert.equal(await m.d.vive(), true);
  m.t *= 3;
  m.siempre = true;
  assert.equal(await m.d.mira(), true);
});

test("sin permiso o sin soporte no pasa nada", async () => {
  assert.equal(await monta(true).d.mira(), false);
  const d = D.crea({ nav: {}, doc: { visibilityState: "visible" }, ahora: () => 0, quiere: () => true });
  assert.equal(d.puede(), false);
  assert.equal(await d.mira(), false);
});
