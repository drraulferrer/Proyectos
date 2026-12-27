/* La partida de práctica del jugador: contesta lo mismo que el servidor de la mesa, pero en el navegador y con un guion. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import "../hoja.js";
import "../turno.js";
import "../recursos.js";
import "../ejemplo.js";
import "../practica-guion.js";
import "../practica.js";
const P = globalThis.PRACTICA, T = globalThis.TURNO, R = globalThis.RECURSOS;
const lee = (f) => readFileSync(new URL("../" + f, import.meta.url), "utf8");
const html = lee("index.html");

const rec = { pg: [8, 8], esp: [[2, 2]], ras: [{ n: "Recuperación arcana", q: 1, max: 1, d: "l" }], moch: [{ n: "Antorcha", c: 2 }] };
const grupo = () => ["Tobías", "Sira"].map((n) => ({ name: n, info: "Mago", f: { n, ca: 12, pg: 8, atk: 3, dmg: "1d4+1", sk: [], bono: 2 }, rec }));

/* dado: valores de azar entre 0 y 1; el último se repite */
function juego(azar = [0.7]) {
  let t = 1000, i = 0;
  const m = P.motor({ grupo: grupo(), ahora: () => t, azar: () => azar[Math.min(i++, azar.length - 1)] });
  const pide = (v, r, b) => m.pide(v, "mesas/" + P.ID + r, b);
  return { m, pide, pasa: (ms = 20000) => { t += ms; return pide("GET", "/chat"); }, chat: () => pide("GET", "/chat"), tab: () => pide("GET", "/tablero?v=0").estado };
}
const falla = (f, n) => { try { f(); } catch (e) { assert.equal(e.status, n); assert.ok(e.message); return e.message; } assert.fail("tenía que rechazarlo"); };
function hastaCombate(j) {
  j.pide("POST", "/chat", { texto: "Alumbro la barca" }); j.pasa();
  j.pide("POST", "/pruebas/" + j.chat().pruebas[0].id, {}); j.pasa();
  j.pide("POST", "/tablero/jugadas", { tipo: "mover", tok: P.FIGURA, x: 14, y: 7 }); j.pasa();
}

test("los identificadores tienen la forma que exige la página", () => {
  assert.match(P.ID, /^[a-z0-9]{12}$/);
  assert.match(P.YO.id, /^[0-9a-f]{12}$/);
  assert.match(P.YO.token, /^j_[0-9a-f]{48}$/);
});

test("la dirección de la práctica recuerda de qué mesa viene y nunca abre una mesa", () => {
  assert.deepEqual(P.lee("?practica=1"), { de: "" });
  assert.deepEqual(P.lee("?practica=1&de=abc123abc123"), { de: "abc123abc123" });
  assert.deepEqual(P.lee("?practica=1&de=%22onerror"), { de: "" });
  assert.equal(P.lee("?m=abc123abc123"), null);
  assert.equal(P.lee("?practica=1&m=abc123abc123"), null);
  assert.equal(P.lee(""), null);
  assert.deepEqual(P.lee(new URL(P.enlace("https://x.es/", "abc123abc123")).search), { de: "abc123abc123" });
  assert.equal(P.enlace("https://x.es/", "<b>"), "https://x.es/?practica=1");
});

test("la invitación la ofrece hasta que alguien dice que ya conoce la app o la termina", () => {
  assert.equal(P.ofrece(null), true);
  assert.equal(P.ofrece("cualquiera"), true);
  assert.equal(P.ofrece("no"), false);
  assert.equal(P.ofrece("hecha"), false);
  assert.equal(P.ofrece("saltada"), false);
});

test("lo que se cuenta al máster distingue entre hacerla, saltársela y decir que ya se conoce la app", () => {
  assert.deepEqual(["hecha", "saltada", "no", null, "x"].map(P.codigo), [1, 2, 3, 0, 0]);
  [1, 2, 3].forEach((v) => assert.ok(P.dicho(v).length > 10));
  assert.equal(new Set([0, 1, 2, 3].map(P.dicho)).size, 4);
  assert.equal(P.dicho(undefined), P.dicho(0));
  assert.equal(P.dicho("<b>"), P.dicho(0));
  assert.equal(P.apunta(null, 0), "hecha");
  assert.equal(P.apunta(null, 2), "saltada");
  assert.equal(P.apunta("hecha", 2), "hecha", "repetirla saltando no borra que ya la hizo");
  assert.equal(P.apunta("saltada", 0), "hecha");
});

