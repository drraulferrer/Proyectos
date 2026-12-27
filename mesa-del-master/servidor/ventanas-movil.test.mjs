/* Las ventanas que se abren encima de la página no pueden meterse debajo de la hora y la cámara del teléfono,
   ni debajo de la barra de abajo: si su botón de cerrar queda ahí, no se pueden cerrar. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const css = readFileSync(new URL("../index.html", import.meta.url), "utf8");
const ARRIBA = "env\\(safe-area-inset-top,0px\\)", ABAJO = "env\\(safe-area-inset-bottom,0px\\)";
const hay = (r, m) => assert.match(css, new RegExp(r), m);

test("hay una sola medida del alto que queda libre", () => {
  hay(`--libre:calc\\(100dvh - ${ARRIBA} - ${ABAJO}\\)`);
});

test("toda ventana nativa se coloca entre los dos márgenes", () => {
  hay(`\\ndialog\\{inset-block:${ARRIBA} ${ABAJO};max-height:calc\\(var\\(--libre\\) - 24px\\)\\}`);
});

test("las ventanas .dlg del máster también", () => {
  hay(`\\n\\.dlg\\{[^}]*padding-block:calc\\(16px \\+ ${ARRIBA}\\) calc\\(16px \\+ ${ABAJO}\\)\\}`);
  hay("\\n\\.dlg-in\\{[^}]*max-height:calc\\(var\\(--libre\\) - 32px\\)");
  hay(`\\n#ho-view\\{[^}]*padding-block:calc\\(24px \\+ ${ARRIBA}\\) calc\\(24px \\+ ${ABAJO}\\)`);
  hay(`\\n\\.doc-bar\\{[^}]*padding-top:calc\\(10px \\+ ${ARRIBA}\\)`);
});

test("las que ocupan toda la pantalla bajan su contenido", () => {
  hay(`\\n  #ps-act\\{inset-block:0;[^}]*padding:calc\\(16px \\+ ${ARRIBA}\\) 16px calc\\(24px \\+ ${ABAJO}\\)`);
  hay("#ps #ps-vista\\.es-rec\\{inset-block:0;");
  hay(`\\n\\.rec-tx\\{[^}]*padding:calc\\(32px \\+ ${ARRIBA}\\) 24px calc\\(32px \\+ ${ABAJO}\\)`);
});

test("ninguna ventana se vuelve a medir contra la pantalla entera", () => {
  for (const id of ["td", "mch", "reu-dlg", "ps-comp", "ps-vista", "ps-pausa-d"]) {
    const reglas = [...css.matchAll(new RegExp(`#${id}\\{([^}]*)\\}`, "g"))].map((m) => m[1]);
    assert.ok(reglas.length, id);
    reglas.forEach((r) => assert.doesNotMatch(r, /max-height:(calc\(100d?vh|\d+d?vh)/, id));
  }
});
