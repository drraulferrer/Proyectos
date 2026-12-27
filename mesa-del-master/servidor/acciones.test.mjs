import test from "node:test";
import assert from "node:assert/strict";
import "../acciones.js";
const A = globalThis.ACCIONES;
const X = (n, w, o) => Object.assign({ n, w, m: "", d: "", lv: undefined }, o);
const FUEGO = X("Descarga de fuego", "accion", { lv: 0, d: "Haz un ataque de conjuro a distancia contra el objetivo. Si acierta, el objetivo recibe 1d10 de daño de fuego.", srd: ["Descarga de fuego", 0, "", [], "Acción", "36 m"] });
const LLAMA = X("Llama sagrada", "accion", { lv: 0, d: "El objetivo deberá superar una tirada de salvación de Destreza o sufrirá 1d8 de daño radiante.", srd: ["Llama sagrada", 0, "", [], "Acción", "18 m"] });
const MISIL = X("Proyectil mágico", "accion", { lv: 1, d: "Creas tres dardos. Cada uno causa 1d4 + 1 de daño de fuerza." });
const FURIA = X("Furia", "adicional", { d: "acción adicional; +2 al daño", u: { n: "Furia", q: 2, max: 2 } });
const ESCUDO = X("Escudo", "reaccion", { lv: 1, d: "Sumas 5 a la CA." });
const n = (o, k) => o.filter((g) => g.k === k)[0].L.map((x) => x.n);

test("las opciones salen repartidas en movimiento, acción, adicional y reacción", () => {
  const o = A.opciones({ vel: 9, L: [FUEGO, FURIA, ESCUDO], esp: [[2, 2]] });
  assert.deepEqual(o.map((g) => g.k), ["mover", "accion", "adicional", "reaccion"]);
  assert.match(o[0].t, /9 m.*6 casillas/);
  assert.equal(n(o, "accion")[0], "Descarga de fuego", "lo suyo, antes que lo común");
  for (const x of ["Correr", "Destrabarse", "Esquivar", "Ayudar", "Esconderse", "Preparar", "Buscar", "Estudiar", "Influir", "Utilizar"]) assert.ok(n(o, "accion").includes(x), x);
  assert.ok(!n(o, "accion").includes("Atacar"), "atacar ya tiene su botón");
  assert.deepEqual(n(o, "adicional"), ["Furia"]);
  assert.deepEqual(n(o, "reaccion"), ["Escudo", "Ataque de oportunidad"]);
});

test("sin usos o sin espacios no se ofrece como posible", () => {
  const o = A.opciones({ vel: 9, L: [MISIL, Object.assign({}, FURIA, { u: { n: "Furia", q: 0, max: 2 } })], esp: [[0, 2], [0, 0]] });
  assert.equal(o[1].L[0].no, "No te quedan espacios de conjuro.");
  assert.equal(o[2].L[0].no, "No te quedan usos.");
  assert.equal(A.opciones({ L: [MISIL], esp: [[0, 2], [1, 1]] })[1].L[0].no, "", "vale un espacio superior");
  assert.equal(A.opciones({ L: [MISIL] })[1].L[0].no, "", "sin datos de espacios no se niega nada");
});

test("beber una poción de curación de la mochila es acción adicional", () => {
  const o = A.opciones({ L: [], moch: [{ n: "Poción de curación", c: 1 }, { n: "Poción de curación (mayor)", c: 0 }, { n: "Cuerda", c: 1 }] });
  assert.deepEqual(n(o, "adicional"), ["Poción de curación"]);
});

test("el movimiento tiene en cuenta estar en el suelo o sujeto", () => {
  assert.match(A.opciones({ vel: 9, L: [], st: ["Derribado"] })[0].t, /4,5 m/);
  assert.match(A.opciones({ vel: 9, L: [], st: ["Agarrado (2)"] })[0].t, /no puedes moverte/i);
  assert.match(A.opciones({ vel: 7.5, L: [] })[0].t, /7,5 m.*5 casillas/);
});

test("el primer turno de quien pelea con armas usa sus números", () => {
  const P = A.primero({ vel: 9, atk: 5, dmg: "1d8+3", L: [FURIA], niv: 1 }), t = P.map((x) => x.t).join(" ");
  assert.deepEqual(P.map((x) => x.n), ["Muévete", "Ataca", "Si algo te da una acción adicional", "Guarda la reacción"]);
  assert.match(t, /d20 y suma 5/); assert.match(t, /1d8\+3/); assert.match(t, /Furia \(te quedan 2\)/); assert.match(t, /ataque de oportunidad/);
});

test("quien lanza conjuros empieza por su truco de ataque, y el daño solo se dice hasta el nivel 4", () => {
  const d = { vel: 9, atk: 2, dmg: "1d4", satk: 5, sdc: 13, L: [FUEGO, MISIL], esp: [[2, 2]], niv: 1 }, P = A.primero(d), t = P.map((x) => x.n + ". " + x.t).join(" ");
  assert.match(t, /Lanza Descarga de fuego/); assert.match(t, /36 m/); assert.match(t, /d20 y suma 5/); assert.match(t, /1d10/);
  assert.match(t, /Proyectil mágico/); assert.match(t, /te quedan 2/);
  assert.ok(!/1d10/.test(A.primero(Object.assign({}, d, { niv: 5 })).map((x) => x.t).join(" ")));
});

test("un truco de salvación da la CD y no pide tirada de ataque; un número negativo se resta", () => {
  const t = A.primero({ atk: -1, dmg: "1d4", satk: 4, sdc: 12, L: [LLAMA], niv: 1 }).map((x) => x.t).join(" ");
  assert.match(t, /salvación de Destreza contra tu CD 12/); assert.ok(!/d20 y suma/.test(t));
  assert.match(A.primero({ atk: -1, dmg: "1d4", L: [], niv: 1 }).map((x) => x.t).join(" "), /d20 y resta 1/);
});

test("si pelea mejor con armas que con conjuros, empieza por el arma; sin datos no falla", () => {
  assert.equal(A.primero({ atk: 6, dmg: "1d10+4", satk: 3, sdc: 11, L: [FUEGO], niv: 2 })[1].n, "Ataca");
  assert.ok(!/undefined|NaN|null/.test(JSON.stringify(A.primero({}))));
  assert.ok(!/undefined|NaN/.test(JSON.stringify(A.opciones({}))));
});

test("el aviso al máster dice qué hace y en qué lo gasta, y cabe en un mensaje", () => {
  assert.equal(A.aviso("accion", "Esquivar"), "En mi turno: Esquivar (acción).");
  assert.equal(A.aviso("reaccion", "Escudo"), "Uso mi reacción: Escudo.");
  assert.ok(A.aviso("accion", "/roll 1d20").indexOf("/") !== 0);
  assert.ok(A.aviso("accion", "x".repeat(900)).length < 200);
});

test("el conjuro para cuando se complica tiene que hacer daño; si ninguno lo hace, no se propone", () => {
  const ARM = X("Armadura de mago", "accion", { lv: 1, d: "Su CA base pasa a ser 13." });
  const t = (L) => A.primero({ satk: 5, L, esp: [[2, 2]], niv: 1 }).map((x) => x.t).join(" ");
  assert.match(t([ARM, MISIL]), /Proyectil mágico/); assert.ok(!t([ARM]).includes("Armadura"));
});
