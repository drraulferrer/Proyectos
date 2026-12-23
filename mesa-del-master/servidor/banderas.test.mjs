import { test } from "node:test";
import assert from "node:assert/strict";
import "../banderas.js";

const B = globalThis.BANDERAS;

const brenna = () => ({
  id: "p1", name: "Brenna", race: "Enana", cls: "Clériga", level: 3,
  bio: "Hija de mineros.\nVínculo: debo la vida a mi hermano Dorn, que ahora sirve al culto que persigo.\nDefecto: no perdono una traición.",
});
const extra = { hab: [["Medicina", 5], ["Perspicacia", 5], ["Atletismo", 1]], rasgos: ["Canalizar divinidad"], conjuros: ["Palabra de curación", "Bendecir"] };

test("una ficha sin banderas no añade nada al contexto de la IA", () => {
  assert.equal(B.ctx([brenna()], ""), "");
  assert.equal(B.ctx([], "  "), "");
  assert.equal(B.ctx([{ name: "X", banderas: null }], undefined), "");
});

test("propone conflicto desde las líneas de la historia, sin confirmar y diciendo de dónde sale", () => {
  const r = B.desdeFicha(brenna(), extra);
  const c = r.conflicto.map((x) => x.t);
  assert.ok(c.some((t) => /hermano Dorn/.test(t)), c.join(" | "));
  assert.ok(c.some((t) => /no perdono/.test(t)));
  r.conflicto.forEach((x) => { assert.equal(x.ok, false); assert.equal(x.de, "historia"); });
  assert.match(r.conflicto[0].por, /Vínculo/);
});

test("propone lucimiento desde la ficha: mejores habilidades, curación y rasgo, como mucho tres", () => {
  const r = B.desdeFicha(brenna(), extra);
  const l = r.luce.map((x) => x.t).join(" | ");
  assert.equal(r.luce.length, 3, l);
  assert.match(l, /Medicina \+5/);
  assert.match(l, /Perspicacia \+5/);
  assert.match(l, /con vida/);
  assert.doesNotMatch(l, /Atletismo/);
  r.luce.forEach((x) => { assert.equal(x.ok, false); assert.equal(x.de, "ficha"); });
});

test("sin historia ni ficha completa no inventa nada", () => {
  const r = B.desdeFicha({ name: "Nadie" }, {});
  assert.deepEqual(r, { luce: [], conflicto: [] });
});

test("solo las banderas confirmadas llegan a la IA", () => {
  const p = brenna();
  p.banderas = { luce: [{ t: "Leer intenciones", de: "ficha", ok: true }, { t: "Curar", de: "ficha", ok: false }], conflicto: [{ t: "Dorn y el culto", de: "historia", ok: false }] };
  const t = B.ctx([p], "");
  assert.match(t, /Brenna/);
  assert.match(t, /Leer intenciones/);
  assert.doesNotMatch(t, /Curar/);
  assert.doesNotMatch(t, /Dorn/);
  assert.match(t, /no garantices/i);
});

test("los límites de la mesa van siempre que existan y mandan sobre las banderas", () => {
  const solo = B.ctx([brenna()], "nada de tortura explícita");
  assert.match(solo, /nada de tortura explícita/);
  const p = brenna();
  p.banderas = { luce: [], conflicto: [{ t: "Dorn y el culto", de: "máster", ok: true }] };
  const t = B.ctx([p], "nada de tortura explícita");
  assert.match(t, /Dorn y el culto/);
  assert.match(t, /manda el límite/i);
  assert.match(t, /no amplía/i);
});

test("limpiar recorta, descarta basura y corrige el origen desconocido", () => {
  const largo = "a".repeat(400);
  const b = B.limpiar({ luce: [{ t: largo, de: "ficha", ok: true }, { t: "", ok: true }, 7, null, { t: "dos" }, { t: "tres" }, { t: "cuatro" }], conflicto: "no es lista", rev: { nivel: "x", h: 5 } });
  assert.equal(b.luce.length, 3);
  assert.equal(b.luce[0].t.length, B.LIM.t);
  assert.equal(b.luce[1].de, "máster");
  assert.equal(b.luce[1].ok, false);
  assert.deepEqual(b.conflicto, []);
  assert.equal(b.rev, null);
  assert.equal(B.limpiar({ luce: [{ t: "<img src=x onerror=alert(1)>", de: "<b>", ok: "sí" }] }).luce[0].de, "máster");
  assert.equal(B.limpiar("basura"), null);
  assert.equal(B.limpiar({ luce: [], conflicto: [] }), null);
});

test("lo que propone la IA nunca entra confirmado", () => {
  const r = B.lee({ luce: [{ t: "Brillar en la negociación", ok: true }, "Proteger al débil"], conflicto: [{ t: "Su fe contra su familia", ok: true }] });
  assert.equal(r.luce.length, 2);
  [...r.luce, ...r.conflicto].forEach((x) => { assert.equal(x.ok, false); assert.equal(x.de, "ia"); });
  assert.deepEqual(B.lee(null), { luce: [], conflicto: [] });
  assert.deepEqual(B.lee({ luce: "x" }), { luce: [], conflicto: [] });
});

