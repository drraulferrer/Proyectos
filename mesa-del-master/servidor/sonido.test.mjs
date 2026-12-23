import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import "../sonido.js";

const S = globalThis.SONIDO;
const lee = (f) => fs.readFileSync(new URL("../" + f, import.meta.url), "utf8");
const html = lee("index.html");

test("cada sonido del catálogo existe, está en los créditos y no sobra ninguno", () => {
  const usados = new Set(S.archivos());
  const hay = fs.readdirSync(new URL("../snd/", import.meta.url)).filter((f) => /\.(mp3|m4a)$/.test(f));
  for (const f of usados) assert.ok(hay.includes(f), "falta " + f);
  for (const f of hay) assert.ok(usados.has(f), "sobra " + f);
  const cred = lee("snd/CREDITOS.md");
  for (const f of hay) {
    const n = f.replace(/\.\w+$/, ""), raiz = n.replace(/\d+$/, "");
    assert.ok(cred.includes(n) || cred.includes(raiz), "sin crédito: " + f);
  }
});

test("los diez ambientes de antes siguen y hay al menos diez más", () => {
  for (const k of ["lluvia", "tormenta", "mazmorra", "bosque", "taberna", "hoguera", "viento", "puerto", "misterio", "combate"]) {
    assert.ok(S.AMBIENTES[k], k);
    assert.equal(S.AMBIENTES[k].capas[0].f, "amb-" + k + ".mp3");
  }
  for (const k of ["cripta", "pantano", "mercado", "castillo", "barco", "desierto"]) assert.ok(S.AMBIENTES[k], k);
  assert.ok(Object.keys(S.AMBIENTES).length >= 20);
});

test("cada capa es un fondo continuo o un sonido suelto con su frecuencia", () => {
  for (const [k, a] of Object.entries(S.AMBIENTES)) {
    assert.ok(k === "silencio" || a.capas.length >= 2, k + " tiene una sola capa");
    assert.equal(new Set(a.capas.map((c) => c.id)).size, a.capas.length);
    for (const c of a.capas) {
      assert.ok(c.v > 0 && c.v <= 1, k + "/" + c.id);
      assert.notEqual(!!c.f, !!c.s, k + "/" + c.id);
      if (c.s) { assert.ok(S.EFECTOS[c.s], c.s); assert.ok(c.cada >= 3); }
    }
  }
});

test("el tablero de efectos agrupa los botones y cada uno tiene nombre", () => {
  assert.deepEqual(S.GRUPOS.map((g) => g.n), ["Combate", "Puertas y trampas", "Magia", "Criaturas", "Taberna y ciudad"]);
  for (const g of S.GRUPOS) assert.ok(S.delGrupo(g.id).length >= 6, g.n);
  for (const e of S.delGrupo("combate")) assert.ok(e.n && e.id);
  assert.ok(!S.GRUPOS.some((g) => S.delGrupo(g.id).some((e) => e.id === "dado")), "los dados no son un botón");
});

test("el ambiente de un lugar sale de su nombre y, si no, de su descripción", () => {
  const casos = { "Posada del vado": "taberna", "Cripta de los reyes": "cripta", "Cueva del oso": "cueva", "La mina": "mazmorra", "Pantano negro": "pantano", "Mercado de Oreval": "mercado",
    "Castillo de Hierro": "castillo", "Cubierta del barco": "barco", "Puerto viejo": "puerto", "Las dunas": "desierto", "Bosque alto": "bosque", "Orilla del río": "rio", "Templo de Selune": "templo" };
  for (const [t, a] of Object.entries(casos)) assert.equal(S.porLugar(t), a, t);
  assert.equal(S.porLugar("Casa del herrero", "junto al puerto"), "puerto");
  assert.equal(S.porLugar("Posada", "en pleno bosque"), "taberna", "manda el nombre");
  assert.equal(S.porLugar("Valdemar"), "");
  assert.equal(S.porLugar(null, undefined), "");
});

