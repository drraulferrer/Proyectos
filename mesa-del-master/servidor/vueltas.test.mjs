/* Las vueltas de las figuras en las tarjetas de personaje: solo se descomprimen las que están a la vista y se sueltan al alejarse. */
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import "../figpc.js";

const h = readFileSync(new URL("../index.html", import.meta.url), "utf8");
const trozo = h.slice(h.indexOf("var FGV={"), h.indexOf("/* quita una figura con textura que ya no usa"));
const espera = async () => { for (let i = 0; i < 12; i++) await null; };

function banco({ faltan = [], quieto = false } = {}) {
  const b = { lienzos: [], abiertas: [], cerradas: [], pintadas: [], cuadros: [], io: null, vistos: new Set() };
  b.lienzo = (id) => {
    const c = { dataset: { fg: id }, isConnected: true, clientWidth: 200, clientHeight: 300, width: 300, height: 150, clases: [],
      getContext: () => ({ clearRect() {}, drawImage: (im) => { assert.ok(!im.cerrada, "pinta una vuelta ya soltada"); b.pintadas.push([c, im.id]); } }),
      closest: () => ({ classList: { add: (x) => c.clases.push(x) } }) };
    return c;
  };
  class IO { constructor(f) { this.f = f; b.io = this; } observe(c) { b.vistos.add(c); } unobserve(c) { b.vistos.delete(c); } }
  const FG = new Function("FP", "FG", "idbGet", "createImageBitmap", "IntersectionObserver", "requestAnimationFrame", "document", "window", "matchMedia",
    trozo + ";return{mount:fgMount,FG:FG};")(globalThis.FIGPC, { img: {}, on: [], t: 0, bmp: {} },
    async (k) => (faltan.includes(k.slice(4)) ? undefined : { id: k.slice(4) }),
    async (blob) => { const im = { id: blob.id, width: 2700, height: 3600, close() { im.cerrada = true; b.cerradas.push(im.id); } }; b.abiertas.push(im.id); return im; },
    IO, (f) => b.cuadros.push(f), { hidden: false, querySelectorAll: () => b.lienzos }, { devicePixelRatio: 2, IntersectionObserver: IO }, () => ({ matches: quieto }));
  b.monta = async () => { FG.mount(); await espera(); };
  b.ve = async (...pares) => { b.io.f(pares.map(([target, isIntersecting]) => ({ target, isIntersecting }))); await espera(); };
  b.cuadro = (t) => b.cuadros.splice(0).forEach((f) => f(t));
  b.FG = FG.FG;
  return b;
}

test("al abrir «Personajes» solo se descomprimen las figuras que están a la vista", async () => {
  const b = banco(); b.lienzos = ["a", "b", "c"].map(b.lienzo);
  await b.monta();
  assert.deepEqual(b.abiertas, []);
  await b.ve([b.lienzos[0], true], [b.lienzos[1], false], [b.lienzos[2], false]);
  assert.deepEqual(b.abiertas, ["a"]);
  b.cuadro(1000);
  assert.ok(b.pintadas.every((x) => x[1] === "a") && b.pintadas.length >= 1);
  assert.deepEqual(b.lienzos.map((c) => c.width + "x" + c.height), ["400x600", "400x600", "400x600"], "el lienzo mide lo mismo aunque no se vea");
});

test("al alejarse se suelta, y el bucle se para cuando no queda ninguna a la vista", async () => {
  const b = banco(); b.lienzos = [b.lienzo("a")];
  await b.monta(); await b.ve([b.lienzos[0], true]); b.cuadro(100);
  assert.equal(b.cuadros.length, 1);
  await b.ve([b.lienzos[0], false]);
  assert.deepEqual(b.cerradas, ["a"]);
  b.cuadro(200);
  assert.equal(b.cuadros.length, 0, "sigue girando sin verse");
  await b.ve([b.lienzos[0], true]);
  assert.deepEqual(b.abiertas, ["a", "a"]);
  assert.equal(b.cuadros.length, 1, "vuelve a girar");
});

test("al repintar la lista la figura no parpadea: el lienzo nuevo se pinta en el acto con la vuelta que ya había", async () => {
  const b = banco(); b.lienzos = [b.lienzo("a")];
  await b.monta(); await b.ve([b.lienzos[0], true]);
  const viejo = b.lienzos[0]; viejo.isConnected = false; b.lienzos = [b.lienzo("a")]; b.pintadas.length = 0;
  await b.monta();
  assert.equal(b.pintadas[0][0], b.lienzos[0]);
  await b.ve([viejo, false], [b.lienzos[0], true]);
  assert.deepEqual([b.abiertas, b.cerradas], [["a"], []]);
  assert.ok(!b.vistos.has(viejo));
});

test("si se aleja antes de terminar, se suelta al llegar; si no hay vuelta guardada, se avisa aunque no se vea", async () => {
  const b = banco({ faltan: ["z"] }); b.lienzos = [b.lienzo("a"), b.lienzo("z")];
  await b.monta();
  assert.deepEqual(b.lienzos[1].clases, ["fg-ko"]);
  b.io.f([{ target: b.lienzos[0], isIntersecting: true }]); await b.ve([b.lienzos[0], false]);
  assert.equal(b.abiertas.length, b.cerradas.length);
  assert.equal(b.pintadas.length, 0);
});

test("con «reducir movimiento» se ve quieta en el primer fotograma", async () => {
  const b = banco({ quieto: true }); b.lienzos = [b.lienzo("a")];
  await b.monta(); await b.ve([b.lienzos[0], true]);
  assert.equal(b.pintadas.length, 1);
  assert.equal(b.cuadros.length, 0);
});
