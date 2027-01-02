/* El fichero que lleva personajes y figuras del panel al arcade. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import "../progresion.js";
import "../arcade.js";
import "../hoja.js";
const A = globalThis.ARCADE, ARMAS = globalThis.PROGRESION.ARMAS;
const P = { id: "pj1", name: "Ilva", race: "Elfa", cls: "Pícara", level: 4, ac: 15, hp: 9, max: 27, init: 4, speed: 9, ab: { fue: 10, des: 18, con: 12, int: 13, sab: 11, car: 14 }, atk: 6, dmg: "1d8+4", satk: null, sdc: null,
  player: "Nombre de alguien", notes: "secreto del máster", bio: "historia", story: "s1", mochila: [{ n: "Daga" }, { n: "Estoque" }] };
/* un tetraedro: 4 vértices, 4 caras, con la base en y = 0 */
const MALLA = { pos: Float32Array.from([0, 0, 0, 2, 0, 0, 0, 0, 2, 0, 4, 0]), idx: Uint16Array.from([0, 1, 2, 0, 3, 1, 0, 2, 3, 1, 3, 2]) };

function lee(b) {
  const v = new DataView(b.buffer, b.byteOffset, b.byteLength), n = v.getUint32(12, true), j = JSON.parse(new TextDecoder().decode(b.subarray(20, 20 + n)));
  const bin = 20 + n + 8, toma = (i) => { const a = j.accessors[i], w = j.bufferViews[a.bufferView], T = a.componentType === 5126 ? Float32Array : Uint16Array, k = a.type === "VEC3" ? 3 : 1;
    return new T(b.slice(bin + w.byteOffset, bin + w.byteOffset + a.count * k * T.BYTES_PER_ELEMENT).buffer); };
  return { v, j, n, toma, largo: v.getUint32(8, true), bin: v.getUint32(20 + n, true), tipo: v.getUint32(24 + n, true) };
}

test("la ficha lleva lo que el arcade lee y nada de lo que es de la mesa", () => {
  const f = A.fichero([{ p: P }], ARMAS), x = f.party[0];
  assert.equal(f.cronicas, "arcade"); assert.equal(f.v, 1);
  assert.deepEqual(x, { name: "Ilva", race: "Elfa", cls: "Pícara", level: 4, ac: 15, max: 27, init: 4, speed: 9, ab: P.ab, atk: 6, dmg: "1d8+4 perforante", wpn: "Estoque" });
  const t = JSON.stringify(f); for (const s of ["secreto", "historia", "Nombre de alguien", "pj1", "s1"]) assert.ok(!t.includes(s), s);
});

test("el arma sale de la mochila si su dado es el de la ficha; si hay duda, no se inventa", () => {
  const arma = (dmg, ...m) => A.arma({ dmg, mochila: m.map((n) => ({ n })) }, ARMAS)?.n || "";
  assert.equal(arma("1d8+4", "Daga", "Estoque"), "Estoque"); assert.equal(arma("1d8+4", "Garrote grande de roble"), "Garrote grande");
  assert.equal(arma("1d4+4", "Garrote grande"), ""); assert.equal(arma("1d6", "Antorcha"), ""); assert.equal(arma("", "Estoque"), ""); assert.equal(A.arma({}, ARMAS), null);
});

test("la figura sale en un .glb bien formado", () => {
  const b = A.glb(MALLA, 0, 0), g = lee(b);
  assert.equal(g.v.getUint32(0, true), 0x46546c67); assert.equal(g.v.getUint32(4, true), 2);
  assert.equal(g.largo, b.length); assert.equal(g.n % 4, 0); assert.equal(g.bin % 4, 0); assert.equal(g.tipo, 0x004e4942); assert.equal(20 + g.n + 8 + g.bin, b.length);
  const pr = g.j.meshes[0].primitives[0]; assert.deepEqual([...g.toma(pr.indices)], [...MALLA.idx]);
  const nor = g.toma(pr.attributes.NORMAL); assert.equal(nor.length, 12);
  for (let i = 0; i < 12; i += 3) assert.ok(Math.abs(Math.hypot(nor[i], nor[i + 1], nor[i + 2]) - 1) < 1e-5);
  const a = g.j.accessors[pr.attributes.POSITION]; assert.deepEqual(a.min, [-1, 0, -1]); assert.deepEqual(a.max, [1, 4, 1]);
  for (const w of g.j.bufferViews) assert.equal(w.byteOffset % 4, 0);
});

