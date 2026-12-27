/* Crónicas D&D: pantalla del modo activo en el móvil de quien juega. El perfil se guarda solo en este dispositivo y el vídeo no sale de él.
   crea(x): x = { esc, api(ruta, cuerpo), tiradas(), pruebas(), clave, cambia(), pantalla() }. pantalla: avisa de que la cámara se enciende o se apaga. */
(function (g) {
  "use strict";
  var A = g.ACTIVO, P = g.ACTIVO_POSE, N = g.ACTIVO_RED;
  /* El detector de posturas es de terceros y pesa: se carga al abrir la cámara. Mientras sus ficheros no estén en la carpeta, CAMARA es false y solo sale la vía sin cámara. */
  var CAMARA = true, DET = "./terceros/mediapipe/";
  var HUESOS = [[11, 12], [11, 13], [13, 15], [12, 14], [14, 16], [11, 23], [12, 24], [23, 24], [23, 25], [25, 27], [24, 26], [26, 28]];

  function detector() {
    var x = N.navegador(), wasm = "wasm/vision_wasm_internal.wasm", modelo = "pose_landmarker_lite.task";
    return Promise.all([import(DET + "vision_bundle.mjs"), N.trae(wasm, x), N.trae(modelo, x)]).then(function (r) {
      var m = r[0], u = URL.createObjectURL(new Blob([r[1]], { type: "application/wasm" })), v = { wasmLoaderPath: x.base + DET.slice(2) + "wasm/vision_wasm_internal.js", wasmBinaryPath: u };
      var con = function (d) { return m.PoseLandmarker.createFromOptions(v, { baseOptions: { modelAssetBuffer: new Uint8Array(r[2]), delegate: d }, runningMode: "VIDEO", numPoses: 2 }); };
      return con("GPU").catch(function () { return con("CPU"); }).then(function (det) { URL.revokeObjectURL(u); return det; }, function (e) { URL.revokeObjectURL(u); throw e; });
    });
  }
  function falloCam(e) {
    return e && e.name === "NotAllowedError" ? "No hay permiso para usar la cámara. Dáselo a esta página en los ajustes del navegador, o haz la serie sin cámara." :
      e && e.name === "NotFoundError" ? "Este dispositivo no tiene cámara. Haz la serie sin ella." :
      e && e.name === "DescargaError" ? "No se ha podido descargar el contador. Prueba con otra conexión o haz la serie sin cámara." : "No se ha podido abrir la cámara. Prueba otra vez o haz la serie sin ella.";
  }

  function crea(x) {
    var esc = x.esc, D = { on: false }, V = { v: "", m: "", s: null }, d = null, clave = "", cam = null, va = false;
    var perfil = leePerfil(), borrador = null;
    function leePerfil() { try { return A.perfil(JSON.parse(localStorage.getItem(x.clave) || "null")); } catch (e) { return null; } }
    function guarda(p) { perfil = p; try { if (p) localStorage.setItem(x.clave, JSON.stringify(p)); else localStorage.removeItem(x.clave); } catch (e) { V.m = "Este navegador no deja guardar tu perfil: tendrás que rellenarlo la próxima vez."; } }
    function nombre(k) { return A.EJ[k].n[perfil ? perfil.mov : "pie"]; }
    function boton(k, t, c, off) { return '<button type="button" data-ac="' + k + '"' + (c ? ' class="' + c + '"' : "") + (off ? " disabled" : "") + ">" + t + "</button>"; }
    function espera() { return Math.max(0, Math.ceil((D.libre - Date.now()) / 60000)); }

    /* ---- vistas ---- */
    function cabeza(t, vuelve) { return '<header class="ac-h"><h2 id="ac-t">' + t + "</h2>" + (vuelve ? boton("ini", "Volver", "ghost") : boton("cierra", "Cerrar", "ghost")) + "</header>"; }
    function saldo() { return '<p class="ac-pi"><b>' + D.saldo + "</b> de " + A.PI.cartera + " PI</p>" + (D.pend ? '<p class="sub">' + (D.pend === 1 ? "Una serie espera" : D.pend + " series esperan") + " a que el máster la apruebe.</p>" : ""); }
    function reto() {
      var r = D.reto; if (!r) return "";
      var usa = perfil && perfil.usa.indexOf(r.ej) >= 0;
      return '<div class="ps-box"><h3>Reto de escena</h3>' + (r.texto ? "<p>" + esc(r.texto) + "</p>" : "") + (r.hecho ? '<p class="sub">Ya has hecho tu parte.</p>' :
        !usa ? '<p class="sub">Pide ' + esc(nombre(r.ej).toLowerCase()) + ", que no está entre tus ejercicios. No pasa nada por no hacerlo.</p>" :
        '<div class="bar">' + boton("reto", A.meta(perfil, r.ej, r.larga) + " " + A.EJ[r.ej].u + " de " + esc(nombre(r.ej).toLowerCase()) + ", " + r.pi + " PI", "pri") + "</div>") + "</div>";
    }
    var VISTA = {
      ini: function () {
        return cabeza("Impulso") + saldo() + reto() + '<div class="bar">' + boton("ganar", "Ganar Impulso", D.reto && !D.reto.hecho ? "" : "pri") + boton("gastar", "Gastar", "", !D.saldo || D.sin) + "</div>" +
          (D.sin ? '<p class="sub">El máster ha marcado esta escena como sin Impulso: se gana, pero no se gasta.</p>' : "") + '<p class="sub">Lo que no gastes caduca al terminar la sesión.</p><div class="bar">' + boton("alta", "Cambiar mis ejercicios", "ghost") + "</div>";
      },
      alta: function () {
        var p = borrador;
        return cabeza(perfil ? "Mis ejercicios" : "Antes de empezar", !!perfil && D.on) +
          '<p>Es voluntario y solo suma: quien no se mueve juega igual. Deja espacio libre a tu alrededor y para si notas dolor o mareo. No es un consejo médico ni un programa de entrenamiento.</p>' +
          '<form id="ac-f"><fieldset><legend>Cómo quieres hacerlos</legend>' + A.MOV.map(function (m) { return '<label class="ck"><input type="radio" name="mov" value="' + m[0] + '"' + (p.mov === m[0] ? " checked" : "") + "> " + m[1] + "</label>"; }).join("") + "</fieldset>" +
          "<fieldset><legend>Marca los que quieras usar y cuánto haces sin forzar</legend>" + Object.keys(A.EJ).map(function (k) {
            var e = A.EJ[k];
            return '<div class="ac-ej"><label class="ck"><input type="checkbox" name="usa" value="' + k + '"' + (p.usa.indexOf(k) >= 0 ? " checked" : "") + "> " + e.n[p.mov] + '</label><label class="ac-n"><input type="number" inputmode="numeric" name="max-' + k + '" min="' + e.min + '" max="' + e.tope + '" value="' + p.max[k] + '" aria-label="' + e.n[p.mov] + ", " + e.u + '"> ' + e.u + "</label>" +
              (CAMARA ? '<button type="button" class="ghost" data-ac="mide" data-k="' + k + '">Medir con la cámara</button>' : "") + "</div>";
          }).join("") + '</fieldset><label class="ck"><input type="checkbox" name="ok"' + (perfil ? " checked" : "") + "> Participo porque quiero, y soy mayor de edad o tengo permiso de quien me tutela</label>" +
          '<p class="sub">Esto se guarda solo en este dispositivo. El máster ve las series que haces, no estos datos.</p><div class="bar"><button type="submit" class="pri">Guardar</button>' + (perfil ? boton("deja", "Dejar de participar", "ghost") : "") + "</div></form>";
      },
      ganar: function () {
        var w = espera();
        return cabeza("Ganar Impulso", true) + (w ? '<p>La próxima serie con premio, dentro de ' + w + " min.</p>" : "") + perfil.usa.map(function (k) {
          return '<div class="ps-box"><h3>' + esc(nombre(k)) + '</h3><div class="bar">' + [false, true].map(function (l) {
            var pi = A.premio({ larga: l, previas: D.series, nueva: D.hechos.indexOf(k) < 0, saldo: D.saldo });
            return '<button type="button" data-ac="serie" data-k="' + k + '" data-l="' + (l ? 1 : 0) + '"' + (w || !pi ? " disabled" : "") + ">" + A.meta(perfil, k, l) + " " + A.EJ[k].u + ", " + pi + " PI</button>";
          }).join("") + "</div></div>";
        }).join("") + (D.saldo >= A.PI.cartera ? '<p class="sub">Tienes el máximo. Gasta algo antes de ganar más.</p>' : D.series >= A.PI.mitad ? '<p class="sub">Desde la cuarta serie de la sesión, cada una da la mitad.</p>' : "");
      },
      hacer: function () {
        var s = V.s;
        return cabeza(esc(nombre(s.k)), true) + '<p class="ac-num">' + s.n + '</p><p class="ac-u">' + A.EJ[s.k].u + "</p>" +
          (CAMARA ? '<div class="bar">' + boton("cam", "Contar con la cámara", "pri") + "</div>" : "") + '<p class="sub">' + (CAMARA ? "Ponte de frente o algo de lado, con el cuerpo entero a la vista. La primera vez se descargan unos 10 MB. Si prefieres no usar la cámara, haz la serie" : "Hazla") + " a tu ritmo y avisa al terminar. El máster te da los puntos.</p>" + '<div class="bar">' + boton("hecha", "Serie hecha", CAMARA ? "" : "pri", va) + "</div>";
      },
      cam: function () {
        return '<div class="ac-cam"><video id="ac-v" playsinline muted></video><canvas id="ac-c" aria-hidden="true"></canvas><p class="ac-num" id="ac-n" aria-live="off"></p><p class="ac-av" id="ac-av" role="status">Abriendo la cámara…</p></div>' +
          '<p class="sub">Cámara encendida. El vídeo no sale de este dispositivo ni se graba.</p><div class="bar"><label class="ck"><input type="checkbox" id="ac-son"' + (V.mudo ? "" : " checked") + "> Sonido en cada repetición</label>" + (V.mide ? boton("medido", "Terminar de medir", "pri") : "") + boton("para", "Parar", V.mide ? "" : "pri") + "</div>";
      },
      gastar: function () {
        var Q = x.pruebas();
        return cabeza("Gastar", true) + saldo() + A.BONOS.map(function (b) {
          var no = D.saldo < b.c || D.sin || (b.id === "danio" && D.danio), q = b.a && Q.filter(function (y) { return A.bonoDe(y.que) === b && y.modo !== "adv"; })[0];
          return '<div class="ps-box"><p><b>' + b.n + "</b>, " + b.c + ' PI</p><div class="bar">' + (q ? '<button type="button" class="pri" data-ac="gasta" data-b="' + b.id + '" data-q="' + esc(q.id) + '"' + (no ? " disabled" : "") + ">Usarla en la tirada que te piden</button>" :
            b.a ? b.a.map(function (n) { return '<button type="button" data-ac="gasta" data-b="' + b.id + '" data-n="' + n + '"' + (no ? " disabled" : "") + ">Tirar " + n + "</button>"; }).join("") :
            '<button type="button" data-ac="gasta" data-b="' + b.id + '"' + (no ? " disabled" : "") + ">" + (b.id === "danio" && D.danio ? "Guardado para tu próximo daño" : "Usar") + "</button>") + "</div>" + (b.sola ? "" : '<p class="sub">Lo aplica el máster.</p>') + "</div>";
        }).join("");
      }
    };

    function pinta(fuerza) {
      if (!d || !d.open) return;
      if (!D.on && V.v !== "alta") { cierra(); return; }
      var k = JSON.stringify([V.v, V.m, V.s, D, espera(), va, perfil, V.v === "gastar" && x.pruebas()]);
      if (!fuerza && (k === clave || V.v === "alta" || V.v === "cam")) return;
      clave = k;
      var f = document.activeElement, a = f && d.contains(f) ? f.getAttribute("data-ac") : null;
      d.innerHTML = VISTA[V.v]() + '<p class="ac-m" role="status">' + esc(V.m) + "</p>";
      var n = a && d.querySelector('[data-ac="' + a + '"]:not([disabled])'); if (n) n.focus({ preventScroll: true });
    }
    function ve(v, m) { V.v = v; V.m = m || ""; pinta(true); d.scrollTop = 0; var h = d.querySelector("h2"); if (h) { h.tabIndex = -1; h.focus({ preventScroll: true }); } }
    function abre() {
      if (!d) monta();
      if (!d.open) d.showModal();
      if (!perfil || !D.on) { borrador = perfil || A.perfil({ ok: true, usa: ["sentadillas", "marcha"] }); ve("alta"); } else ve("ini");
    }
    function cierra() { para(); if (d && d.open) d.close(); }
    function monta() {
      d = document.createElement("dialog"); d.id = "ps-act"; d.setAttribute("aria-labelledby", "ac-t"); (document.getElementById("ps") || document.body).appendChild(d);
      d.addEventListener("click", toca); d.addEventListener("submit", envia); d.addEventListener("close", para);
      d.addEventListener("change", function (e) { if (e.target.name === "mov") { borrador = lee(); pinta(true); var r = d.querySelector('[name="mov"]:checked'); if (r) r.focus(); } if (e.target.id === "ac-son") V.mudo = !e.target.checked; });
      document.addEventListener("visibilitychange", function () { if (document.hidden && cam) { var s = V.mide; para(); if (s) ve("alta", "Medición parada al salir de la pantalla."); else ve("hacer", "Serie parada al salir de la pantalla."); } });
    }
    /* lo que hay escrito en el formulario; el recorrido medido con la cámara solo vale para la variante con la que se midió */
    function lee() {
      var f = d.querySelector("#ac-f"), max = {}, mov = f.querySelector('[name="mov"]:checked').value;
      Object.keys(A.EJ).forEach(function (k) { max[k] = f.querySelector('[name="max-' + k + '"]').value; });
      return A.perfil({ ok: true, mov: mov, usa: [].map.call(f.querySelectorAll('[name="usa"]:checked'), function (i) { return i.value; }), max: max, rango: mov === borrador.mov ? borrador.rango : {} });
    }
    function envia(e) {
      e.preventDefault(); var p = lee(), f = e.target; borrador = p;
      if (!p.usa.length) { aviso("Marca al menos un ejercicio."); return; }
      if (!f.querySelector('[name="ok"]').checked) { aviso("Falta confirmar que participas porque quieres."); return; }
      V.m = ""; guarda(p); x.cambia(); if (D.on) ve("ini", V.m || "Guardado."); else cierra();
    }
    function aviso(t) { V.m = t; var m = d.querySelector(".ac-m"); if (m) { m.textContent = t; m.scrollIntoView({ block: "nearest" }); } }
    function manda(ruta, b, bien, sigue) {
      if (va) return; va = true; pinta(true);
      x.api(ruta, b).then(function (r) { va = false; ve(sigue, bien(r)); }, function (er) { va = false; ve(sigue, er.message); });
    }
    function entrega(via, ms) {
      var s = V.s;
      manda("serie", { ej: s.k, larga: s.l, via: via, n: s.n, ms: Math.round(ms || 0), reto: s.r || "" }, function (r) { return r.pend ? "Avisado. Los puntos llegan cuando el máster apruebe la serie." : r.pi === 1 ? "Has ganado 1 PI." : "Has ganado " + r.pi + " PI."; }, "ini");
    }
    function toca(e) {
      var b = e.target.closest("[data-ac]"); if (!b) return; var k = b.getAttribute("data-ac"), n;
      if (k === "cierra") cierra();
      else if (k === "ini") { if (V.v === "alta") borrador = null; ve("ini"); }
      else if (k === "alta") { borrador = perfil; ve("alta"); }
      else if (k === "ganar" || k === "gastar") ve(k);
      else if (k === "deja") { guarda(null); x.cambia(); cierra(); }
      else if (k === "serie") { n = b.getAttribute("data-k"); var l = b.getAttribute("data-l") === "1"; V.s = { k: n, l: l, n: A.meta(perfil, n, l) }; ve("hacer"); }
      else if (k === "reto") { var r = D.reto; if (r) { V.s = { k: r.ej, l: r.larga, n: A.meta(perfil, r.ej, r.larga), r: r.id }; ve("hacer"); } }
      else if (k === "hecha") entrega("decl");
      else if (k === "cam") { V.mide = ""; ve("cam"); graba(V.s.k, perfil); }
      else if (k === "mide") { borrador = lee(); V.mide = b.getAttribute("data-k"); ve("cam"); graba(V.mide, borrador); }
      else if (k === "medido") medido();
      else if (k === "para") { para(); ve(V.mide ? "alta" : "hacer", "Parado."); }
      else if (k === "gasta") {
        var q = b.getAttribute("data-q"), t = b.getAttribute("data-n");
        manda("gasto", q ? { b: b.getAttribute("data-b"), prueba: q } : t ? { b: b.getAttribute("data-b"), que: t, k: x.tiradas()[t] || 0 } : { b: b.getAttribute("data-b") }, function () { return q ? "Hecho: esa tirada ya va con el bonificador." : t ? "Tirada enviada: mírala en el chat." : "Hecho."; }, "ini");
      }
    }

    /* ---- cámara: el vídeo se mira aquí, imagen a imagen, y no se guarda ni se envía ---- */
    function para() {
      if (!cam) return; var c = cam; cam = null; x.pantalla(); cancelAnimationFrame(c.raf);
      if (c.st) c.st.getTracks().forEach(function (t) { t.stop(); });
      if (c.det) c.det.close(); if (c.au) c.au.close();
    }
    function graba(k, p) {
      para();
      var c = cam = { k: k, e: P.crear(k, p.mov, { rango: p.rango[k], calibra: !!V.mide }), t: 0 }; x.pantalla(); var v = d.querySelector("#ac-v"), AC = g.AudioContext || g.webkitAudioContext;
      try { c.au = AC ? new AC() : null; } catch (e) { c.au = null; }
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) { fallo(c, null); return; }
      navigator.mediaDevices.getUserMedia({ video: { facingMode: "user", width: { ideal: 640 }, height: { ideal: 480 } }, audio: false }).then(function (st) {
        if (cam !== c) { st.getTracks().forEach(function (t) { t.stop(); }); return null; }
        c.st = st; v.srcObject = st; dice("Preparando el contador. La primera vez tarda más, porque se descarga…");
        return Promise.all([detector(), v.play()]);
      }).then(function (r) { if (!r) return; if (cam !== c) { r[0].close(); return; } c.det = r[0]; bucle(c, v); }).catch(function (e) { fallo(c, e); });
    }
    function fallo(c, e) { if (cam !== c) return; console.error("cámara del modo activo", e); para(); ve(V.mide ? "alta" : "hacer", falloCam(e)); }
    function dice(t) { var a = d.querySelector("#ac-av"); if (a && a.textContent !== t) a.textContent = t; }
    function pita(c, f) {
      if (V.mudo || !c.au) return; var o = c.au.createOscillator(), q = c.au.createGain(), t = c.au.currentTime;
      o.frequency.value = f; q.gain.setValueAtTime(0.15, t); q.gain.exponentialRampToValueAtTime(0.001, t + 0.18); o.connect(q); q.connect(c.au.destination); o.start(t); o.stop(t + 0.2);
    }
    function bucle(c, v) {
      c.raf = requestAnimationFrame(function () { try { mira(c, v); } catch (e) { fallo(c, e); return; } if (cam === c) bucle(c, v); });
    }
    function mira(c, v) {
      var t = performance.now(); if (t - c.t < 60 || v.readyState < 2) return; c.t = t; // unas 15 imágenes por segundo bastan
      var r = c.det.detectForVideo(v, t), antes = c.e, e = c.e = P.paso(c.e, r.worldLandmarks, t, r.landmarks), num = Math.floor(e.n), tope = V.mide ? 0 : V.s.n;
      dibuja(v, e.cual < 0 ? r.landmarks : [r.landmarks[e.cual]].filter(Boolean));
      d.querySelector("#ac-n").textContent = e.fase === "gesto" ? "" : tope ? num + " / " + tope : num;
      dice(e.aviso || (e.fase === "gesto" ? P.GESTOS[e.gesto] + " para empezar." : V.mide ? "Haz las que te salgan sin forzar." : ""));
      if (e.fase !== antes.fase) pita(c, 520); else if (num > Math.floor(antes.n) && (!A.EJ[c.k].seg || num % 5 === 0)) pita(c, 880);
      if (tope && num >= tope) { var ms = t - e.ini; para(); entrega("cam", ms); }
      else if (V.mide && !A.EJ[c.k].seg && e.n >= 3 && t - e.ult > 6000) medido();
    }
    function dibuja(v, L) {
      var c = d.querySelector("#ac-c"), w = v.videoWidth, h = v.videoHeight, x2; if (!c || !w) return;
      if (c.width !== w) { c.width = w; c.height = h; } x2 = c.getContext("2d"); x2.clearRect(0, 0, w, h); x2.strokeStyle = "#e8c36a"; x2.lineWidth = 5; x2.lineCap = "round";
      (L || []).forEach(function (p) { HUESOS.forEach(function (o) { var a = p[o[0]], b = p[o[1]]; if (a.visibility < 0.5 || b.visibility < 0.5) return; x2.beginPath(); x2.moveTo(a.x * w, a.y * h); x2.lineTo(b.x * w, b.y * h); x2.stroke(); }); });
    }
    function medido() {
      if (!cam) return; var k = V.mide, r = P.calibrado(cam.e), max = {}, ran = {}; para();
      if (r.n < 1) { ve("alta", "No se ha contado nada. Prueba con el móvil más lejos, a unos dos o tres metros."); return; }
      max[k] = r.n; if (r.rango) ran[k] = r.rango;
      borrador = A.perfil(Object.assign({}, borrador, { usa: borrador.usa.concat(borrador.usa.indexOf(k) < 0 ? [k] : []), max: Object.assign({}, borrador.max, max), rango: Object.assign({}, borrador.rango, ran) }));
      ve("alta", "Medido: " + r.n + " " + A.EJ[k].u + ". Pulsa «Guardar» para usarlo.");
    }

    return {
      abre: abre,
      graba: function () { return !!cam; },
      pon: function (n) { D = n && n.on ? n : { on: false }; pinta(); },
      datos: function () { return D; },
      perfil: function () { return perfil; },
      /* ¿puede dar ventaja a esta tirada pedida? */
      vale: function (q) { var b = A.bonoDe(q.que); return b && D.on && !D.sin && perfil && q.modo !== "adv" && D.saldo >= b.c ? b : null; },
      tarjeta: function (hay) {
        if (!D.on && !hay) return "";
        return '<div class="ps-box ac-card"><h2>Impulso</h2>' + (!D.on ? '<p class="sub">Esta historia tiene modo activo: haciendo ejercicio ganas bonificadores. El máster lo enciende durante la sesión.</p>' : perfil ? '<p class="ac-pi"><b>' + D.saldo + "</b> de " + A.PI.cartera + " PI</p>" : "<p>Haz una serie corta de ejercicio y gana bonificadores para tu personaje. Solo si quieres.</p>") +
          '<div class="bar"><button type="button" data-ac-abre="1"' + (D.on ? ' class="pri"' : "") + ">" + (!perfil ? "Elegir mis ejercicios" : D.on ? "Ganar o gastar" : "Cambiar mis ejercicios") + "</button></div></div>";
      }
    };
  }
  g.ACTIVO_UI = { crea: crea, camara: function (si) { CAMARA = si === true; } };
})(window);
