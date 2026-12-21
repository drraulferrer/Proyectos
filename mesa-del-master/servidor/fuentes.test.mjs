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

test("la letra manuscrita de la carta lleva su licencia OFL al lado y en el manual", () => {
  assert.ok(lee("fuentes/fuentes.css").includes('font-family:"Caveat"'));
  assert.ok(lee("fuentes/caveat-OFL.txt").includes("SIL Open Font License, Version 1.1"));
  assert.ok(lee("fuentes/LEEME.md").includes("Caveat"));
  assert.ok(/Caveat[^<]*<a href="https:\/\/openfontlicense\.org\/">SIL Open Font License<\/a>/.test(lee("manual.html")));
});

test("las cifras alineadas solo cubren los dígitos", () => {
  const css = lee("fuentes/fuentes.css");
  const caras = css.split("@font-face").filter((c) => /font-family:"Cifras/.test(c));
  assert.equal(caras.length, 3);
  for (const c of caras) assert.ok(c.includes("unicode-range:U+30-39"));
});
