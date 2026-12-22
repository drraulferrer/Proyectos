import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import "../historia-nav.js";

const N = globalThis.HISTNAV;

test("el menú de la historia tiene cuatro entradas y las fichas, cuatro listas", () => {
  assert.deepEqual(N.MENU.map((x) => x[1]), ["Resumen", "Escenas", "Fichas", "Diario"]);
  assert.deepEqual(N.FICHAS.map((x) => x[1]), ["PNJ", "Criaturas", "Objetos", "Misiones"]);
});

test("Escenas se abre por capítulos y guarda aparte todos los lugares", () => {
  assert.deepEqual(N.sub("esc").map((x) => x[1]), ["Capítulos", "Lugares y mapas"]);
  assert.deepEqual(N.sub("fic"), N.FICHAS);
  assert.deepEqual(N.sub("res"), []);
  assert.equal(N.menu("lug"), "esc");
  assert.equal(N.alPulsar("esc", "lug"), "esc");
});

test("cada página sabe bajo qué entrada del menú está", () => {
  assert.equal(N.menu("res"), "res");
  assert.equal(N.menu("s0"), "res");
  assert.equal(N.menu("edit"), "res");
  assert.equal(N.menu("rev"), "res");
  assert.equal(N.menu("mon"), "fic");
  assert.equal(N.menu("dia"), "dia");
});

test("los nombres de las pestañas antiguas llevan a una página que existe", () => {
  const viejos = { que: "res", all: "res", rep: "npc", cap: "esc", pnj: "npc", mis: "mis", cri: "mon", not: "dia", coh: "rev" };
  for (const [v, p] of Object.entries(viejos)) assert.equal(N.pagina(v), p, v);
  for (const raro of ["", null, undefined, "constructor", "__proto__", "nada"]) assert.equal(N.pagina(raro), "res");
});

test("pulsar Fichas vuelve a la última lista vista", () => {
  assert.equal(N.alPulsar("fic", "obj"), "obj");
  assert.equal(N.alPulsar("fic", "esc"), "npc");
  assert.equal(N.alPulsar("dia", "obj"), "dia");
});

test("lo que falta sale por gravedad y con un tope", () => {
  const I = [{ l: "info", t: "c" }, { l: "err", t: "a" }, { l: "warn", t: "b" }, { l: "info", t: "d" }];
  const r = N.faltan(I, 3);
  assert.deepEqual(r.lista.map((x) => x.t), ["a", "b", "c"]);
  assert.equal(r.total, 4);
  assert.deepEqual(I.map((x) => x.t), ["c", "a", "b", "d"], "no cambia la lista original");
  assert.deepEqual(N.faltan(null, 3), { lista: [], total: 0 });
});

test("todo bloque de la historia está en una página y ningún atajo escribe la pestaña a mano", () => {
  const h = readFileSync(new URL("../index.html", import.meta.url), "utf8");
  const ids = Object.values(N.BLOQUES).flat();
  assert.equal(new Set(ids).size, ids.length, "un bloque no puede estar en dos páginas");
  for (const id of ids) assert.ok(h.includes(`id="${id}"`) || h.includes(`id="${id}`) || id === "sd-reg" || h.includes(`"${id}"`), id);
  const a_mano = h.match(/sdTab="(?!res")[a-z0-9]+"/g) || [];
  assert.deepEqual(a_mano, []);
});

test("resumir y borrar lo narrado están en el Diario de la historia, no en el Máster IA", () => {
  assert.ok(N.BLOQUES.dia.includes("sd-narr"));
  const h = readFileSync(new URL("../index.html", import.meta.url), "utf8");
  const ficha = h.slice(h.indexOf('id="sd-narr"'));
  for (const id of ["ia-sum", "ia-clear"]) assert.ok(ficha.slice(0, 900).includes(`id="${id}"`), id);
});

test("ninguna tarjeta de la historia se queda sin página: saldría en todas, encima de lo demás", () => {
  const h = readFileSync(new URL("../index.html", import.meta.url), "utf8");
  const sd = h.slice(h.indexOf('<div class="grid2">', h.indexOf('id="sd-zero"')), h.indexOf("</section>", h.indexOf('id="sd-zero"')));
  const T = sd.split(/\n {10}(?=<(?:div|details) class="card)/).slice(1);
  assert.ok(T.length > 15, "se han encontrado las tarjetas");
  const ids = Object.values(N.BLOQUES).flat();
  for (const t of T) {
    // la única sin nombre propio es «Registrar sesión», que lo recibe al arrancar (sd-reg)
    const suya = [...t.matchAll(/id="(sd-[a-z-]+)"/g)].map((m) => m[1]);
    assert.ok(!suya.length || suya.some((x) => ids.includes(x)), "sin página: " + t.slice(0, 90));
  }
});

test("los vínculos van dentro de «El conflicto», y las enfermedades y posturas, plegadas en «Capítulos»", () => {
  const h = readFileSync(new URL("../index.html", import.meta.url), "utf8");
  const tarjeta = (id) => { const i = h.indexOf(`id="${id}"`); return h.slice(h.lastIndexOf('<div class="card', i), i); };
  assert.ok(tarjeta("sd-grupo").includes('id="sd-trama"'));
  assert.ok(tarjeta("sd-pic").includes('id="sd-chaps"'));
  assert.match(h, /<details class="ops dm" id="sd-pic"/);
  assert.match(h, /<details class="pic dm ops" data-ops="pic-/);
});

test("el aviso +18 solo sale en Resumen: en Escenas, lo primero bajo el menú es el mapa de capítulos", () => {
  const h = readFileSync(new URL("../index.html", import.meta.url), "utf8");
  const f = h.slice(h.indexOf('var old=$("#sd-18")'), h.indexOf('var old=$("#sd-18")') + 1600);
  assert.match(f, /dataset\.sdt="res"/);
  assert.match(f, /classList\.toggle\("sdt-off",sdTab!=="res"\)/);
});
