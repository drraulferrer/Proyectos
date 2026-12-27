import { test } from "node:test";
import assert from "node:assert/strict";
import "../criaturas.js";

const C = globalThis.CRIATURAS;
const N = ["Rata gigante", "Bandido", "Capitán bandido", "Goblin guerrero", "Jefe goblin", "Esqueleto", "Lobo", "Lobo terrible", "Mago renegado", "Oso pardo"];

test("la clave quita acentos y mayúsculas", () => {
  assert.equal(C.clave("  Capitán  Bandido "), "capitan bandido");
});

test("encuentra los nombres completos, también en plural y sin acentos", () => {
  assert.deepEqual(C.enTexto("Tres esqueletos guardan la cripta y dos ratas gigantes roen el grano. El capitan bandido espera.", N), ["Rata gigante", "Capitán bandido", "Esqueleto"]);
});

test("no confunde una palabra con otra más larga", () => {
  assert.deepEqual(C.enTexto("El lobotomizado paseaba por la bandidolandia.", N), []);
});

test("un nombre largo gana al corto que contiene", () => {
  assert.deepEqual(C.enTexto("Un lobo terrible acecha.", N), ["Lobo terrible"]);
  assert.deepEqual(C.enTexto("Un lobo terrible y, lejos, tres lobos.", N), ["Lobo", "Lobo terrible"]);
});

test("la especie suelta trae su variante básica, pero un oficio suelto no trae nada", () => {
  assert.deepEqual(C.enTexto("Una partida de goblins ha tomado el molino.", N), ["Goblin guerrero"]);
  assert.deepEqual(C.enTexto("El capitán del puerto y un mago de la corte discuten con el jefe.", N), []);
  assert.deepEqual(C.enTexto("Hay un oso en la cueva.", N), ["Oso pardo"]);
});

test("el texto de la historia reúne descripción, capítulos, misiones y notas", () => {
  const t = C.texto({ desc: "D", chapters: [{ title: "T", note: "N", foes: "F", leer: "L", ends: "E" }], quests: [{ title: "Q", steps: [{ x: "S" }] }], notes: [{ text: "X" }], npcs: [{ name: "Lobo", role: "R", wants: "W" }] });
  ["D", "T", "N", "F", "L", "E", "Q", "S", "X", "R", "W"].forEach((k) => assert.ok(t.includes(k), k));
  assert.ok(!t.includes("Lobo"), "el nombre de un PNJ no cuenta como criatura");
  assert.equal(C.texto(null), "");
});

test("lee las criaturas que propone el modelo y descarta lo que no vale", () => {
  const L = C.leer([{ nombre: " Ahogado ", vd: "1", aspecto: "Cadáver hinchado" }, { nombre: "" }, null, "Lobo", { nombre: "ahogado", vd: 2 }, { nombre: "x".repeat(90), vd: "1/2" }]);
  assert.deepEqual(L.map((x) => [x.n, x.vd]), [["Ahogado", "1"], ["Lobo", ""], ["x".repeat(60), "1/2"]]);
  assert.equal(L[0].desc, "Cadáver hinchado");
  assert.deepEqual(C.leer("no"), []);
  assert.equal(C.leer(Array.from({ length: 30 }, (_, i) => ({ nombre: "C" + i }))).length, 12);
});

test("solo quedan las que la historia no tiene ya", () => {
  const mons = [["Esqueleto", 13], ["Lobo Terrible", 14]];
  assert.deepEqual(C.nuevas(mons, ["esqueleto", "Lobo", "Lobo terrible", "Bandido", "bandido"]), ["Lobo", "Bandido"]);
  assert.deepEqual(C.nuevas(null, ["Lobo"]), ["Lobo"]);
});

