import test from "node:test";
import assert from "node:assert/strict";
import "../calendario.js";
const C = globalThis.CALENDARIO;

const base = { titulo: "La Subasta de la Mecha Corta", fecha: "2026-12-27", hora: "18:00", lugar: "En casa de Marta, calle del Faro 3", enlace: "https://app.cronicasdnd.com/?m=d2gq3m2z2a7q", uid: "d2gq3m2z2a7q-2026-12-27", ahora: Date.UTC(2026, 11, 21, 3, 0, 0) };

test("con fecha y hora, una sesión de cuatro horas en hora local", () => {
  const t = C.ics(base);
  assert.match(t, /^BEGIN:VCALENDAR\r\n/);
  assert.match(t, /\r\nDTSTART:20261227T180000\r\n/);
  assert.match(t, /\r\nDTEND:20261227T220000\r\n/);
  assert.match(t, /\r\nSUMMARY:Crónicas: La Subasta de la Mecha Corta\r\n/);
  assert.match(t, /\r\nLOCATION:En casa de Marta\\, calle del Faro 3\r\n/);
  assert.match(t, /\r\nURL:https:\/\/app\.cronicasdnd\.com\/\?m=d2gq3m2z2a7q\r\n/);
  assert.match(t, /\r\nUID:d2gq3m2z2a7q-2026-12-27@cronicasdnd\.com\r\n/);
  assert.match(t, /\r\nDTSTAMP:20261221T030000Z\r\n/);
  assert.match(t, /\r\nEND:VCALENDAR\r\n$/);
});

test("una sesión que acaba pasada la medianoche cambia de día", () => {
  assert.match(C.ics({ ...base, hora: "22:30" }), /\r\nDTEND:20261228T023000\r\n/);
  assert.match(C.ics({ ...base, fecha: "2026-12-31", hora: "21:00" }), /\r\nDTEND:20270101T010000\r\n/);
});

test("sin hora, un evento de día entero", () => {
  const t = C.ics({ ...base, hora: "" });
  assert.match(t, /\r\nDTSTART;VALUE=DATE:20261227\r\n/);
  assert.match(t, /\r\nDTEND;VALUE=DATE:20261228\r\n/);
});

test("sin fecha válida no hay evento", () => {
  assert.equal(C.ics({ ...base, fecha: "" }), "");
  assert.equal(C.ics({ ...base, fecha: "2026-13-40" }), "");
  assert.equal(C.ics({ ...base, fecha: "27/12/2026" }), "");
});

test("el texto no puede romper el fichero: saltos, comas, puntos y comas y barras se escapan", () => {
  const t = C.ics({ ...base, titulo: "A;B,C\\D\r\nEND:VCALENDAR", lugar: "x\ny" });
  assert.match(t, /\r\nSUMMARY:Crónicas: A\\;B\\,C\\\\D\\nEND:VCALENDAR\r\n/);
  assert.match(t, /\r\nLOCATION:x\\ny\r\n/);
  assert.equal(t.split("END:VCALENDAR").length, 3); // la del título escapada y la del cierre
});

test("solo se enlaza a direcciones web", () => {
  assert.doesNotMatch(C.ics({ ...base, enlace: "javascript:alert(1)" }), /\r\nURL:/);
});

test("el nombre del fichero es legible y seguro", () => {
  assert.equal(C.nombre("La Subasta de la Mecha Corta"), "la-subasta-de-la-mecha-corta.ics");
  assert.equal(C.nombre("¿Dónde/está? <x>"), "donde-esta-x.ics");
  assert.equal(C.nombre(""), "sesion.ics");
});

import { readFileSync } from "node:fs";
const h = readFileSync(new URL("../index.html", import.meta.url), "utf8");

test("la página carga el módulo y lo guarda para abrir sin conexión", () => {
  assert.match(h, /<script src="calendario\.js\?v=\d+"><\/script>/);
});

test("la carta y la cabecera de la mesa ofrecen añadir la sesión al calendario", () => {
  const inv = h.slice(h.indexOf("function psInvite(){"), h.indexOf("function psInvite(){") + 4000);
  assert.ok(inv.includes("psCalBtn(sn)"));
  assert.ok(h.includes('<div id="ps-cal"></div>'));
  const f = h.slice(h.indexOf("function psCalBtn("), h.indexOf("function psCalBtn(") + 900);
  assert.ok(f.includes("CALENDARIO.ics("));
  assert.ok(f.includes("Añadir al calendario"));
});

test("el fichero se descarga desde la propia página, sin pasar por ningún servidor", () => {
  const f = h.slice(h.indexOf("function psCal("), h.indexOf("function psCal(") + 900);
  assert.ok(f.includes('new Blob([t],{type:"text/calendar;charset=utf-8"})'));
  assert.ok(f.includes("URL.createObjectURL"));
  assert.ok(f.includes("CALENDARIO.nombre("));
});
