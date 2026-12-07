import { test } from "node:test";
import assert from "node:assert/strict";
import "../bitacora.js";

const B = globalThis.BITACORA;
const u = (t) => ({ r: "u", t });
const a = (t) => ({ r: "a", t });

test("la escena es la última narración con lo que la provocó", () => {
  assert.equal(B.escena([]), 0);
  assert.equal(B.escena([u("abrid")]), 0);
  assert.equal(B.escena([u("abrid"), a("la sala")]), 0);
  assert.equal(B.escena([u("1"), a("2"), u("3"), a("4")]), 2);
  assert.equal(B.escena([u("1"), a("2"), u("3"), u("3b"), a("4")]), 2, "varios jugadores antes de la respuesta");
  assert.equal(B.escena([u("1"), a("2"), a("2b")]), 2, "una narración sin acción delante");
  assert.equal(B.escena(null), 0);
});

test("mientras el máster no responde, la escena conserva su última narración y lo que se le ha dicho", () => {
  assert.equal(B.escena([u("1"), a("2"), u("3"), a("4"), u("5")]), 3);
  assert.equal(B.escena([u("1"), a("2"), u("3"), a("4"), u("5"), u("6")]), 3);
});

test("anotar no pierde nada: lo que no cabe en el registro vivo pasa al archivo", () => {
  const old = [a("viejo")], log = [u("1"), a("2"), u("3")];
  const r = B.anotar(old, log, a("4"), 3);
  assert.deepEqual(r.log.map((x) => x.t), ["2", "3", "4"]);
  assert.deepEqual(r.old.map((x) => x.t), ["viejo", "1"]);
  assert.equal(log.length, 3, "no toca el registro que entra");
  assert.equal(old.length, 1, "ni el archivo que entra");
  const s = B.anotar([], [], u("hola"));
  assert.deepEqual(s, { old: [], log: [u("hola")] });
});

test("el archivo tiene tope y suelta lo más antiguo", () => {
  let e = { old: [], log: [] };
  for (let i = 0; i < B.LIM.vivo + B.LIM.archivo + 25; i++) e = B.anotar(e.old, e.log, u("t" + i));
  assert.equal(e.log.length, B.LIM.vivo);
  assert.equal(e.old.length, B.LIM.archivo);
  assert.equal(e.old[0].t, "t25");
  assert.equal(e.log[e.log.length - 1].t, "t" + (B.LIM.vivo + B.LIM.archivo + 24));
});

test("archivar deja los últimos turnos vivos y guarda el resto", () => {
  const r = B.archivar([a("0")], [u("1"), a("2"), u("3"), a("4")], 2);
  assert.deepEqual(r.old.map((x) => x.t), ["0", "1", "2"]);
  assert.deepEqual(r.log.map((x) => x.t), ["3", "4"]);
  const igual = B.archivar([], [u("1")], 12);
  assert.deepEqual(igual, { old: [], log: [u("1")] });
});

test("la sesión son sus últimos turnos, estén vivos o archivados", () => {
  const old = [u("1"), a("2")], log = [u("3"), a("4")];
  assert.deepEqual(B.sesion(old, log, 3).map((x) => x.t), ["2", "3", "4"]);
  assert.deepEqual(B.sesion(old, log, 99).map((x) => x.t), ["1", "2", "3", "4"]);
  assert.deepEqual(B.sesion(old, log, 0), []);
  assert.deepEqual(B.sesion(null, log, 1).map((x) => x.t), ["4"]);
});

test("texto pone quién habla y admite una limpieza", () => {
  assert.equal(B.texto([u("abrimos"), a("[TIRADA] cruje")], (t) => t.replace("[TIRADA] ", "")), "Jugadores: abrimos\nMáster: cruje");
  assert.equal(B.texto([]), "");
});

test("trozos parte por líneas sin pasarse del tamaño y sin perder texto", () => {
  const lineas = Array.from({ length: 30 }, (_, i) => "Máster: " + "x".repeat(40) + i);
  const txt = lineas.join("\n"), T = B.trozos(txt, 200, 99);
  assert.ok(T.length > 1);
  assert.ok(T.every((t) => t.length <= 200));
  assert.equal(T.join("\n"), txt);
  assert.deepEqual(B.trozos("corto", 200, 8), ["corto"]);
  assert.deepEqual(B.trozos("", 200, 8), []);
});

test("trozos corta una línea que sola no cabe y respeta el máximo de trozos quedándose con lo último", () => {
  const T = B.trozos("a".repeat(450), 200, 8);
  assert.deepEqual(T.map((t) => t.length), [200, 200, 50]);
  const M = B.trozos(Array.from({ length: 10 }, (_, i) => "linea" + i).join("\n"), 6, 3);
  assert.deepEqual(M, ["linea7", "linea8", "linea9"]);
});

test("limpiar se queda con las entradas válidas y conserva la fecha de sesión", () => {
  const L = B.limpiar([u("1"), null, { r: "x", t: "raro" }, { r: "a", t: "" }, { r: "a", t: "2", d: "2026-12-07", z: 9 }, { t: 5 }]);
  assert.deepEqual(L, [{ r: "u", t: "1" }, { r: "u", t: "raro" }, { r: "a", t: "2", d: "2026-12-07" }]);
  assert.deepEqual(B.limpiar("no"), []);
});

test("anteriores junta el archivo con lo vivo que queda fuera de la escena", () => {
  const P = B.anteriores([a("0")], [u("1"), a("2"), u("3"), a("4")]);
  assert.deepEqual(P.map((x) => x.t), ["0", "1", "2"]);
});

test("copia saca el texto de lo anterior con una línea por sesión", () => {
  const t = B.copia([{ r: "u", t: "abrimos", d: "2026-12-07" }, { r: "a", t: "[TIRADA] cruje" }], (x) => x.replace("[TIRADA] ", ""), (d) => "Sesión del " + d);
  assert.equal(t, "Sesión del 2026-12-07\nJugadores: abrimos\n\nMáster: cruje");
  assert.equal(B.copia([{ r: "a", t: "hola", d: "x" }]), "Máster: hola");
  assert.equal(B.copia([]), "");
});