test("se recorre entera, paso a paso", () => {
  const j = juego();
  assert.equal(j.pide("GET", "").jugadores[0].pj, "Tobías");
  assert.equal(j.m.guia().n, 1);
  assert.equal(j.m.guia().tab, "chat");
  assert.ok(j.chat().mensajes.length >= 1);
  assert.equal(j.tab(), null, "el tablero no está hasta que hace falta");
  assert.deepEqual(j.chat().pruebas, []);

  j.pide("POST", "/chat", { texto: "Alumbro la barca" });
  assert.equal(j.m.guia().espera, true);
  j.pasa();
  assert.equal(j.m.guia().n, 2);
  const x = j.chat().pruebas[0];
  assert.equal(x.que, "Percepción");
  const r = j.pide("POST", "/pruebas/" + x.id, {});
  assert.equal(r.tot, r.d + x.m);
  assert.deepEqual(j.chat().pruebas, []);
  falla(() => j.pide("POST", "/pruebas/" + x.id, {}), 404);
  j.pasa();

  assert.equal(j.m.guia().n, 3);
  const yo = j.tab().tk.find((t) => t.n === "Tobías");
  assert.ok(yo.pj && j.tab().mv && yo.i === P.FIGURA);
  j.pide("POST", "/tablero/jugadas", { tipo: "mover", tok: P.FIGURA, x: 14, y: 7 });
  assert.equal(j.tab().tk.find((t) => t.i === P.FIGURA).x, 14);
  j.pasa();

  assert.equal(j.m.guia().n, 4);
  let cb = T.limpia(j.tab().cb);
  assert.equal(T.mio(cb, "Tobías").toca, true);
  assert.equal(cb.obj.length, 2);
  j.pide("POST", "/tablero/jugadas", { tipo: "ataque", obj: cb.obj[0].i });
  j.pasa();
  assert.equal(T.mio(T.limpia(j.tab().cb), "Tobías").danio, true);
  j.pide("POST", "/tablero/jugadas", { tipo: "danio" });
  j.pasa();

  assert.equal(j.m.guia().n, 5);
  assert.ok(j.pide("GET", "/recursos").r.pg[0] < 8, "le han mordido");
  assert.equal(T.limpia(j.tab().cb).obj.length, 1);
  j.pide("POST", "/recursos/usos", { n: "Poción de curación" });
  j.pasa();
  assert.equal(j.tab().cb, null);
  assert.equal(j.m.guia().n, 6);
  assert.equal(j.m.guia().boton, true);
  j.m.hecho(); j.pasa();
  assert.equal(j.m.guia().fin, true);
  assert.equal(j.m.guia().saltos, 0);
});

test("la poción cura sin pasar del máximo y se gasta; un conjuro gasta su espacio", () => {
  const a = juego(); hastaCombate(a); a.m.salta(); a.pasa();
  const antes = a.pide("GET", "/recursos").r, d = a.pide("POST", "/recursos/usos", { n: "Poción de curación" });
  assert.equal(d.rec.moch.find((o) => /Poción/.test(o.n)).c, antes.moch.find((o) => /Poción/.test(o.n)).c - 1);
  a.pasa();
  const r = a.pide("GET", "/recursos").r;
  assert.ok(r.pg[0] > antes.pg[0] && r.pg[0] <= r.pg[1]);
  const b = juego(); hastaCombate(b); b.m.salta(); b.pasa();
  assert.equal(b.pide("POST", "/recursos/usos", { k: "esp", nivel: 1, con: "Proyectil mágico" }).rec.esp[0][0], 1);
  assert.ok(b.chat().mensajes.some((m) => /lanza Proyectil mágico/.test(m.texto)));
  b.pasa();
  assert.equal(b.m.guia().n, 6);
  falla(() => b.pide("POST", "/recursos/usos", { n: "Vorpal" }), 409);
});

test("si el primer ataque falla se vuelve a tocar, y el segundo entra", () => {
  const j = juego([0]); hastaCombate(j);
  const obj = T.limpia(j.tab().cb).obj[0].i;
  j.pide("POST", "/tablero/jugadas", { tipo: "ataque", obj }); j.pasa();
  assert.equal(T.mio(T.limpia(j.tab().cb), "Tobías").toca, true);
  j.pide("POST", "/tablero/jugadas", { tipo: "ataque", obj }); j.pasa();
  assert.equal(T.mio(T.limpia(j.tab().cb), "Tobías").danio, true);
  falla(() => j.pide("POST", "/tablero/jugadas", { tipo: "ataque", obj }), 403);
});

test("saltar todos los pasos lleva al final sin quedarse atascado", () => {
  const j = juego();
  for (let i = 0; i < 20 && !j.m.guia().fin; i++) j.m.salta();
  assert.equal(j.m.guia().fin, true);
  assert.equal(j.m.guia().saltos, 6);
  assert.deepEqual(j.chat().pruebas, []);
  j.m.salta();
  assert.equal(j.m.guia().fin, true);
});

test("el chat numera sin huecos y «desde» da solo lo nuevo, como el servidor", () => {
  const j = juego(); hastaCombate(j);
  const d = j.chat(), ids = d.mensajes.map((m) => m.id);
  assert.deepEqual(ids, ids.map((_, i) => i + 1));
  assert.equal(d.total, ids.length);
  assert.equal(d.yo, P.YO.id);
  const n = j.pide("GET", "/chat?desde=" + (ids.length - 1));
  assert.equal(n.mensajes.length, 1);
  assert.equal(n.total, ids.length);
});

