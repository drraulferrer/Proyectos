/* El kit de personaje del bot (kit.js): la hoja en PDF sin campos, el dossier y el .zip. El personaje es inventado. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { deflateRawSync } from "node:zlib";
import "../kit.js";
import "../zip.js";
import "../dotacion.js";
import "../ficha.js";

const K = globalThis.KIT, html = readFileSync(new URL("../index.html", import.meta.url), "utf8");
/* Cada fila es una línea del PDF; un trozo «@120 texto» empieza en esa columna. */
const pagina = (t) => t.trim().split("\n").flatMap((l, i) => {
  const P = (l[0] === "@" ? l.slice(1) : "0 " + l).split(" @").map((p) => /^(\d+) (.*)$/.exec(p));
  return P.map((m, n) => ({ str: m[2] + (n < P.length - 1 ? " " : ""), transform: [1, 0, 0, 1, +m[1], 800 - i * 12], hasEOL: n === P.length - 1 }));
});
const HOJA = `
H O J A D E P E R S O N A J E
BRUNA DEL ROBLE
Clérigo 1 · camino a Dominio de la vida (nivel 3)
Elfo, linaje drow · Mediano · Trasfondo Acólito
Jugador/a: Alex · Para Crónicas D&D
FUERZA · STR
+1
13 · Salv. +1
DESTREZA · DEX
−1
8 · Salv. −1
CONSTIT. · CON
+2
14 · Salv. +2
INTELIGENCIA · INT
+0
10 · Salv. +0
SABIDURÍA · WIS
+3
17 · ● Salv. +5
CARISMA · CHA
+1
13 · ● Salv. +3
CA · AC
14
12 sin escudo
PG · HP
10
INICIATIVA
−1
VELOCIDAD
9 m
PERCEP. PASIVA
15
CD CONJUROS
13
Ataque +5
Sabiduría
Habilidades (Skills) · ● competente
Atletismo (Athletics) FUE +1
● Medicina (Medicine) SAB +5
● Trato con animales (Animal Handling) SAB +5
Ataques (Attacks)
Llama sagrada · 18 m +5 1d8 radiante
Maza · cuerpo a cuerpo +3 1d6+1 contundente
Competencias e idiomas
Herramientas Suministros de calígrafo
Idiomas Común y élfico
Conjuros (Spells) · aptitud Sabiduría
Llama sagrada Truco Acción 18 m Un conjuro de Nivel 1 no la mejora.
Palabra de
curación ○
Nivel
1
Acción adic. 18 m Instantáneo
Curar heridas Nivel 1 Acción Toque
Rayo inventado Nivel 1 Acción 9 m
Espacios: 2 de nivel 1.
Dote Iniciado en la magia (clérigo) (SRD p. 94): trucos.
Equipo y dinero (Equipment)
Objeto @100 Cant. @140 Notas
Maza @110 1 @140 Arma sencilla
Símbolo
sagrado
@110 1 @140 De clérigo,
@140 de madera
Pergamino @90 10 hojas @140 Del Acólito
Túnica @110 1 @140 Del Acólito
Dinero @110 15 po, 3 pp @140 7 po (clérigo) + 8 po
Aspecto (Appearance)
Pelo corto y
una cicatriz.
Personalidad (Personality)
Rasgo. Escucha mucho.
Ideal. La verdad.
Vínculo. Su aldea.
Defecto. Es terca.
Frase. "Otra vez."
Trasfondo narrativo (Backstory)
Creció en un molino.
Lo que busca (Goal)
Encontrar a su madre.
Cómo jugarlo en un vistazo
Fin`;
const CONJ = ["Llama sagrada", "Curar heridas", "Palabra de curación", "Palabra de curación en masa"];
const lee = (t = HOJA) => K.leer([K.lineas(pagina(t))], CONJ);

test("la hoja del kit se lee sin IA: identidad y números", () => {
  const j = lee();
  assert.deepEqual([j.nombre, j.clase, j.nivel, j.subclase, j.especie, j.trasfondo, j.jugador], ["Bruna del Roble", "Clérigo", 1, "", "Elfo oscuro (drow)", "Acólito", "Alex"]);
  assert.deepEqual(j.caracteristicas, { fue: 13, des: 8, con: 14, int: 10, sab: 17, car: 13 });
  assert.deepEqual([j.ca, j.pg_max, j.iniciativa, j.percepcion_pasiva, j.velocidad_m, j.cd_conjuros, j.ataque_conjuros, j.caracteristica_conjuros], [14, 10, -1, 15, 9, 13, 5, "Sabiduría"]);
  assert.deepEqual(j.salvaciones, ["sab", "car"]);
  assert.deepEqual(j.habilidades, ["Medicina", "Trato con animales"]);
});

