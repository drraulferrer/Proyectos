import { test } from "node:test";
import assert from "node:assert/strict";
import "../ficha.js";

const F = globalThis.FICHA;
const SK = ["Acrobacias", "Atletismo", "Conocimiento arcano", "Historia", "Intimidación", "Investigación", "Percepción", "Perspicacia", "Religión", "Sigilo", "Supervivencia"];
const R = {
  skills: SK,
  cl: {
    Guerrero: { hd: 10, sv: ["fue", "con"], n: 2, sk: ["Acrobacias", "Atletismo", "Historia", "Intimidación", "Percepción", "Perspicacia", "Supervivencia"] },
    Mago: { hd: 6, sv: ["int", "sab"], n: 2, sk: ["Conocimiento arcano", "Historia", "Investigación", "Perspicacia", "Religión"], c: "int" },
    "Bárbaro": { hd: 12, sv: ["fue", "con"], n: 2, sk: ["Atletismo", "Intimidación", "Percepción", "Supervivencia"] },
    Monje: { hd: 8, sv: ["fue", "des"], n: 2, sk: ["Acrobacias", "Atletismo", "Historia", "Perspicacia", "Religión", "Sigilo"] }
  },
  bg: { Soldado: { ab: ["fue", "des", "con"], d: "Atacante salvaje", sk: ["Atletismo", "Intimidación"] }, Erudito: { ab: ["con", "int", "sab"], d: "Iniciado en la magia (mago)", sk: ["Conocimiento arcano", "Historia"] } },
  sp: { Humano: { v: 9, sk: SK }, Enano: { v: 9, hp: 1 }, Elfo: { v: 9, sk: ["Perspicacia", "Percepción", "Supervivencia"] } },
  conj: [["Luz", 0, "", ["mago", "clérigo"]], ["Mano de mago", 0, "", ["mago"]], ["Rayo de escarcha", 0, "", ["mago"]], ["Prestidigitación", 0, "", ["mago"]], ["Llama sagrada", 0, "", ["clérigo"]],
    ["Escudo", 1, "", ["mago"]], ["Proyectil mágico", 1, "", ["mago"]], ["Dormir", 1, "", ["mago"]], ["Armadura de mago", 1, "", ["mago"]], ["Detectar magia", 1, "", ["mago"]], ["Curar heridas", 1, "", ["clérigo"]], ["Bola de fuego", 3, "", ["mago"]]]
};
const guerrero = () => ({ name: "Dorna", race: "Enano", cls: "Guerrero", bg: "Soldado", level: 1, ab: { fue: 17, des: 13, con: 14, int: 8, sab: 12, car: 10 }, max: 13, hp: 13, ac: 16, speed: 9, sv: ["fue", "con"], sk: ["Atletismo", "Intimidación", "Percepción", "Supervivencia"], spells: [], cast: "" });
const mago = () => ({ name: "Ilse", race: "Humano", cls: "Mago", bg: "Erudito", level: 1, ab: { fue: 8, des: 14, con: 13, int: 17, sab: 13, car: 10 }, max: 7, hp: 7, ac: 12, speed: 9, sv: ["int", "sab"], sk: ["Conocimiento arcano", "Historia", "Investigación", "Religión", "Sigilo"], spells: ["Luz", "Mano de mago", "Rayo de escarcha", "Escudo", "Proyectil mágico", "Dormir", "Armadura de mago"], cast: "int" });
const de = (p, k) => F.revisar(p, R).I.filter((x) => x.k === k);

test("una ficha hecha según las reglas no tiene nada que ajustar", () => {
  assert.deepEqual(F.revisar(guerrero(), R).I, []);
  assert.deepEqual(F.revisar(mago(), R).I, []);
  const r = F.revisar(guerrero(), R);
  assert.deepEqual([r.clase, r.trasfondo, r.especie, r.fijo], ["Guerrero", "Soldado", "Enano", 13]);
});

