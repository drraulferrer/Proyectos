/* Pruebas de los avisos con la app cerrada: cifrado, firma, a quién se avisa y de qué. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import * as A from "./avisos.mjs";

const lee = (f) => readFileSync(new URL("../" + f, import.meta.url), "utf8");

test("el cifrado da el resultado del ejemplo del RFC 8291", async () => {
  const pub = "BP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A8";
  const b = A.bytes(pub), jwk = { kty: "EC", crv: "P-256", x: A.b64(b.slice(1, 33)), y: A.b64(b.slice(33)), d: "yfWPiYE-n46HLnH0KqZOF1fJJU3MYrct3AELtAQ-oRw" };
  const c = await A.cifra("When I grow up, I want to be a watermelon", { p: "BCVxsr7N_eNgVRqvHtD0zTZsEc6-VV-JvLexhqUzORcxaOzi6-AYWXvTBHm4bjyPjs7Vd8pZGH6SRpkNtoIAiw4", a: "BTBZMqHH6r4Tts7J_aSIgg" }, { sal: A.bytes("DGv6ra1nlYgDCS1FRnbzlw"), jwk, pub });
  assert.equal(A.b64(c), "DGv6ra1nlYgDCS1FRnbzlwAAEABBBP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A_yl95bQpu6cVPTpK4Mqgkf1CXztLVBSt2Ks3oZwbuwXPXLWyouBWLVWGNWQexSgSxsj_Qulcy4a-fN");
});

test("la firma se comprueba con la clave pública y no lleva datos personales", async () => {
  const ll = await A.llaves(), t = await A.firma("https://web.push.apple.com/x", ll, 1000000);
  const [h, c, f] = t.split("."), k = await crypto.subtle.importKey("raw", A.bytes(ll.pub), { name: "ECDSA", namedCurve: "P-256" }, false, ["verify"]);
  assert.ok(await crypto.subtle.verify({ name: "ECDSA", hash: "SHA-256" }, k, A.bytes(f), new TextEncoder().encode(h + "." + c)));
  const d = JSON.parse(Buffer.from(c, "base64url"));
  assert.deepEqual([d.aud, d.sub], ["https://web.push.apple.com", "https://www.cronicasdnd.com"]);
  assert.ok(d.exp > 1000 && d.exp <= 1000 + 86400);
});

test("solo se aceptan direcciones de los servicios de avisos de los navegadores", () => {
  const p = "BCVxsr7N_eNgVRqvHtD0zTZsEc6-VV-JvLexhqUzORcxaOzi6-AYWXvTBHm4bjyPjs7Vd8pZGH6SRpkNtoIAiw4", a = "BTBZMqHH6r4Tts7J_aSIgg";
  for (const e of ["https://fcm.googleapis.com/fcm/send/x", "https://updates.push.services.mozilla.com/wpush/v2/x", "https://web.push.apple.com/x", "https://db5p.notify.windows.com/w/?token=x"]) assert.deepEqual(A.suscripcion({ e, p, a }), { e, p, a }, e);
  for (const e of ["http://fcm.googleapis.com/x", "https://malo.test/x", "https://fcm.googleapis.com.malo.test/x", "https://127.0.0.1/x", "https://u:p@fcm.googleapis.com/x", "https://fcm.googleapis.com:8443/x", "https://fcm.googleapis.com/" + "x".repeat(1100), "", null]) assert.equal(A.suscripcion({ e, p, a }), null, String(e).slice(0, 60));
  assert.equal(A.suscripcion({ e: "https://fcm.googleapis.com/x", p: "corta", a }), null);
  assert.equal(A.suscripcion(null), null);
});

test("avisa de una fecha nueva y de días por votar, y de nada más", () => {
  const f = (date, time) => ({ next: { date, time } }), H = "2027-01-01", K = (a, b) => A.cambios(a, b, H).map((x) => x.k);
  assert.deepEqual(K(f("", ""), f("2027-01-09", "18:00")), ["fecha"]);
  assert.match(A.cambios({}, f("2027-01-09", "18:00"), H)[0].x, /9 de enero, a las 18:00/);
  assert.deepEqual(K(f("2027-01-09", "18:00"), f("2027-01-09", "19:00")), ["fecha"]);
  assert.deepEqual(K(f("2027-01-09", "18:00"), { ...f("2027-01-09", "18:00"), title: "Otro" }), []);
  assert.deepEqual(K(f("2027-01-09", ""), f("", "")), []);
  assert.deepEqual(K({}, f("2026-12-01", "")), []);
  assert.deepEqual(K({}, { fe: ["2027-01-09"] }), ["voto"]);
  assert.deepEqual(K({ fe: ["2027-01-09", "2027-01-10"] }, { fe: ["2027-01-09"] }), []);
  assert.deepEqual(K(null, { fe: "x", next: 3 }), []);
});

test("la página los ofrece apagados y el service worker los enseña y abre la mesa", () => {
  const h = lee("index.html"), sw = lee("sw.js");
  assert.match(h, /<input type="checkbox" id="ps-avi-c">/);
  assert.match(sw, /addEventListener\("push"/);
  assert.match(sw, /addEventListener\("notificationclick"/);
});

function sw(ventanas) {
  const oye = {}, pone = [], abre = [];
  const self = { addEventListener: (t, f) => { oye[t] = f; }, registration: { showNotification: async (t, o) => pone.push({ t, ...o }) },
    clients: { matchAll: async () => ventanas, openWindow: async (u) => abre.push(u) } };
  new Function("self", "location", lee("sw.js"))(self, { origin: "https://app.test" });
  const lanza = async (t, e) => { let p; oye[t]({ ...e, waitUntil: (x) => { p = x; } }); await p; };
  return { pone, abre, lanza };
}
const M = "abcdefghjkmn";
test("el aviso se enseña siempre, aunque llegue algo ilegible", async () => {
  const s = sw([]);
  await s.lanza("push", { data: { json: () => ({ k: "voto", x: "Falta tu voto.", m: M }) } });
  await s.lanza("push", { data: { json: () => { throw new Error("no es JSON"); } } });
  await s.lanza("push", { data: { json: () => ({ x: 3, m: "https://malo.test" }) } });
  assert.deepEqual(s.pone.map((x) => [x.body, x.tag, x.data.m]), [["Falta tu voto.", "voto" + M, M], ["Hay novedades en tu mesa.", "mesa", ""], ["Hay novedades en tu mesa.", "mesa", ""]]);
});
test("al tocarlo se va a la mesa: a la pestaña abierta o a una nueva", async () => {
  let foco = 0;
  const toca = { notification: { data: { m: M }, close() {} } };
  const a = sw([{ url: "https://app.test/?m=" + M, focus: async () => { foco++; } }]), b = sw([{ url: "https://app.test/", focus: async () => { foco += 10; } }]);
  await a.lanza("notificationclick", toca);
  await b.lanza("notificationclick", toca);
  assert.deepEqual([foco, a.abre, b.abre], [1, [], ["./?m=" + M]]);
});
test("dice por qué un navegador no puede recibirlos", async () => {
  await import("../avisar.js");
  const { estado, clave, datos, pase } = globalThis.AVISAR, o = { sw: true, push: true, permiso: "default", ios: false, app: false };
  assert.equal(estado(o), "si");
  assert.equal(estado({ ...o, ios: true }), "inicio");
  assert.equal(estado({ ...o, ios: true, app: true }), "si");
  assert.equal(estado({ ...o, permiso: "denied" }), "bloqueado");
  assert.equal(estado({ ...o, push: false }), "no");
  assert.equal(clave((await A.llaves()).pub).length, 65);
  assert.deepEqual(datos({ toJSON: () => ({ endpoint: "x", keys: { p256dh: "ab=", auth: "cd==" } }) }), { e: "x", p: "ab", a: "cd" });
  assert.equal(pase("abcd2345"), "abcd 2345");
});
