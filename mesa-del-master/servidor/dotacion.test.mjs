/* Subclase, conjuros y equipo con los que empieza un personaje (dotacion.js). */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import "../ficha.js";
import "../progresion.js";
import "../dotacion.js";
const D = globalThis.DOTACION, P = globalThis.PROGRESION, F = globalThis.FICHA;
const SRD = JSON.parse(readFileSync(new URL("../data/srd-conjuros.json", import.meta.url), "utf8")).c;
const flat = (t) => t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
const de = (n) => SRD.find((s) => s[0] === n);
const CLASES = Object.keys(P.SUBCLASES), NIVELES = Array.from({ length: 20 }, (_, i) => i + 1);

test("los conjuros existen, no se repiten y son tantos como da la tabla de la clase", () => {
  for (const c of CLASES) for (const n of NIVELES) {
    const sub = D.subclase(c, n), L = D.conjuros(c, n, sub), k = flat(c), donde = `${c} ${n}`;
    if (!F.PREP[k]) { assert.deepEqual(L, [], donde); continue; }
    assert.equal(new Set(L).size, L.length, donde);
    L.forEach((x) => assert.ok(de(x), `${donde}: ${x} no está en la SRD`));
    const fijos = D.siempre(c, n, sub), libres = L.filter((x) => !fijos.includes(x)), max = P.conjuros(c, n).max;
    fijos.forEach((x) => assert.ok(L.includes(x), `${donde}: falta ${x}`));
    assert.equal(libres.filter((x) => de(x)[1] === 0).length, F.TRUCOS[k] ? F.TRUCOS[k][n - 1] : 0, donde + " trucos");
    assert.equal(libres.filter((x) => de(x)[1] > 0).length, F.PREP[k][n - 1], donde + " preparados");
    libres.forEach((x) => {
      assert.ok(de(x)[1] <= max, `${donde}: ${x} es de nivel ${de(x)[1]}`);
      assert.ok(de(x)[3].some((y) => flat(y) === k), `${donde}: ${x} no es de la clase`);
    });
  }
});

test("a nivel 1 salen los que recomienda la SRD y a nivel 3 los de la subclase", () => {
  assert.deepEqual(D.conjuros("Clérigo", 1, ""), ["Guía", "Llama sagrada", "Taumaturgia", "Bendición", "Curar heridas", "Saeta guía", "Escudo de fe"]);
  assert.deepEqual(D.conjuros("Paladín", 1, ""), ["Heroísmo", "Castigo abrasador"]);
  assert.ok(D.conjuros("Brujo", 3, "Patrón infernal").includes("Rayo abrasador"));
  assert.equal(D.conjuros("Brujo", 3, "Otra de un libro").includes("Rayo abrasador"), false);
});

test("la subclase llega a nivel 3 y se puede pedir otra", () => {
  assert.equal(D.subclase("Pícaro", 2), "");
  assert.equal(D.subclase("Pícaro", 3), "Ladrón");
  assert.equal(D.subclase("Pícaro", 3, "Sombra"), "Sombra");
  assert.equal(D.subclase("Artífice", 5), "");
});

test("el equipo suma clase y trasfondo sin repetir objetos", () => {
  const E = D.equipo("Pícaro", "Criminal"), x = (n) => E.find((o) => o.n === n);
  assert.equal(x("Daga").c, 4);
  assert.equal(x(D.ORO).c, 24);
  assert.match(x("Herramientas de ladrón").u, /Llevas 2/);
  assert.match(x("Espada corta").u, /1d6 perforante/);
  assert.match(x("Paquete de ladrón").u, /palanqueta/);
  assert.equal(new Set(E.map((o) => o.n)).size, E.length);
  assert.ok(D.equipo("Mago", "Uno de un libro").length > 3, "sin trasfondo conocido queda el de la clase");
  assert.deepEqual(D.equipo("Artífice", "Soldado"), []);
});

