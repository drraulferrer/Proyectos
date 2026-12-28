import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import "../bicho.js";

const B = globalThis.BICHO, lee = (r) => readFileSync(new URL("../" + r, import.meta.url), "utf8");
const D = JSON.parse(lee("data/srd-fichas.json")).m, M = JSON.parse(lee("data/srd-monstruos.json")).m, html = lee("index.html");

test("cada criatura del bestiario tiene ficha, y con la misma CA, PG y VD", () => {
  for (const m of M) {
    const f = B.busca(D, m[0], m[5]);
    assert.ok(f, m[0]);
    if (/\(/.test(m[0])) continue; // las formas de un licántropo o un vampiro comparten ficha
    assert.equal(f.ca, m[4], m[0]);
    assert.equal(parseInt(f.pg, 10), m[5], m[0]);
    assert.equal(f.vd.split(" ")[0], String(m[7]), m[0]);
  }
});

test("todas las fichas están completas y no traen restos del PDF", () => {
  const todas = Object.entries(D);
  assert.equal(todas.length, 330);
  for (const [n, f] of todas) {
    assert.equal(f.c.length, 6, n);
    assert.ok(f.t && f.v && f.s && f.i, n);
    const R = ["ra", "ac", "ad", "re", "le"].flatMap((k) => f[k] || []);
    assert.ok(R.length, n);
    for (const [t, x] of R) {
      assert.ok(x.length > 7, n + ": " + t);
      assert.ok(!/Documento de referencia|\w- \w|−/.test(t + x), n + ": " + t);
    }
  }
  assert.deepEqual(D["Dragón blanco joven"].c[3], [6, -2]);
});

test("encuentra la ficha con número, sin tildes o en otra forma, y no inventa la de una criatura propia", () => {
  assert.equal(B.busca(D, "Aboleth 2"), D.Aboleth);
  assert.equal(B.busca(D, "dragon rojo adulto"), D["Dragón rojo adulto"]);
  assert.equal(B.busca(D, "Hombre lobo (forma híbrida)"), D["Hombre lobo"]);
  assert.equal(B.busca(D, "Goblin de las Brumas"), null);
  assert.equal(B.busca(D, "constructor"), null);
  assert.equal(B.busca(null, "Aboleth"), null);
  assert.equal(B.busca(D, "Espectro", 67), D["Aparición"], "guardada con el nombre cambiado de antes");
  assert.equal(B.busca(D, "Aparición", 22), D.Espectro);
});

test("separa los tipos de daño de los estados", () => {
  const z = B.defensas(D.Esqueleto);
  assert.deepEqual(z.v, ["contundente"]);
  assert.deepEqual(z.i, ["veneno"]);
  assert.deepEqual(z.e, ["cansancio", "envenenado"]);
  assert.deepEqual(B.defensas(D["Aparición"]).r.includes("frío"), true);
  assert.deepEqual(B.defensas(D.Lobo), { r: [], i: [], v: [], e: [] });
  assert.deepEqual(B.defensas(null), { r: [], i: [], v: [], e: [] });
});

test("resistente recibe la mitad, inmune nada, vulnerable el doble, y sin tipo el daño entero", () => {
  const f = { r: "fuego, frío", im: "veneno; envenenado", vu: "trueno, frío" };
  assert.deepEqual(B.dano([[9, "fuego"]], f), { n: 4, t: " Resiste el daño de fuego: la mitad." });
  assert.deepEqual(B.dano([[9, "veneno"]], f), { n: 0, t: " Inmune al daño de veneno: nada." });
  assert.deepEqual(B.dano([[9, "trueno"]], f), { n: 18, t: " Vulnerable al daño de trueno: el doble." });
  assert.equal(B.dano([[9, "frío"]], f).n, 8, "primero la mitad y después el doble");
  assert.deepEqual(B.dano([[9, "ácido"]], f), { n: 9, t: "" });
  assert.deepEqual(B.dano([[9, ""]], f), { n: 9, t: "" });
  assert.deepEqual(B.dano([[9, "fuego"]], null), { n: 9, t: "" });
  assert.equal(B.dano([[8, "cortante"], [7, "radiante"], [5, "fuego"]], f).n, 17, "cada parte por su cuenta");
});

test("los conjuros de daño del combate tienen tipo; el orbe cromático usa el que más daño hace", () => {
  const i = html.indexOf("SPELLS=["), L = [...html.slice(i, html.indexOf("];", i)).matchAll(/\["([^"]+)",\d,"(?:atk|save|auto)","\d/g)].map((x) => x[1]);
  assert.ok(L.length >= 16);
  for (const n of L) assert.ok(B.TIPOS.includes(B.conjuro(n, null)), n);
  assert.equal(B.conjuro("Bola de fuego", D["Elemental de fuego"]), "fuego");
  const t = B.conjuro("Orbe cromático", { im: "ácido, frío", r: "fuego", vu: "trueno" });
  assert.equal(t, "trueno");
  assert.equal(B.dano([[10, B.conjuro("Orbe cromático", { im: "ácido" })]], { im: "ácido" }).n, 10);
});

