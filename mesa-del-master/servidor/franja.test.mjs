import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");

test("la pausa de seguridad queda por encima del negro", () => {
  const z = (sel) => { const m = html.match(new RegExp(sel + "\\{[^}]*z-index:(\\d+)")); assert.ok(m, sel); return +m[1]; };
  assert.ok(z("#pausa") > z("#tv-negro"));
});

test("el negro no se guarda en la partida: no viaja con la copia ni con la cuenta", () => {
  assert.doesNotMatch(html, /S\.negro/);
  assert.match(html, /LS\+"-negro"/);
});

test("cambiar entre escena y mapa en la propia tele avisa a la franja del máster", () => {
  assert.match(html, /v:b\.dataset\.pelea\};else\{[^}]*\}peleaUI\(\);drawSvg\(\);negroTv\(\)/);
});
