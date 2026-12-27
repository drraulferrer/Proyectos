/* Pruebas de libro-mesa.js: las hojas que el libro de la aventura trae para usar en la mesa (hoja de combate con
   casillas, fichas para recortar, hoja de seguimiento y la página de cómo usar la aventura). */
import { test } from "node:test";
import assert from "node:assert/strict";
import "../libro-mesa.js";
import "../libro.js";

const M = globalThis.LIBROMESA, L = globalThis.LIBRO;
const cuenta = (h, x) => h.split(x).length - 1;

const LIBRO = {
  id: "b1", title: "El Farol <Verde>", system: "D&D 5.5", nivel: "nivel 2",
  secs: [
    { t: "El vado", x: "OBJETIVO: Que crucen el río.\n\nLlegan al vado.\n\nAYUDA: Carta de Tomé\nNo subas.", cmb: ["Goblin x 3, Lobo huargo"], maps: ["m1"] },
    { t: "La torre", x: "Suben.\n\n## Guía de tiradas\n\n- **Forzar la puerta**: Fuerza (Atletismo) CD 15", cmb: ["2 goblins y Gólem de hierro", "Ogro <rojo> x 1"], maps: [] },
    { t: "El faro", x: "> Veis la luz.\n\nNada más.", maps: [] }
  ],
  maps: [{ id: "m1", name: "Vado", src: "", w: 700, h: 700, cell: 70 }],
  pnj: [{ name: "Nela Brisa", role: "Aprendiz", src: "data:nela" }, { name: "Tomé", role: "Farero", src: "" }],
  mons: [{ n: "Goblin", ca: 15, pg: 7, vd: "1/4", atq: 4, dmg: "1d6+2", num: 1, src: "data:goblin" }, { n: "Lobo huargo", ca: 14, pg: "37 (5d10+10)", vd: 1, atq: 5, dmg: "2d6+3", num: 1, src: "" },
    { n: "Gólem de hierro", ca: 20, pg: 252, vd: 16, atq: 13, dmg: "3d8+7", num: 2, src: "" }],
  objs: [{ n: "Llave de latón", linea: "Objeto de la trama", q: "Abre la linterna.", d: "En la torre" }]
};

test("enemigos lee la marca de combate: cantidad detrás con «x» o delante, y varios tipos", () => {
  assert.deepEqual(M.enemigos("Goblin x 3, Lobo huargo"), [{ n: "Goblin", q: 3 }, { n: "Lobo huargo", q: 1 }]);
  assert.deepEqual(M.enemigos("2 goblins y Gólem de hierro"), [{ n: "goblins", q: 2 }, { n: "Gólem de hierro", q: 1 }]);
  assert.deepEqual(M.enemigos("Bandido × 2; Capitán*1 + Perro"), [{ n: "Bandido", q: 2 }, { n: "Capitán", q: 1 }, { n: "Perro", q: 1 }]);
  assert.deepEqual(M.enemigos("Rata x 999"), [{ n: "Rata", q: 12 }]); /* una marca disparatada no llena el libro de casillas */
  assert.deepEqual(M.enemigos(""), []);
  assert.deepEqual(M.enemigos(null), []);
});

test("combates reúne por escena los enemigos de sus marcas y los casa con las criaturas del libro", () => {
  const C = M.combates(LIBRO);
  assert.deepEqual(C.map((c) => c.e), [1, 2]);
  assert.deepEqual(C[0].foes.map((f) => [f.n, f.q, !!f.m]), [["Goblin", 3, true], ["Lobo huargo", 1, true]]);
  /* «goblins» es el Goblin del apéndice; lo que no está en el libro se queda con el nombre de la marca */
  assert.deepEqual(C[1].foes.map((f) => [f.n, f.q, !!f.m]), [["Goblin", 2, true], ["Gólem de hierro", 1, true], ["Ogro <rojo>", 1, false]]);
  assert.deepEqual(M.combates({ secs: [{ t: "A", x: "Nada." }] }), []);
  assert.deepEqual(M.combates(null), []);
});

test("cada tipo de enemigo tiene su letra, sin repetirse, y cada ejemplar su número", () => {
  const K = M.claves(LIBRO);
  assert.deepEqual(K, { goblin: "G", "lobo huargo": "LH", "golem de hierro": "GH", "ogro <rojo>": "OR" });
  /* dos nombres con la misma inicial no comparten letra */
  const K2 = M.claves({ secs: [{ t: "A", x: "", cmb: ["Rata, Rasquín, Rana"] }] });
  assert.equal(new Set(Object.values(K2)).size, 3);
  assert.equal(K2.rata, "R");
});

