import { test } from "node:test";
import assert from "node:assert/strict";
import { codigoDe, enlaceDe, escenaDe, ataque } from "../portada/entrada.js";

test("codigoDe: entiende el código suelto y el enlace entero", () => {
  assert.deepEqual(codigoDe("hvgm56q45cat"), { m: "hvgm56q45cat", para: "" });
  assert.deepEqual(codigoDe("  HVGM56Q45CAT "), { m: "hvgm56q45cat", para: "" });
  assert.deepEqual(codigoDe("https://app.cronicasdnd.com/?m=hvgm56q45cat"), { m: "hvgm56q45cat", para: "" });
  assert.deepEqual(codigoDe("app.cronicasdnd.com/index.html?m=hvgm56q45cat&para=Marta%20L."), { m: "hvgm56q45cat", para: "Marta L." });
  assert.deepEqual(codigoDe("https://drraulferrer.github.io/Proyectos/mesa-del-master/?para=Ana&m=abcdefabcdef"), { m: "abcdefabcdef", para: "Ana" });
  assert.equal(codigoDe(""), null);
  assert.equal(codigoDe("hola"), null);
  assert.equal(codigoDe("https://evil.example/?m=hvgm56q45cat"), null, "solo enlaces de la app");
  assert.equal(codigoDe("hvgm56q45ca!"), null);
  // el código se enseña en grupos de cuatro: se acepta tal cual se copia o se dicta
  assert.deepEqual(codigoDe("hvgm 56q4 5cat"), { m: "hvgm56q45cat", para: "" });
  assert.deepEqual(codigoDe("HVGM-56Q4-5CAT"), { m: "hvgm56q45cat", para: "" });
  assert.equal(codigoDe("hvgm 56q4 5ca"), null);
});

test("enlaceDe: siempre lleva a la app, con el nombre si venía", () => {
  assert.equal(enlaceDe({ m: "hvgm56q45cat", para: "" }), "https://app.cronicasdnd.com/?m=hvgm56q45cat");
  assert.equal(enlaceDe({ m: "hvgm56q45cat", para: "Marta L." }), "https://app.cronicasdnd.com/?m=hvgm56q45cat&para=Marta%20L.");
});

test("escenaDe: cada tramo del d20 abre una escena", () => {
  assert.equal(escenaDe(1), "mapa");
  assert.equal(escenaDe(7), "mapa");
  assert.equal(escenaDe(8), "combate");
  assert.equal(escenaDe(14), "combate");
  assert.equal(escenaDe(15), "movil");
  assert.equal(escenaDe(20), "movil");
});

test("ataque: compara con la CA, el 20 siempre acierta y el 1 siempre falla", () => {
  assert.deepEqual(ataque(10, 5, 15), { total: 15, acierta: true, critico: false });
  assert.deepEqual(ataque(9, 5, 15), { total: 14, acierta: false, critico: false });
  assert.deepEqual(ataque(20, -9, 30), { total: 11, acierta: true, critico: true });
  assert.deepEqual(ataque(1, 30, 10), { total: 31, acierta: false, critico: false });
});

import { portadaDe } from "../functions/_middleware.js";

test("portadaDe: la raíz de www y del dominio raíz sirve la portada; el resto sigue igual", () => {
  assert.equal(portadaDe("www.cronicasdnd.com", "/"), "/portada/");
  assert.equal(portadaDe("WWW.cronicasdnd.com", "/"), "/portada/");
  assert.equal(portadaDe("cronicasdnd.com", "/"), "/portada/");
  assert.equal(portadaDe("app.cronicasdnd.com", "/"), null, "la app no cambia");
  assert.equal(portadaDe("cronicas-60f.pages.dev", "/"), null);
  assert.equal(portadaDe("www.cronicasdnd.com", "/api/ping"), null, "solo la raíz");
  assert.equal(portadaDe("www.cronicasdnd.com", "/portada/portada.js"), null);
  assert.equal(portadaDe("", "/"), null);
});

/* ---- cabecera en movimiento ---- */
import { cabeceraViva } from "../portada/entrada.js";
import { readFileSync, statSync } from "node:fs";

const aqui = (f) => new URL("../portada/" + f, import.meta.url);

test("cabeceraViva: el vídeo solo se pide si no molesta ni gasta datos de más", () => {
  assert.equal(cabeceraViva({ reduce: false, ahorro: false, puede: true }), true);
  assert.equal(cabeceraViva({ reduce: true, ahorro: false, puede: true }), false, "con «reducir movimiento» se queda la foto");
  assert.equal(cabeceraViva({ reduce: false, ahorro: true, puede: true }), false, "con ahorro de datos se queda la foto");
  assert.equal(cabeceraViva({ reduce: false, ahorro: false, puede: false }), false, "si el navegador no reproduce MP4 se queda la foto");
  assert.equal(cabeceraViva(), false);
});

test("la cabecera lleva un vídeo mudo y en bucle que no se pide hasta que la página lo decide", () => {
  const html = readFileSync(aqui("index.html"), "utf8");
  const v = /<video[^>]*id="portada-vivo"[^>]*>/.exec(html);
  assert.ok(v, "falta el vídeo de la cabecera");
  for (const a of ["muted", "loop", "playsinline", "hidden", 'aria-hidden="true"', 'preload="none"']) assert.ok(v[0].includes(a), "al vídeo le falta " + a);
  assert.doesNotMatch(v[0], /\ssrc=/, "sin src: lo pone portada.js");
  assert.doesNotMatch(v[0], /autoplay/);
  const ruta = /data-src="\/portada\/(img\/[a-z-]+\.mp4)"/.exec(v[0]);
  assert.ok(ruta, "falta data-src");
  const f = readFileSync(aqui(ruta[1]));
  assert.equal(f.subarray(4, 8).toString("latin1"), "ftyp", "no es un MP4");
  assert.ok(statSync(aqui(ruta[1])).size < 1200 * 1024, "el vídeo pasa de 1,2 MB");
  assert.ok(html.indexOf('id="portada-vivo"') < html.indexOf('class="portada-txt"'), "el vídeo va antes del texto");
  assert.match(html, /portada\.css\?v=2/);
  assert.match(html, /portada\.js\?v=2/);
});

test("la foto sigue de fondo y el degradado queda por encima del vídeo", () => {
  const css = readFileSync(aqui("portada.css"), "utf8");
  assert.match(css, /\.portada\{[^}]*url\("img\/portada\.jpg"\)/, "la foto es el respaldo");
  assert.match(css, /\.portada::after\{[^}]*linear-gradient/);
  assert.match(css, /#portada-vivo\{[^}]*object-fit:cover/);
  assert.match(css, /#portada-vivo\[hidden\]\{display:none\}/);
  const js = readFileSync(aqui("portada.js"), "utf8");
  assert.match(js, /cabeceraViva\(/);
  assert.match(js, /entrada\.js\?v=2/);
  assert.match(js, /"playing"/, "el vídeo se enseña cuando ya se está reproduciendo");
});
