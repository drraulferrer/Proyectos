import { test } from "node:test";
import assert from "node:assert/strict";
import "../recursos.js";

const REC = globalThis.RECURSOS;

test("cansancio: el efecto de cada nivel según el SRD 5.2.1", () => {
  assert.equal(REC.cansancio(0), "");
  assert.equal(REC.cansancio(1), "Nivel 1: −2 a las pruebas con d20 y 1,5 m menos de velocidad. Un descanso largo quita un nivel.");
  assert.equal(REC.cansancio(3), "Nivel 3: −6 a las pruebas con d20 y 4,5 m menos de velocidad. Un descanso largo quita un nivel.");
  assert.equal(REC.cansancio(6), "Nivel 6: el personaje muere.");
  assert.equal(REC.cansancio(9), "Nivel 6: el personaje muere.");
});

test("cuándo se usa: por el tiempo de lanzamiento o por el texto del rasgo", () => {
  assert.equal(REC.cuando("Acción"), "accion");
  assert.equal(REC.cuando("Acción o ritual"), "accion");
  assert.equal(REC.cuando("Acción adicional"), "adicional");
  assert.equal(REC.cuando("Como acción adicional entras en furia"), "adicional");
  assert.equal(REC.cuando("Reacción, que llevas a cabo cuando caigas"), "reaccion");
  assert.equal(REC.cuando("1 minuto o un ritual"), "fuera");
  assert.equal(REC.cuando("10 minutos"), "fuera");
  assert.equal(REC.cuando("Sin armadura, tu CA base es 10 + DES + CON"), "siempre");
  assert.equal(REC.cuando(null), "siempre");
});

test("limpia: deja solo lo que se enseña y lo acota", () => {
  const r = REC.limpia({
    px: { niv: 3, px: 1200, sig: 2700 }, cans: 9, pg: [20, 24], dg: [2, 3, 10],
    esp: [[1, 4], [5, 2], "x"], ras: [{ n: "Furia", q: 9, max: 3, d: "l", t: "acción adicional; <b>+2</b>" }, { n: "" }],
    pas: ["Ataque extra: dos ataques", 7], moch: [{ n: "Poción de curación", c: 2, u: "Acción" }, { n: "Cuerda", c: null }, { n: "<x>", c: -4 }],
    raro: "fuera",
  });
  assert.deepEqual(r, {
    px: { niv: 3, px: 1200, sig: 2700 }, cans: 6, pg: [20, 24], dg: [2, 3, 10],
    esp: [[1, 4], [2, 2], [0, 0]], ras: [{ n: "Furia", q: 3, max: 3, d: "l", t: "acción adicional; b+2/b" }],
    pas: ["Ataque extra: dos ataques"], moch: [{ n: "Poción de curación", c: 2, u: "Acción" }, { n: "Cuerda", c: null, u: "" }, { n: "x", c: 0, u: "" }],
  });
  assert.equal(REC.limpia("no"), null);
});

test("todos: un mapa por nombre del personaje, en minúsculas y con tope", () => {
  const m = {};
  for (let i = 0; i < 20; i++) m["Pj " + i] = { cans: 1 };
  const t = REC.todos(m);
  assert.equal(Object.keys(t).length, 12);
  assert.ok(t["pj 0"]);
  assert.deepEqual(REC.todos(null), {});
});

test("gasta: quita uno de la mochila si queda, y dice cuántos quedan", () => {
  const r = REC.limpia({ moch: [{ n: "Poción de curación", c: 1 }, { n: "Cuerda", c: null }] });
  const a = REC.gasta(r, "poción de curación");
  assert.deepEqual(a.obj, { n: "Poción de curación", c: 0, u: "" });
  assert.equal(r.moch[0].c, 1, "no cambia el original");
  assert.equal(REC.gasta(a.rec, "Poción de curación"), null, "ya no queda");
  assert.equal(REC.gasta(r, "Cuerda"), null, "sin cantidad no se gasta");
  assert.equal(REC.gasta(r, "Espada"), null);
  assert.equal(REC.gasta(null, "Cuerda"), null);
});

test("lanza: gasta un espacio del nivel pedido, sin tocar el original", () => {
  const rec = REC.limpia({ esp: [[2, 4], [0, 2], [1, 1]] });
  const a = REC.lanza(rec, 1);
  assert.deepEqual(a.rec.esp, [[1, 4], [0, 2], [1, 1]]);
  assert.deepEqual(rec.esp, [[2, 4], [0, 2], [1, 1]]);
  assert.equal(a.nivel, 1);
  assert.equal(a.q, 1);
  assert.equal(REC.lanza(rec, 2), null);
  assert.equal(REC.lanza(rec, 0), null);
  assert.equal(REC.lanza(rec, 9), null);
  assert.equal(REC.lanza(rec, "3").q, 0);
  assert.equal(REC.lanza(null, 1), null);
});

