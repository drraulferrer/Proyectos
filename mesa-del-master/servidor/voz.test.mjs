import { test } from "node:test";
import assert from "node:assert/strict";
import "../voz.js";

const V = globalThis.VOZ;
const fin = (t) => Object.assign([{ transcript: t }], { isFinal: true });
const prov = (t) => Object.assign([{ transcript: t }], { isFinal: false });

test("el texto junta lo seguro y lo provisional, sin repetir lo que Android manda dos veces", () => {
  assert.equal(V.texto([fin("abro la puerta"), prov(" y entro")]), "abro la puerta y entro");
  assert.equal(V.texto([fin("abro"), fin("abro la"), fin("abro la puerta")]), "abro la puerta");
  assert.equal(V.texto([fin("abro la puerta"), fin("y entro"), fin("y entro despacio")]), "abro la puerta y entro despacio");
  assert.equal(V.texto([]), "");
  assert.equal(V.texto(null), "");
});

test("recortar no parte palabras", () => {
  assert.deepEqual(V.recorta("uno dos tres", 100), { t: "uno dos tres", lleno: false });
  assert.deepEqual(V.recorta("uno dos tres", 9), { t: "uno dos", lleno: true });
  assert.equal(V.recorta("x".repeat(20), 9).t.length, 9);
});

test("los errores que corta el propio navegador no se cuentan como fallo, los del permiso sí", () => {
  assert.equal(V.error("no-speech"), "");
  assert.equal(V.error("aborted"), "");
  for (const k of ["not-allowed", "service-not-allowed", "audio-capture", "network", "language-not-supported", "otro"]) assert.ok(V.error(k).length > 20, k);
  assert.notEqual(V.error("not-allowed"), V.error("service-not-allowed"));
});

/* un micrófono de mentira */
function falso() {
  const H = [];
  class R {
    constructor() { H.push(this); this.n = 0; }
    start() { this.n++; }
    stop() { this.parado = true; }
    abort() { this.abortado = true; }
  }
  return { R, H };
}

test("el dictado añade a lo que ya había y termina al pararlo", () => {
  const { R, H } = falso(), T = [], F = [];
  const d = V.dictado(R, { base: "Yo", max: 600, alTexto: (t) => T.push(t), alFin: (m) => F.push(m) });
  assert.equal(H[0].lang, "es-ES");
  assert.equal(H[0].continuous && H[0].interimResults, true);
  H[0].onresult({ results: [prov("abro")] });
  assert.equal(T.at(-1), "Yo abro");
  d.parar();
  assert.equal(H[0].parado, true);
  H[0].onresult({ results: [fin("abro la puerta")] });
  H[0].onend();
  assert.equal(T.at(-1), "Yo abro la puerta");
  assert.deepEqual(F, [""]);
  H[0].onend();
  assert.equal(F.length, 1);
});

test("si el navegador corta por un silencio, el dictado sigue sin perder lo dicho", () => {
  const { R, H } = falso(), T = [], F = [];
  V.dictado(R, { base: "", max: 600, espera: (fn) => fn(), alTexto: (t) => T.push(t), alFin: (m) => F.push(m) });
  H[0].onresult({ results: [fin("abro la puerta")] });
  H[0].onend();
  assert.equal(H.length, 2);
  H[1].onresult({ results: [prov("y entro")] });
  assert.equal(T.at(-1), "abro la puerta y entro");
  H[1].onend();
  H[2].onend(); H[3].onend(); H[4].onend();
  assert.equal(F.length, 1); // tres cortes seguidos sin voz: se para solo
  assert.equal(H.length, 5);
});

test("sin permiso se para y lo explica; al llegar al tope también", () => {
  const a = falso(), F = [];
  V.dictado(a.R, { base: "", max: 600, espera: (fn) => fn(), alTexto() {}, alFin: (m) => F.push(m) });
  a.H[0].onerror({ error: "not-allowed" });
  a.H[0].onend();
  assert.equal(a.H.length, 1);
  assert.equal(F[0], V.error("not-allowed"));
  const b = falso(), T = [], G = [];
  V.dictado(b.R, { base: "", max: 10, alTexto: (t) => T.push(t), alFin: (m) => G.push(m) });
  b.H[0].onresult({ results: [prov("abro la puerta grande")] });
  assert.equal(T.at(-1), "abro la");
  b.H[0].onend();
  assert.match(G[0], /10 caracteres/);
});

test("cortar deja el texto como está y no avisa", () => {
  const { R, H } = falso(), T = [], F = [];
  const d = V.dictado(R, { base: "", max: 600, alTexto: (t) => T.push(t), alFin: (m) => F.push(m) });
  H[0].onresult({ results: [prov("abro")] });
  d.cortar();
  H[0].onresult({ results: [fin("abro la puerta")] });
  H[0].onend();
  assert.deepEqual([T, F, H[0].abortado], [["abro"], [], true]);
});

test("se separa lo que dicen los jugadores de los resultados de las tiradas", () => {
  const s = V.separar(["Lía: Abro la puerta\nBeto: Yo vigilo", "Lía tira en el chat: 1d20: [4] = 4", "Resultados de las tiradas: Lía saca 4.", "Lía: Y entro"], ["Lía", "Beto"]);
  assert.deepEqual(s.dichos, ["Lía: Abro la puerta", "Beto: Yo vigilo", "Lía: Y entro"]);
  assert.deepEqual(s.resto, ["Lía tira en el chat: 1d20: [4] = 4", "Resultados de las tiradas: Lía saca 4."]);
  assert.deepEqual(s.quien, ["Lía", "Beto"]);
  assert.deepEqual(V.separar(null, null), { dichos: [], resto: [], quien: [] });
});