test("lo guardado en un lugar se limpia", () => {
  assert.deepEqual(S.deLugar({ a: "cripta", m: "tinieblas", fx: ["puerta", "noexiste", "puerta", "trampa"] }), { a: "cripta", m: "tinieblas", fx: ["puerta", "trampa"] });
  assert.deepEqual(S.deLugar({ a: "__proto__", m: "constructor", fx: "x" }), { a: "", m: "", fx: [] });
  assert.equal(S.deLugar({ m: "-" }).m, "-", "sin música es una elección");
  assert.equal(S.deLugar({ m: "mio:ab12" }).m, "mio:ab12");
  assert.equal(S.deLugar({ m: "mio:<b>" }).m, "");
  assert.deepEqual(S.deLugar(null), { a: "", m: "", fx: [] });
  assert.equal(S.deLugar({ fx: Object.keys(S.EFECTOS) }).fx.length, 12);
});

test("los ajustes de las capas solo aceptan capas que existen y valores en su margen", () => {
  assert.deepEqual(S.ajustes("taberna", { base: [9, 1], vajilla: [0.5, 2], otra: [1, 1], x: 3 }), { base: [2, 1], vajilla: [0.5, 2] });
  assert.deepEqual(S.ajustes("nada", { base: [1, 1] }), {});
  const c = S.capas("taberna", { base: [0.5, 1], vajilla: [1, 0] });
  assert.equal(c.find((x) => x.id === "base").v, S.AMBIENTES.taberna.capas[0].v * 0.5);
  assert.equal(c.find((x) => x.id === "vajilla"), undefined, "con frecuencia cero la capa no suena");
  const mucho = S.capas("taberna", { vajilla: [1, 2] }).find((x) => x.id === "vajilla");
  assert.equal(mucho.cada, S.AMBIENTES.taberna.capas.find((x) => x.id === "vajilla").cada / 2);
});

test("lo que se manda a los jugadores no lleva los audios del máster", () => {
  assert.deepEqual(S.publico({ a: "bosque", c: { base: [1.5, 1] }, m: "viaje" }), { a: "bosque", c: { base: [1.5, 1] }, m: "viaje", mio: false });
  assert.deepEqual(S.publico({ a: "bosque", m: "mio:ab12" }), { a: "bosque", c: {}, m: "", mio: true });
  assert.deepEqual(S.publico({ a: "<img>", m: 4, z: 1 }), { a: "silencio", c: {}, m: "", mio: false });
  assert.deepEqual(S.publico(null), { a: "silencio", c: {}, m: "", mio: false });
});

test("lo que oye el jugador se dice con palabras", () => {
  assert.equal(S.frase({ a: "taberna", m: "fiesta" }), "Taberna y la música «Banquete»");
  assert.equal(S.frase({ a: "bosque", m: "" }), "Bosque");
  assert.equal(S.frase({ a: "silencio", m: "viaje" }), "La música «De viaje»");
  assert.equal(S.frase({ a: "silencio", m: "" }), "");
});

test("la IA puede pedir ambiente y música con los nombres del catálogo", () => {
  assert.deepEqual(S.pedido("Entráis. [AMBIENTE: Cripta] [MÚSICA: tinieblas]"), { a: "cripta", m: "tinieblas" });
  assert.deepEqual(S.pedido("[AMBIENTE: discoteca] [MUSICA: silencio]"), { a: "", m: "-" });
  assert.deepEqual(S.pedido("nada"), { a: "", m: "" });
  assert.match(S.encargo(), /\[AMBIENTE: nombre\]/);
  for (const k of Object.keys(S.AMBIENTES)) assert.ok(S.encargo().includes(k), k);
});

