/* El icono de la pantalla de inicio del iPhone abre una app que no comparte nada con Safari: el acceso del jugador
   viaja en la dirección del icono. Safari la lee una sola vez, al cargar la página. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import "../icono.js";

const I = globalThis.ICONO, ID = "0123456789ab", T = "j_" + "a1b2c3d4".repeat(6);

test("leer: saca el acceso de la dirección y rechaza lo que no lo sea", () => {
  assert.deepEqual(I.leer("?m=abcd1234efgh&yo=" + ID + "." + T), { id: ID, token: T });
  for (const x of ["", null, "?m=abcd1234efgh", "?yo=", "?yo=" + ID, "?yo=" + ID + "." + T + "0", "?yo=" + ID + ".m_" + T.slice(2), "?tuyo=" + ID + "." + T, "#yo=" + ID + "." + T]) assert.equal(I.leer(x), null, String(x));
});

test("limpia: quita el acceso de la dirección y deja lo demás", () => {
  const y = "yo=" + ID + "." + T;
  assert.equal(I.limpia("?m=abcd1234efgh&" + y), "?m=abcd1234efgh");
  assert.equal(I.limpia("?m=abcd1234efgh&" + y + "&x=1"), "?m=abcd1234efgh&x=1");
  assert.equal(I.limpia("?" + y + "&m=abcd1234efgh"), "?m=abcd1234efgh");
  assert.equal(I.limpia("?m=abcd1234efgh&yo=roto"), "?m=abcd1234efgh");
  assert.equal(I.limpia("?m=abcd1234efgh"), "?m=abcd1234efgh");
});

test("quien: manda lo guardado; el icono solo cuenta si no hay nada y no se salió a propósito", () => {
  const g = { id: "ffffffffffff", token: "j_" + "0".repeat(48) }, h = "?m=abcd1234efgh&yo=" + ID + "." + T;
  assert.deepEqual(I.quien(g, h, ""), g);
  assert.deepEqual(I.quien(null, h, ""), { id: ID, token: T });
  assert.equal(I.quien(null, h, I.marca(T)), null, "quien salió de la mesa no vuelve a entrar solo al abrir el icono");
  assert.deepEqual(I.quien(null, h, "otra"), { id: ID, token: T });
  assert.equal(I.quien(null, "", ""), null);
  assert.ok(!T.startsWith(I.marca(T)) && I.marca(T).length === 8, "no se guarda el acceso entero");
});

test("hace falta: solo en Safari de iPhone y iPad, y no en la app ya instalada", () => {
  assert.equal(I.haceFalta({ standalone: false }), true);
  assert.equal(I.haceFalta({ standalone: true }), false);
  assert.equal(I.haceFalta({}), false, "Android y ordenador comparten los datos con el navegador");
});

test("puede recargar: nunca con algo a medio enviar, escribir o reintentar", () => {
  const ok = { vuelo: 0, foco: "BODY", falta: false, abierto: "" };
  assert.equal(I.puede(ok), true);
  assert.equal(I.puede({ ...ok, vuelo: 1 }), false);
  assert.equal(I.puede({ ...ok, foco: "TEXTAREA" }), false);
  assert.equal(I.puede({ ...ok, foco: "INPUT" }), false);
  assert.equal(I.puede({ ...ok, falta: true }), false);
  assert.equal(I.puede({ ...ok, abierto: "yo" }), false);
});

test("entrar por la invitación no deja nada que frene la recarga: el borrador vacío y «Ficha enviada» no cuentan", () => {
  const h = readFileSync(new URL("../index.html", import.meta.url), "utf8");
  const args = h.match(/IC\.puede\((\{.*?\})\)/)[1];
  const mira = new Function("PS", "PS_VUELO", "a", "return " + args);
  const PS = { falta: false, pjForm: false, pjMsg: "Ficha enviada. El máster la verá en su panel.", gu: { modo: "", r: {} } };
  assert.equal(I.puede(mira(PS, 0, { tagName: "BODY" })), true);
  assert.equal(I.puede(mira({ ...PS, gu: { modo: "yo" } }, 0, null)), false);
  assert.equal(I.puede(mira({ ...PS, falta: true }, 0, null)), false);
});

test("la página pide el manifiesto con la cookie, y el servidor y el service worker conservan esa petición", () => {
  const h = readFileSync(new URL("../index.html", import.meta.url), "utf8");
  assert.match(h, /<link rel="manifest" href="manifest\.webmanifest" crossorigin="use-credentials">/);
  assert.match(h, /<script src="icono\.js\?v=1"><\/script>/);
});
