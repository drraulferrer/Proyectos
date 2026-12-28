import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const lee = (f) => readFileSync(new URL("../" + f, import.meta.url), "utf8"), html = lee("index.html");
globalThis.window = globalThis;
(0, eval)(lee("progresion.js")); (0, eval)(lee("bicho.js")); (0, eval)(lee("resistencias.js"));
const R = globalThis.RESIS, B = globalThis.BICHO, P = globalThis.PROGRESION || globalThis.PROG;
const pj = (o) => ({ race: "Humano", cls: "Guerrero", level: 1, ...o });
const fijas = (o, L) => R.ficha(pj(o), L).r;

test("especies: enano, dracónido, tiefling y aasimar", () => {
  assert.equal(fijas({ race: "Enano" }), "veneno");
  assert.equal(fijas({ race: "Dracónido", lin: "Plata" }), "frío");
  assert.equal(fijas({ race: "Tiefling", lin: "Ctónico" }), "necrótico");
  assert.equal(fijas({ race: "Aasimar" }), "necrótico, radiante");
  for (const race of ["Humano", "Elfo", "Gnomo", "Goliat", "Mediano", "Orco"]) assert.equal(fijas({ race }), "", race);
});

test("cada linaje dracónico coincide con el tipo que ya enseña el creador", () => {
  const ops = /"Dracónido": \{ etq: "Linaje dracónico", ops: (\[\[.*?\]\])\.map/.exec(lee("progresion.js"))[1];
  for (const [n, t] of JSON.parse(ops)) assert.equal(fijas({ race: "Dracónido", lin: n }), t, n);
});

test("sin linaje apuntado se lee de los rasgos o se pide elegir", () => {
  assert.equal(fijas({ race: "Dracónido", traits: "Aliento. Linaje dracónico: Rojo" }), "fuego");
  const p = pj({ race: "Tiefling" });
  assert.equal(R.ficha(p).r, "");
  const e = R.elecciones(p); assert.equal(e.length, 1); assert.deepEqual(e[0].ops, ["fuego", "necrótico", "veneno"]);
  assert.equal(R.ficha({ ...p, res: { [e[0].k]: "fuego" } }).r, "fuego");
  assert.equal(R.ficha({ ...p, res: { [e[0].k]: "trueno" } }).r, "", "una elección que la especie no da no vale");
});

test("clases y subclases de la SRD, a su nivel", () => {
  assert.equal(R.elecciones(pj({ cls: "Hechicero", sub: "Hechicería dracónica", level: 5 })).length, 0);
  assert.deepEqual(R.elecciones(pj({ cls: "Hechicero", sub: "Hechicería dracónica", level: 6 }))[0].ops, ["ácido", "frío", "fuego", "relámpago", "veneno"]);
  const br = R.elecciones(pj({ cls: "Brujo", sub: "Patrón infernal", level: 10 }))[0];
  assert.equal(br.ops.length, 12); assert.ok(!br.ops.includes("fuerza"));
  const dr = pj({ cls: "Druida", sub: "Círculo de la tierra", level: 10 });
  assert.deepEqual(R.elecciones(dr)[0].ops, ["frío", "fuego", "relámpago", "veneno"]);
  assert.match(R.ficha(dr).im, /envenenado/);
  assert.match(R.ficha(pj({ cls: "Paladín", level: 10, sub: "Juramento de entrega" })).im, /asustado, hechizado/);
  assert.equal(R.ficha(pj({ cls: "Paladín", level: 6, sub: "Juramento de entrega" })).im, "");
});

test("la furia solo resiste el daño físico, y solo mientras dura", () => {
  const b = pj({ cls: "Bárbaro", sub: "Senda del berserker", level: 6 });
  assert.equal(R.ficha(b).r, "");
  const f = R.ficha(b, [], { furia: true });
  assert.equal(B.dano([[11, "cortante"]], f).n, 5);
  assert.equal(B.dano([[11, "fuego"]], f).n, 11);
  assert.match(f.im, /asustado/);
  assert.match(R.resumen(b), /En furia.*contundente/);
});

test("dos resistencias al mismo tipo no se acumulan", () => {
  const f = R.ficha(pj({ race: "Enano", resx: "veneno" }));
  assert.equal(f.r, "veneno"); assert.equal(B.dano([[10, "veneno"]], f).n, 5);
});

const sub = (n, clase, ...rasgos) => ({ tipo: "subclase", n, clase, libro: "M", rasgos });
test("lee las resistencias de los resúmenes de tus manuales", () => {
  const L = [sub("Uno", "Guerrero", [10, "Mente", "Tienes resistencia al daño psíquico y puedes terminar los estados hechizado o asustado."]),
    sub("Dos", "Guerrero", [7, "Aura", "Tú y tus aliados en tu aura tenéis resistencia al daño necrótico, psíquico y radiante."]),
    sub("Tres", "Guerrero", [14, "Forma", "En Forma estrellada tienes resistencia al daño contundente, perforante y cortante."]),
    sub("Cuatro", "Guerrero", [7, "Conoce", "Descubres si una criatura cercana tiene resistencias, inmunidades o vulnerabilidades."]),
    sub("Cinco", "Guerrero", [6, "Mar", "Tu emanación te da vuelo, y en ella tenéis resistencia a relámpago, trueno y frío."]),
    sub("Seis", "Guerrero", [10, "Defensas", "Eres inmune a hechizado; con tu reacción devuelves daño psíquico."]),
    sub("Siete", "Guerrero", [3, "Furias", "Eliges un beneficio: resistencia, velocidad extra o ventaja."]),
    { tipo: "especie", n: "Tortuga", libro: "M", r: "Tiene resistencia al daño de frío." }];
  const f = (s, level) => R.ficha(pj({ sub: s, level }), L);
  assert.equal(f("Uno", 9).r, ""); assert.equal(f("Uno", 10).r, "psíquico"); assert.equal(f("Uno", 10).im, "");
  assert.equal(f("Dos", 7).r, "necrótico, psíquico, radiante");
  assert.equal(f("Tres", 14).r, "", "la forma estrellada no está siempre activa");
  assert.match(R.resumen(pj({ sub: "Tres", level: 14 }), L), /Forma.*contundente/);
  assert.equal(R.resumen(pj({ sub: "Cuatro", level: 14 }), L), "");
  assert.equal(f("Cinco", 6).r, ""); assert.match(R.resumen(pj({ sub: "Cinco", level: 6 }), L), /relámpago, trueno, frío/);
  assert.match(f("Seis", 10).im, /hechizado/); assert.equal(f("Seis", 10).r, "");
  assert.match(R.resumen(pj({ sub: "Siete", level: 3 }), L), /Furias/);
  assert.equal(R.ficha(pj({ race: "Tortuga" }), L).r, "frío");
});

test("los datos raros no rompen nada", () => {
  for (const p of [null, {}, { race: 3, cls: null, level: "x", res: "no", resx: 5, feats: "a" }]) { assert.equal(R.ficha(p).r, ""); assert.equal(R.resumen(p), ""); assert.deepEqual(R.elecciones(p), []); }
  assert.equal(fijas({ resx: "Fuego, <b>, FRIO" }), "frío, fuego");
});

test("el tipo del golpe de una criatura sale de su ficha", () => {
  const D = JSON.parse(lee("data/srd-fichas.json")).m;
  assert.equal(B.golpe(D["Elemental de fuego"], "su toque", "2d6+3"), "fuego");
  assert.equal(B.golpe(D.Aboleth, "un tentáculo", "2d6+5"), "contundente");
  assert.equal(B.golpe(D["Dragón rojo adulto"], "un desgarro", "1d10+8"), "cortante");
  assert.equal(B.golpe(null, "x", "1d6"), "");
  assert.equal(B.aliento(D["Dragón rojo adulto"]), "fuego");
});

test("el creador, la ficha, la IA y el combate usan las resistencias", () => {
  assert.match(html, /<script src="resistencias\.js\?v=\d+"><\/script>/);
  const trozo = (a, b) => { const i = html.indexOf(a); assert.ok(i >= 0, a); return html.slice(i, html.indexOf(b, i + 1)); };
  assert.match(trozo("function ccHtml(", "\n/*"), /ccResHtml\(/);
  assert.match(trozo("function pcExtraHtml(", "\nfunction "), /resFicha\(/);
  assert.match(trozo("function pcCtx0(", "\nfunction "), /resTxt\(/);
  assert.match(trozo("function pfPj(", "\nfunction "), /resTxt\(/);
  assert.match(trozo("function ccPrompt(", "\n/*"), /RESIS\.guia/);
  for (const a of ["function monsterTurn(", "function monCast0("]) assert.ok(!/[^a-zA-Z]hurt\(/.test(trozo(a, "\nfunction ")), a);
});
