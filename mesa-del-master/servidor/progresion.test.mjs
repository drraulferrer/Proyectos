import test from "node:test";
import assert from "node:assert/strict";
import "../ficha.js";
import "../progresion.js";

const P = globalThis.PROGRESION;
const CLASES = ["Bárbaro", "Bardo", "Brujo", "Clérigo", "Druida", "Explorador", "Guerrero", "Hechicero", "Mago", "Monje", "Paladín", "Pícaro"];

test("las doce clases tienen su subclase de la SRD y rasgos de nivel 1", () => {
  for (const c of CLASES) {
    assert.ok(P.SUBCLASES[c], c);
    assert.ok(P.rasgos(c, 1).length >= 1, c);
  }
  assert.equal(P.SUBCLASES["Paladín"], "Juramento de entrega");
  assert.equal(P.SUBCLASES["Hechicero"], "Hechicería dracónica");
});

test("los rasgos llegan hasta el nivel pedido y la subclase entra a nivel 3", () => {
  const r = P.rasgos("Bárbaro", 5, "Senda del berserker").map((x) => x.n);
  assert.ok(r.includes("Furia") && r.includes("Ataque adicional") && r.includes("Frenesí"));
  assert.ok(!r.includes("Golpe brutal"));
  assert.ok(!P.rasgos("Bárbaro", 2, "Senda del berserker").some((x) => x.n === "Frenesí"));
  const sinSub = P.rasgos("Mago", 6).map((x) => x.n);
  assert.ok(sinSub.includes("Rasgo de subclase"));
});

test("niveles de mejora: el guerrero y el pícaro tienen más, y el 19 es el don épico", () => {
  assert.deepEqual(P.elecciones("Guerrero", 20).map((x) => x.nivel), [4, 6, 8, 12, 14, 16, 19]);
  assert.deepEqual(P.elecciones("Pícaro", 12).map((x) => x.nivel), [4, 8, 10, 12]);
  assert.deepEqual(P.elecciones("Mago", 3), []);
  assert.equal(P.elecciones("Mago", 19).at(-1).tipo, "epico");
});

test("maestría con armas y estilo de combate según clase y nivel", () => {
  assert.equal(P.maestrias("Bárbaro", 1), 2);
  assert.equal(P.maestrias("Bárbaro", 4), 3);
  assert.equal(P.maestrias("Bárbaro", 10), 4);
  assert.equal(P.maestrias("Guerrero", 1), 3);
  assert.equal(P.maestrias("Guerrero", 16), 6);
  assert.equal(P.maestrias("Pícaro", 20), 2);
  assert.equal(P.maestrias("Mago", 20), 0);
  assert.equal(P.estilo("Guerrero", 1), true);
  assert.equal(P.estilo("Paladín", 1), false);
  assert.equal(P.estilo("Paladín", 2), true);
  assert.equal(P.estilo("Bardo", 20), false);
});

test("las 38 armas de la SRD llevan una maestría válida y cada clase usa las suyas", () => {
  assert.equal(P.ARMAS.length, 38);
  for (const a of P.ARMAS) assert.ok(P.MAESTRIAS[a.m], a.n);
  const picaro = P.armasDe("Pícaro").map((a) => a.n);
  assert.ok(picaro.includes("Estoque") && picaro.includes("Daga"));
  assert.ok(!picaro.includes("Espadón"));
  assert.ok(P.armasDe("Bárbaro").some((a) => a.n === "Espadón"));
});

test("conjuros por nivel: trucos, preparados y nivel máximo", () => {
  assert.deepEqual(P.conjuros("Mago", 5), { trucos: 4, preparados: 9, max: 3 });
  assert.deepEqual(P.conjuros("Paladín", 1), { trucos: 0, preparados: 2, max: 1 });
  assert.equal(P.conjuros("Brujo", 11).max, 5);
  assert.deepEqual(P.conjuros("Guerrero", 5), { trucos: 0, preparados: 0, max: 0 });
});

test("las dotes se ofrecen solo si se cumplen sus requisitos", () => {
  const ab = { fue: 10, des: 13, con: 12, int: 15, sab: 10, car: 8 };
  const n4 = P.dotesDisponibles({ nivel: 4, ab, clase: "Mago" }).map((d) => d.n);
  assert.ok(n4.includes("Mejora de característica") && n4.includes("Apresador"));
  assert.ok(!n4.includes("Defensa") && !n4.some((n) => n.startsWith("Don ")));
  const debil = P.dotesDisponibles({ nivel: 4, ab: { ...ab, des: 12 }, clase: "Mago" }).map((d) => d.n);
  assert.ok(!debil.includes("Apresador"));
  const n19 = P.dotesDisponibles({ nivel: 19, ab, clase: "Guerrero" }).map((d) => d.n);
  assert.ok(n19.includes("Don del destino") && !n19.includes("Don del recuerdo de conjuros"));
  assert.ok(P.dotesDisponibles({ nivel: 19, ab, clase: "Mago" }).some((d) => d.n === "Don del recuerdo de conjuros"));
  assert.ok(P.dotesDisponibles({ nivel: 1, ab, clase: "Guerrero" }, "estilo").some((d) => d.n === "Defensa"));
  assert.equal(P.DOTES.filter((d) => d.cat === "origen").length, 4);
});