test("fichas da una por ejemplar, con la mayor cantidad que sale en un mismo combate, y una por personaje con retrato", () => {
  const F = M.fichas(LIBRO);
  assert.deepEqual(F.map((f) => f.k), ["G1", "G2", "G3", "LH", "GH", "OR", "NB"]);
  assert.deepEqual(F.filter((f) => f.de === "criatura").length, 6);
  assert.equal(F[0].src, "data:goblin");
  assert.equal(F[3].src, ""); /* sin imagen, la ficha lleva solo su letra */
  assert.deepEqual(F[6], { k: "NB", n: "Nela Brisa", src: "data:nela", de: "personaje", mm: 25 }); /* Tomé no tiene retrato */
  assert.ok(F.every((f) => f.mm === 25)); /* sin tamaño conocido, todas miden una casilla */
  assert.deepEqual(M.fichas({ secs: [] }), []);
});

test("las fichas tienen un tope por tipo y otro en total", () => {
  const b = { secs: [{ t: "A", x: "", cmb: ["Rata x 12"] }], mons: [], pnj: Array.from({ length: 80 }, (_, i) => ({ name: "Vecino " + i, src: "data:v" })) };
  const F = M.fichas(b);
  assert.equal(F.filter((f) => f.de === "criatura").length, 8);
  assert.ok(F.length <= 48);
});

test("casillas agrupa de cinco en cinco para contar de un vistazo", () => {
  const h = M.casillas(7);
  assert.equal(cuenta(h, 'class="lb-cas'), 7);
  assert.equal(cuenta(h, 'class="lb-g5"'), 2); /* un grupo de cinco y otro con las dos que sobran */
  assert.equal(cuenta(M.casillas(10), 'class="lb-g5"'), 2);
  assert.equal(M.casillas(0), "");
  assert.equal(M.casillas(-3), "");
});

test("la hoja de combate trae, por escena, cada enemigo con sus cifras y sus puntos de golpe para tachar", () => {
  const h = M.hojaCombate(LIBRO);
  assert.ok(h.includes("<h2>Hoja de combate</h2>"));
  assert.ok(h.includes("Escena 1: El vado") && h.includes("Escena 2: La torre") && !h.includes("El faro"));
  assert.ok(h.includes("CA 15") && h.includes("+4 al ataque, 1d6+2 de daño"));
  /* tres goblins en la escena 1 y dos en la 2, con 7 casillas cada uno; el lobo, 37 */
  assert.equal(cuenta(h, "<b>G1</b>"), 2);
  assert.equal(cuenta(h, "<b>G3</b>"), 1);
  assert.equal(cuenta(h, 'class="lb-cas'), 5 * 7 + 37);
  /* 252 puntos de golpe no caben en casillas: se apuntan */
  assert.match(h, /<b>GH<\/b>[^]*?PG 252[^]*?lb-raya/);
  /* lo que no está en el apéndice de criaturas deja sitio para escribir sus cifras, y no se cuela sin escapar */
  assert.ok(h.includes("Ogro &lt;rojo&gt;") && !h.includes("<rojo>"));
  assert.ok(cuenta(h, "lb-red") >= 16); /* asaltos */
  assert.equal(M.hojaCombate({ secs: [{ t: "A", x: "Nada." }] }), "");
});

test("la hoja de fichas dice el tamaño, pinta cada ficha con su letra y explica de quién es cada una", () => {
  const h = M.hojaFichas(LIBRO);
  assert.ok(h.includes("<h2>Fichas para recortar</h2>") && h.includes("25 mm"));
  assert.equal(cuenta(h, 'class="lb-ficha'), 7);
  assert.equal(cuenta(h, 'src="data:goblin"'), 3);
  assert.ok(h.includes("<b>G</b> Goblin") && h.includes("<b>NB</b> Nela Brisa"));
  assert.ok(!h.includes("<rojo>"));
  assert.equal(M.hojaFichas({ secs: [] }), "");
});

