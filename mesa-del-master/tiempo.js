/* Crónicas D&D: el tiempo que hace en la escena. Lluvia, nieve, niebla, ascuas o arena dibujadas sobre el mapa y la
   ilustración, sin imágenes. Los cálculos no tocan la página: script normal (window.TIEMPO), probado con node --test. */
(function (g) {
  "use strict";

  /* n: partículas por cada 100 000 px². vx, vy: velocidad en px/s. a: opacidad. t: tamaño. */
  var TIPOS = {
    lluvia: { n: "Lluvia", d: 55, vx: -70, vy: 780, a: 0.34, t: 15 },
    tormenta: { n: "Tormenta", d: 95, vx: -230, vy: 980, a: 0.4, t: 20 },
    nieve: { n: "Nieve", d: 34, vx: -14, vy: 42, a: 0.8, t: 2.3 },
    niebla: { n: "Niebla", d: 2.6, vx: 13, vy: 0, a: 0.12, t: 210 },
    ascuas: { n: "Ascuas", d: 11, vx: 9, vy: -46, a: 0.85, t: 1.8 },
    arena: { n: "Arena", d: 48, vx: 420, vy: 26, a: 0.32, t: 11 },
  };
  var AMBIENTE = { lluvia: "lluvia", tormenta: "tormenta", hoguera: "ascuas", batalla: "ascuas", pantano: "niebla", misterio: "niebla", cripta: "niebla", desierto: "arena" };
  var TOPE = 420, FPS = 30, LADO = 1100;

  function tiene(o, k) { return typeof k === "string" && Object.prototype.hasOwnProperty.call(o, k); }
  function deAmbiente(a) { return tiene(AMBIENTE, a) ? AMBIENTE[a] : ""; }
  /* "" según el ambiente, "no" nada, o un tipo. */
  function modo(v) { return v === "no" || tiene(TIPOS, v) ? v : ""; }
  function elige(m, ambiente) { m = modo(m); return m === "no" ? "" : m || deAmbiente(ambiente); }
  function opciones() { return [["", "Según el ambiente"], ["no", "Ninguno"]].concat(Object.keys(TIPOS).map(function (k) { return [k, TIPOS[k].n]; })); }

  /* z: cercanía de 0,5 a 1; las lejanas son más pequeñas y lentas. f: fase, para que no vayan a la vez. */
  function siembra(k, w, h, azar) {
    if (!tiene(TIPOS, k) || !(w > 0) || !(h > 0)) return [];
    var n = Math.min(TOPE, Math.max(3, Math.round(TIPOS[k].d * w * h / 1e5))), L = [];
    for (var i = 0; i < n; i++) L.push({ x: azar() * w, y: azar() * h, z: 0.5 + azar() * 0.5, f: azar() * 6.283 });
    return L;
  }
  function paso(k, L, dt, w, h, azar) {
    var T = TIPOS[k], m = k === "niebla" ? T.t * 0.8 : 30;
    return L.map(function (p) {
      var f = p.f + dt, vaiven = k === "nieve" || k === "ascuas" ? Math.sin(f * 1.3) * 16 : k === "niebla" ? Math.sin(f * 0.2) * 4 : 0;
      var x = p.x + (T.vx * p.z + vaiven) * dt, y = p.y + (k === "niebla" ? vaiven : T.vy * p.z) * dt;
      if (y > h + m) { y = -m; x = azar() * w; } else if (y < -m) { y = h + m; x = azar() * w; }
      if (x > w + m) x = -m; else if (x < -m) x = w + m;
      return { x: x, y: y, z: p.z, f: f };
    });
  }
  /* Relámpago: un resplandor suave que sube y baja en 0,9 s. Nunca parpadea ni se repite antes de ocho segundos. */
  function siguienteRayo(t, azar) { return t + 8 + azar() * 16; }
  function brillo(s) { return s < 0 || s > 0.9 ? 0 : 0.2 * Math.sin(Math.PI * s / 0.9); }

  function dibuja(c, k, L, w, h, copo) {
    var T = TIPOS[k];
    c.clearRect(0, 0, w, h);
    if (k === "niebla") {
      c.globalAlpha = T.a;
      L.forEach(function (p) { var r = T.t * (0.7 + p.z); c.drawImage(copo, p.x - r, p.y - r * 0.55, r * 2, r * 1.1); });
      c.globalAlpha = 1;
      return;
    }
    if (k === "nieve" || k === "ascuas") {
      L.forEach(function (p) {
        c.globalAlpha = T.a * p.z * (k === "ascuas" ? 0.55 + 0.45 * Math.sin(p.f * 4) : 1);
        c.fillStyle = k === "nieve" ? "#f4f7ff" : p.z > 0.75 ? "#ffb347" : "#ff7a2a";
        c.beginPath(); c.arc(p.x, p.y, T.t * p.z, 0, 6.283); c.fill();
      });
      c.globalAlpha = 1;
      return;
    }
    var v = Math.hypot(T.vx, T.vy), dx = T.vx / v * T.t, dy = T.vy / v * T.t;
    c.globalAlpha = T.a; c.lineWidth = 1.2; c.strokeStyle = k === "arena" ? "#e3c48c" : "#c4d6ee";
    c.beginPath();
    L.forEach(function (p) { c.moveTo(p.x, p.y); c.lineTo(p.x - dx * p.z, p.y - dy * p.z); });
    c.stroke(); c.globalAlpha = 1;
  }
  function mancha(doc) {
    var s = doc.createElement("canvas"); s.width = s.height = 128;
    var c = s.getContext("2d"), r = c.createRadialGradient(64, 64, 4, 64, 64, 64);
    r.addColorStop(0, "rgba(214,220,230,1)"); r.addColorStop(0.5, "rgba(204,212,224,.45)"); r.addColorStop(1, "rgba(204,212,224,0)");
    c.fillStyle = r; c.fillRect(0, 0, 128, 128);
    return s;
  }

  /* Pone un lienzo en «caja» (que tiene que estar posicionada), al final o antes de «antesDe», para que los botones queden encima. pon(tipo) lo cambia; "" lo apaga del todo.
     Se para solo si la pestaña no se ve, si la caja está oculta o si se ha pedido reducir el movimiento. */
  function monta(caja, antesDe) {
    var doc = caja.ownerDocument, lienzo = null, c = null, k = "", L = [], w = 0, h = 0, antes = 0, reloj = 0, vez = 0, t = 0, rayo = 0, copo = null;
    var quieto = g.matchMedia ? g.matchMedia("(prefers-reduced-motion: reduce)") : { matches: false };
    function crea() {
      lienzo = doc.createElement("canvas"); lienzo.className = "tiempo"; lienzo.setAttribute("aria-hidden", "true");
      caja.insertBefore(lienzo, antesDe || null); c = lienzo.getContext("2d"); copo = mancha(doc);
    }
    function mide() {
      var W = caja.clientWidth, H = caja.clientHeight, q = Math.min(1, LADO / Math.max(W, H, 1)), a = Math.round(W * q), b = Math.round(H * q);
      if (a === w && b === h) return;
      w = a; h = b; lienzo.width = w; lienzo.height = h; L = siembra(k, w, h, Math.random);
    }
    function cuadro(v, ahora) {
      if (!k || v !== vez) return; // un cambio de tipo arranca otra vuelta y esta se acaba
      if (doc.hidden || quieto.matches || !caja.clientWidth) { antes = 0; if (w) c.clearRect(0, 0, w, h); reloj = setTimeout(pide, 700, v); return; }
      var dt = antes ? (ahora - antes) / 1000 : 0;
      if (antes && dt < 0.9 / FPS) { pide(v); return; }
      antes = ahora; dt = Math.min(dt, 0.1); t += dt;
      mide(); L = paso(k, L, dt, w, h, Math.random); dibuja(c, k, L, w, h, copo);
      if (k === "tormenta") {
        if (!rayo) rayo = siguienteRayo(t, Math.random);
        var b = brillo(t - rayo);
        if (b) { c.fillStyle = "rgba(220,230,255," + b.toFixed(3) + ")"; c.fillRect(0, 0, w, h); }
        if (t > rayo + 1) rayo = siguienteRayo(t, Math.random);
      }
      pide(v);
    }
    function pide(v) { g.requestAnimationFrame(function (ahora) { cuadro(v, ahora); }); }
    return { pon: function (x) {
      x = tiene(TIPOS, x) ? x : "";
      if (x === k) return;
      k = x; w = h = 0; antes = 0; rayo = 0; vez++; clearTimeout(reloj);
      if (!k) { if (lienzo) lienzo.remove(); lienzo = null; return; }
      if (!lienzo) crea();
      pide(vez);
    } };
  }

  g.TIEMPO = { TIPOS: TIPOS, AMBIENTE: AMBIENTE, TOPE: TOPE, deAmbiente: deAmbiente, modo: modo, elige: elige, opciones: opciones, siembra: siembra, paso: paso, siguienteRayo: siguienteRayo, brillo: brillo, monta: monta };
})(typeof window !== "undefined" ? window : globalThis);
