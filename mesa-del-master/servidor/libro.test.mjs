import { test } from "node:test";
import assert from "node:assert/strict";
import "../libro.js";

const L = globalThis.LIBRO;

test("limpiar quita las marcas del panel y la línea de estado, y deja la prosa", () => {
  assert.equal(L.limpiar("Entráis. [MAPA: Cripta]\nHace frío. [TIRADA: Lía|Sigilo|12]\nEstado: Goblin 3/7"), "Entráis.\nHace frío.");
  assert.equal(L.limpiar(null), "");
});

test("entradas une archivo y registro vivo y apunta los mapas que nombra cada una", () => {
  const E = L.entradas([{ r: "a", t: "Llegáis. [MAPA: Posada del Ciervo]" }, { r: "u", t: "Entramos" }], [{ r: "a", t: "Bajáis. [mapa: Cripta ]" }, { r: "a", t: "" }, null]);
  assert.equal(E.length, 3);
  assert.deepEqual(E[0].maps, ["Posada del Ciervo"]);
  assert.deepEqual(E[2].maps, ["Cripta"]);
  assert.equal(E[0].t, "Llegáis.");
});

test("trozos reparte sin pasar del tope y sin partir una entrada", () => {
  const E = L.entradas([], [{ r: "a", t: "a".repeat(600) + " [MAPA: Uno]" }, { r: "u", t: "b".repeat(300) }, { r: "a", t: "c".repeat(600) + " [MAPA: Dos]" }, { r: "a", t: "d".repeat(100) }]);
  const T = L.trozos(E, 1000);
  assert.equal(T.length, 2);
  assert.deepEqual(T.map((x) => x.e.length), [2, 2]);
  assert.deepEqual(T[0].maps, ["Uno"]);
  assert.deepEqual(T[1].maps, ["Dos"]);
  assert.deepEqual(L.trozos([], 1000), []);
});

test("entradas y trozos recogen las tiradas y los combates de las marcas", () => {
  const E = L.entradas([], [{ r: "a", t: "Os miran. [TIRADA: Lía|Perspicacia|12] [COMBATE: Bandido x 2]" }]);
  assert.deepEqual(E[0].tir, ["Lía, Perspicacia, CD 12"]);
  assert.deepEqual(E[0].cmb, ["Bandido x 2"]);
  const T = L.trozos(E, 9000)[0];
  assert.deepEqual(T.tir, ["Lía, Perspicacia, CD 12"]);
  assert.deepEqual(T.cmb, ["Bandido x 2"]);
});

test("el encargo pide una escena de módulo con el formato, el hilo, lo anterior, las tiradas y el tramo", () => {
  const E = L.entradas([], [{ r: "a", t: "La niebla cubre el vado. [TIRADA: Lía|Sigilo|13]" }, { r: "u", t: "Lía avanza con la linterna." }]);
  const p = L.prompt({ title: "El Farol Verde", system: "D&D 5.5", premise: "Un faro que no debería arder.", grupo: ["Lía, elfa exploradora"], hilo: ["El vado", "La torre"], pnj: ["Nela, aprendiz del farero"], previo: "Así acabó la noche.", trozo: L.trozos(E, 9000)[0], n: 2, total: 5 });
  for (const x of ["El Farol Verde", "El vado", "La torre", "Así acabó la noche.", "La niebla cubre el vado.", "Lía avanza con la linterna.", "TÍTULO:", "2 de 5", "Sigilo, CD 13", "Nela, aprendiz del farero", "CAJA:", "## ", "> "]) assert.ok(p.includes(x), x);
});

test("leer separa el título del texto y aguanta una respuesta sin título", () => {
  assert.deepEqual(L.leer("TÍTULO: La niebla del vado\n\nCae la tarde.\n\n> Veis el vado.", 3), { t: "La niebla del vado", x: "Cae la tarde.\n\n> Veis el vado." });
  assert.deepEqual(L.leer("**Título:** «Escena 2: El pozo»\nBajan.", 3), { t: "El pozo", x: "Bajan." });
  assert.deepEqual(L.leer("Bajan sin luz.", 3), { t: "Escena 3", x: "Bajan sin luz." });
});