test("la figura sale de pie y mirando a donde mira en el tablero", () => {
  const pos = (e, g) => { const x = lee(A.glb(MALLA, e, g)); return x.toma(x.j.meshes[0].primitives[0].attributes.POSITION); }, cerca = (a, b) => a.forEach((v, i) => assert.ok(Math.abs(v - b[i]) < 1e-5, a + " / " + b));
  // tumbada sobre z: con el eje 1 la punta (y = 4) pasa a z = -4, y con el 2 a z = 4, como en vista3d.js
  const alto = (p) => Math.max(...[1, 4, 7, 10].map((i) => p[i])) - Math.min(...[1, 4, 7, 10].map((i) => p[i]));
  assert.equal(alto(pos(0, 0)), 4); assert.equal(alto(pos(1, 0)), 2); assert.equal(alto(pos(2, 0)), 2);
  // un cuarto de vuelta lleva +z a +x
  const a = pos(0, 0), b = pos(0, 1); for (let i = 0; i < 12; i += 3) cerca([b[i], b[i + 1], b[i + 2]], [a[i + 2], a[i + 1], -a[i]]);
});

test("una figura sin volumen o con caras degeneradas no deja números rotos", () => {
  const g = lee(A.glb({ pos: new Float32Array(9), idx: Uint16Array.from([0, 1, 2]) }, 0, 0)), n = g.toma(g.j.meshes[0].primitives[0].attributes.NORMAL);
  assert.ok([...n].every(Number.isFinite)); assert.deepEqual([...n.slice(0, 3)], [0, 1, 0]);
});

test("las vistas de color salen repartidas por la vuelta y dicen cuánto se giró la figura", () => {
  const v = A.vistas(300, 450, 72, 9, 5);
  assert.deepEqual([v.n, v.de, v.w, v.h, v.cuartos], [8, 72, 300, 450, 1]);
  assert.deepEqual(v.trozos.map((t) => [t.x, t.y]), [0, 9, 18, 27, 36, 45, 54, 63].map((i) => [(i % 9) * 300, Math.floor(i / 9) * 450]));
  assert.equal(A.vistas(300, 450, 72, 9, -1).cuartos, 3); assert.equal(A.vistas(0, 450, 72, 9, 0), null); assert.equal(A.vistas(99.5, 150, 72, 9, 0).w, 99);
});

test("los colores viajan con la figura, y sin figura no viajan", () => {
  const b = A.glb(MALLA, 0, 0), colores = { vuelta: { img: "data:image/webp;base64,AAAA", n: 8, de: 72, w: 300, h: 450, cuartos: 0 }, cuerpo: "data:image/jpeg;base64,BBBB" };
  assert.deepEqual(A.fichero([{ p: P, glb: b, colores }], ARMAS).party[0].colores, colores);
  assert.equal(A.fichero([{ p: P, colores }], ARMAS).party[0].colores, undefined); assert.equal(A.fichero([{ p: P, glb: b, colores: null }], ARMAS).party[0].colores, undefined);
});

test("la figura viaja dentro del fichero, entera", () => {
  const b = A.glb(MALLA, 0, 0), x = A.fichero([{ p: P, glb: b }], ARMAS).party[0];
  assert.deepEqual(new Uint8Array(Buffer.from(x.glb, "base64")), b);
});

