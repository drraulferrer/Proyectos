/* Estados con duración: cuándo acaban, qué queda y que nada de fuera rompa el combate. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import "../rondas.js";
import "../saneo.js";
const R = globalThis.RONDAS, S = globalThis.SANEO;
const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");

const C = (round, turnId, dur, conds) => ({ round, turnId, list: [{ id: "a", init: 20 }, { id: "b", init: 15, conds: conds || Object.keys(dur || {}), dur }, { id: "c", init: 5 }] });
const enB = (round, turnId, dur) => R.vencidos(C(round, turnId, dur)).map((x) => x.k);

test("dos rondas puestas en el turno de «a» acaban al empezar su turno dos rondas después", () => {
  const dur = { Cegado: R.crea(C(1, "a"), { n: 2 }) };
  assert.deepEqual(enB(1, "c", dur), []);
  assert.deepEqual(enB(2, "a", dur), []);
  assert.deepEqual(enB(2, "c", dur), []);
  assert.deepEqual(enB(3, "a", dur), ["Cegado"]);
});

test("si en su turno no actúa nadie más de ese puesto, acaba en el siguiente que juegue", () => {
  const dur = { Cegado: R.crea(C(1, "b"), { n: 1 }) };
  assert.deepEqual(enB(2, "a", dur), []);
  assert.deepEqual(enB(2, "c", dur), ["Cegado"], "«b» cayó y se saltó su turno");
  assert.deepEqual(enB(3, "a", dur), ["Cegado"]);
});

test("cada estado lleva su cuenta y los que no tienen duración siguen", () => {
  const c = C(1, "a"), dur = { Cegado: R.crea(c, { n: 1 }), Asustado: R.crea(c, { n: 3 }) };
  assert.deepEqual(R.vencidos(C(2, "a", dur, ["Cegado", "Asustado", "Envenenado"])), [{ id: "b", k: "Cegado" }]);
  assert.deepEqual(R.vencidos(C(4, "a", dur, ["Asustado", "Envenenado"])), [{ id: "b", k: "Asustado" }]);
});

test("hasta el final del siguiente turno de alguien", () => {
  const lanza = { Marcado: R.crea(C(1, "a"), { fin: "a" }) };
  assert.deepEqual(enB(2, "a", lanza), [], "sigue durante el turno de quien lo lanzó");
  assert.deepEqual(enB(2, "b", lanza), ["Marcado"]);
  const objetivo = { Distraído: R.crea(C(1, "a"), { fin: "b" }) };
  assert.deepEqual(enB(1, "b", objetivo), [], "su siguiente turno es en esta misma ronda");
  assert.deepEqual(enB(1, "c", objetivo), ["Distraído"]);
  const tarde = { Distraído: R.crea(C(1, "c"), { fin: "b" }) };
  assert.deepEqual(enB(2, "b", tarde), []);
  assert.deepEqual(enB(2, "c", tarde), ["Distraído"]);
});

test("el último de la ronda: su final es el principio de la ronda siguiente", () => {
  const dur = { Marcado: R.crea(C(1, "a"), { fin: "c" }) };
  assert.deepEqual(enB(1, "c", dur), []);
  assert.deepEqual(enB(2, "a", dur), ["Marcado"]);
});

test("si quien marcaba la cuenta sale del combate, vale su iniciativa", () => {
  const dur = { Cegado: R.crea(C(1, "b"), { n: 1 }) };
  const sin = (round, turnId) => R.vencidos({ round, turnId, list: [{ id: "a", init: 20, conds: ["Cegado"], dur }, { id: "c", init: 5 }] }).length;
  assert.equal(sin(2, "a"), 0);
  assert.equal(sin(2, "c"), 1);
});

test("antes de empezar el combate, las rondas cuentan desde la primera", () => {
  const dur = { Cegado: R.crea(C(0, null), { n: 2 }) };
  assert.deepEqual(enB(0, null, dur), []);
  assert.deepEqual(enB(2, "c", dur), []);
  assert.deepEqual(enB(3, "a", dur), ["Cegado"]);
});

test("lo que queda, en palabras", () => {
  const d = R.crea(C(1, "a"), { n: 3 });
  assert.equal(R.texto(d, 1), "3 rondas");
  assert.equal(R.texto(d, 3), "1 ronda");
  assert.equal(R.texto(d, 4), "acaba esta ronda");
  assert.equal(R.texto(R.crea(C(1, "a"), { fin: "b" }), 1), "acaba esta ronda");
  assert.equal(R.texto(null, 1), "");
});

test("sin duración válida no hay cuenta", () => {
  for (const n of [0, -1, NaN, null, undefined, "x"]) assert.equal(R.crea(C(1, "a"), { n }), null);
  assert.equal(R.crea(C(1, "a"), { fin: "nadie" }), null);
  assert.equal(R.crea(C(1, "a"), { n: 9999 }).h, 101, "tope de 100 rondas");
});

test("poner y quitar devuelven otra ficha", () => {
  const c = Object.freeze({ id: "b", conds: Object.freeze(["Asustado"]), dur: Object.freeze({ Asustado: { h: 3 } }) });
  const p = R.pon(c, "Cegado", { h: 2 });
  assert.deepEqual(p, { conds: ["Asustado", "Cegado"], dur: { Asustado: { h: 3 }, Cegado: { h: 2 } } });
  assert.deepEqual(R.pon(c, "Asustado", null), { conds: ["Asustado"], dur: {} }, "sin límite borra la cuenta anterior");
  assert.deepEqual(R.quita(c, "Asustado"), { conds: [], dur: {} });
  assert.deepEqual(R.quita({}, "Asustado"), { conds: [], dur: {} });
});

test("una ficha importada con duraciones rotas se queda sin ellas", () => {
  assert.deepEqual(R.limpia({ Cegado: { h: 3, de: "a", i: 4 }, Asustado: { h: "x" }, Raro: 7 }, ["Cegado", "Asustado", "Raro"]), { Cegado: { h: 3, de: "a", i: 4 } });
  assert.deepEqual(R.limpia({ Cegado: { h: 3 } }, []), {}, "sin el estado, no hay cuenta");
  assert.deepEqual(R.limpia("mal", ["Cegado"]), {});
  assert.deepEqual(S.luchador({ id: "a", conds: ["Cegado"], dur: { Cegado: { h: 2, x: "<b>" }, Otro: { h: 1 } } }).dur, { Cegado: { h: 2 } });
  assert.equal("dur" in S.luchador({ id: "a", conds: [] }), false);
});

test("las duraciones de los conjuros salen del SRD", () => {
  const L = JSON.parse(readFileSync(new URL("../data/srd-conjuros.json", import.meta.url), "utf8")).c;
  const dura = (n) => L.find((x) => x[0] === n)[7];
  for (const [panel, srd] of [["Bendición", "Bendición"], ["Fuego feérico", "Fuego feérico"], ["Inmovilizar persona", "Inmovilizar persona"], ["Risa horrible", "Risa horrible"], ["Miedo", "Terror"], ["Sueño", "Dormir"]]) {
    assert.match(dura(srd), /1 minuto/);
    assert.deepEqual(R.CONJURO[panel], { n: 10 });
  }
  assert.equal("Telaraña" in R.CONJURO, false, "una hora: más que cualquier combate");
  assert.deepEqual(R.CONJURO["Rayo guía"], { fin: "lanza" });
  assert.deepEqual(R.CONJURO["Burla dañina"], { fin: "objetivo" });
});

test("la página carga el módulo antes que el saneo y pasa las rondas en cada avance", () => {
  assert.ok(html.indexOf('src="rondas.js?v=') > 0);
  assert.ok(/function advance\(\)\{[\s\S]{0,900}durPasa\(\)\}/.test(html), "advance no pasa las rondas");
  assert.ok(!/data-cond="/.test(html), "queda el desplegable viejo");
});

test("el estado con su duración cabe entero en el móvil del jugador", async () => {
  await import("../turno.js");
  const st = "Incapacitado (acaba esta ronda)";
  const t = globalThis.TURNO.limpia({ r: 1, t: "", pcs: [{ n: "Ana", hp: 5, max: 9, ac: 12, atk: 3, dmg: "1d6", st: [st] }], obj: [], pd: null });
  assert.equal(t.pcs[0].st[0], st);
});

test("el aviso junta a quienes pierden el mismo estado y se acorta si son muchos", () => {
  const v = (k, ...N) => N.map((n) => ({ k, n }));
  assert.equal(R.aviso(v("Cegado", "Ana")), "Termina «Cegado» en Ana.");
  assert.equal(R.aviso(v("Bendecido", "Ana", "Leo", "Odo")), "Termina «Bendecido» en Ana, Leo y Odo.");
  assert.equal(R.aviso([...v("Cegado", "Ana"), ...v("Asustado", "Leo")]), "Termina «Cegado» en Ana. Termina «Asustado» en Leo.");
  assert.equal(R.aviso([...v("Cegado", "Ana", "Leo", "Odo"), ...v("Asustado", "Ana", "Leo")]), "Han terminado 5 estados.");
});
