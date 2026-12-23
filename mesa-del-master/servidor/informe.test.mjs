import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import "../informe.js";

const I = globalThis.INFORME;
const lee = (f) => fs.readFileSync(new URL("../" + f, import.meta.url), "utf8");

const HISTORIA = {
  title: "La campana hundida", system: "D&D 5.5",
  zero: "Brumaverde es un pueblo de pescadores apretado contra un acantilado. La alcaldesa busca gente de fuera para un trabajo que los del pueblo no quieren hacer.\n\n¿Qué te ha traído a un pueblo tan apartado?\n¿Qué es lo que más te inquieta del mar?",
  desc: "El farero Aldric hundió la barca a propósito. Su hija Mirel guarda la campana en la gruta de Sal Negra.",
  chapters: [{ title: "El faro viejo", note: "Aldric vigila desde arriba." }, { title: "La gruta de Sal Negra", note: "Mirel espera con la campana." }],
  npcs: [{ name: "Aldric Voss", role: "farero", secret: "Trabaja para la Orden del Ahogado." }, { name: "Alcaldesa Berta", role: "alcaldesa", wants: "Recuperar la campana" }],
  quests: [{ title: "Recuperar la campana", giver: "Alcaldesa Berta" }],
};

test("el informe se limpia: campos conocidos, textos acotados y listas cortas", () => {
  const o = I.limpia({ gancho: "  Algo **suena** bajo el agua — y nadie baja.  ", mundo: "x".repeat(5000), papel: 7, tono: "Misterio\u0000 costero", encajan: ["a", "", 3, "b", "c", "d", "e"], rumores: "no es lista", preguntas: ["¿Vienes?"], pub: true, otro: "<script>" });
  assert.equal(o.gancho, "Algo suena bajo el agua, y nadie baja.");
  assert.equal(o.mundo.length, I.LIM.mundo);
  assert.equal(o.papel, "");
  assert.equal(o.tono, "Misterio costero");
  assert.deepEqual(o.encajan, ["a", "b", "c", "d"]);
  assert.deepEqual(o.rumores, []);
  assert.deepEqual(o.preguntas, ["¿Vienes?"]);
  assert.equal("otro" in o, false);
  assert.equal("pub" in o, false);
  assert.equal(I.limpia({}), null);
  assert.equal(I.limpia(null), null);
  assert.equal(I.limpia({ gancho: "   ", encajan: [] }), null);
});

test("solo se publica si el máster lo ha marcado", () => {
  assert.equal(I.publico({ gancho: "Hola" }), null);
  assert.deepEqual(I.publico({ gancho: "Hola", pub: true }).gancho, "Hola");
  assert.equal(I.publico({ pub: true }), null);
});

test("las secciones salen en orden y sin las vacías", () => {
  const S = I.secciones({ mundo: "Un pueblo.", encajan: ["Alguien de mar"], preguntas: [] });
  assert.deepEqual(S, [{ k: "mundo", t: "Dónde empieza", p: "Un pueblo." }, { k: "encajan", t: "Personajes que encajan", l: ["Alguien de mar"] }]);
  assert.deepEqual(I.secciones(null), []);
});

test("el texto para enviar lleva título, secciones y datos prácticos", () => {
  const t = I.texto({ gancho: "Algo suena bajo el agua.", mundo: "Un pueblo.", rumores: ["El mar cobra"] }, { titulo: "La campana hundida", datos: ["Sistema: D&D 5.5", "", "Nivel: 1"], enlace: "https://ejemplo.test/?m=abc" });
  assert.equal(t, "La campana hundida\nInforme para la sesión 0\n\nAlgo suena bajo el agua.\n\nDónde empieza\nUn pueblo.\n\nLo que se cuenta por allí\n- El mar cobra\n\nSistema: D&D 5.5\nNivel: 1\n\nhttps://ejemplo.test/?m=abc");
  assert.equal(I.texto(null, { titulo: "X" }), "");
});

test("el encargo a la IA solo lleva lo que los jugadores pueden saber", () => {
  const p = I.encargo(HISTORIA, { nivel: "Para personajes de nivel 1", grupo: ["Brenna"], callar: ["Aldric", "Mirel"] });
  assert.match(p, /sesión cero/);
  assert.match(p, /Brumaverde es un pueblo/);
  assert.doesNotMatch(p, /hundió la barca/, "con introducción escrita, la sinopsis no entra");
  assert.doesNotMatch(p, /Orden del Ahogado/);
  assert.match(p, /NO NOMBRES[^\n]*Aldric, Mirel/);
  assert.match(p, /"gancho":""/);
  assert.match(p, /español de España/);
  const sin = I.encargo({ title: "T", desc: "Sinopsis privada." }, {});
  assert.match(sin, /SOLO PARA EL MÁSTER/);
  assert.match(sin, /Sinopsis privada/);
  assert.match(I.encargo({ title: "T" }, { adulto: true }), /mayores de 18/);
});