test("objetivos saca el de cada escena, y deja en blanco la que no lo tiene", () => {
  assert.deepEqual(M.objetivos(LIBRO), [{ e: 1, t: "El vado", o: "Que crucen el río." }, { e: 2, t: "La torre", o: "" }, { e: 3, t: "El faro", o: "" }]);
});

test("la hoja de seguimiento lista escenas, ayudas, personajes y objetos para marcar, y deja sitio para escribir", () => {
  const h = M.seguimiento(LIBRO, L.ayudas(LIBRO.secs));
  assert.ok(h.includes("<h2>Hoja de seguimiento</h2>"));
  assert.ok(h.includes("<b>Escena 1: El vado.</b> Que crucen el río."));
  assert.ok(h.includes("Carta de Tomé") && h.includes("escena 1"));
  assert.ok(h.includes("Nela Brisa") && h.includes("Tomé") && h.includes("Llave de latón"));
  assert.ok(cuenta(h, "lb-lin") >= 8);
  assert.ok(cuenta(h, 'class="lb-cas') >= 3 + 1 + 1);
  /* un libro sin personajes ni objetos no lleva esos apartados */
  const m = M.seguimiento({ secs: [{ t: "Uno", x: "Texto." }] }, []);
  for (const x of ["Personajes", "Objetos", "Ayudas"]) assert.ok(!m.includes(x), x);
  assert.equal(M.seguimiento({ secs: [] }, []), "");
});

test("cómo usar la aventura explica solo las piezas que el libro trae", () => {
  const h = M.comoUsar(LIBRO, L.ayudas(LIBRO.secs));
  assert.ok(h.includes("<h3>Cómo usar esta aventura</h3>"));
  for (const x of ["Objetivo de la escena", "Texto para leer", "Guía de tiradas", "Ayudas de juego", "Plano", "Fichas para recortar", "Hoja de combate", "Hoja de seguimiento"]) assert.ok(h.includes(x), x);
  assert.ok(h.includes("Antes de la sesión") && cuenta(h, 'class="lb-cas') >= 3);
  const m = M.comoUsar({ system: "D&D 5.5", secs: [{ t: "Uno", x: "Texto." }] }, []);
  for (const x of ["Texto para leer", "Guía de tiradas", "Ayudas de juego", "Plano", "Fichas para recortar", "Hoja de combate", "Personajes", "Criaturas", "Resumen"]) assert.ok(!m.includes(x), x);
  assert.equal(M.comoUsar({ secs: [] }, []), "");
});

test("la atribución de la SRD sale en los libros de D&D 5 y no en los de otro sistema", () => {
  for (const s of ["D&D 5.5", "D&D 5e", "Quinta edición", "", undefined]) assert.ok(M.legal(s).includes("SRD 5.2.1") && M.legal(s).includes("creativecommons.org/licenses/by/4.0"), String(s));
  for (const s of ["Pathfinder 2", "La llamada de Cthulhu"]) assert.equal(M.legal(s), "", s);
});

test("el libro entero incluye las hojas de mesa, detrás de los apéndices, y las cuenta en la contraportada", () => {
  const h = L.html(LIBRO);
  const orden = ["Cómo usar esta aventura", "<h2>Escena 1: El vado</h2>", "<h2>Criaturas</h2>", "<h2>Ayudas de juego</h2>", "<h2>Hoja de seguimiento</h2>", "<h2>Hoja de combate</h2>", "<h2>Fichas para recortar</h2>", 'class="lb-contra'];
  const pos = orden.map((x) => h.indexOf(x));
  assert.ok(pos.every((p) => p >= 0), JSON.stringify(pos));
  assert.deepEqual(pos, [...pos].sort((a, b) => a - b));
  assert.ok(h.includes("7 fichas para recortar"));
  assert.ok(!h.includes("<rojo>"));
});

test("el recuadro de combate de una escena resalta sus etiquetas y recibe la ilustración del combate", () => {
  const x = "Llegan.\n\nCOMBATE: Emboscada en el vado\nEnemigos: tres **goblins** y un lobo.\nAl empezar: los goblins, tras las rocas (B2).\nTáctica: 1. Disparan. 2. Huyen <si> cae el lobo.\nSi vencen: el camino queda libre.\n\nSiguen.";
  const c = L.cuerpo(x);
  assert.ok(c.includes('<aside class="lb-caja lb-combate"><h4>Emboscada en el vado</h4>'));
  assert.ok(c.includes("<p><b>Enemigos:</b> tres <b>goblins</b> y un lobo.</p>"));
  assert.ok(c.includes("<p><b>Táctica:</b> 1. Disparan. 2. Huyen &lt;si&gt; cae el lobo.</p>"));
  const h = L.html({ title: "T", secs: [{ t: "Uno", x, arte: [{ src: "data:a", t: "El vado" }] }] });
  assert.ok(h.indexOf("Si vencen") < h.indexOf("data:a") && h.indexOf("data:a") < h.indexOf("Siguen."));
  assert.ok(L.FORMATO.includes("COMBATE:"));
});