test("sinIA monta la escena con lo que narró el máster y añade combates y guía de tiradas", () => {
  const E = L.entradas([], [{ r: "a", t: "Llueve. [TIRADA: Lía|Atletismo|10]" }, { r: "u", t: "Corremos" }, { r: "a", t: "El puente cruje. [COMBATE: Lobo x 3]" }]);
  const s = L.sinIA(L.trozos(E, 9000)[0], 1);
  assert.equal(s.t, "Escena 1");
  assert.ok(s.x.startsWith("Llueve.\n\nEl puente cruje."));
  assert.ok(s.x.includes("## Guía de tiradas\n\n- Lía, Atletismo, CD 10"));
  assert.ok(s.x.includes("## Combate\n\n- Lobo x 3"));
  assert.ok(!s.x.includes("Corremos"));
});

test("cuerpo convierte el marcado en subapartados, texto para leer, cajas y listas, y escapa lo demás", () => {
  const h = L.cuerpo("Llega **Nela** <b>.\n\n> Veis la plaza.\n> Huele a pescado.\n\n## Guía de tiradas\n\n- **Rastrear**: Sabiduría CD 12\n- Otra\n\nCAJA: Rumores\n«Dicen que arde.»");
  assert.ok(h.includes("<p>Llega <b>Nela</b> &lt;b&gt;.</p>"));
  assert.ok(h.includes('<blockquote class="lb-leer"><p>Veis la plaza.</p><p>Huele a pescado.</p></blockquote>'));
  assert.ok(h.includes("<h3>Guía de tiradas</h3>"));
  /* la dificultad va resaltada para encontrarla de un vistazo en mitad de la partida */
  assert.ok(h.includes('<ul class="lb-lista"><li><b>Rastrear</b>: Sabiduría <span class="lb-cd">CD 12</span></li><li>Otra</li></ul>'));
  assert.ok(!L.cuerpo("El CD 1200 de música y la CDA.").includes("lb-cd"));
  assert.ok(h.includes('<aside class="lb-caja"><h4>Rumores</h4><p>«Dicen que arde.»</p></aside>'));
  assert.equal(L.cuerpo(null), "");
});

test("la síntesis pide resumen y ganchos y se lee aunque el motor adorne los rótulos", () => {
  const p = L.promptSintesis({ title: "El Farol Verde", escenas: [{ t: "El vado", x: "Niebla y una luz verde." }] });
  for (const x of ["El Farol Verde", "1. El vado: Niebla y una luz verde.", "RESUMEN:", "GANCHOS:"]) assert.ok(p.includes(x), x);
  assert.deepEqual(L.leerSintesis("RESUMEN:\nUno.\n\nDos.\n\nGANCHOS:\n- A\n- B"), { resumen: "Uno.\n\nDos.", ganchos: ["A", "B"] });
  assert.deepEqual(L.leerSintesis("**Resumen**\nUno.\n\n## Ganchos de aventura\n1. A"), { resumen: "Uno.", ganchos: ["A"] });
  assert.deepEqual(L.leerSintesis("Solo un párrafo."), { resumen: "Solo un párrafo.", ganchos: [] });
});

test("la rejilla agrupa casillas para no pasar de doce cuadrantes por lado y los nombra con letra y número", () => {
  const r = L.rejilla({ w: 2100, h: 1400, cell: 70, ox: 0, oy: 0 });
  assert.equal(r.paso, 3);
  assert.equal(r.X.length, 10);
  assert.equal(r.Y.length, 7);
  assert.equal(r.X[0].t, "A");
  assert.equal(r.X[9].t, "J");
  assert.equal(r.Y[6].t, "7");
  assert.equal(r.lado, 210);
  const p = L.rejilla({ w: 700, h: 700, cell: 70 });
  assert.equal(p.paso, 1);
  assert.equal(p.X.length, 10);
  assert.equal(L.rejilla({ w: 0, h: 10, cell: 70 }), null);
});

