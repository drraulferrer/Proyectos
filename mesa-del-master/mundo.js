/* Crónicas D&D: el mundo compartido. Todas las historias de la mesa ocurren en el mismo mundo: unas leyes que no
   cambian de una historia a otra, regiones para cada tipo de aventura, ciudades, facciones y las personas que el
   grupo ha ido conociendo. El mundo crece con lo que inventa cada historia y recuerda lo que pasó en ellas.
   Las leyes describen la ambientación, nunca las mecánicas: las reglas de juego siguen siendo las de D&D 5.5.
   Sin dependencias y sin tocar la página: se carga como script normal (window.MUNDO) y se prueba con node --test. */
(function (g) {
  "use strict";

  var MAX = { rules: 40, regions: 30, places: 300, factions: 80, people: 400, facts: 200 };
  var ESTADOS = ["neutral", "aliado", "hostil", "muerto"];
  var RUINA = /destru|arras|hundid|abandon|quemad|en ruinas/;
  var n = 0;

  var PAPEL = 200, DONDE = 120;
  var PAPEL_VIEJO = 70;   /* antes se guardaban 80 letras, a veces a media palabra */
  function id() { n += 1; return "m" + Date.now().toString(36) + n.toString(36) + Math.random().toString(36).slice(2, 6); }
  function txt(v, max) { return typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, max || 200) : ""; }
  /* Lo que no cabe se corta en el final de una frase o, si no lo hay cerca, entre dos palabras: nunca a media palabra. */
  function corta(v, max) {
    var t = typeof v === "string" ? v.replace(/\s+/g, " ").trim() : "", abre = function (x) { return x.split("«").length > x.split("»").length; };
    if (t.length <= max) return t;
    var c = t.slice(0, max - 1), f = (c.match(/^.*[.!?»](?= |$)/) || [""])[0];
    if (/[.!?]»?$/.test(f) && f.length >= max / 2 && !abre(f)) return f;
    if (t.charAt(max - 1) !== " " && c.indexOf(" ") > 0) c = c.slice(0, c.lastIndexOf(" "));
    if (abre(c) && c.length + 2 > max) c = c.slice(0, Math.max(c.lastIndexOf(" "), 0) || max - 2);
    c = c.replace(/[\s,;:.«(]+$/, "");
    return c + (abre(c) ? "…»" : "…");
  }
  function lista(v) { return Array.isArray(v) ? v : []; }
  function obj(v) { return v && typeof v === "object" && !Array.isArray(v) ? v : null; }
  function clave(t) { return String(t == null ? "" : t).toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9ñ]+/g, " ").trim(); }
  function buscar(L, nombre) { var k = clave(nombre); if (!k) return null; for (var i = 0; i < L.length; i++) if (clave(L[i].name) === k) return L[i]; return null; }
  /* El mismo papel, uno de los dos cortado o con menos detalle. La última palabra de uno cortado puede estar a medias: no cuenta. */
  function mismoPapel(a, b) {
    var x = clave(a), y = clave(b), c = x.length < y.length ? x : y, l = c === x ? y : x;
    if (c.length >= PAPEL_VIEJO) return l.indexOf(c.slice(0, c.lastIndexOf(" ") + 1)) === 0;
    return l.indexOf(c) === 0 && (l.length === c.length || l.charAt(c.length) === " ");
  }
  function papelDe(viejo, nuevo) { return !viejo || (nuevo.length > viejo.length && mismoPapel(viejo, nuevo)) ? nuevo : viejo; }
  function copia(o, cambios) { var r = {}, k; for (k in o) if (Object.prototype.hasOwnProperty.call(o, k)) r[k] = o[k]; for (k in cambios) if (Object.prototype.hasOwnProperty.call(cambios, k)) r[k] = cambios[k]; return r; }
  function sinRepetir(L, max) { var vistos = {}; return L.filter(function (x) { var k = clave(x.name); if (!k || vistos[k]) return false; vistos[k] = true; return true; }).slice(0, max); }

  /* Nombres del mapa que el máster ha movido a mano: "mapa|nombre" -> [x, y] en porcentaje de la imagen. */
  function pines(o) {
    var r = {}; o = obj(o) || {};
    Object.keys(o).slice(0, 400).forEach(function (k) {
      var v = o[k];
      if (k === "__proto__" || k.length > 120 || !Array.isArray(v) || v.length !== 2 || !isFinite(v[0]) || !isFinite(v[1]) || typeof v[0] !== "number" || typeof v[1] !== "number") return;
      r[k] = [Math.max(0, Math.min(100, v[0])), Math.max(0, Math.min(100, v[1]))];
    });
    return r;
  }

  /* ---- el mundo base ---- */
  function semilla() {
    var R = function (i, name, tipos, desc) { return { id: "r" + i, name: name, desc: desc, tipos: tipos }; };
    var P = function (i, name, kind, region, desc) { return { id: "p" + i, name: name, kind: kind, region: region, desc: desc, st: "", by: "" }; };
    var F = function (i, name, where, desc) { return { id: "f" + i, name: name, desc: desc, where: where }; };
    return {
      v: 1, name: "Oreval",
      desc: "Un continente de ciudades libres levantado sobre las ruinas del Imperio de Tarsim, caído hace trescientos años.",
      rules: [
        "Las reglas de juego son las de D&D 5.5. Estas leyes describen el mundo y no cambian ninguna mecánica.",
        "El Imperio de Tarsim cayó hace trescientos años en una sola noche, la Noche de Ceniza. Nadie sabe por qué. Sus ruinas, sus calzadas y sus máquinas aparecen por todo el continente.",
        "No hay un rey único. Las ciudades se gobiernan solas y se obligan entre sí por el Pacto de Almenara, que prohíbe la guerra abierta entre firmantes y poco más.",
        "La magia es conocida y está mal vista fuera de las ciudades. Quien lanza conjuros en público lo paga en miradas, en precios y a veces en denuncias.",
        "Los dioses no caminan por el mundo. Responden con señales y a través de sus clérigos, y nadie vivo ha visto a uno.",
        "Los muertos no vuelven sin precio. Devolver la vida a alguien es raro, caro y deja rastro: quien murió en una historia sigue muerto en las demás salvo que una historia cuente cómo volvió.",
        "Los otros planos solo tocan Oreval en las Islas Errantes y en los umbrales que dejó Tarsim. Un portal en cualquier otro sitio es una noticia.",
        "Se viaja a pie, a caballo o en barco. De Almenara a cualquier región vecina hay entre cuatro y diez días de camino; cruzar el continente lleva más de un mes.",
        "Todos hablan común. La moneda es la pieza de oro acuñada en Almenara, que se acepta en todas partes."
      ].map(function (t, i) { return { id: "l" + (i + 1), t: t }; }),
      regions: [
        R(1, "La Corona", "intriga, investigación, crimen, política", "Llanura fértil en el centro del continente, con Almenara en medio. Gremios, casas nobles y tribunales."),
        R(2, "Costa de Sal", "mar, piratería, comercio, contrabando", "Litoral de puertos, faros y acantilados al oeste. Quien manda en un puerto manda en lo que entra."),
        R(3, "Las Marcas", "guerra, asedios, mercenarios, frontera", "Tierras de frontera al este, disputadas entre señores que no firmaron el Pacto. Fortalezas y aldeas quemadas."),
        R(4, "Bosque Hondo", "naturaleza, feéricos, misterio antiguo", "Bosque viejo al sur de La Corona. Los caminos cambian de sitio y los aldeanos dejan ofrendas en los claros."),
        R(5, "Los Dientes", "mazmorras, minas, dragones, tesoros", "Cordillera del norte, horadada por minas enanas y por galerías de Tarsim que nadie ha terminado de recorrer."),
        R(6, "Yermo de Ceniza", "exploración, ruinas, supervivencia, arqueología", "Desierto gris al sureste, donde estuvo el corazón del Imperio. Ciudades enterradas y oasis con dueño. Hacia la costa se deshace en la Ciénaga de Vela."),
        R(7, "Ciénaga de Vela", "terror, no muertos, maldiciones", "Marisma de niebla al sureste, donde el Yermo de Ceniza toca el mar. Los pueblos encienden velas en las ventanas y no explican a los forasteros por qué."),
        R(8, "Norte Blanco", "supervivencia, gigantes, viajes largos", "Tundra y hielo más allá de Los Dientes. Clanes nómadas y un invierno que dura ocho meses."),
        R(9, "La Hondura", "subsuelo, mazmorras, criaturas extrañas", "Red de cavernas bajo todo el continente. Se entra por minas, pozos y sótanos de ruinas de Tarsim."),
        R(10, "Islas Errantes", "planos, viajes, lo extraño, magia salvaje", "Archipiélago del mar del oeste que no aparece dos veces en el mismo sitio de la carta. Aquí los otros planos quedan cerca.")
      ],
      places: [
        P(1, "Almenara", "capital", "La Corona", "La ciudad más grande de Oreval, sede del Pacto. Siete barrios, cada uno con su gremio, y una ceca que acuña la moneda de todos."),
        P(2, "Vado del Rey", "villa", "La Corona", "Villa de mercado en el cruce de las calzadas del sur. Feria de ganado y un puente de Tarsim que nadie ha conseguido reparar ni derribar."),
        P(3, "Puerto Brasa", "ciudad", "Costa de Sal", "Puerto de pescadores y contrabandistas, con un faro viejo sobre el acantilado y un barrio entero construido con maderas de naufragio."),
        P(4, "Salmedina", "ciudad", "Costa de Sal", "Puerto rico del sur, de casas blancas y almacenes de especias. Las familias navieras se casan entre sí y se arruinan entre sí."),
        P(5, "Fuerte Cárdeno", "fortaleza", "Las Marcas", "Fortaleza de piedra roja que ha cambiado de señor cinco veces en veinte años. Su guarnición cobra de quien pague."),
        P(6, "Tresaguas", "aldea", "Las Marcas", "Aldea en la confluencia de tres ríos, quemada y reconstruida tantas veces que sus vecinos guardan las vigas numeradas."),
        P(7, "Claro de Tejo", "aldea", "Bosque Hondo", "Aldea de leñadores alrededor de un tejo milenario. Nadie tala sin permiso del Círculo."),
        P(8, "Hondafragua", "ciudad", "Los Dientes", "Ciudad enana excavada en la montaña, de forjas que no se apagan. Sus niveles inferiores dan a galerías de Tarsim tapiadas."),
        P(9, "Paso del Cuervo", "posada", "Los Dientes", "Posada fortificada en el único paso de carros hacia el norte. Terreno neutral por costumbre."),
        P(10, "Oasis de Tarsim", "ciudad", "Yermo de Ceniza", "Ciudad de tiendas y adobe junto a la única fuente grande del Yermo, levantada sobre una plaza imperial que asoma entre la arena."),
        P(11, "Malvela", "pueblo", "Ciénaga de Vela", "Pueblo sobre pilotes en mitad de la marisma. Una vela en cada ventana desde el anochecer y un cementerio más grande que el pueblo."),
        P(12, "Hielo Quieto", "campamento", "Norte Blanco", "Campamento de invierno de los clanes, en un lago helado. En verano no queda nada."),
        P(13, "Mercado Ciego", "ciudad", "La Hondura", "Mercado subterráneo sin luz propia, a dos días bajo Hondafragua. Se comercia a tientas y se paga por adelantado."),
        P(14, "Farallón", "puerto", "Islas Errantes", "El único puerto de las Islas que siempre está donde dicen las cartas. Posadas para navegantes que esperan a que aparezca su isla."),
        P(15, "Vado de Junquera", "pueblo", "Ciénaga de Vela", "Pueblo de pescadores, cesteros y barqueros en la orilla del Marjal de las Garzas. Vive de la Calzada de los Juncos, el camino de piedra y tablones que cruza el marjal."),
        P(16, "Torre del Farol Verde", "torre", "Ciénaga de Vela", "Torre en mitad del marjal. Su farero mantiene encendida una luz verde que, según los viejos, «tiene quietos a los del fondo».")
      ],
      pins: {},
      factions: [
        F(1, "El Pacto", "Almenara", "Consejo de las ciudades firmantes. Arbitra disputas, mantiene las calzadas y manda a sus alguaciles donde nadie más quiere ir."),
        F(2, "Gremio de Faros", "Puerto Brasa", "Hermandad de fareros, prácticos y cartógrafos. Saben qué barco entra en cada puerto y venden esa información."),
        F(3, "Orden de la Ceniza", "Oasis de Tarsim", "Guardianes de las ruinas del Imperio. Creen que lo que acabó con Tarsim sigue enterrado y que excavar es despertarlo."),
        F(4, "La Mano Parda", "Almenara", "Red de ladrones, peristas y recaderos con casa en cada ciudad. Roban a los ricos y cobran protección a los demás."),
        F(5, "Círculo de Tejo", "Claro de Tejo", "Druidas y guardabosques del Bosque Hondo. Negocian con lo que vive en el bosque para que no salga de él."),
        F(6, "Compañía de las Marcas", "Fuerte Cárdeno", "Mercenarios que alquilan su lanza al mejor postor de la frontera. Cumplen los contratos al pie de la letra."),
        F(7, "Los Callados", "Malvela", "Culto que vela a los muertos de la ciénaga. Unos dicen que los guardan y otros que los llaman.")
      ],
      people: [], facts: []
    };
  }

  /* ---- validar ---- */
  function normalizar(o) {
    o = obj(o);
    if (!o || !txt(o.name, 60)) return null;
    var regions = sinRepetir(lista(o.regions).map(function (r) { r = obj(r) || {}; return { id: txt(r.id, 40) || id(), name: txt(r.name, 60), desc: txt(r.desc, 400), tipos: txt(r.tipos, 160) }; }), MAX.regions);
    var reg = function (v) { var r = buscar(regions, v); return r ? r.name : ""; };
    return {
      v: 1, name: txt(o.name, 60), desc: txt(o.desc, 600),
      rules: lista(o.rules).map(function (r) { var t = txt(typeof r === "string" ? r : (obj(r) || {}).t, 500); return t ? { id: txt((obj(r) || {}).id, 40) || id(), t: t } : null; }).filter(Boolean).slice(0, MAX.rules),
      regions: regions,
      places: sinRepetir(lista(o.places).map(function (p) { p = obj(p) || {}; return { id: txt(p.id, 40) || id(), name: txt(p.name, 60), kind: txt(p.kind, 30).toLowerCase() || "lugar", region: reg(p.region), desc: txt(p.desc, 400), st: txt(p.st, 40).toLowerCase(), by: txt(p.by, 90) }; }), MAX.places),
      factions: sinRepetir(lista(o.factions).map(function (f) { f = obj(f) || {}; return { id: txt(f.id, 40) || id(), name: txt(f.name, 60), desc: txt(f.desc, 400), where: txt(f.where, 80) }; }), MAX.factions),
      people: sinRepetir(lista(o.people).map(function (p) { p = obj(p) || {}; return { id: txt(p.id, 40) || id(), name: txt(p.name, 60), role: corta(p.role, PAPEL), where: corta(p.where, DONDE), wants: corta(p.wants, 200), secret: corta(p.secret, 200), st: ESTADOS.indexOf(p.st) >= 0 ? p.st : "neutral", from: lista(p.from).map(function (x) { return txt(x, 90); }).filter(Boolean).slice(-12) }; }), MAX.people),
      facts: lista(o.facts).map(function (f) { f = obj(f) || {}; var x = txt(f.x, 300); return x ? { t: typeof f.t === "number" && isFinite(f.t) ? f.t : 0, s: txt(f.s, 90), x: x } : null; }).filter(Boolean).slice(-MAX.facts),
      pins: pines(o.pins)
    };
  }

  /* ---- lo que el motor recibe del mundo ---- */
  function ctx(w, texto, max) {
    if (!obj(w) || !w.name) return "";
    max = max > 0 ? max : 3500;
    var k = " " + clave(texto) + " ", sale = function (x) { var c = clave(x.name); return !!c && k.indexOf(" " + c + " ") >= 0; };
    var lug = w.places.filter(sale), per = w.people.filter(sale), fac = w.factions.filter(sale);
    var B = ["MUNDO: " + w.name + (w.desc ? ". " + w.desc : ""), "LEYES DEL MUNDO, que ninguna historia puede contradecir:\n" + w.rules.map(function (r) { return "- " + r.t; }).join("\n")];
    if (lug.length) B.push("LUGARES DEL MUNDO QUE APARECEN:\n" + lug.slice(0, 8).map(function (p) { return "- " + p.name + " (" + p.kind + (p.region ? ", " + p.region : "") + (p.st ? ", ahora " + p.st : "") + "): " + p.desc; }).join("\n"));
    if (per.length) B.push("PERSONAS DEL MUNDO QUE APARECEN:\n" + per.slice(0, 8).map(function (p) { return "- " + p.name + " (" + [p.role, p.where, p.st].filter(Boolean).join(", ") + ")" + (p.wants ? ". Quiere: " + p.wants : "") + (p.secret ? ". Secreto: " + p.secret : "") + (p.from.length ? ". Salió en: " + p.from.join(", ") : ""); }).join("\n"));
    if (fac.length) B.push("FACCIONES QUE APARECEN:\n" + fac.slice(0, 6).map(function (f) { return "- " + f.name + (f.where ? " (" + f.where + ")" : "") + ": " + f.desc; }).join("\n"));
    if (w.facts.length) B.push("LO ÚLTIMO QUE HA PASADO EN EL MUNDO:\n" + w.facts.slice(-8).map(function (f) { return "- " + f.x + (f.s ? " («" + f.s + "»)" : ""); }).join("\n"));
    B.push("REGIONES:\n" + w.regions.map(function (r) { var L = w.places.filter(function (p) { return p.region === r.name; }).map(function (p) { return p.name + (p.st ? " (" + p.st + ")" : ""); }); return "- " + r.name + (r.tipos ? " [" + r.tipos + "]" : "") + (L.length ? ": " + L.join(", ") : ""); }).join("\n"));
    var suelto = w.places.filter(function (p) { return !p.region; }).map(function (p) { return p.name; });
    if (suelto.length) B.push("OTROS LUGARES: " + suelto.join(", "));
    if (w.factions.length) B.push("FACCIONES: " + w.factions.map(function (f) { return f.name; }).join(", "));
    var vivos = w.people.filter(function (p) { return p.st !== "muerto"; }), muertos = w.people.filter(function (p) { return p.st === "muerto"; });
    if (muertos.length) B.push("MUERTOS, que no pueden reaparecer vivos: " + muertos.slice(-40).map(function (p) { return p.name; }).join(", "));
    if (vivos.length) B.push("PERSONAS CONOCIDAS: " + vivos.slice(-60).map(function (p) { return p.name + (p.role ? " (" + p.role + ")" : ""); }).join(", "));
    var out = "";
    for (var i = 0; i < B.length; i++) {
      var s = (out ? "\n\n" : "") + B[i];
      if (out.length + s.length <= max) out += s;
      else if (i < 2) { out += s.slice(0, max - out.length); break; }
    }
    return out;
  }

  var FORMA_LUGAR = '{"nombre":"","tipo":"ciudad, aldea, fortaleza, ruina…","region":"nombre exacto de una región","descripcion":"una frase"}';
  var FORMA_FACCION = '{"nombre":"","descripcion":"una frase","donde":""}';

  /* Lo que se añade al encargo de generar una historia: usar el mundo y declarar lo que se inventa. */
  function encargo(w) {
    if (!obj(w) || !w.name) return { reglas: "", forma: "" };
    return {
      reglas: "La aventura ocurre en el mundo de " + w.name + ", que comparten todas las historias de esta mesa. Elige la región que mejor encaje con el tono y sitúa la historia en lugares que ya existen siempre que puedas. " +
        "Respeta las leyes del mundo y lo que ya ha pasado en él. Puedes hacer reaparecer a personas conocidas con el mismo nombre, papel y carácter, nunca a las muertas. " +
        "Si la historia necesita un lugar o una facción que no existe, invéntalo dentro de una región existente y decláralo en «mundo». " + gaceta() + "No cambies de nombre ni de sitio lo que ya existe.\n\n" + ctx(w, "", 4500),
      forma: ',"mundo":{"region":"nombre exacto de la región donde ocurre","lugares_nuevos":[' + FORMA_LUGAR + '],"facciones_nuevas":[' + FORMA_FACCION + '],"conocidos":["nombre de cada persona conocida del mundo que reaparece"]}'
    };
  }

  function lugares(v, w, regiones, porDefecto, ya) {
    return sinRepetir(lista(v).map(function (p) { p = obj(p) || {}; var r = buscar(regiones, p.region); return { name: txt(p.nombre, 60), kind: txt(p.tipo, 30).toLowerCase() || "lugar", region: r ? r.name : porDefecto, desc: txt(p.descripcion, 400) }; })
      .filter(function (p) { return p.name && !buscar(w.places, p.name) && !buscar(ya || [], p.name); }), 12);
  }
  function facciones(v, w) {
    return sinRepetir(lista(v).map(function (f) { f = obj(f) || {}; return { name: txt(f.nombre, 60), desc: txt(f.descripcion, 400), where: txt(f.donde, 80) }; }).filter(function (f) { return f.name && !buscar(w.factions, f.name); }), 8);
  }

  function leerNuevo(j, w) {
    var m = obj(obj(j) && j.mundo), vacio = { region: "", places: [], factions: [], conocidos: [] };
    if (!m || !obj(w)) return vacio;
    var r = buscar(w.regions, m.region), region = r ? r.name : "";
    return { region: region, places: lugares(m.lugares_nuevos, w, w.regions, region), factions: facciones(m.facciones_nuevas, w), conocidos: lista(m.conocidos).map(function (x) { return txt(x, 60); }).filter(Boolean).slice(0, 12) };
  }

  /* Devuelve un mundo nuevo con lo añadido. Lo que ya existe con ese nombre no se toca. */
  function ampliar(w, mas) {
    mas = obj(mas) || {};
    return normalizar(copia(w, {
      rules: w.rules.concat(lista(mas.rules).filter(function (r) { return r && r.t && !w.rules.some(function (x) { return clave(x.t) === clave(r.t); }); })),
      regions: w.regions.concat(lista(mas.regions)), places: w.places.concat(lista(mas.places)), factions: w.factions.concat(lista(mas.factions))
    }));
  }

  /* ---- de la historia al mundo ---- */
  function absorber(w, s) {
    var nuevos = 0, cambios = [], titulo = txt(s && s.title, 90), people = w.people.slice(), places = w.places.slice();
    var r = buscar(w.regions, s && s.region), region = r ? r.name : "";
    lista(s && s.npcs).forEach(function (x) {
      x = obj(x) || {}; var nombre = txt(x.name, 60), st = ESTADOS.indexOf(x.st) >= 0 ? x.st : "neutral"; if (!nombre) return;
      var i = people.indexOf(buscar(people, nombre));
      if (i < 0) { people.push({ name: nombre, role: corta(x.role, PAPEL), where: corta(x.where, DONDE), wants: corta(x.wants, 200), secret: corta(x.secret, 200), st: st, from: titulo ? [titulo] : [] }); nuevos += 1; return; }
      var p = people[i], st2 = p.st === "muerto" ? "muerto" : st;
      if (st2 !== p.st) cambios.push(p.name + " pasa a " + st2);
      people[i] = copia(p, { role: papelDe(p.role, corta(x.role, PAPEL)), where: corta(x.where, DONDE) || p.where, wants: p.wants || corta(x.wants, 200), secret: p.secret || corta(x.secret, 200), st: st2, from: titulo && p.from.indexOf(titulo) < 0 ? p.from.concat([titulo]) : p.from });
    });
    lista(s && s.places).forEach(function (x) {
      x = obj(x) || {}; var nombre = txt(x.title, 60); if (!nombre || buscar(places, nombre)) return;
      places.push({ name: nombre, kind: "lugar", region: region, desc: txt(x.mapHint, 400) || txt(x.note, 400), st: "", by: "" }); nuevos += 1;
    });
    return { world: normalizar(copia(w, { people: people, places: places })), nuevos: nuevos, cambios: cambios };
  }

  /* Sitúa una historia en una región: devuelve un mundo nuevo donde los lugares de esa historia que no tenían región
     pasan a tenerla. Lo que ya estaba situado no se mueve. Si la región no existe, el mismo mundo que entró. */
  function situar(w, s, region) {
    var r = obj(w) ? buscar(w.regions, region) : null; if (!r) return w;
    var suyos = lista(s && s.places).map(function (x) { return clave(obj(x) && x.title); }).filter(Boolean);
    return normalizar(copia(w, { places: w.places.map(function (p) { return !p.region && suyos.indexOf(clave(p.name)) >= 0 ? copia(p, { region: r.name }) : p; }) }));
  }

  /* Lo que una historia contradice del mundo. No corrige nada: avisa. */
  function choques(w, s) {
    var C = []; if (!obj(w) || !obj(s)) return C;
    lista(s.npcs).forEach(function (x) {
      var p = buscar(w.people, x && x.name); if (!p) return;
      if (p.st === "muerto" && x.st !== "muerto") C.push({ k: "muerto", t: p.name + " murió" + (p.from.length ? " en «" + p.from[p.from.length - 1] + "»" : "") + " y aquí aparece con vida." });
      else if (p.role && txt(x.role) && !mismoPapel(p.role, x.role)) C.push({ k: "papel", t: p.name + " es «" + p.role + "» en el mundo y «" + corta(x.role, PAPEL) + "» en esta historia." });
    });
    var todo = " " + clave([s.title, s.desc].concat(lista(s.npcs).map(function (x) { return x && x.where; }), lista(s.places).map(function (x) { return x && x.title; })).join(" . ")) + " ";
    w.places.forEach(function (p) { if (p.st && RUINA.test(p.st) && p.by !== txt(s.title, 90) && todo.indexOf(" " + clave(p.name) + " ") >= 0) C.push({ k: "lugar", t: p.name + " consta como «" + p.st + "» y la historia lo usa." }); });
    return C;
  }

  /* ---- la crónica ---- */
  function apuntar(w, titulo, x, ahora) {
    x = txt(x, 300); if (!x) return w;
    return copia(w, { facts: w.facts.concat([{ t: typeof ahora === "number" ? ahora : 0, s: txt(titulo, 90), x: x }]).slice(-MAX.facts) });
  }

  function promptHechos(w, s, resumen) {
    return "Esto es el resumen de una sesión de rol jugada en el mundo de " + w.name + ". Saca solo lo que cambia el mundo para historias futuras: muertes, alianzas rotas o nuevas, lugares destruidos, tomados o descubiertos, secretos que ya son públicos. " +
      "No incluyas detalles de combate ni nada que solo importe dentro de esta historia. Si no cambia nada, devuelve las listas vacías.\n\nHISTORIA: " + txt(s && s.title, 90) +
      "\nPERSONAS: " + (lista(s && s.npcs).map(function (x) { return txt(x && x.name, 60); }).filter(Boolean).join(", ") || "ninguna") +
      "\nLUGARES DEL MUNDO: " + w.places.map(function (p) { return p.name; }).join(", ") + "\n\nRESUMEN DE LA SESIÓN\n" + String(resumen == null ? "" : resumen).slice(0, 3000) +
      '\n\nResponde solo con JSON, sin más texto, con esta forma: {"hechos":["una frase por hecho, en pasado"],"personas":[{"nombre":"","estado":"neutral, aliado, hostil o muerto","donde":"dónde está ahora, si cambió"}],"lugares":[{"nombre":"","estado":"dos o tres palabras: destruido, sitiado, abandonado…"}]}. Usa los nombres exactos de la lista.';
  }
  function leerHechos(j) {
    j = obj(j); if (!j || !Array.isArray(j.hechos)) return null;
    return {
      hechos: j.hechos.map(function (x) { return txt(x, 300); }).filter(Boolean).slice(0, 8),
      personas: lista(j.personas).map(function (p) { p = obj(p) || {}; return { nombre: txt(p.nombre, 60), estado: txt(p.estado, 20).toLowerCase(), donde: txt(p.donde, 80) }; }).filter(function (p) { return p.nombre && ESTADOS.indexOf(p.estado) >= 0; }).slice(0, 12),
      lugares: lista(j.lugares).map(function (p) { p = obj(p) || {}; return { nombre: txt(p.nombre, 60), estado: txt(p.estado, 40).toLowerCase() }; }).filter(function (p) { return p.nombre && p.estado; }).slice(0, 12)
    };
  }
  function aplicarHechos(w, titulo, h, ahora) {
    h = obj(h) || {}; var out = w;
    lista(h.hechos).forEach(function (x) { out = apuntar(out, titulo, x, ahora); });
    var people = out.people.map(function (p) { var c = lista(h.personas).filter(function (x) { return x && clave(x.nombre) === clave(p.name); })[0]; return c ? copia(p, { st: p.st === "muerto" ? "muerto" : c.estado, where: txt(c.donde, 80) || p.where }) : p; });
    var places = out.places.map(function (p) { var c = lista(h.lugares).filter(function (x) { return x && clave(x.nombre) === clave(p.name); })[0]; return c ? copia(p, { st: txt(c.estado, 40).toLowerCase(), by: txt(titulo, 90) }) : p; });
    return copia(out, { people: people, places: places });
  }

  /* ---- ampliar el mundo con el motor ---- */
  /* Cómo se describe el mundo: como una gaceta de ambientación, para que cada entrada dé pie a historias. */
  function gaceta() {
    return "Describe como una gaceta de ambientación: de cada región, quién manda, de qué vive su gente y qué teme; de cada lugar, lo que ve quien llega y el asunto pendiente que puede meter a un grupo en una historia; de cada facción, qué quiere, cómo actúa y con quién choca. Hechos concretos y nombres propios, sin adjetivos de relleno. ";
  }

  function promptAmpliar(w, idea) {
    return "Amplía el mundo de " + w.name + " para una partida de Dungeons & Dragons sin contradecir nada de lo que ya existe. " + (txt(idea, 600) ? "Parte de esta idea: " + txt(idea, 600) + ". " : "Añade lo que más falte para que quepan historias distintas. ") +
      gaceta() + "Inventa nombres originales, sin usar los de mundos publicados. No repitas regiones, lugares ni facciones que ya están. Una región nueva solo si la idea no cabe en ninguna de las que hay.\n\n" + ctx(w, idea, 4500) +
      '\n\nResponde solo con JSON, sin más texto, con esta forma: {"regiones_nuevas":[{"nombre":"","descripcion":"una o dos frases","tipos":"tipos de historia que admite, separados por comas"}],"lugares_nuevos":[' + FORMA_LUGAR + '],"facciones_nuevas":[' + FORMA_FACCION + '],"leyes_nuevas":["solo si el mundo necesita una ley más, sobre la ambientación y nunca sobre las reglas de juego"]}. Entre 1 y 4 lugares.';
  }
  function leerAmpliacion(j, w) {
    j = obj(j); if (!j || !obj(w)) return null;
    var regions = sinRepetir(lista(j.regiones_nuevas).map(function (r) { r = obj(r) || {}; return { name: txt(r.nombre, 60), desc: txt(r.descripcion, 400), tipos: txt(r.tipos, 160) }; }).filter(function (r) { return r.name && !buscar(w.regions, r.name); }), 3);
    return {
      regions: regions, places: lugares(j.lugares_nuevos, w, w.regions.concat(regions), ""), factions: facciones(j.facciones_nuevas, w),
      rules: lista(j.leyes_nuevas).map(function (t) { return { t: txt(t, 500) }; }).filter(function (r) { return r.t && !w.rules.some(function (x) { return clave(x.t) === clave(r.t); }); }).slice(0, 3)
    };
  }

  g.MUNDO = { corta: corta, PAPEL: PAPEL, DONDE: DONDE,
    MAX: MAX, ESTADOS: ESTADOS, clave: clave, semilla: semilla, normalizar: normalizar, ctx: ctx, encargo: encargo, leerNuevo: leerNuevo, ampliar: ampliar,
    absorber: absorber, situar: situar, choques: choques, apuntar: apuntar, promptHechos: promptHechos, leerHechos: leerHechos, aplicarHechos: aplicarHechos,
    gaceta: gaceta, promptAmpliar: promptAmpliar, leerAmpliacion: leerAmpliacion
  };
})(typeof window !== "undefined" ? window : globalThis);