test("dota no inventa nada para una clase que no es de la SRD", () => {
  assert.deepEqual(D.dota({ clase: "Artífice", trasfondo: "Soldado", nivel: 5, ab: {} }), {});
  assert.equal(D.dota({ clase: "Guerrero", trasfondo: "Soldado", nivel: 1, ab: { fue: 17 } }).dmg, "2d6+3");
});

test("el revisor de fichas no cuenta como sobrantes los conjuros siempre preparados", () => {
  const cl = { hd: 8, c: "sab", sv: [], sk: [], n: 2 };
  const R = { clases: { "Druida": cl, "Clérigo": cl }, conj: SRD };
  for (const c of ["Druida", "Clérigo"]) for (const n of [1, 3, 5, 9, 20]) {
    const sub = D.subclase(c, n), lista = D.conjuros(c, n, sub);
    const I = F.revConjuros({ spells: lista, cast: "sab", sub }, cl, c, null, "Humano", n, R);
    assert.deepEqual(I, [], `${c} ${n}: ${JSON.stringify(I)}`);
    const J = F.revConjuros({ spells: lista.concat("Deseo", "Portal", "Presciencia"), cast: "sab", sub }, cl, c, null, "Humano", n, R);
    assert.ok(J.some((x) => x.l === "err"), "los que sobran de verdad siguen avisando");
  }
});

test("el equipo inicial se pone solo a quien no lleva objetos, y no duplica el dinero", () => {
  const n = (L) => L.map((x) => x.n), oro = (L) => L.filter((x) => /^Monedas/.test(x.n));
  const kaelen = Object.freeze({ cls: "Paladín", bg: "Acólito", level: 1 }), r = D.inicial(kaelen);
  assert.deepEqual(r.mochila, D.equipo("Paladín", "Acólito").map((x) => ({ n: x.n, c: x.c ?? null, u: x.u || "" })));
  assert.deepEqual([r.clase, r.trasfondo], ["Paladín", "Acólito"]);
  assert.equal(oro(r.mochila)[0].c, 17);
  // con monedas encima, o con el dinero de partida ya repartido, solo entran los objetos
  const rico = Object.freeze({ ...kaelen, mochila: Object.freeze([{ n: "Monedas de plata", c: 5, u: "" }]) });
  assert.deepEqual(oro(D.inicial(rico).mochila), [{ n: "Monedas de plata", c: 5, u: "" }]);
  assert.deepEqual(n(D.inicial(rico).mochila).slice(1), n(r.mochila).filter((x) => !/^Monedas/.test(x)));
  assert.equal(oro(D.inicial({ ...kaelen, din: 1 }).mochila).length, 0);
  // con un solo objeto ya no se ofrece
  assert.equal(D.inicial({ ...kaelen, mochila: [{ n: "Carta sellada", c: null, u: "" }] }), null);
});

test("el equipo inicial reconoce la clase escrita de otra forma y no inventa el de una que no conoce", () => {
  assert.equal(D.inicial({ cls: "paladin 3", bg: "acolito" }).trasfondo, "Acólito");
  assert.equal(D.inicial({ cls: "Guerrero (Campeón)", bg: "Marinero" }).clase, "Guerrero");
  assert.equal(D.inicial({ cls: "Guerrero", bg: "Marinero" }).trasfondo, "");
  for (const p of [null, {}, { cls: "" }, { cls: "Artífice", bg: "Acólito" }, { cls: "constructor" }, { cls: 7 }]) assert.equal(D.inicial(p), null);
});

test("el botón del equipo inicial está en la mochila del máster y repite la comprobación al pulsarlo", () => {
  const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");
  const pinta = html.slice(html.indexOf("function mochHtml("), html.indexOf("function mochCambia("));
  assert.match(pinta, /DOTACION\.inicial\(p\)/);
  assert.match(pinta, /data-moch-ini/);
  assert.match(html, /closest\("\[data-moch-ini\]"\)[\s\S]{0,200}DOTACION\.inicial\(p\)/);
});