test("el mapa con cuadrantes es un SVG con la imagen, las líneas y los rótulos, y escapa lo que no es suyo", () => {
  const s = L.svg({ name: 'Cripta "vieja"', w: 700, h: 700, cell: 70 }, 'data:image/jpeg;base64,AAAA"><script>');
  assert.ok(s.startsWith("<svg"));
  assert.ok(s.includes("<image"));
  assert.ok(!s.includes("<script>"));
  assert.ok(s.includes(">A<") && s.includes(">J<") && s.includes(">10<"));
  assert.ok(L.svg({ name: "Sin imagen", w: 700, h: 700, cell: 70 }, "").includes("<rect"));
});

test("el libro sale como un módulo: portada, resumen y ganchos, escenas con su mapa y apéndices", () => {
  const libro = { id: "b1", title: "El Farol <Verde>", system: "D&D 5.5", nivel: "nivel 1", d: "2026-12-08", resumen: "Un faro arde.", ganchos: ["Una carta **urgente**."], hilo: [{ t: "El vado", st: "hecho" }, { t: "La torre", st: "curso" }],
    secs: [{ t: "La niebla", x: "Cae la tarde.\n\n> Veis el vado.", maps: ["m1"] }, { t: "El pozo", x: "Bajan.", maps: ["m1"] }],
    maps: [{ id: "m1", name: "Vado de Junquera", src: "data:image/jpeg;base64,AAAA", w: 700, h: 700, cell: 70, read: "Un vado ancho." }, { id: "m2", name: "Torre", src: "", w: 700, h: 700, cell: 70 }],
    pnj: [{ name: "Nela", role: "Aprendiz", where: "la torre", wants: "Encontrar al farero", secret: "Vio al secretario", src: "" }],
    mons: [{ n: "Bandido", ca: 12, pg: 11, vd: "1/8", atq: 3, dmg: "1d6+1", num: 1 }], pj: [{ name: "Lía", linea: "Elfa, exploradora, nivel 1", src: "" }] };
  const h = L.html(libro);
  assert.ok(h.includes("El Farol &lt;Verde&gt;") && !h.includes("<Verde>"));
  assert.ok(h.includes("Una aventura de D&amp;D 5.5 para personajes de nivel 1"));
  assert.ok(h.includes("<h3>Resumen</h3><p>Un faro arde.</p>"));
  assert.ok(h.includes("<h3>Ganchos de aventura</h3><p>Una carta <b>urgente</b>.</p>"));
  assert.ok(h.includes("<h2>Escena 1: La niebla</h2>") && h.includes("<h2>Escena 2: El pozo</h2>"));
  assert.ok(h.includes('<blockquote class="lb-leer">'));
  assert.equal(h.split("Plano de Vado de Junquera").length - 1, 2); /* el rótulo y la etiqueta accesible del SVG, una sola vez */
  assert.equal(h.split("AAAA").length - 1, 3); /* portada, contraportada e ilustración; el plano no lleva la imagen */
  assert.ok(h.includes("Un vado ancho."));
  assert.ok(h.includes("<h2>Personajes</h2>") && h.includes("<b>Secreto.</b> Vio al secretario"));
  assert.ok(h.includes("<h2>Criaturas</h2>") && h.includes("<b>Clase de armadura</b> 12") && h.includes("+3 al ataque, 1d6+1 de daño"));
  assert.ok(!h.includes("Quién la jugó") && !h.includes("Lía")); /* la aventura es para que la dirija otro máster */
  assert.ok(h.includes("<h2>Otros mapas</h2>") && h.includes("Plano de Torre"));
});

test("un libro mínimo no lleva apéndices, y la ficha resume lo que hay en la biblioteca", () => {
  const libro = { id: "b2", sid: "s1", title: "Corto", d: "2026-12-08", ia: true, secs: [{ t: "Uno", x: "Texto.", maps: [] }], maps: [] };
  const h = L.html(libro);
  for (const x of ["Otros mapas", "Personajes", "Criaturas", "Resumen"]) assert.ok(!h.includes(x), x);
  assert.deepEqual(L.ficha(libro), { id: "b2", sid: "s1", title: "Corto", d: "2026-12-08", partes: 1, mapas: 0, ia: true });
  assert.equal(L.ficha(null), null);
  assert.equal(L.ficha({ id: "x" }), null);
});

