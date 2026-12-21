import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const raiz = join(dirname(fileURLToPath(import.meta.url)), "..");
const lee = (f) => readFileSync(join(raiz, f), "utf8");

test("fuentes.css solo apunta a ficheros que existen en el repositorio", () => {
  const css = lee("fuentes/fuentes.css");
  const urls = [...css.matchAll(/url\("([^"]+)"\)/g)].map((m) => m[1]);
  assert.equal(new Set(urls).size, 9);
  for (const u of urls) {
    assert.ok(!/^(https?:)?\/\//.test(u), u);
    assert.ok(existsSync(join(raiz, "fuentes", u)), u);
  }
});

test("fuentes.css declara las cuatro familias", () => {
  const css = lee("fuentes/fuentes.css");
  for (const f of ["Bookinsanity", "Scaly Sans", "Mr Eaves Small Caps", "Nodesto Caps Condensed"]) {
    assert.ok(css.includes('font-family:"' + f + '"'), f);
  }
});

test("el panel y el manual cargan las fuentes propias y no las de Google", () => {
  for (const f of ["index.html", "manual.html"]) {
    const h = lee(f);
    assert.ok(/<link rel="stylesheet" href="fuentes\/fuentes\.css\?v=\d+">/.test(h), f);
    assert.ok(!h.includes("fonts.googleapis.com"), f);
    assert.ok(!h.includes("Oranienbaum"), f);
    assert.ok(h.includes('--display:"Cifras Titulo","Mr Eaves Small Caps"'), f);
    assert.ok(h.includes('--body:"Cifras","Scaly Sans"'), f);
  }
});

test("la licencia de las fuentes va citada junto a ellas y en el manual", () => {
  assert.ok(lee("fuentes/LEEME.md").includes("CC BY-SA 4.0"));
  assert.ok(lee("manual.html").includes("CC BY-SA 4.0"));
});

test("la carta usa Cormorant Garamond en cursiva, con su licencia OFL al lado y en el manual", () => {
  const css = lee("fuentes/fuentes.css");
  assert.ok(css.includes('font-family:"Cormorant Garamond"'));
  assert.ok(/font-family:"Cormorant Garamond";src:url\("cormorant-garamond-italic\.woff2"\) format\("woff2"\)[^}]*font-style:italic/.test(css));
  assert.ok(!css.includes("Caveat"));
  assert.ok(lee("fuentes/cormorant-OFL.txt").includes("SIL Open Font License, Version 1.1"));
  assert.ok(lee("fuentes/LEEME.md").includes("Cormorant Garamond"));
  assert.ok(/Cormorant Garamond[^<]*<a href="https:\/\/openfontlicense\.org\/">SIL Open Font License<\/a>/.test(lee("manual.html")));
});

test("en la carta el texto va en Cormorant cursiva y el título en la letra de títulos de la app", () => {
  const h = lee("index.html");
  assert.ok(!h.includes("Caveat"));
  assert.ok(/\.ps-letter\{[^}]*font-family:"Cormorant Garamond"[^}]*font-style:italic/.test(h));
  assert.ok(/\.ps-letter h1\{[^}]*font-family:var\(--title\)/.test(h));
});

test("las cifras alineadas solo cubren los dígitos", () => {
  const css = lee("fuentes/fuentes.css");
  const caras = css.split("@font-face").filter((c) => /font-family:"Cifras/.test(c));
  assert.equal(caras.length, 3);
  for (const c of caras) assert.ok(c.includes("unicode-range:U+30-39"));
});

test("la carta pide la portada propia de la historia aunque el jugador aún no haya entrado", () => {
  const h = lee("index.html");
  const f = h.slice(h.indexOf("function psCover(){"), h.indexOf("function psCabecera("));
  assert.ok(!/var po=PS\.me&&/.test(f), "no debe exigir estar dentro de la mesa");
  assert.ok(/PS\.snap&&PS\.snap\.po/.test(f));
  assert.ok(/PS\.me&&PS\.me\.token/.test(f), "el token, solo si lo hay");
});

test("cuando llega la portada se cambia también la imagen de la carta, no solo la cabecera", () => {
  const h = lee("index.html");
  assert.ok(h.includes('<img id="ps-cov" src="'));
  const f = h.slice(h.indexOf("function psCabecera("), h.indexOf("var psExtra="));
  assert.ok(f.includes('$("#ps-cov")'));
});

test("una portada propia nueva cuenta como cambio sin publicar y solo se anuncia si se subió", () => {
  const h = lee("index.html");
  const snap = h.slice(h.indexOf("function psSnap(s){"), h.indexOf("function psHash("));
  assert.ok(/var pk=psPoK\(s\);if\(pk\)o\.po=pk;/.test(snap), "psSnap lleva la clave de la portada");
  const pub = h.slice(h.indexOf("function sjEnviar("), h.indexOf("function psAuto("));
  assert.ok(pub.includes("if(snap.po&&m.po!==snap.po)delete snap.po"), "si la subida falla, no se publica la clave");
  assert.ok(pub.includes("la portada no se ha podido subir"), "y se avisa al máster");
});

test("Cormorant va recortada al español en WOFF2 y pesa poco", async () => {
  const { statSync } = await import("node:fs");
  const { join } = await import("node:path");
  const t = statSync(join(raiz, "fuentes", "cormorant-garamond-italic.woff2")).size;
  assert.ok(t < 60000, "pesa " + t);
  assert.ok(!existsSync(join(raiz, "fuentes", "cormorant-garamond-italic.ttf")));
  assert.ok(lee("fuentes/LEEME.md").includes("recortada"));
});

test("toda hoja de estilos que use fuentes de la carpeta apunta a ficheros que existen", async () => {
  const { join, dirname } = await import("node:path");
  for (const f of ["fuentes/fuentes.css", "portada/portada.css"]) {
    if (!existsSync(join(raiz, f))) continue;
    for (const m of lee(f).matchAll(/url\("([^"]+\.(?:otf|ttf|woff2?))"\)/g)) {
      assert.ok(existsSync(join(raiz, dirname(f), m[1])), f + " → " + m[1]);
    }
  }
});
