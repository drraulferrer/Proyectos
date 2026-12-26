/* La app instalada desde el enlace de una mesa se abre en esa mesa. En iPhone no basta con cambiar el manifiesto
   desde la página: tiene que venir ya puesto en el HTML que sirve el servidor. Y si aun así se abre el panel,
   desde él se puede entrar en la mesa con su código. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { onRequest, mesaDe, conManifiesto } from "../functions/_middleware.js";
import "../invitacion.js";

const I = globalThis.INVITACION;
const lee = (f) => readFileSync(new URL("../" + f, import.meta.url), "utf8");
const ID = "abcd1234efgh";

/* Imita lo justo del HTMLRewriter de Cloudflare: apunta el selector y aplica el cambio a un elemento de mentira. */
function falso() {
  const visto = { sel: "", attrs: {} };
  class Rewriter {
    on(sel, h) { visto.sel = sel; h.element({ setAttribute: (k, v) => { visto.attrs[k] = v; } }); return this; }
    transform(res) { return new Response("cambiado", { status: res.status, headers: res.headers }); }
  }
  return { visto, Rewriter };
}

test("mesaDe: solo la página de la app con un código de mesa válido", () => {
  assert.equal(mesaDe("/", "?m=" + ID), ID);
  assert.equal(mesaDe("/", "?para=Ana&m=" + ID + "&x=1"), ID);
  assert.equal(mesaDe("/index.html", "?m=" + ID), ID);
  assert.equal(mesaDe("/", ""), null);
  assert.equal(mesaDe("/", "?m=corto"), null);
  assert.equal(mesaDe("/", "?m=ABCD1234EFGH"), null, "los códigos van en minúsculas");
  assert.equal(mesaDe("/", "?m=" + ID + "x"), null);
  assert.equal(mesaDe("/", "?m=abcd1234efg%22"), null);
  assert.equal(mesaDe("/manual.html", "?m=" + ID), null);
  assert.equal(mesaDe("/api/mesas/" + ID, "?m=" + ID), null);
});

test("conManifiesto: el HTML sale con el manifiesto de la mesa y conserva su marca de versión", async () => {
  const { visto, Rewriter } = falso();
  const html = new Response("<html>", { headers: { "content-type": "text/html; charset=utf-8", etag: '"v1"' } });
  const r = conManifiesto(html, ID, Rewriter);
  assert.equal(visto.sel, 'link[rel="manifest"]');
  assert.deepEqual(visto.attrs, { href: "/api/mesas/" + ID + "/manifest" });
  assert.equal(await r.text(), "cambiado");
  assert.equal(r.headers.get("etag"), '"v1"');
});

test("conManifiesto: lo que no es HTML, o no ha ido bien, pasa sin tocar", () => {
  const { visto, Rewriter } = falso();
  const json = new Response("{}", { headers: { "content-type": "application/json" } });
  assert.equal(conManifiesto(json, ID, Rewriter), json);
  const mal = new Response("no", { status: 404, headers: { "content-type": "text/html" } });
  assert.equal(conManifiesto(mal, ID, Rewriter), mal);
  const html = new Response("<html>", { headers: { "content-type": "text/html" } });
  assert.equal(conManifiesto(html, ID, undefined), html, "sin HTMLRewriter (servidor local) no se rompe");
  assert.equal(visto.sel, "");
});

test("el filtro cambia el manifiesto en el enlace de una mesa y deja igual el panel y la portada", async () => {
  const { visto, Rewriter } = falso();
  const ctx = (u) => ({ request: new Request(u), next: async () => new Response("<html>", { headers: { "content-type": "text/html" } }) });
  const antes = globalThis.HTMLRewriter;
  globalThis.HTMLRewriter = Rewriter;
  try {
    assert.equal(await (await onRequest(ctx("https://app.cronicasdnd.com/?m=" + ID))).text(), "cambiado");
    assert.equal(visto.attrs.href, "/api/mesas/" + ID + "/manifest");
    assert.equal(await (await onRequest(ctx("https://app.cronicasdnd.com/"))).text(), "<html>");
    assert.equal(await (await onRequest(ctx("https://app.cronicasdnd.com/?m=malo"))).text(), "<html>");
  } finally {
    if (antes === undefined) delete globalThis.HTMLRewriter; else globalThis.HTMLRewriter = antes;
  }
  assert.equal(await (await onRequest(ctx("https://app.cronicasdnd.com/?m=" + ID))).text(), "<html>", "sin HTMLRewriter pasa tal cual");
});

test("codigoMesa: lee el código suelto, en grupos de cuatro o dentro del enlace", () => {
  assert.equal(I.codigoMesa(ID), ID);
  assert.equal(I.codigoMesa("  ABCD 1234 efgh "), ID);
  assert.equal(I.codigoMesa("abcd-1234-efgh"), ID);
  assert.equal(I.codigoMesa("https://app.cronicasdnd.com/?m=" + ID + "#para=Ana"), ID);
  assert.equal(I.codigoMesa("app.cronicasdnd.com/?para=x&m=" + ID), ID);
  assert.equal(I.codigoMesa("abcd1234"), "");
  assert.equal(I.codigoMesa("https://otra.web/?m=<script>"), "");
  assert.equal(I.codigoMesa(""), "");
  assert.equal(I.codigoMesa(null), "");
});

test("el panel sin historias ofrece entrar en una mesa con su código", () => {
  const html = lee("index.html");
  assert.match(html, /\["invitado","Me han invitado a una mesa"\]/);
  assert.match(html, /k==="invitado"\)invitadoEntra\(\)/);
  assert.match(html, /function invitadoEntra\(/);
  assert.match(html, /INV\.codigoMesa\(/);
  assert.match(lee("manual.html"), /Me han invitado a una mesa/);
});

test("el botón del ambiente puede salir en todas las pestañas; los límites, el código y los ajustes, solo en «La mesa»", () => {
  const h = lee("index.html"), l = h.match(/\$\("#ps-codigo"\)\.hidden=.*?\$\("#ps-son"\)\.hidden=psSonOculto\(\);/)[0];
  const E = {}, PS = { tab: "chat" }, $ = (k) => (E[k] = E[k] || {});
  const pinta = new Function("$", "PS", "psSonOculto", l);
  pinta($, PS, () => false);
  assert.deepEqual([E["#ps-codigo"].hidden, E["#ps-lim"].hidden, E["#ps-aj"].hidden, E["#ps-son"].hidden], [true, true, true, false]);
  PS.tab = "mesa"; pinta($, PS, () => false);
  assert.deepEqual([E["#ps-codigo"].hidden, E["#ps-lim"].hidden, E["#ps-aj"].hidden], [false, false, false]);
});
