import { test } from "node:test";
import assert from "node:assert/strict";
import "../pnj.js";

const P = globalThis.PNJ;
const ordul = { name: "Maese Ordul", role: "Farero retirado", where: "El faro viejo", wants: "Que nadie baje a la cripta", secret: "Cortó las amarras", st: "neutral" };
const suma = (o) => o.reduce((a, x) => a + x.p, 0);

test("el encargo lleva la ficha del PNJ, lo que hicieron los jugadores y la lista cerrada de acciones", () => {
  const t = P.prompt(ordul, "Lía le enseña la llave de la cripta", "HISTORIA: La campana");
  for (const x of ["Maese Ordul", "Farero retirado", "Que nadie baje a la cripta", "Cortó las amarras", "Lía le enseña la llave", "HISTORIA: La campana"]) assert.ok(t.includes(x), x);
  for (const a of P.ACCIONES) assert.ok(t.includes('"' + a.id + '"'), a.id);
  assert.ok(P.prompt({ name: "Guardia" }, "", "").includes("Guardia"));
  assert.ok(P.prompt(ordul, "x".repeat(5000), "").length < 4000, "la reacción se recorta");
});

test("leer acepta solo acciones de la lista, ordena y deja los pesos sumando 1", () => {
  const d = P.leer({ opciones: [{ accion: "mentir", peso: 20, motivo: "Tiene algo que ocultar" }, { accion: "huir", peso: 60, motivo: "Le asusta la llave" }, { accion: "bailar", peso: 90 }, { accion: "negociar", peso: 20 }], actitud: "Hostil", confia: 0.2 });
  assert.deepEqual(d.opciones.map((o) => o.id), ["huir", "mentir", "negociar"]);
  assert.ok(Math.abs(suma(d.opciones) - 1) < 1e-9);
  assert.equal(d.opciones[0].p, 0.6);
  assert.equal(d.opciones[0].motivo, "Le asusta la llave");
  assert.equal(d.actitud, "hostil");
  assert.equal(d.confia, 0.2);
});

test("leer tolera pesos de 0 a 1, nombres con tilde, repetidos y basura", () => {
  const d = P.leer({ opciones: [{ accion: "Negociar", peso: 0.5 }, { accion: "negociar", peso: 0.9 }, { accion: "atacar", peso: "0.5" }, { accion: "huir", peso: -3 }, { accion: "ayudar", peso: "mucho" }, null, "x"], actitud: "enfadado", confia: 70 });
  assert.deepEqual(d.opciones.map((o) => [o.id, o.p]), [["negociar", 0.5], ["atacar", 0.5]]);
  assert.equal(d.actitud, "");
  assert.equal(d.confia, 0.7);
  assert.equal(P.leer({ opciones: [{ accion: "atacar", peso: 0 }] }), null, "sin ningún peso positivo no hay decisión");
  for (const x of [null, {}, { opciones: "atacar" }, { opciones: [] }, []]) assert.equal(P.leer(x), null);
  assert.equal(P.leer({ opciones: [{ accion: "huir", peso: 1, motivo: "m".repeat(900) }] }).opciones[0].motivo.length, 200);
  assert.equal(P.leer({ opciones: [{ accion: "huir", peso: 1 }] }).confia, null);
});

test("sin motor, la reserva decide por la actitud y por lo que hacen los jugadores", () => {
  for (const st of ["hostil", "neutral", "aliado", "", "rara"]) {
    const d = P.reserva(st, "");
    assert.ok(d.opciones.length >= 3 && Math.abs(suma(d.opciones) - 1) < 1e-9, st);
    assert.ok(d.opciones.every((o) => P.nombre(o.id) && o.motivo), st);
  }
  assert.equal(P.reserva("hostil", "").opciones[0].id, "atacar");
  assert.equal(P.reserva("aliado", "").opciones[0].id, "ayudar");
  const p = (st, x, id) => (P.reserva(st, x).opciones.find((o) => o.id === id) || { p: 0 }).p;
  assert.ok(p("neutral", "Lía desenvaina la espada y le amenaza", "huir") > p("neutral", "", "huir"));
  assert.ok(p("neutral", "le ofrecen diez monedas de oro", "negociar") > p("neutral", "", "negociar"));
  assert.ok(p("hostil", "le curan la herida", "ayudar") > p("hostil", "", "ayudar"));
});

