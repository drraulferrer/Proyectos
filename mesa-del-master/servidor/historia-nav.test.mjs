import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import "../historia-nav.js";

const N = globalThis.HISTNAV;

test("todas las listas de la historia están a la vista en un solo menú", () => {
  assert.deepEqual(N.MENU.map((x) => x[1]), ["Resumen", "Capítulos", "Lugares", "PNJ", "Criaturas", "Objetos", "Misiones", "Diario"]);
  for (const [id] of N.MENU) assert.equal(N.menu(id), id, "cada entrada abre su propia página");
});

test("Sesión 0, datos y revisión cuelgan del Resumen", () => {
  for (const id of ["s0", "edit", "rev"]) {
    assert.equal(N.menu(id), "res");
    assert.ok(N.TITULO[id], id);
  }
});

test("el menú cuenta lo que hay en cada lista y aguanta historias incompletas", () => {
  const s = { chapters: [1, 2, 3], places: [1], npcs: [], mons: [1, 2], items: [1], quests: [1, 2] };
  assert.deepEqual(N.cuentas(s), { esc: 3, lug: 1, npc: 0, mon: 2, obj: 1, mis: 2 });
  assert.deepEqual(N.cuentas(null), { esc: 0, lug: 0, npc: 0, mon: 0, obj: 0, mis: 0 });
});

test("la preparación de una historia vacía empieza por contar de qué va", () => {
  const p = N.preparacion({});
  assert.deepEqual(p.pasos.map((x) => x.k), ["desc", "grupo", "cap", "lug", "s0"]);
  assert.equal(p.hechos, 0);
  assert.equal(p.sigue, "desc");
});

test("la preparación señala el primer paso sin hacer, no el último", () => {
  const p = N.preparacion({ desc: "Un faro", personajes: ["Brenna"], capitulos: 0, lugares: 2, conMapa: 1, intro: true, limites: true });
  assert.equal(p.hechos, 4);
  assert.equal(p.sigue, "cap");
  assert.match(p.pasos.find((x) => x.k === "lug").x, /2 lugares, 1 sin mapa/);
});

test("la sesión 0 no está lista sin límites, y los mapas no impiden jugar", () => {
  const d = { desc: "x", personajes: ["A"], capitulos: 1, lugares: 1, conMapa: 0, intro: true, limites: false };
  assert.equal(N.preparacion(d).sigue, "s0");
  const p = N.preparacion({ ...d, limites: true });
  assert.equal(p.sigue, "");
  assert.equal(p.hechos, p.pasos.length);
});

test("los nombres de las pestañas antiguas llevan a una página que existe", () => {
  const viejos = { que: "res", all: "res", rep: "npc", cap: "esc", pnj: "npc", mis: "mis", cri: "mon", not: "dia", coh: "rev" };
  for (const [v, p] of Object.entries(viejos)) assert.equal(N.pagina(v), p, v);
  for (const raro of ["", null, undefined, "constructor", "__proto__", "nada"]) assert.equal(N.pagina(raro), "res");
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

test("el aviso +18 solo sale en Resumen: en Capítulos, lo primero bajo el menú es el mapa de capítulos", () => {
  const h = readFileSync(new URL("../index.html", import.meta.url), "utf8");
  const f = h.slice(h.indexOf('var old=$("#sd-18")'), h.indexOf('var old=$("#sd-18")') + 1600);
  assert.match(f, /dataset\.sdt="res"/);
  assert.match(f, /classList\.toggle\("sdt-off",sdTab!=="res"\)/);
});

test("al generar una historia, lo que casi nadie cambia va plegado y los límites siguen a la vista", () => {
  const h = readFileSync(new URL("../index.html", import.meta.url), "utf8");
  const g = h.slice(h.indexOf('<details class="card dm" id="gen">'), h.indexOf('<details class="card dm" id="mu">'));
  const mas = g.slice(g.indexOf('id="gen-mas"'), g.indexOf("</details>", g.indexOf('id="gen-mas"')));
  for (const id of ["gen-pace", "gen-vel", "gen-foes", "gen-world", "gen-ori", "gen-man"]) assert.ok(mas.includes(`id="${id}"`), id);
  for (const id of ["gen-idea", "gen-tone", "gen-len", "gen-lvl", "gen-lim", "gen-go"]) assert.ok(g.includes(`id="${id}"`) && !mas.includes(`id="${id}"`), id);
  assert.ok(g.indexOf('id="gen-idea"') < g.indexOf('id="gen-tone"'), "la idea va lo primero");
});

test("cambiar de página en la historia deja huella para el botón Atrás", () => {
  const h = readFileSync(new URL("../index.html", import.meta.url), "utf8");
  assert.match(h, /history\.pushState\(\{sdt:/);
  assert.match(h, /addEventListener\("popstate"/);
});
