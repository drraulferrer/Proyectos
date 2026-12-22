import { test } from "node:test";
import assert from "node:assert/strict";
import "../ritmo.js";

const R = globalThis.RITMO;

test("reduce lo que escribe la IA a un tramo conocido", () => {
  assert.equal(R.tramo("Interludio"), "interludio");
  assert.equal(R.tramo("pausa larga"), "interludio");
  assert.equal(R.tramo("CLÍMAX"), "climax");
  assert.equal(R.tramo("Exploración"), "exploracion");
  assert.equal(R.tramo("jefe final"), "climax");
  assert.equal(R.tramo("cosa rara"), "");
  assert.equal(R.tramo(null), "");
  assert.equal(R.tramo("Cierre final"), "cierre");
  assert.equal(R.tramo("Reto final"), "reto");
  assert.equal(R.tramo("final"), "climax");
});

test("una clave heredada de Object no pasa por tramo ni rompe el contexto", () => {
  assert.equal(R.tramo("constructor"), "");
  const raro = [{ k: "constructor", ten: 3 }, { k: "__proto__" }];
  assert.equal(R.etiqueta(raro[0]), "");
  assert.equal(R.ctxCapitulo(raro[0]), "");
  assert.equal(R.ctxNarrador(raro, 0), "");
  assert.equal(R.mapaTramo("constructor"), "");
  assert.deepEqual(R.revisar(raro, []), []);
});

test("lee el capítulo sin inventar campos y acota la tensión", () => {
  assert.deepEqual(R.leerCapitulo({ tramo: "reto", tension: 9, interludio: "ninguno" }), { k: "reto", ten: 5 });
  assert.deepEqual(R.leerCapitulo({ tramo: "interludio" }), { k: "interludio", ten: 1 });
  assert.deepEqual(R.leerCapitulo({ titulo: "Sin ritmo" }), {});
  const c = R.leerCapitulo({ tramo: "reto", tension: "3", interludio: "  Noche en el molino.  ", enemigos: "x".repeat(900) });
  assert.equal(c.rest, "Noche en el molino.");
  assert.equal(c.foes.length, 500);
});

test("los hitos salen de menor a mayor dificultad", () => {
  const H = R.leerHitos([{ paso: "Vencer al guardián", dificultad: 5 }, { paso: "Hablar con la farera", dificultad: 1 }, { paso: "Cruzar la cripta", dificultad: 3 }]);
  assert.deepEqual(H.map((h) => h.d), [1, 3, 5]);
  assert.equal(H[0].x, "Hablar con la farera");
});

test("los hitos de texto, como los de antes, se conservan en su orden", () => {
  assert.deepEqual(R.leerHitos(["uno", "dos", ""]), [{ x: "uno" }, { x: "dos" }]);
  const mezcla = R.leerHitos([{ paso: "b", dificultad: 4 }, "a"]);
  assert.deepEqual(mezcla.map((h) => h.x), ["b", "a"]);
  assert.deepEqual(R.leerHitos(null), []);
  assert.equal(R.leerHitos(["1", "2", "3", "4", "5", "6", "7"]).length, 5);
});

test("la plantilla tiene un reparto por capítulo para 3, 5 y 8", () => {
  for (const n of [3, 5, 8]) assert.equal(R.plantilla(n).length, n);
  for (const n of [3, 5, 8]) assert.match(R.plantilla(n).join(" "), /interludio/);
});

test("el texto de ritmo nombra todas las claves y pide interludios y dificultad", () => {
  const t = R.ritmoHistoria(5);
  for (const k of R.CLAVES) assert.ok(t.includes(k), k);
  assert.match(t, /«interludio»/);
  assert.match(t, /«dificultad» de 1 a 5/);
});

test("una curva bien hecha no da avisos", () => {
  const caps = [{ k: "entrada", ten: 1 }, { k: "reto", ten: 3 }, { k: "interludio", ten: 1 }, { k: "retorno", ten: 4, rest: "Vela en la plaza." }, { k: "climax", ten: 5 }];
  assert.deepEqual(R.revisar(caps, [{ title: "M", steps: [{ d: 1 }, { d: 3 }, { d: 5 }] }]), []);
});

test("avisa de lo que le falta a la curva", () => {
  const sin = R.revisar([{ k: "entrada", ten: 1 }, { k: "reto", ten: 4 }, { k: "reto", ten: 5 }], []);
  assert.ok(sin.some((x) => /ningún interludio/.test(x.t)));
  assert.ok(sin.some((x) => /no hay interludio entre ellos/.test(x.t)));
  assert.ok(sin.some((x) => /clímax/.test(x.t)));
  const pronto = R.revisar([{ k: "climax", ten: 5 }, { k: "interludio", ten: 1 }, { k: "reto", ten: 2 }, { k: "cierre", ten: 1 }], []);
  assert.ok(pronto.some((x) => /no cerca del final/.test(x.t)));
  const hitos = R.revisar([], [{ title: "El faro", steps: [{ d: 4 }, { d: 2 }] }]);
  assert.deepEqual(hitos, [{ l: "info", t: "Los hitos de «El faro» no van de menor a mayor dificultad." }]);
});

