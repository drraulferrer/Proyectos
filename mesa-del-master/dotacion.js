/* Con qué empieza un personaje de la SRD 5.2.1: subclase, trucos y conjuros preparados, y el equipo de su clase y su
   trasfondo (opción A). Los de nivel 1 son los que la SRD recomienda; los demás, una selección de la lista de la clase.
   Lo usan la invitación (guia.js) y el revisor de fichas (ficha.js). Datos: SRD 5.2.1, CC BY 4.0. */
(function (g) {
  "use strict";
  var NIVEL_SUB = 3;

  /* [trucos, nivel 1, nivel 2…], por orden de preferencia. Los que da la subclase se saltan. */
  var ELIGE = {
    "Bardo": [["Luces danzantes", "Burla dañina", "Ilusión menor", "Mano de mago"],
      ["Hechizar persona", "Rociada de color", "Susurros discordantes", "Palabra de curación", "Fuego feérico", "Curar heridas"], ["Sugestión", "Invisibilidad", "Hacer añicos"], ["Patrón hipnótico", "Disipar magia", "Terror", "Don de lenguas"], ["Polimorfar", "Puerta dimensional", "Invisibilidad mejorada"],
      ["Dominar persona", "Curar heridas en masa", "Restablecimiento mayor", "Escudriñar"], ["Sugestión en masa", "Visión veraz"], ["Teletransporte", "Jaula de fuerza"], ["Dominar monstruo", "Mente en blanco"], ["Presciencia", "Polimorfar verdadero", "Muro prismático"]],
    "Brujo": [["Descarga sobrenatural", "Prestidigitación", "Mano de mago", "Ilusión menor"],
      ["Hechizar persona", "Maleficio", "Reprensión infernal", "Protección contra el bien y el mal"], ["Paso brumoso", "Invisibilidad", "Imagen múltiple"], ["Contrahechizo", "Volar", "Patrón hipnótico"], ["Puerta dimensional", "Destierro", "Marchitar"],
      ["Inmovilizar monstruo", "Escudriñar", "Ensueño", "Engañar", "Círculo de teletransportación", "Atadura planar"]],
    "Clérigo": [["Guía", "Llama sagrada", "Taumaturgia", "Piedad con los moribundos", "Luz"],
      ["Bendición", "Curar heridas", "Saeta guía", "Escudo de fe", "Palabra de curación", "Santuario", "Orden imperiosa"], ["Arma espiritual", "Plegaria de curación", "Inmovilizar persona"], ["Espíritus guardianes", "Disipar magia", "Levantar maldición", "Luz del día"], ["Destierro", "Guardián de la fe", "Libertad de movimiento"],
      ["Golpe flamígero", "Alzar a los muertos", "Comunión", "Escudriñar"], ["Curar", "Festín de héroes"], ["Regenerar", "Resurrección"], ["Aura sagrada", "Campo antimagia"], ["Curar en masa", "Portal", "Resurrección verdadera", "Proyección astral"]],
    "Druida": [["Saber druídico", "Crear llama", "Guía", "Shillelagh"],
      ["Encantar animal", "Curar heridas", "Fuego feérico", "Ola atronadora", "Enmarañar", "Palabra de curación"], ["Rayo de luna", "Pasar sin rastro", "Piel robliza"], ["Llamar al relámpago", "Conjurar animales", "Disipar magia", "Revivir"], ["Polimorfar", "Conjurar seres del bosque", "Muro de fuego"],
      ["Curar heridas en masa", "Conjurar elemental", "Restablecimiento mayor", "Muro de piedra"], ["Curar", "Rayo solar"], ["Regenerar", "Tormenta de fuego"], ["Explosión solar", "Terremoto"], ["Cambiar de forma", "Presciencia", "Tormenta de la venganza", "Resurrección verdadera"]],
    "Explorador": [[],
      ["Curar heridas", "Golpe apresador", "Buenas bayas", "Enmarañar", "Zancada prodigiosa"], ["Pasar sin rastro", "Crecimiento espinoso", "Silencio"], ["Conjurar animales", "Disipar magia", "Revivir"], ["Libertad de movimiento", "Piel pétrea"], ["Comunión con la naturaleza", "Paso arbóreo", "Restablecimiento mayor"]],
    "Hechicero": [["Luz", "Prestidigitación", "Agarre electrizante", "Estallido mágico", "Descarga de fuego", "Mano de mago"],
      ["Manos ardientes", "Detectar magia", "Escudo", "Armadura de mago", "Proyectil mágico", "Dormir"], ["Rayo abrasador", "Paso brumoso", "Telaraña"], ["Bola de fuego", "Contrahechizo", "Acelerar", "Relámpago"], ["Polimorfar", "Puerta dimensional", "Muro de fuego"],
      ["Cono de frío", "Telequinesis", "Dominar persona", "Inmovilizar monstruo"], ["Desintegrar", "Relámpago en cadena"], ["Teletransporte", "Tormenta de fuego"], ["Explosión solar", "Dominar monstruo"], ["Deseo", "Tormenta de meteoritos", "Parar el tiempo", "Portal"]],
    "Mago": [["Luz", "Mano de mago", "Rayo de escarcha", "Descarga de fuego", "Prestidigitación"],
      ["Armadura de mago", "Proyectil mágico", "Dormir", "Ola atronadora", "Detectar magia", "Caída de pluma"], ["Paso brumoso", "Telaraña", "Invisibilidad"], ["Bola de fuego", "Contrahechizo", "Volar", "Disipar magia"], ["Polimorfar", "Puerta dimensional", "Invisibilidad mejorada"],
      ["Muro de fuerza", "Cono de frío", "Telequinesis", "Escudriñar"], ["Desintegrar", "Globo de invulnerabilidad"], ["Teletransporte", "Jaula de fuerza"], ["Laberinto", "Mente en blanco", "Clon"], ["Deseo", "Tormenta de meteoritos", "Parar el tiempo", "Presciencia"]],
    "Paladín": [[],
      ["Heroísmo", "Castigo abrasador", "Curar heridas", "Bendición", "Favor divino", "Orden imperiosa"], ["Restablecimiento menor", "Arma mágica", "Castigo brillante"], ["Revivir", "Círculo mágico", "Levantar maldición"], ["Aura de vida", "Destierro", "Guarda contra la muerte"], ["Alzar a los muertos", "Restablecimiento mayor", "Disipar el bien y el mal"]]
  };

  /* Siempre preparados: no cuentan para el total. [nivel de la clase, conjuros]. */
  var DE_CLASE = {
    "Bardo": [[20, ["Palabra de poder: sanar", "Palabra de poder: matar"]]], "Brujo": [[9, ["Contactar con otro plano"]]], "Druida": [[1, ["Hablar con los animales"]]],
    "Explorador": [[1, ["Marca del cazador"]]], "Paladín": [[2, ["Castigo divino"]], [5, ["Hallar corcel"]]]
  };
  var DE_SUBCLASE = {
    "Patrón infernal": [[3, ["Manos ardientes", "Orden imperiosa", "Rayo abrasador", "Sugestión"]], [5, ["Bola de fuego", "Nube apestosa"]], [7, ["Escudo de fuego", "Muro de fuego"]], [9, ["Geas", "Plaga de insectos"]]],
    "Dominio de la vida": [[3, ["Auxilio", "Bendición", "Curar heridas", "Restablecimiento menor"]], [5, ["Palabra de curación en masa", "Revivir"]], [7, ["Aura de vida", "Guarda contra la muerte"]], [9, ["Curar heridas en masa", "Restablecimiento mayor"]]],
    "Hechicería dracónica": [[3, ["Aliento de dragón", "Alterar el propio aspecto", "Orbe cromático", "Orden imperiosa"]], [5, ["Terror", "Volar"]], [7, ["Hechizar monstruo", "Ojo arcano"]], [9, ["Conocer las leyendas", "Invocar dragón"]]],
    "Juramento de entrega": [[3, ["Escudo de fe", "Protección contra el bien y el mal"]], [5, ["Auxilio", "Zona de la verdad"]], [9, ["Disipar magia", "Señal de esperanza"]], [13, ["Guardián de la fe", "Libertad de movimiento"]], [17, ["Comunión", "Golpe flamígero"]]]
  };
  /* El druida del círculo de la tierra cambia de terreno en cada descanso largo; se empieza por el templado. */
  var TIERRA = "Círculo de la tierra", TERRENOS = {
    templado: [[3, ["Agarre electrizante", "Dormir", "Paso brumoso"]], [5, ["Relámpago"]], [7, ["Libertad de movimiento"]], [9, ["Paso arbóreo"]]],
    arido: [[3, ["Contorno borroso", "Descarga de fuego", "Manos ardientes"]], [5, ["Bola de fuego"]], [7, ["Marchitar"]], [9, ["Muro de piedra"]]],
    polar: [[3, ["Inmovilizar persona", "Nube de oscurecimiento", "Rayo de escarcha"]], [5, ["Tormenta de aguanieve"]], [7, ["Tormenta de hielo"]], [9, ["Cono de frío"]]],
    tropical: [[3, ["Rayo nauseabundo", "Salpicadura ácida", "Telaraña"]], [5, ["Nube apestosa"]], [7, ["Polimorfar"]], [9, ["Plaga de insectos"]]]
  };

  var PAQUETES = {
    "Paquete de artista": "Campana, cantimplora, 3 disfraces, espejo, 8 frascos de aceite, linterna de ojo de buey, mochila, petate, raciones para 9 días y yesquero.",
    "Paquete de erudito": "10 frascos de aceite, 10 hojas de pergamino, lámpara, libro, mochila, pluma, tinta y yesquero.",
    "Paquete de explorador": "10 antorchas, cantimplora, cuerda, 2 frascos de aceite, mochila, petate, raciones para 10 días y yesquero.",
    "Paquete de explorador de mazmorras": "Abrojos, 10 antorchas, cantimplora, cuerda, 2 frascos de aceite, mochila, palanqueta, raciones para 10 días y yesquero.",
    "Paquete de ladrón": "Bolas de metal, campana, cantimplora, cuerda, 7 frascos de aceite, linterna sorda, mochila, palanqueta, raciones para 5 días, 10 velas y yesquero.",
    "Paquete de sacerdote": "Agua bendita, lámpara, manta, mochila, raciones para 7 días, túnica y yesquero."
  };
  var CUERO = "Armadura de cuero", TACHONADO = "Armadura de cuero tachonado", ORO = "Monedas de oro", FLECHAS = "Flechas";
  /* Un texto es un objeto suelto; [nombre, cantidad] es lo que se cuenta o se gasta. */
  var DE_LA_CLASE = {
    "Bárbaro": ["Hacha a dos manos", ["Hacha de mano", 4], "Paquete de explorador", [ORO, 15]],
    "Bardo": [CUERO, ["Daga", 2], "Instrumento musical (a elegir)", "Paquete de artista", [ORO, 19]],
    "Brujo": [CUERO, "Hoz", ["Daga", 2], "Canalizador arcano (orbe)", "Libro de conocimiento oculto", "Paquete de erudito", [ORO, 15]],
    "Clérigo": ["Camisa de malla", "Escudo", "Maza", "Símbolo sagrado", "Paquete de sacerdote", [ORO, 7]],
    "Druida": [CUERO, "Escudo", "Hoz", "Canalizador druídico (bastón)", "Útiles de herborista", "Paquete de explorador", [ORO, 9]],
    "Explorador": [TACHONADO, "Cimitarra", "Espada corta", "Arco largo", [FLECHAS, 20], "Aljaba", "Canalizador druídico (rama de muérdago)", "Paquete de explorador", [ORO, 7]],
    "Guerrero": ["Cota de malla", "Espadón", "Mangual", ["Jabalina", 8], "Paquete de explorador de mazmorras", [ORO, 4]],
    "Hechicero": ["Lanza", ["Daga", 2], "Canalizador arcano (cristal)", "Paquete de explorador de mazmorras", [ORO, 28]],
    "Mago": [["Daga", 2], "Canalizador arcano (bastón)", "Libro de conjuros", "Túnica", "Paquete de erudito", [ORO, 5]],
    "Monje": ["Lanza", ["Daga", 5], "Herramientas de artesano o instrumento musical (a elegir)", "Paquete de explorador", [ORO, 11]],
    "Paladín": ["Cota de malla", "Escudo", "Espada larga", ["Jabalina", 6], "Símbolo sagrado", "Paquete de sacerdote", [ORO, 9]],
    "Pícaro": [CUERO, ["Daga", 2], "Espada corta", "Arco corto", [FLECHAS, 20], "Aljaba", "Herramientas de ladrón", "Paquete de ladrón", [ORO, 8]]
  };
  var DEL_TRASFONDO = {
    "Acólito": ["Suministros de calígrafo", "Libro de oraciones", "Símbolo sagrado", ["Hojas de pergamino", 10], "Túnica", [ORO, 8]],
    "Criminal": [["Daga", 2], "Herramientas de ladrón", "Palanqueta", ["Bolsa", 2], "Ropas de viaje", [ORO, 16]],
    "Erudito": ["Bastón", "Suministros de calígrafo", "Libro de historia", ["Hojas de pergamino", 8], "Túnica", [ORO, 8]],
    "Soldado": ["Lanza", "Arco corto", [FLECHAS, 20], "Juego (a elegir)", ["Útiles de sanador", 10], "Aljaba", "Ropas de viaje", [ORO, 14]]
  };
  var USOS = { "Útiles de sanador": "Diez usos. Con uno estabilizas a una criatura inconsciente con 0 puntos de golpe.", "Libro de conjuros": "Guarda tus conjuros de mago. Elige con el máster los que faltan además de los preparados." };
  var ARMADURAS = [CUERO, TACHONADO, "Camisa de malla", "Cota de malla", "Escudo"];
  /* El arma del equipo con la que ataca: dado y característica. */
  var ARMA = { "Bárbaro": ["1d12", "fue"], "Bardo": ["1d4", "des"], "Brujo": ["1d4", "des"], "Clérigo": ["1d6", "fue"], "Druida": ["1d4", "fue"], "Explorador": ["1d8", "des"], "Guerrero": ["2d6", "fue"], "Hechicero": ["1d4", "des"], "Mago": ["1d4", "des"], "Monje": ["1d6", "des"], "Paladín": ["1d8", "fue"], "Pícaro": ["1d6", "des"] };

  function tiene(o, k) { return !!o && Object.prototype.hasOwnProperty.call(o, k); }
  function flat(v) { return String(v == null ? "" : v).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim(); }
  function acota(n) { n = parseInt(n, 10); return isFinite(n) ? Math.max(1, Math.min(20, n)) : 1; }
  function sinRepetir(L) { return L.filter(function (x, i) { return L.indexOf(x) === i; }); }
  function hasta(L, n) { return (L || []).reduce(function (r, x) { return x[0] <= n ? r.concat(x[1]) : r; }, []); }

  function subclase(clase, nivel, pedida) {
    var P = g.PROGRESION, S = P && P.SUBCLASES;
    if (acota(nivel) < NIVEL_SUB || !tiene(S, clase)) return "";
    return typeof pedida === "string" && pedida.trim() ? pedida.trim() : S[clase];
  }
  function deSub(sub, nivel) {
    if (sub === TIERRA) return hasta(TERRENOS.templado, nivel);
    return tiene(DE_SUBCLASE, sub) ? hasta(DE_SUBCLASE[sub], nivel) : [];
  }
  function siempre(clase, nivel, sub) {
    var n = acota(nivel);
    return sinRepetir((tiene(DE_CLASE, clase) ? hasta(DE_CLASE[clase], n) : []).concat(deSub(sub, n)));
  }
  /* Para revisar una ficha vale cualquiera de los cuatro terrenos. */
  function admite(clase, nivel, sub) {
    var n = acota(nivel), L = siempre(clase, n, sub);
    return sub === TIERRA ? sinRepetir(Object.keys(TERRENOS).reduce(function (r, k) { return r.concat(hasta(TERRENOS[k], n)); }, L)) : L;
  }
  function tope(clase, n) { return clase === "Paladín" || clase === "Explorador" ? Math.min(5, Math.ceil(n / 4)) : Math.min(clase === "Brujo" ? 5 : 9, Math.ceil(n / 2)); }

  /* Recorre los niveles como los recorrería el personaje: lo que gana en cada uno sale del nivel de conjuro más alto que alcanza. */
  function conjuros(clase, nivel, sub) {
    var F = g.FICHA, k = flat(clase), n = acota(nivel), fijos = siempre(clase, n, sub);
    if (!tiene(ELIGE, clase) || !F || !tiene(F.PREP, k)) return [];
    var E = ELIGE[clase], libres = function (L, ya) { return (L || []).filter(function (x) { return ya.indexOf(x) < 0; }); };
    var trucos = libres(E[0], fijos).slice(0, tiene(F.TRUCOS, k) ? F.TRUCOS[k][n - 1] : 0), sale = [];
    for (var i = 1; i <= n; i++) {
      for (var nc = tope(clase, i); nc > 0 && sale.length < F.PREP[k][i - 1]; nc--) sale = sale.concat(libres(E[nc], fijos.concat(sale)).slice(0, F.PREP[k][i - 1] - sale.length));
    }
    return trucos.concat(fijos, sale);
  }

  function uso(n) {
    if (tiene(PAQUETES, n)) return PAQUETES[n];
    if (tiene(USOS, n)) return USOS[n];
    if (ARMADURAS.indexOf(n) >= 0) return "La CA de la ficha ya la cuenta.";
    var A = g.PROGRESION && g.PROGRESION.ARMAS, a = (A || []).filter(function (x) { return x.n === n; })[0];
    return a ? "Arma: " + [a.d + " " + a.t, a.p].filter(Boolean).join(", ") + "." : "";
  }
  function equipo(clase, trasfondo) {
    var L = (tiene(DE_LA_CLASE, clase) ? DE_LA_CLASE[clase] : []).concat(tiene(DE_LA_CLASE, clase) && tiene(DEL_TRASFONDO, trasfondo) ? DEL_TRASFONDO[trasfondo] : []), orden = [], suma = {};
    L.forEach(function (x) {
      var n = typeof x === "string" ? x : x[0], c = typeof x === "string" ? null : x[1];
      if (!tiene(suma, n)) { suma[n] = { c: c, v: 1 }; orden.push(n); } else suma[n] = { c: c == null ? null : suma[n].c + c, v: suma[n].v + 1 };
    });
    return orden.map(function (n) {
      var s = suma[n], o = { n: n }, u = [s.c == null && s.v > 1 ? "Llevas " + s.v + "." : "", uso(n)].filter(Boolean).join(" ");
      if (s.c != null) o.c = s.c;
      if (u) o.u = u;
      return o;
    });
  }
  /* El equipo de partida de un personaje que ya está en el grupo y no lleva objetos: su mochila nueva, o null si no procede.
     Si ya tiene dinero, o se le repartió el de partida (p.din), las monedas de la clase no se suman. */
  function clave(t) { return String(t == null ? "" : t).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().split(/[\/(,]/)[0].replace(/\d+/g, "").trim(); }
  function busca(tabla, t) { var k = clave(t); return Object.keys(tabla).filter(function (n) { return clave(n) === k; })[0] || ""; }
  function esMoneda(o) { return /^monedas? de /i.test(String(o && o.n)); }
  function inicial(p) {
    var lleva = p && Array.isArray(p.mochila) ? p.mochila : [], cl = p ? busca(DE_LA_CLASE, p.cls) : "";
    if (!cl || !lleva.every(esMoneda)) return null;
    var tr = busca(DEL_TRASFONDO, p.bg), sinOro = lleva.length > 0 || !!p.din;
    var L = equipo(cl, tr).filter(function (o) { return !sinOro || !esMoneda(o); }).map(function (o) { return { n: o.n, c: o.c == null ? null : o.c, u: o.u || "" }; });
    return { clase: cl, trasfondo: tr, mochila: lleva.concat(L) };
  }
  function danio(clase, ab) {
    if (!tiene(ARMA, clase)) return "";
    var a = ARMA[clase], m = Math.floor(((ab && ab[a[1]] || 10) - 10) / 2);
    return a[0] + (m > 0 ? "+" + m : m < 0 ? String(m) : "");
  }
  /* o: { clase, trasfondo, nivel, ab, sub } → lo que se suma a la ficha; solo lleva lo que ese personaje tiene. */
  function dota(o) {
    var s = subclase(o.clase, o.nivel, o.sub), c = conjuros(o.clase, o.nivel, s), e = equipo(o.clase, o.trasfondo), d = danio(o.clase, o.ab), r = {};
    if (s) r.sub = s;
    if (c.length) r.conj = c;
    if (e.length) r.equipo = e;
    if (d) r.dmg = d;
    return r;
  }

  g.DOTACION = { dota: dota, subclase: subclase, conjuros: conjuros, siempre: siempre, admite: admite, equipo: equipo, inicial: inicial, ORO: ORO, NIVEL_SUB: NIVEL_SUB };
})(typeof window !== "undefined" ? window : globalThis);
