import { test } from "node:test";
import assert from "node:assert/strict";
import "../mundo.js";

const M = globalThis.MUNDO;
const historia = (o) => ({ id: "h1", title: "La campana", desc: "", npcs: [], places: [], ...o });
const ordul = { id: "n1", name: "Maese Ordul", role: "Farero retirado", where: "Puerto Brasa", wants: "Que nadie baje a la cripta", secret: "Cortó las amarras", st: "neutral" };

test("el mundo base es amplio, coherente consigo mismo y sale nuevo cada vez", () => {
  const w = M.semilla();
  assert.ok(w.name && w.desc);
  assert.ok(w.rules.length >= 6 && w.regions.length >= 8 && w.places.length >= 10 && w.factions.length >= 5);
  const regiones = w.regions.map((r) => r.name);
  for (const p of w.places) assert.ok(regiones.includes(p.region), p.name + " está en una región que existe");
  for (const L of [w.rules, w.regions, w.places, w.factions]) assert.equal(new Set(L.map((x) => x.id)).size, L.length);
  for (const L of [w.regions, w.places, w.factions]) assert.equal(new Set(L.map((x) => M.clave(x.name))).size, L.length);
  const tipos = w.regions.map((r) => r.tipos).join(" ");
  for (const t of ["intriga", "mazmorras", "terror", "mar", "guerra", "exploración", "planos"]) assert.ok(tipos.includes(t), "cabe una historia de " + t);
  w.places.push({ id: "x", name: "X" });
  assert.notEqual(M.semilla().places.length, w.places.length, "tocar una copia no toca la semilla");
  assert.deepEqual(M.normalizar(M.semilla()), M.semilla());
});

test("normalizar descarta basura, recorta y no acepta lo que no es un mundo", () => {
  for (const x of [null, "mundo", [], {}, { name: "" }]) assert.equal(M.normalizar(x), null);
  const w = M.normalizar({ name: "  Oreval  ", desc: 7, rules: ["Los muertos no vuelven", { t: "La magia deja eco" }, null, { t: "" }], regions: [{ name: "Costa" }, { name: "costa" }, {}],
    places: [{ name: "Puerto Brasa", region: "Costa", kind: "ciudad", st: "rara" }, { name: "Nada", region: "No existe" }, "x"], factions: [{ name: "Gremio" }], people: [{ name: "Ordul", st: "muerto" }, { name: "ordul" }], facts: [{ x: "Ardió el faro", s: "La campana", t: 5 }, { x: "" }] });
  assert.equal(w.name, "Oreval");
  assert.equal(w.desc, "");
  assert.deepEqual(w.rules.map((r) => r.t), ["Los muertos no vuelven", "La magia deja eco"]);
  assert.deepEqual(w.regions.map((r) => r.name), ["Costa"]);
  assert.deepEqual(w.places.map((p) => [p.name, p.region, p.st]), [["Puerto Brasa", "Costa", "rara"], ["Nada", "", ""]]);
  assert.deepEqual(w.people.map((p) => [p.name, p.st]), [["Ordul", "muerto"]]);
  assert.deepEqual(w.facts, [{ t: 5, s: "La campana", x: "Ardió el faro" }]);
  assert.ok([w.rules, w.regions, w.places, w.factions, w.people].every((L) => L.every((x) => x.id)));
  const muchos = M.normalizar({ name: "W", people: Array.from({ length: M.MAX.people + 50 }, (_, i) => ({ name: "P" + i })) });
  assert.equal(muchos.people.length, M.MAX.people);
});

test("el contexto para el motor lleva siempre las leyes y detalla lo que la historia nombra", () => {
  const w = M.absorber(M.semilla(), historia({ npcs: [ordul] })).world;
  const t = M.ctx(w, "El grupo llega a Puerto Brasa y busca a Maese Ordul", 4000);
  for (const r of w.rules) assert.ok(t.includes(r.t), r.t);
  const brasa = w.places.find((p) => p.name === "Puerto Brasa");
  assert.ok(t.includes(brasa.desc), "el lugar nombrado va con su descripción");
  assert.ok(t.includes("Que nadie baje a la cripta") && t.includes("Cortó las amarras"), "la persona nombrada va con lo que quiere y su secreto");
  const otro = w.places.find((p) => p.name !== "Puerto Brasa" && p.region !== brasa.region);
  assert.ok(t.includes(otro.name) && !t.includes(otro.desc), "lo demás va solo con el nombre");
  assert.ok(M.ctx(w, "", 900).length <= 900);
  assert.ok(M.ctx(w, "", 900).includes(w.rules[0].t), "con poco sitio, las leyes van primero");
  assert.equal(M.ctx(null, "x"), "");
});

