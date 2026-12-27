/* Pruebas de tienda.js y de data/srd-equipo.json: el catálogo de equipo de la SRD 5.2.1, las monedas de la mochila y la compraventa. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, existsSync, statSync } from "node:fs";
import { createHash } from "node:crypto";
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

test("el surtido se ordena por nombre o por precio sin tocar la lista que recibe", () => {
  const L = ["Daga", "Bastón", "Ácido", "Espada larga", "Antorcha", "Escalera", "Aceite"].map(de);
  const antes = L.map((a) => a.n);
  assert.deepEqual(T.ORDEN.map((o) => o[0]), ["tipo", "nombre", "barato", "caro"]);
  assert.deepEqual(T.ordena(L, "nombre").map((a) => a.n), ["Aceite", "Ácido", "Antorcha", "Bastón", "Daga", "Escalera", "Espada larga"], "la tilde no manda «Ácido» al final");
  assert.deepEqual(T.ordena(L, "barato").map((a) => a.n), ["Antorcha", "Aceite", "Escalera", "Bastón", "Daga", "Espada larga", "Ácido"], "a igual precio, por nombre");
  assert.deepEqual(T.ordena(L, "caro").map((a) => a.n), ["Ácido", "Espada larga", "Daga", "Bastón", "Aceite", "Escalera", "Antorcha"]);
  assert.deepEqual(T.ordena(L, "tipo").map((a) => a.n), antes);
  assert.deepEqual(T.ordena(L, "loquesea").map((a) => a.n), antes);
  assert.deepEqual(L.map((a) => a.n), antes);
  assert.equal(T.ordena(L, "caro")[1], de("Espada larga"), "devuelve los mismos artículos, no copias");
  assert.deepEqual(T.ordena(null, "nombre"), []);
});

test("lo que se puede pagar: el precio por la cantidad no pasa de lo que hay en la bolsa", () => {
  const L = ["Daga", "Bastón", "Espada larga", "Antorcha"].map(de);
  assert.deepEqual(T.alAlcance(L, 200, 1).map((a) => a.n), ["Daga", "Bastón", "Antorcha"]);
  assert.deepEqual(T.alAlcance(L, 200, 2).map((a) => a.n), ["Bastón", "Antorcha"], "dos dagas son 4 po");
  assert.deepEqual(T.alAlcance(L, 0, 1), []);
  assert.deepEqual(T.alAlcance(L, 1500, "x").map((a) => a.n), ["Daga", "Bastón", "Espada larga", "Antorcha"], "una cantidad rara cuenta como una");
  assert.equal(T.alAlcance(L, 200, 1)[0], de("Daga"));
});

test("el estado de la tienda abierta se sanea al leerlo", () => {
  assert.deepEqual(T.estado({ k: "armeria", t: "pueblo", n: "  La Forja de <b>Durn</b>  " }), { k: "armeria", t: "pueblo", n: "La Forja de bDurn/b" });
  assert.deepEqual(T.estado({ k: "armeria" }), { k: "armeria", t: "pueblo", n: "" });
  assert.equal(T.estado({ k: "inventada", t: "pueblo" }), null);
  assert.equal(T.estado(null), null);
  assert.equal(T.estado("armeria"), null);
  assert.equal(T.estado({ k: "todo", t: "ciudad", n: "x".repeat(200) }).n.length, 60);
});

const LLAVE = { n: "Llave del sótano", p: 80, u: "abre la trampilla" };
const MERCADO3 = { k: "armeria", t: "ciudad", n: "La Forja", o: [{ k: "botica", n: "" }, { k: "posada", n: "El Ganso", x: [LLAVE] }] };

test("una escena puede tener varias tiendas abiertas: la primera manda y las demás van en «o»", () => {
  const m = T.dePuestos([{ k: "armeria", t: "ciudad", n: "La Forja" }, { k: "botica", t: "aldea", n: "" }, { k: "posada", n: "El Ganso", x: [LLAVE] }]);
  assert.deepEqual(m, MERCADO3);
  assert.deepEqual(T.estado(m), m, "pasa entera por el saneado");
  assert.deepEqual(T.puestos(m), [{ k: "armeria", t: "ciudad", n: "La Forja" }, { k: "botica", t: "ciudad", n: "" }, { k: "posada", t: "ciudad", n: "El Ganso", x: [LLAVE] }], "todas comparten la población de la primera");
  assert.deepEqual(T.puestos({ k: "botica", t: "aldea", n: "" }), [{ k: "botica", t: "aldea", n: "" }]);
  assert.deepEqual(T.puestos(null), []);
  assert.equal(T.dePuestos([]), null);
  assert.deepEqual(T.estado({ k: "botica", t: "aldea", n: "", o: [] }), { k: "botica", t: "aldea", n: "" }, "sin otras, queda como una tienda sola");
  assert.deepEqual(T.estado({ k: "armeria", t: "pueblo", n: "", o: [{ k: "armeria", n: "Otra forja" }, { k: "nada" }, null, "x", { k: "botica", n: 7 }] }).o, [{ k: "botica", n: "" }], "ni repetidas ni tipos que no existen");
  const muchas = T.estado({ k: "general", t: "pueblo", n: "", o: T.TIENDAS.map((x) => ({ k: x.k })) });
  assert.equal(T.puestos(muchas).length, T.PUESTOS);
  assert.equal(T.PUESTOS, 6);
});

test("se añade y se quita una tienda de las abiertas sin tocar lo que se recibe", () => {
  const una = { k: "armeria", t: "pueblo", n: "La Forja" }, copia = JSON.stringify(una);
  const dos = T.conPuesto(una, { k: "botica", n: "El Mortero" });
  assert.deepEqual(dos, { k: "armeria", t: "pueblo", n: "La Forja", o: [{ k: "botica", n: "El Mortero" }] });
  assert.equal(JSON.stringify(una), copia);
  assert.deepEqual(T.conPuesto(dos, { k: "botica", n: "Otro nombre" }).o, [{ k: "botica", n: "Otro nombre" }], "la que ya estaba se cambia, no se repite");
  assert.deepEqual(T.conPuesto(dos, { k: "armeria", n: "" }), { k: "armeria", t: "pueblo", n: "", o: [{ k: "botica", n: "El Mortero" }] }, "también la primera, sin perder su sitio");
  assert.deepEqual(T.conPuesto(null, { k: "posada", t: "aldea", n: "" }), { k: "posada", t: "aldea", n: "" });
  assert.deepEqual(T.sinPuesto(dos, "botica"), una);
  assert.deepEqual(T.sinPuesto(dos, "armeria"), { k: "botica", t: "pueblo", n: "El Mortero" }, "si se cierra la primera, la siguiente ocupa su sitio");
  assert.equal(T.sinPuesto(una, "armeria"), null);
  assert.deepEqual(T.sinPuesto(dos, "templo"), dos);
  assert.deepEqual(T.conPoblacion(dos, "ciudad"), { k: "armeria", t: "ciudad", n: "La Forja", o: [{ k: "botica", n: "El Mortero" }] });
  assert.equal(T.conPoblacion(null, "ciudad"), null);
});

test("cómo se nombran varias tiendas y qué vende el conjunto", () => {
  assert.equal(T.nombres(MERCADO3), "La Forja, Botica y El Ganso");
  assert.equal(T.nombres({ k: "botica", t: "aldea", n: "" }), "Botica");
  assert.equal(T.nombres(null), "");
  assert.equal(T.sitio(MERCADO3), "En una ciudad");
  assert.equal(T.sitio(null), "");
  const todo = T.surtidoTodo(CAT, MERCADO3).map((a) => a.n);
  for (const n of ["Daga", "Poción de curación", "Jarra de cerveza", "Llave del sótano"]) assert.ok(todo.includes(n), n);
  assert.ok(!todo.includes("Laúd"));
  assert.equal(new Set(todo).size, todo.length, "lo que venden dos tiendas sale una vez");
  assert.deepEqual(T.surtidoTodo(CAT, { k: "botica", t: "aldea", n: "" }), T.surtidoDe(CAT, { k: "botica", t: "aldea", n: "" }));
});

test("con varias abiertas se compra lo que venda cualquiera, y se dice dónde", () => {
  const b = T.atiende([oro(60)], CAT, MERCADO3, { op: "c", n: "Poción de curación" });
  assert.equal(b.ok, true);
  assert.equal(b.en, "", "la botica no tiene nombre");
  assert.equal(T.atiende([oro(60)], CAT, MERCADO3, { op: "c", n: "Daga" }).en, "La Forja");
  const ll = T.atiende([oro(60)], CAT, MERCADO3, { op: "c", n: "Llave del sótano" });
  assert.deepEqual([ll.ok, ll.en, ll.pc], [true, "El Ganso", 80]);
  assert.equal(T.atiende([oro(60)], CAT, MERCADO3, { op: "c", n: "Laúd" }).por, "fuera");
  assert.equal(T.motivo({ ok: false, por: "fuera" }), "Aquí no venden eso.");
  assert.equal(T.atiende([oro(60)], CAT, { k: "armeria", t: "pueblo", n: "La Forja" }, { op: "c", n: "Daga" }).en, "La Forja");
});

test("el máster IA recibe todas las tiendas abiertas, cada una con lo suyo", () => {
  const t = T.ctx(CAT, MERCADO3);
  assert.match(t, /^TIENDAS ABIERTAS EN LA ESCENA \(3\): La Forja \(herrería y armería\); botica; El Ganso \(posada\)\. En una ciudad\./);
  assert.match(t, /cada jugador elige en cuál entra/i);
  assert.match(t, / El Ganso: solo aquí, Llave del sótano 8 pp \(Abre la trampilla\); Jarra de cerveza 4 pc/);
  assert.match(t, / La Forja: Bastón 2 pp; Daga 2 po/);
  for (const x of ["Daga 2 po", "Poción de curación 50 po", "Jarra de cerveza 4 pc"]) assert.ok(t.includes(x), x);
  assert.ok(t.length <= 2600, "cabe en lo que se le manda: " + t.length);
  assert.match(T.ctx(CAT, { k: "botica", t: "aldea", n: "" }), /^TIENDA ABIERTA EN LA ESCENA: /, "una sola se cuenta como antes");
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

test("un pedido del móvil se sanea y viaja como una clave corta", () => {
  assert.deepEqual(T.pedido({ op: "c", n: " Daga ", q: "2" }), { op: "c", n: "Daga", q: 2 });
  assert.deepEqual(T.pedido({ op: "v", n: "Daga" }), { op: "v", n: "Daga", q: 1 });
  assert.equal(T.pedido({ op: "regala", n: "Daga" }), null);
  assert.equal(T.pedido({ op: "c", n: "" }), null);
  assert.equal(T.pedido("Daga"), null);
  assert.equal(T.pedido({ op: "c", n: "Daga", q: 5000 }).q, 99);
  assert.equal(T.clave({ op: "c", n: "Daga", q: 2 }), "tie:c:2:Daga");
  assert.deepEqual(T.deClave("tie:v:12:Canalizador arcano (orbe)"), { op: "v", n: "Canalizador arcano (orbe)", q: 12 });
  assert.equal(T.deClave("Daga"), null);
  assert.equal(T.deClave("tie:x:1:Daga"), null);
  assert.equal(T.deClave("ras:Furia"), null);
});

test("la tienda abierta atiende el pedido de un jugador", () => {
  const forja = { k: "armeria", t: "pueblo", n: "La Forja" };
  const r = T.atiende([oro(10)], CAT, forja, { op: "c", n: "Daga", q: 2 }, 40);
  assert.equal(r.ok, true);
  assert.deepEqual([r.op, r.q, r.pc, r.queda, r.clave, r.a.n], ["c", 2, 400, 600, "tie:c:2:Daga", "Daga"]);
  assert.equal(r.mochila.find((o) => o.n === "Daga").c, 2);
  const v = T.atiende(r.mochila, CAT, forja, { op: "v", n: "Daga", q: 1 }, 40);
  assert.deepEqual([v.ok, v.pc, v.queda, v.clave], [true, 100, 700, "tie:v:1:Daga"]);
});

test("y rechaza lo que no toca, diciendo por qué", () => {
  const forja = { k: "armeria", t: "pueblo", n: "" };
  const por = (m, td, b, tope) => T.atiende(m, CAT, td, b, tope).por;
  assert.equal(por([oro(10)], null, { op: "c", n: "Daga" }), "cerrada");
  assert.equal(por([oro(10)], { k: "inventada" }, { op: "c", n: "Daga" }), "cerrada");
  assert.equal(por([oro(10)], forja, { n: "Daga" }), "no");
  assert.equal(por([oro(10)], forja, { op: "c", n: "Laúd" }), "fuera", "la herrería no vende laúdes");
  assert.equal(por([oro(10)], forja, { op: "c", n: "Objeto inventado" }), "fuera");
  assert.equal(por([oro(1)], forja, { op: "c", n: "Cota de malla" }), "falta");
  assert.equal(T.atiende([oro(1)], CAT, forja, { op: "c", n: "Cota de malla" }).falta, 7400);
  assert.equal(por([oro(10)], forja, { op: "v", n: "Daga" }), "no");
  assert.equal(por([oro(10)], { k: "templo", t: "aldea", n: "" }, { op: "c", n: "Lanzamiento de un conjuro de nivel 3" }), "fuera", "en una aldea no hay quien lo lance");
  const llena = Array.from({ length: 39 }, (x, i) => ({ n: "Cosa " + i, c: 1, u: "" })).concat([oro(10)]);
  assert.equal(por(llena, forja, { op: "c", n: "Daga" }, 40), "llena");
  assert.equal(T.atiende(llena, CAT, forja, { op: "c", n: "Daga" }, 41).ok, true);
  assert.equal(T.atiende(llena.slice(1).concat([{ n: "Daga", c: 1, u: "" }]), CAT, forja, { op: "c", n: "Daga" }, 40).ok, true, "lo que ya lleva no ocupa línea nueva");
});

test("lo que se cuenta de una compra y por qué no se pudo", () => {
  const forja = { k: "armeria", t: "pueblo", n: "La Forja" }, posada = { k: "posada", t: "aldea", n: "" };
  assert.equal(T.hecho(T.atiende([oro(10)], CAT, forja, { op: "c", n: "Daga", q: 2 })), "compra 2 × Daga por 4 po");
  assert.equal(T.hecho(T.atiende([oro(10), { n: "Daga", c: 1, u: "" }], CAT, forja, { op: "v", n: "Daga" })), "vende Daga por 1 po");
  assert.equal(T.hecho(T.atiende([oro(10)], CAT, posada, { op: "c", n: "Jarra de cerveza" })), "paga Jarra de cerveza por 4 pc");
  assert.equal(T.hecho({ ok: false }), "");
  const m = (mo, td, b, tope) => T.motivo(T.atiende(mo, CAT, td, b, tope));
  assert.equal(m([oro(1)], forja, { op: "c", n: "Cota de malla" }), "Te faltan 74 po para Cota de malla.");
  assert.equal(m([], posada, { op: "c", n: "Comida miserable" }), "Te falta 1 pc para Comida miserable.");
  assert.equal(m([oro(1)], forja, { op: "v", n: "Daga" }), "No llevas eso.");
  assert.equal(m([oro(1)], null, { op: "c", n: "Daga" }), "Ahora no hay ninguna tienda abierta.");
  assert.equal(m([oro(1)], forja, { op: "c", n: "Laúd" }), "Aquí no venden eso.");
  assert.equal(m([{ n: "Antorcha", c: 1, u: "" }], { k: "general", t: "pueblo" }, { op: "v", n: "Antorcha" }), "Por eso no dan nada.");
  assert.equal(T.motivo({ ok: false, por: "llena" }), "No te cabe nada más en la mochila. Pide al máster que haga sitio.");
  assert.equal(T.motivo({ ok: false, por: "tope" }), "No puedes llevar más de 9999 de lo mismo.");
  assert.equal(T.motivo({ ok: true }), "");
});

test("lo que se puede llevar en la mochila pasa entero por el filtro de los recursos", async () => {
  await import("../recursos.js");
  const R = globalThis.RECURSOS;
  for (const a of CAT.filter((x) => !T.servicio(x))) {
    const o = R.objeto({ n: a.n, c: 1, u: T.uso(a) });
    assert.equal(o.n, a.n, a.n);
    assert.ok(o.u.length > 0 || !T.uso(a), a.n);
  }
  assert.deepEqual(R.limpia({ td: { k: "armeria", t: "ciudad", n: "La <b>Forja</b>" } }).td, { k: "armeria", t: "ciudad", n: "La bForja/b" });
  assert.deepEqual(R.limpia({ td: { k: "posada" } }).td, { k: "posada", t: "pueblo", n: "" });
  assert.equal(R.limpia({ td: { k: "Posada 1" } }).td, undefined);
  assert.equal(R.limpia({ td: "posada" }).td, undefined);
  assert.equal(R.limpia({}).td, undefined);
});

test("el rótulo que ve el jugador: el nombre que le puso el máster o el tipo de tienda", () => {
  assert.equal(T.titulo({ k: "armeria", t: "pueblo", n: "La Forja" }), "La Forja");
  assert.equal(T.lugar({ k: "armeria", t: "pueblo", n: "La Forja" }), "Herrería y armería, en un pueblo");
  assert.equal(T.titulo({ k: "armeria", t: "ciudad", n: "" }), "Herrería y armería");
  assert.equal(T.lugar({ k: "armeria", t: "ciudad", n: "" }), "En una ciudad");
  assert.equal(T.titulo({ k: "todo", t: "aldea", n: "" }), "Mercado");
  assert.equal(T.titulo(null), "");
  assert.equal(T.lugar({ k: "inventada" }), "");
});

/* El fallo del 27-dic-2026: tienda.js cambió y la página siguió pidiendo ?v=5, así que el móvil que lo tenía guardado recibió hasta una hora el módulo viejo con la página nueva. */
test("la página pide tienda.js con la marca de su contenido", () => {
  const marca = parseInt(createHash("sha256").update(readFileSync(new URL("../tienda.js", import.meta.url))).digest("hex").slice(0, 8), 16);
  const m = /<script src="tienda\.js\?v=(\d+)"><\/script>/.exec(pagina);
  assert.ok(m, "la página carga tienda.js sin ?v=");
  assert.equal(+m[1], marca, "tienda.js ha cambiado: en index.html toca tienda.js?v=" + marca);
});

