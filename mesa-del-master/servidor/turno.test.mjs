import test from "node:test";
import assert from "node:assert/strict";
import "../turno.js";
const T = globalThis.TURNO;

test("bono: un entero acotado, con su signo", () => {
  assert.equal(T.bono(5), 5);
  assert.equal(T.bono("7"), 7);
  assert.equal(T.bono(99), 30);
  assert.equal(T.bono(-40), -20);
  assert.equal(T.bono("x"), 0);
  assert.equal(T.d20(5), "1d20+5");
  assert.equal(T.d20(-1), "1d20-1");
  assert.equal(T.d20(0), "1d20");
});

test("daño: solo expresiones de dados válidas; el crítico dobla los dados y no el modificador", () => {
  assert.equal(T.danio("1d8+3"), "1d8+3");
  assert.equal(T.danio(" 2D6 + 1 "), "2d6+1");
  assert.equal(T.danio("d6+1d4-1"), "1d6+1d4-1");
  assert.equal(T.danio("hola"), "");
  assert.equal(T.danio("1d8; DROP"), "");
  assert.equal(T.danio("3"), "");
  assert.equal(T.danio("200d6"), "");
  assert.equal(T.danio("1d8+3", true), "2d8+3");
  assert.equal(T.danio("d6+1d4-1", true), "2d6+2d4-1");
  assert.equal(T.danio("2d6+5", true), "4d6+5");
});

test("lee: el dado natural y el total del texto de una tirada del servidor", () => {
  assert.deepEqual(T.lee("🎲 Ataque a Lobo · 1d20+5: [14] + 5 = 19"), { nat: 14, total: 19 });
  assert.deepEqual(T.lee("🎲 1d20-1: [1] − 1 = 0"), { nat: 1, total: 0 });
  assert.deepEqual(T.lee("🎲 Daño a Lobo · 2d8+3: [4, 6] + 3 = 13"), { nat: 4, total: 13 });
  assert.equal(T.lee("hola"), null);
  assert.equal(T.lee("🎲 roto"), null);
});

test("impacto: el 20 siempre acierta y es crítico, el 1 siempre falla", () => {
  assert.deepEqual(T.impacto(20, 3, 30), { hit: true, crit: true });
  assert.deepEqual(T.impacto(1, 40, 10), { hit: false, crit: false });
  assert.deepEqual(T.impacto(12, 15, 15), { hit: true, crit: false });
  assert.deepEqual(T.impacto(12, 14, 15), { hit: false, crit: false });
});

test("limpia: lo que publica el máster sobre el combate llega acotado al móvil", () => {
  assert.equal(T.limpia(null), null);
  assert.equal(T.limpia({ r: 2 }), null);
  const c = T.limpia({
    r: 2, t: "Zyra",
    pcs: [{ n: "Zyra", hp: 12, max: 24, ac: 14, atk: 5, dmg: "1d10+3", st: ["Envenenado", 3] }, { n: "", hp: 1 }, "x"],
    obj: [{ i: "a1", n: "Lobo 1", b: "Herido" }, { i: "<b>", n: "Mal" }],
    pd: { n: "Zyra", i: "a1", c: true },
  });
  assert.equal(c.r, 2);
  assert.equal(c.t, "Zyra");
  assert.deepEqual(c.pcs, [{ n: "Zyra", hp: 12, max: 24, ac: 14, atk: 5, dmg: "1d10+3", st: ["Envenenado"] }]);
  assert.deepEqual(c.obj, [{ i: "a1", n: "Lobo 1", b: "Herido" }]);
  assert.deepEqual(c.pd, { n: "Zyra", i: "a1", c: true });
  assert.equal(T.limpia({ r: 1, pcs: [], obj: [], pd: { n: "Zyra", i: "zz" } }).pd, null);
});

test("mio: el personaje del jugador, si le toca y si tiene el daño pendiente", () => {
  const cb = T.limpia({ r: 1, t: "Zyra", pcs: [{ n: "Zyra", hp: 5, max: 9, ac: 12, atk: 4, dmg: "1d6" }, { n: "Bram", hp: 9, max: 9, ac: 17, atk: 5, dmg: "1d8+3" }], obj: [{ i: "a", n: "Lobo" }] });
  assert.equal(T.mio(cb, "zyra").pc.n, "Zyra");
  assert.equal(T.mio(cb, "Zyra").toca, true);
  assert.equal(T.mio(cb, "Bram").toca, false);
  assert.equal(T.mio(cb, "Nadie"), null);
  assert.equal(T.mio(cb, ""), null);
  const pd = T.limpia({ r: 1, t: "Zyra", pcs: cb.pcs, obj: cb.obj, pd: { n: "Zyra", i: "a" } });
  assert.equal(T.mio(pd, "Zyra").danio, true);
  assert.equal(T.mio(pd, "Zyra").toca, false);
});
