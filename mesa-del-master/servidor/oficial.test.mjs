/* Lo que la hoja de 2024 pide y la app no guardaba (oficial.js). El personaje de ejemplo es un paladín humano de nivel 1. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import "../progresion.js";
import "../oficial.js";

const O = globalThis.OFICIAL, P = globalThis.PROGRESION;
const lee = (f) => JSON.parse(readFileSync(new URL("../data/" + f, import.meta.url)));
const srd = lee("srd-conjuros.json").c, esp = lee("srd-origenes.json").especies;
const ab = { fue: 13, des: 10, con: 15, int: 8, sab: 11, car: 17 };
const base = { ab, bono: 2, cls: "Paladín", niv: 1, armas: P.ARMAS, mae: ["Espada larga", "Jabalina"] };

test("cada conjuro traducido existe en la SRD, y están todos hasta el nivel 5", () => {
  const S = new Set(srd.map((x) => x[0])), T = new Set(Object.values(O.CONJ));
  assert.deepEqual([...T].filter((n) => !S.has(n)), []);
  assert.deepEqual(srd.filter((x) => +x[1] <= 5 && !T.has(x[0])).map((x) => x[0]), []);
});

test("las armas traducidas y las clases son las del panel", () => {
  const T = new Set(Object.values(O.EQUIPO));
  assert.deepEqual(P.ARMAS.map((a) => a.n).filter((n) => !T.has(n)), []);
});

test("los ataques del paladín: espada larga, jabalina y sin armas", () => {
  const L = O.ataques({ ...base, moch: [{ n: "Escudo" }, { n: "Espada larga" }, { n: "Jabalina", c: 6 }] });
  assert.deepEqual(L.map((a) => [a.n, a.b, a.d]), [["Espada larga", "+3", "1d8+1 cortante"], ["Jabalina", "+3", "1d6+1 perforante"], ["Ataque sin armas", "+3", "2 contundente"]]);
  assert.equal(L[0].o, "marcial, versátil (1d10), maestría Debilitar (Sap)");
  assert.equal(L[1].o, "sencilla, arrojadiza (9/36 m), maestría Ralentizar (Slow)");
});

test("armas sutiles, a distancia, mágicas y sin competencia", () => {
  const d = { ...ab, des: 16 }, uno = (cls, n) => O.ataques({ ...base, ab: d, cls, moch: [{ n }] })[0];
  assert.deepEqual([uno("Pícaro", "Estoque").b, uno("Pícaro", "Estoque").d], ["+5", "1d8+3 perforante"]);
  assert.equal(uno("Mago", "Arco largo").b, "+3");
  assert.match(uno("Mago", "Arco largo").o, /sin competencia/);
  assert.equal(uno("Guerrero", "Espada larga +1").b, "+4");
  assert.equal(uno("Guerrero", "Lanza de caballería").d, "1d10+1 perforante");
});

test("los trucos de daño llevan ataque o CD y crecen con el nivel; Guía no sale", () => {
  const x = (n) => srd.find((c) => c[0] === n), h = { niv: 5, satk: 6, sdc: 14 };
  assert.deepEqual(O.truco(x("Llama sagrada"), h), { n: "Llama sagrada", b: "CD 14 DES", d: "2d8 radiante", o: "truco, 18 m" });
  assert.equal(O.truco(x("Rayo de escarcha"), { ...h, niv: 1 }).b, "+6");
  assert.equal(O.truco(x("Descarga sobrenatural"), h).d, "1d10 fuerza");
  for (const n of ["Guía", "Taumaturgia", "Bendición"]) assert.equal(O.truco(x(n), h), null, n);
});

test("cada especie da sus atributos completos y ninguno de otra", () => {
  for (const [n, L] of Object.entries(O.ATRIBUTOS)) {
    const A = O.especie(n, esp[n]);
    assert.deepEqual(A.map((a) => a.n).sort(), [...L].sort(), n);
    for (const a of A) assert.ok(a.d.length > 20 && !/tienes estos atributos/.test(a.d), n + " " + a.n);
  }
  assert.deepEqual(O.especie("Kenku", ""), []);
});

test("entrenamiento y páginas del manual", () => {
  assert.deepEqual(O.entreno("Paladín"), { a: [true, true, true, true], w: "Armas sencillas y marciales", h: [] });
  assert.equal(O.entreno("Artillero"), null);
  assert.equal(O.pagina("Guía"), 282);
  assert.equal(O.pagina("Imponer las manos"), 109);
  assert.equal(O.pagina("Lanzamiento de conjuros", {}, "Paladín"), 110);
  assert.equal(O.pagina("Lanzamiento de conjuros", {}, "Mago"), 0);
  assert.equal(O.pagina("Guía", { guia: 300 }), 300);
});

test("del PDF de D&D Beyond salen idiomas, dotes, maestrías, conjuros, páginas, equipo con peso y monedas", () => {
  const o = O.deBeyond({ size: "Medium", alignment: "Neutral Good", experiencepoints: "(Milestone)", gender: "Hombre", age: "28", backstory: "Criado en un templo", flaws: "Confío demasiado",
    proficiencieslang: "=== ARMOR === \nShields \n\n=== TOOLS === \nCalligrapher's Supplies \n\n=== LANGUAGES === \nCommon, Draconic, Giant",
    featurestraits1: "* Lay On Hands • PHB-2024 109 \nYou\n* Spellcasting • PHB-2024 110", featurestraits2: "* Alert • PHB-2024 200 \n* Magic Initiate (Cleric) • PHB-2024 201", featurestraits3: "* Weapon Mastery • PHB-2024 110 \n   | Javelin (Slow) •  \n   | Longsword (Sap) • \n   | Sap (Longsword): 1 Action",
    spellname0: "Guidance", spellpage0: "PHB-2024 282", spellname1: "Healing Word", spellpage1: "PHB-2024 284", eqname0: "Javelin", eqqty0: "6", eqweight0: "12 lb.", eqname1: "Robe", eqqty1: "1", eqweight1: "4 lb.", eqname2: "Robe", eqqty2: "1", eqweight2: "4 lb.", cp: "0", gp: "17" });
  assert.deepEqual([o.ofi.tam, o.ofi.alin, o.ofi.idi, o.ofi.herr, o.ofi.hito], ["Mediano", "Neutral bueno", "Común, Dracónico, Gigante", "Útiles de caligrafía", true]);
  assert.deepEqual(o.dotes, ["Alerta", "Iniciado en la magia (clérigo)"]);
  assert.deepEqual(o.ofi.mae, ["Jabalina", "Espada larga"]);
  assert.deepEqual(o.conj, ["Guía", "Palabra de curación"]);
  assert.deepEqual([o.ofi.pag.guia, o.ofi.pag["imposicion de manos"], o.ofi.pag.alerta], [282, 109, 200]);
  assert.deepEqual(o.moch, [{ n: "Jabalina", c: 6, u: "" }, { n: "Túnica", c: 2, u: "" }, { n: "Monedas de oro", c: 17, u: "" }]);
  assert.deepEqual(o.ofi.peso, { jabalina: 1, tunica: 2 });
  assert.equal(o.ofi.his, "Criado en un templo.\nDefectos: Confío demasiado.");
  assert.equal(o.ofi.asp, "Hombre. Edad: 28.");
  assert.deepEqual(O.deBeyond({}), { ofi: {}, conj: [], dotes: [], moch: [] });
});
