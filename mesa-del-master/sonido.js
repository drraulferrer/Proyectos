/* Crónicas D&D: catálogo de ambientes, efectos y músicas, y lo que se puede guardar o mandar de ellos.
   No toca el audio (eso es altavoz.js): lo usan la página del máster, la de los jugadores y el servidor. */
(function (g) {
  "use strict";
  var tiene = function (o, k) { return Object.prototype.hasOwnProperty.call(o, k); };
  var esObj = function (o) { return !!o && typeof o === "object" && !Array.isArray(o); };
  var MIO = /^mio:[a-z0-9]{1,24}$/;
  var COLA = 0.25; // segundos de repuesto a cada lado de los bucles cap-*

  /* id: [nombre, grupo, archivos]. Sin grupo no tiene botón: suena solo cuando toca. */
  var EF = {
    espadas: ["Espadas", "combate", ["sfx-espadas1.m4a", "sfx-espadas2.m4a", "sfx-espadas3.m4a"]],
    tajo: ["Tajo", "combate", ["sfx-tajo1.m4a", "sfx-tajo2.m4a"]],
    golpe: ["Golpe", "combate", ["sfx-golpe1.mp3", "sfx-golpe2.mp3", "sfx-golpe3.mp3"]],
    filo: ["Desenvainar", "combate", ["sfx-filo.m4a"]],
    flecha: ["Flecha", "combate", ["sfx-flecha.m4a"]],
    escudo: ["Escudo", "combate", ["sfx-escudo.m4a"]],
    cae: ["Caída", "combate", ["sfx-cae.mp3"]],
    canon: ["Cañonazo", "combate", ["sfx-canon.m4a"]],
    puerta: ["Puerta", "puertas", ["sfx-puerta.m4a"]],
    chirrido: ["Chirrido", "puertas", ["sfx-chirrido.m4a"]],
    portazo: ["Portazo", "puertas", ["sfx-portazo.m4a"]],
    cerradura: ["Cerradura", "puertas", ["sfx-cerradura.m4a"]],
    llaves: ["Llaves", "puertas", ["sfx-llaves.m4a"]],
    cofre: ["Cofre", "puertas", ["sfx-cofre.m4a"]],
    trampa: ["Trampa", "puertas", ["sfx-trampa.m4a"]],
    cadenas: ["Cadenas", "puertas", ["sfx-cadenas.m4a"]],
    rocas: ["Rocas", "puertas", ["sfx-rocas.m4a"]],
    astillas: ["Madera rota", "puertas", ["sfx-astillas.m4a"]],
    cristal: ["Cristal roto", "puertas", ["sfx-cristal.m4a"]],
    conjuro: ["Conjuro", "magia", ["sfx-conjuro.mp3"]],
    magia: ["Magia", "magia", ["sfx-magia.mp3"]],
    fuego: ["Fuego", "magia", ["sfx-fuego.m4a"]],
    hielo: ["Hielo", "magia", ["sfx-hielo.m4a"]],
    trueno: ["Trueno", "magia", ["sfx-trueno.m4a"]],
    energia: ["Energía", "magia", ["sfx-energia.m4a"]],
    espectro: ["Espectro", "magia", ["sfx-espectro.m4a"]],
    gong: ["Gong", "magia", ["sfx-gong.m4a"]],
    rugido: ["Rugido", "criaturas", ["sfx-rugido.m4a"]],
    trol: ["Trol", "criaturas", ["sfx-trol.m4a"]],
    bestia: ["Bestia", "criaturas", ["sfx-bestia.m4a"]],
    grunido: ["Gruñido", "criaturas", ["sfx-grunido.m4a"]],
    aullido: ["Aullido", "criaturas", ["sfx-aullido.m4a"]],
    ladrido: ["Ladrido", "criaturas", ["sfx-ladrido.m4a"]],
    limo: ["Limo", "criaturas", ["sfx-limo.m4a"]],
    pisada: ["Pisada", "criaturas", ["sfx-pisada.m4a"]],
    grito: ["Grito", "criaturas", ["sfx-grito.m4a"]],
    ronquido: ["Ronquido", "criaturas", ["sfx-ronquido.m4a"]],
    brindis: ["Brindis", "ciudad", ["sfx-brindis.m4a"]],
    vajilla: ["Vajilla", "ciudad", ["sfx-vajilla.m4a"]],
    monedas: ["Monedas", "ciudad", ["sfx-monedas.mp3"]],
    aplausos: ["Aplausos", "ciudad", ["sfx-aplausos.m4a"]],
    campana: ["Campana", "ciudad", ["sfx-campana.m4a"]],
    caballo: ["Caballo", "ciudad", ["sfx-caballo.m4a"]],
    yunque: ["Yunque", "ciudad", ["sfx-yunque.m4a"]],
    pagina: ["Pasar página", "ciudad", ["sfx-pagina.m4a"]],
    chapuzon: ["Chapuzón", "ciudad", ["sfx-chapuzon.m4a"]],
    gaviota: ["Gaviota", "ciudad", ["sfx-gaviota.m4a"]],
    madera: ["Crujido", "", ["sfx-madera.m4a"]],
    dado: ["Dado", "", ["sfx-dado1.mp3", "sfx-dado2.mp3"]],
    critico: ["Crítico", "", ["sfx-critico.mp3"]],
    fallo: ["Fallo", "", ["sfx-fallo.mp3"]],
    herido: ["Herido", "", ["sfx-herido.mp3"]],
  };
  var EFECTOS = {};
  Object.keys(EF).forEach(function (k) { EFECTOS[k] = { id: k, n: EF[k][0], g: EF[k][1], f: EF[k][2] }; });
  var GRUPOS = [{ id: "combate", n: "Combate" }, { id: "puertas", n: "Puertas y trampas" }, { id: "magia", n: "Magia" }, { id: "criaturas", n: "Criaturas" }, { id: "ciudad", n: "Taberna y ciudad" }];
  function delGrupo(id) { return Object.keys(EFECTOS).map(function (k) { return EFECTOS[k]; }).filter(function (e) { return e.g === id; }); }

  /* Fondos en bucle: nombre, archivo y duración exacta del bucle (0: el archivo entero). */
  var FONDO = {
    pantano: ["Pantano", 24], grillos: ["Grillos", 10], gentio: ["Gentío", 24], pub: ["Conversaciones", 30], rio: ["Corriente", 24], burbujas: ["Burbujas", 6],
    cueva: ["Eco de cueva", 30], abismo: ["Profundidades", 30], gotera: ["Goteras", 18], fuego: ["Fuego", 24], chapoteo: ["Agua contra el casco", 8],
  };
  function propio(k, n) { return { id: "base", n: n, f: "amb-" + k + ".mp3", L: 0, v: 1 }; }
  function viejo(k, n, v) { return { id: "f-" + k, n: n, f: "amb-" + k + ".mp3", L: 0, v: v }; }
  function fondo(k, v) { return { id: k, n: FONDO[k][0], f: "cap-" + k + ".m4a", L: FONDO[k][1], v: v }; }
  function suelto(k, v, cada, n) { return { id: k, n: n || EFECTOS[k].n, s: k, v: v, cada: cada }; }

  var AMBIENTES = {
    silencio: { n: "Silencio", capas: [] },
    lluvia: { n: "Lluvia", capas: [propio("lluvia", "Lluvia"), suelto("trueno", 0.25, 45, "Truenos lejanos")] },
    tormenta: { n: "Tormenta", capas: [propio("tormenta", "Tormenta"), viejo("viento", "Viento", 0.5), suelto("trueno", 0.6, 20, "Truenos")] },
    mazmorra: { n: "Mazmorra", capas: [propio("mazmorra", "Mazmorra"), suelto("cadenas", 0.25, 35), suelto("rocas", 0.3, 50, "Piedras que caen"), suelto("chirrido", 0.2, 70, "Una puerta lejana")] },
    bosque: { n: "Bosque", capas: [propio("bosque", "Pájaros"), viejo("viento", "Viento", 0.25), suelto("madera", 0.25, 35, "Ramas")] },
    taberna: { n: "Taberna", capas: [propio("taberna", "Taberna"), fondo("pub", 0.4), suelto("vajilla", 0.3, 14), suelto("brindis", 0.35, 28), suelto("puerta", 0.25, 60)] },
    hoguera: { n: "Hoguera", capas: [propio("hoguera", "Hoguera"), fondo("grillos", 0.3), suelto("aullido", 0.12, 80, "Aullido lejano")] },
    viento: { n: "Viento", capas: [propio("viento", "Viento"), suelto("aullido", 0.12, 90, "Aullido lejano")] },
    puerto: { n: "Puerto y mar", capas: [propio("puerto", "Mar"), suelto("gaviota", 0.3, 25, "Gaviotas"), suelto("campana", 0.25, 55), suelto("madera", 0.3, 22, "Madera que cruje")] },
    misterio: { n: "Misterio", capas: [propio("misterio", "Misterio"), suelto("espectro", 0.25, 40, "Susurros")] },
    combate: { n: "Combate", capas: [propio("combate", "Tambores"), suelto("espadas", 0.3, 9, "Espadas"), suelto("grito", 0.15, 30, "Gritos")] },
    cripta: { n: "Cripta", capas: [fondo("abismo", 0.9), fondo("gotera", 0.4), suelto("espectro", 0.3, 35, "Susurros"), suelto("gong", 0.12, 75), suelto("rocas", 0.25, 50, "Piedras que caen")] },
    cueva: { n: "Cueva", capas: [fondo("cueva", 0.9), fondo("gotera", 0.6), suelto("rocas", 0.3, 40, "Piedras que caen"), suelto("bestia", 0.1, 90, "Algo se mueve")] },
    pantano: { n: "Pantano", capas: [fondo("pantano", 1), fondo("grillos", 0.35), fondo("burbujas", 0.3), suelto("limo", 0.3, 22, "Barro"), suelto("chapuzon", 0.2, 45, "Chapoteo")] },
    rio: { n: "Río", capas: [fondo("rio", 0.9), viejo("bosque", "Pájaros", 0.35), suelto("chapuzon", 0.2, 40, "Un pez")] },
    noche: { n: "Noche", capas: [fondo("grillos", 0.8), viejo("viento", "Viento", 0.3), suelto("aullido", 0.15, 60, "Aullido lejano"), suelto("madera", 0.2, 45, "Ramas")] },
    mercado: { n: "Mercado", capas: [fondo("gentio", 0.8), suelto("monedas", 0.35, 12), suelto("yunque", 0.25, 16, "Herrero"), suelto("caballo", 0.25, 50), suelto("ladrido", 0.2, 45, "Perro"), suelto("campana", 0.2, 80)] },
    castillo: { n: "Castillo", capas: [fondo("fuego", 0.7), viejo("viento", "Viento en las almenas", 0.35), suelto("portazo", 0.15, 55, "Puertas lejanas"), suelto("escudo", 0.12, 45, "Guardias"), suelto("campana", 0.15, 90)] },
    templo: { n: "Templo", capas: [viejo("misterio", "Eco", 0.5), fondo("fuego", 0.35), suelto("gong", 0.25, 45), suelto("pagina", 0.25, 30, "Páginas")] },
    barco: { n: "Barco", capas: [viejo("puerto", "Mar", 0.7), fondo("chapoteo", 0.7), viejo("viento", "Viento", 0.4), suelto("madera", 0.45, 9, "Madera que cruje"), suelto("gaviota", 0.2, 45, "Gaviotas")] },
    desierto: { n: "Desierto", capas: [viejo("viento", "Viento", 0.9), suelto("rocas", 0.2, 45, "Piedras"), suelto("caballo", 0.12, 90, "Una caravana")] },
    batalla: { n: "Campo de batalla", capas: [viejo("combate", "Tambores", 0.8), fondo("gentio", 0.5), suelto("espadas", 0.45, 5), suelto("grito", 0.25, 14, "Gritos"), suelto("canon", 0.3, 30, "Cañones"), suelto("caballo", 0.25, 35, "Caballería")] },
    abismo: { n: "Profundidades", capas: [fondo("abismo", 1), fondo("fuego", 0.4), fondo("burbujas", 0.25), suelto("rugido", 0.15, 45, "Rugidos"), suelto("cadenas", 0.25, 30)] },
  };

  /* id: [nombre, se repite]. */
  var MU = { taberna: ["La vieja posada", 1], fiesta: ["Banquete", 1], trovador: ["El trovador", 1], mercado: ["Día de mercado", 1], viaje: ["De viaje", 1], caravana: ["Caravana", 1], luna: ["Luna creciente", 1],
    tinieblas: ["Tinieblas", 1], batalla: ["Batalla", 1], epica: ["Batalla épica", 1], lamento: ["Lamento", 1], victoria: ["Victoria", 0], derrota: ["Derrota", 0] };
  var MUSICAS = {};
  Object.keys(MU).forEach(function (k) { MUSICAS[k] = { id: k, n: MU[k][0], f: "mus-" + k + ".m4a", rep: !!MU[k][1] }; });

  function hayAmb(k) { return typeof k === "string" && tiene(AMBIENTES, k); }
  function hayMus(k) { return typeof k === "string" && tiene(MUSICAS, k); }
  function hayEf(k) { return typeof k === "string" && tiene(EFECTOS, k); }
  function archivos() {
    var o = {};
    Object.keys(EFECTOS).forEach(function (k) { EFECTOS[k].f.forEach(function (f) { o[f] = 1; }); });
    Object.keys(AMBIENTES).forEach(function (k) { AMBIENTES[k].capas.forEach(function (c) { if (c.f) o[c.f] = 1; }); });
    Object.keys(MUSICAS).forEach(function (k) { o[MUSICAS[k].f] = 1; });
    return Object.keys(o);
  }

  /* ---- ajustes de cada capa: [volumen de 0 a 2, frecuencia: 0 nunca, 0.5 poco, 1 normal, 2 mucho] ---- */
  function num(v, a, b, d) { v = typeof v === "number" && isFinite(v) ? v : d; return Math.max(a, Math.min(b, Math.round(v * 100) / 100)); }
  function ajustes(k, c) {
    var o = {};
    if (!hayAmb(k) || !esObj(c)) return o;
    AMBIENTES[k].capas.forEach(function (x) { if (tiene(c, x.id) && Array.isArray(c[x.id])) o[x.id] = [num(c[x.id][0], 0, 2, 1), num(c[x.id][1], 0, 4, 1)]; });
    return o;
  }
  function capas(k, c) {
    if (!hayAmb(k)) return [];
    var A = ajustes(k, c);
    return AMBIENTES[k].capas.map(function (x) {
      var a = A[x.id] || [1, 1], y = {};
      Object.keys(x).forEach(function (p) { y[p] = x[p]; });
      y.v = x.v * a[0];
      if (x.s) y.cada = a[1] > 0 ? x.cada / a[1] : 0;
      return y;
    }).filter(function (y) { return y.f || y.cada > 0; });
  }

  /* ---- lo que recuerda un lugar: ambiente ("" es según el nombre), música ("" no la cambia, "-" la para) y botones ---- */
  function deLugar(x) {
    x = esObj(x) ? x : {};
    var fx = [];
    (Array.isArray(x.fx) ? x.fx : []).forEach(function (k) { if ((hayEf(k) || typeof k === "string" && MIO.test(k)) && fx.indexOf(k) < 0 && fx.length < 12) fx.push(k); });
    return { a: hayAmb(x.a) ? x.a : "", m: x.m === "-" || hayMus(x.m) || typeof x.m === "string" && MIO.test(x.m) ? x.m : "", fx: fx };
  }
  var LUGAR = [[/taberna|posada|meson|cantina|fonda/, "taberna"], [/cripta|tumba|catacumba|mausoleo|cementerio|sepulcr/, "cripta"], [/cueva|caverna|gruta/, "cueva"], [/mazmorra|sotano|\bminas?\b|alcantarilla|calabozo/, "mazmorra"],
    [/pantano|cienaga|marisma|manglar/, "pantano"], [/mercado|\bplaza\b|\bferia\b|bazar|\baldea\b|\bpueblo\b|\bciudad\b/, "mercado"], [/castillo|fortaleza|alcazar|palacio|salon del trono/, "castillo"], [/barco|navio|galeon|cubierta|bodega del/, "barco"],
    [/puerto|muelle|playa|costa|\bmar\b/, "puerto"], [/desierto|dunas|oasis/, "desierto"], [/bosque|selva|arboleda|\bclaro\b/, "bosque"], [/\brio\b|arroyo|cascada|\bvado\b/, "rio"], [/hoguera|campamento|fogata/, "hoguera"],
    [/campo de batalla|asedio/, "batalla"], [/abismo|infierno|averno/, "abismo"], [/montana|cumbre|\bpaso\b|colina|paramo/, "viento"], [/templo|santuario|monasterio|capilla/, "templo"], [/faro|torre|ruina/, "misterio"]];
  function plano(t) { return String(t == null ? "" : t).toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, ""); }
  function porLugar(titulo, nota) {
    var de = function (t) { for (var i = 0; i < LUGAR.length; i++) if (LUGAR[i][0].test(t)) return LUGAR[i][1]; return ""; };
    return de(plano(titulo)) || de(plano(nota));
  }

  /* ---- lo que viaja a la página de los jugadores ---- */
  function publico(x) {
    x = esObj(x) ? x : {};
    var a = hayAmb(x.a) ? x.a : "silencio", mio = typeof x.m === "string" && MIO.test(x.m) || x.mio === true;
    return { a: a, c: ajustes(a, x.c), m: hayMus(x.m) ? x.m : "", mio: mio };
  }

  /* Los efectos del tablero también van a los móviles. Como los relojes no coinciden, el máster dice hace cuánto
     pulsó cada uno, el servidor lo pasa a su hora y al servirlo vuelve a decir hace cuánto fue. Pasados unos
     segundos ya no se sirve, para que nadie oiga un portazo que sonó antes de que entrara. Los audios del máster
     (mio:…) no viajan: solo existen en su navegador. */
  var FX_VIDA = 12000, FX_MAX = 6, FX_ESPERA = 3000;
  function fxUno(x) { return esObj(x) && hayEf(x.k) && typeof x.n === "number" && isFinite(x.n) && x.n > 0 ? { k: x.k, n: Math.floor(x.n) } : null; }
  function fxLista(L) { return Array.isArray(L) ? L : []; }
  function fxPon(L, ahora) {
    return fxLista(L).map(function (x) { var o = fxUno(x); if (o) o.t = ahora - Math.round(num(x.hace, 0, FX_VIDA, 0)); return o; }).filter(Boolean).slice(-FX_MAX);
  }
  function fxVe(L, ahora) {
    return fxLista(L).map(function (x) {
      var o = fxUno(x), h = o && typeof x.t === "number" && isFinite(x.t) ? Math.max(0, ahora - x.t) : FX_VIDA;
      if (!o || h >= FX_VIDA) return null;
      o.hace = h; return o;
    }).filter(Boolean).slice(-FX_MAX);
  }
  function fxNuevos(L, visto) {
    visto = typeof visto === "number" && isFinite(visto) ? visto : 0;
    var N = fxLista(L).map(function (x) { var o = fxUno(x); if (o) o.hace = num(x.hace, 0, FX_VIDA, 0); return o; }).filter(function (o) { return o && o.n > visto; }).sort(function (a, b) { return a.n - b.n; });
    var antes = N.reduce(function (m, o) { return Math.max(m, o.hace); }, 0);
    return { visto: N.reduce(function (m, o) { return Math.max(m, o.n); }, visto), lista: N.map(function (o) { return { k: o.k, espera: Math.min(FX_ESPERA, Math.round(antes - o.hace)) }; }) };
  }
  function frase(x) {
    var p = publico(x), a = p.a === "silencio" ? "" : AMBIENTES[p.a].n, m = p.m ? "la música «" + MUSICAS[p.m].n + "»" : "";
    return a && m ? a + " y " + m : a || m.replace(/^l/, "L");
  }

  /* ---- lo que pide la IA ---- */
  function marca(t, re) { var m = re.exec(String(t || "")); return m ? plano(m[1]).trim().replace(/[^a-z0-9]+/g, "-") : ""; }
  function pedido(t) {
    var a = marca(t, /\[AMBIENTE:\s*([^\]]+)\]/i), m = marca(t, /\[M[UÚ]SICA:\s*([^\]]+)\]/i);
    return { a: hayAmb(a) ? a : "", m: m === "silencio" || m === "ninguna" ? "-" : hayMus(m) ? m : "" };
  }
  function encargo() {
    return "Para ambientar la escena puedes cambiar el sonido de fondo con una línea exactamente así: [AMBIENTE: nombre], con uno de estos nombres: " + Object.keys(AMBIENTES).filter(function (k) { return k !== "silencio"; }).concat("silencio").join(", ") +
      ". En los momentos señalados puedes poner música con [MUSICA: nombre], con uno de estos nombres: " + Object.keys(MUSICAS).join(", ") + ", o pararla con [MUSICA: silencio].";
  }

  /* ---- el panel de sonido de «Jugar» ---- */
  var ESC = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
  function esc(t) { return String(t == null ? "" : t).replace(/[&<>"']/g, function (c) { return ESC[c]; }); }
  function opc(L, v) { return L.map(function (o) { return '<option value="' + esc(o[0]) + '"' + (o[0] === v ? " selected" : "") + ">" + esc(o[1]) + "</option>"; }).join(""); }
  function listaAmb() { return Object.keys(AMBIENTES).map(function (k) { return [k, AMBIENTES[k].n]; }); }
  function listaMus(mios) { return Object.keys(MUSICAS).map(function (k) { return [k, MUSICAS[k].n]; }).concat((mios || []).filter(function (x) { return x.t === "m"; }).map(function (x) { return ["mio:" + x.id, x.n]; })); }
  function nombreFx(k, mios) { if (hayEf(k)) return EFECTOS[k].n; var x = (mios || []).filter(function (y) { return "mio:" + y.id === k; })[0]; return x ? x.n : ""; }
  function botones(L, mios) { return '<div class="son-g">' + L.map(function (k) { var n = nombreFx(k, mios); return n ? '<button type="button" data-son-fx="' + esc(k) + '">' + esc(n) + "</button>" : ""; }).join("") + "</div>"; }
  function deslizador(k, n, v) { return "<label>" + n + '<input type="range" min="0" max="1" step="0.05" data-son-vol="' + k + '" value="' + num(v, 0, 1, 0.5) + '"></label>'; }
  function panelCapas(e) {
    var C = hayAmb(e.a) ? AMBIENTES[e.a].capas : [], A = ajustes(e.a, e.c);
    if (!C.length) return "";
    return '<details class="son-c" data-son-d="capas"' + (e.ab && e.ab.capas ? " open" : "") + "><summary>Capas de «" + AMBIENTES[e.a].n + "»</summary>" + C.map(function (x) {
      var a = A[x.id] || [1, 1];
      return '<div class="son-capa"><label>' + x.n + '<input type="range" min="0" max="2" step="0.1" data-son-cv="' + x.id + '" value="' + a[0] + '"></label>' +
        (x.s ? '<select data-son-cf="' + x.id + '" aria-label="Frecuencia de ' + x.n + '">' + opc([["0", "Nunca"], ["0.5", "Poco"], ["1", "Normal"], ["2", "Mucho"]], String(a[1])) + "</select>" : "") + "</div>";
    }).join("") + (Object.keys(A).length ? '<button type="button" class="ghost" data-son="capas0">Volver al original</button>' : "") + "</details>";
  }
  function panelLugar(e) {
    if (!e.lugar) return "";
    var L = deLugar(e.lugar.son), n = esc(e.lugar.n), todos = Object.keys(EFECTOS).filter(function (k) { return EFECTOS[k].g; }).concat((e.mios || []).filter(function (x) { return x.t === "e"; }).map(function (x) { return "mio:" + x.id; }));
    return '<div class="ml-sec"><h2>' + n + "</h2>" + (L.fx.length ? botones(L.fx, e.mios) : "") +
      '<details data-son-d="lugar"' + (e.ab && e.ab.lugar ? " open" : "") + "><summary>Al entrar en este lugar</summary>" +
      '<label>Ambiente<select data-son-l="a">' + opc([["", "Según su nombre"]].concat(listaAmb()), L.a) + "</select></label>" +
      '<label>Música<select data-son-l="m">' + opc([["", "Seguir con la que haya"], ["-", "Ninguna"]].concat(listaMus(e.mios)), L.m) + "</select></label>" +
      '<fieldset><legend>Sus botones, hasta 12</legend><div class="son-g">' + todos.map(function (k) { return '<button type="button" class="fchip" data-son-pin="' + esc(k) + '" aria-pressed="' + (L.fx.indexOf(k) >= 0) + '">' + esc(nombreFx(k, e.mios)) + "</button>"; }).join("") + "</div></fieldset></details></div>";
  }
  function panelMios(e) {
    var M = e.mios || [];
    return '<div class="ml-sec"><h2>Tus audios</h2>' + (M.length ? '<ul class="ml-list">' + M.map(function (x) {
      return '<li><span class="t"><b>' + esc(x.n) + '</b><span class="sub">' + (x.t === "m" ? "Música" : "Efecto") + '</span></span><button type="button" class="ghost" data-son-rm="' + esc(x.id) + '" aria-label="Borrar ' + esc(x.n) + '">Borrar</button></li>';
    }).join("") + "</ul>" : "") +
      '<div class="bar"><label class="son-sube">Añadir música<input type="file" accept="audio/*" data-son-f="m"></label><label class="son-sube">Añadir efecto<input type="file" accept="audio/*" data-son-f="e"></label></div>' +
      '<p class="sub">Se guardan solo en este navegador, hasta 20 MB cada uno.</p><p class="sub" id="son-msg" role="status">' + esc(e.msg || "") + "</p></div>";
  }
  function panel(e) {
    var V = e.vol || {}, M = listaMus(e.mios), fxM = (e.mios || []).filter(function (x) { return x.t === "e"; }).map(function (x) { return "mio:" + x.id; });
    return '<div class="ml-sec"><div class="son-f"><h2>Ambiente</h2><button type="button" data-son="parar">Parar todo</button></div><select data-son="amb" aria-label="Ambiente">' + opc(listaAmb(), e.a) + "</select>" + deslizador("a", "Volumen", V.a) + panelCapas(e) +
      (g.TIEMPO ? '<label class="son-cl">Tiempo en la escena<select data-son="cl">' + opc(g.TIEMPO.opciones(), e.cl || "") + "</select></label>" : "") + "</div>" +
      '<div class="ml-sec"><h2>Música</h2><select data-son="mus" aria-label="Música">' + opc([["", "Sin música"]].concat(M), e.m || "") + "</select>" + deslizador("m", "Volumen", V.m) + "</div>" +
      (e.sitio ? '<p class="sub">Los jugadores oyen el ambiente, la música y los efectos del tablero si lo activan en su página. Tus audios solo suenan aquí.</p>' : "") +
      panelLugar(e) +
      '<div class="ml-sec"><h2>Efectos</h2>' + deslizador("e", "Volumen", V.e) + (fxM.length ? "<h3>Tuyos</h3>" + botones(fxM, e.mios) : "") +
      GRUPOS.map(function (g2) { return "<h3>" + g2.n + "</h3>" + botones(delGrupo(g2.id).map(function (x) { return x.id; })); }).join("") + "</div>" + panelMios(e);
  }

  g.SONIDO = { COLA: COLA, EFECTOS: EFECTOS, GRUPOS: GRUPOS, AMBIENTES: AMBIENTES, MUSICAS: MUSICAS, MIO: MIO, delGrupo: delGrupo, archivos: archivos, ajustes: ajustes, capas: capas,
    deLugar: deLugar, porLugar: porLugar, publico: publico, FX_VIDA: FX_VIDA, FX_MAX: FX_MAX, fxPon: fxPon, fxVe: fxVe, fxNuevos: fxNuevos, frase: frase, pedido: pedido, encargo: encargo, panel: panel };
})(typeof window !== "undefined" ? window : globalThis);
