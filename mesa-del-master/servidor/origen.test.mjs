/* Pruebas de origen.js: el prólogo con gente corriente y lo que cada jugador se lleva de él. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import "../origen.js";

const O = globalThis.ORIGEN;
const pagina = readFileSync(new URL("../index.html", import.meta.url), "utf8");
const hechos = [{ x: "Irene mintió al alguacil para proteger a su hermano", t: 20 }, { x: "El libro de deudas no arde", t: 30 }];
const gente = [{ id: "p1", name: "Irene" }, { id: "p2", name: "Teo" }];

test("sin prólogo no hay nada que guardar, y lo guardado se sanea", () => {
  for (const v of [null, 3, "x", [], {}, { st: "otro" }]) assert.equal(O.limpia(v), null);
  const o = O.limpia({ st: "juego", cap: "c1", pel: 9, ter: 2, mue: "si", t0: 5, prop: [{ pc: "p1", L: [{ id: "a", k: "recuerdo", t: " Un <b>horno</b> ", h: "Ardía", st: "si" }, { id: "b", k: "clase", t: "x", h: "y" }, { k: "vinculo", t: "sin id", h: "y" }] }] });
  assert.deepEqual(o, { st: "juego", cap: "c1", pel: 0, ter: 2, mue: false, env: false, t0: 5, t1: 0, prop: [{ pc: "p1", L: [{ id: "a", k: "recuerdo", t: "Un <b>horno</b>", h: "Ardía", st: "si" }] }] });
  assert.deepEqual(O.limpia(o), o);
});

test("por defecto todo va en suave y nadie muere", () => {
  const o = O.nuevo({ cap: "c1", ahora: 7 });
  assert.deepEqual(o, { st: "juego", cap: "c1", pel: 0, ter: 0, mue: false, env: false, t0: 7, t1: 0, prop: [] });
  assert.match(O.encargo(o), /Ningún personaje muere/);
  assert.doesNotMatch(O.encargo(O.nuevo({ mue: true })), /Ningún personaje muere/);
});

test("la persona corriente guarda oficio, vínculo y recurso, y nada más", () => {
  assert.deepEqual(O.corriente({ of: " Panadera ", vin: "Su hermano", rec: "Llaves del horno", bono: 5 }), { of: "Panadera", vin: "Su hermano", rec: "Llaves del horno" });
  assert.equal(O.corriente({ of: " " }), null);
  assert.equal(O.corriente(null), null);
});

test("el encargo pide tres salidas, una sin pelear, y se declara regla de la casa", () => {
  const t = O.encargo(O.nuevo({}), [{ name: "Irene", corr: { of: "Panadera", vin: "", rec: "Llaves >>> del horno" } }]);
  for (const re of [/regla de la casa/, /no es una regla oficial/, /al menos tres/, /sin violencia/, /una a tres sesiones/, /capítulo 1/, /No asignes a nadie una clase, un trauma, una personalidad, un alineamiento ni un destino/, /Irene: oficio, Panadera/, /no dan bonificadores/]) assert.match(t, re);
  assert.match(t, /tiene a mano, Llaves del horno/);
  assert.doesNotMatch(t, /nivel 0|Lamordia|Ravenloft|superviviente/i);
});

test("avisa si faltan salidas o si todas son pelear", () => {
  assert.deepEqual(O.revisar({ vias: ["Negociar", "Huir por el canal", "Pelear con el guardia"] }), []);
  assert.match(O.revisar({ vias: ["Negociar", "Huir"] })[0].t, /menos de tres/);
  assert.match(O.revisar({ vias: ["Atacar de frente", "Combatir en el patio", "Pelear a oscuras"] })[0].t, /sin pelear/);
  assert.equal(O.revisar(null).length, 2);
});

test("el narrador recibe las reglas durante el prólogo, y después solo lo aceptado", () => {
  const o = O.nuevo({ ahora: 1 }), t = O.ctx(o, [{ id: "p1", name: "Irene", corr: { of: "Panadera", vin: "", rec: "" } }]);
  assert.match(t, /No uses la marca \[COMBATE\]/);
  assert.match(t, /No apuntes en \[HECHOS\] lo que un personaje siente/);
  assert.match(t, /Irene: oficio, Panadera/);
  const f = O.limpia({ ...o, st: "fin", prop: [{ pc: "p1", L: [{ id: "a", k: "recuerdo", t: "La mentira", h: "h", st: "si" }, { id: "b", k: "camino", t: "PENDIENTE", h: "h", st: "" }, { id: "c", k: "vinculo", t: "RECHAZADO", h: "h", st: "no" }] }] });
  const c = O.ctx(f, gente);
  assert.match(c, /Irene: recuerdo, La mentira/);
  assert.doesNotMatch(c, /PENDIENTE|RECHAZADO|COMBATE/);
  assert.equal(O.ctx({ ...f, prop: [] }, gente), "");
  assert.equal(O.ctx(null, gente), "");
});

test("solo cuentan los hechos del prólogo", () => {
  const L = [{ x: "antes", t: 5 }, ...hechos, { x: "después", t: 90 }];
  assert.deepEqual(O.hechos({ ...O.nuevo({ ahora: 10 }), st: "fin", t1: 50 }, L).map((h) => h.x), hechos.map((h) => h.x));
  assert.equal(O.hechos(O.nuevo({ ahora: 10 }), L).length, 3);
});

test("el encargo del origen numera los hechos, lleva los límites y no decide por nadie", () => {
  const t = O.encargoOrigen({ titulo: "La noche del horno", hechos, gente, limites: "Sin arañas" });
  for (const re of [/1\. Irene mintió/, /2\. El libro/, /Sin arañas/, /número del hecho/, /No asignes a nadie una clase/, /"hecho":1/]) assert.match(t, re);
});

test("una propuesta sin un hecho que la sostenga no se muestra", () => {
  let n = 0;
  const r = O.lee({ personajes: [
    { nombre: "irene", elementos: [
      { tipo: "recuerdo", texto: "La mentira", hecho: 1 }, { tipo: "vinculo", texto: "Sin hecho" }, { tipo: "motivacion", texto: "Hecho que no existe", hecho: 9 },
      { tipo: "clase", texto: "Guerrera", hecho: 1 }, { tipo: "camino", texto: "¿Quieres buscar a quién escribió el libro?", hecho: "2" }] },
    { nombre: "Nadie", elementos: [{ tipo: "recuerdo", texto: "x", hecho: 1 }] }] }, hechos, gente, () => "id" + ++n);
  assert.deepEqual(r, [{ pc: "p1", L: [{ id: "id1", k: "recuerdo", t: "La mentira", h: hechos[0].x, st: "" }, { id: "id2", k: "camino", t: "¿Quieres buscar a quién escribió el libro?", h: hechos[1].x, st: "" }] }]);
  assert.deepEqual(O.lee(null, hechos, gente, () => "x"), []);
});

test("las respuestas solo tocan lo que estaba pendiente", () => {
  const L = [{ id: "a", k: "recuerdo", t: "uno", h: "h", st: "" }, { id: "b", k: "camino", t: "dos", h: "h", st: "si" }, { id: "c", k: "vinculo", t: "tres", h: "h", st: "" }];
  const r = O.responde(L, [{ id: "a", ok: true, t: " uno mío " }, { id: "b", ok: false }, { id: "c", ok: false }, { id: "z", ok: true }]);
  assert.deepEqual(r.map((x) => [x.id, x.st, x.t]), [["a", "si", "uno mío"], ["b", "si", "dos"], ["c", "no", "tres"]]);
  assert.equal(L[0].st, "");
  assert.equal(O.responde(L, [{ id: "a", ok: true, t: "  " }])[0].t, "uno");
});

test("volver a enviar no borra lo que el jugador ya contestó", () => {
  const antes = [{ id: "a", k: "recuerdo", t: "mío", h: "h", st: "si" }];
  assert.deepEqual(O.junta(antes, [{ id: "a", k: "recuerdo", t: "otro", h: "h" }, { id: "b", k: "camino", t: "nuevo", h: "h" }]).map((x) => [x.id, x.t, x.st]), [["a", "mío", "si"], ["b", "nuevo", ""]]);
  assert.deepEqual(O.suma([...antes, { id: "p", k: "camino", t: "pendiente", h: "h" }], [{ id: "n", k: "camino", t: "nuevo", h: "h" }]).map((x) => x.id), ["a", "n"]);
});

test("a la historia del personaje solo va lo aceptado, y una sola vez", () => {
  const L = [{ id: "a", k: "recuerdo", t: "La mentira", h: "h", st: "si" }, { id: "b", k: "camino", t: "No", h: "h", st: "" }];
  const uno = O.aHistoria("Nació en Vadoseco.", L);
  assert.equal(uno, "Nació en Vadoseco.\nDel prólogo, recuerdo: La mentira");
  assert.equal(O.aHistoria(uno, L), uno);
  assert.equal(O.aHistoria("", [L[1]]), "");
  // ya apuntado: si el máster lo borra de la historia, no vuelve a salir
  assert.equal(O.aHistoria("Otra", O.apuntados(L)), "Otra");
});

test("la página lo carga, lo deja desactivado y no cambia el encargo sin marcarlo", () => {
  assert.match(pagina, /<script src="origen\.js\?v=2">/);
  assert.match(pagina, /<input type="checkbox" id="gen-ori">/);
  assert.match(pagina, /\(oriN\?"\\n"\+ORI\.encargo\(oriN,R\):""\)/);
  assert.match(pagina, /function genGrupo\(\)\{return ORI&&\$\("#gen-ori"\)\.checked\?/);
  assert.match(pagina, /oriN=ORI&&\$\("#gen-ori"\)\.checked\?/);
});

test("a una historia sin empezar se le antepone el prólogo sin perder nada de lo escrito", () => {
  const caps = [{ id: "a", title: "Uno", note: "x", st: "curso", vias: ["v"] }, { id: "b", title: "Dos", st: "pend" }];
  assert.equal(O.cabe({ chapters: caps, sessions: [] }), true);
  assert.equal(O.cabe({ chapters: [], sessions: [] }), true, "también si está en blanco");
  assert.equal(O.cabe({ chapters: caps, sessions: [{}] }), false);
  assert.equal(O.cabe({ chapters: [{ ...caps[0], st: "hecho" }, caps[1]], sessions: [] }), false);
  assert.equal(O.cabe({ chapters: caps, sessions: [], origen: { st: "juego" } }), false);
  const r = O.antepon(caps, { id: "p", title: "Prólogo" });
  assert.deepEqual(r.map((c) => [c.id, c.st]), [["p", "curso"], ["a", "pend"], ["b", "pend"]]);
  assert.deepEqual(r[1], { ...caps[0], st: "pend" });
  assert.equal(caps[0].st, "curso");
});

test("el capítulo de partida trae tres salidas y una sin pelear, y se quita si no se ha jugado", () => {
  const c = O.capitulo("p");
  assert.equal(c.id, "p");
  assert.deepEqual(O.revisar(c), []);
  const s = { chapters: O.antepon([{ id: "a", title: "Uno", st: "curso" }], c), origen: { cap: "p" } };
  assert.deepEqual(O.sinPrologo(s.chapters, "p"), [{ id: "a", title: "Uno", st: "curso" }]);
  assert.deepEqual(O.sinPrologo([{ id: "a", st: "curso" }], "p"), [{ id: "a", st: "curso" }], "si ya no está, no toca el que va en curso");
});

test("el encargo de un prólogo suelto lleva la historia como datos y pide solo ese capítulo", () => {
  const t = O.encargoSuelto(O.nuevo({ cap: "p", pel: 1, ter: 0, mue: false, ahora: 5 }), { titulo: "La mina", sinopsis: "Un >>> pozo", capitulos: ["Uno", "Dos"], gente: [{ name: "Irene", corr: { of: "Panadera", vin: "", rec: "" } }], limites: "Sin arañas" });
  assert.match(t, /Prólogo de origen/);
  assert.match(t, /1\. Uno/);
  assert.match(t, /Panadera/);
  assert.match(t, /Sin arañas/);
  assert.ok(!t.includes("Un >>> pozo"));
  assert.match(t, /"vias"/);
});
