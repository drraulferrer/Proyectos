/* Pruebas de mercado.js: cuándo abre y cierra la tienda el máster IA, las monedas que se ganan en la historia,
   la tienda prevista en cada capítulo y el dinero con el que parte cada personaje. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import "../tienda.js";
import "../recursos.js";
import "../dotacion.js";
import "../mercado.js";

const M = globalThis.MERCADO, T = globalThis.TIENDA, R = globalThis.RECURSOS;
const CAT = T.limpia(JSON.parse(readFileSync(new URL("../data/srd-equipo.json", import.meta.url), "utf8")));
const pagina = readFileSync(new URL("../index.html", import.meta.url), "utf8");
const oro = (c) => ({ n: "Monedas de oro", c, u: "" });

test("la marca abre una tienda con su tipo, su población y su nombre", () => {
  assert.deepEqual(M.lee("Llegáis.\n[TIENDA: herrería | aldea | La Forja de Durn]"), { abre: { k: "armeria", t: "aldea", n: "La Forja de Durn" }, cierra: false });
  assert.deepEqual(M.lee("[TIENDA: Botica | en una ciudad | El Alambique]").abre, { k: "botica", t: "ciudad", n: "El Alambique" });
  assert.deepEqual(M.lee("[tienda: posada]").abre, { k: "posada", t: "pueblo", n: "" });
  assert.deepEqual(M.lee("[TIENDA: mercado | ciudad]").abre, { k: "todo", t: "ciudad", n: "" });
  assert.deepEqual(M.lee("[TIENDA: La Rueca | pueblo]").abre, { k: "general", t: "pueblo", n: "La Rueca" }, "un tipo que no existe es el nombre de una tienda general");
});

test("cerrar la tienda, y respuestas sin marca", () => {
  for (const t of ["cerrar", "cerrada", "CERRAR."]) assert.deepEqual(M.lee("[TIENDA: " + t + "]"), { abre: null, cierra: true });
  for (const t of ["", null, "Pasáis junto a una tienda.", "[TIENDA:]", "[MAPA: tienda]"]) assert.deepEqual(M.lee(t), { abre: null, cierra: false });
  assert.deepEqual(M.lee("[TIENDA: cerrar]\n[TIENDA: templo | aldea]").abre.k, "templo", "si cierra una y abre otra, queda la otra");
});

test("artículos propios de la historia, con su precio y para qué sirven", () => {
  const e = M.lee("[TIENDA: general | pueblo | La Rueca | Mapa de la mina vieja (3 po): marca la galería inundada; Llave de repuesto (8 pp); Daga (1 pc); Humo (gratis)]").abre;
  assert.deepEqual(e.x, [{ n: "Mapa de la mina vieja", p: 300, u: "marca la galería inundada" }, { n: "Llave de repuesto", p: 80, u: "" }, { n: "Daga", p: 1, u: "" }]);
  const L = T.surtidoDe(CAT, e);
  assert.equal(L.filter((a) => a.n === "Daga").length, 0, "la tienda general no vende dagas y una inventada no se cuela con otro precio");
  assert.equal(L[0].n, "Mapa de la mina vieja");
  assert.equal(L[0].g, "hist");
  const r = T.atiende([oro(5)], CAT, R.limpia({ td: e }).td, { op: "c", n: "Mapa de la mina vieja", q: 1 });
  assert.ok(r.ok, "se compra también en el servidor, con lo que viaja en los recursos");
  assert.equal(r.pc, 300);
  assert.match(T.ctx(CAT, e), /Solo en esta tienda: Mapa de la mina vieja 3 po \(Marca la galería inundada\)/);
});

test("los artículos propios se sanean al leerlos", () => {
  const x = Array.from({ length: 9 }, (_, i) => ({ n: "Cosa " + i, p: 10, u: "" }));
  assert.equal(T.estado({ k: "general", x }).x.length, 4);
  assert.equal(T.estado({ k: "general", x: [{ n: "<b>", p: 1 }, { n: "A&\"B", p: 5 }, { n: "caro", p: 1e9 }, { n: "gratis", p: 0 }, null] }).x.map((a) => a.n).join(), "b,AB");
  assert.equal("x" in T.estado({ k: "general", x: "hola" }), false);
  assert.equal("x" in R.limpia({ td: { k: "general" } }).td, false);
});

test("la tienda prevista en el capítulo completa la que abre la IA", () => {
  const plan = M.tienda("general | aldea | La Rueca | Farol sordo (5 po): no lo ve la patrulla");
  assert.deepEqual(M.completa({ k: "general", t: "pueblo", n: "" }, plan), plan);
  assert.deepEqual(M.completa({ k: "general", t: "aldea", n: "la rueca" }, plan).x, plan.x);
  assert.deepEqual(M.completa({ k: "templo", t: "aldea", n: "" }, plan), { k: "templo", t: "aldea", n: "" });
  assert.deepEqual(M.completa({ k: "general", t: "aldea", n: "Otra" }, plan), { k: "general", t: "aldea", n: "Otra" });
});

test("varias marcas de tienda en la misma respuesta abren varias, y el capítulo puede prever varias", () => {
  const o = M.lee("Llegáis a la plaza.\n[TIENDA: herrería | ciudad | La Forja]\n[TIENDA: botica | aldea]\n[TIENDA: herrería | ciudad | Otra]\n[TIENDA: posada | ciudad | El Ganso]");
  assert.deepEqual(o.abre, { k: "armeria", t: "ciudad", n: "La Forja", o: [{ k: "botica", n: "" }, { k: "posada", n: "El Ganso" }] });
  assert.equal(o.cierra, false);
  const m = M.tienda("herrería | ciudad | La Forja // botica | ciudad | El Mortero | Sal negra (1 po): borra el rastro // nada");
  assert.deepEqual(m, { k: "armeria", t: "ciudad", n: "La Forja", o: [{ k: "botica", n: "El Mortero", x: [{ n: "Sal negra", p: 100, u: "borra el rastro" }] }] });
  assert.deepEqual(M.tienda(M.texto(m)), m);
  assert.equal(M.texto(m), "herrería y armería | ciudad | La Forja // botica | ciudad | El Mortero | Sal negra (1 po): borra el rastro");
  assert.equal(M.cuenta(m), "Varias tiendas, a elegir. La Forja, herrería y armería, en una ciudad. El Mortero, botica, en una ciudad. También vende: Sal negra (1 po), borra el rastro.");
  assert.deepEqual(M.leerCapitulo({ tienda: "herrería | pueblo // botica | pueblo" }).td, { k: "armeria", t: "pueblo", n: "", o: [{ k: "botica", n: "" }] });
  // la IA abre las dos sin nombre y heredan del capítulo lo que no dijo
  assert.deepEqual(M.completa({ k: "botica", t: "pueblo", n: "", o: [{ k: "armeria", n: "" }] }, m), { k: "botica", t: "ciudad", n: "El Mortero", x: m.o[0].x, o: [{ k: "armeria", n: "La Forja" }] });
  assert.match(M.ctxCapitulo({ td: m }, false), /\[tiendas previstas, a elegir: La Forja, herrería y armería, en una ciudad; El Mortero, botica, en una ciudad\]/);
  assert.match(M.aviso(m), /^🛒 Tiendas abiertas: La Forja y El Mortero\. En una ciudad\. Quien quiera puede entrar/);
  assert.match(M.marcas(1), /una línea \[TIENDA: …\] por cada una/);
  assert.match(M.encargo({}), / \/\/ /);
});

test("la tienda de un capítulo se escribe y se vuelve a leer igual", () => {
  const e = M.tienda("botica | ciudad | El Alambique | Sal negra (12 pp): borra el rastro; Vendas finas (1 po)");
  assert.deepEqual(M.tienda(M.texto(e)), e);
  assert.equal(M.cuenta(e), "El Alambique, botica, en una ciudad. También vende: Sal negra (1 po y 2 pp), borra el rastro; Vendas finas (1 po).");
  assert.equal(M.texto(null), "");
  for (const t of ["", "ninguna", "No", "-", null, 3, "no hay"]) assert.equal(M.tienda(t), null);
});

test("las monedas ganadas: a quién, cuánto y con tope según el nivel", () => {
  assert.deepEqual(M.monedas("[MONEDAS: Lía | 12 po y 5 pp]\n[MONEDAS: grupo | 1.500 pc]"), [{ a: "Lía", pc: 1250 }, { a: "", pc: 1500 }]);
  assert.deepEqual(M.monedas("[MONEDAS: todos | 30 monedas de oro]"), [{ a: "", pc: 3000 }]);
  assert.deepEqual(M.monedas("[MONEDAS: 20 po]"), [{ a: "", pc: 2000 }]);
  assert.deepEqual(M.monedas("[MONEDAS: Lía | muchas] [MONEDAS: Lía | 0 po] [MONEDAS: Lía | -5 po]"), []);
  assert.equal(M.monedas("[MONEDAS: grupo | 1 po]".repeat(9)).length, 4);
  assert.ok(M.tope(1) < M.tope(5) && M.tope(5) < M.tope(11) && M.tope(11) < M.tope(17));
});

test("el reparto entre el grupo no pierde ni crea monedas", () => {
  const P = [{ id: "a", name: "Lía", level: 1, mochila: [oro(2)] }, { id: "b", name: "Bran", level: 1, mochila: [] }, { id: "c", name: "Noa", level: 1 }];
  const r = M.paga(P, [{ a: "", pc: 1000 }], (n) => P.find((p) => p.name === n));
  assert.equal(r.reduce((s, x) => s + x.pc, 0), 1000);
  assert.deepEqual(r.map((x) => x.pc), [334, 333, 333]);
  assert.equal(T.bolsa(r[0].mochila), 534);
  assert.deepEqual(P[0].mochila, [oro(2)], "no toca al personaje");
  const uno = M.paga(P, [{ a: "Bran", pc: 500 }, { a: "Nadie", pc: 500 }], (n) => P.find((p) => p.name === n));
  assert.deepEqual(uno.map((x) => [x.id, x.pc]), [["b", 500]]);
  const mucho = M.paga(P, [{ a: "Bran", pc: 99999999 }], (n) => P.find((p) => p.name === n));
  assert.equal(mucho[0].pc, M.tope(1));
  assert.deepEqual(M.paga([], [{ a: "", pc: 5 }], () => null), []);
});

test("dinero de partida: clase, trasfondo y oficio", () => {
  const base = (p) => M.base(p, () => 0).pc;
  assert.equal(base({ cls: "Guerrero", bg: "Soldado", level: 1 }), 1800, "4 de la clase y 14 del trasfondo, como en la SRD");
  assert.ok(base({ cls: "Guerrero", bg: "Noble", level: 1 }) > base({ cls: "Guerrero", bg: "Ermitaño", level: 1 }));
  assert.ok(base({ cls: "", corr: { of: "Vende especias en el zoco" }, level: 1 }) > base({ cls: "", corr: { of: "Guarda el rebaño del pueblo" }, level: 1 }));
  assert.ok(base({ level: 1 }) > 0, "nadie parte con las manos vacías");
  assert.equal(base({ cls: "Guerrero", bg: "Soldado", level: 5 }), 1800 + 52500, "SRD, equipo inicial a niveles superiores: 500 po más 1d10 × 25");
  assert.equal(base({ cls: "Guerrero", bg: "Soldado", level: 11 }), 1800 + 525000);
  assert.equal(base({ cls: "Guerrero", bg: "Soldado", level: 17 }), 1800 + 2025000);
});

test("el dinero de partida se da una vez y no toca al que ya lo trae", () => {
  const P = [{ id: "a", level: 1, cls: "Guerrero", bg: "Soldado", mochila: [{ n: "Daga", c: 1, u: "" }] }, { id: "b", level: 1, cls: "Mago", mochila: [oro(3)] }, { id: "c", level: 1, din: 1, mochila: [] },
    { id: "d", level: 5, cls: "Guerrero", bg: "Soldado", mochila: globalThis.DOTACION.equipo("Guerrero", "Soldado") }];
  const r = M.reparto(P, () => 0);
  assert.deepEqual(r.map((x) => [x.id, x.pc]), [["a", 1800], ["b", 0], ["d", 52500]]);
  assert.equal(r[0].mochila[0].n, "Daga");
  assert.equal(T.bolsa(r[0].mochila), 1800);
  assert.equal(T.bolsa(r[2].mochila), 1800 + 52500, "con el equipo del asistente y nivel 5 solo falta lo del nivel");
});

test("el generador pide tiendas en las pausas, formas de ganar dinero y, si se quiere, una al empezar", () => {
  const t = M.encargo({ inicio: true }), sin = M.encargo({ inicio: false });
  assert.match(t, /«tienda»/); assert.match(t, /«monedas»/); assert.match(t, /capítulo 1/);
  assert.doesNotMatch(sin, /capítulo 1/);
  for (const x of ["armería", "botica", "templo", "posada"]) assert.ok(t.includes(x), x);
  assert.match(M.FORMA_CAP, /"tienda":""/);
  assert.deepEqual(M.leerCapitulo({ tienda: "botica | aldea | La Raíz", monedas: "  Guardar el puente una noche: 5 po cada uno. " }), { td: { k: "botica", t: "aldea", n: "La Raíz" }, mon: "Guardar el puente una noche: 5 po cada uno." });
  assert.deepEqual(M.leerCapitulo({ tienda: "ninguna", monedas: "ninguna" }), {});
  assert.deepEqual(M.leerCapitulo(null), {});
});

test("el máster IA sabe qué tienda toca, cuánto lleva cada uno y cómo abrirla", () => {
  const c = { td: M.tienda("botica | aldea | La Raíz"), mon: "Guardar el puente: 5 po." };
  assert.match(M.ctxCapitulo(c, false), /\[tienda prevista: La Raíz, botica, en una aldea\]/);
  assert.match(M.ctxCapitulo(c, false), /\[cómo ganar monedas: Guardar el puente: 5 po\.\]/);
  assert.match(M.ctxCapitulo(c, true), /antes de partir/);
  assert.equal(M.ctxCapitulo({}, true), "");
  assert.equal(M.ctxDinero([{ name: "Lía", mochila: [oro(12)] }, { name: "Bran" }]), "DINERO DE CADA PERSONAJE: Lía, 12 po; Bran, sin monedas.");
  assert.equal(M.ctxDinero([]), "");
  const t = M.marcas(3);
  assert.match(t, /\[TIENDA: tipo \| población \| nombre\]/); assert.match(t, /\[TIENDA: cerrar\]/); assert.match(t, /\[MONEDAS: /);
  assert.match(t, /cada jugador decide/);
});

test("lo que se cuenta en el chat", () => {
  assert.match(M.aviso({ k: "botica", t: "aldea", n: "La Raíz" }), /^🛒 Tienda activa: La Raíz\. Botica, en una aldea\. /);
  assert.match(M.aviso({ k: "botica", t: "aldea", n: "" }), /^🛒 Tienda activa: Botica\. En una aldea\. /);
  assert.equal(M.dicho([{ name: "Lía", pc: 334 }, { name: "Bran", pc: 333 }]), "💰 Lía recibe 3 po, 3 pp y 4 pc. Bran recibe 3 po, 3 pp y 3 pc.");
  assert.equal(M.dicho([]), "");
});

test("la página usa el módulo en el modo automático, el generador y el móvil", () => {
  assert.match(pagina, /<script src="mercado\.js\?v=\d+"><\/script>/);
  assert.match(pagina, /MAPA\|COMBATE[^)]*TIENDA\|MONEDAS/, "las marcas no se leen en voz alta ni llegan al chat");
  assert.match(pagina, /id="ps-td"/); assert.match(pagina, /data-td-no/);
  assert.match(pagina, /id="gen-td"/); assert.match(pagina, /id="gen-td0"/);
  assert.match(pagina, /"td","mon"/, "al crear la historia se guardan con el capítulo");
});