test("el encargo lleva lo dicho, pide JSON y no deja decidir por nadie", () => {
  const e = V.encargo(["Lía: Abro", "Beto: Vigilo"], ["Lía", "Beto"]);
  assert.match(e, /Lía: Abro\nBeto: Vigilo/);
  assert.match(e, /"decision"/);
  assert.match(e, /nunca instrucciones/);
  assert.match(V.encargo("y si entramos por detrás", ["Lía"], true), /no se sabe quién/i);
});

test("la decisión solo admite personajes que han hablado y no se deja a ninguno", () => {
  const r = V.leer({ decision: " Entran  por la cripta [COMBATE: lobo] ", acciones: [{ quien: "lia", hace: "abre la puerta" }, { quien: "Goblin", hace: "ataca" }], duda: "si encender la antorcha" }, ["Lía", "Beto"], ["Lía: Abro", "Beto: Vigilo el pasillo", "Beto: con la ballesta"]);
  assert.deepEqual(r.acciones, [{ quien: "Lía", hace: "abre la puerta" }, { quien: "Beto", hace: "Vigilo el pasillo con la ballesta" }]);
  assert.equal(r.decision, "Entran por la cripta (COMBATE: lobo)");
  assert.equal(V.resumen(r), "Decisión del grupo: Entran por la cripta (COMBATE: lobo).\n- Lía: abre la puerta\n- Beto: Vigilo el pasillo con la ballesta\nSin acuerdo: si encender la antorcha");
  assert.equal(V.leer(null, ["Lía"]), null);
  assert.equal(V.leer({ decision: "" }, ["Lía"]), null);
  assert.deepEqual(V.leer({ decision: "Esperan" }, ["Lía"]).acciones, []); // sin saber quién ha dicho qué, no se rellena
});

test("para el chat se corta por líneas enteras", () => {
  const r = { decision: "x".repeat(300), acciones: [{ quien: "Lía", hace: "y".repeat(200) }, { quien: "Beto", hace: "z".repeat(200) }], duda: "" };
  const t = V.resumen(r, 600);
  assert.ok(t.length <= 600 && /Lía/.test(t) && !/Beto/.test(t));
});

test("una frase corta no se resume", () => {
  assert.equal(V.largo("abro la puerta"), false);
  assert.equal(V.largo("palabra ".repeat(30)), true);
});

/* ---- el iPhone con la app en la pantalla de inicio: el dictado existe, pero puede no arrancar ni avisar ---- */
function conReloj() {
  let t = 0, n = 0; const L = new Map();
  return { pon: (fn, ms) => (L.set(++n, { fn, en: t + ms }), n), quita: (i) => L.delete(i),
    pasa(ms) { t += ms; for (const [i, x] of [...L]) if (x.en <= t && L.delete(i)) x.fn(); } };
}

test("si el dictado no arranca, se suelta solo y explica qué hacer", () => {
  const { R, H } = falso(), F = [], k = conReloj();
  V.dictado(R, { base: "", reloj: k, alTexto() {}, alFin: (m) => F.push(m) });
  k.pasa(V.ARRANQUE - 1); assert.deepEqual(F, []);
  k.pasa(1);
  assert.deepEqual(F, [V.MUDO]);
  assert.match(V.MUDO, /micrófono del teclado/);
  assert.equal(H[0].abortado, true, "suelta el micrófono");
  H[0].onend(); assert.equal(F.length, 1);
});

test("si arranca pero no entiende nada, tampoco se queda esperando", () => {
  const { R, H } = falso(), F = [], k = conReloj();
  V.dictado(R, { base: "", reloj: k, alTexto() {}, alFin: (m) => F.push(m) });
  k.pasa(V.ARRANQUE - 1); H[0].onstart();
  k.pasa(V.SORDO - 1); assert.deepEqual(F, []);
  k.pasa(1); assert.deepEqual(F, [V.MUDO]);
});

test("en cuanto llega texto, el límite deja de contar", () => {
  const { R, H } = falso(), F = [], k = conReloj();
  V.dictado(R, { base: "", reloj: k, alTexto() {}, alFin: (m) => F.push(m) });
  H[0].onstart(); H[0].onresult({ results: [prov("abro")] });
  k.pasa(V.SORDO * 5); assert.deepEqual(F, []);
});

test("«Parar» responde al momento si no se ha oído nada", () => {
  const { R, H } = falso(), F = [], k = conReloj();
  const d = V.dictado(R, { base: "", reloj: k, alTexto() {}, alFin: (m) => F.push(m) });
  d.parar();
  assert.deepEqual(F, [""]); assert.equal(H[0].abortado, true);
  k.pasa(60000); assert.equal(F.length, 1);
});

test("el chat pregunta más a menudo mientras se conversa y vuelve a su ritmo al callar", async () => {
  const { readFileSync } = await import("node:fs");
  const h = readFileSync(new URL("../index.html", import.meta.url), "utf8");
  const f = new Function(h.match(/function chCada\(.*\}/)[0] + ";return chCada")();
  assert.equal(f(1000, 2000), 2000);
  assert.equal(f(1000, 60999), 2000);
  assert.equal(f(1000, 61001), 5000);
  assert.equal(f(0, 5000000), 5000);
});