test("características: fuera de rango es un error; lo que no sale con 27 puntos, un aviso", () => {
  assert.equal(de({ ...guerrero(), ab: { ...guerrero().ab, fue: 22 } }, "ab")[0].l, "err");
  const alto = de({ ...guerrero(), ab: { fue: 18, des: 16, con: 16, int: 14, sab: 14, car: 14 } }, "ab");
  assert.equal(alto[0].l, "warn"); assert.match(alto[0].t, /compra de puntos/);
  assert.ok(F.cuadraCompra({ fue: 17, des: 14, con: 14, int: 8, sab: 12, car: 10 }, ["fue", "des", "con"], 0), "15+2, 13+1 y el resto del conjunto");
  assert.ok(F.cuadraCompra({ fue: 16, des: 15, con: 16, int: 8, sab: 8, car: 8 }, ["fue", "des", "con"], 0), "15, 14, 15 con +1 a las tres");
  assert.ok(!F.cuadraCompra({ fue: 17, des: 14, con: 14, int: 8, sab: 12, car: 10 }, ["int", "sab", "car"], 0), "el aumento no puede ir a Fuerza");
  assert.ok(!F.cuadraCompra({ fue: 19, des: 13, con: 14, int: 8, sab: 12, car: 10 }, ["fue", "des", "con"], 0));
  assert.ok(F.cuadraCompra({ fue: 19, des: 13, con: 14, int: 8, sab: 12, car: 10 }, ["fue", "des", "con"], 1), "con una mejora de nivel 4 sí");
  assert.deepEqual(de({ ...guerrero(), level: 4, max: 40, ab: { ...guerrero().ab, fue: 19 } }, "ab"), []);
});

test("puntos de golpe: tope y mínimo por dado, Constitución, nivel y especie", () => {
  assert.equal(de({ ...guerrero(), max: 20 }, "pg")[0].l, "err");
  assert.match(de({ ...guerrero(), max: 20 }, "pg")[0].t, /tope es 13/);
  assert.match(de({ ...guerrero(), max: 9 }, "pg")[0].t, /mínimo es 13/);
  assert.deepEqual(de({ ...guerrero(), level: 3, max: 39 }, "pg"), [], "3 × (10 + 2) + 3 de enano");
  assert.equal(de({ ...guerrero(), level: 3, max: 40 }, "pg").length, 1);
  assert.deepEqual(de({ ...guerrero(), level: 3, max: 22 }, "pg"), [], "12 + 2 × (1 + 2) + 3 + 1: un 1 en cada dado");
});

test("salvaciones y habilidades se contrastan con la clase, el trasfondo y la especie", () => {
  assert.match(de({ ...guerrero(), sv: ["fue", "des"] }, "sv")[0].t, /Fuerza y Constitución/);
  assert.match(de({ ...guerrero(), sk: ["Atletismo", "Percepción", "Supervivencia"] }, "sk")[0].t, /Faltan las habilidades del trasfondo: Intimidación/);
  assert.match(de({ ...mago(), sk: ["Investigación", "Religión"] }, "sk")[0].t, /Conocimiento arcano e Historia/);
  assert.match(de({ ...guerrero(), sk: ["Atletismo", "Intimidación", "Percepción", "Sigilo"] }, "sk")[0].t, /«Sigilo» no está en la lista/);
  assert.match(de({ ...guerrero(), sk: ["Atletismo", "Intimidación", "Percepción", "Supervivencia", "Historia"] }, "sk")[0].t, /Sobra 1 habilidad/);
  const corto = de({ ...guerrero(), sk: ["Atletismo", "Intimidación", "Percepción"] }, "sk");
  assert.deepEqual([corto[0].l, corto.length], ["warn", 1]);
  assert.deepEqual(de(mago(), "sk"), [], "el humano puede coger Sigilo aunque no sea de mago");
  assert.equal(de({ ...mago(), race: "Elfo" }, "sk")[0].l, "err", "el elfo solo elige entre tres");
});

test("conjuros: característica, lista de la clase, nivel alcanzable y número", () => {
  assert.match(de({ ...mago(), cast: "sab" }, "cast")[0].t, /Inteligencia, no Sabiduría/);
  assert.match(de({ ...mago(), spells: [...mago().spells, "Bola de fuego"] }, "spells")[0].t, /Bola de fuego \(nivel 3\)/);
  const sinDote = { ...mago(), bg: "Soldado", sk: ["Atletismo", "Intimidación", "Historia", "Religión", "Sigilo"], ab: { fue: 9, des: 14, con: 15, int: 15, sab: 13, car: 10 } };
  assert.deepEqual(de(sinDote, "spells"), [], "3 trucos y 4 conjuros caben sin la dote");
  assert.match(de({ ...sinDote, spells: [...sinDote.spells, "Prestidigitación"] }, "spells")[0].t, /Sobra 1 truco/);
  assert.match(de({ ...sinDote, spells: [...sinDote.spells, "Detectar magia"] }, "spells")[0].t, /Sobra 1 conjuro/);
  assert.deepEqual(de({ ...mago(), spells: [...mago().spells, "Prestidigitación", "Llama sagrada", "Curar heridas"] }, "spells"), [], "Iniciado en la magia añade dos trucos y un conjuro, aunque sean de otra lista");
  assert.equal(de({ ...guerrero(), spells: ["Luz"] }, "spells")[0].l, "warn");
  assert.match(de({ ...mago(), spells: ["Luz", "Rayo arcoíris"] }, "spells")[0].t, /Rayo arcoíris/);
  assert.deepEqual(F.revisar({ ...mago(), spells: ["Bola de fuego"] }, { ...R, conj: null }).I, [], "sin la lista cargada no se inventa nada");
  assert.equal(F.PREP.mago[4], 9); assert.equal(F.TRUCOS.hechicero[9], 6); assert.equal(F.PREP.paladin[8], 9);
});