/* ---- fichas de 38 mm para las criaturas grandes ---- */
const FILAS = [
  ["Gólem de hierro", "Iron Golem", "Autómata", "grande", 20, 252, -1, "16", 10, "3d8+7", 2, "un golpe", "9 m", 15000, 0, 5, 0, ""],
  ["Lobo huargo", "Dire Wolf", "Bestia", "grande", 14, 22, 2, "1", 5, "1d10+3", 1, "un mordisco", "15 m", 200, 1, 2, 0, ""],
  ["Goblin", "Goblin", "Feérico", "pequeño", 15, 10, 2, "1/4", 4, "1d6+2", 1, "una cimitarra", "9 m", 50, -1, 0, 0, ""],
  ["Plebeyo", "Commoner", "Humanoide", "Medium or small", 10, 4, 0, "0", 2, "1d4", 1, "un garrote", "9 m", 10, 0, 0, 0, ""]
];

test("grande reconoce los tamaños que ocupan más de una casilla, en castellano o en inglés", () => {
  ["grande", "Grande", "enorme", "gargantuesco", "Large", "huge", "Gargantuan"].forEach((t) => assert.equal(M.grande(t), true, t));
  ["mediano", "pequeño", "diminuto", "Medium or small", "", null, undefined, 7].forEach((t) => assert.equal(M.grande(t), false, String(t)));
});

test("conTamano apunta el tamaño de cada criatura con el del bestiario, sin tocar el libro que recibe", () => {
  const antes = JSON.stringify(LIBRO), b = M.conTamano(LIBRO, FILAS);
  assert.equal(JSON.stringify(LIBRO), antes);
  assert.notEqual(b, LIBRO);
  assert.deepEqual(b.mons.map((m) => m.tam || ""), ["pequeño", "grande", "grande"]);
  assert.equal(b.title, LIBRO.title);
  /* el nombre casa sin tildes ni mayúsculas, y el tamaño que ya traía el libro manda */
  const c = M.conTamano({ mons: [{ n: "GOLEM DE HIERRO" }, { n: "Lobo huargo", tam: "mediano" }, { n: "Bicho raro" }] }, FILAS);
  assert.deepEqual(c.mons.map((m) => m.tam), ["grande", "mediano", undefined]);
  /* sin bestiario o sin criaturas no hay nada que apuntar */
  assert.deepEqual(M.conTamano(LIBRO, null).mons, LIBRO.mons);
  assert.deepEqual(M.conTamano({ secs: [] }, FILAS), { secs: [] });
  assert.deepEqual(M.conTamano(null, FILAS), {});
});

test("las fichas de las criaturas grandes miden 38 mm y las demás 25", () => {
  const F = M.fichas(M.conTamano(LIBRO, FILAS));
  assert.deepEqual(F.map((f) => f.k + ":" + f.mm), ["G1:25", "G2:25", "G3:25", "LH:38", "GH:38", "OR:25", "NB:25"]);
});

test("la hoja de fichas pinta las grandes a 38 mm y solo las nombra si las hay", () => {
  const h = M.hojaFichas(M.conTamano(LIBRO, FILAS));
  assert.ok(h.includes("38 mm") && h.includes("25 mm"));
  assert.equal(cuenta(h, "lb-f38"), 2);
  assert.equal(cuenta(h, 'class="lb-ficha'), 7);
  const sin = M.hojaFichas(LIBRO);
  assert.ok(!sin.includes("38 mm") && !sin.includes("lb-f38"));
});

test("el libro entero saca la ficha grande cuando la criatura trae su tamaño", () => {
  const h = L.html(M.conTamano(LIBRO, FILAS));
  assert.equal(cuenta(h, "lb-f38"), 2);
  assert.ok(!L.html(LIBRO).includes("lb-f38"));
});