test("las criaturas sueltas son las que el texto de la historia no nombra", () => {
  const s = { desc: "Tres esqueletos guardan la cripta.", chapters: [{ title: "El molino", foes: "Una partida de goblins" }], mons: [["Esqueleto"], ["Goblin guerrero"], ["Ahogado de Malvela"], ["Lobo"]] };
  assert.deepEqual(C.sueltas(s), ["Ahogado de Malvela", "Lobo"]);
  assert.deepEqual(C.sueltas({ mons: [] }), []);
  assert.deepEqual(C.sueltas(null), []);
});

test("lee la propuesta de integración y la ciñe a las criaturas y capítulos que existen", () => {
  const L = C.leerIntegracion({ criaturas: [
    { nombre: "lobo", encaja: false, capitulo: 2, motivo: " Bajan del monte por el hambre. ", lugar: { nombre: "Cañada del Lobo", descripcion: "Un paso estrecho entre rocas" } },
    { nombre: "Esqueleto", encaja: true, capitulo: 9, motivo: "Guardan la cripta" },
    { nombre: "Dragón inventado", capitulo: 1, motivo: "x" },
    { nombre: "Lobo", capitulo: 1, motivo: "repetida" },
    null,
  ] }, ["Esqueleto", "Lobo"], 3);
  assert.equal(L.length, 2);
  assert.deepEqual(L[0], { n: "Lobo", ok: false, cap: 2, x: "Bajan del monte por el hambre.", lugar: { nombre: "Cañada del Lobo", descripcion: "Un paso estrecho entre rocas" } });
  assert.deepEqual(L[1], { n: "Esqueleto", ok: true, cap: 0, x: "Guardan la cripta", lugar: null });
  assert.deepEqual(C.leerIntegracion(null, ["Lobo"], 3), []);
});

test("bestiarios reconoce los manuales de monstruos aceptados en la historia", () => {
  const M = [{ t: "Monster Manual (2024)", tipo: "Reglas básicas" }, { t: "Flee Mortals", tipo: "Bestiario" }, { t: "Tasha's Cauldron of Everything", tipo: "Suplemento" }, { t: "Volo's Guide to Monsters", tipo: "Suplemento" }];
  assert.deepEqual(globalThis.CRIATURAS.bestiarios(M, ["Monster Manual (2024)", "Tasha's Cauldron of Everything", "Flee Mortals"]), ["Monster Manual (2024)", "Flee Mortals"]);
  assert.deepEqual(globalThis.CRIATURAS.bestiarios(M, []), []);
  assert.deepEqual(globalThis.CRIATURAS.bestiarios(null, null), []);
});

test("contexto dice de qué bestiarios sacar las criaturas y contra qué grupo", () => {
  const C = globalThis.CRIATURAS;
  const t = C.contexto({ on: ["Monster Manual (2024)", "Tasha"], bestiarios: ["Monster Manual (2024)"], grupo: [{ n: "Dorna", r: "Enano", c: "Guerrero", l: 3 }, { n: "Ilsa", r: "Elfa", c: "Mago", l: 3 }] });
  assert.match(t, /SRD 5\.2\.1 y estos bestiarios: Monster Manual \(2024\)/);
  assert.match(t, /no valen las de otros manuales/);
  assert.match(t, /GRUPO: 2 personajes: Dorna \(Enano, Guerrero, nivel 3\); Ilsa \(Elfa, Mago, nivel 3\)/);
  const s = C.contexto({ on: ["Tasha"], bestiarios: [], grupo: [] });
  assert.match(s, /bestiario de la SRD 5\.2\.1/);
  assert.doesNotMatch(s, /GRUPO/);
});

test("leer guarda el manual del que sale cada criatura", () => {
  const L = globalThis.CRIATURAS.leer([{ nombre: "Contemplador", vd: "13", aspecto: "Un ojo flotante", manual: "Monster Manual (2024)" }, { nombre: "Lobo" }]);
  assert.equal(L[0].libro, "Monster Manual (2024)");
  assert.equal(L[1].libro, "");
});

