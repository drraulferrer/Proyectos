import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";

const lee = (f) => fs.readFileSync(new URL("../" + f, import.meta.url), "utf8");
const w = {};
for (const f of ["codice18.js", "picante.js", "codicejug.js"]) vm.runInNewContext(lee(f), { window: w });
const C = w.CODICE, P = w.PICANTE, V = w.CODICEJUG, html = lee("index.html");
const plano = (x) => JSON.parse(JSON.stringify(x));
const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const azar = () => { let n = 7; return () => (n = (n * 16807) % 2147483647) / 2147483647; };

test("el reparto da dos enfermedades y dos artes a cada capítulo, sin repetir", () => {
  const R = P.reparto(C, 10, azar());
  assert.equal(R.length, 10);
  for (const r of R) { assert.equal(r.pox.length, 2); assert.equal(r.pos.length, 2); }
  for (const k of ["pox", "pos"]) {
    const N = R.flatMap((r) => plano(r[k]));
    assert.equal(new Set(N).size, 20);
    for (const n of N) assert.ok(C[k].some((o) => o.n === n), n);
  }
});

test("las posturas del reparto no son solo besos y abrazos", () => {
  for (let i = 0; i < 20; i++) for (const r of P.reparto(C, 5))
    assert.ok(r.pos.some((n) => ["Posturas", "Riendas", "Ritmos", "Con la boca"].includes(C.pos.find((o) => o.n === n).t)));
});

test("el encargo obliga a usarlas en capítulos, hitos y recompensas, y fija los límites", () => {
  const R = P.reparto(C, 3, azar()), t = P.reglas(C, R);
  for (const r of R) for (const n of [...r.pox, ...r.pos]) assert.ok(t.includes("«" + n + "»"), n);
  assert.match(t, /Capítulo 3/); assert.match(t, /hito/); assert.match(t, /recompensa/i); assert.match(t, /remedio/i);
  assert.match(t, /adult/); assert.match(t, /consent|quiere/); assert.match(t, /bestias|animales/); assert.match(t, /opcional|nunca obligan/);
  assert.match(P.FORMA_CAP, /"picante"/);
});

test("leer solo acepta nombres del códice y completa lo que falte con el reparto", () => {
  const r = { pox: [C.pox[0].n, C.pox[1].n], pos: [C.pos[20].n, C.pos[21].n] };
  const L = plano(P.leer(C, [{ nombre: C.pox[5].n.toUpperCase(), escena: "La tiene el alcalde." }, { nombre: "Inventada", escena: "x" }, { nombre: C.pos[3].n, escena: 7 }, { nombre: C.pos[3].n, escena: "Otra vez" }], r));
  assert.deepEqual(L[0], { k: "pox", n: C.pox[5].n, x: "La tiene el alcalde." });
  assert.equal(L.filter((o) => o.n === C.pos[3].n).length, 1);
  assert.equal(L.filter((o) => o.k === "pox").length, 2);
  assert.equal(L.filter((o) => o.k === "pos").length, 2);
  assert.ok(!L.some((o) => o.n === "Inventada"));
  assert.deepEqual(plano(P.leer(C, null)), []);
  assert.equal(P.leer(C, "basura", r).length, 4);
});

test("se edita como texto, una por línea, y vuelve igual", () => {
  const L = [{ k: "pox", n: C.pox[0].n, x: "La lleva el posadero: cuidado." }, { k: "pos", n: C.pos[0].n, x: "" }];
  assert.deepEqual(plano(P.deTexto(C, P.aTexto(L))), L);
  assert.deepEqual(plano(P.deTexto(C, "nada de esto\n\n")), []);
});

const historia = () => ({ id: "h", title: "T", adult: true, chapters: [{ id: "a", title: "Uno", note: "n", st: "hecho" }, { id: "b", title: "Dos", note: "m", st: "curso" }, { id: "c", title: "Tres", note: "o" }],
  npcs: [{ name: "Cirila", role: "tabernera" }], quests: [{ id: "q", title: "La grande", main: true, st: "abierta", steps: [{ id: "x", x: "Paso", done: true }] }, { id: "z", title: "Cerrada", st: "hecha", steps: [] }] });

test("la propuesta sin IA llena los capítulos sin jugar y respeta los hechos", () => {
  const s = historia(), d = P.propuesta(C, s, null, P.reparto(C, 3, azar()));
  assert.deepEqual(plano(d.caps.map((c) => c.id)), ["b", "c"]);
  for (const c of d.caps) assert.equal(c.pic.length, 4);
  assert.deepEqual(plano(d.hitos), []); assert.deepEqual(plano(d.mis), []);
});

