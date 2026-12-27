/* «Probar como jugador»: la copia no toca la partida, y el resumen dice lo que un jugador echa en falta. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import "../prueba.js";
const P = globalThis.PRUEBA;
const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");

const estado = () => ({
  rev: "r", storyId: "a", mapId: "m9", notes: "secreto", activity: [{ t: 1 }], manuales: [], fig3: { x: 1 },
  stories: [
    { id: "a", title: "Uno", live: { t0: 1 }, log: [{ r: "u", x: "hola" }], escAtras: [1], sessions: [{ n: 1 }], mapId: "m9",
      chapters: [{ id: "c0", title: "A", st: "hecho", map: "m1" }, { id: "c1", title: "B", st: "curso", map: "m2" }, { id: "c2", title: "C", st: "pend" }],
      places: [{ id: "p1", title: "Muelle", map: "m1", read: "Niebla", enc: [{ n: "Rata", q: 2 }], encT: 5 }, { id: "p2", title: "Faro", map: "m2" }, { id: "p3", title: "Cripta" }], npcs: [{ id: "n1", name: "Ana" }] },
    { id: "b", title: "Dos", chapters: [], places: [], npcs: [] }],
  party: [{ id: "x", name: "Bren", story: "a", hp: 1, max: 12, used: [2, 0], feat: { furia: 1 }, hdUsed: 1 }, { id: "y", story: "b", hp: 3, max: 9 }],
  maps: [{ id: "m1", story: "a", src: { t: "idb" }, tokens: [{ id: "t1", ref: "x" }, { id: "t2", ref: "npc:n1" }, { id: "t3", ref: null, name: "Barril" }, { id: "t4", ref: "enemigo" }] }, { id: "m2", tokens: [] }, { id: "m7", story: "b", tokens: [] }],
  combat: { round: 3, turnId: "z", list: [{ id: "z" }] },
  ia: { mode: "copiloto", premise: "p", summary: "resumen", log: [{ r: "u", x: "hola" }], old: [1], sid: "a" },
});

test("la copia lleva solo esa historia, su grupo y sus mapas, y no cambia el original", () => {
  const S = estado(), antes = JSON.stringify(S), o = P.copia(S, "a", { cap: 1, grupo: ["x"] });
  assert.equal(JSON.stringify(S), antes);
  assert.deepEqual(o.stories.map((s) => s.id), ["a"]);
  assert.deepEqual(o.party.map((p) => p.id), ["x"]);
  assert.deepEqual(o.maps.map((m) => m.id), ["m1", "m2"]);
  assert.equal(o.storyId, "a");
  assert.equal(o.notes, "");
  assert.deepEqual(o.activity, []);
  o.stories[0].places[0].title = "otro";
  assert.equal(S.stories[0].places[0].title, "Muelle");
});

test("empieza descansada, sin combate ni conversación, en el capítulo elegido", () => {
  const o = P.copia(estado(), "a", { cap: 1, grupo: ["x"] }), s = o.stories[0];
  assert.deepEqual(s.chapters.map((c) => c.st), ["hecho", "curso", "pend"]);
  assert.equal(o.party[0].hp, 12);
  assert.ok(!o.party[0].used.some(Boolean) && !Object.keys(o.party[0].feat).length && o.party[0].hdUsed === 0);
  assert.deepEqual(o.combat, { round: 0, turnId: null, list: [], auto: true });
  assert.ok(!s.live && !s.log && !s.escAtras && !s.places[0].encT);
  assert.deepEqual(o.ia.log, []);
  assert.equal(o.ia.sid, "a");
  assert.equal(P.copia(Object.assign(estado(), { ia: { mode: "auto", log: [] } }), "a", {}).ia.mode, "copiloto", "la IA no gasta sin que se pida");
  assert.equal(o.mapId, "m2");
  assert.deepEqual(o.maps[0].tokens.map((t) => t.id), ["t2", "t3"], "fuera el grupo y los enemigos de un combate viejo");
  assert.equal(s.sessions.length, 1);
});

test("desde el primer capítulo no arrastra sesiones ni resumen, y un capítulo que no existe es el primero", () => {
  const o = P.copia(estado(), "a", { cap: 0, grupo: ["x"] });
  assert.deepEqual(o.stories[0].sessions, []);
  assert.equal(o.ia.summary, "");
  assert.equal(o.mapId, "m1");
  assert.deepEqual(P.copia(estado(), "a", { cap: 9 }).stories[0].chapters.map((c) => c.st), ["curso", "pend", "pend"]);
  assert.equal(P.copia(estado(), "nada", {}), null);
});

test("sin personajes usa el grupo prestado", () => {
  const o = P.copia(estado(), "a", { cap: 0, grupo: [], prestado: [{ id: "e", name: "Eva", hp: 8, max: 8 }] });
  assert.deepEqual(o.party.map((p) => [p.id, p.story]), [["e", "a"]]);
});

test("apunta cada escena una vez, con lo que falta, y el final de su combate", () => {
  let r = P.nuevo("a", "Uno", 100);
  const s = estado().stories[0], mapas = estado().maps;
  r = P.escena(r, { k: "p", o: s.places[0] }, mapas, []);
  r = P.combate(r, { over: "win", round: 4 }, [{ hp: 0 }, { hp: 5 }]);
  r = P.escena(r, { k: "p", o: s.places[0] }, mapas, []);
  assert.equal(r.esc.length, 1);
  r = P.escena(r, { k: "p", o: s.places[1] }, mapas, ["Hidra"]);
  assert.deepEqual(r.esc[0], { id: "p1", t: "Muelle", falta: [], cb: { g: true, r: 4, c: 1 } });
  assert.deepEqual(r.esc[1].falta, ["texto", "mapa", "criaturas"]);
  assert.equal(P.combate(r, { over: null, round: 1 }, []), r);
});

test("el resumen es texto para guardar en las notas", () => {
  const s = estado().stories[0];
  let r = P.nuevo("a", "Uno", 100);
  r = P.escena(r, { k: "p", o: s.places[0] }, estado().maps, []);
  r = P.combate(r, { over: "lose", round: 1 }, [{ hp: 0 }]);
  r = P.nota(r, "  No se entiende quién llama  ");
  r = P.nota(r, "   ");
  r = P.escena(r, { k: "p", o: s.places[2] }, estado().maps, []);
  assert.equal(P.resumen(r, s.places), [
    "Muelle: el grupo cae en 1 ronda.",
    "Cripta: falta el texto para leer y el mapa.",
    "Sin visitar: Faro.",
    "",
    "Notas:",
    "Muelle: No se entiende quién llama",
  ].join("\n"));
  assert.equal(r.notas.length, 1);
});

test("lee el apunte guardado sin fiarse de su forma", () => {
  assert.equal(P.lee("{"), null);
  assert.equal(P.lee(null), null);
  assert.equal(P.lee('{"esc":[]}'), null);
  assert.deepEqual(P.lee('{"sid":"a","esc":[null,{"id":"p","t":"X"}],"notas":[{"x":"y"},3]}'), { sid: "a", t: "", t0: 0, esc: [{ id: "p", t: "X", falta: [] }], notas: [{ e: "", x: "y" }] });
});

test("en la prueba nada se guarda con las claves de la partida", () => {
  assert.match(html, /LS=PRU\?PRUEBA\.CLAVE:"mesa-master-v1"/);
  for (const f of ["idbPut", "idbDel"]) assert.match(html, new RegExp("function " + f + "\\([^)]*\\)\\{if\\(PRU\\)"), f + " escribiría en las imágenes de verdad");
});