test("los nombres de fichero no llevan barras, tildes ni quedan vacíos", () => {
  assert.equal(A.nombre("Íñigo / el Ágil"), "arcade-inigo-el-agil"); assert.equal(A.nombre(""), "arcade-personaje"); assert.equal(A.nombre("../.."), "arcade-personaje");
});

test("la página carga el módulo y ofrece los tres botones solo al máster", () => {
  const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");
  assert.ok(/<script src="arcade\.js\?v=\d+"><\/script>/.test(html));
  assert.ok(/class="ghost dm" data-arc="/.test(html)); assert.ok(/class="ghost dm" id="arc-grupo"/.test(html)); assert.ok(html.includes("data-fg-glb="));
});

function panel(origin, abre = true) {
  const oyen = new Set(), dicho = [], w = { postMessage: (d, a) => dicho.push([d, a]) }, abierto = [];
  return { location: { origin }, dicho, oyen, abierto, w, open: (u) => { abierto.push(u); return abre ? w : null; }, addEventListener: (_, f) => oyen.add(f), removeEventListener: (_, f) => oyen.delete(f), llega: (arcade, origen = "https://arcade.ejemplo.es", source = w) => [...oyen].forEach((f) => f({ data: { arcade }, origin: origen, source })) };
}
test("el personaje pasa a la pestaña del arcade cuando lo pide y está listo, en cualquier orden", () => {
  for (const antes of [true, false]) {
    const v = panel("https://app.ejemplo.es"); let tiene = 0; const q = A.puente(v, () => tiene++); assert.deepEqual(v.abierto, ["https://arcade.ejemplo.es/?trae=panel"]);
    if (antes) { v.llega("pide"); assert.equal(v.dicho.length, 0); q.entrega("x"); } else { q.entrega("x"); assert.equal(v.dicho.length, 0); v.llega("pide"); }
    assert.deepEqual(v.dicho, [[{ arcade: "ficha", texto: "x" }, "https://arcade.ejemplo.es"]]); v.llega("tengo"); assert.equal(tiene, 1); assert.equal(v.oyen.size, 0);
  }
});
test("no se entrega a otra web ni a otra pestaña, y sin arcade al lado o sin permiso no hay puente", () => {
  const v = panel("https://app.ejemplo.es"), q = A.puente(v, () => assert.fail()); q.entrega("x"); v.llega("pide", "https://malo.es"); v.llega("pide", "https://arcade.ejemplo.es", {}); v.llega("tengo", "https://malo.es"); assert.equal(v.dicho.length, 0);
  assert.equal(A.web("https://otra.ejemplo.es"), ""); assert.equal(A.puente(panel("https://otra.ejemplo.es"), () => {}), null); assert.equal(A.puente(panel("https://app.ejemplo.es", false), () => {}), null);
});

test("desde el móvil del jugador va la misma ficha que desde el panel del máster", () => {
  const h = globalThis.HOJA.publica({ ...P, sk: [], sv: [] }), p = A.deHoja(h, P.mochila);
  assert.deepEqual(A.fichero([{ p }], ARMAS).party[0], A.fichero([{ p: P }], ARMAS).party[0]);
});
test("con conjuros lleva su ataque y su CD, y la ficha que el jugador envió también sirve", () => {
  const H = globalThis.HOJA, maga = A.deHoja(H.publica({ ...P, cls: "Maga", cast: "int", satk: 5, sdc: 13 }), []); assert.equal(maga.satk, 5); assert.equal(maga.sdc, 13);
  const f = H.limpia({ nombre: "Nilo", clase: "Mago", especie: "Gnomo", nivel: 3, ca: 12, pg: 17, ab: P.ab, conj: ["Escudo"], dmg: "1d6+4", equipo: [{ n: "Bastón" }] }), x = A.fichero([{ p: A.deHoja(H.deEnviada(f), f.equipo) }], ARMAS).party[0];
  assert.equal(x.cls, "Mago"); assert.equal(x.level, 3); assert.equal(x.max, 17); assert.ok(x.atk > 0 && x.satk > 0);
});
test("sin hoja o sin clase no hay nada que llevar", () => {
  assert.equal(A.deHoja(null), null); assert.equal(A.deHoja({ n: "A" }), null); assert.equal(A.deHoja({ n: "A", id: { esp: "Elfa", cls: "" } }), null);
});

/* ---- la figura original, con sus texturas ---- */
function conPiel(cambia = (j) => j, bin = 64) {
  const j = cambia({ asset: { version: "2.0" }, scene: 0, scenes: [{ nodes: [0] }], nodes: [{ mesh: 0, translation: [1, 2, 3] }], meshes: [{ primitives: [{ attributes: { POSITION: 0 }, indices: 1 }] }], accessors: [{ count: 9000 }, { count: 90000 }], materials: [{ pbrMetallicRoughness: { baseColorTexture: { index: 0 } } }], images: [{}], buffers: [{ byteLength: bin }] });
  const t = new TextEncoder().encode(JSON.stringify(j)), n = Math.ceil(t.length / 4) * 4, b = new Uint8Array(28 + n + bin).fill(32), v = new DataView(b.buffer);
  [0x46546c67, 2, b.length, n, 0x4e4f534a].forEach((x, i) => v.setUint32(i * 4, x, true)); b.set(t, 20); v.setUint32(20 + n, bin, true); v.setUint32(24 + n, 0x004e4942, true);
  for (let i = 0; i < bin; i++) b[28 + n + i] = i % 251;
  return b;
}
const abre = (b) => { const v = new DataView(b.buffer, b.byteOffset, b.byteLength), n = v.getUint32(12, true); assert.equal(v.getUint32(8, true), b.length); assert.equal(n % 4, 0); return { j: JSON.parse(new TextDecoder().decode(b.subarray(20, 20 + n))), bin: b.subarray(20 + n) }; };
const gira = ([x, y, z, w], [a, b, c]) => { const t = [2 * (y * c - z * b), 2 * (z * a - x * c), 2 * (x * b - y * a)]; return [a + w * t[0] + y * t[2] - z * t[1], b + w * t[1] + z * t[0] - x * t[2], c + w * t[2] + x * t[1] - y * t[0]]; };

test("la figura original cabe si no pasa de lo que el arcade puede mover", () => {
  assert.equal(A.cabe(conPiel()), true);
  assert.equal(A.cabe(conPiel((j) => ({ ...j, accessors: [{ count: 9 }, { count: 3 * 300001 }] }))), false);
  assert.equal(A.cabe(conPiel((j) => ({ ...j, nodes: [{ mesh: 0 }], accessors: [{ count: 3 * 300001 }], meshes: [{ primitives: [{ attributes: { POSITION: 0 } }] }] }))), false, "sin índices cuentan los vértices");
  assert.equal(A.cabe({ length: A.ORIGINAL + 1 }), false);
  for (const raro of [null, new Uint8Array(4), new Uint8Array(64), conPiel((j) => ({ ...j, meshes: undefined })), conPiel((j) => ({ ...j, extensionsRequired: ["KHR_draco_mesh_compression"] }))]) assert.equal(A.cabe(raro), false);
});

test("la original se gira igual que la malla del tablero y conserva sus texturas", () => {
  const original = conPiel(), copia = original.slice();
  assert.equal(A.gira(original, 0, 0), original, "sin giro va tal cual");
  for (const eje of [0, 1, 2]) for (const giro of [0, 1, 2, 3, 5]) {
    if (!eje && !giro) continue;
    const { j, bin } = abre(A.gira(original, eje, giro)), raiz = j.nodes[j.scenes[0].nodes[0]];
    assert.deepEqual(raiz.children, [0]); assert.deepEqual(j.nodes[0].translation, [1, 2, 3]); assert.equal(j.images.length, 1);
    assert.deepEqual([...bin], [...abre(original).bin]);
    const pos = Float32Array.from([0, 0, 0, 1, 0, 0, 0, 2, 0, 0, 0, 3]), malla = A.glb({ pos, idx: [0, 1, 2, 0, 2, 3] }, eje, giro), m = abre(malla), P = new Float32Array(malla.slice(malla.length - m.bin.length + 8).buffer, 0, 12);
    for (let i = 1; i < 4; i++) { const q = gira(raiz.rotation, [...pos.slice(i * 3, i * 3 + 3)]); q.forEach((v, k) => assert.ok(Math.abs(v - (P[i * 3 + k] - P[k])) < 1e-5, `eje ${eje}, giro ${giro}`)); }
  }
  assert.deepEqual(original, copia, "no toca la guardada");
});

/* arcPrepara y fgBorra de verdad, sacados de index.html */
const pagina = readFileSync(new URL("../index.html", import.meta.url), "utf8"), linea = (a) => { const i = pagina.indexOf(a); assert.ok(i >= 0, "falta " + a); return pagina.slice(i, pagina.indexOf("\n/*", i)); };
function prepara(cajon, figuras) {
  const S = { fig3: Object.fromEntries(figuras.map((m) => ["p:" + m.id, { m: m.id, g: 1 }])) }, visto = [];
  const f = new Function("S", "V3OK", "ARCADE", "idbGet", "v3Model", "arcGlb", "arcColores", "sheet", "window", "console", linea("function arcOriginal(") + linea("function arcPrepara(") + ";return arcPrepara")(
    S, true, A, (k) => (cajon[k] instanceof Error ? Promise.reject(cajon[k]) : Promise.resolve(cajon[k])), (id) => figuras.find((m) => m.id === id), (id) => { visto.push(id); return Promise.resolve(new Uint8Array([1, 2, 3])); }, () => Promise.resolve({ cuerpo: "c" }), (p) => p, {}, { warn() {} });
  return { hace: () => f(figuras.map((m) => ({ id: m.id, name: m.id, cls: "Mago" }))).then((r) => ({ ...r, party: JSON.parse(r.t).party })), visto };
}
const caja = (b) => new Blob([b]);

test("al arcade va la original si está guardada; si no, la de un solo tono con sus colores", async () => {
  const t = prepara({ "m3o:a": caja(conPiel()), "m3o:c": new Error("roto") }, [{ id: "a" }, { id: "b" }, { id: "c" }]), r = await t.hace();
  assert.ok(abre(new Uint8Array(Buffer.from(r.party[0].glb, "base64"))).j.images); assert.ok(!r.party[0].colores);
  for (const i of [1, 2]) { assert.equal(r.party[i].glb, "AQID"); assert.deepEqual(r.party[i].colores, { cuerpo: "c" }); }
  assert.deepEqual(t.visto, ["b", "c"]); assert.equal(r.con, 3); assert.equal(r.sin, "");
});

test("un grupo grande no pasa de lo que el arcade abre, y se dice quién va con menos detalle", async () => {
  const pesa = caja(conPiel((j) => j, 20e6)), ids = ["a", "b", "c"], t = prepara(Object.fromEntries(ids.map((i) => ["m3o:" + i, pesa])), ids.map((id) => ({ id }))), r = await t.hace();
  assert.deepEqual(t.visto, ["c"]); assert.match(r.sin, /c va con menos detalle/); assert.ok(r.t.length < 80e6);
});

test("la original se guarda al crear la figura, se borra con ella y no sube a la cuenta", async () => {
  await import("../nube.js");
  assert.equal(globalThis.NUBE.clave("m3o:fq8bwyrdx"), ""); assert.equal(globalThis.NUBE.guardable("m3o:fq8bwyrdx", new Blob(["x"], { type: "image/png" })), false);
  assert.ok(linea("function fgBorra(").includes('idbDel("m3o:"+id)')); assert.ok(linea("function fgKeep(").includes('fgOriginal(mo.id,buf)'));
});
