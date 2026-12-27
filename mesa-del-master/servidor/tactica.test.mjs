/* Consejos tácticos: salen de las cifras de la criatura y del grupo, sin IA. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import "../tactica.js";
const T = globalThis.TACTICA;
const lee = (f) => readFileSync(new URL("../" + f, import.meta.url), "utf8");
const html = lee("index.html"), srd = JSON.parse(lee("data/srd-monstruos.json")).m;
const lobo = { ca: 12, pg: 11, max: 11, atk: 4, dmg: "1d6+2", tipo: "Bestia", vel: "12 m", vd: 0.25, kit: "pack", juntos: 3 };
const bandido = { ca: 12, pg: 11, max: 11, atk: 3, dmg: "1d6+1", tipo: "Humanoide", vel: "9 m", vd: 0.125, juntos: 2 };
const grupo = [{ nombre: "Brenna", ca: 16, pg: 13 }, { nombre: "Tobías", ca: 12, pg: 8 }];
const dice = (m, H) => T.consejos(m, H || grupo).join(" ");

test("cuentas: daño medio y probabilidad de acertar", () => {
  assert.equal(T.media("1d6+2"), 5.5);
  assert.equal(T.media("2d10 − 1"), 10);
  assert.equal(T.media("7"), 7);
  assert.equal(T.media(""), 0);
  assert.equal(T.acierta(4, 12), 65);
  assert.equal(T.acierta(20, 10), 95, "un 1 natural siempre falla");
  assert.equal(T.acierta(0, 30), 5, "un 20 natural siempre acierta");
});

test("quien piensa va a por quien puede tumbar antes; una bestia, a por el más cercano", () => {
  assert.match(dice(bandido), /Su mejor blanco es Tobías: CA 12, acierta el 60 % de las veces y con 2 golpes medios cae a 0 PG\./);
  assert.match(dice(lobo), /Ataca a quien tenga más cerca\./);
  assert.match(dice(lobo, [{ nombre: "Brenna", ca: 16, pg: 13, m: 6 }, { nombre: "Tobías", ca: 12, pg: 8, m: 1.5 }]), /más cerca: Tobías, a 1,5 m\./);
  assert.doesNotMatch(dice(lobo), /mejor blanco/);
});

test("a quien se concentra en un conjuro se le corta", () => {
  assert.match(dice(bandido, [{ nombre: "Odo", ca: 18, pg: 30, conc: "Bendición" }, ...grupo]), /Odo se concentra en Bendición: cada golpe puede cortar el conjuro\./);
});

test("sin grupo, o con todos a 0 PG, no hay blanco pero sí consejos", () => {
  assert.doesNotMatch(dice(bandido, []), /blanco|undefined|NaN/);
  assert.doesNotMatch(dice(bandido, [{ nombre: "Ana", ca: 12, pg: 0 }]), /Ana/);
  assert.ok(T.consejos(bandido, []).length);
});

test("la posición sale de su velocidad, su arma y sus conjuros", () => {
  assert.match(dice({ ...lobo, vel: "3 m, vuela 12 m" }), /Vuela 12 m/);
  assert.match(dice({ ...lobo, vel: "9 m, excava 3 m" }), /Excava 3 m/);
  assert.match(dice({ ...lobo, vel: "3 m, nada 12 m" }), /Nada 12 m/);
  assert.doesNotMatch(dice({ ...lobo, vel: "9 m, nada 9 m" }), /Nada/);
  assert.match(dice({ ...lobo, vel: "6 m" }), /Solo se mueve 6 m/);
  assert.match(dice({ ...bandido, lejos: true }), /Dispara desde lejos/);
  assert.match(dice({ ...bandido, lanza: "div" }), /cura a los suyos/);
});

test("atacar en grupo solo se aconseja si le queda un aliado en pie", () => {
  assert.match(dice(lobo), /ventaja mientras tenga un aliado en pie/);
  assert.doesNotMatch(dice({ ...lobo, juntos: 1 }), /aliado en pie/);
});

test("se retira con un cuarto de sus PG, salvo quien no huye nunca", () => {
  assert.match(dice(bandido), /Con 2 PG o menos, huye o se rinde\./);
  assert.match(dice(lobo), /Con 2 PG o menos, huye\./);
  assert.match(dice({ ...bandido, pg: 2 }), /Está en las últimas: huye o se rinde\./);
  assert.match(dice({ ...bandido, terco: true }), /Pelea hasta caer\./);
  assert.match(dice({ ...lobo, pg: 7, max: 7 }), /Con 1 PG, huye\./);
  assert.doesNotMatch(dice({ ...lobo, pg: 3, max: 3 }), /Con 0 PG/);
});

test("el tipo y la velocidad salen del SRD o de la descripción de la criatura", () => {
  assert.deepEqual(T.datos("LOBO", srd), { tipo: "Bestia", vel: "12 m" });
  assert.deepEqual(T.datos("Rata de cloaca", srd, "Bestia, pequeño, 9 m, nada 9 m"), { tipo: "Bestia", vel: "9 m, nada 9 m" });
  assert.deepEqual(T.datos("Rata de cloaca", srd, "Una rata enorme que vive a 9 metros del pozo"), { tipo: "", vel: "" });
  assert.deepEqual(T.datos("Nada", null), { tipo: "", vel: "" });
});

test("las 341 criaturas del SRD dan entre uno y cuatro consejos sin huecos", () => {
  for (const x of srd) for (const kit of ["", "pack", "grab", "knock", "poison", "breath", "regen", "nimble", "undying", "frenzy"]) {
    const L = T.consejos({ ca: x[4], pg: x[5], max: x[5], atk: x[8], dmg: x[9], vd: 1, tipo: x[2], vel: x[12], kit, juntos: 2 }, grupo);
    assert.ok(L.length >= 1 && L.length <= 4, x[0]);
    assert.doesNotMatch(L.join(" "), /undefined|NaN|null|Infinity/, x[0]);
  }
});

test("la página los enseña solo al máster, antes del combate y en el turno manual", () => {
  assert.match(html, /<script src="tactica\.js\?v=1"><\/script>/);
  assert.match(html, /cur&&!S\.combat\.auto&&!players&&!soloCb\?tacTurno\(c\):""/);
  assert.match(html, /tacGrupo\(x\.L\)/);
});

test("el rasgo por el nombre: los animales gigantes no son gigantes ni el hobgoblin un goblin", () => {
  const i = html.indexOf("function monKit(c)"), f = html.slice(i, html.indexOf("\nfunction saveOf", i));
  const flat = (t) => String(t).toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  const kit = new Function("flat", "crNum", f + ";return monKit")(flat, Number);
  const k = (base, cr) => (kit({ base, cr: cr || 0 }) || {}).k;
  assert.equal(k("Rata gigante"), "pack");
  assert.equal(k("Búho gigante"), undefined);
  assert.equal(k("Araña gigante"), "poison");
  assert.equal(k("Gigante de fuego", 9), "knock");
  assert.equal(k("Hobgoblin guerrero"), "pack");
  assert.equal(k("Goblin guerrero"), "nimble");
  assert.equal(k("Chamán goblin"), "nimble");
});