test("la propuesta de la IA admite hitos y misiones, y descarta lo que no encaja", () => {
  const s = historia(), R = P.reparto(C, 3, azar()), d = P.propuesta(C, s, { capitulos: [{ numero: 2, picante: [{ nombre: R[1].pox[0], escena: "Se la pega Cirila." }] }, { numero: 9, picante: [] }],
    hitos: [{ mision: "la grande", hito: "Curar al duque", dificultad: 2 }, { mision: "Cerrada", hito: "no" }, { mision: "No existe", hito: "no" }],
    misiones: [{ titulo: "El concurso", encargo: "Cirila", recompensa: "Un arte", capitulo: 3, hitos: ["Apuntarse", "Ganar"] }, { titulo: "La grande" }] }, R);
  assert.equal(d.caps[0].pic[0].x, "Se la pega Cirila.");
  assert.deepEqual(plano(d.hitos), [{ id: "q", t: "La grande", x: "Curar al duque", d: 2 }]);
  assert.equal(d.mis.length, 1); assert.equal(d.mis[0].chap, "c"); assert.equal(d.mis[0].steps.length, 2);
});

test("aplicar la propuesta no toca la historia de partida ni lo ya logrado", () => {
  const s = historia(), antes = JSON.stringify(s), R = P.reparto(C, 3, azar());
  const d = P.propuesta(C, s, { hitos: [{ mision: "La grande", hito: "Curar al duque" }], misiones: [{ titulo: "El concurso", encargo: "Cirila", hitos: ["Ganar"] }] }, R);
  let i = 0; const o = P.aplica(s, d, () => "n" + i++);
  assert.equal(JSON.stringify(s), antes);
  assert.equal(o.chapters[0].pic, undefined); assert.equal(o.chapters[2].pic.length, 4);
  const q = o.quests[0]; assert.equal(q.steps[0].done, true); assert.equal(q.steps[1].x, "Curar al duque"); assert.equal(q.steps[1].done, false);
  const n = o.quests[2]; assert.equal(n.parent, "q"); assert.equal(n.st, "abierta"); assert.equal(n.main, false); assert.ok(n.id && n.steps[0].id);
  assert.equal(P.aplica(o, d, () => "m" + i++).quests.length, o.quests.length, "aplicar dos veces no duplica misiones");
  assert.equal(P.aplica(o, d, () => "m" + i++).quests[0].steps.length, q.steps.length, "ni hitos");
});

