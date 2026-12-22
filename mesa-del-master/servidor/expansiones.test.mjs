import fs from "node:fs";
import { test } from "node:test";
import assert from "node:assert/strict";
import zlib from "node:zlib";

globalThis.window = globalThis;
await import("../ficha.js");
await import("../progresion.js");
await import("../expansiones.js");
const X = window.EXPANSIONES;

// Un .xlsx mínimo: ZIP con un libro, sus relaciones, cadenas compartidas y una hoja por pestaña.
function zip(files, comprime) {
  const loc = [], cen = []; let off = 0;
  for (const [name, txt] of Object.entries(files)) {
    const raw = Buffer.from(txt, "utf8"), data = comprime ? zlib.deflateRawSync(raw) : raw, nm = Buffer.from(name);
    const h = Buffer.alloc(30); h.writeUInt32LE(0x04034b50, 0); h.writeUInt16LE(comprime ? 8 : 0, 8);
    h.writeUInt32LE(data.length, 18); h.writeUInt32LE(raw.length, 22); h.writeUInt16LE(nm.length, 26);
    const c = Buffer.alloc(46); c.writeUInt32LE(0x02014b50, 0); c.writeUInt16LE(comprime ? 8 : 0, 10);
    c.writeUInt32LE(data.length, 20); c.writeUInt32LE(raw.length, 24); c.writeUInt16LE(nm.length, 28); c.writeUInt32LE(off, 42);
    loc.push(h, nm, data); cen.push(c, nm); off += 30 + nm.length + data.length;
  }
  const cd = Buffer.concat(cen), e = Buffer.alloc(22); e.writeUInt32LE(0x06054b50, 0);
  e.writeUInt16LE(Object.keys(files).length, 8); e.writeUInt16LE(Object.keys(files).length, 10); e.writeUInt32LE(cd.length, 12); e.writeUInt32LE(off, 16);
  const b = Buffer.concat([...loc, cd, e]);
  return b.buffer.slice(b.byteOffset, b.byteOffset + b.length);
}
const col = (i) => String.fromCharCode(65 + i);
function xlsx(hojas, comprime = true) {
  const ss = [], idx = (s) => { let i = ss.indexOf(s); if (i < 0) { ss.push(s); i = ss.length - 1; } return i; };
  const files = {}, nombres = Object.keys(hojas);
  nombres.forEach((n, k) => {
    const rows = hojas[n].map((r, i) => `<row r="${i + 1}">` + r.map((v, j) => v === null ? "" : typeof v === "number"
      ? `<c r="${col(j)}${i + 1}"><v>${v}</v></c>` : `<c r="${col(j)}${i + 1}" t="s"><v>${idx(v)}</v></c>`).join("") + "</row>").join("");
    files[`xl/worksheets/sheet${k + 1}.xml`] = `<?xml version="1.0"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData>${rows}</sheetData></worksheet>`;
  });
  files["xl/workbook.xml"] = `<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>${nombres.map((n, k) => `<sheet name="${n}" sheetId="${k + 1}" r:id="rId${k + 1}"/>`).join("")}</sheets></workbook>`;
  files["xl/_rels/workbook.xml.rels"] = `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${nombres.map((n, k) => `<Relationship Id="rId${k + 1}" Target="worksheets/sheet${k + 1}.xml"/>`).join("")}</Relationships>`;
  files["xl/sharedStrings.xml"] = `<sst xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">${ss.map((s) => `<si><t>${s.replace(/&/g, "&amp;").replace(/</g, "&lt;")}</t></si>`).join("")}</sst>`;
  return zip(files, comprime);
}