test("la respuesta de la IA se lee aunque venga con adornos o a medias", () => {
  const o = I.leer({ gancho: "**Algo** suena.", mundo: "Un pueblo.\r\n\r\n\r\nCon niebla.", encajan: "Uno\nDos", preguntas: ["- ¿Qué te trae?", "2. ¿A quién conoces?"] });
  assert.equal(o.gancho, "Algo suena.");
  assert.equal(o.mundo, "Un pueblo.\n\nCon niebla.");
  assert.deepEqual(o.encajan, ["Uno", "Dos"]);
  assert.deepEqual(o.preguntas, ["¿Qué te trae?", "¿A quién conoces?"]);
  assert.equal(I.leer(null), null);
  assert.equal(I.leer({ x: 1 }), null);
});

test("sin IA, el informe se monta con la introducción para jugadores", () => {
  const o = I.deIntro(HISTORIA.zero);
  assert.equal(o.gancho, "Brumaverde es un pueblo de pescadores apretado contra un acantilado.");
  assert.equal(o.mundo, "La alcaldesa busca gente de fuera para un trabajo que los del pueblo no quieren hacer.");
  assert.deepEqual(o.preguntas, ["¿Qué te ha traído a un pueblo tan apartado?", "¿Qué es lo que más te inquieta del mar?"]);
  assert.equal(I.deIntro(""), null);
  assert.equal(I.deIntro("Una sola frase.").gancho, "Una sola frase.");
});

test("los nombres que solo están en las notas del máster quedan vetados", () => {
  const V = I.vetados(HISTORIA, { grupo: ["Brenna"] });
  assert.ok(V.includes("Aldric"));
  assert.ok(V.includes("Mirel"));
  assert.ok(V.includes("Voss"));
  assert.ok(V.includes("Ahogado"));
  assert.equal(V.includes("Brumaverde"), false, "sale en la introducción");
  assert.equal(V.includes("Recuperar"), false, "abre frase: no es un nombre");
  assert.equal(V.includes("Alcaldesa"), false, "la introducción habla de la alcaldesa");
  const T = I.vetados({ npcs: [{ name: "Hermana Calia" }, { name: "Maese Ordul" }] });
  assert.deepEqual(T, ["Calia", "Ordul"], "el tratamiento no es el nombre");
  assert.deepEqual(I.vetados(null), []);
});

test("el aviso de fugas dice qué nombres vetados aparecen en el informe", () => {
  const limpio = { gancho: "Algo suena bajo el agua de Brumaverde.", rumores: ["El mar se quedó la campana"] };
  assert.deepEqual(I.fugas(limpio, HISTORIA), []);
  const fuga = { gancho: "El farero Aldric os espera.", rumores: ["Dicen que Mirel no ha vuelto", "Aldric otra vez"] };
  assert.deepEqual(I.fugas(fuga, HISTORIA), ["Aldric", "Mirel"]);
  assert.deepEqual(I.fugas(null, HISTORIA), []);
});

test("las listas se editan a una línea por elemento", () => {
  assert.equal(I.aLineas(["uno", "dos"]), "uno\ndos");
  assert.deepEqual(I.deLineas(" uno \n\n- dos\n"), ["uno", "dos"]);
  assert.equal(I.aLineas(null), "");
});

test("la página carga el módulo y lo usa en la sesión 0, en lo publicado y en la invitación", () => {
  const html = lee("index.html");
  assert.match(html, /<script src="informe\.js\?v=\d+"><\/script>/);
  assert.match(html, /id="z-inf"/);
  assert.match(html, /INF\.publico\(s\.informe\)/);
  assert.match(html, /function psInfHtml\(/);
  assert.match(lee("manual.html"), /Informe para los jugadores/);
});

// Caza nombres mal escritos. No ve el ámbito: una función definida dentro de otro bloque cerrado pasa esta prueba
// y falla en el navegador (pasó con djParty), así que no sustituye a abrir la tarjeta de sesión 0.
// Por eso el bloque vive junto al sitio de jugadores, que es el ámbito de casi todo lo que llama.
test("el bloque del informe solo llama a funciones que existen en la página", () => {
  const html = lee("index.html");
  const a = html.indexOf("/* ---- informe para los jugadores"), b = html.indexOf("/* ---- fin del informe para los jugadores");
  assert.ok(a > 0 && b > a);
  const bloque = html.slice(a, b).replace(/'(?:[^'\\\n]|\\.)*'|"(?:[^"\\\n]|\\.)*"/g, '""');
  const propias = new Set(["function", "if", "return", "confirm", "docOpen", "Boolean"]);
  const llamadas = new Set([...bloque.matchAll(/(?<![.\w$])([A-Za-z_$][\w$]*)\(/g)].map((m) => m[1]).filter((n) => !propias.has(n)));
  assert.ok(llamadas.size > 10);
  for (const n of llamadas) assert.ok(html.includes("function " + n + "(") || n === "$", "falta la función " + n);
});