test("las tiradas del chat tienen el formato que lee la página", () => {
  const j = juego([0.5]);
  const ult = () => j.chat().mensajes.at(-1).texto;
  j.pide("POST", "/chat", { texto: "/roll 2d6+3" });
  assert.equal(ult(), "🎲 2d6+3: [4, 4] + 3 = 11");
  j.pide("POST", "/chat", { texto: "/roll 1d20-1", motivo: "Sigilo" });
  assert.equal(ult(), "🎲 Sigilo · 1d20-1: [11] − 1 = 10");
  j.pide("POST", "/chat", { tirada: { modo: "adv", k: 2 }, motivo: "Arcanos" });
  assert.equal(ult(), "🎲 Arcanos · d20 con ventaja: [11, 11] + 2 = 13");
  falla(() => j.pide("POST", "/chat", { texto: "/roll patata" }), 400);
  falla(() => j.pide("POST", "/chat", { texto: "/roll 999d6" }), 400);
  falla(() => j.pide("POST", "/chat", { texto: "  " }), 400);
  assert.equal(j.m.guia().n, 1, "una tirada suelta no cuenta como respuesta");
  j.pide("POST", "/chat", { texto: "🎲 1d20: [20] = 20" });
  assert.ok(!ult().startsWith("🎲"), "el dado queda reservado a las tiradas");
});

test("un texto que no toca en ese paso recibe una frase y no rompe el guion", () => {
  const j = juego();
  j.pide("POST", "/chat", { texto: "Alumbro la barca" }); j.pasa();
  const n = j.chat().total;
  j.pide("POST", "/chat", { texto: "¿Y si me voy a casa?" }); j.pasa();
  assert.equal(j.chat().total, n + 2);
  assert.equal(j.m.guia().n, 2);
});

test("solo se mueve la figura propia, a una casilla con suelo y libre", () => {
  const j = juego(); hastaCombate(j);
  const mueve = (tok, x, y) => () => j.pide("POST", "/tablero/jugadas", { tipo: "mover", tok, x, y });
  const otra = j.tab().tk.find((t) => t.i !== P.FIGURA);
  falla(mueve(otra.i, 12, 7), 403);
  falla(mueve(P.FIGURA, 23, 15), 409);
  falla(mueve(P.FIGURA, 0, 1), 409);
  falla(mueve(P.FIGURA, 99, 1), 409);
  falla(mueve(P.FIGURA, 1.5, "a"), 409);
  falla(mueve(P.FIGURA, otra.x, otra.y), 409);
});

test("el tablero solo se vuelve a mandar cuando cambia", () => {
  const j = juego(); hastaCombate(j);
  const d = j.pide("GET", "/tablero?v=0");
  assert.deepEqual(j.pide("GET", "/tablero?v=" + d.v), { igual: true, v: d.v });
  assert.ok(existsSync(new URL("../" + d.estado.u, import.meta.url)));
});

test("las notas se guardan en la práctica y lo demás se rechaza con una explicación", () => {
  const j = juego();
  const n = j.pide("POST", "/notas", { x: "La barca volvió sola" });
  assert.ok(n);
  const L = j.pide("GET", "/notas").notas;
  assert.equal(R.nota(L[0]).x, "La barca volvió sola");
  j.pide("DELETE", "/notas/" + L[0].id);
  assert.equal(j.pide("GET", "/notas").notas.length, 0);
  assert.match(falla(() => j.pide("POST", "/pase", {}), 409), /práctica/);
  assert.match(falla(() => j.pide("PUT", "/avisos", {}), 409), /práctica/);
});

test("lo que devuelve son copias: cambiarlo no toca la partida", () => {
  const j = juego();
  j.chat().mensajes.length = 0; j.pide("GET", "/recursos").r.moch.length = 0;
  assert.ok(j.chat().mensajes.length && j.pide("GET", "/recursos").r.moch.length);
});

test("la página desvía a la práctica antes de tocar la red y con su propia clave", () => {
  const api = html.slice(html.indexOf("function psApi("), html.indexOf("function psApi(") + 300);
  assert.match(api, /^function psApi\(m,path,body,tk\)\{if\(PRAC\)return pracPide\(/);
  assert.match(html, /LS=PRAC\?PRACTICA\.CLAVE:PRU\?/);
  assert.match(html, /<script src="practica-guion\.js\?v=\d+"><\/script><script src="practica\.js\?v=\d+"><\/script>/);
  assert.match(lee("manual.html"), /practica=1/);
  assert.ok(!/fetch|localStorage|XMLHttp/.test(lee("practica.js") + lee("practica-guion.js")), "el motor no llama a nadie ni guarda nada");
});

test("al soltar sin haber dibujado no se repinta el mapa: con ratón se perdía el clic sobre la figura", () => {
  const i = html.indexOf("function up(){var k=TB.stroke"), cuerpo = html.slice(i, html.indexOf("sv.addEventListener(\"pointerup\"", i));
  let pintado = 0;
  const TB = { stroke: null }, up = new Function("TB", "tbDraw", cuerpo + ";return up")(TB, () => pintado++);
  up();
  assert.equal(pintado, 0);
  TB.stroke = { p: [1, 1] }; up();
  assert.equal(pintado, 1, "un trazo sin longitud sí se borra de la pantalla");
});