test("aplicar una dote devuelve características nuevas sin tocar las de entrada", () => {
  const ab = { fue: 19, des: 14, con: 12, int: 10, sab: 10, car: 8 };
  const a = P.aplicaDote(ab, "Mejora de característica", ["fue", "fue"]);
  assert.equal(a.fue, 20);
  assert.equal(ab.fue, 19);
  const b = P.aplicaDote(ab, "Mejora de característica", ["des", "con"]);
  assert.equal(b.des, 15); assert.equal(b.con, 13);
  assert.equal(P.aplicaDote({ ...ab, fue: 20 }, "Don del destino", ["fue"]).fue, 21);
  assert.equal(P.aplicaDote(ab, "Apresador", ["int"]).int, 10);
  assert.equal(P.aplicaDote(ab, "Apresador", ["des"]).des, 15);
  assert.deepEqual(P.aplicaDote(ab, "Alerta", []), ab);
});

test("compra de puntos de 27 y tirada de 4d6 quitando el menor", () => {
  assert.deepEqual(P.compraPuntos({ fue: 15, des: 15, con: 15, int: 8, sab: 8, car: 8 }), { coste: 27, ok: true });
  assert.equal(P.compraPuntos({ fue: 15, des: 15, con: 15, int: 15, sab: 8, car: 8 }).ok, false);
  assert.equal(P.compraPuntos({ fue: 16, des: 8, con: 8, int: 8, sab: 8, car: 8 }).ok, false);
  let k = 0; const dados = [1, 6, 6, 6];
  const t = P.tira4d6(() => dados[k++ % 4]);
  assert.deepEqual(t, [18, 18, 18, 18, 18, 18]);
});

test("linajes de especie con sus conjuros por nivel", () => {
  assert.equal(P.LINAJES["Dracónido"].ops.length, 10);
  assert.deepEqual(P.conjurosLinaje("Elfo", "Drow", 1), ["Luces danzantes"]);
  assert.deepEqual(P.conjurosLinaje("Elfo", "Drow", 5), ["Luces danzantes", "Fuego feérico", "Oscuridad"]);
  assert.deepEqual(P.conjurosLinaje("Tiefling", "Ctónico", 3), ["Taumaturgia", "Toque helado", "Falsa vida"]);
  assert.deepEqual(P.conjurosLinaje("Humano", "", 5), []);
  assert.equal(P.LINAJES["Goliat"].ops.length, 6);
});

test("Alerta suma el bonificador de competencia a la iniciativa", () => {
  assert.equal(P.extraIniciativa(["Alerta"], 3), 3);
  assert.equal(P.extraIniciativa(["Habilidoso"], 3), 0);
});

test("tus libros: solo entra lo que tiene forma válida, recortado", () => {
  assert.equal(P.limpiaLibro({ tipo: "subclase", n: "" }), null);
  assert.equal(P.limpiaLibro({ tipo: "otra", n: "X" }), null);
  assert.equal(P.limpiaLibro({ tipo: "subclase", n: "Senda de prueba", clase: "Nadie" }), null);
  const s = P.limpiaLibro({ tipo: "subclase", n: "  Senda de prueba ", clase: "Bárbaro", r: "x".repeat(5000), libro: "Mi manual", extra: 1 });
  assert.equal(s.n, "Senda de prueba");
  assert.equal(s.r.length, 1200);
  assert.equal("extra" in s, false);
  const t = P.limpiaLibro({ tipo: "trasfondo", n: "Ermitaño", ab: ["con", "sab", "car"], sk: ["Medicina", "Religión"], d: "Habilidoso" });
  assert.deepEqual(t.ab, ["con", "sab", "car"]);
  assert.equal(P.limpiaLibro({ tipo: "trasfondo", n: "Malo", ab: ["con", "xyz"], sk: [] }), null);
  assert.equal(P.limpiaLibro({ tipo: "trasfondo", n: "Repe", ab: ["con", "con", "sab"], sk: ["Medicina"] }), null);
  assert.equal(P.limpiaLibro({ tipo: "trasfondo", n: "Repe", ab: ["con", "int", "sab"], sk: ["Medicina", "Medicina"] }), null);
  const e = P.limpiaLibro({ tipo: "especie", n: "Aasimar", v: 9, t: "Mediano", r: "Visión en la oscuridad" });
  assert.equal(e.v, 9);
  const d = P.limpiaLibro({ tipo: "dote", n: "Afortunado", cat: "origen", r: "Tiradas" });
  assert.equal(d.cat, "origen");
});

test("tus libros se suman a la SRD sin pisarla ni mutarla", () => {
  const L = [
    P.limpiaLibro({ tipo: "subclase", n: "Senda de prueba", clase: "Bárbaro", rasgos: [[3, "Rasgo uno"], [6, "Rasgo dos"]] }),
    P.limpiaLibro({ tipo: "dote", n: "Afortunado", cat: "origen", r: "Tiradas" }),
    P.limpiaLibro({ tipo: "dote", n: "Alerta", cat: "origen", r: "pisar" })
  ];
  assert.deepEqual(P.subclasesDe("Bárbaro", L), ["Senda del berserker", "Senda de prueba"]);
  assert.deepEqual(P.subclasesDe("Mago", L), ["Evocador"]);
  const dotes = P.todasDotes(L);
  assert.equal(dotes.filter((x) => x.n === "Alerta").length, 1);
  assert.ok(dotes.some((x) => x.n === "Afortunado" && x.propia));
  assert.equal(P.DOTES.some((x) => x.n === "Afortunado"), false);
  const r = P.rasgos("Bárbaro", 6, "Senda de prueba", L).map((x) => x.n);
  assert.ok(r.includes("Rasgo uno") && r.includes("Rasgo dos"));
});