test("fuente dice de dónde sale una criatura y si sus cifras son estimadas", () => {
  const F = globalThis.CRIATURAS.fuente;
  assert.deepEqual(F({ enSrd: true }), { t: "SRD 5.2.1", est: false });
  assert.deepEqual(F({ enLista: true, libro: "Monster Manual (2024)" }), { t: "Monster Manual (2024)", est: false });
  assert.deepEqual(F({ enLista: true }), { t: "Tu listado", est: false });
  assert.deepEqual(F({ libro: "Monster Manual (2024)" }), { t: "Monster Manual (2024)", est: true });
  assert.deepEqual(F({ libro: "Propia" }), { t: "Propia", est: true });
  assert.deepEqual(F({}), { t: "Sin manual", est: false });
});

/* ---- el tamaño de una criatura de la historia ---- */
const FILA = ["Sapo de la ciénaga", 12, 30, 1, "1", 4, "1d8+2", 1, "un lengüetazo", null, "Verde y verrugoso", "Propia"];

test("TAMANOS lista los seis tamaños, de menor a mayor", () => {
  assert.deepEqual(C.TAMANOS, ["diminuto", "pequeño", "mediano", "grande", "enorme", "gargantuesco"]);
  assert.equal(C.POS_TAM, 15); /* detrás del aspecto, que ASPECTO guarda en la 14 */
});

test("tamNorma reduce lo escrito a uno de los seis tamaños, o a nada", () => {
  const casos = { Grande: "grande", " ENORME ": "enorme", pequeno: "pequeño", "pequeña": "pequeño", gargantuesca: "gargantuesco", Large: "grande", huge: "enorme",
    tiny: "diminuto", small: "pequeño", medium: "mediano", Gargantuan: "gargantuesco", "Medium or small": "mediano", mediana: "mediano" };
  Object.keys(casos).forEach((k) => assert.equal(C.tamNorma(k), casos[k], k));
  ["", "raro", null, undefined, 3, {}, "<b>"].forEach((t) => assert.equal(C.tamNorma(t), "", String(t)));
});

test("tamano lee el tamaño guardado en la fila de la criatura", () => {
  assert.equal(C.tamano(FILA), "");
  assert.equal(C.tamano(FILA.concat(["", "", "", "grande"])), "grande");
  assert.equal(C.tamano(FILA.concat(["", "", "", "Huge"])), "enorme");
  assert.equal(C.tamano(FILA.concat(["", "", "", { t: "x" }])), "");
  assert.equal(C.tamano(null), "");
  assert.equal(C.tamano("grande"), "");
});

test("conTamano devuelve una fila nueva con el tamaño en su sitio y no toca la que recibe", () => {
  const antes = JSON.stringify(FILA), m = C.conTamano(FILA, "Grande");
  assert.equal(JSON.stringify(FILA), antes);
  assert.notEqual(m, FILA);
  assert.equal(m.length, 16);
  assert.deepEqual(m.slice(0, 12), FILA);
  assert.deepEqual(m.slice(12, 15), ["", "", ""]); /* cuerpo, referencia y aspecto, vacíos */
  assert.equal(m[15], "grande");
  assert.equal(C.tamano(m), "grande");
  /* conserva lo que la fila ya llevaba detrás */
  const larga = FILA.concat(["cuerpo1", "ref1", { f: "criatura", t: "a toad", d: "x" }, "mediano", "algo más"]);
  const n = C.conTamano(larga, "enorme");
  assert.deepEqual(n.slice(12, 15), larga.slice(12, 15));
  assert.equal(n[15], "enorme");
  assert.equal(n[16], "algo más");
});

test("conTamano sin tamaño no alarga la fila, y quita el que hubiera", () => {
  assert.deepEqual(C.conTamano(FILA, ""), FILA);
  assert.deepEqual(C.conTamano(FILA, "no existe"), FILA);
  assert.notEqual(C.conTamano(FILA, ""), FILA);
  const con = C.conTamano(FILA, "grande");
  assert.equal(C.conTamano(con, "")[15], "");
  assert.equal(C.tamano(C.conTamano(con, null)), "");
  assert.deepEqual(C.conTamano(null, "grande"), []);
});