test("lo que no se reconoce se dice y no se comprueba; CA y velocidad son avisos", () => {
  const raro = F.revisar({ ...guerrero(), cls: "Artífice", sv: [] }, R).I;
  assert.deepEqual(raro.map((x) => [x.k, x.l]), [["cls", "warn"]]);
  assert.match(F.revisar({ ...guerrero(), cls: "Guerrero / Mago" }, R).I[0].t, /multiclase/);
  assert.deepEqual(F.revisar({}, R).I.filter((x) => x.l === "err").map((x) => x.k), ["level", "cls", "race"]);
  assert.equal(F.revisar({ ...guerrero(), cls: "guerrero 1" }, R).clase, "Guerrero");
  assert.equal(de({ ...guerrero(), ac: 25 }, "ac")[0].l, "warn");
  assert.match(de({ ...mago(), ac: 10 }, "ac")[0].t, /sería 12/);
  assert.match(de({ ...guerrero(), speed: 12 }, "speed")[0].t, /9 m/);
  const barbaro = { ...guerrero(), cls: "Bárbaro", level: 5, max: 60 };
  assert.match(de(barbaro, "speed")[0].t, /le corresponden 12 m, salvo que lleve armadura pesada \(9 m\)\./);
  assert.deepEqual(de({ ...barbaro, speed: 12 }, "speed"), []);
  assert.doesNotMatch(de({ ...barbaro, level: 4, max: 50, speed: 12 }, "speed")[0].t, /armadura pesada/);
  assert.deepEqual(de({ ...guerrero(), cls: "Monje", sv: ["fue", "des"], sk: ["Atletismo", "Intimidación", "Acrobacias", "Sigilo"], level: 6, max: 50, speed: 13.5 }, "speed"), []);
});

test("la aprobación vale mientras no cambie lo que deciden las reglas", () => {
  const p = guerrero(), ok = { ...p, okf: F.firma(p) };
  assert.ok(F.aprobada(ok)); assert.ok(!F.aprobada(p));
  assert.ok(F.aprobada({ ...ok, hp: 3, name: "Otra", bio: "x" }), "los PG actuales y el nombre no cuentan");
  assert.ok(!F.aprobada({ ...ok, ab: { ...p.ab, fue: 18 } }));
  assert.ok(!F.aprobada({ ...ok, sk: [...p.sk, "Historia"] }));
  assert.ok(F.aprobada({ ...ok, sk: p.sk.slice().reverse() }), "el orden no cuenta");
});

test("el encargo a la IA lleva la ficha, los problemas y las reglas de su clase", () => {
  const p = { ...mago(), ab: { ...mago().ab, int: 22 }, sv: ["int", "car"] }, rev = F.revisar(p, R), t = F.prompt(p, rev, R);
  for (const x of ["\"nombre\":\"Ilse\"", "Inteligencia 22", "dado de golpe d6", "Salvaciones: int y sab", "Erudito", "27 puntos", "3 trucos y 4 conjuros preparados", "Proyectil mágico (1)", "por_que"]) assert.ok(t.includes(x), x);
  assert.ok(!t.includes("Bola de fuego"), "no ofrece conjuros que aún no alcanza");
  assert.ok(F.prompt({}, F.revisar({}, R), R).includes("Falta la clase"));
});