test("el plano para dibujar no lleva la ilustración: fondo claro, casillas, terreno y puntos numerados", () => {
  const m = { name: "Cripta", w: 700, h: 700, cell: 70, ter: { "1,1": "w", "2,1": "d", "3,1": "c", "99,99": "w", "__proto__": "w" }, marks: [{ t: 'Cofre "viejo"', x: 4, y: 2 }, { t: "Fuera", x: 50, y: 50 }] };
  const s = L.plano(m);
  assert.ok(s.startsWith("<svg"));
  assert.ok(!s.includes("<image"));
  assert.ok(s.includes('class="lb-muro"') && s.includes('class="lb-dificil"') && s.includes('class="lb-cob"'));
  assert.equal(s.split('class="lb-muro"').length - 1, 1);
  assert.equal(s.split('class="lb-marca"').length - 1, 1);
  assert.equal(L.plano({ w: 0 }), "");
});

test("si el mapa tiene un plano dibujado, el plano lo usa en vez del tablero en blanco", () => {
  const s = L.plano({ name: "Cripta", w: 700, h: 700, cell: 70, plan: 'data:image/jpeg;base64,BBBB"><script>' });
  assert.ok(s.includes("<image") && s.includes("BBBB") && !s.includes("<script>"));
});

test("cuadrante dice en qué cuadrante cae una casilla", () => {
  const m = { w: 2100, h: 1400, cell: 70 };
  assert.equal(L.cuadrante(m, 0, 0), "A1");
  assert.equal(L.cuadrante(m, 7, 4), "C2");
  assert.equal(L.cuadrante(m, 99, 0), "");
});

test("puntos deja solo las que caen dentro del mapa, sin repetir casilla y con un tope", () => {
  const m = { w: 700, h: 700, cell: 70 };
  const M = L.puntos(m, [{ t: "Cofre", x: 1, y: 1 }, { t: "Otro", x: 1, y: 1 }, { t: "", x: 2, y: 2 }, { t: "Lejos", x: 40, y: 1 }, null, { t: "Altar", x: "3", y: 3 }]);
  assert.deepEqual(M.map((k) => k.n + " " + k.t + " " + k.q), ["1 Cofre B2", "2 Altar D4"]);
  assert.equal(L.puntos(m, Array.from({ length: 60 }, (_, i) => ({ t: "P" + i, x: i % 10, y: Math.floor(i / 10) }))).length, 24);
});

test("en el documento el mapa pintado va de ilustración y el plano con cuadrantes aparte, con su leyenda", () => {
  const h = L.html({ title: "T", secs: [{ t: "Llegada", x: "Texto.", maps: ["m1"] }], maps: [{ id: "m1", name: "Cripta", src: "data:image/jpeg;base64,AAAA", w: 700, h: 700, cell: 70, marks: [{ t: "Cofre", x: 1, y: 1 }] }] });
  const ilu = h.indexOf('class="lb-amb"'), txt = h.indexOf('class="lb-txt"', ilu), pla = h.indexOf('class="lb-map"');
  assert.ok(ilu > 0 && txt > ilu && pla > txt); /* la ambientación abre la escena y el plano va dentro del texto */
  assert.ok(h.slice(ilu, txt).includes("<h2>Escena 1: Llegada</h2>"));
  assert.ok(h.indexOf("<p>Texto.</p>") < pla);
  const fig = h.slice(pla, h.indexOf("</figure>", pla));
  assert.ok(!fig.includes("AAAA"));
  assert.ok(fig.includes("Plano de Cripta"));
  assert.ok(fig.includes("<b>1.</b> Cofre (B2)"));
});

test("estiloPlano pide un plano de tinta, cenital y sin perspectiva", () => {
  assert.match(L.ESTILO_PLANO, /top-down/i);
  assert.match(L.ESTILO_PLANO, /plan view/i);
});