const HOJAS = {
  Libros: [
    ["id_libro", "abreviatura", "titulo", "edicion", "linea_edicion", "mundo", "tipo", "ruta", "raul_lo_tiene"],
    ["srd521-es", "SRD 5.2.1 ES", "Documento de referencia del sistema 5.2.1 (español)", 2024, "5.5 (2024)", "Genérico", "Texto de referencia", "/privado/srd.pdf", "Sí"],
    ["tasha", "TCE", "Tashas Cauldron of Everything", 2014, "5e (2014)", "Genérico", "Suplemento", "Drive: id secreto", "Sí"],
    ["xge", "XGE", "Xanathar's Guide to Everything", 2014, "5e (2014)", "Genérico", "Suplemento", "Drive: otro id", "Sí"],
  ],
  Subclases: [
    ["id_subclase", "id_clase", "clase_es", "subclase_es", "libro", "nivel", "rasgo_es", "resumen", "estado"],
    ["senda-berserker", "barbaro", "Bárbaro", "Senda del berserker", "SRD 5.2.1 ES", 3, "Frenesí", "Ya viene en el panel", "Completo (SRD)"],
    ["senda-x", "barbaro", "Bárbaro", "Senda de prueba", "TCE", 3, "Rasgo uno", "Hace algo & más <script>", "Completo"],
    ["senda-x", "barbaro", "Bárbaro", "Senda de prueba", "TCE", 6, "Rasgo dos", "Otra cosa", "Completo"],
    ["resto", "mago", "Mago", "Resto de subclases de mago", null, null, null, null, "Pendiente: libro no disponible"],
    ["mala", "nigromante", "Nigromante", "Clase inventada", "TCE", 3, "Nada", "", "Completo"],
  ],
  Dotes: [
    ["dote_es", "categoria", "sube", "libro", "resumen"],
    ["Dote de prueba", "general", "Constitución", "XGE", "Resumen de la dote"],
  ],
  Especies: [
    ["especie_es", "tamano", "velocidad", "libro", "resumen"],
    ["Especie de prueba", "Pequeño", 7.5, "XGE", "Resumen de la especie"],
  ],
  Trasfondos: [
    ["trasfondo_es", "caracteristicas", "habilidades", "dote_origen", "herramienta", "libro", "resumen"],
    ["Trasfondo de prueba", "Fuerza, Destreza, Sabiduría", "Atletismo, Supervivencia", "Alerta", "Herramientas de cartógrafo", "TCE", "Resumen"],
  ],
};

test("lee un .xlsx con y sin compresión y devuelve cada hoja como filas con su cabecera", async () => {
  for (const comp of [true, false]) {
    const h = await X.leeXlsx(xlsx(HOJAS, comp));
    assert.deepEqual(Object.keys(h), ["Libros", "Subclases", "Dotes", "Especies", "Trasfondos"]);
    assert.equal(h.Libros[1].titulo, "Tashas Cauldron of Everything");
    assert.equal(h.Libros[1].edicion, "2014");
    assert.equal(h.Subclases[1].resumen, "Hace algo & más <script>");
  }
});

test("un fichero que no es una hoja de cálculo da un error claro", async () => {
  await assert.rejects(X.leeXlsx(new Uint8Array([1, 2, 3, 4]).buffer), /hoja de cálculo/);
});

test("de la planilla salen manuales sin datos privados y entradas validadas", async () => {
  const r = X.dePlanilla(await X.leeXlsx(xlsx(HOJAS)));
  assert.equal(r.libros.length, 2, "la SRD ya está en el panel y no entra como manual");
  assert.deepEqual(Object.keys(r.libros[0]).sort(), ["ab", "ed", "id", "linea", "mundo", "t", "tipo"]);
  assert.ok(!JSON.stringify(r).includes("Drive"), "rutas e identificadores de Drive fuera");
  const sub = r.entradas.find((e) => e.tipo === "subclase");
  assert.equal(sub.n, "Senda de prueba");
  assert.equal(sub.clase, "Bárbaro");
  assert.equal(sub.libro, "Tashas Cauldron of Everything");
  assert.deepEqual(sub.rasgos, [[3, "Rasgo uno", "Hace algo & más script"], [6, "Rasgo dos", "Otra cosa"]]);
  assert.equal(r.entradas.filter((e) => e.tipo === "subclase").length, 1);
  const dote = r.entradas.find((e) => e.tipo === "dote");
  assert.deepEqual([dote.cat, dote.ab, dote.libro], ["general", ["con"], "Xanathar's Guide to Everything"]);
  const esp = r.entradas.find((e) => e.tipo === "especie");
  assert.deepEqual([esp.t, esp.v], ["Pequeño", 7.5]);
  const tf = r.entradas.find((e) => e.tipo === "trasfondo");
  assert.deepEqual([tf.ab, tf.sk, tf.d], [["fue", "des", "sab"], ["Atletismo", "Supervivencia"], "Alerta"]);
  assert.equal(r.omitidas.pendientes, 1);
  assert.equal(r.omitidas.srd, 1);
  assert.equal(r.omitidas.invalidas, 1);
});