test("la página carga el módulo y los datos", () => {
  assert.match(pagina, /<script src="tienda\.js\?v=\d+"><\/script>/);
  assert.match(pagina, /data\/srd-equipo\.json/);
  assert.match(pagina, /id="td"/);
});

test("la foto de un artículo sale de su nombre y solo pasa si tiene buena pinta", () => {
  assert.equal(T.slug("Útiles de envenenador"), "utiles-de-envenenador");
  assert.equal(T.slug("Canalizador druídico (rama de muérdago)"), "canalizador-druidico-rama-de-muerdago");
  assert.equal(T.slug("  Ácido  "), "acido");
  assert.equal(T.slug("¡¿?!"), "");
  assert.equal(T.foto({ i: "acido" }), "img/tienda/acido.webp");
  assert.equal(T.foto({ n: "Ácido" }), "");
  assert.equal(T.foto(null), "");
  const art = (i) => T.limpia({ art: [{ n: "Ácido", g: "avent", p: 2500, i }] })[0];
  assert.equal(art("acido").i, "acido");
  for (const malo of ["../secreto", "a b", "Ácido", "x".repeat(61), 7, "a/b", "a.webp"]) assert.equal(art(malo).i, undefined, String(malo));
});

test("cada foto del catálogo existe, pesa poco y no sobra ninguna", () => {
  const dir = new URL("../img/tienda/", import.meta.url);
  const hay = existsSync(dir) ? readdirSync(dir).filter((f) => !f.startsWith(".")) : [];
  const usadas = new Set();
  for (const a of CAT.filter((x) => x.i)) {
    assert.equal(a.i, T.slug(a.n), a.n);
    assert.ok(hay.includes(a.i + ".webp"), "falta img/tienda/" + a.i + ".webp");
    assert.ok(statSync(new URL(a.i + ".webp", dir)).size < 60000, a.i + " pesa demasiado");
    usadas.add(a.i + ".webp");
  }
  assert.deepEqual(hay.filter((f) => !usadas.has(f)), [], "fotos que no usa ningún artículo");
});