test("usaRasgo: gasta un uso del rasgo por su nombre", () => {
  const rec = REC.limpia({ ras: [{ n: "Furia", q: 1, max: 2, d: "l" }, { n: "Segundo aliento", q: 0, max: 1, d: "c" }] });
  const a = REC.usaRasgo(rec, "furia");
  assert.equal(a.ras.q, 0);
  assert.equal(a.rec.ras[0].q, 0);
  assert.equal(rec.ras[0].q, 1);
  assert.equal(REC.usaRasgo(rec, "Segundo aliento"), null);
  assert.equal(REC.usaRasgo(rec, "Nada"), null);
});

test("limpia: guarda la clave del retrato solo si es válida", () => {
  assert.equal(REC.limpia({ cu: "pj1-1734000000000" }).cu, "pj1-1734000000000");
  assert.equal(REC.limpia({ cu: "../x" }).cu, undefined);
});
test("limpia: la figura de la mesa pasa entera o no pasa", () => {
  assert.deepEqual(REC.limpia({ f3: { m: "fabc123", g: 2, e: 1, c: 1 } }).f3, { m: "fabc123", g: 2, e: 1, c: 1 });
  assert.deepEqual(REC.limpia({ f3: { m: "fabc123", g: 99, e: "x", c: "sí", otro: 1 } }).f3, { m: "fabc123", g: 3, e: 0, c: 1 });
  for (const f3 of [null, "f", { m: "../x" }, { m: 5 }, {}]) assert.equal(REC.limpia({ f3 }).f3, undefined);
});

test("nota: limpia una anotación del diario del personaje", () => {
  assert.deepEqual(REC.nota({ id: 7, pj: "Zyra", x: "  El herrero <b>Brom</b> debe 20 po  ", o: "auto", t: 5, mia: true }),
    { id: 7, pj: "Zyra", x: "El herrero bBrom/b debe 20 po", o: "auto", t: 5, mia: true });
  assert.equal(REC.nota({ x: "" }), null);
  assert.equal(REC.nota({ x: "a".repeat(900) }).x.length, REC.LIM.nota);
  assert.equal(REC.nota({ x: "hola", o: "raro" }).o, "mano");
  assert.equal(REC.nota({ x: "hola" }).pj, "");
});

test("notasDe: saca las [NOTA: …] de la narración", () => {
  const t = "Brom os mira. [NOTA: Zyra | Brom le debe 20 po] [NOTA: grupo | La puerta norte se abre con luna llena] [NOTA: Zyra |  ]";
  assert.deepEqual(REC.notasDe(t), [{ pj: "Zyra", x: "Brom le debe 20 po" }, { pj: "", x: "La puerta norte se abre con luna llena" }]);
  assert.deepEqual(REC.notasDe("sin nada"), []);
});

test("limpia: guarda la clave de la portada de la historia", () => {
  assert.equal(REC.limpia({ po: "portada-3" }).po, "portada-3");
  assert.equal(REC.limpia({ po: "a b" }).po, undefined);
});

test("limpia: la tienda abierta viaja con las demás tiendas de la escena", () => {
  const td = { k: "armeria", t: "ciudad", n: "La Forja", o: [{ k: "botica", n: "" }, { k: "posada", n: "El Ganso", x: [{ n: "Llave", p: 80, u: "abre" }] }] };
  assert.deepEqual(REC.limpia({ td }).td, td);
  assert.deepEqual(REC.limpia({ td: { k: "armeria", t: "pueblo", n: "", o: [] } }).td, { k: "armeria", t: "pueblo", n: "" });
  const sucia = REC.limpia({ td: { k: "armeria", t: "pueblo", n: "", o: [{ k: "armeria" }, { k: "BOTICA" }, null, { k: "templo", n: 7 }].concat(Array.from({ length: 9 }, (_, i) => ({ k: "tipo" + "abcdefghi"[i] }))) } }).td;
  assert.deepEqual(sucia.o.slice(0, 1), [{ k: "templo", n: "" }]);
  assert.equal(sucia.o.length, 5, "seis tiendas como mucho, contando la primera");
});

test("nota: las del máster escritas a mano se marcan aparte", () => {
  assert.equal(REC.nota({ x: "Recordad la contraseña", o: "dm" }).o, "dm");
});

test("los datos de la ficha en PDF viajan limpios y solo si los hay", () => {
  const o = REC.limpia({ ofi: { alin: "Neutral <b>bueno</b>", his: "Uno\nDos", hito: true, mae: ["Jabalina", 3], pag: { guia: 282, "constructor()": 5, mala: "x" }, peso: { jabalina: 1 }, otra: "no" } }).ofi;
  assert.deepEqual(o, { alin: "Neutral bbueno/b", his: "Uno\nDos", hito: true, mae: ["Jabalina"], pag: { guia: 282 }, peso: { jabalina: 1 } });
  assert.equal(REC.limpia({ ofi: { x: 1 } }).ofi, undefined);
  assert.equal(REC.oficial({ his: "a".repeat(9000) }).his.length, 2400);
});