test("una decisión está dividida cuando las dos primeras opciones quedan cerca", () => {
  const o = (a, b) => [{ id: "huir", p: a }, { id: "mentir", p: b }, { id: "atacar", p: 1 - a - b }];
  assert.equal(P.dividida(o(0.47, 0.4)), true);
  assert.equal(P.dividida(o(0.7, 0.2)), false);
  assert.equal(P.dividida([{ id: "huir", p: 1 }]), false);
  assert.equal(P.dividida(o(0.5, 0.3), 0.25), true);
});

test("tirar reparte según los pesos y siempre devuelve una opción", () => {
  const o = [{ id: "huir", p: 0.6 }, { id: "mentir", p: 0.3 }, { id: "atacar", p: 0.1 }];
  assert.deepEqual([0, 0.59, 0.6, 0.89, 0.9, 0.999, 1, 7, -1, NaN].map((r) => P.tirar(o, r)), ["huir", "huir", "mentir", "mentir", "atacar", "atacar", "atacar", "atacar", "huir", "huir"]);
  assert.equal(P.tirar([], 0.5), "");
});

test("cada decisión aceptada queda apuntada, recortada y sin tocar la lista anterior", () => {
  const d = P.leer({ opciones: [{ accion: "huir", peso: 60, motivo: "miedo" }, { accion: "mentir", peso: 40 }], actitud: "hostil" });
  const a = P.apunte(ordul, "r".repeat(900), d, "mentir", "master", 1234);
  assert.deepEqual(a, { t: 1234, n: "Maese Ordul", st: "neutral", x: "r".repeat(300), o: [["huir", 0.6], ["mentir", 0.4]], e: "mentir", por: "master" });
  assert.equal(P.apunte(ordul, "x", d, "bailar", "master", 1), null);
  assert.equal(P.apunte(ordul, "x", d, "huir", "otro", 1).por, "master");
  const antes = [a], despues = P.guardar(antes, a);
  assert.equal(antes.length, 1);
  assert.equal(despues.length, 2);
  let L = [];
  for (let i = 0; i < P.MAX_APUNTES + 20; i++) L = P.guardar(L, { ...a, t: i });
  assert.equal(L.length, P.MAX_APUNTES);
  assert.equal(L[L.length - 1].t, P.MAX_APUNTES + 19);
  assert.deepEqual(P.guardar("basura", a), [a]);
  assert.deepEqual(P.guardar([a], null), [a]);
});

test("la orden para el narrador nombra al PNJ, la acción y el motivo", () => {
  const t = P.orden(ordul, "mentir", "Tiene algo que ocultar");
  assert.ok(t.includes("Maese Ordul") && t.includes(P.nombre("mentir").toLowerCase()) && t.includes("Tiene algo que ocultar"));
  assert.equal(P.orden(ordul, "bailar", ""), "");
  assert.equal(P.nombre("bailar"), "");
});

test("enEscena: entra el PNJ que actúa en la narración, no el que solo se menciona", () => {
  const N = [{ id: "a", name: "Maese Ordul" }, { id: "b", name: "Brisa la barquera" }, { id: "c", name: "Capitán Hurtado", st: "muerto" }, { id: "d", name: "Vela" }];
  const ids = (t) => P.enEscena(N, t).map((n) => n.id);
  assert.deepEqual(ids("Ordul os mira desde la puerta y pregunta qué buscáis."), ["a"]);
  assert.deepEqual(ids("Recordáis el aviso de Ordul mientras cruzáis el vado. Brisa se acerca con la pértiga."), ["b"]);
  assert.deepEqual(ids("El capitán Hurtado dice que no."), [], "un muerto no entra");
  assert.deepEqual(ids("La ciénaga de Vela huele a turba."), [], "un nombre sin acción cerca no basta");
  assert.deepEqual(ids("ÓRDUL RESPONDE con un gruñido; la barquera Brisa asiente."), ["a", "b"]);
  assert.deepEqual(ids(""), []);
  assert.deepEqual(P.enEscena(null, "Ordul dice"), []);
});