test("el plano se pide con el modelo y el encargo probados: planta pura y sin rótulos", () => {
  assert.equal(L.MODELO_PLANO, "seedream/5-lite-text-to-image");
  assert.match(L.ESTILO_PLANO, /90 degrees overhead/);
  assert.match(L.ESTILO_PLANO, /no words, letters, numbers/);
  assert.ok(L.planoVale("2:1796744000000") && !L.planoVale("1796744000000") && !L.planoVale("") && !L.planoVale(null));
});

test("sinopsis corta el resumen en un final de frase sin pasar del tope", () => {
  assert.equal(L.sinopsis("Uno dos tres. Cuatro cinco seis. Siete ocho nueve diez.", 7), "Uno dos tres. Cuatro cinco seis.");
  assert.equal(L.sinopsis("Una sola frase muy larga que no acaba nunca", 4), "Una sola frase muy…");
  assert.equal(L.sinopsis("Corto.", 90), "Corto.");
  assert.equal(L.sinopsis(null, 90), "");
});

test("portada y contraportada usan la imagen de la historia y la contraportada resume lo que trae", () => {
  const b = { title: "El <Farol>", system: "D&D 5.5", nivel: "nivel 1", d: "2026-12-08", cover: "data:image/jpeg;base64,COVER", resumen: "Un faro se apaga. El pueblo calla.\n\nSegundo párrafo.",
    secs: [{ t: "A", x: "x", maps: ["m1"] }, { t: "B", x: "y", maps: [] }], maps: [{ id: "m1", name: "Vado", src: "data:image/jpeg;base64,MAPA", w: 700, h: 700, cell: 70 }], pnj: [{ name: "Nela" }], mons: [] };
  const h = L.html(b);
  assert.equal(h.split("COVER").length - 1, 2);
  const p = h.slice(h.indexOf('<header class="lb-cover'), h.indexOf("</header>"));
  assert.ok(p.includes("COVER") && !p.includes("MAPA") && p.includes("El &lt;Farol&gt;") && p.includes("para personajes de nivel 1"));
  const c = h.slice(h.indexOf('<footer class="lb-contra'));
  assert.ok(c.includes("Un faro se apaga. El pueblo calla.") && c.includes("2 escenas") && c.includes("1 mapa con su plano") && c.includes("1 personaje") && !c.includes("criatura"));
  assert.ok(h.indexOf('<footer class="lb-contra') > h.indexOf("lb-sec"));
  const sin = L.html({ title: "T", secs: [], maps: [{ id: "m1", name: "Vado", src: "data:image/jpeg;base64,MAPA", w: 700, h: 700, cell: 70 }] });
  assert.ok(sin.slice(0, sin.indexOf("</header>")).includes("MAPA")); /* sin portada propia, el primer mapa con imagen */
});

test("la sinopsis de la contraportada no arrastra las marcas de negrita", () => {
  assert.equal(L.sinopsis("Llega **Brannoch** al muelle. Nadie lo espera.", 90), "Llega Brannoch al muelle. Nadie lo espera.");
});

test("la criatura con imagen de cuerpo entero sale entera en el apéndice", () => {
  const h = L.html({ title: "T", secs: [], maps: [], mons: [{ n: "Huargo", ca: 13, pg: 26, vd: "1", atq: 5, dmg: "2d6+3", num: 1, src: "data:image/jpeg;base64,CUERPO", cuerpo: true }, { n: "Rata", ca: 10, pg: 2, vd: "0", atq: 2, dmg: "1", num: 1, src: "data:image/jpeg;base64,CARA" }] });
  assert.match(h, /<img class="lb-pic lb-cuerpo" src="data:image\/jpeg;base64,CUERPO" alt="Huargo">/);
  assert.match(h, /<img class="lb-pic" src="data:image\/jpeg;base64,CARA" alt="">/);
});

