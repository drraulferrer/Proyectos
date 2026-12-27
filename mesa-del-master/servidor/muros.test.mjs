import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import "../cuadricula.js";
import "../muros.js";
import "../marcha.js";
import "../saneo.js";

const W = globalThis.MUROS, M = globalThis.MARCHA;
const mapa = (mur, x = {}) => ({ id: "m", w: 700, h: 700, cell: 70, ox: 0, oy: 0, tokens: [], mur, ...x }); // 10 x 10

test("el borde más cercano al dedo, y ninguno en el centro de la casilla", () => {
  const m = mapa({});
  assert.equal(W.borde(m, 70 * 3 + 4, 70 * 2 + 35), "3,2,o");
  assert.equal(W.borde(m, 70 * 4 - 4, 70 * 2 + 35), "4,2,o");
  assert.equal(W.borde(m, 70 * 3 + 35, 70 * 2 + 3), "3,2,n");
  assert.equal(W.borde(m, 70 * 3 + 35, 70 * 3 - 3), "3,3,n");
  assert.equal(W.borde(m, 70 * 3 + 35, 70 * 2 + 35), "");
  assert.equal(W.borde(m, 70 * 3 + 2, 70 * 2 + 4), "", "en un cruce no se sabe cuál");
  assert.equal(W.borde(m, 70 * 3 + 20, 70 * 2 + 12, "o"), "3,2,o", "un trazo sigue en la dirección en que empezó");
  assert.equal(W.borde(m, 70 * 3 + 35, 70 * 2 + 3, "o"), "");
  assert.equal(W.borde(m, 2, 100), "", "el borde del mapa no lleva muro");
  assert.equal(W.borde(m, 700 * 2, 100), "");
  assert.equal(W.borde(mapa({}, { hex: true }), 214, 175), "", "en hexágonos no hay muros finos");
});

test("poner, quitar y abrir no tocan lo que había", () => {
  const a = {};
  const b = W.poner(a, "3,2,o", "p");
  assert.deepEqual([a, b], [{}, { "3,2,o": "p" }]);
  assert.deepEqual(W.abrir(b, "3,2,o"), { "3,2,o": "a" });
  assert.deepEqual(W.abrir(W.abrir(b, "3,2,o"), "3,2,o"), b);
  const muro = { "1,1,n": "m" };
  assert.equal(W.abrir(muro, "1,1,n"), muro);
  assert.deepEqual(W.poner(b, "3,2,o", ""), {});
});

test("un muro o una puerta cerrada cortan el paso y la vista; una abierta, no", () => {
  for (const v of ["m", "p"]) {
    const m = mapa({ "3,2,o": v });
    assert.equal(W.pasa(m, 2, 2, 3, 2, 1), false);
    assert.equal(W.pasa(m, 3, 2, 2, 2, 1), false);
    assert.equal(W.pasa(m, 2, 1, 3, 1, 1), true);
    assert.equal(W.ve(m, 0, 2, 6, 2), false);
    assert.equal(W.ve(m, 0, 0, 6, 0), true);
  }
  const ab = mapa({ "3,2,o": "a" });
  assert.equal(W.pasa(ab, 2, 2, 3, 2, 1), true);
  assert.equal(W.ve(ab, 0, 2, 6, 2), true);
  assert.equal(W.ve(mapa(undefined), 0, 0, 5, 5), true);
});

test("no se corta la esquina de un muro, y por una esquina cerrada no se ve", () => {
  const m = mapa({ "3,3,o": "m" });
  assert.equal(W.pasa(m, 2, 2, 3, 3, 1), false);
  assert.equal(W.pasa(m, 2, 3, 3, 4, 1), false);
  assert.equal(W.ve(m, 2, 2, 3, 3), true, "una sola pared deja ver en diagonal");
  assert.equal(W.ve(mapa({ "3,3,o": "m", "3,3,n": "m" }), 2, 2, 3, 3), false);
});

test("una criatura grande no cabe con un muro por medio ni pasa por una puerta estrecha", () => {
  const m = mapa({ "3,2,o": "m" });
  assert.equal(W.pasa(m, 2, 0, 2, 1, 2), false);
  assert.equal(W.pasa(m, 0, 2, 1, 2, 2), true);
  assert.equal(W.pasa(m, 1, 2, 2, 2, 2), false);
});

