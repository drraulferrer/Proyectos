import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import * as E from "../escenario-calc.js";
const { nuevo, limpio, migrar, celda, alto, techo, pintar, trazo, pincel, poner, quitarEn, girarEn, mover, objetoEn, tramo, visible, semilla, MAX_LADO, MAX_NIVEL, PASO } = E;

test("un escenario nuevo nace liso, sin agua ni objetos, con los muros del plano", () => {
  const b = nuevo(4, 3, "g", { "1,0": "w", "2,2": "c", "3,1": "d" });
  assert.equal(b.v, 2);
  assert.deepEqual(b.f, ["gggg", "gggg", "gggg"]);
  assert.deepEqual(b.l, ["0000", "0000", "0000"]);
  assert.deepEqual(b.a, ["....", "....", "...."]);
  assert.deepEqual(b.p, [".w..", "....", "..c."]);
  assert.deepEqual([b.o, b.amb, b.base], [[], "", ""]);
  assert.equal(nuevo(MAX_LADO + 1, 3, "g"), null);
  assert.equal(nuevo(2, 2, "?").f[0], "ss");
});

test("pintar no toca el original y cada herramienta de terreno hace lo suyo", () => {
  const a = nuevo(3, 3, "s");
  const b = pintar(a, 1, 0, { t: "suelo", v: "g" });
  assert.equal(a.f[0], "sss");
  assert.equal(b.f[0], "sgs");
  assert.equal(pintar(b, 1, 0, { t: "suelo", v: "g" }), b, "repetir el mismo suelo no crea copia");
  let c = pintar(pintar(b, 2, 1, { t: "sube" }), 2, 1, { t: "sube" });
  assert.equal(celda(c, 2, 1).l, 2);
  assert.equal(alto(c, 2.7, 1.2), 2 * PASO);
  assert.equal(pintar(a, 0, 0, { t: "baja" }), a, "no baja de cero");
  assert.equal(celda(pintar(a, 0, 0, { t: "aplana", n: 7 }), 0, 0).l, 7);
  assert.equal(celda(pintar(a, 0, 0, { t: "aplana", n: 99 }), 0, 0).l, MAX_NIVEL);
  assert.equal(pintar(a, 9, 9, { t: "sube" }), a, "fuera del mapa no pasa nada");
  for (let i = 0; i < MAX_NIVEL + 3; i++) c = pintar(c, 0, 0, { t: "sube" });
  assert.equal(celda(c, 0, 0).l, MAX_NIVEL);
});

test("suavizar acerca un pico a sus vecinos mirando el terreno de antes del trazo", () => {
  const pico = pintar(nuevo(3, 3, "s"), 1, 1, { t: "aplana", n: 9 });
  assert.equal(celda(pintar(pico, 1, 1, { t: "suaviza" }), 1, 1).l, 1);
  const todo = trazo(pico, pincel(pico, 1, 1, 3), { t: "suaviza" });
  assert.equal(celda(todo, 1, 1).l, 1);
  assert.equal(celda(todo, 0, 0).l, 2, "la esquina ve el pico original, no el ya rebajado: 9 entre 4 casillas");
});

test("el pincel cubre 1, 9 o 21 casillas y se recorta en el borde", () => {
  const b = nuevo(10, 10, "s");
  assert.equal(pincel(b, 5, 5, 1).length, 1);
  assert.equal(pincel(b, 5, 5, 3).length, 9);
  assert.equal(pincel(b, 5, 5, 5).length, 21);
  assert.equal(pincel(b, 0, 0, 3).length, 4);
});

test("el agua es una capa aparte: inundar, tallar un cauce y secar", () => {
  const a = pintar(nuevo(2, 1, "g"), 0, 0, { t: "aplana", n: 4 });
  const i = pintar(a, 0, 0, { t: "inunda" });
  assert.deepEqual([celda(i, 0, 0).l, celda(i, 0, 0).a], [4, 5]);
  assert.equal(celda(pintar(a, 0, 0, { t: "inunda", n: 2 }), 0, 0).a, 5, "el agua nunca queda por debajo del suelo");
  assert.equal(celda(pintar(a, 0, 0, { t: "inunda", n: 8 }), 0, 0).a, 8);
  const t = pintar(a, 0, 0, { t: "talla" });
  assert.deepEqual([celda(t, 0, 0).l, celda(t, 0, 0).a], [2, 3]);
  assert.equal(celda(pintar(t, 0, 0, { t: "seca" }), 0, 0).a, -1);
  assert.equal(celda(pintar(i, 0, 0, { t: "suelo", v: " " }), 0, 0).a, -1, "el vacío se lleva el agua");
});

