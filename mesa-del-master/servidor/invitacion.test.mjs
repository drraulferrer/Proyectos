import { test } from "node:test";
import assert from "node:assert/strict";
import "../invitacion.js";

const I = globalThis.INVITACION;

test("las cuatro franjas cubren del nivel 1 al 20 sin huecos ni solapes", () => {
  assert.equal(I.FRANJAS.length, 4);
  for (let n = 1; n <= 20; n++) assert.equal(I.FRANJAS.filter((f) => n >= f.min && n <= f.max).length, 1, "nivel " + n);
  assert.equal(I.deNivel(1), "1-4");
  assert.equal(I.deNivel(5), "5-10");
  assert.equal(I.deNivel(16), "11-16");
  assert.equal(I.deNivel(20), "17-20");
  assert.equal(I.deNivel(99), "17-20");
  assert.equal(I.deNivel("x"), "1-4");
});

test("una franja se busca por su identificador y lo desconocido no devuelve nada", () => {
  assert.equal(I.franja("5-10").min, 5);
  assert.equal(I.franja(""), null);
  assert.equal(I.franja("<script>"), null);
  assert.equal(I.franja(undefined), null);
});

test("el nivel de partida se ajusta a la franja", () => {
  assert.equal(I.nivel("5-10", 2), 5);
  assert.equal(I.nivel("5-10", 7), 7);
  assert.equal(I.nivel("5-10", 15), 10);
  assert.equal(I.nivel("", 3), 3);
});

test("lo que leen los jugadores dice el tramo de niveles y con qué nivel se empieza", () => {
  const t = I.paraJugadores("5-10", 6);
  assert.match(t, /nivel 5 a 10/);
  assert.match(t, /nivel 6/);
  assert.ok(t.length <= 240);
  assert.equal(I.paraJugadores("", 3), "");
  assert.match(I.paraJugadores("1-4"), /nivel 1 a 4/);
});

test("la dificultad para la IA da el valor de desafío de criaturas, misiones y zonas", () => {
  const t = I.dificultad("1-4", 1);
  assert.match(t, /valor de desafío/);
  assert.match(t, /1\/8/);
  assert.match(t, /misiones/i);
  assert.match(t, /lugares|zonas/i);
  assert.equal(I.dificultad("nada"), "");
  assert.notEqual(I.dificultad("17-20"), I.dificultad("1-4"));
});

test("el nombre de la persona invitada se limpia y se acorta", () => {
  assert.equal(I.nombre("  Marta   Ruiz \n"), "Marta Ruiz");
  assert.equal(I.nombre("<b>Ana</b>"), "bAna/b");
  assert.equal(I.nombre("x".repeat(90)).length, 40);
  assert.equal(I.nombre(null), "");
  assert.equal(I.nombre("Íñigo O'Hara-López"), "Íñigo O'Hara-López");
});

test("el enlace personal lleva el nombre detrás de la almohadilla y se lee de vuelta", () => {
  const base = "https://ejemplo.test/?m=abcdefabcdef";
  const u = I.enlace(base, "Marta Ruiz");
  assert.equal(u, base + "#para=Marta%20Ruiz");
  assert.equal(I.leerPara("#para=Marta%20Ruiz"), "Marta Ruiz");
  assert.equal(I.enlace(base, "  "), base);
  assert.equal(I.leerPara(""), "");
  assert.equal(I.leerPara("#mapa"), "");
  assert.equal(I.leerPara("#para=%E0%A4%A"), "");
  assert.equal(I.leerPara("#para=" + encodeURIComponent("<img src=x>")), "img src=x");
});

test("sin sesiones jugadas la invitación parte del lore y pide los personajes", () => {
  const s = { title: "La marea negra", zero: "Brumaverde vive del arenque.", desc: "El villano es el farero.", sessions: [], chapters: [{ title: "El faro", st: "curso" }] };
  assert.equal(I.primera(s), true);
  const p = I.encargo(s, { nivel: I.paraJugadores("1-4", 1) });
  assert.match(p, /Brumaverde vive del arenque/);
  assert.doesNotMatch(p, /farero/);
  assert.match(p, /personaje/);
  assert.match(p, /"texto"/);
  assert.match(p, /nivel 1 a 4/);
});

test("sin introducción para jugadores la sinopsis entra marcada como secreta", () => {
  const p = I.encargo({ title: "T", desc: "El villano es el farero.", sessions: [] }, {});
  assert.match(p, /SOLO PARA EL MÁSTER[^]*farero/);
});

test("con sesiones jugadas la invitación resume por dónde va la historia", () => {
  const s = { title: "La marea negra", zero: "Brumaverde vive del arenque.", sessions: [{ d: "2026-11-01", x: "Llegaron al pueblo." }, { d: "2026-11-15", x: "Bajaron a la cripta del faro." }], chapters: [{ title: "El pueblo", st: "hecho" }, { title: "La cripta", st: "curso" }] };
  assert.equal(I.primera(s), false);
  const p = I.encargo(s, { lugar: "En casa de Marta", cuando: "sábado 12 de diciembre" });
  assert.match(p, /Bajaron a la cripta del faro/);
  assert.match(p, /La cripta/);
  assert.match(p, /En casa de Marta/);
  assert.doesNotMatch(p, /manden sus personajes/);
});

test("la respuesta de la IA se queda en texto plano y en el tope del campo", () => {
  assert.equal(I.leer({ texto: "  Hola.\n\n\n\nVenid.  " }), "Hola.\n\nVenid.");
  assert.equal(I.leer({ texto: "x".repeat(3000) }).length, 1200);
  assert.equal(I.leer({ texto: 4 }), "");
  assert.equal(I.leer(null), "");
  assert.equal(I.leer({ texto: "**Hola** —dijo" }), "Hola, dijo");
});