test("los rasgos de una subclase importada salen en la progresión con su resumen", async () => {
  const r = X.dePlanilla(await X.leeXlsx(xlsx(HOJAS)));
  const R = window.PROGRESION.rasgos("Bárbaro", 6, "Senda de prueba", r.entradas);
  assert.deepEqual(R.filter((x) => x.sub).map((x) => [x.lv, x.n, x.r]), [[3, "Rasgo uno", "Hace algo & más script"], [6, "Rasgo dos", "Otra cosa"]]);
});

test("solo cuentan las opciones de los manuales activos; sin manual, siempre", () => {
  const E = [{ tipo: "dote", n: "A", libro: "Tasha" }, { tipo: "dote", n: "B", libro: "Xanathar" }, { tipo: "dote", n: "C", libro: "" }];
  assert.deepEqual(X.activas(E, ["Tasha"]).map((e) => e.n), ["A", "C"]);
  assert.deepEqual(X.activas(E, []).map((e) => e.n), ["C"]);
  assert.deepEqual(X.activas(E, null).map((e) => e.n), ["A", "B", "C"], "sin selector guardado, todo vale");
});

test("fusionar una importación nueva sustituye las entradas del mismo manual y conserva las demás", () => {
  const prev = [{ tipo: "dote", n: "Vieja", libro: "Tasha" }, { tipo: "dote", n: "Mía", libro: "" }, { tipo: "dote", n: "Otra", libro: "Xanathar" }];
  const nuevas = [{ tipo: "dote", n: "Nueva", libro: "Tasha" }];
  assert.deepEqual(X.fusiona(prev, nuevas).map((e) => e.n), ["Mía", "Otra", "Nueva"]);
});

test("limpiaManual sanea el catálogo guardado", () => {
  assert.deepEqual(X.limpiaManual({ id: "tasha", t: "Tasha <b>", ed: "2014", linea: "5e (2014)", mundo: "Genérico", tipo: "Suplemento", ab: "TCE", ruta: "x" }),
    { id: "tasha", t: "Tasha b", ed: "2014", linea: "5e (2014)", mundo: "Genérico", tipo: "Suplemento", ab: "TCE" });
  assert.equal(X.limpiaManual({ id: "", t: "" }), null);
});

test("usados dice qué manuales usa un personaje y choques los que su historia no acepta", () => {
  const X = globalThis.EXPANSIONES;
  const E = [
    { tipo: "subclase", n: "Guardián de las sombras", clase: "Guerrero", libro: "Xanathar" },
    { tipo: "dote", n: "Telepático", libro: "Tasha" },
    { tipo: "especie", n: "Goliat de piedra", libro: "Tasha" },
    { tipo: "trasfondo", n: "Heredero", libro: "Volo" },
    { tipo: "dote", n: "Sin libro" }
  ];
  const p = { cls: "Guerrero", sub: "Guardián de las sombras", feats: ["Alerta", "Telepático (Int)"], race: "Goliat de piedra", bg: "Soldado" };
  assert.deepEqual(X.usados(p, E).map((u) => u.libro + "/" + u.n), ["Xanathar/Guardián de las sombras", "Tasha/Telepático", "Tasha/Goliat de piedra"]);
  assert.deepEqual(X.choques(p, E, ["Tasha"]).map((u) => u.libro), ["Xanathar"]);
  assert.deepEqual(X.choques(p, E, ["Tasha", "Xanathar"]), []);
  assert.deepEqual(X.usados({ cls: "Mago", sub: "Guardián de las sombras" }, E), [], "la subclase cuenta solo en su clase");
  assert.deepEqual(X.usados(null, E), []);
  assert.deepEqual(X.librosDe(X.usados(p, E)), ["Xanathar", "Tasha"]);
});

test("resumen y reglasIA cuentan qué manuales valen en la partida", () => {
  const X = globalThis.EXPANSIONES;
  assert.equal(X.resumen([]), "Solo la SRD 5.2.1");
  assert.equal(X.resumen(["Tasha"]), "SRD 5.2.1 y Tasha");
  assert.equal(X.resumen(["A", "B", "C", "D", "E"]), "SRD 5.2.1, A, B, C y 2 más");
  assert.match(X.reglasIA([]), /solo valen las opciones de la SRD 5\.2\.1/i);
  const r = X.reglasIA(["Tasha"], [{ tipo: "subclase", n: "Senda de la bestia", clase: "Bárbaro", libro: "Tasha" }, { tipo: "dote", n: "Otra", libro: "Volo" }]);
  assert.match(r, /Tasha/); assert.match(r, /Senda de la bestia/); assert.doesNotMatch(r, /Otra|Volo/);
});