test("el encargo al generador obliga a usar el mundo y a declarar lo que inventa", () => {
  const e = M.encargo(M.semilla());
  assert.ok(e.reglas.includes("Puerto Brasa") && e.reglas.includes(M.semilla().rules[0].t));
  assert.ok(e.forma.includes('"mundo"') && e.forma.includes('"lugares_nuevos"') && e.forma.includes('"region"'));
  assert.deepEqual(M.encargo(null), { reglas: "", forma: "" });
});

test("de lo que inventa el generador solo entra lo nuevo, y en regiones que existen", () => {
  const w = M.semilla(), reg = w.regions[0].name;
  const n = M.leerNuevo({ mundo: { region: reg.toUpperCase(), lugares_nuevos: [{ nombre: "Cala del Ahorcado", tipo: "Aldea", region: reg, descripcion: "Cuatro casas y un muelle podrido" }, { nombre: "puerto brasa", region: reg }, { nombre: "Torre Sola", region: "Región inventada" }, { nombre: "" }, null],
    facciones_nuevas: [{ nombre: "Los Remendones", descripcion: "Contrabandistas de redes", donde: "Cala del Ahorcado" }, { nombre: w.factions[0].name }], conocidos: ["Maese Ordul", 7] } }, w);
  assert.equal(n.region, reg);
  assert.deepEqual(n.places.map((p) => [p.name, p.kind, p.region]), [["Cala del Ahorcado", "aldea", reg], ["Torre Sola", "lugar", reg]]);
  assert.deepEqual(n.factions.map((f) => f.name), ["Los Remendones"]);
  assert.deepEqual(n.conocidos, ["Maese Ordul"]);
  assert.deepEqual(M.leerNuevo({}, w), { region: "", places: [], factions: [], conocidos: [] });
  assert.equal(M.leerNuevo({ mundo: { region: "Atlántida" } }, w).region, "");
  const w2 = M.ampliar(w, n);
  assert.equal(w2.places.length, w.places.length + 2);
  assert.equal(w2.factions.length, w.factions.length + 1);
  assert.equal(M.semilla().places.length, w.places.length, "ampliar devuelve un mundo nuevo");
  assert.equal(M.ampliar(w2, n).places.length, w2.places.length, "ampliar dos veces no duplica");
});

test("al absorber una historia, sus PNJ y lugares pasan al mundo sin duplicarse", () => {
  const w = M.semilla();
  const a = M.absorber(w, historia({ region: w.regions[0].name, npcs: [ordul, { id: "n2", name: "", st: "neutral" }], places: [{ id: "p1", title: "La cripta del faro", mapHint: "Bóveda inundada" }, { id: "p2", title: "Puerto Brasa" }] }));
  assert.equal(a.nuevos, 2);
  assert.equal(w.people.length, 0, "el mundo de entrada no cambia");
  const o = a.world.people[0];
  assert.deepEqual([o.name, o.role, o.where, o.wants, o.secret, o.st, o.from], ["Maese Ordul", "Farero retirado", "Puerto Brasa", "Que nadie baje a la cripta", "Cortó las amarras", "neutral", ["La campana"]]);
  const cripta = a.world.places.find((p) => p.name === "La cripta del faro");
  assert.deepEqual([cripta.kind, cripta.region, cripta.desc], ["lugar", w.regions[0].name, "Bóveda inundada"]);
  const b = M.absorber(a.world, historia({ id: "h2", title: "El naufragio", npcs: [{ ...ordul, id: "z", name: "maese ordul", role: "", where: "Almenara", st: "muerto" }] }));
  assert.equal(b.nuevos, 0);
  assert.equal(b.world.people.length, 1);
  const o2 = b.world.people[0];
  assert.deepEqual([o2.role, o2.where, o2.st, o2.from], ["Farero retirado", "Almenara", "muerto", ["La campana", "El naufragio"]]);
  assert.ok(b.cambios.some((c) => c.includes("Maese Ordul") && c.includes("muerto")));
  const c = M.absorber(b.world, historia({ npcs: [{ ...ordul, st: "aliado" }] }));
  assert.equal(c.world.people[0].st, "muerto", "una historia no resucita a nadie por su cuenta");
});

