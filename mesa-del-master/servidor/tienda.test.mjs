/* Pruebas de tienda.js y de data/srd-equipo.json: el catálogo de equipo de la SRD 5.2.1, las monedas de la mochila y la compraventa. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import "../tienda.js";

const T = globalThis.TIENDA;
const crudo = JSON.parse(readFileSync(new URL("../data/srd-equipo.json", import.meta.url), "utf8"));
const CAT = T.limpia(crudo);
const de = (n) => CAT.find((a) => a.n === n);
const pagina = readFileSync(new URL("../index.html", import.meta.url), "utf8");
const oro = (n) => ({ n: "Monedas de oro", c: n, u: "" });
const plata = (n) => ({ n: "Monedas de plata", c: n, u: "" });
const cobre = (n) => ({ n: "Monedas de cobre", c: n, u: "" });

test("el catálogo trae el capítulo de equipo de la SRD con su atribución", () => {
  assert.match(crudo.fuente, /SRD 5\.2\.1/);
  assert.match(crudo.fuente, /CC-BY-4\.0/);
  assert.equal(CAT.length, crudo.art.length, "ninguna fila se descarta al sanearla");
  assert.equal(CAT.length, 234);
  const cuenta = (g) => CAT.filter((a) => a.g === g).length;
  assert.equal(cuenta("arma-s") + cuenta("arma-m"), 38);
  assert.equal(cuenta("arm-l") + cuenta("arm-m") + cuenta("arm-p") + cuenta("escudo"), 13);
  assert.equal(cuenta("herr"), 17);
  assert.equal(new Set(CAT.map((a) => a.n)).size, CAT.length, "sin nombres repetidos");
});

test("precios y pesos de la SRD, en piezas de cobre y en gramos", () => {
  assert.deepEqual([de("Daga").p, de("Daga").w], [200, 500]);
  assert.deepEqual([de("Cota de malla").p, de("Cota de malla").w], [7500, 27500]);
  assert.equal(de("Antorcha").p, 1);
  assert.equal(de("Cantimplora").p, 20);
  assert.equal(de("Armadura de placas").p, 150000);
  assert.equal(de("Aeronave").p, 4000000);
  assert.equal(de("Herramientas de soplador de vidrio").p, 3000);
  assert.equal(de("Flechas").l, 20);
  assert.match(de("Espada larga").u, /1d8 cortante; versátil \(1d10\); maestría: Debilitar/);
  assert.match(de("Poción de curación").d, /2d4 \+ 2 puntos de golpe\.$/);
  assert.match(de("Paquete de explorador de mazmorras").d, /abrojos, 10 antorchas.*yesquero\.$/);
});

test("limpia descarta lo que no es un artículo y no se fía de los tipos", () => {
  assert.deepEqual(T.limpia(null), []);
  assert.deepEqual(T.limpia({ art: "x" }), []);
  const L = T.limpia({ art: [{ n: "Cosa", g: "avent", p: 5 }, { n: "", g: "avent", p: 5 }, { n: "Gratis", g: "avent", p: 0 }, { n: "Rara", g: "inventado", p: 5 }, null, { n: "Lote", g: "munic", p: "100", l: "20", w: "500", m: 7, u: 3, d: ["x"] }] });
  assert.deepEqual(L, [{ n: "Cosa", g: "avent", p: 5 }, { n: "Lote", g: "munic", p: 100, w: 500, l: 20 }]);
});

test("el precio se escribe en las monedas más grandes que lo dan justo", () => {
  assert.equal(T.precio(200), "2 po");
  assert.equal(T.precio(20), "2 pp");
  assert.equal(T.precio(4), "4 pc");
  assert.equal(T.precio(125), "1 po, 2 pp y 5 pc");
  assert.equal(T.precio(1250), "12 po y 5 pp");
  assert.equal(T.precio(4000000), "40\u00a0000 po");
  assert.equal(T.precio(0), "0 pc");
  assert.equal(T.precio(-3), "0 pc");
});

test("el peso se escribe en kilos o en gramos", () => {
  assert.equal(T.peso(500), "0,5 kg");
  assert.equal(T.peso(27500), "27,5 kg");
  assert.equal(T.peso(2000), "2 kg");
  assert.equal(T.peso(250), "250 g");
  assert.equal(T.peso(null), "");
});

test("la bolsa suma las monedas de la mochila, con cualquier grafía", () => {
  assert.equal(T.bolsa([oro(15)]), 1500);
  assert.equal(T.bolsa([oro(1), plata(2), cobre(3), { n: "monedas de platino", c: 1 }, { n: "Monedas de electro", c: 2 }, { n: "Cuerda", c: 5 }]), 1223);
  assert.equal(T.bolsa([{ n: "Monedas de oro", c: null }, { n: "Monedas de oro", c: -4 }]), 0);
  assert.equal(T.bolsa(null), 0);
});

test("comprar descuenta las monedas y añade el objeto sin tocar la mochila de partida", () => {
  const antes = [oro(15), { n: "Daga", c: 2, u: "" }];
  const r = T.compra(antes, de("Cuerda"), 1);
  assert.equal(r.ok, true);
  assert.equal(r.paga, 100);
  assert.equal(r.queda, 1400);
  assert.deepEqual(antes, [oro(15), { n: "Daga", c: 2, u: "" }], "la de partida no cambia");
  assert.deepEqual(r.mochila.find((o) => o.n === "Monedas de oro"), oro(14));
  const cuerda = r.mochila.find((o) => o.n === "Cuerda");
  assert.equal(cuerda.c, 1);
  assert.match(cuerda.u, /^Como acción de utilizar, puedes hacer un nudo/);
  assert.ok(cuerda.u.length <= 300);
});

test("lo que ya se lleva se suma, y la munición entra por lotes", () => {
  const r = T.compra([oro(10), { n: "daga", c: 2, u: "La mía" }, { n: "Flechas", c: 7, u: "" }], de("Daga"), 2);
  assert.deepEqual(r.mochila.find((o) => o.n === "daga"), { n: "daga", c: 4, u: "La mía" });
  assert.equal(r.paga, 400);
  const f = T.compra(r.mochila, de("Flechas"), 2);
  assert.equal(f.mochila.find((o) => o.n === "Flechas").c, 47);
  assert.equal(f.paga, 200);
  const suelto = T.compra([oro(100), { n: "Cota de malla", c: null, u: "" }], de("Cota de malla"), 1);
  assert.equal(suelto.mochila.find((o) => o.n === "Cota de malla").c, 2, "lo que no se contaba pasa a contarse");
});

test("se paga sin cambiar monedas cuando se puede, y si no se cambia la más pequeña que sobre", () => {
  const r = T.compra([oro(2), plata(3), cobre(4)], de("Cantimplora"), 1);
  assert.deepEqual(T.monedas(r.mochila), { pc: 4, pp: 1, pe: 0, po: 2, ppt: 0 });
  const cambio = T.compra([oro(1)], de("Antorcha"), 1);
  assert.deepEqual(T.monedas(cambio.mochila), { pc: 9, pp: 9, pe: 0, po: 0, ppt: 0 });
  assert.equal(cambio.queda, 99);
  assert.ok(!cambio.mochila.some((o) => o.n === "Monedas de oro"), "la moneda que se queda a cero desaparece");
  const mezcla = T.compra([plata(1), oro(1)], { n: "Cosa", g: "avent", p: 15 }, 1);
  assert.deepEqual(T.monedas(mezcla.mochila), { pc: 5, pp: 9, pe: 0, po: 0, ppt: 0 });
  const platino = T.compra([{ n: "Monedas de platino", c: 2, u: "" }], de("Daga"), 1);
  assert.deepEqual(T.monedas(platino.mochila), { pc: 0, pp: 0, pe: 0, po: 8, ppt: 1 });
});

test("sin dinero no hay compra, y se dice cuánto falta", () => {
  const r = T.compra([oro(1), plata(5)], de("Espada larga"), 1);
  assert.deepEqual(r, { ok: false, por: "falta", falta: 1350 });
  assert.deepEqual(T.compra([], de("Daga"), 1), { ok: false, por: "falta", falta: 200 });
  assert.equal(T.compra([oro(9)], null, 1).ok, false);
  assert.equal(T.compra([oro(9)], de("Daga"), 0).paga, 200, "menos de uno es uno");
  assert.equal(T.compra([oro(999)], de("Daga"), 5000).paga, 200 * 99, "y como mucho 99 de una vez");
});

test("un servicio se paga pero no ocupa sitio en la mochila", () => {
  const r = T.compra([oro(1)], de("Noche de posada modesta"), 1);
  assert.equal(r.ok, true);
  assert.equal(r.queda, 50);
  assert.ok(!r.mochila.some((o) => /posada/i.test(o.n)));
  assert.equal(T.servicio(de("Lanzamiento de un truco")), true);
  assert.equal(T.servicio(de("Comida modesta")), true);
  assert.equal(T.servicio(de("Hogaza de pan")), false);
  assert.equal(T.servicio(de("Caballo de monta")), false);
});

test("el equipo se vende a mitad de precio", () => {
  const r = T.vende([oro(1), { n: "Espada larga", c: 2, u: "" }], de("Espada larga"), 1);
  assert.equal(r.ok, true);
  assert.equal(r.cobra, 750);
  assert.equal(r.queda, 850);
  assert.equal(r.mochila.find((o) => o.n === "Espada larga").c, 1);
  assert.deepEqual(T.monedas(r.mochila), { pc: 0, pp: 5, pe: 0, po: 8, ppt: 0 });
  const ultimo = T.vende([{ n: "Cota de malla", c: null, u: "" }], de("Cota de malla"), 1);
  assert.equal(ultimo.cobra, 3750);
  assert.ok(!ultimo.mochila.some((o) => o.n === "Cota de malla"), "lo último que queda sale de la mochila");
  assert.equal(T.monedas(ultimo.mochila).po, 37);
});

test("no se vende lo que no se lleva, ni un servicio, ni un lote incompleto", () => {
  assert.deepEqual(T.vende([oro(1)], de("Daga"), 1), { ok: false, por: "no" });
  assert.deepEqual(T.vende([{ n: "Daga", c: 1, u: "" }], de("Daga"), 3), { ok: false, por: "no" });
  assert.deepEqual(T.vende([{ n: "Flechas", c: 19, u: "" }], de("Flechas"), 1), { ok: false, por: "no" });
  assert.equal(T.vende([{ n: "Flechas", c: 45, u: "" }], de("Flechas"), 2).mochila.find((o) => o.n === "Flechas").c, 5);
  assert.deepEqual(T.vende([{ n: "Antorcha", c: 1, u: "" }], de("Antorcha"), 1), { ok: false, por: "nada" });
  assert.equal(T.vende([{ n: "Antorcha", c: 2, u: "" }], de("Antorcha"), 2).cobra, 1);
  assert.deepEqual(T.vende([oro(9)], de("Noche de posada modesta"), 1), { ok: false, por: "no" });
  assert.equal(T.lleva([{ n: "flechas", c: 45 }], de("Flechas")), 2);
  assert.equal(T.lleva([{ n: "Escudo", c: null }], de("Escudo")), 1);
  assert.equal(T.lleva([], de("Escudo")), 0);
});

test("ninguna línea de la mochila pasa de 9999, que es lo que admite la ficha", () => {
  const rico = T.vende([oro(9990), { n: "Aeronave", c: 1, u: "" }], de("Aeronave"), 1);
  assert.equal(rico.ok, true);
  assert.equal(rico.queda, 999000 + 2000000);
  const M = T.monedas(rico.mochila);
  assert.ok(M.po <= 9999 && M.po >= 9990, "el oro que no cabe pasa a platino");
  assert.equal(M.po * 100 + M.ppt * 1000, rico.queda);
  assert.deepEqual(T.compra([oro(50), { n: "Flechas", c: 9990, u: "" }], de("Flechas"), 1), { ok: false, por: "tope" });
  assert.equal(T.compra([oro(50), { n: "Flechas", c: 9979, u: "" }], de("Flechas"), 1).mochila.find((o) => o.n === "Flechas").c, 9999);
});

test("cada tienda tiene su surtido y todo el catálogo se vende en alguna", () => {
  const claves = T.TIENDAS.map((x) => x.k);
  assert.equal(claves[0], "todo");
  assert.equal(new Set(claves).size, claves.length);
  assert.equal(T.surtido(CAT, "todo", "ciudad").length, CAT.length);
  const visto = new Set();
  for (const k of claves.slice(1)) {
    const L = T.surtido(CAT, k, "ciudad");
    assert.ok(L.length >= 3, k);
    L.forEach((a) => visto.add(a.n));
  }
  assert.deepEqual(CAT.filter((a) => !visto.has(a.n)).map((a) => a.n), []);
  const armeria = T.surtido(CAT, "armeria", "pueblo").map((a) => a.n);
  assert.ok(armeria.includes("Espada larga") && armeria.includes("Cota de malla") && armeria.includes("Flechas"));
  assert.ok(!armeria.includes("Laúd"));
  assert.ok(T.surtido(CAT, "botica", "aldea").some((a) => a.n === "Poción de curación"));
  assert.deepEqual(T.surtido(CAT, "no existe", "aldea"), []);
  assert.deepEqual(T.surtido(null, "todo", "aldea"), []);
});

test("los conjuros de pago dependen del tamaño de la población, como en la SRD", () => {
  const con = (tam) => T.surtido(CAT, "templo", tam).filter((a) => a.g === "conj").map((a) => a.n);
  assert.deepEqual(con("aldea"), ["Lanzamiento de un truco", "Lanzamiento de un conjuro de nivel 1", "Lanzamiento de un conjuro de nivel 2"]);
  assert.equal(con("pueblo").length, 5);
  assert.equal(con("ciudad").length, 7);
  assert.equal(con("otra cosa").length, 3, "un tamaño desconocido cuenta como aldea");
});

test("buscar no distingue tildes ni mayúsculas", () => {
  assert.deepEqual(T.busca(CAT, "BASTON").map((a) => a.n), ["Bastón", "Canalizador arcano (bastón)", "Canalizador druídico (bastón de madera)"]);
  assert.equal(T.busca(CAT, "  ").length, CAT.length);
  assert.deepEqual(T.busca(CAT, "zzz"), []);
});

test("el estado de la tienda abierta se sanea al leerlo", () => {
  assert.deepEqual(T.estado({ k: "armeria", t: "pueblo", n: "  La Forja de <b>Durn</b>  " }), { k: "armeria", t: "pueblo", n: "La Forja de bDurn/b" });
  assert.deepEqual(T.estado({ k: "armeria" }), { k: "armeria", t: "pueblo", n: "" });
  assert.equal(T.estado({ k: "inventada", t: "pueblo" }), null);
  assert.equal(T.estado(null), null);
  assert.equal(T.estado("armeria"), null);
  assert.equal(T.estado({ k: "todo", t: "ciudad", n: "x".repeat(200) }).n.length, 60);
});

test("el máster IA recibe la tienda abierta con sus precios, y nada si está cerrada", () => {
  assert.equal(T.ctx(CAT, null), "");
  assert.equal(T.ctx([], { k: "armeria", t: "pueblo", n: "" }), "");
  const x = T.ctx(CAT, { k: "posada", t: "aldea", n: "El Ancla Rota" });
  assert.match(x, /^TIENDA ABIERTA EN LA ESCENA: El Ancla Rota \(posada, en una aldea\)\./);
  assert.match(x, /Jarra de cerveza 4 pc/);
  assert.match(x, /mitad de precio/);
  assert.ok(!/Espada larga/.test(x));
  assert.ok(T.ctx(CAT, { k: "todo", t: "ciudad", n: "" }).length <= 2600, "el catálogo entero se recorta");
});

test("la página carga el módulo y los datos", () => {
  assert.match(pagina, /<script src="tienda\.js\?v=\d+"><\/script>/);
  assert.match(pagina, /data\/srd-equipo\.json/);
  assert.match(pagina, /id="td"/);
});

test("fuera de su bloque, la página solo usa la tienda por window", () => {
  const ini = pagina.indexOf("/* ---- la tienda (tienda.js)"), fin = pagina.indexOf("/* ---- la votación de fechas en la página del jugador");
  assert.ok(ini > 0 && fin > ini);
  const fuera = pagina.slice(0, ini) + pagina.slice(fin);
  assert.deepEqual(fuera.match(/(?<![.\w])(?:tdDe|tdCarga|tdPinta|tdLista|tdBolsa|tdQuien|tdMueve|tdAbierta|TDA|TD)\b(?=[.(])/g) || [], []);
  assert.match(fuera, /window\.tdLinea\?window\.tdLinea\(hs\):""/);
  assert.match(fuera, /window\.tdDe\(s\)\?"Ver la tienda abierta":"Abrir la tienda"/);
});