test("leer descarta lo que no es de la ficha y aplicar devuelve una ficha nueva", () => {
  const p = { ...mago(), ab: { ...mago().ab, int: 22 }, sv: ["int", "car"], hp: 30, max: 30 };
  const d = F.leer({ caracteristicas: { int: 17, suerte: 99, fue: "ocho" }, pg_max: 7, salvaciones: ["INT", "Sabiduría", "xx"], habilidades: ["historia", "Volar", "Historia"], conjuros: ["luz", "Inventado"], caracteristica_conjuros: "int", name: "Hackeado", level: 20, por_que: "  Bajo   Inteligencia a 17. " }, R);
  assert.deepEqual(d.c, { ab: { int: 17 }, max: 7, sv: ["int", "sab"], sk: ["Historia"], cast: "int", spells: ["Luz"] });
  assert.equal(d.por, "Bajo Inteligencia a 17.");
  const q = F.aplicar(p, { ab: { int: 17 }, max: 7, sv: ["int", "sab"] });
  assert.deepEqual([q.ab.int, q.ab.des, q.max, q.hp, q.sv, q.name], [17, 14, 7, 7, ["int", "sab"], "Ilse"]);
  assert.deepEqual([p.ab.int, p.max, p.sv], [22, 30, ["int", "car"]], "la original no cambia");
  assert.deepEqual(F.cambios(p, { ab: { int: 17 }, max: 7, sv: ["int", "sab"] }), ["Inteligencia: 22 → 17", "PG máximos: 30 → 7", "Salvaciones: quita Carisma; añade Sabiduría"]);
  assert.deepEqual(F.leer(null, R).c, {}); assert.deepEqual(F.leer({ cambios: { ca: 15 } }, R).c, { ac: 15 });
  assert.deepEqual(F.revisar(F.aplicar(p, d.c.ab ? { ab: { int: 17 }, max: 7, sv: ["int", "sab"] } : {}), R).I, []);
});

test("con los manuales del personaje: subclase y dotes se comprueban y lo ajeno dice de qué libro es", () => {
  const RM = { ...R, fuente: "la SRD 5.2.1 ni de Tasha", subs: { Guerrero: ["Campeón", "Caballero rúnico"] }, dotes: ["Alerta", "Mejora de característica", "Telepático"],
    otros: { "guardian de las sombras": "Xanathar", "piel de dragon": "Xanathar", "goliat de piedra": "Volo" } };
  const ok = { ...guerrero(), level: 3, max: 31, sub: "Caballero rúnico", feats: ["Alerta", "Telepático (Int)"] };
  assert.deepEqual(F.revisar(ok, RM).I.filter((x) => x.k === "sub" || x.k === "feats"), []);
  const mal = F.revisar({ ...ok, sub: "Guardián de las sombras", feats: ["Alerta", "Piel de dragón", "Inventada"] }, RM).I;
  const sub = mal.filter((x) => x.k === "sub")[0], fe = mal.filter((x) => x.k === "feats");
  assert.equal(sub.l, "err"); assert.match(sub.t, /Guardián de las sombras.*Xanathar.*este personaje no usa/);
  assert.equal(sub.libro, "Xanathar");
  assert.equal(fe.length, 2); assert.match(fe[0].t, /Piel de dragón.*Xanathar/); assert.equal(fe[0].libro, "Xanathar");
  assert.equal(fe[1].l, "warn"); assert.match(fe[1].t, /Inventada.*SRD 5\.2\.1 ni de Tasha/);
  const esp = F.revisar({ ...ok, race: "Goliat de piedra" }, RM).I.filter((x) => x.k === "race")[0];
  assert.match(esp.t, /Volo.*este personaje no usa/); assert.equal(esp.libro, "Volo");
  assert.match(F.revisar({ ...ok, race: "Otra" }, RM).I.filter((x) => x.k === "race")[0].t, /de la SRD 5\.2\.1 ni de Tasha/);
  assert.deepEqual(F.revisar({ ...guerrero(), sub: "Lo que sea", feats: ["Inventada"] }, R).I.filter((x) => x.k === "sub" || x.k === "feats"), [], "sin listas no se revisan");
});

test("una variante de otro manual no impide reconocer la especie", () => {
  const FX = globalThis.FICHA, R = { cl: {}, bg: {}, sp: { "Dracónido": { v: 9 }, "Dracónido cromático": { v: 9 }, "Elfo": { v: 9 }, "Enano": { v: 9 } }, fuente: "X" };
  const especie = (race) => FX.revisar({ race, ab: {} }, R).I.filter((x) => x.k === "race").length;
  assert.equal(especie("Dracónido cromático"), 0);
  assert.equal(especie("Dracónido cromático (azul)"), 0);
  assert.equal(especie("Dracónido"), 0);
  assert.equal(especie("Elfo enano"), 1);
});
