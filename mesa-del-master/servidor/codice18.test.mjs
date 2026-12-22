import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";

const lee = (f) => fs.readFileSync(new URL("../" + f, import.meta.url), "utf8");
const w = {}; vm.runInNewContext(lee("codice18.js"), { window: w });
const C = w.CODICE, html = lee("index.html");
const POXEF = ["dis", "adv", "ac", "save"], EXTRA = ["", "ventaja", "bendice", "agujetas", "tumbo"];

test("cada enfermedad sale de una real, tiene pueblo y no repite nombre", () => {
  assert.ok(C.pox.length >= 30);
  assert.equal(new Set(C.pox.map((p) => p.real)).size, C.pox.length);
  assert.equal(new Set(C.pox.map((p) => p.pueblo)).size, C.PUEBLOS.length);
  const N = [...C.pox, ...C.pos].map((o) => o.n);
  assert.equal(new Set(N).size, N.length);
  for (const p of C.pox) assert.ok(POXEF.includes(p.ef) && p.g && p.x && p.cura && p.n.length <= 40, p.n);
  assert.ok(!/vih|retrovirus|cong[eé]nita/i.test(JSON.stringify(C.pox)));
});

test("cada saber cita su nombre en la fuente y usa solo los efectos que entiende el panel", () => {
  assert.ok(C.pos.length >= 50);
  assert.equal(new Set(C.pos.map((p) => p.src)).size, C.pos.length);
  for (const p of C.pos) {
    assert.ok(p.src && p.cap && p.x, p.n);
    assert.ok(p.como && p.como.length >= 40 && p.como.length <= 260, p.n + ": falta cómo se hace");
    assert.ok(Number.isInteger(p.b) && p.b >= -3 && p.b <= 3 && EXTRA.includes(p.ex), p.n);
    assert.ok(p.pr >= 0 && p.et >= 0 && p.et <= 2, p.n);
    if (["Abrazos", "Besos", "Marcas", "Con la boca"].includes(p.t)) assert.equal(p.pr, 0, p.n + ": de un beso no viene nadie");
  }
});

test("quedan fuera los pasajes sobre chicas jóvenes, los forzados y los golpes", () => {
  const t = JSON.stringify(C.pos).toLowerCase();
  for (const x of ["nominal kiss", "throbbing kiss", "touching kiss", "forcible", "transferred kiss", "kindles love", "gramaneri", "striking", "niña", "joven", "muchach", "doncella", "a la fuerza"]) assert.ok(!t.includes(x), x);
});

test("el dado respeta el peso de cada grupo y nunca da una que ya se tiene", () => {
  const todas = C.pox.map((p) => p.n), cuenta = {}; let s = 7;
  const azar = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 20000; i++) { const n = C.elige(todas, azar), g = C.pox.find((p) => p.n === n).g; cuenta[g] = (cuenta[g] || 0) + 1; }
  assert.equal(C.GRUPOS.reduce((a, g) => a + g.w, 0), 100);
  for (const g of C.GRUPOS) assert.ok(Math.abs(cuenta[g.n] / 200 - g.w) < 2, g.n);
  assert.equal(C.elige([]), "");
  assert.equal(C.elige(["Propia"]), "Propia");
  assert.equal(C.elige([todas[3]], () => 0.999), todas[3]);
  assert.equal(C.elige(["Propia", todas[0]], () => 0.1), "Propia");
});

test("busca sin tildes por nombre, enfermedad real, pueblo y tipo", () => {
  assert.equal(C.busca("pox", "", "Gnomos").length, 4);
  assert.equal(C.busca("pox", "sifilis", "").length, 2);
  assert.equal(C.busca("pox", "draconidos", "").length, 4);
  assert.equal(C.busca("pos", "manticora", "")[0].n, "El salto de la mantícora");
  assert.equal(C.busca("pos", "", "Riendas").length, 4);
  assert.equal(C.busca("pos", "xyzzy", "").length, 0);
});

test("el panel carga el códice, no pisa las creaciones propias y reparte con sus pesos", () => {
  assert.match(html, /<script src="codice18\.js\?v=\d+"><\/script>/);
  assert.ok(html.indexOf("S.g18.pos.forEach(posAdd)") < html.indexOf("CODICE.pos.forEach("));
  assert.ok(!/free\[Math\.floor\(Math\.random\(\)\*free\.length\)\];addCond/.test(html));
  for (const n of C.pos.map((p) => p.n)) assert.ok(!html.includes('["' + n + '"'), "ya existía: " + n);
});

test("los botones de la tarjeta escuchan en ella: vive en Ajustes, no en el Panel", () => {
  for (const x of ["#ln-go", "[data-g18add]", "#cd-azar", "[data-tome]"]) {
    const i = html.indexOf('e.target.closest("' + x + '")'), previo = html.slice(0, i);
    assert.ok(i > 0 && previo.lastIndexOf('$("#guarro").addEventListener("click"') > previo.lastIndexOf('$("#tab-panel").addEventListener("click"'), x);
  }
});

