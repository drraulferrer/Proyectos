// Los botones de la tarjeta del modo +18 escuchan en la propia tarjeta: se movió del Panel a «Ajustes» y dejaron de responder.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");
const escuchas = [...html.matchAll(/^\$\("(#[\w-]+)"\)\.addEventListener\("(?:click|change)",function\(e\)\{.*$/gm)];

for (const control of ["#ln-go", "[data-tome]", '"ln-pc"', "[data-g18add]", "[data-g18del]"]) {
  test(`${control} se atiende en la tarjeta #guarro`, () => {
    const donde = escuchas.filter((m) => m[0].includes(control)).map((m) => m[1]);
    assert.deepEqual(donde, ["#guarro"]);
  });
}