test("una subclase que se llama igual en dos manuales no se mezcla: la segunda lleva la abreviatura", () => {
  const X = globalThis.EXPANSIONES;
  const H = {
    Libros: [{ id_libro: "phb24", abreviatura: "PHB24", titulo: "Players Handbook (2024)", linea_edicion: "5.5 (2024)" }, { id_libro: "phb14", abreviatura: "PHB14", titulo: "Players Handbook (2014)", linea_edicion: "5e (2014)" }],
    Subclases: [
      { clase_es: "Bardo", subclase_es: "Colegio del valor", libro: "Players Handbook (2024)", nivel: "3", rasgo_es: "Inspiración de combate", resumen: "a" },
      { clase_es: "Bardo", subclase_es: "Colegio del valor", libro: "Players Handbook (2014)", nivel: "3", rasgo_es: "Competencias adicionales", resumen: "b" },
      { clase_es: "Bardo", subclase_es: "Colegio del valor", libro: "Players Handbook (2014)", nivel: "6", rasgo_es: "Ataque adicional", resumen: "c" }
    ]
  };
  const S = X.dePlanilla(H).entradas.filter((e) => e.tipo === "subclase");
  assert.deepEqual(S.map((e) => e.n + "/" + e.libro), ["Colegio del valor/Players Handbook (2024)", "Colegio del valor (PHB14)/Players Handbook (2014)"]);
  assert.equal(S[1].rasgos.length, 2);
  assert.equal(S[0].rasgos.length, 1);
});

test("pnjFuera señala la especie o subclase de un PNJ que sale de un manual no aceptado", () => {
  const X = globalThis.EXPANSIONES;
  const E = [{ tipo: "especie", n: "Tabaxi", libro: "Volo" }, { tipo: "especie", n: "Elfo", libro: "PHB14" },
    { tipo: "subclase", n: "Dominio de la Forja", clase: "Clérigo", libro: "Xanathar" }, { tipo: "subclase", n: "Dominio de la Vida", clase: "Clérigo", libro: "PHB14" }];
  const srd = { sp: ["Elfo", "Enano"], subs: ["Dominio de la Vida"] };
  assert.deepEqual(X.pnjFuera({ sp: "tabaxi", cl: "Clérigo (Dominio de la Forja)" }, E, [], srd), [{ que: "especie", n: "Tabaxi", libro: "Volo" }, { que: "subclase", n: "Dominio de la Forja", libro: "Xanathar" }]);
  assert.deepEqual(X.pnjFuera({ sp: "Tabaxi", cl: "Clériga del Dominio de la Forja" }, E, ["Volo", "Xanathar"], srd), []);
  assert.deepEqual(X.pnjFuera({ sp: "Elfo", cl: "Clérigo (Dominio de la Vida)" }, E, [], srd), []);
  assert.deepEqual(X.pnjFuera({ sp: "", cl: "Tabernero" }, E, [], srd), []);
  assert.deepEqual(X.pnjFuera(null, E, [], srd), []);
});

