/* Crónicas D&D: hace sonar el catálogo de sonido.js. Lo usan la página del máster y la de los jugadores.
   Los ambientes y efectos se descargan enteros y se mezclan aquí; la música, que dura minutos, va por un <audio>. */
(function (g) {
  "use strict";
  var FUNDIDO = 1.5; // segundos que tarda un ambiente en entrar o salir

  function crear(o) {
    o = o || {};
    var S = g.SONIDO, base = o.base || "snd/", azar = o.azar || Math.random;
    var Ctx = o.Ctx || g.AudioContext || g.webkitAudioContext, Audio = o.Audio || g.Audio;
    var espera = o.espera || function (f, ms) { return setTimeout(f, ms); }, quita = o.quita || function (t) { clearTimeout(t); };
    var baja = function (tipo) { return function (u) { return fetch(u).then(function (r) { if (!r.ok) throw new Error("No se ha podido cargar " + u); return r[tipo](); }); }; };
    var bajar = o.bajar || baja("arrayBuffer"), bajarBlob = o.bajarBlob || baja("blob");
    var aUrl = o.aUrl || function (b) { return URL.createObjectURL(b); }, suelta = o.sueltaUrl || function (u) { URL.revokeObjectURL(u); };
    var ac = null, bus = {}, vol = { a: 0.5, m: 0.5, e: 0.5 }, buf = {};
    var amb = { k: "silencio", c: {}, turno: 0, nodos: {}, timers: {} }, mus = { k: "", turno: 0, url: "", el: null }, sueltos = [];

    /* Safari trata este sonido como ambiental y el interruptor de silencio del iPhone lo calla, salvo que se pida como reproducción.
       Con el micrófono abierto se le deja elegir a él: en modo reproducción no hay captura. */
    var nav = o.nav || g.navigator, dicta = false;
    function sesion() {
      var s = nav && nav.audioSession, t = dicta ? "auto" : "playback";
      if (s && ac && s.type !== t) try { s.type = t; } catch (e) { /* sin esto suena igual, menos en silencio */ }
    }
    function micro(si) { dicta = !!si; sesion(); if (!dicta && ac) iniciar(); }
    function parado() { return !!ac && ac.state !== "running"; }

    function iniciar() {
      if (!Ctx) return false;
      try {
        if (!ac) {
          ac = new Ctx();
          ["a", "m", "e"].forEach(function (k) { bus[k] = ac.createGain(); bus[k].gain.value = vol[k]; bus[k].connect(ac.destination); });
        }
        sesion();
        if (ac.state !== "running") { var p = ac.resume(); if (p && p.catch) p.catch(function () {}); }
        return true;
      } catch (e) { return false; }
    }
    function volumen(k, v) { vol[k] = Math.max(0, Math.min(1, +v || 0)); if (bus[k]) bus[k].gain.value = vol[k]; }
    function carga(f, blob) {
      if (!buf[f]) {
        buf[f] = (blob ? (blob.arrayBuffer ? blob.arrayBuffer() : Promise.resolve(blob)) : bajar(base + f)).then(function (b) { return new Promise(function (si, no) { ac.decodeAudioData(b, si, no); }); });
        buf[f].catch(function () { delete buf[f]; });
      }
      return buf[f];
    }
    function rampa(n, a, b, s) { var t = ac.currentTime; n.gain.cancelScheduledValues(t); n.gain.setValueAtTime(a, t); n.gain.linearRampToValueAtTime(b, t + s); }

    /* ---- ambiente ---- */
    function apaga(n) {
      rampa(n.g, n.g.gain.value, 0, FUNDIDO);
      espera(function () { try { n.s.stop(); } catch (e) { /* ya estaba parado */ } n.g.disconnect(); }, FUNDIDO * 1000 + 100);
    }
    function vacia() {
      Object.keys(amb.nodos).forEach(function (k) { apaga(amb.nodos[k]); });
      Object.keys(amb.timers).forEach(function (k) { quita(amb.timers[k]); });
      amb.nodos = {}; amb.timers = {};
    }
    function enciende(c, turno) {
      return carga(c.f).then(function (b) {
        if (turno !== amb.turno) return;
        var s = ac.createBufferSource(), n = ac.createGain(), v = (S.capas(amb.k, amb.c).filter(function (x) { return x.id === c.id; })[0] || c).v;
        s.buffer = b; s.loop = true;
        if (c.L) { s.loopStart = S.COLA; s.loopEnd = S.COLA + c.L; }
        s.connect(n); n.connect(bus.a); rampa(n, 0, v, FUNDIDO); s.start(0, c.L ? S.COLA : 0);
        amb.nodos[c.id] = { s: s, g: n };
      });
    }
    function programa(c, turno) {
      amb.timers[c.id] = espera(function () {
        if (turno !== amb.turno) return;
        var x = S.capas(amb.k, amb.c).filter(function (y) { return y.id === c.id; })[0];
        if (!x) return;
        toca(x.s, x.v, bus.a);
        programa(x, turno);
      }, c.cada * (0.5 + azar()) * 1000);
    }
    /* falla(k): se llama si no se ha podido cargar ningún fondo. */
    function ambiente(k, c, falla) {
      k = Object.prototype.hasOwnProperty.call(S.AMBIENTES, k) ? k : "silencio"; c = S.ajustes(k, c);
      if (k === amb.k && k !== "silencio") {
        amb.c = c;
        var ahora = S.capas(k, c);
        ahora.forEach(function (x) { var n = amb.nodos[x.id]; if (n) rampa(n.g, n.g.gain.value, x.v, 0.05); });
        Object.keys(amb.timers).forEach(function (id) { quita(amb.timers[id]); }); amb.timers = {};
        ahora.forEach(function (x) { if (x.s) programa(x, amb.turno); });
        return;
      }
      var turno = ++amb.turno; if (ac) vacia(); amb.k = k; amb.c = c;
      if (k === "silencio" || !iniciar()) return;
      var L = S.capas(k, c), F = L.filter(function (x) { return x.f; }), mal = 0;
      F.forEach(function (x) { enciende(x, turno).catch(function () { if (++mal === F.length && turno === amb.turno && falla) falla(k); }); });
      L.forEach(function (x) { if (x.s) programa(x, turno); });
    }

    /* ---- efectos ---- */
    function toca(k, v, salida, blob) {
      var e = Object.prototype.hasOwnProperty.call(S.EFECTOS, k) ? S.EFECTOS[k] : null;
      if (!e && !blob || !iniciar()) return;
      var f = e ? e.f[Math.floor(azar() * e.f.length) % e.f.length] : k, turno = amb.turno, corte = toca.corte;
      carga(f, blob).then(function (b) {
        if (salida === bus.a && turno !== amb.turno || corte !== toca.corte) return;
        var s = ac.createBufferSource(), n = ac.createGain();
        s.buffer = b; if (e) s.playbackRate.value = 0.94 + azar() * 0.12;
        n.gain.value = v; s.connect(n); n.connect(salida || bus.e);
        s.onended = function () { sueltos = sueltos.filter(function (x) { return x !== s; }); n.disconnect(); };
        sueltos.push(s); s.start();
      }).catch(function () { /* sin red y sin copia guardada, ese efecto no suena */ });
    }
    toca.corte = 0;
    function efecto(k, blob) { toca(k, 1, null, blob); }

    /* ---- música ---- */
    function calla() { if (mus.el) mus.el.pause(); if (mus.url) suelta(mus.url); mus.url = ""; }
    function elemento() {
      if (!mus.el) { mus.el = new Audio(); mus.el.preload = "auto"; ac.createMediaElementSource(mus.el).connect(bus.m); }
      return mus.el;
    }
    /* Con «mio:…» se pasa el archivo del máster. fin: se llama cuando una pieza que no se repite termina o falla. */
    function musica(k, blob, fin) {
      var m = Object.prototype.hasOwnProperty.call(S.MUSICAS, k) ? S.MUSICAS[k] : null, turno = ++mus.turno;
      mus.k = m || blob ? k : ""; calla();
      if (!mus.k || !iniciar()) { mus.k = ""; return Promise.resolve(false); }
      var acaba = function (mal) { if (turno !== mus.turno) return; mus.k = ""; calla(); if (fin) fin(mal); };
      var el = elemento();
      return (blob ? Promise.resolve(blob) : bajarBlob(base + m.f)).then(function (b) {
        if (turno !== mus.turno) return false;
        mus.url = aUrl(b); el.src = mus.url; el.loop = m ? m.rep : true; el.onended = function () { acaba(false); };
        return Promise.resolve(el.play()).then(function () { return true; });
      }).catch(function () { acaba(true); return false; });
    }

    function parar() {
      ambiente("silencio"); musica(""); toca.corte++;
      sueltos.slice().forEach(function (s) { try { s.stop(); } catch (e) { /* ya había terminado */ } });
    }
    /* En el móvil el <audio> solo puede sonar si su primera reproducción sale de un toque. */
    function desbloquear() {
      if (!iniciar()) return false;
      var el = elemento();
      if (!mus.k && !el.src) { el.src = "data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEARKwAAIhYAQACABAAZGF0YQAAAAA="; try { var p = el.play(); if (p && p.catch) p.catch(function () {}); } catch (e) { /* se intentará con la primera pieza */ } }
      return true;
    }
    return { iniciar: iniciar, micro: micro, parado: parado, desbloquear: desbloquear, volumen: volumen, ambiente: ambiente, efecto: efecto, musica: musica, parar: parar,
      estado: function () { return { a: amb.k, m: mus.k }; }, ctx: function () { return ac; }, salida: function () { return bus.a; } };
  }
  g.ALTAVOZ = { crear: crear };
})(typeof window !== "undefined" ? window : globalThis);
