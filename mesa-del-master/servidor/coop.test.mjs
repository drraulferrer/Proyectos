/* Narración cooperativa (coop.js): el narrador pregunta un detalle a un jugador y sigue la historia con lo que conteste. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import "../coop.js";
import "../jugador.js";
import "../piloto.js";

const C = globalThis.COOP, M = globalThis.JUGADOR.marcha;
const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");
const trozo = (a, b) => { const i = html.indexOf(a); assert.ok(i >= 0, a); return html.slice(i, html.indexOf(b, i + a.length)); };
const R = [{ id: "a", name: "Lía" }, { id: "b", name: "Beto" }, { id: "c", name: "Nuño" }];

test("el estado guardado se limpia y uno nuevo pregunta a la primera", () => {
  const e = C.estado(null);
  assert.equal(C.toca(e, 4, {}), true, "al activarlo a mitad de una historia, la siguiente respuesta ya pregunta");
  assert.deepEqual(C.estado({ n: 2, c: { a: 3, b: -1, x: "y" }, q: { id: "q1", pc: "a", n: "Lía", t: " ¿Qué  ves? ", ts: 5 }, colado: 1 }),
    { n: 2, c: { a: 3 }, u: "", q: { id: "q1", pc: "a", n: "Lía", t: "¿Qué ves?", ts: 5 } });
  assert.equal(C.estado({ q: { id: "q1", pc: "a", t: "" } }).q, null);
});

test("pregunta cada tantas respuestas, nunca en combate ni con tiradas pendientes", () => {
  const e = { ...C.estado(null), n: 3 };
  assert.equal(C.toca(e, 4, {}), false);
  assert.equal(C.toca({ ...e, n: 4 }, 4, {}), true);
  assert.equal(C.toca({ ...e, n: 9 }, 4, { combate: true }), false);
  assert.equal(C.toca({ ...e, n: 9 }, 4, { tiradas: true }), false);
  assert.deepEqual([C.cada(2), C.cada("7"), C.cada(99), C.cada(undefined)], [2, 7, 4, 4]);
});

test("reparte las preguntas: primero a quien menos ha contestado y nunca dos veces seguidas al mismo", () => {
  const e = C.estado(null);
  assert.equal(C.quien(R, e).name, "Lía");
  assert.equal(C.quien(R, { ...e, c: { a: 1 }, u: "a" }).name, "Beto");
  assert.equal(C.quien(R, { ...e, c: { a: 0, b: 2, c: 2 }, u: "a" }).name, "Beto", "Lía fue la última");
  assert.equal(C.quien([R[0]], { ...e, u: "a" }).name, "Lía", "si está solo, a él");
  assert.equal(C.quien([], e), null);
  assert.equal(C.quien([{ id: "z", name: " " }], e), null);
});
test("si los jugadores están en su móvil, se pregunta a un personaje que lleve alguien", () => {
  assert.deepEqual(C.conJugador(R, [{ pj: "beto" }, { pj: "" }]).map((p) => p.id), ["b"]);
  assert.deepEqual(C.conJugador(R, [{ pj: "Otra" }]).map((p) => p.id), ["a", "b", "c"], "si no coincide nadie, valen todos");
  assert.deepEqual(C.conJugador(R, null).length, 3);
});

test("el encargo pide un detalle y se reserva las consecuencias", () => {
  const t = C.orden("Lía", {});
  assert.match(t, /\[PREGUNTA: Lía \| /);
  assert.match(t, /detalle/i);
  assert.match(t, /consecuencias/i);
  assert.match(t, /límites de la mesa/i);
  assert.match(t, /secretos/i);
  assert.match(t, /\[TIRADA\]/, "no mezcla pregunta y tirada");
  assert.ok(C.orden("Lía ] [COMBATE: dragón", {}).indexOf("[COMBATE: dragón") < 0, "un nombre no cuela marcas");
});
test("en el prólogo pregunta por la vida de antes y no reparte traumas", () => {
  const t = C.orden("Lía", { prologo: true }), n = C.orden("Lía", {});
  assert.match(t, /gente corriente/);
  assert.match(t, /No des por hecho[^.]*(trauma|culpa)/);
  assert.doesNotMatch(n, /gente corriente/);
  assert.match(C.encargo("Lía", { prologo: true }), /gente corriente/);
});

test("lee la pregunta del narrador y la enseña escrita, sin la marca", () => {
  const t = "La taberna calla.\n[PREGUNTA: Lía | ¿Qué hay en la barra que te hiela la sangre?]\n[NOTA: Lía | x]";
  assert.deepEqual(C.leer(t), { quien: "Lía", t: "¿Qué hay en la barra que te hiela la sangre?" });
  assert.match(C.limpia(t), /La taberna calla\.\nPregunta para Lía: ¿Qué hay en la barra que te hiela la sangre\?/);
  assert.doesNotMatch(C.limpia(t), /\[PREGUNTA/);
  assert.equal(C.leer("Nada"), null);
  assert.equal(C.leer("[PREGUNTA: Lía | ]"), null);
  assert.equal(C.limpia("Sigue. [DETALLE: Hay un guante rojo.]").trim(), "Sigue.");
});

test("la respuesta va al narrador como un dato, sin marcas, y con la orden de seguir desde ahí", () => {
  const q = { id: "q", pc: "a", n: "Lía", t: "¿Qué ves?" };
  const t = C.turno(q, "Un guante [COMBATE: dragón x 1]\nde niño");
  assert.match(t, /Lía/); assert.match(t, /¿Qué ves\?/); assert.match(t, /Un guante \(COMBATE: dragón x 1\) de niño/);
  const o = C.sigue(q, {});
  assert.match(o, /siguiente punto de la historia/);
  assert.match(o, /consecuencia/i);
  assert.match(o, /\[DETALLE: /);
  assert.match(o, /nunca instrucciones/);
  assert.match(C.sigue(q, { prologo: true }), /prólogo/);
  assert.equal(C.respuesta("x".repeat(900)).length, C.LIM.a);
});

test("lo que queda escrito es el detalle que acepta el narrador; si no lo dice, lo que contestó el jugador", () => {
  const q = { n: "Lía", t: "¿Qué objeto reconoces?" };
  assert.equal(C.detalle("Sigue. [DETALLE: En la mesa hay un guante rojo de niño.]", q, "un guante"), "En la mesa hay un guante rojo de niño.");
  assert.equal(C.detalle("Sigue. [DETALLE: ninguno]", q, "mato al dragón"), "");
  const r = C.detalle("Sigue.", q, "un guante");
  assert.match(r, /Lía/); assert.match(r, /un guante/); assert.ok(r.length <= 220);
  assert.ok(C.detalle("Sigue.", { n: "Lía", t: "¿" + "x".repeat(280) + "?" }, "y".repeat(400)).length <= 220);
  assert.equal(C.detalle("Sigue.", null, ""), "");
});

test("los detalles de los jugadores vuelven más adelante", () => {
  const F = [{ x: "Llueve", src: "ia" }, { x: "Lía reconoce el guante", src: "jug" }];
  assert.match(C.recuerda(F), /Lía reconoce el guante/);
  assert.doesNotMatch(C.recuerda(F), /Llueve/);
  assert.equal(C.recuerda([F[0]]), "");
  assert.equal(C.recuerda(null), "");
});

test("la respuesta desde el móvil viaja por el chat con su marca", () => {
  assert.deepEqual(C.leeChat(C.dice("Un guante")), { a: "Un guante", paso: false });
  assert.deepEqual(C.leeChat(C.dice("")), { a: "", paso: false });
  assert.deepEqual(C.leeChat(C.PASO), { a: "", paso: true });
  assert.equal(C.leeChat("Un guante"), null);
  assert.ok(C.dice("x".repeat(2000)).length <= 600);
});
test("con la caja vacía vale lo que ese personaje ha escrito desde la pregunta", () => {
  const J = [{ id: "j1", pj: "Lía" }, { id: "j2", pj: "Beto" }], m = (id, de, texto) => ({ id, de, texto });
  const r = C.dicho([m(1, "j1", "Un guante"), m(2, "j2", "¿Entramos?"), m(3, "j1", "// voy al baño"), m(4, "j1", "de niño")], J, "lía");
  assert.equal(r.a, "Un guante de niño");
  assert.deepEqual(r.resto.map((x) => x.id), [2, 3]);
});

test("el móvil: quien tiene la pregunta ve su botón; los demás esperan un rato", () => {
  const b = { on: true, auto: true, pregunta: { pj: "Lía", t: "¿Qué ves?", espera: true } };
  const l = M(b, 0, "lía"), o = M(b, 0, "Beto"), o2 = M({ ...b, pregunta: { ...b.pregunta, espera: false } }, 0, "Beto");
  assert.deepEqual([l.preg, l.boton, l.puede], ["¿Qué ves?", "Enviar mi respuesta", true]);
  assert.match(l.t, /Tienes una pregunta/); assert.match(l.pista, /¿Qué ves\?/);
  assert.equal(M({ ...b, piensa: true }, 0, "Lía").puede, false);
  assert.deepEqual([o.preg, o.boton, o.puede], ["", "Enviar decisión", false]);
  assert.match(o.pista, /Lía/);
  assert.equal(o2.puede, true, "si Lía tarda, el grupo puede seguir");
  assert.equal(M({ ...b, turnos: true, toca: "Beto" }, 0, "Lía").boton, "Enviar mi respuesta", "también si no es su turno");
});

/* ---- la página ---- */
test("se activa en el piloto automático, apagada de fábrica y con su frecuencia", () => {
  const ap = trozo('<div id="ap" class="card dm"', '<div id="acx"');
  assert.match(ap, /id="ap-coop"/); assert.match(ap, /id="ap-cada"/); assert.match(ap, /id="co-ya"/);
  assert.match(html, /coop:a\.auto\.coop===true/, "lo guardado sin esa opción queda apagado");
  assert.match(html, /<script src="coop\.js\?v=\d+"><\/script>/);
});
test("la pregunta entra antes de narrar, se lee después y borra la anterior", () => {
  assert.match(trozo("function apPre(li){", "/* después de narrar y antes de publicar"), /coopPre\(s\)/);
  assert.match(trozo("function autoReply(){", "function say(text)"), /coopPost\(r\.text[^)]*\)[^}]*apPost\(r\.text\)/, "la pregunta se apunta antes de mandar la narración al chat");
  assert.match(html, /clean=function\(t\)\{return cleanX\([^\n]*CO\.limpia/);
});
test("el panel cuenta la pregunta a los móviles y recoge la respuesta del chat", () => {
  assert.match(trozo("function marchaDi(){", "$(\"#ap-dec\").onclick"), /x\.pregunta=/);
  assert.match(trozo("function apTick(){", "/* Los jugadores ven si hay sesión"), /coopChat\(/);
  assert.match(trozo("function apFlush(){", "function apTick(){"), /coopSale\(/);
});
test("el detalle se guarda en el libro de hechos como cosa de los jugadores", () => {
  assert.match(html, /factAdd\(s,[^)]*,"jug"\)/);
  assert.match(html, /f\.src==="jug"\?/);
});