test("las piezas de construcción se ponen, giran y quitan, y no caben en el vacío", () => {
  const a = nuevo(3, 2, "s");
  let d = pintar(a, 0, 0, { t: "pieza", v: "d" });
  d = pintar(d, 0, 0, { t: "gira" });
  assert.deepEqual(celda(d, 0, 0), { f: "s", l: 0, a: -1, p: "d", r: 1 });
  assert.equal(celda(pintar(d, 0, 0, { t: "quita" }), 0, 0).p, ".");
  assert.equal(pintar(a, 0, 0, { t: "pieza", v: "?" }), a);
  const hueco = pintar(a, 1, 1, { t: "suelo", v: " " });
  assert.equal(pintar(hueco, 1, 1, { t: "pieza", v: "w" }), hueco);
});

test("los muros se unen solos: recto, esquina, te y cruz con su giro", () => {
  const con = (celdas) => celdas.reduce((b, [x, y, v]) => pintar(b, x, y, { t: "pieza", v: v || "w" }), nuevo(3, 3, "s"));
  assert.deepEqual(tramo(con([[1, 1]]), 1, 1), { forma: "recto", giro: 0, vecinos: 0 });
  assert.equal(tramo(pintar(con([[1, 1]]), 1, 1, { t: "gira" }), 1, 1).giro, 1, "un muro suelto sigue su propio giro");
  assert.deepEqual(tramo(con([[0, 1], [1, 1], [2, 1]]), 1, 1), { forma: "recto", giro: 0, vecinos: 2 });
  assert.deepEqual(tramo(con([[1, 0], [1, 1]]), 1, 1), { forma: "recto", giro: 1, vecinos: 1 });
  assert.deepEqual(tramo(con([[0, 1], [1, 1], [1, 2]]), 1, 1), { forma: "esquina", giro: 0, vecinos: 2 });
  assert.equal(tramo(con([[2, 1], [1, 1], [1, 2]]), 1, 1).giro, 1);
  assert.equal(tramo(con([[2, 1], [1, 1], [1, 0]]), 1, 1).giro, 2);
  assert.equal(tramo(con([[0, 1], [1, 1], [1, 0]]), 1, 1).giro, 3);
  assert.deepEqual(tramo(con([[0, 1], [1, 1], [2, 1], [1, 2]]), 1, 1), { forma: "te", giro: 0, vecinos: 3 });
  assert.equal(tramo(con([[0, 1], [1, 1], [2, 1], [1, 0]]), 1, 1).giro, 2);
  assert.equal(tramo(con([[0, 1], [1, 1], [2, 1], [1, 0], [1, 2]]), 1, 1).forma, "cruz");
  assert.deepEqual(tramo(con([[1, 0], [1, 1, "d"], [1, 2]]), 1, 1), { forma: "recto", giro: 1, vecinos: 2 }, "la puerta se alinea con el muro");
  assert.equal(tramo(con([[0, 1, "c"], [1, 1]]), 1, 1).vecinos, 0, "el medio muro no se une al muro");
  assert.equal(tramo(con([[1, 1, "t"]]), 1, 1), null);
  assert.deepEqual(E.vecinas(con([[1, 1, "h"], [2, 1, "j"], [1, 2, "h"], [0, 1]]), 1, 1), [true, false, false, true], "la verja se une a su portón y no al muro");
});

test("los objetos ocupan su huella, giran, se mueven y no se salen del mapa", () => {
  const a = nuevo(4, 4, "s");
  let b = poner(a, "mesa_larga", 1, 1, 0);
  assert.deepEqual(b.o, [["mesa_larga", 1, 1, 0]]);
  assert.equal(a.o.length, 0);
  assert.equal(objetoEn(b, 1, 2), 0);
  assert.equal(objetoEn(b, 2, 1), -1);
  assert.equal(poner(b, "mesa_larga", 1, 1, 0), b);
  assert.equal(poner(a, "mesa_larga", 3, 3, 0), a, "no cabe: se sale por abajo");
  assert.equal(poner(a, "no_existe", 0, 0, 0), a);
  b = girarEn(b, 1, 2);
  assert.deepEqual([objetoEn(b, 2, 1), objetoEn(b, 1, 2)], [0, -1]);
  b = mover(b, { x: 2, y: 1 }, { x: 2, y: 3 });
  assert.deepEqual(b.o[0], ["mesa_larga", 1, 3, 1]);
  assert.equal(mover(b, { x: 1, y: 3 }, { x: 3, y: 3 }), b, "al moverlo se saldría");
  assert.equal(poner(b, "silla", 1, 3, 0).o.length, 1, "en la misma esquina, el nuevo sustituye al anterior");
  assert.equal(quitarEn(b, 2, 3).o.length, 0);
  const m = mover(pintar(a, 0, 0, { t: "pieza", v: "l" }), { x: 0, y: 0 }, { x: 2, y: 2 });
  assert.deepEqual([celda(m, 0, 0).p, celda(m, 2, 2).p], [".", "l"]);
});

