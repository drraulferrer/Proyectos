/* Crónicas D&D: las opciones que ya vienen puestas al presentar a la gente corriente del prólogo (origen.js): oficio,
   alguien que le importa y algo que tiene a mano. Salen de la región, los lugares y los PNJ de la historia y del
   trasfondo del personaje, sin IA. El máster elige otra o escribe la suya. Los oficios se dicen con un verbo («Cuida el
   faro») para no suponer el género de nadie.
   Sin dependencias: script normal (window.OFICIOS), probado con node --test. */
(function (g) {
  "use strict";

  /* clave: [palabras de la historia, palabras del personaje, [oficio, [tres cosas a mano]]] */
  var AMB = {
    mar: [/\b(mar|mares|marea|puertos?|barcos?|faros?|costas?|playas?|naufragios?|pescador(es)?|islas?|archipielago|pirat\w*|naviera?s?|muelles?|acantilados?|contrabando)\b/g, /mariner|pirata|pescador/, [
      ["Cuida el faro", ["La llave del faro", "Un farol de aceite que no apaga el viento", "El cuaderno de los barcos que han pasado"]],
      ["Remienda redes en el puerto", ["Una aguja de hueso y un ovillo de cordel", "Un trozo de red resistente", "Un cuchillo de limpiar pescado"]],
      ["Descarga barcos en el muelle", ["Un gancho de estibador", "Una lista de lo que llegó en el último barco", "Una cuerda larga"]],
      ["Lleva gente y recados en una barca", ["Una barca de remos", "Un bichero", "Una campanilla para la niebla"]],
      ["Vende pescado en la lonja", ["Un cesto con tapa", "Sal gruesa en un saquito", "Las llaves de la lonja"]],
      ["Recoge lo que el mar deja en la playa", ["Un saco de cosas sin dueño", "Un catalejo con la lente rota", "Una botella con un papel dentro"]]]],
    ciudad: [/\b(ciudad(es)?|barrios?|gremios?|nobles?|tribunal(es)?|intrigas?|politica|crimen|cortes?|palacios?|alcaldes?|ladron(es)?|mercados?|callejon(es)?)\b/g, /crimin|charlat|picar|mercader|artesan|noble|escriba/, [
      ["Copia documentos en una notaría", ["Una pluma y un tintero de viaje", "Una copia que debía haber quemado", "Un sello de cera sin usar"]],
      ["Enciende las farolas del barrio", ["Una pértiga con mecha", "Una lata de aceite", "Un plano de callejones hecho a mano"]],
      ["Sirve en una casa rica", ["La llave de la puerta de servicio", "Un uniforme limpio", "Una carta que no era para sus manos"]],
      ["Arregla cerraduras y llaves", ["Un manojo de llaves sin puerta", "Una lima fina", "Un trozo de cera para sacar moldes"]],
      ["Lleva recados de un gremio a otro", ["Un pase con el sello de un gremio", "Una bolsa con doble fondo", "Unos zapatos con la suela nueva"]],
      ["Tiñe telas en el taller", ["Un frasco de tinte que no se quita", "Unos guantes de cuero", "Un retal de una tela cara"]]]],
    campo: [/\b(aldeas?|granjas?|cosechas?|campos?|trigo|molinos?|ganado|llanuras?|labrador(es)?|campesin\w*)\b/g, /granjer|campesin|mediano/, [
      ["Muele el grano en el molino", ["La llave del molino", "Un saco de harina", "Una palanca de hierro"]],
      ["Cría abejas a las afueras", ["Un ahumador", "Un tarro de miel", "Un velo de tela fina"]],
      ["Labra una tierra que no es suya", ["Una azada con el mango nuevo", "El contrato de la tierra", "Una bolsa de semillas"]],
      ["Hierra caballos y arregla carros", ["Un martillo y un puñado de clavos", "Una herradura gastada", "Grasa para ejes"]],
      ["Guarda el rebaño del pueblo", ["Un cayado", "Un silbato que oyen los perros", "Una manta de lana"]],
      ["Vende verdura en la feria", ["Una carreta pequeña", "Una balanza con sus pesas", "Una lona encerada"]]]],
    bosque: [/\b(bosques?|arboles|arboledas?|druidas?|feeric\w*|claros?|lenador(es)?|selvas?|naturaleza)\b/g, /druid|ermit|guia|explorador|elf|cazador/, [
      ["Corta leña con permiso del pueblo", ["Un hacha pequeña", "Una cuña de hierro", "Una cuerda de cáñamo"]],
      ["Recoge hierbas y prepara remedios", ["Un morral de hierbas secas", "Un ungüento que huele fuerte", "Un cuaderno con dibujos de plantas"]],
      ["Pone señales en los senderos", ["Un bote de pintura blanca", "Un mapa de sendas con tachaduras", "Un ovillo de cinta roja"]],
      ["Hace carbón en el monte", ["Yesca que prende a la primera", "Un saco de carbón", "Una pala corta"]],
      ["Busca setas para las posadas", ["Una cesta de mimbre", "Una navaja curva", "Una lista de lugares que no enseña a nadie"]],
      ["Talla cuencos y juguetes de madera", ["Una gubia afilada", "Un silbato de madera", "Un juguete a medio hacer"]]]],
    subsuelo: [/\b(minas?|mineros?|cavernas?|cuevas?|galerias?|subterrane\w*|subsuelo|forjas?|mazmorras?|montanas?|cordilleras?|enan[ao]s?)\b/g, /enan|gnom|miner/, [
      ["Pica piedra en la mina", ["Un pico corto", "Un casco con vela", "Una piedra que brilla un poco"]],
      ["Apuntala galerías", ["Una cuña y un mazo", "Un plano viejo de la mina", "Una tiza para marcar vigas"]],
      ["Aviva el fuego de la forja", ["Unas tenazas largas", "Un delantal de cuero grueso", "Un fuelle de mano"]],
      ["Lleva la cuenta de lo que sale de la mina", ["El libro de vagonetas", "La llave del almacén", "Una balanza de bolsillo"]],
      ["Baja comida y agua a los mineros", ["Una lámpara de aceite", "Un pellejo de agua", "Una campana de aviso"]],
      ["Limpia pozos y desagües", ["Una cuerda con nudos", "Un garfio", "Unas botas altas"]]]],
    desierto: [/\b(desiertos?|yermos?|oasis|arenas?|dunas?|caravanas?|ruinas|arqueolog\w*|adobe)\b/g, /nomada|arqueolog/, [
      ["Guía caravanas de un pozo a otro", ["Un mapa de pozos", "Un velo contra la arena", "Un odre grande"]],
      ["Reparte el agua del pozo", ["La llave del pozo", "Un cazo con medidas", "El cuaderno de turnos"]],
      ["Limpia piezas halladas en las ruinas", ["Un pincel fino", "Un fragmento con letras que no entiende", "Una lupa rayada"]],
      ["Cose tiendas y toldos", ["Una aguja gruesa e hilo encerado", "Un toldo pequeño", "Varias estacas"]],
      ["Vende especias en el zoco", ["Un saquito de pimienta", "Una caja con doce frascos", "Una balanza pequeña"]],
      ["Hace ladrillos de adobe", ["Un molde de madera", "Una pala", "Un cubo con tapa"]]]],
    pantano: [/\b(cienagas?|marismas?|pantanos?|marjal(es)?|nieblas?|pilotes|juncos?|cementerios?|no muertos|maldicion(es)?)\b/g, /pantano/, [
      ["Hace velas para las ventanas", ["Seis velas de sebo", "Un molde de estaño", "Una mecha muy larga"]],
      ["Trenza cestos de junco", ["Un cesto con tapa", "Una hoz pequeña", "Un manojo de juncos flexibles"]],
      ["Lleva una balsa por la marisma", ["Una pértiga larga", "Un farol de niebla", "Un nudo de colores que marca el camino"]],
      ["Cuida el cementerio", ["Una pala", "Las llaves de la verja", "La lista de quién está enterrado y dónde"]],
      ["Repara pilotes y pasarelas", ["Un mazo de madera", "Un saco de clavos largos", "Dos tablas buenas"]],
      ["Pesca anguilas de noche", ["Una nasa", "Un farol con pantalla", "Unas botas enceradas"]]]],
    frio: [/\b(nieves?|hielos?|tundras?|inviernos?|heladas?|glaciar(es)?|clanes|ventiscas?)\b/g, /goliat|clan/, [
      ["Cura pieles para el clan", ["Una piel gruesa", "Un cuchillo de raspar", "Un punzón de hueso"]],
      ["Mantiene el fuego del campamento", ["Una caja con brasas", "Un saco de turba", "Un pedernal"]],
      ["Abre camino en la nieve", ["Unas raquetas", "Una vara para tantear el hielo", "Un ovillo de lana roja"]],
      ["Ahúma carne y pescado", ["Una ristra de pescado ahumado", "Un saquito de sal", "Un gancho de colgar"]],
      ["Conduce un trineo", ["Un trineo pequeño", "Una correa resistente", "Unas gafas de hueso contra el reflejo"]],
      ["Cose ropa de abrigo", ["Una aguja de hueso", "Unos guantes de más", "Un rollo de tendón seco"]]]],
    frontera: [/\b(guerras?|asedios?|fronteras?|fortalezas?|guarnicion(es)?|mercenari\w*|soldados?|ejercitos?|castillos?|murallas?)\b/g, /soldad|guardia|guerrer|barbar|orco/, [
      ["Cocina para la guarnición", ["Una olla de hierro", "La llave de la despensa", "Un saco de pan duro"]],
      ["Repara correas y botas de los soldados", ["Una lezna", "Tiras de cuero", "Un par de botas de otro"]],
      ["Limpia los establos de la fortaleza", ["Una horca de heno", "Un ronzal", "Un pase para entrar y salir"]],
      ["Lleva mensajes entre puestos", ["Un salvoconducto a punto de caducar", "Un tubo de cuero para cartas", "Un silbato de aviso"]],
      ["Ayuda en la enfermería", ["Un rollo de vendas", "Una botella de vinagre", "Aguja e hilo"]],
      ["Levanta otra vez los muros caídos", ["Una plomada", "Una paleta de albañil", "Una cuerda con marcas"]]]],
    templo: [/\b(templos?|dioses|santuarios?|monasterios?|clerigos?|reliquias?|ermitas?)\b/g, /acolit|clerig|paladin|monje/, [
      ["Toca las campanas del templo", ["La llave del campanario", "Tapones de cera", "Una cuerda de campana de repuesto"]],
      ["Cuida las lámparas del santuario", ["Una lámpara pequeña", "Un frasco de aceite", "Una mecha y un pedernal"]],
      ["Reparte comida a la puerta del templo", ["Un cazo grande", "Una hogaza envuelta en tela", "La lista de quienes vienen cada día"]],
      ["Limpia y ordena las ofrendas", ["Un paño de lino", "Una ofrenda que nadie reclama", "Una caja con cerradura"]],
      ["Escribe los nacimientos y las bodas", ["El libro del templo", "Una pluma gastada", "Una página suelta"]],
      ["Cultiva el huerto del monasterio", ["Unas tijeras de podar", "Un saquito de hierbas", "Una regadera"]]]],
    saber: [/\b(bibliotecas?|academias?|libros?|magos?|sabios?|torres?|profecias?|umbral(es)?|planos|portal(es)?)\b/g, /erudit|sabi|mago|hechicer|bruj|artific/, [
      ["Ordena los libros de la biblioteca", ["La llave de una sala cerrada", "Un libro mal catalogado", "Una lupa"]],
      ["Dibuja mapas por encargo", ["Un mapa sin terminar", "Un compás", "Papel y carboncillo"]],
      ["Enseña a leer a la gente del barrio", ["Una pizarra pequeña", "Un silabario", "Una caja de tizas"]],
      ["Fabrica tintas y papel", ["Un frasco de tinta casi invisible", "Unas hojas en blanco", "Una prensa de mano"]],
      ["Limpia el taller de alguien que hace magia", ["Un frasco sin etiqueta", "Un delantal con quemaduras", "Una escoba muy buena"]],
      ["Arregla relojes e instrumentos", ["Un destornillador diminuto", "Un reloj que atrasa", "Una caja de engranajes"]]]],
    camino: [/\b(tabernas?|posadas?|viajes?|viajeros?|ferias?|caminos?|calzadas?|teatros?|musica)\b/g, /artist|bardo|animador|gladiador/, [
      ["Atiende las mesas de la posada", ["La llave de la bodega", "Una botella de aguardiente", "Una bandeja de metal"]],
      ["Toca en bodas y ferias", ["Una flauta", "Un cancionero con notas al margen", "Un sombrero para las monedas"]],
      ["Cambia los caballos de los viajeros", ["Unas riendas", "Un cepillo y un trapo", "Un cuaderno de quién pasa y cuándo"]],
      ["Cobra el paso del puente", ["Una caja de monedas", "La llave de la barrera", "Una lista de quienes no han pagado"]],
      ["Vende remedios de pueblo en pueblo", ["Un baúl con correas", "Un jarabe que sabe muy mal", "Una manta de viaje"]],
      ["Mueve los decorados de un teatro", ["Una nariz postiza", "Un telón pequeño", "Una caja de maquillaje"]]]]
  };
  /* Valen en cualquier historia y completan la lista cuando la historia dice poco. */
  var COMUNES = [
    ["Hornea el pan del pueblo", ["Las llaves del horno", "Una pala de panadería", "Un saquito de levadura"]],
    ["Hace arreglos de costura", ["Unas tijeras buenas", "Un alfiletero", "Un abrigo que nadie vino a recoger"]],
    ["Ayuda en los partos", ["Paños limpios", "Una tetera pequeña", "Una bolsa de hierbas calmantes"]],
    ["Hace cacharros de barro", ["Una vasija con tapa", "Un alambre de cortar barro", "Un trozo de arcilla húmeda"]],
    ["Lava ropa por encargo", ["Una pastilla de jabón", "Una cuerda de tender", "Una camisa con un nombre bordado"]],
    ["Hace chapuzas por las casas", ["Un martillo", "Un puñado de clavos", "Una escalera corta"]]
  ];
  var GENTE = ["Su hermano pequeño, que quiere aprender el oficio", "Su abuela, que le crio", "Su mejor amiga de la infancia", "Quien le enseñó el oficio, que ya ve mal",
    "Una sobrina a la que enseña a leer", "Su padre, que no sabe estar solo", "Su pareja, con quien ahorra para una casa", "Un vecino mayor al que lleva la cena"];
  var EN_SITIO = ["Su hermana, que vive en {l}", "Su madre, que le espera en {l}", "Una vieja amistad que se mudó a {l}", "Un primo que busca trabajo en {l}"];
  var DE_PNJ = ["{n}, que le dio su primer trabajo", "{n}, a quien debe un favor", "{n}, a quien conoce de toda la vida"];
  var MALO = /villan|antagon|enemig|asesin|traid|traic|vampir|demoni|diabl|espectr|fantasm|no muert|necromant|nigromant|sectari|lich|monstru|bestia|dragon\b/;
  var RUINA = /destru|arras|hundid|abandon|quemad|en ruinas/;
  var POBLADO = /ciudad|capital|villa|pueblo|aldea|puerto|campamento|posada|fortaleza/;
  var MAX_OF = 10, MAX_PNJ = 5;

  function arr(v) { return Array.isArray(v) ? v : []; }
  function tx(v) { return typeof v === "string" ? v.replace(/\s+/g, " ").trim() : ""; }
  function llano(v) { return tx(v).toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, ""); }
  function peso(t) { var h = 2166136261; for (var i = 0; i < t.length; i++) h = Math.imul(h ^ t.charCodeAt(i), 16777619) >>> 0; h ^= h >>> 15; return Math.imul(h, 2246822507) >>> 0; }
  /* Siempre el mismo orden para la misma persona, y distinto entre personas. */
  function baraja(L, id) { return L.map(function (x) { return [peso(id + "|" + (x.of || x)), x]; }).sort(function (a, b) { return a[0] - b[0]; }).map(function (x) { return x[1]; }); }
  function unicos(L) { return L.filter(function (x, i) { return x && L.indexOf(x) === i; }); }

  var TODOS = Object.keys(AMB).reduce(function (L, k) { return L.concat(AMB[k][2].map(function (x) { return { of: x[0], rec: x[1], amb: k }; })); }, [])
    .concat(COMUNES.map(function (x) { return { of: x[0], rec: x[1], amb: "" }; }));
  function oficio(t) { var k = llano(t); return TODOS.filter(function (o) { return llano(o.of) === k; })[0] || null; }

  /* Lo que hace falta de la historia y del mundo. R es el grupo: sus nombres no se ofrecen como PNJ. */
  function datos(s, w, R) {
    s = s || {};
    var k = llano(s.region), r = k && w ? arr(w.regions).filter(function (x) { return llano(x.name) === k; })[0] : null;
    var P = r ? arr(w.places).filter(function (p) { return p.region === r.name; }) : [], mios = arr(R).map(function (p) { return llano(p && p.name); });
    return {
      texto: [s.title, s.desc, s.idea].concat(arr(s.chapters).map(function (c) { return tx(c.title) + " " + tx(c.note); }), arr(s.places).map(function (p) { return p.title; })).map(tx).join(" . "),
      region: r ? [r.name, r.tipos, r.desc].concat(P.map(function (p) { return p.kind; })).map(tx).join(" . ") : tx(s.region),
      lugares: P.filter(function (p) { return POBLADO.test(llano(p.kind)) && !RUINA.test(llano(p.st)); }).map(function (p) { return tx(p.name).slice(0, 60); }).filter(Boolean),
      pnj: arr(s.npcs).filter(function (n) {
        return n && tx(n.name) && n.st !== "hostil" && n.st !== "muerto" && mios.indexOf(llano(n.name)) < 0 && !MALO.test(llano([n.role, n.secret, n.wants, n.sp, n.cl].map(tx).join(" ")));
      }).map(function (n) { return tx(n.name).slice(0, 60); }).slice(0, MAX_PNJ)
    };
  }

  /* Los dos ambientes que más se repiten en la historia; la región cuenta el doble. */
  function ambientes(d) {
    var a = llano(d.texto), b = llano(d.region);
    return Object.keys(AMB).map(function (k) { var re = AMB[k][0]; return [k, (a.match(re) || []).length + 2 * (b.match(re) || []).length]; })
      .filter(function (x) { return x[1]; }).sort(function (x, y) { return y[1] - x[1]; }).slice(0, 2).map(function (x) { return x[0]; });
  }

  function losOficios(d, p) {
    var A = ambientes(d), yo = llano([p.bg, p.cls, p.race].map(tx).join(" "));
    var nota = function (o) { return !o.amb ? 1 : (A[0] === o.amb ? 4 : A[1] === o.amb ? 2 : 0) + (AMB[o.amb][1].test(yo) ? 3 : 0); };
    return baraja(TODOS, p.id || "").filter(nota).sort(function (x, y) { return nota(y) - nota(x); }).slice(0, MAX_OF);
  }
  function opciones(d, p) {
    var id = p.id || "", L = losOficios(d, p), suyo = oficio(p.corr && p.corr.of);
    var sitio = d.lugares.length ? baraja(EN_SITIO, id).slice(0, 2).map(function (t, i) { return t.replace("{l}", function () { return baraja(d.lugares, id)[i % d.lugares.length]; }); }) : [];
    return {
      of: L.map(function (o) { return o.of; }),
      vin: unicos(sitio.concat(d.pnj.map(function (n) { return baraja(DE_PNJ, id + n)[0].replace("{n}", function () { return n; }); }), baraja(GENTE, id))),
      rec: unicos((suyo ? suyo.rec : []).concat(L.filter(function (o) { return o !== suyo; }).slice(0, 5).map(function (o) { return baraja(o.rec, id)[0]; }))),
      puesta: baraja(sitio.slice(0, 1).concat(baraja(GENTE, id).slice(0, 2)), id).concat(baraja(GENTE, id))
    };
  }

  function vacia(c) { return !c || !(tx(c.of) || tx(c.vin) || tx(c.rec)); }
  /* Pone una propuesta entera a quien no tiene nada escrito, sin repetir entre personas. */
  function rellena(d, R) {
    var usado = {};
    arr(R).forEach(function (p) { if (!vacia(p.corr)) [p.corr.of, p.corr.vin, p.corr.rec].forEach(function (t) { usado[llano(t)] = true; }); });
    var toma = function (L) { var x = L.filter(function (t) { return !usado[llano(t)]; })[0] || L[0]; usado[llano(x)] = true; return x; };
    return arr(R).map(function (p) {
      if (!vacia(p.corr)) return p;
      var o = opciones(d, p), of = toma(o.of);
      return Object.assign({}, p, { corr: { of: of, vin: toma(o.puesta), rec: toma(baraja(oficio(of).rec, p.id || "")) } });
    });
  }
  /* Lo que tiene a mano sigue al oficio si era una propuesta del anterior; lo escrito a mano se queda. */
  function cambiaOficio(c, of) {
    var a = oficio(c.of), n = oficio(of), sigue = a && n && a !== n && a.rec.indexOf(c.rec) >= 0;
    return Object.assign({}, c, { of: of }, sigue ? { rec: n.rec[0] } : {});
  }

  g.OFICIOS = { datos: datos, ambientes: ambientes, opciones: opciones, rellena: rellena, cambiaOficio: cambiaOficio, oficio: oficio };
})(typeof globalThis !== "undefined" ? globalThis : window);