test("cada entrada tiene su lámina y no sobra ninguna", () => {
  const L = [...C.pox, ...C.pos].map((o) => o.img), D = fs.readdirSync(new URL("../img/codice/", import.meta.url)).map((f) => "img/codice/" + f);
  assert.equal(new Set(L).size, L.length);
  assert.deepEqual([...L].sort(), D.sort());
  for (const f of L) assert.ok(fs.statSync(new URL("../" + f, import.meta.url)).size < 200000, f);
});

test("se puede quitar lo apuntado por error sin tocar lo demás", () => {
  const p = { ets: ["Muda ardiente", "Rosa sin espinas"], pos: [C.INICIAL, "La esfinge"] };
  assert.deepEqual([...C.quita(p, "pox", "Muda ardiente")], ["Rosa sin espinas"]);
  assert.deepEqual([...C.quita(p, "pos", "La esfinge")], [C.INICIAL]);
  assert.deepEqual(p.ets, ["Muda ardiente", "Rosa sin espinas"], "no cambia el personaje");
  assert.deepEqual([...C.quita(p, "pos", C.INICIAL)], [C.INICIAL, "La esfinge"], "la postura de partida la sabe todo el mundo");
  assert.deepEqual([...C.quita({}, "pox", "Muda ardiente")], []);
});

test("lo antiguo pasa a su equivalente del códice y la postura de partida no tiene modificadores", () => {
  const o = C.pos.find((x) => x.n === C.INICIAL);
  assert.ok(o && o.b === 0 && o.pr === 1 && o.et === 1 && o.ex === "");
  for (const [v, n] of Object.entries(C.VIEJAS)) assert.ok([...C.pox, ...C.pos].some((x) => x.n === n), v);
  const L = ["Picor de sátiro", "Muda ardiente", "Picor de sátiro", "Propia"];
  assert.deepEqual([...C.alDia(L)], [C.VIEJAS["Picor de sátiro"], "Muda ardiente", "Propia"]);
  assert.equal(L.length, 4); assert.deepEqual([...C.alDia(null)], []);
  assert.ok(!/POX=\[\[|POS=\[\[/.test(html), "fuera del códice solo queda lo que crea la mesa");
});

test("la página deja quitar desde el códice y desde las posturas aprendidas", () => {
  const h = fs.readFileSync(new URL("../index.html", import.meta.url), "utf8");
  for (const a of ["data-cdno", "data-olv"]) assert.ok(h.includes(a), a);
});

test("están las especies de las reglas de 2024 y ningún pueblo se queda sin enfermedades", () => {
  for (const x of ["Aasimars", "Dracónidos", "Elfos", "Enanos", "Gnomos", "Goliats", "Humanos", "Medianos", "Orcos", "Tieflings"]) assert.ok(C.PUEBLOS.includes(x), x);
  for (const x of C.PUEBLOS) assert.ok(C.pox.filter((p) => p.pueblo === x).length >= 3, x);
});

test("las artes cubren los siete capítulos que se han usado y cada tipo tiene las suyas", () => {
  const n = (t) => C.pos.filter((p) => p.t === t).length;
  assert.deepEqual([...C.TIPOS].map(n), [9, 13, 33, 4, 17, 9, 10]);
  assert.deepEqual([...new Set(C.pos.map((p) => p.cap))].sort(), ["II", "III", "IV", "IX", "V", "VI", "VIII"]);
  assert.equal(C.busca("pos", "horcajadas", "").length, 1, "también busca en cómo se hace");
});

test("los desplegables del panel agrupan las artes por tipo y dicen cómo se hace la elegida", () => {
  const G = C.porTipo(["La flauta del sátiro", C.INICIAL, "Invento de la mesa", "El precinto de la aduana"]);
  assert.deepEqual(JSON.parse(JSON.stringify(G)), [["Besos", ["El precinto de la aduana"]], ["Posturas", [C.INICIAL]], ["Con la boca", ["La flauta del sátiro"]], ["De la casa", ["Invento de la mesa"]]]);
  assert.equal(C.porTipo(C.pos.map((p) => p.n)).reduce((n, g) => n + g[1].length, 0), C.pos.length);
  assert.equal(C.como("La flauta del sátiro"), C.pos.find((p) => p.n === "La flauta del sátiro").como);
  assert.equal(C.como("Invento de la mesa"), "");
  for (const id of ["ln-pos", "au-sed-p", "sm-pos", "tp-pos"]) assert.match(html, new RegExp('<select id="' + id + '">\'\\+posOps\\('), id);
  assert.equal((html.match(/posTxt\(/g) || []).length, 8, "la definición, los tres textos de ayuda, sus tres cambios y el tomo");
});

test("el panel de seducir en manual explica la postura, dice por qué no queda nadie y no encoge la casilla", () => {
  const nadie = new Function(html.match(/function sedNadie\(.*\}/)[0] + ";return sedNadie")();
  assert.equal(nadie([{ fled: "seducido" }], []), "Ya no queda nadie por seducir en este combate.");
  assert.match(nadie([{ fled: "seducido" }, {}], [{}]), /animales, no muertos, autómatas y cienos/);
  assert.equal(nadie([{}], []), "No hay enemigos a los que seducir en este combate.");
  assert.match(html, /id="sm-desc">'\+esc\(posTxt\(/);
  assert.match(html, /label\.ck input\[type=checkbox\]\{flex:none\}/);
});