test("la página carga el catálogo y el motor, y usa el encargo del catálogo", () => {
  assert.ok(/<script src="sonido\.js\?v=\d+"><\/script><script src="altavoz\.js\?v=\d+"><\/script>/.test(html));
  assert.ok(html.includes("SON.encargo()"));
  assert.ok(/replace\(\/\\\[\(MAPA\|COMBATE\|COLOCAR\|MOVER\|AMBIENTE\|M\[UÚ\]SICA/.test(html));
});

test("el panel de sonido enseña capas, música, efectos, lugar y audios propios", () => {
  const h = S.panel({ a: "taberna", c: {}, m: "", lugar: { id: "p1", n: "La <posada>", son: { a: "", m: "", fx: ["puerta"] } }, mios: [{ id: "ab", n: "Mi <tema>", t: "m" }, { id: "cd", n: "Gong", t: "e" }], vol: { a: 0.5, m: 0.5, e: 0.5 }, sitio: true });
  for (const x of ["Ambiente", "Música", "Efectos", "Tus audios", "Parar todo", 'data-son-fx="puerta"', 'data-son-fx="mio:cd"', "La &lt;posada&gt;", "Mi &lt;tema&gt;", 'value="mio:ab"']) assert.ok(h.includes(x), x);
  assert.ok(!h.includes("<posada>") && !h.includes("<tema>"));
  assert.ok(!S.panel({ a: "silencio", vol: {}, lugar: null, mios: [] }).includes("Al entrar en"));
});

test("«Ver los vínculos» lleva a los vínculos y «Personajes en esta historia» solo sale en Resumen", () => {
  assert.ok(html.includes('["vinc","Ver los vínculos"]'));
  assert.ok(/if\(a==="vinc"\)\{sdIr\("res"\);/.test(html));
  assert.ok(html.includes('id="sd-cast" data-sdt="res"'));
});

test("el panel del máster habla con el servidor por el puente apNet, porque sjMesa y psApi viven en otro ámbito", () => {
  const a = html.indexOf("/* ---- sonido: ambiente por capas"), b = html.indexOf("function sonCapas()", a);
  assert.ok(a > 0 && b > a);
  assert.deepEqual(html.slice(a, b).match(/\b(sjMesa|psApi)\(/g), null);
});

test("un efecto del tablero viaja con su antigüedad y el servidor lo pasa a su reloj", () => {
  const L = S.fxPon([{ k: "espadas", n: 1000, hace: 300 }, { k: "no-existe", n: 2, hace: 0 }, { k: "mio:abc", n: 3, hace: 0 }, { k: "gong", n: -1, hace: 0 }, "x"], 50000);
  assert.deepEqual(L, [{ k: "espadas", n: 1000, t: 49700 }]);
  assert.deepEqual(S.fxPon(null, 1), []);
  assert.equal(S.fxPon([{ k: "gong", n: 5, hace: 999999 }], 50000)[0].t, 50000 - S.FX_VIDA, "la antigüedad no pasa de la vida de un efecto");
  const muchos = Array.from({ length: 20 }, (_, i) => ({ k: "gong", n: i + 1, hace: 0 }));
  assert.equal(S.fxPon(muchos, 1).length, S.FX_MAX);
  assert.equal(S.fxPon(muchos, 1).pop().n, 20, "se quedan los últimos");
});

test("el jugador solo recibe los efectos recientes", () => {
  const guardado = [{ k: "espadas", n: 10, t: 100000 }, { k: "gong", n: 11, t: 100000 - S.FX_VIDA - 1 }, { k: "trueno", n: 12, t: 100500 }, { k: "raro", n: 13, t: 100500 }];
  assert.deepEqual(S.fxVe(guardado, 101000), [{ k: "espadas", n: 10, hace: 1000 }, { k: "trueno", n: 12, hace: 500 }]);
  assert.deepEqual(S.fxVe(guardado, 100000 + S.FX_VIDA + 600), []);
  assert.deepEqual(S.fxVe("x", 1), []);
});

test("el móvil toca cada efecto una vez y en el orden en que se pulsaron", () => {
  const r = S.fxNuevos([{ k: "trueno", n: 12, hace: 500 }, { k: "espadas", n: 10, hace: 2500 }, { k: "gong", n: 9, hace: 3000 }], 9);
  assert.deepEqual(r, { visto: 12, lista: [{ k: "espadas", espera: 0 }, { k: "trueno", espera: 2000 }] });
  assert.deepEqual(S.fxNuevos([{ k: "trueno", n: 12, hace: 500 }], 12), { visto: 12, lista: [] });
  assert.deepEqual(S.fxNuevos(undefined, 7), { visto: 7, lista: [] });
  const lejos = S.fxNuevos([{ k: "gong", n: 2, hace: 0 }, { k: "espadas", n: 1, hace: 11000 }], 0);
  assert.equal(lejos.lista[1].espera, 3000, "nunca se espera más de tres segundos");
});

test("la página manda los efectos del tablero y la del jugador los toca", () => {
  assert.match(html, /function sonFx\(/);
  assert.match(html, /SON\.fxNuevos\(/);
  assert.match(html, /PSN\.fx=-1;/, "al activar el sonido, lo ya pulsado no se toca");
  assert.match(html, /if\(!prim\)F\.lista\.forEach/);
  assert.match(S.panel({ a: "silencio", m: "", vol: { a: 0.5, m: 0.5, e: 0.5 }, mios: [], sitio: true }), /efectos del tablero/);
});