test("los objetos de la historia salen en su apéndice con imagen, tipo, qué hacen y dónde están", () => {
  const h = L.html({ title: "T", secs: [], maps: [], mons: [], objs: [
    { n: "Tridente del abismo", linea: "Arma · rara · requiere sintonización · Guía del DM", q: "+1; respiras bajo el agua", d: "lo tiene el sumo sacerdote", src: "data:image/jpeg;base64,OBJ" },
    { n: "Llave de <coral>", linea: "Llave o pieza de la trama · Propio", q: "", d: "", src: "" }] });
  assert.match(h, /<h2>Objetos<\/h2>/);
  assert.match(h, /<img class="lb-pic lb-obj" src="data:image\/jpeg;base64,OBJ" alt="Tridente del abismo">/);
  assert.match(h, /<p class="lb-rol">Arma · rara · requiere sintonización · Guía del DM<\/p>/);
  assert.match(h, /respiras bajo el agua/);
  assert.match(h, /<b>Dónde está\.<\/b> lo tiene el sumo sacerdote/);
  assert.match(h, /Llave de &lt;coral&gt;/);
  assert.match(h, /2 objetos/);
  assert.doesNotMatch(L.html({ title: "T", secs: [], maps: [] }), /<h2>Objetos<\/h2>/);
});

test("trozos apunta hasta qué entrada llega cada tramo", () => {
  const E = L.entradas([], [{ r: "a", t: "a".repeat(600) }, { r: "u", t: "b".repeat(300) }, { r: "a", t: "c".repeat(600) }]);
  assert.deepEqual(L.trozos(E, 1000).map((x) => x.hasta), [2, 3]);
});

test("las ilustraciones de combate van en su escena y las sueltas, al final", () => {
  const h = L.html({ title: "T", secs: [{ t: "Uno", x: "Llegan.\n\n## Combate\n\nAtacan los lobos.\n\n## Después\n\nCalma.", arte: [{ src: "data:a", t: "Contra <lobos>", lugar: "Vado" }] }, { t: "Dos", x: "Nada." }], arte: [{ src: "data:b", t: "Suelta" }, { src: "", t: "Sin imagen" }] });
  assert.ok(h.indexOf("Atacan los lobos") < h.indexOf("data:a") && h.indexOf("data:a") < h.indexOf("Después"));
  assert.match(h, /Contra &lt;lobos&gt;/);
  assert.ok(h.indexOf("data:b") > h.indexOf("Nada."));
  assert.doesNotMatch(h, /Sin imagen/);
});