test("los choques avisan de muertos que reaparecen, de sitios destruidos y de personas cambiadas", () => {
  let w = M.absorber(M.semilla(), historia({ npcs: [{ ...ordul, st: "muerto" }] })).world;
  w = M.aplicarHechos(w, "La campana", { hechos: [], personas: [], lugares: [{ nombre: "Puerto Brasa", estado: "destruido" }] }, 1);
  const s = historia({ id: "h2", title: "El naufragio", desc: "Todo empieza en Puerto Brasa.", npcs: [{ ...ordul, id: "z", st: "neutral" }, { id: "y", name: "Nela", role: "Tabernera", st: "neutral" }] });
  const C = M.choques(w, s);
  assert.ok(C.some((c) => c.k === "muerto" && c.t.includes("Maese Ordul")));
  assert.ok(C.some((c) => c.k === "lugar" && c.t.includes("Puerto Brasa")));
  assert.equal(C.length, 2);
  assert.deepEqual(M.choques(w, historia({ npcs: [{ ...ordul, st: "muerto" }] })), [], "en su propia historia el muerto no es un choque");
  const w3 = M.absorber(M.semilla(), historia({ npcs: [ordul] })).world;
  const D = M.choques(w3, historia({ id: "h2", title: "Otra", npcs: [{ ...ordul, role: "Capitán de la guardia" }] }));
  assert.deepEqual(D.map((c) => c.k), ["papel"]);
  assert.deepEqual(M.choques(null, s), []);
});

test("los hechos de una sesión cambian el mundo y quedan en la crónica", () => {
  const w = M.absorber(M.semilla(), historia({ npcs: [ordul] })).world;
  const p = M.promptHechos(w, historia({ npcs: [ordul] }), "Ordul murió al derrumbarse el faro de Puerto Brasa.");
  assert.ok(p.includes("Ordul murió") && p.includes('"hechos"') && p.includes("Maese Ordul"));
  const h = M.leerHechos({ hechos: ["El faro de Puerto Brasa se derrumbó", "", 7, "x".repeat(900)], personas: [{ nombre: "Maese Ordul", estado: "Muerto", donde: "" }, { nombre: "Nadie", estado: "muerto" }, { nombre: "Maese Ordul", estado: "volando" }],
    lugares: [{ nombre: "Puerto Brasa", estado: "Sin faro" }, { nombre: "Atlántida", estado: "hundida" }] });
  assert.equal(h.hechos.length, 2);
  assert.equal(h.hechos[1].length, 300);
  const w2 = M.aplicarHechos(w, "La campana", h, 99);
  assert.equal(w2.people[0].st, "muerto");
  assert.equal(w2.places.find((x) => x.name === "Puerto Brasa").st, "sin faro");
  assert.deepEqual(w2.facts[0], { t: 99, s: "La campana", x: "El faro de Puerto Brasa se derrumbó" });
  assert.equal(w.facts.length, 0);
  assert.equal(M.leerHechos(null), null);
  assert.equal(M.leerHechos({ hechos: "x" }), null);
  let L = w;
  for (let i = 0; i < M.MAX.facts + 30; i++) L = M.apuntar(L, "H", "hecho " + i, i);
  assert.equal(L.facts.length, M.MAX.facts);
  assert.equal(L.facts[L.facts.length - 1].x, "hecho " + (M.MAX.facts + 29));
  assert.equal(M.apuntar(w, "H", "  ", 1), w);
});

