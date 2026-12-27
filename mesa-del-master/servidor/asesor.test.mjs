import { test } from "node:test";
import assert from "node:assert/strict";
import "../asesor.js";

const A = globalThis.ASESOR;

test("catalogo pone cada subclase con su manual y sus rasgos resumidos, y respeta el tope", () => {
  const C = [{ n: "Guerrero", subs: [
    { n: "Campeón", libro: "", rasgos: [[3, "Crítico mejorado", "Críticos con 19 o 20."], [7, "Atleta notable", "Ventaja en iniciativa y Atletismo."]] },
    { n: "Caballero rúnico", libro: "Tasha", rasgos: [[3, "Runas", "Grabas runas con efectos."]] }
  ] }, { n: "Mago", subs: [{ n: "Evocador", libro: "", rasgos: [] }] }];
  const t = A.catalogo(C, 5000);
  assert.match(t, /^Guerrero:/m);
  assert.match(t, /- Campeón \(SRD\): nivel 3 Crítico mejorado: Críticos con 19 o 20; nivel 7 Atleta notable/);
  assert.match(t, /- Caballero rúnico \(Tasha\): nivel 3 Runas/);
  assert.match(t, /- Evocador \(SRD\)$/m);
  const corto = A.catalogo(C, 120);
  assert.ok(corto.length <= 120, corto.length);
  assert.match(corto, /Campeón/);
});

test("lee una pregunta con paso y opciones descritas; acepta opciones de texto y recorta", () => {
  const q = A.lee({ paso: "Subclase", pregunta: "¿Qué tipo de guerrero?", opciones: [{ t: "Campeón", d: "Golpes críticos más a menudo" }, "Caballero rúnico", { t: "" }, 7] });
  assert.equal(q.tipo, "pregunta"); assert.equal(q.paso, "Subclase");
  assert.deepEqual(q.opciones, [{ t: "Campeón", d: "Golpes críticos más a menudo" }, { t: "Caballero rúnico", d: "" }, { t: "7", d: "" }]);
  assert.equal(A.lee({ pregunta: "x", opciones: Array(9).fill("a") }).opciones.length, 6);
  assert.equal(A.lee({ pregunta: "x".repeat(900), opciones: [] }).pregunta.length, 300);
  assert.equal(A.lee(null).tipo, null);
  assert.equal(A.lee({ nada: 1 }).tipo, null);
});

test("lee una propuesta con sus ideas para personalizar", () => {
  const r = A.lee({ personaje: { nombre: "Dorna", clase: "Guerrero" }, personalizar: [{ t: "Otra subclase", d: "Caballero rúnico" }, "Más gruñona"] });
  assert.equal(r.tipo, "personaje"); assert.equal(r.personaje.nombre, "Dorna");
  assert.deepEqual(r.personalizar.map((x) => x.t), ["Otra subclase", "Más gruñona"]);
});

test("bioDe junta historia, personalidad, ideal, vínculo, defecto y aspecto", () => {
  const b = A.bioDe({ historia: "Hija de mineros.", personalidad: "Gruñona", ideal: "Lealtad", vinculo: "Su hermano", defecto: "Rencorosa", aspecto: "Barba trenzada" });
  assert.equal(b, "Hija de mineros.\nPersonalidad: Gruñona.\nIdeal: Lealtad.\nVínculo: Su hermano.\nDefecto: Rencorosa.\nAspecto: Barba trenzada.");
  assert.equal(A.bioDe({ historia: "Solo esto" }), "Solo esto");
  assert.equal(A.bioDe({}), "");
  assert.ok(A.bioDe({ historia: "x".repeat(2000) }).length <= 1200);
});

test("los pasos guían de la idea a la propuesta y saltan la subclase antes de nivel 3", () => {
  assert.deepEqual(A.pasos(1), ["Concepto", "Clase", "Especie", "Trasfondo", "Personalidad", "Aspecto y nombre"]);
  assert.deepEqual(A.pasos(3).slice(0, 4), ["Concepto", "Clase", "Subclase", "Especie"]);
});

test("el encargo de la historia personal lleva la ficha, la campaña, los límites y lo ya confirmado", () => {
  const t = A.historia({ name: "Vesna", banderas: { conflicto: [{ t: "Debe dinero a su hermana", ok: true }, { t: "Sin confirmar", ok: false }] } }, "Vesna, tiefling pícara, nivel 1", { limites: "Sin arañas", titulo: "La mina ahogada", desc: "Una mina se inunda." });
  ["Vesna, tiefling pícara, nivel 1", "Sin arañas", "La mina ahogada", "Una mina se inunda.", "Debe dinero a su hermana"].forEach((x) => assert.ok(t.includes(x), x));
  assert.ok(!t.includes("Sin confirmar"));
  assert.match(t, /"historia":"".*"vinculo":"".*"defecto":""/);
  assert.match(t, /nivel 1/);
});

test("si ya hay historia, el encargo la respeta; sin nada más tampoco falla", () => {
  assert.match(A.historia({ name: "Vesna", bio: "Creció en un faro." }, "", {}), /Creció en un faro\./);
  const t = A.historia(null, null, null);
  assert.ok(!/undefined|null|LÍMITES|CAMPAÑA/.test(t), t);
});