test("una historia antigua, sin tramos, no recibe avisos ni contexto de ritmo", () => {
  const caps = [{ title: "Llegada" }, { title: "El faro" }];
  assert.deepEqual(R.revisar(caps, [{ title: "M", steps: [{ x: "a" }, { x: "b" }] }]), []);
  assert.equal(R.ctxNarrador(caps, 0), "");
  assert.equal(R.ctxCapitulo(caps[0]), "");
  assert.equal(R.etiqueta(caps[0]), "");
});

test("el contexto del narrador recoge el tramo, el interludio y los enemigos", () => {
  const caps = [{ k: "reto", ten: 3, rest: "Noche en el molino.", foes: "Dos patrullas; convergencia si suena el cuerno." }];
  const t = R.ctxNarrador(caps, 0);
  assert.match(t, /tramo «reto», tensión 3 de 5/);
  assert.match(t, /Noche en el molino\./);
  assert.match(t, /refuerzos/);
  assert.match(R.ctxCapitulo(caps[0]), /\[interludio: Noche en el molino\.\]/);
});

test("hay indicación de mapa para cada tramo", () => {
  for (const k of R.CLAVES) assert.ok(R.mapaTramo(k).length > 20, k);
  assert.equal(R.mapaTramo("otro"), "");
});

test("el reloj dice la orden de cada fase una sola vez", () => {
  const fuera = R.reloj({ min: 200, plan: 180 });
  assert.equal(fuera.fase, "prorroga");
  assert.match(fuera.orden, /próxima sesión/);
  assert.equal(R.reloj({ min: 205, plan: 180, dicho: "prorroga" }).orden, "");
  assert.match(R.reloj({ min: 160, plan: 180, dicho: "climax" }).orden, /Quedan 20 minutos/);
  assert.equal(R.reloj({ min: 165, plan: 180, dicho: "cierre" }).orden, "");
  assert.equal(R.reloj({ min: 5, plan: 180, dicho: "apertura" }).orden, "");
  // los avisos de atasco y de personajes callados no dependen de la fase
  assert.match(R.reloj({ min: 60, plan: 180, dicho: "desarrollo", sinAvance: 5 }).orden, /sin avanzar/);
});

test("el tiempo jugado no cuenta las pausas largas ni los días sin jugar", () => {
  const MIN = 60000;
  assert.equal(R.jugado(0, 0, 1000 * MIN), 0); // primer turno: nada que sumar
  assert.equal(R.jugado(10 * MIN, 100 * MIN, 104 * MIN), 14 * MIN);
  assert.equal(R.jugado(10 * MIN, 100 * MIN, 100 * MIN + 3 * 864e5), 25 * MIN); // tres días después solo suma el tope
  assert.equal(R.jugado(undefined, undefined, 5), 0);
  assert.equal(R.jugado(10 * MIN, 200 * MIN, 100 * MIN), 10 * MIN); // un reloj que retrocede no resta
});

test("un capítulo generado guarda su texto para leer, su guía de tiradas y sus desenlaces", () => {
  assert.deepEqual(R.leerCapitulo({ leer: " Veis el vado. ", tiradas: "Sabiduría (Percepción) CD 12", desenlaces: "ninguno" }), { leer: "Veis el vado.", checks: "Sabiduría (Percepción) CD 12" });
  assert.deepEqual(R.leerCapitulo({ desenlaces: "Si negocian, el barquero los cruza." }), { ends: "Si negocian, el barquero los cruza." });
});

test("el contexto del máster solo lleva tiradas y desenlaces del capítulo en curso", () => {
  const c = { k: "reto", ten: 3, checks: "Fuerza (Atletismo) CD 13", ends: "Si fallan, llegan tarde." };
  assert.ok(!R.ctxCapitulo(c).includes("Atletismo"));
  const t = R.ctxCapitulo(c, true);
  assert.ok(t.includes("Fuerza (Atletismo) CD 13") && t.includes("Si fallan, llegan tarde."));
});

test("los ganchos llegan como lista corta de frases, y el modelo de aventura nombra sus piezas", () => {
  assert.deepEqual(R.leerGanchos([" Una carta. ", "", 7, "Un encargo.", "Otro.", "Sobra."]), ["Una carta.", "Un encargo.", "Otro."]);
  assert.deepEqual(R.leerGanchos("no"), []);
  const m = R.modeloAventura();
  for (const x of ["ganchos", "leer", "tiradas", "desenlaces"]) assert.ok(m.includes(x), x);
});

test("tiradas y desenlaces largos no se cortan a media frase", () => {
  const largo = "Si negocian, el barquero los cruza y pierde el favor de la villa. ".repeat(9).trim();
  assert.ok(largo.length > 530);
  const c = R.leerCapitulo({ tiradas: largo, desenlaces: largo, interludio: largo.slice(0, 380).trim() });
  assert.equal(c.checks, largo);
  assert.equal(c.ends, largo);
  assert.equal(c.rest, largo.slice(0, 380).trim());
});