test("botinIA dice de qué manuales pueden salir los objetos mágicos", () => {
  const X = globalThis.EXPANSIONES;
  assert.match(X.botinIA([]), /solo los de la SRD 5\.2\.1/);
  assert.match(X.botinIA(["Dungeon Master's Guide (2024)", "Xanathar"]), /SRD 5\.2\.1 y los de estos manuales: Dungeon Master's Guide \(2024\), Xanathar/);
  assert.match(X.reglasIA([], []), /objetos mágicos/);
});

test("leeBotin limpia los objetos que propone la IA y guarda su manual", () => {
  const L = globalThis.EXPANSIONES.leeBotin({ objetos: [
    { nombre: "Capa de la mantarraya", que: "Respiras bajo el agua con la capucha puesta.", rareza: "poco común", manual: "Dungeon Master's Guide (2024)" },
    { nombre: "120 po" }, { nombre: "" }, "Llave de hierro"
  ] });
  assert.deepEqual(L, [
    { x: "Capa de la mantarraya (poco común): Respiras bajo el agua con la capucha puesta.", libro: "Dungeon Master's Guide (2024)" },
    { x: "120 po", libro: "" }, { x: "Llave de hierro", libro: "" }
  ]);
  assert.equal(globalThis.EXPANSIONES.leeBotin(null).length, 0);
  assert.equal(globalThis.EXPANSIONES.leeBotin({ objetos: Array(20).fill("x") }).length, 8);
});

test("compatibles con 5.5: solo los seis libros de la lista, en inglés, en español o por abreviatura", () => {
  const m = (t, ab = "", linea = "5e (2014)") => ({ id: t, t, ab, linea });
  for (const t of ["Xanathar's Guide to Everything", "Guía de Xanathar para Todo", "Tashas Cauldron of Everything", "El Caldero de Tasha para Todo",
    "Mordenkainen Presents Monsters of the Multiverse", "Monstruos del Multiverso", "Fizban's Treasury of Dragons", "El Tesoro de Dragones de Fizban",
    "Bigby Presents Glory of the Giants", "La Gloria de los Gigantes", "The Book of Many Things", "El Libro de las Muchas Cosas"])
    assert.equal(X.compatible55(m(t)), true, t);
  for (const ab of ["XGE", "TCE", "MPMM", "FTD", "BGG", "BMT"]) assert.equal(X.compatible55(m("Otro nombre", ab)), true, ab);
  for (const t of ["Players Handbook (2014)", "Volo's Guide to Monsters", "Mordenkainen's Tome of Foes", "Adventures in the Multiverse", "The Book of Dragons",
    "Curse of Strahd", "Sword Coast Adventurer’s Guide", "Flee Mortals", "Storm King’s Thunder"])
    assert.equal(X.compatible55(m(t)), false, t);
  assert.equal(X.compatible55(m("Xanathar's Guide to Everything", "XGE", "5.5 (2024)")), false);
  assert.equal(X.compatible55(m("Xanathar's Guide to Everything", "XGE", "")), false);
  assert.equal(X.compatible55(null), false);
});

test("marcar compatibles quita los otros de 5e y respeta lo demás", () => {
  const M = [{ t: "Players Handbook (2014)", linea: "5e (2014)" }, { t: "Xanathar's Guide to Everything", linea: "5e (2014)" }, { t: "Players Handbook (2024)", linea: "5.5 (2024)" }, { t: "Casero", linea: "" }];
  const antes = ["Players Handbook (2014)", "Players Handbook (2024)", "Casero"], copia = antes.slice();
  assert.deepEqual(X.marcar55(M, antes), ["Players Handbook (2024)", "Casero", "Xanathar's Guide to Everything"]);
  assert.deepEqual(antes, copia);
});

test("cada libro compatible con 5.5 lleva su ajuste; los demás, ninguno", () => {
  const m = (t, linea = "5e (2014)") => ({ t, ab: "", linea });
  const casos = [["Xanathar's Guide to Everything", /nivel 3/], ["El Caldero de Tasha para Todo", /2024/], ["Monstruos del Multiverso", /bonos de característica/],
    ["Fizban's Treasury of Dragons", /dracónidos.*gema/], ["La Gloria de los Gigantes", /dotes.*nivel 1/], ["The Book of Many Things", /sin conversión/]];
  for (const [t, re] of casos) assert.match(X.ajuste55(m(t)), re, t);
  for (const x of [m("Curse of Strahd"), m("Xanathar's Guide to Everything", "5.5 (2024)"), null]) assert.equal(X.ajuste55(x), "");
});

test("reglasIA pasa a la IA solo los ajustes de los libros elegidos", () => {
  const M = [{ t: "Mi Xanathar", ab: "XGE", linea: "5e (2014)" }, { t: "Fizban's Treasury of Dragons", linea: "5e (2014)" }, { t: "Players Handbook (2024)", linea: "5.5 (2024)" }];
  const r = X.reglasIA(["Mi Xanathar", "Players Handbook (2024)"], [], M);
  assert.match(r, /AJUSTES A 2024/); assert.match(r, /Mi Xanathar: .*nivel 3/);
  assert.doesNotMatch(r, /gema|Players Handbook \(2024\): /);
  assert.doesNotMatch(X.reglasIA(["Players Handbook (2024)"], [], M), /AJUSTES/);
  assert.doesNotMatch(X.reglasIA(["Mi Xanathar"], []), /AJUSTES/);
});

test("la página enseña el ajuste y lo manda al generar la historia y al narrar", () => {
  const h = fs.readFileSync(new URL("../index.html", import.meta.url), "utf8");
  assert.ok(h.includes("EX.ajuste55(m)"));
  assert.ok(h.includes("EX.reglasIA(GENMAN,librosTodos(),manuales())"));
  assert.ok(h.includes("EX.reglasIA(expRaw(),librosTodos(),manuales())"));
});

/* ---- el asistente de personajes aplica los ajustes ---- */
const LIB55 = [["Xanathar's Guide to Everything", "XGE"], ["Tashas Cauldron of Everything", "TCE"], ["Mordenkainen Presents Monsters of the Multiverse", "MPMM"], ["Fizban's Treasury of Dragons", "FTD"], ["Bigby Presents Glory of the Giants", "BGG"], ["Curse of Strahd", "CoS"]]
  .map(([t, ab]) => ({ id: ab, t, ab, linea: "5e (2014)" })).concat([{ id: "PHB24", t: "Players Handbook (2024)", ab: "PHB24", linea: "5.5 (2024)" }]);
const libroDe = (ab) => LIB55.find((m) => m.ab === ab).t;
const sub = (n, clase, ab, rasgos = [[3, "Uno"]]) => ({ tipo: "subclase", n, clase, libro: libroDe(ab), rasgos, r: "" });
const nombres = (r) => r.L.map((e) => e.n);

test("ajusta55 quita las subclases y dotes de Xanathar y Tasha que ya trae el manual de 2024", () => {
  const E = [sub("Senda del fanático", "Bárbaro", "XGE"), sub("Colegio de las espadas", "Bardo", "XGE"), sub("Patrón celestial", "Brujo", "XGE"), sub("Hechicería mecánica", "Hechicero", "TCE"),
    sub("Senda de la bestia", "Bárbaro", "TCE"), sub("Juramento de gloria", "Paladín", "TCE"), sub("Juramento de los vigilantes", "Paladín", "TCE"), sub("Psi Warrior", "Guerrero", "TCE"),
    { tipo: "dote", n: "Telequinético", cat: "general", libro: libroDe("TCE") }, { tipo: "dote", n: "Artillero", cat: "general", libro: libroDe("TCE") }];
  const r = X.ajusta55(E, LIB55);
  assert.deepEqual(nombres(r), ["Colegio de las espadas", "Senda de la bestia", "Juramento de los vigilantes", "Artillero"]);
  assert.equal(r.fuera.length, 6);
  assert.match(r.fuera[0].por, /manual del jugador de 2024/);
});

test("ajusta55 no toca la misma subclase si viene del manual de 2024 ni las de otros libros", () => {
  const E = [sub("Senda del fanático", "Bárbaro", "PHB24"), sub("Senda del fanático", "Bárbaro", "CoS"), { tipo: "especie", n: "Dracónido rojo", libro: "", r: "+2 a Fuerza" }];
  const r = X.ajusta55(E, LIB55);
  assert.deepEqual(r.L, E); assert.deepEqual(r.fuera, []); assert.deepEqual(r.cambios, []);
});

test("ajusta55 quita un duplicado aunque la planilla le haya puesto la abreviatura", () => {
  const r = X.ajusta55([sub("Senda inventada", "Bárbaro", "PHB24"), sub("Senda inventada (XGE)", "Bárbaro", "XGE")], LIB55);
  assert.deepEqual(r.L.map((e) => e.libro), [libroDe("PHB24")]);
});

test("ajusta55 lleva a nivel 3 los rasgos de subclase anteriores, sin tocar el original", () => {
  const E = [sub("Dominio de la tumba", "Clérigo", "XGE", [[1, "Ojos de la tumba", "x"], [2, "Senda a la tumba"], [6, "Centinela"]])], copia = JSON.stringify(E);
  const r = X.ajusta55(E, LIB55);
  assert.deepEqual(r.L[0].rasgos, [[3, "Ojos de la tumba", "x"], [3, "Senda a la tumba"], [6, "Centinela"]]);
  assert.equal(JSON.stringify(E), copia); assert.equal(r.cambios.length, 1);
});

test("ajusta55 quita los bonos de característica de las especies y deja lo demás", () => {
  const r = X.ajusta55([{ tipo: "especie", n: "Aasimar", libro: libroDe("MPMM"), r: "+2 a Carisma y +1 a Sabiduría. Manos sanadoras. +2 a las tiradas de salvación de Sabiduría. Resistencia necrótica." }], LIB55);
  assert.equal(r.L[0].r, "Manos sanadoras. +2 a las tiradas de salvación de Sabiduría. Resistencia necrótica.");
  assert.equal(r.cambios.length, 1);
});

test("ajusta55 solo deja de Fizban el dracónido de gema", () => {
  const e = (n) => ({ tipo: "especie", n, libro: libroDe("FTD"), r: "" });
  assert.deepEqual(nombres(X.ajusta55([e("Dracónido cromático"), e("Dracónido metálico"), e("Dracónido de gema"), e("Gem Dragonborn"), e("Kobold")], LIB55)), ["Dracónido de gema", "Gem Dragonborn", "Kobold"]);
});

test("ajusta55 no deja las dotes de Bigby en nivel 1, tampoco por el trasfondo", () => {
  const E = [{ tipo: "dote", n: "Golpe de los gigantes", cat: "origen", libro: libroDe("BGG") },
    { tipo: "trasfondo", n: "Expósito de gigantes", ab: ["fue", "con", "sab"], sk: ["Intimidación"], d: "Golpe de los gigantes (piedra)", libro: libroDe("BGG") },
    { tipo: "trasfondo", n: "Tallador de runas", ab: ["int", "con", "sab"], sk: ["Historia"], d: "Alerta", libro: libroDe("BGG") }];
  const r = X.ajusta55(E, LIB55, ["Alerta"]);
  assert.equal(r.L[0].cat, "general"); assert.equal(r.L[1].d, ""); assert.equal(r.L[2].d, "Alerta");
  assert.equal(r.cambios.length, 2);
});

test("un manual apuntado a mano sin edición también se ajusta si el título es de la lista", () => {
  const M = [{ id: "propio-1", t: "El caldero de Tasha para todo", linea: "" }];
  assert.notEqual(X.ajuste55(M[0]), "");
  assert.equal(X.compatible55(M[0]), false);
  assert.equal(X.ajusta55([{ ...sub("Juramento de gloria", "Paladín", "TCE"), libro: M[0].t }], M).L.length, 0);
});

test("el asistente usa las opciones ajustadas y se lo dice a la IA", () => {
  const h = fs.readFileSync(new URL("../index.html", import.meta.url), "utf8");
  assert.ok(h.includes("function libros(){return ccAjuste().L}"));
  assert.ok(h.includes("EX.ajustesIA(expOn(),manuales())"));
  assert.ok(h.includes('ccSel("cc-do1"') && h.includes('id==="cc-do1")CC.do1=v'));
});

test("sin bonos que quitar, el texto de la especie queda igual, con sus decimales y sus saltos", () => {
  const e = { tipo: "especie", n: "Goblin", libro: libroDe("MPMM"), r: "Se mueve 1.5 m más.\nEscurridizo; furia de los pequeños." };
  const r = X.ajusta55([e], LIB55);
  assert.deepEqual(r.L, [e]); assert.deepEqual(r.cambios, []);
});

test("nada de expresiones que rompan Safari anterior a 16.4", () => {
  assert.doesNotMatch(fs.readFileSync(new URL("../expansiones.js", import.meta.url), "utf8"), /\(\?<[=!]/);
});

test("la vista previa de la historia abre todos los capítulos, dice especie y clase de los PNJ y no dobla puntos", () => {
  const h = fs.readFileSync(new URL("../index.html", import.meta.url), "utf8");
  assert.ok(h.includes(`return'<details class="trm-cap" open><summary>`));
  const m = h.match(/function genPnj\(x\)\{.*\}\nfunction genMision\(x\)\{.*\}/);
  assert.ok(m, "faltan genPnj y genMision");
  const { genPnj, genMision } = new Function(m[0] + ";return{genPnj:genPnj,genMision:genMision}")();
  assert.equal(genPnj({ name: "Vhessa", sp: "Dracónida de gema", cl: "Pícara", role: "Agente de Casilda", wants: "Cobrar." }), "Vhessa (Dracónida de gema, Pícara), Agente de Casilda. Quiere: Cobrar.");
  assert.equal(genPnj({ name: "Hodra" }), "Hodra");
  assert.equal(genMision({ title: "M", main: true, reward: "50 po.", steps: [{ d: 2 }, { d: 3 }] }), "M (principal). Recompensa: 50 po. Hitos de dificultad 2, 3");
  assert.equal(genMision({ title: "M", reward: "Fama", steps: [] }), "M. Recompensa: Fama");
});
