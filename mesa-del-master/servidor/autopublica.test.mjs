import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const h = readFileSync(new URL("../index.html", import.meta.url), "utf8");
const trozo = (desde, hasta) => h.slice(h.indexOf(desde), h.indexOf(hasta, h.indexOf(desde)));

test("cada publicación guarda la huella de las páginas del diario", () => {
  const f = trozo("function sjEnviar(", "\nfunction ");
  assert.ok(f.includes("m.hp=psHash(snap.pages)"));
  assert.ok(f.includes("m.h=psHash(snap)"));
});

/* Las funciones reales de index.html, con el servidor y la historia simulados. */
function monta(m, { paginas = ["nuevo"], po = "portada-2", publicado = { pages: ["viejo"] }, falla = false } = {}) {
  const env = { envios: [], pedidos: 0, snap: { title: "T", po, pages: paginas } };
  const cuerpo = trozo("function psInvH(", "var PS_SIN_PORTADA") + trozo("function psAuto(", "\nfunction ").split("\n(function(){")[0];
  const f = new Function("env", "m", "falla", "publicado", `
    var PSA={h:"",busy:false},PS_SIN_PORTADA="x";
    function psHash(o){return JSON.stringify(o)} function psSnap(){return JSON.parse(JSON.stringify(env.snap))}
    function psPoK(){return env.snap.po||""} function psSave(){} function sjDraw(){} function msg(){} function djParty(){return[]}
    function psRetratos(){return Promise.resolve()} function psPortada(){m.po=env.snap.po;return Promise.resolve()}
    function psTrailer(){if(!env.sinTrailer&&env.snap.tr)m.tr=env.snap.tr;return Promise.resolve()}
    function psApi(v,r,b){if(v==="GET"){env.pedidos++;return falla?Promise.reject(new Error("corte")):Promise.resolve({snap:publicado})}env.envios.push(b.snap);return Promise.resolve({t:5})}
    ${cuerpo}
    return {psAuto:psAuto,sjEnviar:sjEnviar,PSA:PSA}`);
  return Object.assign(env, f(env, m, falla, publicado));
}
const h1 = (o) => JSON.stringify(o);

test("con el diario pendiente, la portada nueva se publica con las páginas ya publicadas", async () => {
  const m = { id: "a", clave: "k", t: 1, h: "otra", hi: "otra", hp: h1(["viejo"]) };
  const e = monta(m);
  await e.psAuto({}, m);
  assert.equal(e.envios.length, 0, "espera un ciclo a que deje de cambiar");
  await e.psAuto({}, m);
  assert.equal(e.envios.length, 1);
  assert.equal(e.envios[0].po, "portada-2");
  assert.deepEqual(e.envios[0].pages, ["viejo"], "el diario a medias no sale");
  assert.equal(m.hp, h1(["viejo"]), "el diario sigue pendiente del botón");
  await e.psAuto({}, m);
  await e.psAuto({}, m);
  assert.equal(e.envios.length, 1, "no repite");
});

test("una mesa publicada antes de guardar huellas también se actualiza sola", async () => {
  const m = { id: "a", clave: "k", t: 1, h: "otra" };
  const e = monta(m);
  await e.psAuto({}, m);
  await e.psAuto({}, m);
  assert.deepEqual(e.envios[0].pages, ["viejo"]);
  assert.equal(m.hp, h1(["viejo"]));
});

test("si no se pueden leer las páginas publicadas, no se envía nada y se puede reintentar", async () => {
  const m = { id: "a", clave: "k", t: 1, h: "otra", hp: "otra" };
  const e = monta(m, { falla: true });
  await e.psAuto({}, m);
  await e.psAuto({}, m);
  assert.equal(e.envios.length, 0);
  assert.equal(e.PSA.busy, false);
});

test("el botón publica también el diario, y sin primera publicación no sale nada solo", async () => {
  const m = { id: "a", clave: "k", t: 0 };
  const e = monta(m);
  await e.psAuto({}, m);
  await e.psAuto({}, m);
  assert.equal(e.envios.length, 0);
  await e.sjEnviar({}, m, false);
  assert.deepEqual(e.envios[0].pages, ["nuevo"]);
  assert.equal(e.pedidos, 0);
});

test("cambiar la portada la manda a la invitación al momento", () => {
  for (const f of ["function portPon(", "function portVuelve("]) assert.ok(trozo(f, "\nfunction ").includes("portAvisa("), f);
  assert.ok(trozo('$("#st-cover").onchange', "\n").includes("portAvisa("));
  // las dos partes están en ámbitos distintos: solo se entienden por el evento
  assert.ok(trozo("function portAvisa(", "\nfunction ").includes('CustomEvent("portada-nueva"'));
  assert.ok(h.includes('document.addEventListener("portada-nueva"'));
  const [primero, segundo] = [h.indexOf("function portAvisa("), h.indexOf("function portManda(")];
  assert.ok(h.slice(primero, segundo).split("portManda(").length === 2, "portManda solo se llama desde su escucha");
});

