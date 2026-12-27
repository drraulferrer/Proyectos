/* La partida de práctica del jugador: contesta lo mismo que el servidor de la mesa, pero en el navegador y con un guion. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import "../hoja.js";
import "../turno.js";
import "../recursos.js";
import "../ejemplo.js";
import "../acciones.js";
import "../practica-guion.js";
import "../practica.js";
const A = globalThis.ACCIONES, G = globalThis.PRACTICAG, P = globalThis.PRACTICA, T = globalThis.TURNO, R = globalThis.RECURSOS;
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
const mueve = (j, x, y, tok = P.FIGURA) => j.pide("POST", "/tablero/jugadas", { tipo: "mover", tok, x, y });
const ataca = (j) => j.pide("POST", "/tablero/jugadas", { tipo: "ataque", obj: T.limpia(j.tab().cb).obj[0].i });
const di = (j, k, n) => { j.pide("POST", "/chat", { texto: A.aviso(k, n) }); j.pasa(); return j.chat().mensajes.filter((m) => m.de === "dm").map((m) => m.texto); };
const mio = (j) => T.mio(T.limpia(j.tab().cb), "Tobías");
const pocion = (j) => j.pide("POST", "/recursos/usos", { n: "Poción de curación" });
function hastaTurno(j) {
  j.pide("POST", "/chat", { texto: "Alumbro la barca" }); j.pasa();
  j.pide("POST", "/pruebas/" + j.chat().pruebas[0].id, {}); j.pasa();
}
function hastaCombate(j) { hastaTurno(j); mueve(j, 14, 7); j.pasa(); }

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

  // su turno empieza con el mordisco ya recibido y se juega en orden: moverse, acción y acción adicional
  assert.equal(j.m.guia().n, 3);
  assert.ok(j.pide("GET", "/recursos").r.pg[0] < 8, "le han mordido");
  assert.equal(mio(j).toca, true);
  j.tab().tk.filter((t) => t.k === "mon").forEach((t) => assert.ok(G.pisable(t.x, t.y) && t.x <= 13, "la rata se ve en el móvil sin arrastrar el mapa"));
  const yo = j.tab().tk.find((t) => t.n === "Tobías");
  assert.ok(yo.pj && j.tab().mv && yo.i === P.FIGURA);
  mueve(j, 14, 7);
  assert.equal(j.tab().tk.find((t) => t.i === P.FIGURA).x, 14);
  j.pasa();

  assert.equal(j.m.guia().n, 4);
  assert.equal(T.limpia(j.tab().cb).obj.length, 2);
  ataca(j); j.pasa();
  assert.equal(mio(j).danio, true);
  j.pide("POST", "/tablero/jugadas", { tipo: "danio" }); j.pasa();

  assert.equal(j.m.guia().n, 5);
  assert.equal(mio(j).toca, true, "tras la acción sigue siendo su turno");
  assert.equal(T.limpia(j.tab().cb).obj.length, 1);
  pocion(j); j.pasa();

  // la reacción se gasta en el turno de otro, contra una rata que está a su lado
  assert.equal(j.m.guia().n, 6);
  assert.equal(mio(j).toca, false);
  const F = j.tab().tk, m = F.find((t) => t.i === P.FIGURA), rata = F.find((t) => t.k === "mon");
  assert.equal(Math.max(Math.abs(m.x - rata.x), Math.abs(m.y - rata.y)), 1);
  assert.ok(G.pisable(rata.x, rata.y));
  di(j, "reaccion", "Ataque de oportunidad");
  assert.equal(mio(j).danio, true);
  j.pide("POST", "/tablero/jugadas", { tipo: "danio" }); j.pasa();

  assert.equal(j.tab().cb, null);
  assert.equal(j.m.guia().n, 7);
  assert.equal(j.m.guia().boton, true);
  j.m.hecho(); j.pasa();
  assert.equal(j.m.guia().fin, true);
  assert.equal(j.m.guia().saltos, 0);
});

test("la poción cura sin pasar del máximo y es la acción adicional, no la acción", () => {
  const j = juego(); hastaCombate(j);
  const c = (r) => r.moch.find((o) => /Poción/.test(o.n)).c, antes = j.pide("GET", "/recursos").r;
  assert.equal(c(pocion(j).rec), c(antes) - 1);
  j.pasa();
  const r = j.pide("GET", "/recursos").r;
  assert.ok(r.pg[0] > antes.pg[0] && r.pg[0] <= r.pg[1]);
  assert.equal(j.m.guia().n, 4, "beberla antes de atacar no gasta la acción");
  assert.match(falla(() => pocion(j), 409), /acción adicional/);
  assert.equal(c(j.pide("GET", "/recursos").r), c(r), "lo que se rechaza no se gasta");
  ataca(j); j.pasa(); j.pide("POST", "/tablero/jugadas", { tipo: "danio" }); j.pasa();
  assert.equal(j.m.guia().n, 6, "con las tres cosas hechas acaba el turno");
});

test("un conjuro de acción gasta su espacio y la acción; el segundo del turno se rechaza sin gastar nada", () => {
  for (const [con, quedan] of [["Proyectil mágico", 1], ["Dormir", 1], ["Ola atronadora", 1], ["Armadura de mago", 2], ["Otro", 2]]) {
    const j = juego(); hastaCombate(j);
    assert.equal(j.pide("POST", "/recursos/usos", { k: "esp", nivel: 1, con }).rec.esp[0][0], 1);
    j.pasa();
    assert.ok(j.chat().mensajes.some((m) => m.texto.includes("lanza " + con)));
    assert.equal(j.m.guia().n, 5);
    assert.equal(T.limpia(j.tab().cb).obj.length, quedan, con);
    assert.match(falla(() => j.pide("POST", "/recursos/usos", { k: "esp", nivel: 1, con }), 409), /Ya has gastado tu acción/);
    assert.equal(j.pide("GET", "/recursos").r.esp[0][0], 1);
    pocion(j); j.pasa();
    assert.equal(j.m.guia().n, 6);
    assert.equal(T.limpia(j.tab().cb).obj.length, 1, "a la reacción se llega siempre con una rata");
  }
  const j = juego(); hastaCombate(j);
  falla(() => j.pide("POST", "/recursos/usos", { n: "Vorpal" }), 409);
});

test("«Decírselo al máster» recibe la respuesta de esa acción, la gasta y la escena sigue", () => {
  const comunes = A.opciones({}).find((g) => g.k === "accion").L.map((x) => x.n), vistas = new Set();
  assert.ok(comunes.length >= 10);
  for (const n of comunes) {
    assert.ok(G.DICE.acciones[n], "falta la respuesta a " + n);
    const j = juego(); hastaCombate(j);
    const L = di(j, "accion", n);
    assert.ok(L.includes(G.DICE.acciones[n]));
    assert.ok(!L.some((x) => G.DICE.otra.includes(x)), "sin frase de relleno");
    vistas.add(G.DICE.acciones[n]);
    assert.equal(j.m.guia().n, 5, n);
    assert.match(di(j, "accion", n).at(-1), /Ya has gastado tu acción/);
    assert.match(falla(() => ataca(j), 403), /Ya has gastado tu acción/);
    pocion(j); j.pasa();
    assert.equal(j.m.guia().n, 6, n);
  }
  assert.equal(vistas.size, comunes.length, "cada una con la suya");
});

test("con el máster contestando no se puede atacar dos veces ni adelantar otra acción", () => {
  const j = juego(); hastaTurno(j); mueve(j, 14, 7);
  assert.match(falla(() => ataca(j), 403), /Espera/);
  j.pide("POST", "/chat", { texto: A.aviso("accion", "Esquivar") }); j.pasa();
  assert.equal(j.chat().mensajes.at(-1).texto, G.DICE.espera);
  assert.equal(j.m.guia().n, 4);
});

test("la guía enseña lo que contesta el máster a quien está en el tablero, y da tiempo a leerlo", () => {
  const j = juego(); hastaCombate(j);
  j.pide("POST", "/chat", { texto: A.aviso("accion", "Esquivar") });
  assert.equal(j.m.guia().x, "El máster está contestando…");
  j.pasa(1500);
  assert.ok(j.m.guia().espera);
  assert.ok(j.m.guia().x.includes(G.DICE.acciones.Esquivar));
  j.pasa(2000);
  assert.ok(j.m.guia().x.includes(G.DICE.acciones.Esquivar), "sigue ahí dos segundos después");
  j.pasa();
  assert.equal(j.m.guia().x, G.PASOS[4].x);
  G.PASOS.forEach((p) => assert.ok(p.t.length <= 26, p.t + " no cabe en una línea del móvil"));
});

test("un truco de ataque lleva al botón de atacar y otro truco gasta la acción", () => {
  const j = juego(); hastaCombate(j);
  assert.match(di(j, "accion", "Rayo de escarcha").at(-1), /Tirar ataque/);
  assert.equal(j.m.guia().n, 4);
  assert.ok(di(j, "accion", "Luz").some((x) => /Luz/.test(x)));
  assert.equal(j.m.guia().n, 5);
});

test("la reacción se guarda en tu turno y la acción no vale en el de otro", () => {
  const j = juego(); hastaCombate(j);
  assert.ok(di(j, "reaccion", "Ataque de oportunidad").includes(G.DICE.guarda));
  assert.equal(j.m.guia().n, 4);
  ataca(j); j.pasa(); j.pide("POST", "/tablero/jugadas", { tipo: "danio" }); j.pasa(); pocion(j); j.pasa();
  assert.equal(di(j, "accion", "Esquivar").at(-1), G.DICE.noTurno);
  assert.equal(j.m.guia().n, 6);
  assert.match(falla(() => mueve(j, 13, 7), 409), /en tu turno/);
  assert.match(falla(() => pocion(j), 409), /en tu turno/);
  di(j, "reaccion", "Contrahechizo");
  assert.equal(j.m.guia().n, 7, "otra reacción también la gasta");
});

test("el movimiento del turno se reparte y no pasa de seis casillas, salvo si corre", () => {
  const j = juego(); hastaTurno(j);
  assert.match(falla(() => mueve(j, 17, 7), 409), /6 casillas/);
  assert.equal(j.m.guia().n, 3);
  mueve(j, 13, 7); j.pasa();
  mueve(j, 15, 7); // después de moverse una vez aún le quedan dos
  assert.match(falla(() => mueve(j, 14, 7), 409), /No te queda movimiento/);
  di(j, "accion", "Correr");
  mueve(j, 14, 7);
  assert.equal(j.tab().tk.find((t) => t.i === P.FIGURA).x, 14);
});

test("quien bebió las pociones antes de tiempo llega al turno con una", () => {
  const j = juego(); pocion(j); j.pasa(); pocion(j); j.pasa(); hastaCombate(j);
  assert.ok(j.pide("GET", "/recursos").r.moch.find((o) => /Poción/.test(o.n)).c >= 1);
});

test("ningún texto del guion trata la poción como una acción", () => {
  const todo = JSON.stringify([G.PASOS, G.DICE, G.POCION]);
  assert.match(G.PASOS[4].x, /poción/i);
  assert.match(G.PASOS[4].x, /acción adicional/i);
  assert.ok(!/(poción|beber)[^.]{0,40}(gasta|cuesta|es) (tu|la|una) acción(?! adicional)/i.test(todo));
});

test("si el primer ataque falla se vuelve a tocar, y el segundo entra", () => {
  const j = juego([0]); hastaCombate(j);
  const obj = T.limpia(j.tab().cb).obj[0].i;
  j.pide("POST", "/tablero/jugadas", { tipo: "ataque", obj }); j.pasa();
  assert.equal(T.mio(T.limpia(j.tab().cb), "Tobías").toca, true);
  j.pide("POST", "/tablero/jugadas", { tipo: "ataque", obj }); j.pasa();
  assert.equal(T.mio(T.limpia(j.tab().cb), "Tobías").danio, true);
  falla(() => j.pide("POST", "/tablero/jugadas", { tipo: "ataque", obj }), 403);
  assert.ok(j.chat().mensajes.some((m) => m.texto === G.DICE.falla && /En tu mesa/.test(m.texto)), "dice que repetir no es la regla");
});

test("saltar todos los pasos lleva al final sin quedarse atascado", () => {
  const j = juego();
  for (let i = 0; i < 20 && !j.m.guia().fin; i++) j.m.salta();
  assert.equal(j.m.guia().fin, true);
  assert.equal(j.m.guia().saltos, 7);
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
  const mal = (tok, x, y) => () => mueve(j, x, y, tok);
  const otra = j.tab().tk.find((t) => t.i !== P.FIGURA);
  falla(mal(otra.i, 12, 7), 403);
  falla(mal(P.FIGURA, 23, 15), 409);
  falla(mal(P.FIGURA, 0, 1), 409);
  falla(mal(P.FIGURA, 99, 1), 409);
  falla(mal(P.FIGURA, 1.5, "a"), 409);
  falla(mal(P.FIGURA, otra.x, otra.y), 409);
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
  for (const f of ["index.html", "manual.html"]) assert.ok(!/seis pasos/i.test(lee(f)), f + " dice cuántos pasos son");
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

test("en la práctica Sira no se pone delante de Tobías en la vista 3D", () => {
  const G = globalThis.PRACTICAG, [x, y] = G.SITIO.yo, [sx, sy] = G.SITIO.sira;
  assert.ok(G.pisable(sx, sy));
  assert.equal(Math.max(Math.abs(sx - x), Math.abs(sy - y)), 1, "sigue a su lado");
  assert.equal(sy, y, "en la misma fila: la cámara mira de abajo arriba");
});