test("el tipo del arma: el elegido, o el del arma de la mochila que tira esos dados", () => {
  const moch = [{ n: "Cota de malla" }, { n: "Espadón" }, { n: "Mangual" }, { n: "Jabalina" }];
  assert.equal(B.arma({ dmg: "2d6+3", mochila: moch }), "cortante");
  assert.equal(B.arma({ dmg: "1d8+3", mochila: moch }), "contundente");
  assert.equal(B.arma({ dmg: "1d8+3", mochila: moch, dt: "fuego" }), "fuego");
  assert.equal(B.arma({ dmg: "1d8+3", mochila: moch, dt: "<b>" }), "contundente");
  assert.equal(B.arma({ dmg: "1d10+3", mochila: [{ n: "Espada larga +1" }] }), "cortante");
  assert.equal(B.arma({ dmg: "1d12", mochila: moch }), "", "sin un arma que encaje no se supone nada");
  assert.equal(B.arma({ dmg: "1d8+3", mochila: moch, dt: "nada" }), "");
  assert.equal(B.arma({}), "");
});

test("una criatura inmune a un estado no lo sufre", () => {
  assert.equal(B.inmune(D.Esqueleto, "Envenenado"), true);
  assert.equal(B.inmune(D.Esqueleto, "Asustado"), false);
  assert.equal(B.inmune(D.Zombi, "Dormido"), true, "quien no se cansa no se duerme con el conjuro");
  assert.equal(B.inmune(null, "Asustado"), false);
});

test("la ficha se pinta escapada y con todas sus partes", () => {
  const h = B.html(D.Aboleth);
  for (const x of ["Nube mucosa", "Telepatía inquisitiva", "Tentáculo", "Drenaje psíquico", "Acciones legendarias", "+12", "Fue"]) assert.ok(h.includes(x), x);
  assert.ok(!B.html({ ...D.Aboleth, t: "<img src=x>", ra: [["<b>", "<script>"]] }).match(/<img|<script|<b><b>/));
  assert.equal(B.html(null), "");
});

test("a la IA le llega un resumen corto con defensas, rasgos y acciones", () => {
  const t = B.ia("Aboleth", D.Aboleth);
  assert.ok(t.length <= 900 && /Nube mucosa/.test(t) && /Dominar la mente/.test(t));
  assert.match(B.ia("Esqueleto", D.Esqueleto), /vulnerable a contundente/i);
  for (const [n, f] of Object.entries(D)) assert.ok(B.ia(n, f).length <= 900, n);
});

test("el combate pasa el tipo de daño en todos los golpes de los personajes", () => {
  assert.match(html, /<script src="bicho\.js\?v=\d+"><\/script>/);
  const trozo = (a, b) => { const i = html.indexOf(a); return html.slice(i, html.indexOf(b, i)); };
  for (const f of [trozo("function castSpell0(", "\n$("), trozo("function simSpell(", "\nfunction "), trozo("function pcStrike(", "\nfunction ")]) assert.ok(!/[^h]hurt\(/.test(f), f.slice(0, 40));
  assert.match(trozo("function castSpell0(", "\n$("), /ex=z3\.t;n=z3\.n;/, "el registro cuenta lo que de verdad recibe cada uno");
  assert.match(trozo('if(j.tipo==="danio")', "\nfunction "), /bchHurt\(/);
});
