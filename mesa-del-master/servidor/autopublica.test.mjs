import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const h = readFileSync(new URL("../index.html", import.meta.url), "utf8");
const trozo = (desde, hasta) => h.slice(h.indexOf(desde), h.indexOf(hasta, h.indexOf(desde)));

test("cada publicación guarda la huella de las páginas del diario", () => {
  const f = trozo("function sjEnviar(", "\nfunction ");
  assert.ok(f.includes("m.hp=psHash(snap.pages)"));
  assert.ok(f.includes("m.h=psHash(snap)"));
});

test("la invitación se publica sola, pero nunca si cambiaron las páginas del diario", () => {
  const f = trozo("function psAuto(", "\nfunction ");
  assert.ok(f.includes("if(!m.t||!m.hp||PSA.busy)return"), "solo tras una primera publicación a mano");
  assert.ok(f.includes("psHash(snap.pages)!==m.hp"), "si cambió el diario, se espera al botón");
  assert.ok(f.includes("if(PSA.h!==h){PSA.h=h;return}"), "espera a que deje de cambiar");
  assert.ok(f.includes("sjEnviar(s,m,true)"));
});

test("recTick, que corre cada 6 s, intenta la publicación automática", () => {
  const f = trozo("function recTick(", "setInterval(recTick");
  assert.ok(f.includes("return psAuto(s,m)"));
});

test("el botón usa el mismo envío y la pestaña explica qué se publica solo", () => {
  assert.ok(trozo("function sjPublish(", "\nfunction ").includes("sjEnviar(s,m,false)"));
  assert.ok(h.includes("La invitación se publicará sola en unos segundos."));
  assert.ok(h.includes("Los cambios del diario se publican con el botón."));
});

test("la pestaña del máster ya no dice que nada llega sin publicar", () => {
  assert.ok(!h.includes("no llega a los jugadores hasta que publicas"));
  assert.ok(h.includes("se publica sola unos segundos después de cada cambio"));
});
