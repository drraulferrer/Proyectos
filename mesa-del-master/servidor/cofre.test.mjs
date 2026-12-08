import { test } from "node:test";
import assert from "node:assert/strict";
import "../cofre.js";

const C = globalThis.COFRE;
const AJ = { t: 1796000000000, motor: { base: "https://ejemplo.test/v1", model: "modelo", key: "clave-de-prueba-1" }, kie: { key: "clave-de-prueba-2", model: "m" }, voz: { eng: "eleven", key: "clave-de-prueba-3", voice: "v" }, rmodel: "" };

test("la llave sale de usuario y contraseña, y cambia con cualquiera de los dos", async () => {
  const a = await C.derivar("Raul", "una contraseña larga"), b = await C.derivar("raul ", "una contraseña larga");
  assert.equal(a, b, "el usuario se normaliza");
  assert.match(a, /^[A-Za-z0-9+/]{43}=$/);
  assert.notEqual(a, await C.derivar("raul", "otra contraseña larga"));
  assert.notEqual(a, await C.derivar("otro", "una contraseña larga"));
  await assert.rejects(C.derivar("", "x"));
  await assert.rejects(C.derivar("raul", ""));
});

test("lo que se cierra se abre igual, y el cofre no deja ver las claves", async () => {
  const k = await C.derivar("raul", "una contraseña larga"), c = await C.cerrar(k, AJ);
  assert.ok(C.valido(c));
  const s = JSON.stringify(c);
  for (const x of ["clave-de-prueba-1", "clave-de-prueba-2", "clave-de-prueba-3", "ejemplo.test"]) assert.ok(!s.includes(x), x);
  assert.deepEqual(await C.abrir(k, c), AJ);
});

test("cada cierre usa un vector nuevo", async () => {
  const k = await C.derivar("raul", "una contraseña larga"), a = await C.cerrar(k, AJ), b = await C.cerrar(k, AJ);
  assert.notEqual(a.iv, b.iv);
  assert.notEqual(a.ct, b.ct);
});

test("con otra contraseña o con el cofre tocado no se abre", async () => {
  const k = await C.derivar("raul", "una contraseña larga"), otra = await C.derivar("raul", "la contraseña nueva"), c = await C.cerrar(k, AJ);
  await assert.rejects(C.abrir(otra, c));
  const roto = { v: c.v, iv: c.iv, ct: c.ct.slice(0, -4) + (c.ct.slice(-4) === "AAA=" ? "BBB=" : "AAA=") };
  await assert.rejects(C.abrir(k, roto));
  await assert.rejects(C.abrir(k, null));
});

test("valido rechaza lo que no es un cofre", () => {
  for (const x of [null, {}, { v: 2, iv: "a", ct: "b" }, { v: 1, iv: "", ct: "b" }, { v: 1, iv: "a", ct: "x".repeat(70000) }, "texto"]) assert.equal(C.valido(x), false);
});

test("ajustes se queda con los campos conocidos, recortados, y dice si hay alguna clave", () => {
  const a = C.ajustes({ t: 5, motor: { base: "b", model: "m", key: "k", raro: 1 }, kie: { key: "k2", model: "mm" }, voz: { eng: "eleven", key: "k3", voice: "v", name: "n", model: "mo", rate: "1.25", x: 2 }, rmodel: "r", otra: "cosa" });
  assert.deepEqual(a, { t: 5, motor: { base: "b", model: "m", key: "k" }, kie: { key: "k2", model: "mm" }, voz: { eng: "eleven", key: "k3", voice: "v", name: "n", model: "mo", rate: "1.25" }, rmodel: "r" });
  assert.equal(C.ajustes({ motor: { key: "x".repeat(9000) } }).motor.key.length, 400);
  assert.deepEqual(C.ajustes(null), { t: 0, motor: { base: "", model: "", key: "" }, kie: { key: "", model: "" }, voz: { eng: "", key: "", voice: "", name: "", model: "", rate: "" }, rmodel: "" });
  assert.equal(C.hayClaves(a), true);
  assert.equal(C.hayClaves(C.ajustes(null)), false);
  assert.equal(C.hayClaves(C.ajustes({ motor: { base: "http://localhost:1234/v1", model: "local" } })), true, "un motor local sin clave también se guarda");
});