test("dos figuras contiguas con un muro en medio no se tocan", () => {
  const m = mapa({ "3,2,o": "p" }), f = (x, y, size = 1) => ({ x, y, size });
  assert.equal(W.toca(m, f(2, 2), f(3, 2)), false);
  assert.equal(W.toca(mapa({ "3,2,o": "a" }), f(2, 2), f(3, 2)), true);
  assert.equal(W.toca(m, f(1, 2, 2), f(3, 2, 2)), true, "a una grande le queda la otra fila libre");
  assert.equal(W.toca(mapa(undefined), f(2, 2), f(3, 2)), true);
});

test("el grupo rodea los muros finos y cruza por la puerta abierta", () => {
  const col = (puerta) => Object.fromEntries(Array.from({ length: 10 }, (_, y) => ["5," + y + ",o", y === 9 ? puerta : "m"]));
  const t = { id: "a", x: 4, y: 0, size: 1 };
  const cerrada = M.ruta(mapa(col("p"), { tokens: [t] }), t, { x: 5, y: 0 });
  assert.ok(cerrada.every((q) => q[0] < 5));
  const abierta = M.ruta(mapa(col("a"), { tokens: [t] }), t, { x: 5, y: 0 });
  assert.deepEqual(abierta[abierta.length - 1], [5, 0]);
  assert.ok(abierta.some((q) => q[1] === 9));
});

test("a los jugadores solo les llega lo que da a una casilla vista, y limpio", () => {
  const fog = ["2000000000", "0000000000"];
  assert.deepEqual(W.lista({ "1,0,o": "p", "5,0,o": "m", "0,1,n": "a" }, fog), [[1, 0, 0, 2], [0, 1, 1, 3]]);
  assert.deepEqual(W.lista({ "5,0,o": "m" }, null), [[5, 0, 0, 1]]);
  assert.deepEqual(W.deLista([[1, 0, 0, 2], ["x"], [1, 2, 5, 1], [1, 2, 1, 9], null]), [[1, 0, 0, 2]]);
  assert.deepEqual(W.deLista("x"), []);
});

test("lo guardado se limpia al cargar y la página lo usa en todas partes", () => {
  assert.deepEqual(W.limpia({ "1,2,o": "m", "1,2,z": "m", "a": "p", "3,3,n": "x", "4,4,n": "a" }), { "1,2,o": "m", "4,4,n": "a" });
  assert.equal(W.limpia(null), null);
  assert.equal(W.limpia({ x: 1 }), null);
  const h = fs.readFileSync(new URL("../index.html", import.meta.url), "utf8");
  assert.match(h, /<script src="muros\.js\?v=2">/);
  assert.ok(h.indexOf("muros.js?v=") < h.indexOf("marcha.js?v="));
  assert.match(h, /data-tool="term"/);
  assert.match(h, /data-tool="terp"/);
});

test("por la esquina donde una puerta cerrada toca la roca no se ve", () => {
  const m = { w: 700, h: 700, cell: 70, ox: 0, oy: 0, mur: { "5,2,o": "p" }, ter: { "4,1": "w", "4,3": "w", "5,1": "." } };
  assert.equal(globalThis.MUROS.ve(m, 7, 1, 2, 2), false);
  assert.equal(globalThis.MUROS.ve({ ...m, mur: { "5,2,o": "a" } }, 7, 1, 2, 2), true, "abierta, sí");
  assert.equal(globalThis.MUROS.ve({ ...m, ter: {} }, 7, 1, 2, 2), true, "sin roca al lado, la esquina sigue libre");
});

test("la roca tapa la vista, y en diagonal no se mira entre dos que se tocan por la esquina", () => {
  const L = globalThis.MUROS.libre, m = (t) => ({ ter: t });
  assert.equal(L(m({ "2,0": "w" }), 0, 0, 4, 0), false); assert.equal(L(m({ "4,0": "w" }), 0, 0, 4, 0), true, "la propia roca se ve");
  assert.equal(L(m({ "2,1": "w", "1,2": "w" }), 0, 0, 3, 3), false); assert.equal(L(m({ "2,1": "w" }), 0, 0, 3, 3), true, "con una sola se ve");
  assert.equal(L({}, 0, 0, 3, 3), true); assert.equal(L(m({ "1,0": "d" }), 0, 0, 3, 0), true);
});