test("ampliar con IA pide una región o un lugar que no repita lo que hay", () => {
  const w = M.semilla(), p = M.promptAmpliar(w, "una ciudad flotante de alquimistas");
  assert.ok(p.includes("ciudad flotante") && p.includes(w.regions[0].name) && p.includes('"regiones_nuevas"'));
  const n = M.leerAmpliacion({ regiones_nuevas: [{ nombre: "Mar de Vidrio", descripcion: "Salinas que cortan", tipos: "exploración, supervivencia" }, { nombre: w.regions[0].name }],
    lugares_nuevos: [{ nombre: "Vítrea", tipo: "ciudad", region: "Mar de Vidrio", descripcion: "Ciudad de sopladores" }], facciones_nuevas: [], leyes_nuevas: ["El vidrio de las salinas guarda voces", w.rules[0].t] }, w);
  assert.deepEqual(n.regions.map((r) => r.name), ["Mar de Vidrio"]);
  assert.deepEqual(n.places.map((x) => [x.name, x.region]), [["Vítrea", "Mar de Vidrio"]]);
  assert.deepEqual(n.rules.map((r) => r.t), ["El vidrio de las salinas guarda voces"]);
  const w2 = M.ampliar(w, n);
  assert.equal(w2.regions.length, w.regions.length + 1);
  assert.equal(w2.rules.length, w.rules.length + 1);
  assert.ok(w2.places.some((x) => x.name === "Vítrea"));
  assert.equal(M.leerAmpliacion(null, w), null);
});

const delfina = "Guardiana de las aguas, furiosa y deslenguada: «A mí me han meado en el salón, fíjate tú, y encima vienen a pedir favores».";

test("un texto que cabe se queda igual y uno largo no se parte a media palabra", () => {
  assert.equal(M.corta(delfina, 200), delfina);
  assert.equal(M.corta("  Farero \n retirado ", 200), "Farero retirado");
  for (const x of [null, undefined, 7, {}]) assert.equal(M.corta(x, 80), "");
  const c = M.corta(delfina, 80);
  assert.ok(c.length <= 80, c);
  assert.equal(c, "Guardiana de las aguas, furiosa y deslenguada: «A mí me han meado en el salón…»");
  assert.equal(M.corta(c, 80), c, "cortar dos veces da lo mismo");
});

test("si cabe una frase entera se corta en su punto, y una palabra enorme no se pasa del límite", () => {
  assert.equal(M.corta("Cuida el faro desde hace años. Nadie sabe que apagó la luz aquella noche.", 50), "Cuida el faro desde hace años.");
  assert.equal(M.corta("Sí. Vigila la puerta norte del castillo y cobra a quien pasa.", 40), "Sí. Vigila la puerta norte del castillo…");
  const x = M.corta("a".repeat(300), 80);
  assert.ok(x.length <= 80 && x.endsWith("…"));
});

test("el mundo guarda entera la descripción de una persona", () => {
  const w = M.normalizar({ name: "W", people: [{ name: "Delfina", role: delfina }] });
  assert.equal(w.people[0].role, delfina);
});

test("completar un papel que se guardó cortado no es una contradicción y el mundo se queda con el completo", () => {
  const w = M.normalizar({ name: "W", people: [{ name: "Delfina", role: delfina.slice(0, 80) }] });
  const s = historia({ id: "h2", title: "Otra", npcs: [{ name: "Delfina", role: delfina, st: "neutral" }] });
  assert.deepEqual(M.choques(w, s), []);
  const w2 = M.absorber(w, s).world;
  assert.equal(w2.people[0].role, delfina);
  const corto = historia({ id: "h3", title: "Tercera", npcs: [{ name: "Delfina", role: delfina.slice(0, 80), st: "neutral" }] });
  assert.deepEqual(M.choques(w2, corto), []);
  assert.equal(M.absorber(w2, corto).world.people[0].role, delfina, "un papel cortado no pisa el completo");
});

test("un papel cortado a media palabra se puede terminar de otra manera sin que salte un aviso", () => {
  const cortado = delfina.slice(0, 80), otro = "Guardiana de las aguas, furiosa y deslenguada: «A mí me han meado en el salón, y de aquí no se va nadie sin fregar»";
  assert.ok(cortado.endsWith("salón, f"));
  const w = M.normalizar({ name: "W", people: [{ name: "Delfina", role: cortado }] });
  const s = historia({ id: "h2", title: "Otra", npcs: [{ name: "Delfina", role: otro, st: "neutral" }] });
  assert.deepEqual(M.choques(w, s), []);
  assert.equal(M.absorber(w, s).world.people[0].role, otro);
  const distinto = historia({ id: "h3", title: "Tercera", npcs: [{ name: "Delfina", role: "Guardiana de las aguas que ha dejado las termas para mandar un barco pirata en el sur", st: "neutral" }] });
  assert.deepEqual(M.choques(w, distinto).map((c) => c.k), ["papel"], "un cambio de verdad sí se avisa");
});
