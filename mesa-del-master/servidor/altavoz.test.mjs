import test from "node:test";
import assert from "node:assert/strict";
import "../sonido.js";
import "../altavoz.js";

/* Un AudioContext de mentira que apunta lo que arranca y lo que para. */
function banco(nav) {
  const B = { on: [], cargas: [], timers: [], url: [], audio: null };
  const par = () => ({ value: 1, setValueAtTime(v) { this.value = v; }, linearRampToValueAtTime(v) { this.value = v; }, cancelScheduledValues() {}, setTargetAtTime(v) { this.value = v; } });
  const nodo = (x) => ({ connect(d) { this.a = d; return d; }, disconnect() {}, ...x });
  class Ctx {
    constructor() { this.currentTime = 0; this.state = "running"; this.destination = nodo(); }
    createGain() { return nodo({ gain: par() }); }
    createBufferSource() {
      const s = nodo({ playbackRate: par(), start() { B.on.push(s); }, stop() { s.parada = true; B.on = B.on.filter((x) => x !== s); if (s.onended) s.onended(); } });
      return s;
    }
    createMediaElementSource() { return nodo(); }
    decodeAudioData(b, ok) { ok({ n: b.n, duration: 1 }); }
    resume() { this.state = "running"; return Promise.resolve(); }
  }
  class Audio { constructor() { B.audio = this; this.paused = true; } play() { this.paused = false; return Promise.resolve(); } pause() { this.paused = true; } }
  B.al = globalThis.ALTAVOZ.crear({
    base: "snd/", nav, Ctx, Audio, azar: () => 0.5,
    bajar: (u) => { B.cargas.push(u); return u.includes("falla") || B.sinRed ? Promise.reject(new Error("red")) : Promise.resolve({ n: u }); },
    bajarBlob: (u) => { B.cargas.push(u); return Promise.resolve({ blob: u }); },
    aUrl: (b) => { const u = "blob:" + (b.blob || b); B.url.push(u); return u; }, sueltaUrl: (u) => { B.url = B.url.filter((x) => x !== u); },
    espera: (fn, ms) => { const t = { fn, ms }; B.timers.push(t); return t; }, quita: (t) => { B.timers = B.timers.filter((x) => x !== t); },
  });
  B.suena = () => B.on.map((s) => s.buffer.n.replace("snd/", ""));
  return B;
}
const tic = () => new Promise((r) => setTimeout(r, 0));

test("un ambiente arranca sus fondos en bucle y programa los sonidos sueltos", async () => {
  const b = banco();
  b.al.ambiente("taberna", {}); await tic();
  assert.ok(b.suena().includes("amb-taberna.mp3"));
  assert.ok(b.on.every((s) => s.loop));
  assert.ok(b.timers.length >= 1);
  const antes = b.on.length; b.timers[0].fn(); await tic();
  assert.equal(b.on.length, antes + 1, "el sonido suelto suena una vez");
});

test("los fondos nuevos repiten entre marcas exactas para que no se note el corte", async () => {
  const b = banco();
  b.al.ambiente("pantano", {}); await tic();
  const s = b.on.find((x) => /cap-pantano/.test(x.buffer.n));
  assert.equal(s.loopStart, 0.25); assert.equal(s.loopEnd, 24.25);
});

test("al cambiar de ambiente para el anterior, también si aún se estaba cargando", async () => {
  const b = banco();
  b.al.ambiente("bosque", {}); b.al.ambiente("cripta", {}); await tic();
  assert.ok(!b.suena().includes("amb-bosque.mp3"));
  b.al.ambiente("silencio"); b.timers.filter((t) => t.ms > 0).forEach((t) => t.fn()); await tic();
  assert.equal(b.suena().length, 0);
  assert.equal(b.al.estado().a, "silencio");
});

