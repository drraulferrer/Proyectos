import { test } from "node:test";
import assert from "node:assert/strict";
import "../dirigir.js";

const D = globalThis.DIRIGIR;

test("las vistas de juego son la mesa, el mapa, el combate y el máster IA", () => {
  ["mesa", "mapa", "combate", "ia", "#mesa", "#ia"].forEach((h) => assert.equal(D.esJuego(h), true, h));
  ["panel", "historia", "historias", "personajes", "mapas", "ajustes", "", null, "mapa-completo"].forEach((h) => assert.equal(D.esJuego(h), false, String(h)));
});

test("«mapas» abre el mapa en modo taller y lo demás se queda como está", () => {
  assert.deepEqual(D.ruta("mapas"), { tab: "mapa", taller: true });
  assert.deepEqual(D.ruta("#mapas"), { tab: "mapa", taller: true });
  assert.deepEqual(D.ruta("mapa"), { tab: "mapa", taller: false });
  assert.deepEqual(D.ruta("historia"), { tab: "historia", taller: false });
  assert.deepEqual(D.ruta(""), { tab: "", taller: false });
});

test("el grupo lleva PG y los estados que tiene en el combate", () => {
  const party = [{ id: "a", name: "Brenna", hp: 10, max: 24 }, { id: "b", name: "", hp: 0, max: 8 }];
  const combate = [{ pcId: "a", conds: ["Envenenado", "Derribado"] }, { name: "Trasgo", conds: ["Asustado"] }];
  assert.deepEqual(D.grupo(party, combate), [
    { id: "a", n: "Brenna", hp: 10, max: 24, estados: ["Envenenado", "Derribado"] },
    { id: "b", n: "Sin nombre", hp: 0, max: 8, estados: [] },
  ]);
  assert.deepEqual(D.grupo(null, null), []);
});

test("los PG raros no rompen la barra", () => {
  const g = D.grupo([{ id: "x", name: "X", hp: "7", max: "abc" }, { id: "y", name: "Y", hp: -3, max: 5 }], []);
  assert.equal(g[0].hp, 7);
  assert.equal(g[0].max, 0);
  assert.equal(g[1].hp, 0);
  assert.equal(D.pct(g[0]), 0);
  assert.equal(D.pct({ hp: 5, max: 10 }), 50);
  assert.equal(D.pct({ hp: 15, max: 10 }), 100);
});

test("solo las misiones abiertas, con quien las encarga", () => {
  const q = [{ title: "Sellar el pozo", st: "abierta", giver: "Mara" }, { title: "Vieja", st: "hecha" }, { title: "", st: "abierta" }, { title: "Rescate", st: "abierta" }];
  assert.deepEqual(D.misiones(q), [{ t: "Sellar el pozo", de: "Mara" }, { t: "Rescate", de: "" }]);
  assert.deepEqual(D.misiones(undefined), []);
});

test("cada herramienta del mapa pertenece a un grupo de la barra, y mover y medir quedan fuera", () => {
  ["circulo", "cono", "linea", "cubo"].forEach((t) => assert.equal(D.grupoDe(t), "efectos", t));
  ["terd", "terc", "terw", "term", "terp", "terx"].forEach((t) => assert.equal(D.grupoDe(t), "terreno", t));
  ["fogr", "fogh"].forEach((t) => assert.equal(D.grupoDe(t), "niebla", t));
  assert.equal(D.grupoDe("rumbo"), "figuras");
  ["mover", "regla", "", null, "otra"].forEach((t) => assert.equal(D.grupoDe(t), "", String(t)));
});

test("la barra del mapa abre un solo grupo y dice qué herramienta sigue activa al cerrarlo", () => {
  const abierta = D.barraMapa({ tool: "cono", abierto: "efectos" });
  assert.deepEqual(abierta.filter((x) => x.abierto).map((x) => x.k), ["efectos"]);
  assert.equal(abierta.find((x) => x.k === "efectos").t, "Efectos");
  const cerrada = D.barraMapa({ tool: "cono", abierto: "" });
  assert.equal(cerrada.some((x) => x.abierto), false);
  assert.equal(cerrada.find((x) => x.k === "efectos").t, "Efectos: cono");
  assert.equal(cerrada.find((x) => x.k === "efectos").activo, true);
});

test("con figuras por colocar se abre «Figuras», donde está «Cancelar colocación»", () => {
  const b = D.barraMapa({ tool: "mover", abierto: "terreno", colocando: true });
  assert.deepEqual(b.filter((x) => x.abierto).map((x) => x.k), ["figuras"]);
});

test("la niebla puesta se ve sin abrir su grupo, y un grupo desconocido no abre nada", () => {
  assert.equal(D.barraMapa({ tool: "mover", niebla: true }).find((x) => x.k === "niebla").t, "Niebla: puesta");
  assert.equal(D.barraMapa({ tool: "mover" }).find((x) => x.k === "niebla").t, "Niebla");
  assert.equal(D.barraMapa({ tool: "mover", abierto: "loquesea" }).some((x) => x.abierto), false);
  assert.deepEqual(D.barraMapa().map((x) => x.k), ["niebla", "efectos", "terreno", "figuras", "mapa"]);
});

test("el panel lateral: el combate manda; sin IA y narrando tú, sale el grupo; lo elegido a mano se respeta", () => {
  assert.equal(D.panel("auto", { combate: true, narroYo: true }), "combate");
  assert.equal(D.panel("auto", { narroYo: true }), "lado");
  assert.equal(D.panel("auto", {}), "ia");
  assert.equal(D.panel("son", { combate: true }), "son");
  assert.equal(D.panel("raro", {}), "ia");
});