test("la botica es la tienda de prueba: todo lo que vende tiene su foto", () => {
  const botica = T.surtido(CAT, "botica", "ciudad");
  assert.equal(botica.length, 17);
  assert.deepEqual(botica.filter((a) => !T.foto(a)).map((a) => a.n), []);
});

test("todo el catálogo tiene su foto y ninguna se repite", () => {
  const fotos = crudo.art.map((a) => T.foto(a));
  assert.equal(fotos.length, 234);
  assert.deepEqual(crudo.art.filter((a) => !T.foto(a)).map((a) => a.n), []);
  assert.equal(new Set(fotos).size, fotos.length);
});

test("la tienda se pinta en tarjetas, con la foto cuando la hay", () => {
  assert.match(pagina, /\.td-l\{[^}]*display:grid/);
  assert.match(pagina, /class="td-f"/);
  assert.match(pagina, /TDA\.foto\(a\)/);
  assert.match(pagina, /loading="lazy"/);
});

test("la tienda deja ordenar y quedarse con lo que se puede pagar, y su cabecera cabe en poco", () => {
  assert.match(pagina, /id="td-o"/, "falta el desplegable de orden");
  assert.match(pagina, /TDA\.ORDEN/);
  assert.match(pagina, /TDA\.ordena\(/);
  assert.match(pagina, /id="td-pg"/, "falta la casilla de lo que se puede pagar");
  assert.match(pagina, /TDA\.alAlcance\(/);
  assert.match(pagina, /\.td-c\{[^}]*display:grid/, "buscar, ordenar y cantidad van en una sola fila");
  assert.doesNotMatch(pagina, /class="wide">Buscar<input id="td-q"/, "el buscador ya no ocupa una fila entera");
  assert.doesNotMatch(pagina, /\.td-l\{[^}]*max-height:54dvh/, "la lista ya no se queda en media pantalla");
  assert.match(pagina, /\.td-l\{[^}]*flex:1/);
  for (const id of ["td-q", "td-o", "td-n"]) assert.match(pagina, new RegExp("<label[^>]*>[^<]+<(?:input|select) id=\"" + id + "\""), id + " se queda sin rótulo a la vista");
});

test("la página deja abrir varias tiendas y elegir entre ellas", () => {
  assert.match(pagina, /data-td-s="/, "el jugador no tiene botones para cambiar de tienda");
  assert.match(pagina, /aria-label="Tiendas abiertas"/);
  assert.match(pagina, /TDA\.puestos\(/);
  assert.match(pagina, /TDA\.conPuesto\(/, "el máster no añade una tienda a las abiertas");
  assert.match(pagina, /TDA\.sinPuesto\(/);
  assert.match(pagina, /data-td-x="/, "el máster no puede cerrar una de las abiertas");
  assert.match(pagina, /Tiendas abiertas:/);
  assert.match(pagina, /\.td-s\{[^}]*overflow-x:auto/, "con muchas tiendas la fila de botones se desliza, no se parte");
  assert.doesNotMatch(pagina, /if\(\$\("#td-ia"\)\.checked\)tdAbierta\(\);tdLista\(\)/, "cambiar de tipo mirando el catálogo no debe abrir otra tienda");
});

test("la tienda está a la vista en la cabecera de «Jugar»", () => {
  assert.match(pagina, /data-pt-open[^\n]*?\(window\.TIENDA\?'<button type="button" data-td-abre>Tienda<\/button>':""\)/);
});

test("la página publica la tienda abierta, recoge las compras del móvil y deja comprar al jugador", () => {
  assert.match(pagina, /window\.tdDe\?window\.tdDe\(s\):null/, "la tienda viaja con los recursos de cada personaje");
  assert.match(pagina, /window\.tdUso\?window\.tdUso\(p,raw\):null/, "la app del máster repite la compra en su mochila");
  assert.match(pagina, /window\.tdCat\(\)\.then\(sigue\)/, "y espera al catálogo antes de apuntarla");
  assert.match(pagina, /data-td-jug/);
  assert.match(pagina, /\{k:"tie",op:compra\?"c":"v",n:a\.n,q:TD\.n\}/);
});

test("fuera de su bloque, la página solo usa la tienda por window", () => {
  const ini = pagina.indexOf("/* ---- la tienda (tienda.js)"), fin = pagina.indexOf("/* ---- la votación de fechas en la página del jugador");
  assert.ok(ini > 0 && fin > ini);
  const fuera = pagina.slice(0, ini) + pagina.slice(fin);
  assert.deepEqual(fuera.match(/(?<![.\w])(?:tdDe|tdCarga|tdPinta|tdPintaJug|tdLista|tdTarjeta|tdFoto|tdBolsa|tdQuien|tdMoch|tdMueve|tdMueveJug|tdAbierta|tdJug|tdDlg|TDA|TD)\b(?=[.(])/g) || [], []);
  assert.match(fuera, /window\.tdLinea\?window\.tdLinea\(hs\):""/);
  assert.match(fuera, /window\.tdDe\(s\)\?'<button type="button" data-td-abre>'\+\(TIENDA\.puestos\(window\.tdDe\(s\)\)\.length>1\?"Ver las tiendas abiertas":"Ver la tienda abierta"\)/, "sin tienda abierta, el botón del grupo repetía el de la cabecera");
});

/* sw.js sirve de la copia guardada lo que no lleva ?v= y lo renueva por detrás: un móvil que ya había abierto la tienda
   recibía el catálogo viejo, sin fotos, la primera vez. Con la marca del contenido en la dirección, un catálogo nuevo es
   otra dirección y se pide a la red. Si esta prueba falla, pon en index.html el número que dice. */
test("la página pide el catálogo con la marca de su contenido, para que un cambio no salga de la copia vieja", () => {
  const bytes = readFileSync(new URL("../data/srd-equipo.json", import.meta.url));
  const marca = parseInt(createHash("sha256").update(bytes).digest("hex").slice(0, 8), 16);
  const m = /fetch\("(data\/srd-equipo\.json\?v=(\d+))"\)/.exec(pagina);
  assert.ok(m, "la página pide data/srd-equipo.json sin ?v=");
  assert.equal(+m[2], marca, "el catálogo ha cambiado: en index.html toca data/srd-equipo.json?v=" + marca);
  const sw = readFileSync(new URL("../sw.js", import.meta.url), "utf8");
  const fijo = new RegExp(/var FIJO = \/(.+)\/;/.exec(sw)[1]);
  assert.ok(fijo.test("/" + m[1]), "sw.js no trata esa dirección como versionada");
});


test("la ventana de la tienda deja libre la franja de la hora y la cámara del teléfono", () => {
  const css = readFileSync(new URL("../index.html", import.meta.url), "utf8");
  const regla = css.match(/\n  #td\{[^}]*\}/)[0];
  assert.match(regla, /inset-block:env\(safe-area-inset-top,0px\) env\(safe-area-inset-bottom,0px\)/);
  assert.match(regla, /--td-h:calc\(100dvh - env\(safe-area-inset-top,0px\) - env\(safe-area-inset-bottom,0px\) - 24px\)/);
  assert.match(regla, /max-height:var\(--td-h\)/);
  assert.match(css, /#td \.dlg-in\{width:100%;max-height:var\(--td-h\)\}/);
  assert.doesNotMatch(css, /#td[^{}]*\{[^}]*max-height:calc\(100dvh/, "ninguna regla la vuelve a estirar a toda la pantalla");
});
