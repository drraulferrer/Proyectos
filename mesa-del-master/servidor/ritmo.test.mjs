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
  const c = R.leerCapitulo({ tramo: "reto", tension: "3", interludio: "  Noche en el molino.  ", enemigos: "x".repeat(9000) });
  assert.equal(c.rest, "Noche en el molino.");
  assert.equal(c.foes.length, R.LIM.foes);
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

/* ---- grupos de enemigos que pueden juntarse ---- */
const junta = (foes, extra) => R.revisar([{ foes, ...extra }], []);

test("sabe si el texto dice que los grupos pueden juntarse", () => {
  for (const t of ["Dos patrullas; convergencia si suena el cuerno.", "Si gritan, los dos grupos pueden juntarse.", "La guardia recibe refuerzos en tres asaltos.",
    "Los del establo acuden en dos asaltos.", "Las dos bandas se unen contra el grupo.", "Hay que evitar que se junten.", "Los trasgos no hablan común y acuden al oír ruido."]) assert.ok(R.convergencia(t), t);
  for (const t of ["", null, "Cuatro trasgos vigilan la puerta.", "Dos grupos, sin convergencia.", "Los grupos no pueden juntarse: los separa el río.", "No hay refuerzos.",
    "Convergencia: ninguna.", "Convergencia: no.", "Ninguno de los dos grupos acude."]) assert.equal(R.convergencia(t), null, String(t));
});

test("con señal y salida escritas no avisa", () => {
  for (const t of ["Convergencia si suena el cuerno. Señal: ladridos en el patio. Cómo evitarlo: atrancar la puerta.",
    "Los grupos pueden juntarse. Antes se oyen pasos en la escalera; con sigilo o una distracción no llegan.",
    "Refuerzos en tres asaltos. Los personajes ven antorchas a lo lejos y pueden tomar otra ruta."]) assert.deepEqual(junta(t), [], t);
});

test("avisa de lo que falta y dice en qué capítulo", () => {
  const dos = junta("Dos patrullas; convergencia si suena el cuerno.");
  assert.equal(dos.length, 1);
  assert.equal(dos[0].l, "warn");
  assert.equal(dos[0].cap, 0);
  assert.match(dos[0].t, /^En el capítulo 1 /);
  assert.match(dos[0].t, /«Señal:» y «Cómo evitarlo:»/);
  const sal = junta("Convergencia posible. Señal: un cuerno a lo lejos.")[0].t;
  assert.ok(!sal.includes("«Señal:»") && sal.includes("«Cómo evitarlo:»"));
  const sen = junta("Convergencia posible. Cómo evitarlo: negociar con el capitán.")[0].t;
  assert.ok(sen.includes("«Señal:»") && !sen.includes("«Cómo evitarlo:»"));
});

test("una señal entre enemigos o una salida negada no cuentan", () => {
  assert.match(junta("Acuden a la señal del jefe. Se evita con sigilo.")[0].t, /«Señal:»/);
  assert.match(junta("Convergencia segura. Señal: ninguna. Cómo evitarlo: retirada.")[0].t, /«Señal:»/);
  assert.match(junta("Convergencia. Señal: un cuerno. No se puede evitar.")[0].t, /«Cómo evitarlo:»/);
});

test("no avisa en capítulos terminados ni necesita tramos marcados", () => {
  assert.deepEqual(junta("Convergencia si gritan.", { st: "hecho" }), []);
  assert.equal(junta("Convergencia si gritan.", { st: "curso" }).length, 1);
  assert.deepEqual(R.revisar([null, { title: "Sin enemigos" }], []), []);
});

test("a la IA se le piden las mismas etiquetas que busca el aviso, y caben en lo que se guarda", () => {
  const t = R.enemigosReactivos();
  for (const k of ["«Señal:»", "«Cómo evitarlo:»", "«convergencia»"]) assert.ok(t.includes(k), k);
  const largo = "Convergencia. " + "x".repeat(700) + " Señal: un cuerno. Cómo evitarlo: sigilo.";
  assert.deepEqual(junta(R.leerCapitulo({ enemigos: largo }).foes), []);
});

test("el aviso lleva al campo «Enemigos» de su capítulo", async () => {
  const { readFileSync } = await import("node:fs");
  const h = readFileSync(new URL("../index.html", import.meta.url), "utf8");
  assert.ok(h.includes('["foes:"+s.chapters[w.cap].id,"Completar los enemigos"]'));
  assert.ok(h.includes('if(a==="foes"){capCampo(P[1],"foes");return}'));
  assert.ok(h.includes('["foes","Enemigos",RT?RT.LIM.foes:3000]'));
});

test("lo que escribe la IA en «Enemigos» cabe entero, con la señal y la salida al final", () => {
  const largo = "Convergencia. " + "El guardia mira la puerta del norte. ".repeat(60) + "Señal: un cuerno lejano. Cómo evitarlo: apagar la hoguera.";
  assert.ok(largo.length > 2000);
  const f = R.leerCapitulo({ enemigos: largo }).foes;
  assert.ok(f.endsWith("apagar la hoguera."));
  assert.deepEqual(R.convergencia(f), { senal: true, salida: true });
});

test("si aun así no cabe, se corta entre palabras y se nota", () => {
  const f = R.leerCapitulo({ enemigos: "palabra ".repeat(900) }).foes;
  assert.ok(f.length <= R.LIM.foes);
  assert.match(f, / palabra…$/);
});

test("apuntar una criatura en el capítulo no recorta lo que ya había", () => {
  assert.equal(R.anadeEnemigos("Dos guardias.  ", "Lobo: ronda el molino."), "Dos guardias. Lobo: ronda el molino.");
  assert.equal(R.anadeEnemigos("", "Lobo: ronda."), "Lobo: ronda.");
  assert.equal(R.anadeEnemigos("x".repeat(R.LIM.foes - 5), "Lobo: ronda."), null);
});