test("cambiar solo el volumen de una capa no reinicia el ambiente", async () => {
  const b = banco();
  b.al.ambiente("taberna", {}); await tic();
  const antes = b.on.slice();
  b.al.ambiente("taberna", { base: [0.5, 1] }); await tic();
  assert.deepEqual(b.on, antes);
});

test("si no se puede cargar ningún fondo, avisa para poner el sonido de reserva", async () => {
  const b = banco(); b.sinRed = true; let r = "";
  b.al.ambiente("lluvia", {}, (k) => { r = k; }); await tic(); await tic();
  assert.equal(r, "lluvia");
});

test("un efecto suena, y «parar todo» corta efectos, ambiente y música", async () => {
  const b = banco();
  b.al.efecto("puerta"); b.al.ambiente("bosque", {}); b.al.musica("fiesta"); await tic(); await tic();
  assert.ok(b.suena().includes("sfx-puerta.m4a"));
  assert.equal(b.audio.src, "blob:snd/mus-fiesta.m4a"); assert.equal(b.audio.loop, true); assert.equal(b.audio.paused, false);
  b.al.parar(); b.timers.forEach((t) => t.fn());
  assert.equal(b.on.length, 0); assert.equal(b.audio.paused, true);
  assert.deepEqual(b.al.estado(), { a: "silencio", m: "" });
});

test("la fanfarria no se repite y se olvida al terminar", async () => {
  const b = banco(); let fin = 0;
  b.al.musica("victoria", null, () => { fin++; }); await tic(); await tic();
  assert.equal(b.audio.loop, false);
  b.audio.onended();
  assert.equal(b.al.estado().m, ""); assert.equal(fin, 1);
});

test("un audio propio suena desde su archivo y libera la dirección anterior", async () => {
  const b = banco();
  b.al.musica("mio:ab", { blob: "x" }); await tic();
  assert.equal(b.audio.src, "blob:x");
  b.al.musica("fiesta"); await tic(); await tic();
  assert.ok(!b.url.includes("blob:x"));
});

test("un nombre que no existe no suena ni rompe nada", async () => {
  const b = banco();
  b.al.efecto("constructor"); b.al.ambiente("__proto__"); b.al.musica("toString"); await tic();
  assert.equal(b.on.length, 0); assert.deepEqual(b.al.estado(), { a: "silencio", m: "" });
});

test("si una música no se puede reproducir, lo dice; si acaba, no", async () => {
  const b = banco(); const v = [];
  b.al.musica("fiesta"); await tic(); await tic();
  b.audio.play = () => Promise.reject(new Error("formato"));
  b.al.musica("mio:ab", { blob: "x" }, (mal) => v.push(mal)); await tic(); await tic();
  b.audio.play = () => Promise.resolve();
  b.al.musica("victoria", null, (mal) => v.push(mal)); await tic(); await tic(); b.audio.onended();
  assert.deepEqual(v, [true, false]);
});

test("en el iPhone pide sonar aunque el móvil esté en silencio, y cede mientras se dicta", () => {
  const nav = { audioSession: { type: "auto" } }, b = banco(nav);
  assert.equal(nav.audioSession.type, "auto", "sin sonido puesto no toca nada");
  b.al.micro(true); b.al.micro(false);
  assert.equal(nav.audioSession.type, "auto", "dictar sin sonido puesto tampoco");
  b.al.desbloquear();
  assert.equal(nav.audioSession.type, "playback");
  b.al.micro(true);
  assert.equal(nav.audioSession.type, "auto");
  b.al.iniciar();
  assert.equal(nav.audioSession.type, "auto", "el sondeo no le quita el micrófono");
  b.al.micro(false);
  assert.equal(nav.audioSession.type, "playback");
});

test("se sabe si el móvil ha parado el sonido, y volver a tocar lo reanuda", () => {
  const b = banco({});
  assert.equal(b.al.parado(), false);
  b.al.desbloquear(); b.al.ctx().state = "interrupted";
  assert.equal(b.al.parado(), true);
  b.al.iniciar();
  assert.equal(b.al.parado(), false);
});