test("un escenario v1 se convierte: las alturas valen el doble de pasos y aparecen las capas nuevas", () => {
  const v1 = { v: 1, w: 2, h: 1, f: ["sg"], l: ["36"], p: ["w."], r: ["10"] };
  const b = limpio(v1, 2, 1);
  assert.deepEqual(b, { v: 2, w: 2, h: 1, f: ["sg"], l: ["6c"], a: [".."], p: ["w."], r: ["10"], o: [], amb: "", base: "" });
  assert.equal(alto(b, 0, 0), 1.5, "la misma altura en casillas que antes");
  assert.equal(migrar(b), b);
});

test("limpio recorta, rellena y descarta lo que no existe", () => {
  const sucio = { v: 2, w: 2, h: 2, f: ["s<", "g"], l: ["0z", 7], a: ["3"], p: ["wZ"], r: ["35"], o: [["silla", 0, 0, 7], ["silla", 9, 9, 0], ["nada", 0, 0, 0], "x", ["cajas", 2, 1, 0]], amb: "luna", base: "nope" };
  assert.deepEqual(limpio(sucio, 3, 2), { v: 2, w: 3, h: 2, f: ["s  ", "g  "], l: ["000", "000"], a: ["3..", "..."], p: ["w..", "..."], r: ["300", "000"], o: [["silla", 0, 0, 3]], amb: "luna", base: "" });
  assert.equal(limpio(null, 3, 2), null);
  assert.equal(limpio(sucio, 300, 2), null);
  assert.deepEqual(limpio(nuevo(5, 4, "g"), 5, 4), nuevo(5, 4, "g"));
});

test("con niebla, lo tapado del todo viaja vacío, con su agua y sus objetos", () => {
  let b = nuevo(3, 1, "g");
  b = pintar(b, 0, 0, { t: "pieza", v: "t" });
  b = pintar(pintar(b, 0, 0, { t: "inunda" }), 2, 0, { t: "sube" });
  b = poner(poner(b, "cofre", 0, 0, 0), "silla", 1, 0, 0);
  const v = visible(b, ["012"]);
  assert.deepEqual([v.f[0], v.l[0], v.a[0], v.p[0]], [" gg", "001", "...", "..."]);
  assert.deepEqual(v.o, [["silla", 1, 0, 0]]);
  assert.equal(visible(b, null), b);
  assert.equal(visible(b, [""]).f[0], "   ");
});

test("catálogos sin repetidos, techo, semilla y un modelo en disco por cada objeto", async () => {
  for (const L of [E.SUELOS, E.PIEZAS, E.OBJETOS, E.AMBIENTES, E.BASES]) assert.equal(new Set(L.map((s) => s.id)).size, L.length);
  let b = nuevo(2, 2, "s");
  const t0 = techo(b);
  b = pintar(b, 1, 1, { t: "aplana", n: 4 });
  assert.equal(techo(b), t0 + 4 * PASO);
  assert.equal(semilla(3, 7), semilla(3, 7));
  const { MODELOS, KITS } = await import("../escenario-kit.js");
  for (const o of E.OBJETOS) assert.ok(MODELOS[o.id], "sin modelo: " + o.id);
  for (const [kit, { ruta, ext }] of Object.entries(KITS)) {
    const dir = new URL("../" + ruta, import.meta.url), usados = new Set(Object.values(MODELOS).filter((m) => (m.k || "kaykit") === kit).map((m) => m.f));
    for (const f of usados) assert.ok(fs.existsSync(new URL(f + ext, dir)), "falta el fichero " + ruta + f + ext);
    assert.ok(fs.existsSync(new URL("LICENSE.txt", dir)), "falta la licencia de " + kit);
    const sobran = fs.readdirSync(dir).filter((f) => f.endsWith(ext) && !usados.has(f.slice(0, -ext.length)));
    assert.deepEqual(sobran, [], "modelos descargados que nadie usa en " + kit);
  }
});

test("la niebla deja ver el centro del mapa igual de bien en un mapa grande y en un teléfono en vertical", () => {
  const bruma = E.AMBIENTES.find((a) => a.id === "bruma").niebla[1];
  const seVe = (lado, aspecto) => { const d = E.lejania(lado, aspecto); return Math.exp(-Math.pow(E.espesor(bruma, d) * d, 2)); };
  assert.equal(E.espesor(bruma, E.lejania(8, 1.6)), bruma, "un mapa pequeño conserva la niebla de siempre");
  for (const lado of [8, 24, 60]) for (const aspecto of [1.6, 1, 0.46])
    assert.ok(seVe(lado, aspecto) > 0.8, `con bruma, a ${lado} casillas y aspecto ${aspecto} se ve el ${Math.round(seVe(lado, aspecto) * 100)} %`);
  assert.ok(E.lejania(24, 0.46) > E.lejania(24, 1.6), "en vertical la cámara se aleja más");
  assert.equal(E.lejania(24, 0.1), 72);
});