test("mezclar renueva las propuestas sin tocar lo confirmado ni lo escrito a mano", () => {
  const actual = { luce: [{ t: "Leer intenciones", de: "ficha", ok: true }, { t: "Vieja propuesta", de: "ia", ok: false }, { t: "Lo dijo la jugadora", de: "jugador", ok: false }], conflicto: [] };
  const m = B.mezclar(actual, { luce: [{ t: "leer intenciones", de: "ficha", ok: false }, { t: "Nueva", de: "ia", ok: false }, { t: "Otra", de: "ia", ok: false }], conflicto: [{ t: "Dorn", de: "historia", ok: false }] });
  assert.deepEqual(m.luce.map((x) => x.t), ["Leer intenciones", "Lo dijo la jugadora", "Nueva"]);
  assert.equal(m.luce[0].ok, true);
  assert.deepEqual(m.conflicto.map((x) => x.t), ["Dorn"]);
  assert.equal(actual.luce.length, 3, "no muta la entrada");
});

test("pide revisión cuando sube de nivel o cambia la historia después de confirmar", () => {
  const p = brenna();
  p.banderas = { luce: [{ t: "Leer intenciones", de: "ficha", ok: true }], conflicto: [] };
  assert.equal(B.necesitaRevision(p), true, "nunca revisadas");
  p.banderas = B.revisadas(p);
  assert.equal(B.necesitaRevision(p), false);
  assert.equal(B.necesitaRevision({ ...p, level: 4 }), true);
  assert.equal(B.necesitaRevision({ ...p, bio: p.bio + " Y odia el mar." }), true);
  assert.equal(B.necesitaRevision({ name: "Sin banderas", level: 9 }), false);
});

test("el encargo de propuestas lleva la ficha, la historia y los límites, y pide JSON", () => {
  const t = B.pedido(brenna(), "Clériga de nivel 3, Medicina +5", "nada de tortura explícita");
  assert.match(t, /Brenna/);
  assert.match(t, /hermano Dorn/);
  assert.match(t, /nada de tortura explícita/);
  assert.match(t, /JSON/);
  assert.match(t, /"luce"/);
});

test("el encargo de ideas usa solo lo confirmado, no reescribe la historia y no decide por nadie", () => {
  const p = brenna();
  p.banderas = { luce: [{ t: "Leer intenciones", de: "ficha", ok: true }], conflicto: [{ t: "Dorn y el culto", de: "máster", ok: true }, { t: "Sin confirmar", de: "ia", ok: false }] };
  const t = B.ideas([p, { name: "Otro" }], "nada de tortura explícita", "La mina inundada");
  assert.match(t, /La mina inundada/);
  assert.match(t, /Dorn y el culto/);
  assert.doesNotMatch(t, /Sin confirmar/);
  assert.match(t, /nada de tortura explícita/);
  assert.match(t, /no cambies/i);
  assert.equal(B.ideas([{ name: "Otro" }], "", "x"), "");
});

test("lo que escribe el jugador se limpia: tres líneas por tipo, sin repetir y sin nada más", () => {
  assert.deepEqual(B.delJugador({ luce: "Mentir a la cara\n\n mentir a la cara \nTrepar\nCantar\nOtra", conflicto: ["Mi hermana", 4, { t: "x" }], z: 1 }), { luce: ["Mentir a la cara", "Trepar", "Cantar"], conflicto: ["Mi hermana"] });
  assert.deepEqual(B.delJugador(null), { luce: [], conflicto: [] });
  assert.equal(B.delJugador({ luce: ["a".repeat(500)] }).luce[0].length, B.LIM.t);
});

test("lo del jugador entra sin confirmar, quita sitio a lo automático y nunca a lo confirmado", () => {
  const a = { luce: [{ t: "Uno", de: "máster", ok: true }, { t: "Dos", de: "ficha", ok: false }, { t: "Tres", de: "ia", ok: false }], conflicto: [], rev: { nivel: 2, h: "x" } };
  const r = B.recibir(a, { luce: ["Trepar", "uno"], conflicto: ["Mi hermana"] });
  assert.deepEqual(r.b.luce.map((x) => [x.t, x.de, x.ok]), [["Uno", "máster", true], ["Trepar", "jugador", false], ["Dos", "ficha", false]]);
  assert.deepEqual(r.b.conflicto, [{ t: "Mi hermana", de: "jugador", ok: false }]);
  assert.deepEqual(r.b.rev, a.rev);
  assert.equal(r.fuera, 0);
  assert.equal(a.luce.length, 3);
});

test("si el jugador cambia de idea se va lo que no se había confirmado, y se dice lo que no cabe", () => {
  const uno = B.recibir(null, { luce: ["Trepar", "Cantar"], conflicto: [] }).b;
  uno.luce[0].ok = true;
  assert.deepEqual(B.recibir(uno, { luce: ["Nadar"], conflicto: [] }).b.luce.map((x) => [x.t, x.ok]), [["Trepar", true], ["Nadar", false]]);
  const llena = { luce: ["a", "b", "c"].map((t) => ({ t, de: "máster", ok: true })), conflicto: [] };
  const r = B.recibir(llena, { luce: ["Nadar"], conflicto: [] });
  assert.deepEqual([r.b.luce.length, r.fuera], [3, 1]);
});
