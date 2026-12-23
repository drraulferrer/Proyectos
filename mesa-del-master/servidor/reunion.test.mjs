import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import "../reunion.js";
import "../calendario.js";
import "../fechas.js";
const R = globalThis.REUNION;
const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");
const U = "https://meet.google.com/abc-defg-hij";

test("solo vale un enlace https, con o sin el https:// escrito", () => {
  assert.equal(R.limpia(U), U);
  assert.equal(R.limpia("  meet.google.com/abc-defg-hij "), U);
  assert.equal(R.limpia("https://discord.gg/abc"), "https://discord.gg/abc");
  for (const x of ["", null, 5, "hola", "http://meet.google.com/a", "javascript:alert(1)", "data:text/html,x", "https://a:b@meet.google.com/x", "https://meet.google.com@malo.es/x", "https://local/x", "https://x.es/" + "a".repeat(400), "https://x.es/a b"]) assert.equal(R.limpia(x), "", String(x));
  assert.ok(!/["<>]/.test(R.limpia('https://x.es/"><img>')));
  assert.equal(R.limpia("https://meet.google.com/new"), "", "esa dirección abre una reunión distinta a cada uno");
  assert.equal(R.limpia("meet.new"), "");
});

test("dice de qué servicio es, sin fiarse de un nombre parecido", () => {
  assert.equal(R.servicio(U), "Google Meet");
  assert.equal(R.servicio("https://us02web.zoom.us/j/1"), "Zoom");
  assert.equal(R.servicio("https://discord.gg/a"), "Discord");
  assert.equal(R.servicio("https://meet.google.com.malo.es/a"), "meet.google.com.malo.es");
});

test("el mensaje sirve con fecha o sin ella, con sitio de jugadores o sin él", () => {
  const a = R.mensaje({ titulo: "La posada", cuando: "Sábado, 9 de enero, a las 18:00", enlace: U, sitio: "https://x.es/?m=a" });
  for (const x of ["«La posada»", "sábado, 9 de enero, a las 18:00", U, "https://x.es/?m=a"]) assert.ok(a.includes(x), x);
  const b = R.mensaje({ titulo: "La posada", enlace: U });
  assert.ok(b.includes(U) && !/undefined|null/.test(b) && !b.includes("sitio"));
  assert.match(R.correo("Sesión & más", "a\nb"), /^mailto:\?subject=Sesi%C3%B3n%20%26%20m%C3%A1s&body=a%0D%0Ab$/);
});

test("el calendario y el aviso de la fecha llevan la videollamada", () => {
  const i = globalThis.CALENDARIO.ics({ titulo: "T", fecha: "2027-01-09", enlace: "https://x.es/?m=a", reunion: U });
  assert.ok(i.includes("Videollamada: " + U) && i.includes("LOCATION:" + U));
  assert.ok(globalThis.CALENDARIO.ics({ fecha: "2027-01-09", lugar: "Casa", reunion: U }).includes("LOCATION:Casa"));
  assert.ok(!globalThis.CALENDARIO.ics({ fecha: "2027-01-09", reunion: "javascript:1" }).includes("javascript"));
  assert.ok(globalThis.FECHAS.aviso({ titulo: "T", clave: "2027-01-09", enlace: "https://x.es", reunion: U }).includes(U));
});

test("se abre fuera de la invitación y no revela a la videollamada el enlace de la mesa", () => {
  assert.ok(/<script src="reunion\.js\?v=\d+"><\/script>/.test(html));
  assert.ok((html.match(/data-reu-abre/g) || []).length >= 4, "panel, resumen, «Enlaces» y el que escucha");
  const L = html.match(/<a[^>]*data-reu-ir[^>]*>/g) || [];
  assert.ok(L.length >= 2);
  for (const a of L) assert.ok(a.includes('rel="noopener noreferrer"'), a);
});
