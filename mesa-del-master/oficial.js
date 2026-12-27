/* Crónicas D&D: lo que pide la hoja de personaje de 2024 y la hoja publicada no trae calculado: ataques de cada arma,
   trucos de daño, entrenamiento de la clase, atributos de la especie y página del manual. También lee todo eso del PDF
   que exporta D&D Beyond y lo pasa a español. Reglas: SRD 5.2.1 (CC BY 4.0). Del manual solo se guarda el número de página.
   Sin dependencias y sin tocar la página: script normal (window.OFICIAL), probado con node --test. */
(function (g) {
  "use strict";

  /* Conjuros de la SRD, «inglés:español», con el nombre que usa data/srd-conjuros.json. */
  var CONJ = tabla("shocking grasp:Agarre electrizante|vicious mockery:Burla dañina|produce flame:Crear llama|fire bolt:Descarga de fuego|eldritch blast:Descarga sobrenatural|elementalism:Elementalismo|sorcerous burst:Estallido mágico|guidance:Guía|minor illusion:Ilusión menor|true strike:Impacto certero|sacred flame:Llama sagrada|dancing lights:Luces danzantes|light:Luz|mage hand:Mano de mago|message:Mensaje|spare the dying:Piedad con los moribundos|prestidigitation:Prestidigitación|ray of frost:Rayo de escarcha|mending:Reparar|resistance:Resistencia|poison spray:Rociada venenosa|druidcraft:Saber druídico|acid splash:Salpicadura ácida|shillelagh:Shillelagh|thaumaturgy:Taumaturgia|chill touch:Toque helado|starry wisp:Voluta estelar|" +
    "alarm:Alarma|mage armor:Armadura de mago|bless:Bendición|goodberry:Buenas bayas|feather fall:Caída de pluma|searing smite:Castigo abrasador|divine smite:Castigo divino|create or destroy water:Crear o destruir agua|ice knife:Cuchillo de hielo|cure wounds:Curar heridas|detect evil and good:Detectar el bien y el mal|detect magic:Detectar magia|detect poison and disease:Detectar venenos y enfermedades|floating disk:Disco flotante|disguise self:Disfrazarse|sleep:Dormir|animal friendship:Encantar animal|find familiar:Encontrar familiar|entangle:Enmarañar|comprehend languages:Entender idiomas|shield:Escudo|shield of faith:Escudo de fe|false life:Falsa vida|divine favor:Favor divino|faerie fire:Fuego feérico|ensnaring strike:Golpe apresador|grease:Grasa|speak with animals:Hablar con los animales|charm person:Hechizar persona|heroism:Heroísmo|identify:Identificar|silent image:Imagen silenciosa|inflict wounds:Infligir heridas|hex:Maleficio|burning hands:Manos ardientes|hunter's mark:Marca del cazador|fog cloud:Nube de oscurecimiento|thunderwave:Ola atronadora|chromatic orb:Orbe cromático|command:Orden imperiosa|healing word:Palabra de curación|bane:Perdición|protection from evil and good:Protección contra el bien y el mal|magic missile:Proyectil mágico|purify food and drink:Purificar comida y bebida|ray of sickness:Rayo nauseabundo|hellish rebuke:Reprensión infernal|expeditious retreat:Retirada expeditiva|hideous laughter:Risa horrible|color spray:Rociada de color|guiding bolt:Saeta guía|jump:Salto|sanctuary:Santuario|unseen servant:Sirviente invisible|dissonant whispers:Susurros discordantes|illusory script:Texto ilusorio|longstrider:Zancada prodigiosa|" +
    "knock:Abrir|enlarge/reduce:Agrandar/reducir|dragon's breath:Aliento de dragón|alter self:Alterar el propio aspecto|spiritual weapon:Arma espiritual|magic weapon:Arma mágica|augury:Augurio|arcanist's magic aura:Aura mágica de arcanista|aid:Auxilio|magic mouth:Boca mágica|heat metal:Calentar metal|calm emotions:Calmar emociones|shining smite:Castigo brillante|arcane lock:Cerradura arcana|mind spike:Clavo mental|blur:Contorno borroso|spike growth:Crecimiento espinoso|detect thoughts:Detectar pensamientos|find traps:Detectar trampas|gentle repose:Dulce descanso|enthrall:Embelesar|flaming sphere:Esfera de llamas|acid arrow:Flecha ácida|phantasmal force:Fuerza fantasmal|shatter:Hacer añicos|find steed:Hallar corcel|flame blade:Hoja de fuego|mirror image:Imagen múltiple|hold person:Inmovilizar persona|invisibility:Invisibilidad|levitate:Levitar|continual flame:Llama permanente|locate animals or plants:Localizar animales o plantas|locate object:Localizar objeto|animal messenger:Mensajero animal|darkness:Oscuridad|pass without trace:Pasar sin rastro|misty step:Paso brumoso|barkskin:Piel robliza|prayer of healing:Plegaria de curación|enhance ability:Potenciar característica|protection from poison:Protección contra veneno|gust of wind:Ráfaga de viento|scorching ray:Rayo abrasador|moonbeam:Rayo de luna|ray of enfeeblement:Rayo debilitador|lesser restoration:Restablecimiento menor|silence:Silencio|blindness/deafness:Sordera/ceguera|suggestion:Sugestión|web:Telaraña|spider climb:Trepar cual arácnido|rope trick:Truco de la cuerda|see invisibility:Ver invisibilidad|warding bond:Vínculo protector|darkvision:Visión en la oscuridad|zone of truth:Zona de la verdad|" +
    "haste:Acelerar|animate dead:Animar a los muertos|fireball:Bola de fuego|water walk:Caminar sobre el agua|magic circle:Círculo mágico|clairvoyance:Clarividencia|conjure animals:Conjurar animales|counterspell:Contrahechizo|phantom steed:Corcel fantasma|create food and water:Crear comida y agua|plant growth:Crecimiento vegetal|blink:Desplazamiento|dispel magic:Disipar magia|tongues:Don de lenguas|spirit guardians:Espíritus guardianes|gaseous form:Forma gaseosa|meld into stone:Fundirse con la piedra|glyph of warding:Glifo custodio|speak with plants:Hablar con las plantas|speak with dead:Hablar con los muertos|major image:Imagen mayor|bestow curse:Imponer maldición|nondetection:Indetectable|remove curse:Levantar maldición|call lightning:Llamar al relámpago|daylight:Luz del día|wind wall:Muro de viento|stinking cloud:Nube apestosa|mass healing word:Palabra de curación en masa|hypnotic pattern:Patrón hipnótico|tiny hut:Pequeña choza|protection from energy:Protección contra energía|slow:Ralentizar|sending:Recado|lightning bolt:Relámpago|water breathing:Respirar bajo el agua|revivify:Revivir|beacon of hope:Señal de esperanza|fear:Terror|vampiric touch:Toque vampírico|sleet storm:Tormenta de aguanieve|fly:Volar|" +
    "divination:Adivinación|phantasmal killer:Asesino fantasmal|aura of life:Aura de vida|secret chest:Cofre oculto|compulsion:Compulsión|confusion:Confusión|conjure minor elementals:Conjurar elementales menores|conjure woodland beings:Conjurar seres del bosque|control water:Controlar agua|banishment:Destierro|dominate beast:Dominar bestia|fire shield:Escudo de fuego|resilient sphere:Esfera elástica|vitriolic sphere:Esfera vitriólica|fabricate:Fabricar|death ward:Guarda contra la muerte|guardian of faith:Guardián de la fe|charm monster:Hechizar monstruo|giant insect:Insecto gigante|greater invisibility:Invisibilidad mejorada|freedom of movement:Libertad de movimiento|locate creature:Localizar criatura|blight:Marchitar|faithful hound:Mastín fiel|stone shape:Moldear la piedra|wall of fire:Muro de fuego|arcane eye:Ojo arcano|stoneskin:Piel pétrea|polymorph:Polimorfar|dimension door:Puerta dimensional|private sanctum:Sanctasanctórum privado|black tentacles:Tentáculos negros|hallucinatory terrain:Terreno alucinatorio|ice storm:Tormenta de hielo|" +
    "modify memory:Alterar los recuerdos|raise dead:Alzar a los muertos|animate objects:Animar objetos|seeming:Apariencia|planar binding:Atadura planar|antilife shell:Caparazón antivida|teleportation circle:Círculo de teletransportación|commune:Comunión|commune with nature:Comunión con la naturaleza|conjure elemental:Conjurar elemental|cone of cold:Cono de frío|legend lore:Conocer las leyendas|hallow:Consagrar|contact other plane:Contactar con otro plano|contagion:Contagio|creation:Creación|mass cure wounds:Curar heridas en masa|awaken:Despertar|dispel evil and good:Disipar el bien y el mal|dominate person:Dominar persona|mislead:Engañar|telepathic bond:Enlace telepático|dream:Ensueño|scrying:Escudriñar|geas:Geas|flame strike:Golpe flamígero|hold monster:Inmovilizar monstruo|summon dragon:Invocar dragón|arcane hand:Mano arcana|wall of force:Muro de fuerza|wall of stone:Muro de piedra|cloudkill:Nube aniquiladora|passwall:Pasamuros|tree stride:Paso arbóreo|insect plague:Plaga de insectos|reincarnate:Reencarnar|greater restoration:Restablecimiento mayor|telekinesis:Telequinesis");
  var EQUIPO = tabla("shield:Escudo|chain mail:Cota de malla|chain shirt:Camisa de malla|scale mail:Cota de escamas|breastplate:Coraza|half plate armor:Semiplacas|half plate:Semiplacas|splint armor:Armadura de bandas|plate armor:Armadura de placas|ring mail:Cota guarnecida|leather armor:Armadura de cuero|leather:Armadura de cuero|studded leather armor:Armadura de cuero tachonado|studded leather:Armadura de cuero tachonado|padded armor:Armadura acolchada|hide armor:Armadura de pieles|" +
    "quarterstaff:Bastón|dagger:Daga|club:Garrote|greatclub:Garrote grande|handaxe:Hacha de mano|sickle:Hoz|javelin:Jabalina|spear:Lanza|light hammer:Martillo ligero|mace:Maza|shortbow:Arco corto|light crossbow:Ballesta ligera|dart:Dardo|sling:Honda|halberd:Alabarda|scimitar:Cimitarra|shortsword:Espada corta|longsword:Espada larga|greatsword:Espadón|rapier:Estoque|glaive:Guja|greataxe:Hacha a dos manos|battleaxe:Hacha de guerra|lance:Lanza de caballería|whip:Látigo|morningstar:Lucero del alba|flail:Mangual|warhammer:Martillo de guerra|maul:Maza a dos manos|pike:Pica|war pick:Pico de guerra|trident:Tridente|longbow:Arco largo|hand crossbow:Ballesta de mano|heavy crossbow:Ballesta pesada|blowgun:Cerbatana|musket:Mosquete|pistol:Pistola|arrows:Flechas|arrow:Flechas|crossbow bolts:Virotes|quiver:Aljaba|" +
    "parchment:Pergamino|backpack:Mochila|calligrapher's supplies:Útiles de caligrafía|robe:Túnica|book:Libro|holy symbol:Símbolo sagrado|rations:Raciones|blanket:Manta|tinderbox:Yesquero|lamp:Lámpara|holy water:Agua bendita|bedroll:Petate|rope:Cuerda|torch:Antorcha|waterskin:Cantimplora|oil:Frasco de aceite|candle:Vela|crowbar:Palanqueta|mirror:Espejo|ink:Tinta|ink pen:Pluma|bell:Campana|potion of healing:Poción de curación|thieves' tools:Herramientas de ladrón|herbalism kit:Útiles de herborista|component pouch:Bolsa de componentes|spellbook:Libro de conjuros|traveler's clothes:Ropas de viaje|pouch:Bolsa|healer's kit:Útiles de sanador|caltrops:Abrojos|grappling hook:Gancho de escalada");
  var IDIOMAS = tabla("common:Común|common sign language:Lengua de signos común|draconic:Dracónico|dwarvish:Enano|elvish:Élfico|giant:Gigante|gnomish:Gnomo|goblin:Goblin|halfling:Mediano|orc:Orco|abyssal:Abisal|celestial:Celestial|deep speech:Habla profunda|druidic:Druídico|infernal:Infernal|primordial:Primordial|sylvan:Silvano|thieves' cant:Jerga de ladrones|undercommon:Infracomún");
  var ALINEA = tabla("lawful good:Legal bueno|neutral good:Neutral bueno|chaotic good:Caótico bueno|lawful neutral:Legal neutral|true neutral:Neutral|neutral:Neutral|chaotic neutral:Caótico neutral|lawful evil:Legal malvado|neutral evil:Neutral malvado|chaotic evil:Caótico malvado|unaligned:Sin alineamiento");
  var TAMANO = tabla("tiny:Diminuto|small:Pequeño|medium:Mediano|large:Grande");
  /* Rasgos, atributos y dotes: solo hacen falta para encontrar su página en el PDF importado. */
  var RASGO = tabla("lay on hands:Imposición de manos|spellcasting:Lanzamiento de conjuros|weapon mastery:Maestría con armas|paladin's smite:Castigo de paladín|fighting style:Estilo de combate|channel divinity:Canalizar divinidad|extra attack:Ataque adicional|faithful steed:Corcel fiel|aura of protection:Aura de protección|rage:Furia|unarmored defense:Defensa sin armadura|danger sense:Sentir el peligro|reckless attack:Ataque temerario|primal knowledge:Conocimiento primigenio|fast movement:Movimiento rápido|bardic inspiration:Inspiración bárdica|expertise:Pericia|jack of all trades:Aprendiz de mucho|font of inspiration:Fuente de inspiración|eldritch invocations:Invocaciones sobrenaturales|pact magic:Magia del pacto|magical cunning:Astucia mágica|divine order:Orden divina|sear undead:Abrasar muertos vivientes|druidic:Druídico|primal order:Orden primigenia|wild companion:Compañero salvaje|wild shape:Forma salvaje|wild resurgence:Resurgimiento salvaje|favored enemy:Enemigo predilecto|deft explorer:Explorador hábil|second wind:Tomar aliento|action surge:Acción súbita|tactical mind:Mente táctica|tactical shift:Desplazamiento táctico|innate sorcery:Hechicería innata|font of magic:Fuente de magia|metamagic:Metamagia|sorcerous restoration:Recuperación mágica|ritual adept:Adepto en rituales|arcane recovery:Recuperación arcana|scholar:Académico|memorize spell:Memorizar conjuro|martial arts:Artes marciales|monk's focus:Concentración de monje|uncanny metabolism:Metabolismo asombroso|unarmored movement:Movimiento sin armadura|deflect attacks:Desviar ataques|slow fall:Caída lenta|stunning strike:Golpe aturdidor|sneak attack:Ataque furtivo|thieves' cant:Jerga de ladrones|cunning action:Acción astuta|steady aim:Puntería certera|cunning strike:Golpe astuto|uncanny dodge:Esquiva asombrosa|" +
    "resourceful:Ingenioso|skillful:Habilidoso (especie)|versatile:Versátil|alert:Alerta|savage attacker:Atacante salvaje|skilled:Habilidoso|magic initiate:Iniciado en la magia");
  var MAE_EN = { "Debilitar": "Sap", "Derribar": "Topple", "Empujar": "Push", "Hender": "Cleave", "Mellar": "Nick", "Molestar": "Vex", "Ralentizar": "Slow", "Rozar": "Graze" };

  /* Páginas del Player's Handbook de 2024 comprobadas en una hoja exportada por D&D Beyond; las demás llegan al importar otra. */
  var PAG = { "guia": 282, "taumaturgia": 333, "bendicion": 247, "escudo de fe": 316, "palabra de curacion": 284, "imposicion de manos": 109, "lanzamiento de conjuros|paladin": 110, "maestria con armas|paladin": 110,
    "ingenioso": 194, "habilidoso especie": 193, "versatil": 194, "alerta": 200, "iniciado en la magia": 201 };
  /* Cómo se llaman en la hoja las cosas que la SRD traduce de otra forma. */
  var HOJA = { "guia": "Orientación divina", "imponer las manos": "Imposición de manos" };
  var HOJA_ESP = { "diestro": "Habilidoso" };
  /* El panel de combate tiene algunos conjuros con otro nombre: con cuál están en la SRD. */
  var SRD = { "orientacion divina": "guia", "rayo guia": "saeta guia", "onda atronadora": "ola atronadora", "estallar": "hacer añicos", "sueño": "dormir", "miedo": "terror", "toque gelido": "toque helado" };

  var ATRIBUTOS = {
    "Dracónido": ["Linaje dracónico", "Ataque de aliento", "Resistencia al daño", "Visión en la oscuridad", "Vuelo dracónico"], "Elfo": ["Linaje élfico", "Linaje feérico", "Sentidos agudos", "Trance", "Visión en la oscuridad"],
    "Enano": ["Afinidad con la piedra", "Aguante enano", "Resistencia enana", "Visión en la oscuridad"], "Gnomo": ["Astucia gnoma", "Linaje gnomo", "Visión en la oscuridad"], "Humano": ["Diestro", "Ingenioso", "Versátil"],
    "Goliat": ["Constitución poderosa", "Forma grande", "Linaje gigante"], "Mediano": ["Agilidad de mediano", "Fortuna", "Sigiloso por naturaleza", "Valiente"], "Orco": ["Aguante incansable", "Descarga de adrenalina", "Visión en la oscuridad"],
    "Tiefling": ["Legado infernal", "Presencia sobrenatural", "Visión en la oscuridad"]
  };
  /* Entrenamiento de cada clase (SRD 5.2.1): armaduras ligeras, medias, pesadas y escudos; armas; herramientas fijas. */
  var TODAS = "Armas sencillas y marciales", SENC = "Armas sencillas", CLASE = {
    "Bárbaro": [[1, 1, 0, 1], TODAS], "Bardo": [[1, 0, 0, 0], SENC, "Tres instrumentos musicales"], "Brujo": [[1, 0, 0, 0], SENC], "Clérigo": [[1, 1, 0, 1], SENC], "Druida": [[1, 0, 0, 1], SENC, "Útiles de herborista"],
    "Explorador": [[1, 1, 0, 1], TODAS], "Guerrero": [[1, 1, 1, 1], TODAS], "Hechicero": [[0, 0, 0, 0], SENC], "Mago": [[0, 0, 0, 0], SENC], "Monje": [[0, 0, 0, 0], "Armas sencillas y marciales con la propiedad ligera"],
    "Paladín": [[1, 1, 1, 1], TODAS], "Pícaro": [[1, 0, 0, 0], "Armas sencillas y marciales con la propiedad sutil o ligera", "Herramientas de ladrón"]
  };

  function tabla(t) { var o = {}; t.split("|").forEach(function (x) { var i = x.indexOf(":"); o[x.slice(0, i)] = x.slice(i + 1); }); return o; }
  function tiene(o, k) { return Object.prototype.hasOwnProperty.call(o, k); }
  function lista(v) { return Array.isArray(v) ? v : []; }
  function txt(v) { return typeof v === "string" || typeof v === "number" ? String(v).replace(/\s+/g, " ").trim() : ""; }
  function llave(t) { return txt(t).toLowerCase().replace(/ñ/g, "\u0001").normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/\u0001/g, "ñ").replace(/[^a-z0-9ñ|]+/g, " ").trim(); }
  function de(T, v) { var t = txt(v), k = t.toLowerCase().replace(/’/g, "'"); return tiene(T, k) ? T[k] : t; }
  function signo(n) { return (n < 0 ? "-" : "+") + Math.abs(n); }
  function mod(v) { return Math.floor((v - 10) / 2); }
  function clases(cls) { return txt(cls).split(/\s*\/\s*/).filter(function (c) { return tiene(CLASE, c); }); }

  function enHoja(n, especie) { var k = llave(n), T = especie ? HOJA_ESP : HOJA; return tiene(T, k) ? T[k] : txt(n); }
  /* Las claves con las que puede venir escrito algo: la del SRD y las de otras traducciones. */
  function nombres(n) { var k = enSrd(n); return [k].concat(Object.keys(SRD).filter(function (x) { return SRD[x] === k; })); }
  function enSrd(n) { var k = llave(n); return tiene(SRD, k) ? SRD[k] : k; }

  /* La página de algo: primero la que vino con su ficha importada. Los rasgos que comparten varias clases llevan la suya detrás. */
  function pagina(n, suyas, cls) {
    var k = llave(enHoja(n)), L = [k, llave(n), k + "|" + llave(cls)], r = 0;
    [suyas || {}, PAG].forEach(function (T) { L.forEach(function (x) { if (!r && tiene(T, x)) r = T[x]; }); });
    return r;
  }

  function entreno(cls) {
    var C = clases(cls), a = [false, false, false, false], h = [];
    /* Una multiclase no recibe todo lo de su segunda clase: solo se dan por seguras las de la primera. */
    if (!C.length) return null;
    CLASE[C[0]][0].forEach(function (x, i) { a[i] = !!x; });
    if (CLASE[C[0]][2]) h.push(CLASE[C[0]][2]);
    return { a: a, w: CLASE[C[0]][1], h: h };
  }
  function sabeUsar(arma, cls) {
    if (arma.c === "sencilla") return true;
    return clases(cls).some(function (c) { var w = CLASE[c][1]; return w === TODAS || c === "Monje" && /ligera/.test(arma.p) || c === "Pícaro" && /ligera|sutil/.test(arma.p); });
  }

  /* Un ataque por cada arma que lleva encima, y el golpe sin armas. o: { ab, bono, cls, niv, moch, mae, dotes, armas }. */
  function ataques(o) {
    var f = mod(o.ab.fue), d = mod(o.ab.des), monje = /Monje/.test(o.cls || ""), L = [], ya = {}, suma = function (n) { return n ? signo(n) : ""; };
    lista(o.moch).forEach(function (m) {
      var k = llave(m.n), plus = +(/\+\s?([1-3])\b/.exec(m.n) || [0, 0])[1];
      var A = lista(o.armas).filter(function (a) { var q = llave(a.n); return k === q || k.indexOf(q + " ") === 0; }).sort(function (a, b) { return b.n.length - a.n.length; })[0];
      if (!A || ya[k]) return;
      ya[k] = 1;
      var agil = /sutil/.test(A.p) || monje && !A.dist && (A.c === "sencilla" || /ligera/.test(A.p)), b = A.dist && !/sutil/.test(A.p) ? d : agil ? Math.max(f, d) : f;
      var arco = A.dist && lista(o.dotes).some(function (x) { return /tiro con arco/i.test(x); }) ? 2 : 0, sabe = sabeUsar(A, o.cls);
      var mae = lista(o.mae).some(function (x) { return llave(x) === llave(A.n); });
      L.push({ n: txt(m.n), b: signo(b + plus + arco + (sabe ? o.bono : 0)), d: A.d + suma(b + plus) + " " + A.t,
        o: [A.c].concat(A.p ? A.p : [], mae ? "maestría " + A.m + " (" + MAE_EN[A.m] + ")" : [], sabe ? [] : "sin competencia").join(", ").replace(/\((\d+(?:,\d+)?\/\d+)\)/g, "($1 m)") });
    });
    var m2 = monje ? Math.max(f, d) : f, dado = monje ? (o.niv >= 17 ? "1d12" : o.niv >= 11 ? "1d10" : o.niv >= 5 ? "1d8" : "1d6") : "";
    L.push({ n: "Ataque sin armas", b: signo(m2 + o.bono), d: (dado ? dado + suma(m2) : String(Math.max(1, 1 + m2))) + " contundente", o: "" });
    return L;
  }

  /* Los trucos que hacen daño, con su ataque o su CD. x es la fila de la SRD: nombre, nivel, escuela, clases, tiempo, alcance, componentes, duración y texto. */
  function truco(x, h) {
    var t = String(x[8]).split("\nMejora de truco")[0], q = /(\d+)d(\d+) de daño (?:de )?([a-záéíóúñ]+)/.exec(t), s = /salvación de (Fuerza|Destreza|Constitución|Inteligencia|Sabiduría|Carisma)/.exec(t), at = /ataque de conjuro/.test(t);
    if (+x[1] !== 0 || !q || !(s || at)) return null;
    var veces = h.niv >= 17 ? 4 : h.niv >= 11 ? 3 : h.niv >= 5 ? 2 : 1, rayos = llave(x[0]) === "descarga sobrenatural";
    if (at ? h.satk == null : h.sdc == null) return null;
    return { n: enHoja(x[0]), b: at ? signo(h.satk) : "CD " + h.sdc + " " + s[1].slice(0, 3).toUpperCase(), d: (rayos ? q[1] : q[1] * veces) + "d" + q[2] + " " + q[3], o: "truco, " + txt(x[5]) + (rayos && veces > 1 ? ", " + veces + " rayos" : "") };
  }

  /* Los atributos de una especie, sacados del texto de la SRD, que los trae seguidos. */
  function especie(nombre, texto) {
    var base = Object.keys(ATRIBUTOS).filter(function (k) { return txt(nombre).indexOf(k) === 0; })[0], t = String(texto || ""), i = base ? t.toLowerCase().indexOf("como " + base.toLowerCase() + ",") : -1, L = [];
    if (i < 0) return [];
    t.slice(i).split("\n").slice(1).some(function (l) {
      if (/^Como [a-zé]+, tienes/.test(l)) return true;
      var n = ATRIBUTOS[base].filter(function (a) { return l.indexOf(a + ". ") === 0; })[0];
      if (n) L.push({ n: n, d: l.slice(n.length + 2).replace(/ \(consulta el capítulo[^)]*\)/, "") });
      else if (L.length) L[L.length - 1].d += (/[.:]$/.test(L[L.length - 1].d) ? "\n" : " ") + l;
      return false;
    });
    return L;
  }

  /* ---- lo que trae el PDF de D&D Beyond ---- */

  function seccion(t, n) { var m = new RegExp("=== " + n + " ===([\\s\\S]*?)(?====|$)", "i").exec(t); return m ? txt(m[1]).split(/\s*,\s*/).filter(Boolean) : []; }
  function numerados(F, base) {
    return Object.keys(F).filter(function (k) { return new RegExp("^" + base + "\\d+$").test(k); }).sort(function (a, b) { return a.slice(base.length) - b.slice(base.length); }).map(function (k) { return [k.slice(base.length), F[k]]; });
  }
  function frase(t) { t = txt(t); return t && !/[.!?…]$/.test(t) ? t + "." : t; }
  function kilos(lb) { var n = parseFloat(String(lb).replace(",", ".")); return isFinite(n) && n > 0 ? n / 2 : 0; }

  /* La ficha que descarga el jugador desde aquí (fichapdf.js): el equipo, las dotes y las maestrías van en sus cajas, no en campos sueltos. */
  function dePropia(F, o, junta) {
    var L = function (t) { return String(t || "").split(/\r\n?|\n/).map(txt).filter(Boolean); }, mae = [];
    L(F.feats).forEach(function (l) { var n = l.split(". ")[0]; if (n.length <= 60 && o.dotes.indexOf(n) < 0) o.dotes.push(n); });
    L(F.equipment).forEach(function (l) {
      var m = /^(?:(\d+) × )?(.+?)(?: \((\d+(?:,\d+)?) kg\))?$/.exec(l);
      junta(m[2], +m[1] || 1, m[3] ? parseFloat(m[3].replace(",", ".")) : 0);
    });
    for (var i = 1; i < 7; i++) if (/maestría/.test(txt(F["wpnnotes" + i]) + txt(F["wpnnotes" + i + "b"]))) mae.push(txt(F["wpnname" + (i > 1 ? i : "")]));
    if (mae.length) o.ofi.mae = mae;
    [["asp", F.appearance], ["his", F.characterbackstory]].forEach(function (c) { var t = L(c[1]).join("\n"); if (t) o.ofi[c[0]] = t; });
  }
  /* El nombre con el que el panel guarda un conjuro, venga en inglés o con el de la hoja en español. */
  function conjuro(n) { var es = de(CONJ, n), k = enSrd(es), q = Object.keys(CONJ).filter(function (e) { return llave(CONJ[e]) === k; })[0]; return q ? CONJ[q] : es; }

  /* F: los campos del PDF con el nombre en minúsculas y sin espacios. Solo sale lo que está escrito en la hoja. */
  function deBeyond(F) {
    var P = String(F.proficiencieslang || ""), R = ["featurestraits1", "featurestraits2", "featurestraits3", "featurestraits4", "featurestraits5"].map(function (k) { return F[k] || ""; }).join("\n");
    var o = { ofi: { pag: {}, peso: {} }, conj: [], dotes: [], moch: [] }, X = o.ofi, m;
    var pon = function (k, v) { if (v) X[k] = v; };
    pon("tam", de(TAMANO, F.size)); pon("alin", de(ALINEA, F.alignment));
    pon("idi", seccion(P, "LANGUAGES").map(function (x) { return de(IDIOMAS, x); }).join(", ") || txt(F.languages)); pon("herr", seccion(P, "TOOLS").map(function (x) { return de(EQUIPO, x); }).join(", ") || txt(F.tools));
    if (/milestone|hitos/i.test(txt(F.experiencepoints))) X.hito = true;
    pon("his", [["", F.characterbackstory || F.backstory], ["Personalidad: ", F.personalitytraits], ["Ideales: ", F.ideals], ["Vínculos: ", F.bonds], ["Defectos: ", F.flaws]].filter(function (x) { return txt(x[1]); }).map(function (x) { return x[0] + frase(x[1]); }).join("\n"));
    var A = [["", F.gender], ["Edad: ", F.age], ["Altura: ", F.height], ["Peso: ", F.weight], ["Pelo: ", F.hair], ["Ojos: ", F.eyes], ["Piel: ", F.skin], ["Fe: ", F.faith]].filter(function (x) { return txt(x[1]) && !/^-+$/.test(txt(x[1])); }).map(function (x) { return x[0] + txt(x[1]); }).join(". ");
    var N = /Appearance:\s*([\s\S]+)/i.exec(String(F.additionalnotes1 || ""));
    pon("asp", [frase(A), N ? frase(N[1]) : "", frase(F.appearance)].filter(Boolean).join("\n"));
    var re = /\*\s*([^•\n]+?)\s*•\s*PHB-2024\s+(\d+)/g, en, base, cls = "";
    while ((m = re.exec(R))) {
      en = m[1].toLowerCase().replace(/’/g, "'"); base = en.replace(/\s*\(.*\)$/, "");
      if (!tiene(RASGO, base)) continue;
      cls = RASGO[base];
      if (!X.pag[llave(cls)]) X.pag[llave(cls)] = +m[2];
      if (/^(Alerta|Atacante salvaje|Habilidoso|Iniciado en la magia)$/.test(cls)) o.dotes.push(cls + ({ "(cleric)": " (clérigo)", "(druid)": " (druida)", "(wizard)": " (mago)" }[en.slice(base.length).trim()] || ""));
    }
    var mae = []; re = /\|\s*([A-Za-z ]+?)\s*\((Sap|Topple|Push|Cleave|Nick|Vex|Slow|Graze)\)/g;
    while ((m = re.exec(R))) if (tiene(EQUIPO, m[1].toLowerCase()) && mae.indexOf(EQUIPO[m[1].toLowerCase()]) < 0) mae.push(EQUIPO[m[1].toLowerCase()]);
    if (mae.length) X.mae = mae;
    numerados(F, "spellname").forEach(function (x) {
      var es = conjuro(x[1].replace(/\s*[[(].*[\])]$/, "")), pg = /PHB-2024\s+(\d+)/.exec(String(F["spellpage" + x[0]] || ""));
      if (es && o.conj.indexOf(es) < 0) o.conj.push(es);
      if (pg) X.pag[llave(es)] = +pg[1];
    });
    var junta = function (n, c, kg) {
      var y = o.moch.filter(function (z) { return z.n === n; })[0];
      if (y) y.c = (y.c == null ? 1 : y.c) + c; else o.moch.push({ n: n, c: c > 1 ? c : null, u: "" });
      if (kg) X.peso[llave(n)] = Math.round(kg / c * 1000) / 1000;
    };
    numerados(F, "eqname").forEach(function (x) { junta(de(EQUIPO, x[1]), parseInt(F["eqqty" + x[0]], 10) || 1, kilos(F["eqweight" + x[0]])); });
    if (F.speciestraits != null || F.equipment != null) dePropia(F, o, junta);
    [["cp", "cobre"], ["sp", "plata"], ["ep", "electro"], ["gp", "oro"], ["pp", "platino"]].forEach(function (x) { var n = parseInt(F[x[0]], 10); if (n > 0) o.moch.push({ n: "Monedas de " + x[1], c: n, u: "" }); });
    ["pag", "peso"].forEach(function (k) { if (!Object.keys(X[k]).length) delete X[k]; });
    return o;
  }

  g.OFICIAL = { CONJ: CONJ, EQUIPO: EQUIPO, RASGO: RASGO, ATRIBUTOS: ATRIBUTOS, CLASE: CLASE, llave: llave, enHoja: enHoja, enSrd: enSrd, nombres: nombres, pagina: pagina, entreno: entreno, ataques: ataques, truco: truco, especie: especie, deBeyond: deBeyond };
})(typeof window !== "undefined" ? window : globalThis);