test("el arma es la primera que no es un conjuro", () => {
  assert.deepEqual([lee().ataque, lee().dano], [3, "1d6+1"]);
});

test("los conjuros salen aunque su nombre ocupe dos líneas, y los desconocidos se avisan", () => {
  const j = lee();
  assert.deepEqual(j.conjuros, ["Llama sagrada", "Palabra de curación", "Curar heridas"]);
  assert.match(j.avisos.join(" "), /un conjuro que no reconozco/);
});

test("el equipo sigue sus columnas y las monedas no se suman dos veces", () => {
  assert.deepEqual(lee().oficial.moch.map((x) => [x.n, x.c]), [["Maza", null], ["Símbolo sagrado", null], ["Pergamino", 10], ["Túnica", null], ["Monedas de oro", 15], ["Monedas de plata", 3]]);
});

test("dote, idiomas, aspecto, personalidad e historia", () => {
  const j = lee(), o = j.oficial;
  assert.deepEqual(o.dotes, ["Iniciado en la magia (clérigo)"]);
  assert.deepEqual([o.ofi.idi, o.ofi.herr, o.ofi.tam], ["Común y élfico", "Suministros de calígrafo", "Mediano"]);
  assert.equal(j.aspecto, "Pelo corto y una cicatriz.");
  assert.equal(j.historia, "Creció en un molino.\n\nEncontrar a su madre.");
  assert.match(o.ofi.his, /Defectos: Es terca\.$/);
});

test("la subclase solo cuenta desde el nivel 3", () => {
  assert.equal(lee(HOJA.replace("Clérigo 1 · camino a Dominio de la vida (nivel 3)", "Clérigo 3 · Dominio de la vida")).subclase, "Dominio de la vida");
});

test("un personaje sin conjuros entra sin característica de conjuros ni avisos", () => {
  const t = HOJA.replace("Clérigo 1 · camino a Dominio de la vida (nivel 3)", "Guerrero 1").replace(/CD CONJUROS\n13\nAtaque \+5\nSabiduría\n/, "").replace(/Conjuros \(Spells\)[\s\S]*?(?=Dote )/, "").replace(/Llama sagrada · .*\n/, "");
  const j = lee(t);
  assert.deepEqual([j.clase, j.conjuros, j.cd_conjuros, j.caracteristica_conjuros, j.ataque, j.avisos], ["Guerrero", [], 0, "", 3, []]);
});

test("lo que no es una hoja del kit no se toma por una, y el dossier se reconoce", () => {
  assert.equal(K.leer([K.lineas(pagina("Una lista de la compra\nPan"))], CONJ), null);
  assert.equal(K.leer([], CONJ), null);
  const d = K.lineas(pagina("SOLO PARA EL DM\nEl secreto"));
  assert.ok(K.esDossier(d)); assert.equal(K.dossier([d]), "SOLO PARA EL DM\nEl secreto");
  assert.ok(!K.esDossier(K.lineas(pagina(HOJA))));
});

test("especie y linaje", () => {
  assert.equal(K.especie("Gnomo, linaje de los bosques"), "Gnomo de los bosques");
  assert.equal(K.especie("Humano"), "Humano");
});

