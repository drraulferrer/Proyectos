import { test } from "node:test";
import assert from "node:assert/strict";
import { TERRENOS, terreno } from "../escenario-terrenos.js";
import { limpio, celda, huella, MAX_LADO } from "../escenario-calc.js";

const TAM = [[6, 6], [8, 12], [20, 20], [30, 20], [MAX_LADO, MAX_LADO]];

test("cada terreno de partida da un escenario válido en mapas pequeños, medianos y enormes", () => {
  assert.equal(new Set(TERRENOS.map((t) => t.id)).size, TERRENOS.length);
  for (const t of TERRENOS) for (const [w, h] of TAM) {
    const b = terreno(t.id, w, h);
    assert.ok(b, `${t.id} ${w}x${h}`);
    assert.deepEqual(limpio(b, w, h), b, `${t.id} ${w}x${h}: limpiarlo no debe cambiar nada`);
    for (const o of b.o) {
      const hu = huella(o), c = celda(b, o[1], o[2]);
      assert.ok(hu.x + hu.w <= w && hu.y + hu.d <= h, `${t.id} ${w}x${h}: ${o[0]} se sale`);
      assert.ok(c.f !== " " && c.a < 0, `${t.id} ${w}x${h}: ${o[0]} sobre vacío o agua`);
    }
    assert.equal(new Set(b.o.map((o) => o[1] + "," + o[2])).size, b.o.length, `${t.id}: dos objetos en la misma casilla`);
  }
});

test("el mismo mapa da siempre el mismo terreno, y cada terreno tiene algo propio", () => {
  for (const t of TERRENOS) assert.deepEqual(terreno(t.id, 24, 18), terreno(t.id, 24, 18));
  const cuenta = (b, capa, letras) => b[capa].join("").split("").filter((c) => letras.includes(c)).length;
  assert.ok(cuenta(terreno("claro", 24, 18), "p", "ti") > 20);
  assert.ok(cuenta(terreno("vado", 24, 18), "a", "0123456789abc") > 15, "el vado tiene río");
  assert.ok(cuenta(terreno("vado", 24, 18), "f", "a") > 6, "y un paso de arena");
  assert.ok(cuenta(terreno("mazmorra", 30, 20), "p", "dgo") >= 4, "la mazmorra comunica sus salas");
  assert.ok(cuenta(terreno("taberna", 24, 18), "p", "d") === 1 && terreno("taberna", 24, 18).o.length > 8);
  assert.ok(cuenta(terreno("cementerio", 24, 18), "p", "h") > 60 && cuenta(terreno("cementerio", 24, 18), "p", "j") === 1);
  assert.ok(terreno("cementerio", 24, 18).o.some((o) => o[0] === "cripta"));
  assert.ok(cuenta(terreno("isla", 24, 18), "a", "2") > 80);
  assert.ok(cuenta(terreno("colina", 24, 18), "l", "56") > 4);
  assert.equal(terreno("nada", 10, 10), null);
  assert.equal(terreno("claro", 200, 10), null);
});
