import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import "../oficial.js";
import "../conjuros-fx.js";
import "../dotacion.js";

const lee = (f) => readFileSync(new URL("../" + f, import.meta.url), "utf8");
const O = globalThis.OFICIAL, html = lee("index.html");
const srd = new Map(JSON.parse(lee("data/srd-conjuros.json")).c.map((x) => [x[0], x]));
const panel = [...html.matchAll(/\["([^"]+)",(\d),"(?:atk|save|auto|heal|cond|buff)"/g)].map((m) => [m[1], +m[2]]);
const nombres = new Set(panel.map((x) => x[0]));
const claves = (t) => [...t.matchAll(/"([^"]+)":/g)].map((m) => m[1]);
const VIEJOS = { "Toque gélido": "Toque helado", "Rayo guía": "Saeta guía", "Onda atronadora": "Ola atronadora", "Estallar": "Hacer añicos", "Sueño": "Dormir", "Miedo": "Terror" };

test("los conjuros del combate se llaman como en el SRD y tienen su nivel", () => {
  assert.equal(panel.length, 27);
  for (const [n, nivel] of panel) {
    assert.ok(srd.has(n), n + " no está en el SRD");
    assert.equal(srd.get(n)[1], nivel, n);
  }
});

test("alcances, zonas, duraciones, concentración y nombres en inglés usan esos mismos nombres", () => {
  const trozo = (t, re) => re.exec(t)[1];
  const L = [
    ...claves(trozo(html, /var SPRNG=\{([^}]*)\}/)),
    ...claves(trozo(lee("area.js"), /var ZONA = \{([\s\S]*?)\n {2}\};/)),
    ...claves(trozo(lee("rondas.js"), /var CONJURO = \{([\s\S]*?)\};/)),
    ...[...trozo(html, /var CONC=\[([^\]]*)\]/).matchAll(/"([^"]+)"/g)].map((m) => m[1]),
    ...[...trozo(html, /var SPEN=\{([^}]*)\}/).matchAll(/:"([^"]+)"/g)].map((m) => m[1])];
  assert.ok(L.length > 50);
  assert.deepEqual(L.filter((n) => !nombres.has(n)), []);
});

test("los nombres viejos siguen valiendo para las fichas guardadas", () => {
  for (const [viejo, nuevo] of Object.entries(VIEJOS)) {
    assert.equal(O.enSrd(viejo), O.enSrd(nuevo));
    assert.deepEqual(O.nombres(nuevo), [O.llave(nuevo), O.llave(viejo)]);
  }
  assert.deepEqual(O.nombres("Bendición"), ["bendicion"]);
});

test("la página busca por esa clave al lanzar, al marcar la ficha y al importarla", () => {
  assert.match(html, /function spellByName\(n\)\{return SPK\[OFICIAL\.enSrd\(n\)\]\|\|null\}/);
  assert.match(html, /own=p\.spells\.map\(spellByName\)/);
  assert.match(html, /k==="spells"\?spellByName\(x\)!==spellByName\(v\):x!==v/);
  assert.match(html, /OFICIAL\.nombres\(x\[0\]\)/);
});

test("el efecto en 3D conserva su forma y su color con el nombre nuevo", () => {
  const F = globalThis.CONJUROSFX;
  for (const [viejo, nuevo] of Object.entries(VIEJOS)) if (viejo !== "Rayo guía") assert.deepEqual(F.clase(nuevo), F.clase(viejo), nuevo);
  assert.deepEqual(F.clase("Saeta guía"), { f: "rayo", c: "luz" });
  assert.deepEqual(F.clase("Rayo de escarcha"), { f: "rayo", c: "frio" });
});

test("los alcances son los del SRD: en metros, o 1,5 m si hay que tocar", () => {
  const rg = Object.fromEntries([.../var SPRNG=\{([^}]*)\}/.exec(html)[1].matchAll(/"([^"]+)":([\d.]+)/g)].map((m) => [m[1], +m[2]]));
  for (const n of nombres) {
    const m = /^([\d,]+) m$/.exec(srd.get(n)[5]);
    if (m) assert.equal(rg[n] || 18, parseFloat(m[1].replace(",", ".")), n);
    if (srd.get(n)[5] === "Toque") assert.equal(rg[n], 1.5, n);
  }
  assert.match(srd.get("Toque helado")[8], /ataque de conjuro cuerpo a cuerpo/);
  assert.equal(rg["Toque helado"], 1.5);
});