test("sin IA, el resultado del combate entra en su apartado y no como jugada", () => {
  const E = L.entradas([], [{ r: "a", t: "Os atacan. [COMBATE: Lobo x 2]" }, { r: "u", t: "El combate ha terminado con la victoria del grupo tras 2 rondas. Enemigos derrotados: Lobo 1." }, { r: "u", t: "Seguimos" }, { r: "a", t: "Amanece." }]);
  const x = L.sinIA(L.trozos(E, 9000)[0], 1).x;
  assert.match(x, /## Combate[\s\S]*Lobo x 2[\s\S]*victoria del grupo/);
  assert.doesNotMatch(x, /Seguimos/);
});

test("una guía de tiradas entera sale en tabla, con la CD en su columna; si falta alguna CD, sigue en lista", () => {
  const h = L.cuerpo("## Guía de tiradas\n\n- **Leer las marcas**: Sabiduría (Supervivencia) CD 12\n- **Forzar <la> puerta:** Fuerza (Atletismo), CD 15. Si falla, hace ruido.");
  assert.ok(h.includes('<table class="lb-tir"><thead><tr><th>Qué se intenta</th><th>Prueba</th><th>CD</th></tr></thead><tbody>'));
  assert.ok(h.includes("<tr><td><b>Leer las marcas</b></td><td>Sabiduría (Supervivencia)</td><td>12</td></tr>"));
  assert.ok(h.includes("<tr><td><b>Forzar &lt;la&gt; puerta</b><small>Si falla, hace ruido.</small></td><td>Fuerza (Atletismo)</td><td>15</td></tr>"));
  assert.ok(!L.cuerpo("- **A**: Fuerza CD 12\n- **B**: hablar con Nela").includes("<table"));
  assert.ok(!L.cuerpo("- **A**: Fuerza CD 12 o 15").includes("<table")); /* dos CD no caben en una columna */
});

test("las cajas se distinguen: documento para los jugadores, consejo, objetivo y caja normal", () => {
  assert.equal(L.claseCaja("Carta de Tomé Cid"), "ayuda");
  for (const t of ["Nota manuscrita", "El diario de Albo", "Cartel de la plaza", "Página arrancada", "Inscripción de la puerta"]) assert.equal(L.claseCaja(t), "ayuda", t);
  for (const t of ["Rumores", "Tesoro", "Lo que dice la carta", "Cartas de la baraja", "Mensajero herido", "", null]) assert.equal(L.claseCaja(t), "caja", String(t));
  for (const t of ["Nota para el máster", "Consejo", "Consejo para el DM"]) assert.equal(L.claseCaja(t), "consejo", t);
  const h = L.cuerpo("OBJETIVO: Que sepan quién apaga el faro.\n\nAYUDA: Carta de Tomé\nNo subas.\n<b>Tomé</b>\n\nCONSEJO: Si se atascan\nQue Nerea lo cuente.");
  assert.ok(h.includes('<p class="lb-obj"><b>Objetivo de la escena.</b> Que sepan quién apaga el faro.</p>'));
  assert.ok(h.includes('<aside class="lb-caja lb-ayuda"><h4>Carta de Tomé</h4><p>No subas.</p><p>&lt;b&gt;Tomé&lt;/b&gt;</p></aside>'));
  assert.ok(h.includes('<aside class="lb-caja lb-consejo"><h4>Si se atascan</h4><p>Que Nerea lo cuente.</p></aside>'));
});

test("las ayudas de juego se reúnen al final con la escena en la que se entregan", () => {
  const b = { title: "T", maps: [], secs: [{ t: "El muelle", x: "Llegan.\n\nCAJA: Carta de Tomé\nNo subas.\n\nCAJA: Rumores\nDicen." }, { t: "La torre", x: "AYUDA: Cartel\nSe busca." }] };
  assert.deepEqual(L.ayudas(b.secs), [{ t: "Carta de Tomé", x: ["No subas."], e: 1 }, { t: "Cartel", x: ["Se busca."], e: 2 }]);
  const h = L.html(b), fin = h.slice(h.indexOf("<h2>Ayudas de juego</h2>"));
  assert.ok(fin.includes("Escena 1") && fin.includes("No subas.") && fin.includes("Se busca.") && !fin.includes("Dicen."));
  assert.ok(h.includes("2 ayudas de juego"));
  assert.ok(!L.html({ title: "T", secs: [{ t: "A", x: "Nada." }] }).includes("Ayudas de juego"));
});

test("personajes y criaturas dicen en qué escenas aparecen, sin confundir nombres parecidos", () => {
  const secs = [{ t: "A", x: "Los **Ahogados de la bruma** rodean a Tomé." }, { t: "B", x: "La capitana Irene habla de lobos." }, { t: "C", x: "Tomé Cid duerme con un ahogado de la bruma." }];
  assert.deepEqual(L.apareceEn("Ahogado de la bruma", secs), [1, 3]);
  assert.deepEqual(L.apareceEn("Tomé Cid", secs, true), [1, 3]);
  assert.deepEqual(L.apareceEn("Capitana Nerea", secs, true), []); /* «capitana» no es su nombre */
  assert.deepEqual(L.apareceEn("Lob", secs), []);
  assert.deepEqual(L.apareceEn("", secs, true), []);
  const h = L.html({ title: "T", secs, maps: [], pnj: [{ name: "Tomé Cid" }], mons: [{ n: "Ahogado de la bruma", ca: 11, pg: 22, vd: "1/2", num: 1 }] });
  assert.ok(h.includes("<b>Aparece en.</b> Escenas 1 y 3"));
  assert.ok(h.includes("<b>Aparece en</b> Escenas 1 y 3"));
});

test("el encargo pide el objetivo, las ayudas de juego y los consejos", () => {
  for (const x of ["OBJETIVO:", "AYUDA:", "CONSEJO:"]) assert.ok(L.FORMATO.includes(x), x);
});