test("el máster recibe el efecto, el remedio y las marcas para apuntarlo", () => {
  const t = P.ctxCapitulo(C, { pic: [{ k: "pox", n: C.pox[0].n, x: "La lleva el posadero." }, { k: "pos", n: C.pos[20].n, x: "" }] });
  assert.ok(t.includes(C.pox[0].cura) && t.includes("La lleva el posadero.") && t.includes(C.pos[20].x));
  assert.match(t, /\[CONTAGIO:/); assert.match(t, /\[REMEDIO:/); assert.match(t, /\[ARTE:/);
  assert.equal(P.ctxCapitulo(C, {}), "");
});

test("las marcas de la partida se leen con su personaje", () => {
  const t = "Bla. [CONTAGIO: Kaelen | " + C.pox[0].n + "] y [ARTE: Kaelen | " + C.pos[1].n + "]\n[remedio: Kaelen|" + C.pox[0].n + "] [ARTE: sin nombre]";
  assert.deepEqual(plano(P.marcas(t)), [{ k: "pox", pj: "Kaelen", n: C.pox[0].n, quita: false }, { k: "pos", pj: "Kaelen", n: C.pos[1].n, quita: false }, { k: "pox", pj: "Kaelen", n: C.pox[0].n, quita: true }]);
});

test("el códice del jugador enseña láminas, filtra y marca lo de su personaje", () => {
  const h = V.lista(C, { v: "pox", q: "", g: "" }, { e: [C.pox[0].n], p: [] }, null, esc);
  assert.equal((h.match(/<img /g) || []).length, C.pox.length);
  assert.equal((h.match(/loading="lazy"/g) || []).length, C.pox.length);
  assert.equal((h.match(/Lo tienes/g) || []).length, 1);
  assert.ok(h.indexOf(C.pox[0].n) < h.indexOf(C.pox[1].n));
  assert.ok(h.includes(esc(C.pox[0].cura)));
  assert.match(V.lista(C, { v: "pos", q: "", g: "" }, { p: [C.pos[2].n] }, null, esc), /La sabes/);
  assert.match(V.lista(C, { v: "pox", q: "zzzz", g: "" }, null, null, esc), /Nada con esa búsqueda/);
  const mio = V.lista(C, { v: "pox", q: "", g: "", mio: true }, { e: [C.pox[3].n] }, null, esc);
  assert.equal((mio.match(/<li/g) || []).length, 1);
});

test("lo propio de la mesa sale escapado y con tope", () => {
  const h = V.lista(C, { v: "pox", q: "", g: "" }, null, { pox: [["<b>Mal</b>", "<i>x</i>"]] }, esc);
  assert.ok(h.includes("&lt;b&gt;Mal") && !h.includes("<b>Mal"));
  const g = plano(V.propias(C, { pox: Array.from({ length: 90 }, (_, i) => ["n" + i, "x".repeat(900), "dis"]), pos: "mal" }));
  assert.deepEqual(plano(V.propias(C, { pox: [["Picor", "a"], ["Picor", "b"]] })), { pox: [["Picor", "a"]] });
  assert.equal(g.pox.length, 40); assert.ok(g.pox[0][1].length <= 300); assert.equal(g.pos, undefined);
  assert.equal(V.propias(C, { pos: [], pox: [[C.pox[0].n, "x"]] }), null);
});

test("la página lo usa: generador, capítulo, partida y sitio de jugadores solo en +18", () => {
  assert.match(html, /picante\.js\?v=\d+/); assert.match(html, /codicejug\.js\?v=\d+/);
  const snap = html.slice(html.indexOf("function psSnap("), html.indexOf("function psHash("));
  assert.match(snap, /if\(s\.adult\)/);
  assert.ok(!/\.pic\b(?!\s*;|\))/.test(snap.replace(/p\.body\|\|p\.pic/g, "")), "los capítulos no salen");
  assert.match(html, /data-ps-tab|psTabB\("codice"/); assert.match(html, /id="ps-tab-cod" hidden/);
  assert.ok(html.includes('d.id="cj-lam";$("#ps").appendChild(d)'), "fuera de #ps, el sitio de jugadores lo esconde");
  assert.match(lee("partes.js"), /"picante"/);
});

test("reconoce una cura en el botín: con nombre, de cualquiera o ninguna", () => {
  const n = C.pox[4].n;
  assert.deepEqual(plano(P.cura(C, "Remedio de «" + n + "»")), { de: [n], n: 1 });
  assert.deepEqual(plano(P.cura(C, "Bálsamo de la abadesa (objeto mágico: cura)")), { de: null, n: 1 });
  assert.deepEqual(plano(P.cura(C, "Recompensa de «X»: Dos remedios del códice a elegir")), { de: null, n: 2 });
  assert.equal(P.cura(C, "Poción de curación"), null);
  assert.equal(P.cura(C, "Retrato de " + n), null);
});

test("al llegar una cura al botín se va la enfermedad; lo que ya estaba guardado no se gasta solo", () => {
  const n = C.pox[4].n, otra = C.pox[7].n, pj = [{ id: "a", ets: [otra, n] }, { id: "b", ets: [n] }];
  const nuevo = [{ id: "1", x: "Remedio de «" + n + "»" }];
  assert.deepEqual(plano(P.curas(C, nuevo, pj)), { usos: [{ pj: "a", n, id: "1" }], loot: [{ id: "1", x: nuevo[0].x, vis: 1, us: 1 }] });
  assert.equal(nuevo[0].vis, undefined);
  const guardado = P.curas(C, [{ id: "2", x: "Bálsamo de la abadesa" }], [{ id: "a", ets: [] }]);
  assert.deepEqual(plano(guardado), { usos: [], loot: [{ id: "2", x: "Bálsamo de la abadesa", vis: 1 }] });
  assert.equal(P.curas(C, guardado.loot, pj), null, "ya visto: espera a que lo usen");
  assert.deepEqual(plano(P.curasPara(C, guardado.loot, n)).map((o) => o.id), ["2"]);
  assert.equal(P.curasPara(C, [{ id: "1", x: nuevo[0].x, vis: 1, us: 1 }], n).length, 0);
  assert.equal(P.curas(C, [{ id: "3", x: "Dos remedios del códice" }], pj).usos.length, 2);
});

test("la IA sabe qué tiene cada uno y qué lo cura", () => {
  const t = P.ctxEstado(C, [{ name: "Kaelen", ets: [C.pox[4].n] }, { name: "Zyra" }]);
  assert.ok(t.includes("Kaelen") && t.includes(C.pox[4].cura) && t.includes("[REMEDIO:") && !t.includes("Zyra"));
  assert.equal(P.ctxEstado(C, [{ name: "Zyra" }]), "");
});

test("las enfermedades cambian los números del personaje sin acumularse", () => {
  const de = (ef) => C.pox.filter((p) => p.ef === ef).map((p) => p.n);
  const e = plano(V.estado(C, [...de("ac").slice(0, 2), de("save")[0], de("dis")[0]]));
  assert.equal(e.ac, -2); assert.equal(e.save, -2); assert.equal(e.dis, true); assert.equal(e.adv, false); assert.equal(e.L.length, 4);
  assert.deepEqual(plano(V.estado(C, null)), { ac: 0, save: 0, dis: false, adv: false, L: [] });
});

test("la CA que se enseña es la que usan los ataques", () => {
  assert.ok(html.includes("'CA '+esc(acOf(c))") && html.includes("esc(acPj(p))"));
  assert.ok(html.includes("touch=function(r){g18AlDia();"), "una cura del botín se aplica al guardar");
});

test("el códice de los jugadores explica cómo se hace cada arte", () => {
  const h = V.lista(C, { v: "pos", q: C.pos[20].n, g: "" }, null, null, esc);
  assert.ok(h.includes("Cómo se hace:") && h.includes(esc(C.pos[20].como)));
  assert.ok(!V.lista(C, { v: "pox", q: "", g: "" }, null, null, esc).includes("Cómo se hace"));
});