test("recTick, que corre cada 6 s, intenta la publicación automática", () => {
  const f = trozo("function recTick(", "setInterval(recTick");
  assert.ok(f.includes("return psAuto(s,m)"));
});

test("el botón usa el mismo envío y la pestaña explica qué se publica solo", () => {
  assert.ok(trozo("function sjPublish(", "\nfunction ").includes("sjEnviar(s,m,false)"));
  assert.ok(h.includes("La invitación se publicará sola en unos segundos."));
  assert.ok(h.includes("Los cambios del diario se publican con el botón."));
});

test("la pestaña del máster ya no dice que nada llega sin publicar", () => {
  assert.ok(!h.includes("no llega a los jugadores hasta que publicas"));
  assert.ok(h.includes("se publica sola unos segundos después de cada cambio"));
});

/* La cuenta guarda las mesas y las devuelve a cada pestaña o dispositivo: si pierde las huellas, se republica sin parar. */
const mesasOk = new Function(trozo("function cuMesasOk(", "\nfunction cuApply(") + ";return cuMesasOk")();
const buena = { id: "a".repeat(12), clave: "d_" + "0".repeat(48), t: 5, h: "h.1", hp: "p.1", hi: "i.1", po: "portada-1797971161284", ret: { p1: "p1-123" }, tab: { on: true, mv: false, dr: true } };

test("las huellas de lo publicado sobreviven a la sincronización con la cuenta", () => {
  assert.deepEqual(mesasOk({ s1: buena }), { s1: buena });
});

test("de la cuenta solo entran mesas y huellas con forma válida", () => {
  const mala = { ...buena, hp: 3, hi: null, po: "portada-<b>", ret: { p1: "x y", p2: "p2-9" } };
  const { hp, hi, po, ...resto } = mala;
  assert.deepEqual(mesasOk({ s1: mala, s2: null, s3: { id: "x", tab: { on: true } } }), { s1: { ...resto, ret: { p2: "p2-9" } } });
});

test("el tráiler solo se anuncia en lo publicado si su vídeo ha llegado al servidor", async () => {
  const m = { id: "a", clave: "k", t: 1, h: "otra", hi: "otra", hp: h1(["viejo"]) };
  const e = monta(m);
  e.snap.tr = "trailer-7";
  e.sinTrailer = true;
  await e.sjEnviar({}, m, true);
  assert.equal(e.envios[0].tr, undefined, "sin vídeo en el servidor, la invitación no enseña el botón");
  e.sinTrailer = false;
  await e.sjEnviar({}, m, true);
  assert.equal(e.envios[1].tr, "trailer-7");
});

test("la clave del tráiler publicado viaja con la cuenta, para no subirlo otra vez desde otro dispositivo", () => {
  assert.equal(mesasOk({ s1: { ...buena, tr: "trailer-1798000000000" } }).s1.tr, "trailer-1798000000000");
  assert.equal(mesasOk({ s1: { ...buena, tr: "trailer-<b>" } }).s1.tr, undefined);
  assert.equal(mesasOk({ s1: { ...buena, tr: 7 } }).s1.tr, undefined);
});

test("si el vídeo no se puede subir desde este navegador, lo publicado no lo anuncia y no se reintenta sin fin", () => {
  const desde = h.indexOf("var tk=TRA?TRA.clavePublica(s)");
  const snapFn = h.slice(desde, h.indexOf("return o}", desde));
  assert.match(snapFn, /traNo\[tm\.id\]===tk/, "psSnap deja fuera el tráiler que este navegador no puede subir");
  const sube = trozo("function psTrailer(", "\n/* Un envío");
  assert.match(sube, /if\(!TRA\.cabe\(d\)\)\{traNo\[m\.id\]=k;return\}/, "sin vídeo aquí, se apunta y no se sube");
  assert.match(sube, /e\.status>=400&&e\.status<500\)traNo\[m\.id\]=k/, "un rechazo del servidor no se reintenta");
  assert.match(sube, /delete traNo\[m\.id\]/, "y se olvida al subirlo");
  assert.ok(!/function cuMesasOk[^\n]*\n(?:[^\n]*\n){0,8}?[^\n]*traNo/.test(h), "la marca no viaja con la cuenta: otro dispositivo sí puede tener el vídeo");
});