/* Un .zip con un archivo comprimido, para probar el inflado. */
function zipDeflate(name, data) {
  const n = Buffer.from(name), z = deflateRawSync(data), c = Buffer.alloc(30), d = Buffer.alloc(46), e = Buffer.alloc(22);
  c.writeUInt32LE(0x04034b50, 0); c.writeUInt16LE(8, 8); c.writeUInt16LE(n.length, 26);
  d.writeUInt32LE(0x02014b50, 0); d.writeUInt16LE(8, 10); d.writeUInt32LE(z.length, 20); d.writeUInt16LE(n.length, 28);
  e.writeUInt32LE(0x06054b50, 0); e.writeUInt16LE(1, 10); e.writeUInt32LE(30 + n.length + z.length, 16);
  return Buffer.concat([c, n, z, d, n, e]);
}
test("del .zip salen solo los PDF y las imágenes, en orden", async () => {
  const de = (t) => new TextEncoder().encode(t), z = globalThis.ZIPS.armar([{ name: "2 Dossier.pdf", data: de("b") }, { name: "leeme.txt", data: de("x") }, { name: "1 Hoja.pdf", data: de("a") }, { name: "4 Foto.jpg", data: de("c") }]);
  const R = await K.abrir(z);
  assert.deepEqual(R.map((x) => [x.name, x.tipo]), [["1 Hoja.pdf", "application/pdf"], ["2 Dossier.pdf", "application/pdf"], ["4 Foto.jpg", "image/jpeg"]]);
  const u = await K.abrir(zipDeflate("a.png", Buffer.from("hola ".repeat(50))));
  assert.equal(new TextDecoder().decode(u[0].data), "hola ".repeat(50));
});
test("un .zip roto, vacío o que se hincha demasiado se rechaza", async () => {
  await assert.rejects(K.abrir(new Uint8Array(40)), /no es un \.zip/);
  await assert.rejects(K.abrir(new Uint8Array(3)), /vacío/);
  await assert.rejects(K.abrir(zipDeflate("a.pdf", Buffer.alloc(26e6))), /demasiado grande/);
});

test("la Armadura de mago de un brujo no cuenta como conjuro preparado de más", () => {
  const R = { cl: { Brujo: { hd: 8, sv: ["sab", "car"], n: 2, c: "car" } }, bg: {}, sp: {}, skills: [], conj: [["Maleficio", 1, "", ["Brujo"]], ["Hechizar persona", 1, "", ["Brujo"]], ["Armadura de mago", 1, "", ["Mago"]]] };
  const p = { name: "x", cls: "Brujo", level: 1, race: "Humano", bg: "", ab: {}, spells: ["Maleficio", "Hechizar persona", "Armadura de mago"], cast: "car" };
  assert.deepEqual(globalThis.FICHA.revisar(p, R).I.filter((x) => x.k === "spells"), []);
});

test("el panel admite el .zip y lee la hoja del kit antes de pedir IA", () => {
  assert.match(html, /id="imp-file"[^>]*\.zip/);
  const f = html.slice(html.indexOf("function importPdf("), html.indexOf("function importKit("));
  assert.ok(f.indexOf("KIT.leer(") > 0 && f.indexOf("KIT.leer(") < f.indexOf("askJSON("));
});

test("el personaje del kit se busca en todo el grupo: antes en la historia abierta y, si no, en cualquiera", () => {
  const G = [{ id: "a", name: "Bruna del Roble", story: "s1" }, { id: "b", name: "Otra", story: "s2" }, { id: "c", name: "BRUNA DEL ROBLE", story: "s3" }];
  assert.equal(K.cual(G, "Bruna del Roble", "s2").id, "a");
  assert.equal(K.cual(G, "Bruna del Roble", "s3").id, "c");
  assert.equal(K.cual(G, "Nadie Más", "s1"), null);
});

test("el dossier va a la historia del personaje y se quita la copia igual que quedó en otra", () => {
  const G = [{ id: "a", name: "Bruna", story: "s1" }], nota = (x, t = "Dossier de Bruna") => ({ id: "n", title: t, text: x, t: 1 });
  const H = [{ id: "s1", notes: [nota("hola", "Escena")] }, { id: "s2", notes: [nota("secreto"), nota("mía", "Otra nota")] }, { id: "s3" }];
  const R = K.conDossier(H, G, G[0], "secreto", { id: "z", t: 9 });
  assert.deepEqual(R[0], [H[0].notes[0], { id: "z", title: "Dossier de Bruna", text: "secreto", t: 9 }]);
  assert.deepEqual(R[1], [H[1].notes[1]]);
  assert.equal(R[2], null);
  assert.equal(H[1].notes.length, 2);
});

test("una nota de dossier cambiada a mano o de un tocayo en otra historia no se toca", () => {
  const G = [{ id: "a", name: "Bruna", story: "s1" }, { id: "b", name: "Bruna", story: "s3" }], n = (x) => [{ id: "n", title: "Dossier de Bruna", text: x, t: 1 }];
  const R = K.conDossier([{ id: "s1", notes: n("viejo") }, { id: "s2", notes: n("retocado") }, { id: "s3", notes: n("nuevo") }], G, G[0], "nuevo", { id: "z", t: 9 });
  assert.deepEqual(R[0], [{ id: "n", title: "Dossier de Bruna", text: "nuevo", t: 9 }]);
  assert.deepEqual([R[1], R[2]], [null, null]);
});
