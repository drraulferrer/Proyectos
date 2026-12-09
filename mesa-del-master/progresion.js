/* Progresión de personaje con las reglas de 2024 (SRD 5.2.1 de Wizards of the Coast, CC BY 4.0; créditos en data/CREDITOS.md):
   rasgos por nivel, subclase, mejoras y dotes, maestría con armas, estilo de combate, conjuros por nivel, linajes de especie,
   compra de puntos y tirada de características. "Tus libros" son opciones que el máster añade de manuales que tenga (por ejemplo,
   una subclase de Tasha): se validan aquí y se suman a la SRD sin pisarla. Expone window.PROGRESION. */
(function (g) {
  "use strict";

  var ABK = ["fue", "des", "con", "int", "sab", "car"];
  var COSTE = { 8: 0, 9: 1, 10: 2, 11: 3, 12: 4, 13: 5, 14: 7, 15: 9 }, PUNTOS = 27;
  var RASGOS = {"Bárbaro": [[1, "Defensa sin armadura"], [1, "Furia"], [1, "Maestría con armas"], [2, "Ataque temerario"], [2, "Sentir el peligro"], [3, "Conocimiento primigenio"], [5, "Ataque adicional"], [5, "Movimiento rápido"], [7, "Instinto salvaje"], [7, "Salto instintivo"], [9, "Golpe brutal"], [11, "Furia implacable"], [13, "Golpe brutal mejorado"], [15, "Furia persistente"], [17, "Golpe brutal mejorado"], [18, "Poderío indómito"], [20, "Campeón primordial"]], "Bardo": [[1, "Inspiración bárdica"], [1, "Lanzamiento de conjuros"], [2, "Aprendiz de mucho"], [2, "Pericia"], [5, "Fuente de inspiración"], [7, "Contraencantamiento"], [9, "Pericia"], [10, "Secretos mágicos"], [18, "Inspiración superior"], [20, "Palabras de creación"]], "Brujo": [[1, "Invocaciones sobrenaturales"], [1, "Magia del pacto"], [2, "Astucia mágica"], [9, "Contactar patrón"], [11, "Arcanum místico (conjuro de nivel 6)"], [13, "Arcanum místico (conjuro de nivel 7)"], [15, "Arcanum místico (conjuro de nivel 8)"], [17, "Arcanum místico (conjuro de nivel 9)"], [20, "Maestro sobrenatural"]], "Clérigo": [[1, "Lanzamiento de conjuros"], [1, "Orden divina"], [2, "Canalizar divinidad"], [5, "Abrasar muertos vivientes"], [7, "Golpes benditos"], [10, "Intercesión divina"], [14, "Golpes benditos mejorados"], [20, "Intercesión divina mayor"]], "Druida": [[1, "Druídico"], [1, "Lanzamiento de conjuros"], [1, "Orden primigenia"], [2, "Compañero salvaje"], [2, "Forma salvaje"], [5, "Resurgimiento salvaje"], [7, "Furia elemental"], [15, "Furia elemental mejorada"], [18, "Conjurar como bestia"], [20, "Archidruida"]], "Explorador": [[1, "Lanzamiento de conjuros"], [1, "Enemigo predilecto"], [1, "Maestría con armas"], [2, "Estilo de combate"], [2, "Explorador hábil"], [5, "Ataque adicional"], [6, "Errante"], [9, "Pericia"], [10, "Infatigable"], [13, "Cazador persistente"], [14, "Velo de la naturaleza"], [17, "Cazador preciso"], [18, "Sentidos salvajes"], [20, "Azote de enemigos"]], "Guerrero": [[1, "Estilo de combate"], [1, "Maestría con armas"], [1, "Tomar aliento"], [2, "Acción súbita (un uso)"], [2, "Mente táctica"], [5, "Ataque adicional"], [5, "Desplazamiento táctico"], [9, "Indómito (un uso)"], [9, "Maestro táctico"], [11, "Dos ataques adicionales"], [13, "Indómito (dos usos)"], [13, "Ataques estudiados"], [17, "Acción súbita (dos usos)"], [17, "Indómito (tres usos)"], [20, "Tres ataques adicionales"]], "Hechicero": [[1, "Lanzamiento de conjuros"], [1, "Hechicería innata"], [2, "Fuente de magia"], [2, "Metamagia"], [5, "Recuperación mágica"], [7, "Encarnación mágica"], [10, "Metamagia"], [17, "Metamagia"], [20, "Apoteosis arcana"]], "Mago": [[1, "Lanzamiento de conjuros"], [1, "Adepto en rituales"], [1, "Recuperación arcana"], [2, "Académico"], [5, "Memorizar conjuro"], [18, "Maestría sobre conjuros"], [20, "Conjuros característicos"]], "Monje": [[1, "Artes marciales"], [1, "Defensa sin armadura"], [2, "Concentración de monje"], [2, "Metabolismo asombroso"], [2, "Movimiento sin armadura"], [3, "Desviar ataques"], [4, "Caída lenta"], [5, "Ataque adicional"], [5, "Golpe aturdidor"], [6, "Golpes potenciados"], [7, "Evasión"], [9, "Movimiento acrobático"], [10, "Autorrestablecimiento"], [10, "Concentración agudizada"], [13, "Desviar energía"], [14, "Superviviente disciplinado"], [15, "Concentración perfecta"], [18, "Defensa superior"], [20, "Cuerpo y mente"]], "Paladín": [[1, "Imponer las manos"], [1, "Lanzamiento de conjuros"], [1, "Maestría con armas"], [2, "Castigo de paladín"], [2, "Estilo de combate"], [3, "Canalizar divinidad"], [5, "Ataque adicional"], [5, "Corcel fiel"], [6, "Aura de protección"], [9, "Abjurar de los enemigos"], [10, "Aura de coraje"], [11, "Golpes radiantes"], [14, "Toque reparador"], [18, "Expansión de aura"]], "Pícaro": [[1, "Ataque furtivo"], [1, "Jerga de ladrones"], [1, "Maestría con armas"], [1, "Pericia"], [2, "Acción astuta"], [3, "Puntería certera"], [5, "Esquiva asombrosa"], [5, "Golpe astuto"], [6, "Pericia"], [7, "Evasión"], [7, "Talentos fiables"], [11, "Golpe astuto mejorado"], [14, "Golpes taimados"], [15, "Mente escurridiza"], [18, "Elusivo"], [20, "Golpe de suerte"]]};
  var RASGOS_SUB = {"Senda del berserker": [[3, "Frenesí"], [6, "Furia irracional"], [10, "Represalia"], [14, "Presencia intimidante"]], "Colegio del conocimiento": [[3, "Competencias adicionales"], [3, "Palabras cortantes"], [6, "Descubrimientos mágicos"], [14, "Habilidad sin parangón"]], "Patrón infernal": [[3, "Bendición del oscuro"], [3, "Conjuros del infernal"], [6, "La suerte del oscuro"], [10, "Resistencia infernal"], [14, "Arrastrar por el infierno"]], "Dominio de la vida": [[3, "Conjuros del dominio de la vida"], [3, "Discípulo de la vida"], [3, "Preservar vida"], [6, "Sanador bendito"], [17, "Sanación suprema"]], "Círculo de la tierra": [[3, "Ayuda de la tierra"], [3, "Conjuros del círculo de la tierra"], [6, "Recuperación natural"], [10, "Protección de la naturaleza"], [14, "Santuario de la naturaleza"]], "Cazador": [[3, "El cazador y la presa"], [3, "Sabiduría del cazador"], [7, "Tácticas defensivas"], [11, "El cazador experto y la presa"], [15, "Defensa de cazador experto"]], "Campeón": [[3, "Atleta sobresaliente"], [3, "Crítico mejorado"], [7, "Estilo de combate adicional"], [10, "Guerrero heroico"], [15, "Crítico superior"], [18, "Superviviente"]], "Hechicería dracónica": [[3, "Conjuros dracónicos"], [3, "Resistencia dracónica"], [6, "Afinidad elemental"], [14, "Alas de dragón"], [18, "Compañero dragón"]], "Evocador": [[3, "Experto en evocación"], [3, "Truco potente"], [6, "Esculpir conjuros"], [10, "Evocación potenciada"], [14, "Sobrecanalizar"]], "Guerrero de la mano abierta": [[3, "Técnica de la mano abierta"], [6, "Plenitud de cuerpo"], [11, "Paso veloz"], [17, "Palma estremecedora"]], "Juramento de entrega": [[3, "Arma sagrada"], [3, "Conjuros del juramento"], [7, "Aura de entrega"], [15, "Castigo protector"], [20, "Halo sagrado"]], "Ladrón": [[3, "Manos rápidas"], [3, "Balconero"], [9, "Sigilo supremo"], [13, "Usar objetos mágicos"], [17, "Reflejos de ladrón"]]};
  var SUBCLASES = {"Bárbaro": "Senda del berserker", "Bardo": "Colegio del conocimiento", "Brujo": "Patrón infernal", "Clérigo": "Dominio de la vida", "Druida": "Círculo de la tierra", "Explorador": "Cazador", "Guerrero": "Campeón", "Hechicero": "Hechicería dracónica", "Mago": "Evocador", "Monje": "Guerrero de la mano abierta", "Paladín": "Juramento de entrega", "Pícaro": "Ladrón"};
  var MEJORAS = { "Guerrero": [4, 6, 8, 12, 14, 16], "Pícaro": [4, 8, 10, 12, 16] }, MEJORAS_BASE = [4, 8, 12, 16], EPICO = 19, NIVEL_SUB = 3;
  var MAESTRIA = { "Bárbaro": [[1, 2], [4, 3], [10, 4]], "Guerrero": [[1, 3], [4, 4], [10, 5], [16, 6]], "Paladín": [[1, 2]], "Explorador": [[1, 2]], "Pícaro": [[1, 2]] };
  var ESTILO = { "Guerrero": 1, "Paladín": 2, "Explorador": 2 };
  var LANZA = { "Bardo": "pleno", "Clérigo": "pleno", "Druida": "pleno", "Hechicero": "pleno", "Mago": "pleno", "Paladín": "medio", "Explorador": "medio", "Brujo": "pacto" };
  var MARCIALES = ["Bárbaro", "Guerrero", "Paladín", "Explorador"];

  /* Tabla "Armas" de la SRD 5.2.1: nombre, daño, tipo, propiedades, maestría, categoría y si es a distancia. */
  var ARMAS = [
    ["Bastón", "1d6", "contundente", "versátil (1d8)", "Derribar", "s", 0], ["Daga", "1d4", "perforante", "arrojadiza (6/18), ligera, sutil", "Mellar", "s", 0],
    ["Garrote", "1d4", "contundente", "ligera", "Ralentizar", "s", 0], ["Garrote grande", "1d8", "contundente", "a dos manos", "Empujar", "s", 0],
    ["Hacha de mano", "1d6", "cortante", "arrojadiza (6/18), ligera", "Molestar", "s", 0], ["Hoz", "1d4", "cortante", "ligera", "Mellar", "s", 0],
    ["Jabalina", "1d6", "perforante", "arrojadiza (9/36)", "Ralentizar", "s", 0], ["Lanza", "1d6", "perforante", "arrojadiza (6/18), versátil (1d8)", "Debilitar", "s", 0],
    ["Martillo ligero", "1d4", "contundente", "arrojadiza (6/18), ligera", "Mellar", "s", 0], ["Maza", "1d6", "contundente", "", "Debilitar", "s", 0],
    ["Arco corto", "1d6", "perforante", "a dos manos, munición (24/96)", "Molestar", "s", 1], ["Ballesta ligera", "1d8", "perforante", "a dos manos, munición (24/96), recarga", "Ralentizar", "s", 1],
    ["Dardo", "1d4", "perforante", "arrojadiza (6/18), sutil", "Molestar", "s", 1], ["Honda", "1d4", "contundente", "munición (9/36)", "Ralentizar", "s", 1],
    ["Alabarda", "1d10", "cortante", "a dos manos, gran alcance, pesada", "Hender", "m", 0], ["Cimitarra", "1d6", "cortante", "ligera, sutil", "Mellar", "m", 0],
    ["Espada corta", "1d6", "perforante", "ligera, sutil", "Molestar", "m", 0], ["Espada larga", "1d8", "cortante", "versátil (1d10)", "Debilitar", "m", 0],
    ["Espadón", "2d6", "cortante", "a dos manos, pesada", "Rozar", "m", 0], ["Estoque", "1d8", "perforante", "sutil", "Molestar", "m", 0],
    ["Guja", "1d10", "cortante", "a dos manos, gran alcance, pesada", "Rozar", "m", 0], ["Hacha a dos manos", "1d12", "cortante", "a dos manos, pesada", "Hender", "m", 0],
    ["Hacha de guerra", "1d8", "cortante", "versátil (1d10)", "Derribar", "m", 0], ["Lanza de caballería", "1d10", "perforante", "a dos manos (salvo montado), gran alcance, pesada", "Derribar", "m", 0],
    ["Látigo", "1d4", "cortante", "gran alcance, sutil", "Ralentizar", "m", 0], ["Lucero del alba", "1d8", "perforante", "", "Debilitar", "m", 0],
    ["Mangual", "1d8", "contundente", "", "Debilitar", "m", 0], ["Martillo de guerra", "1d8", "contundente", "versátil (1d10)", "Empujar", "m", 0],
    ["Maza a dos manos", "2d6", "contundente", "a dos manos, pesada", "Derribar", "m", 0], ["Pica", "1d10", "perforante", "a dos manos, gran alcance, pesada", "Empujar", "m", 0],
    ["Pico de guerra", "1d8", "perforante", "versátil (1d10)", "Debilitar", "m", 0], ["Tridente", "1d8", "perforante", "arrojadiza (6/18), versátil (1d10)", "Derribar", "m", 0],
    ["Arco largo", "1d8", "perforante", "a dos manos, munición (45/180), pesada", "Ralentizar", "m", 1], ["Ballesta de mano", "1d6", "perforante", "ligera, munición (9/36), recarga", "Molestar", "m", 1],
    ["Ballesta pesada", "1d10", "perforante", "a dos manos, munición (30/120), pesada, recarga", "Empujar", "m", 1], ["Cerbatana", "1", "perforante", "munición (7,5/30), recarga", "Molestar", "m", 1],
    ["Mosquete", "1d12", "perforante", "a dos manos, munición (12/36), recarga", "Ralentizar", "m", 1], ["Pistola", "1d10", "perforante", "munición (9/27), recarga", "Molestar", "m", 1]
  ].map(function (a) { return { n: a[0], d: a[1], t: a[2], p: a[3], m: a[4], c: a[5] === "s" ? "sencilla" : "marcial", dist: !!a[6] }; });

  var MAESTRIAS = {
    "Debilitar": "Si aciertas, el objetivo tiene desventaja en su próxima tirada de ataque antes de tu siguiente turno.",
    "Derribar": "Si aciertas, el objetivo hace una salvación de Constitución (CD 8 + modificador del ataque + competencia) o queda derribado.",
    "Empujar": "Si aciertas, puedes empujar 3 m en línea recta a una criatura Grande o más pequeña.",
    "Hender": "Si aciertas cuerpo a cuerpo, puedes atacar a otra criatura a 1,5 m de la primera; ese daño no suma tu modificador. Una vez por turno.",
    "Mellar": "El ataque extra de la propiedad ligera puede ir dentro de la acción de atacar en vez de como acción adicional. Una vez por turno.",
    "Molestar": "Si aciertas y causas daño, tienes ventaja en tu siguiente ataque contra esa criatura antes del final de tu siguiente turno.",
    "Ralentizar": "Si aciertas y causas daño, su velocidad baja 3 m hasta el principio de tu siguiente turno.",
    "Rozar": "Si fallas, causas igualmente tanto daño como el modificador que usaste en el ataque."
  };

  /* Dotes de la SRD 5.2.1. req: nivel mínimo, estilo (rasgo Estilo de combate), conjuros (rasgo Lanzamiento de conjuros), fd13 (Fuerza o Destreza 13).
     ab: características que puede subir la dote (["*"] = cualquiera); max: tope de esa subida. */
  var DOTES = [
    { n: "Alerta", cat: "origen", r: "Sumas tu bonificador de competencia a la iniciativa y puedes intercambiarla con un aliado dispuesto." },
    { n: "Atacante salvaje", cat: "origen", r: "Una vez por turno, al acertar con un arma, tiras dos veces los dados de daño y te quedas con el que prefieras." },
    { n: "Habilidoso", cat: "origen", r: "Competencia en tres habilidades o herramientas a tu elección. Repetible." },
    { n: "Iniciado en la magia", cat: "origen", r: "Dos trucos y un conjuro de nivel 1 de la lista de clérigo, druida o mago; el conjuro se lanza una vez gratis por descanso largo. Repetible con otra lista." },
    { n: "Mejora de característica", cat: "general", req: { nivel: 4 }, ab: ["*"], dos: true, max: 20, r: "+2 a una característica o +1 a dos, hasta 20. Repetible." },
    { n: "Apresador", cat: "general", req: { nivel: 4, fd13: true }, ab: ["fue", "des"], max: 20, r: "+1 a Fuerza o Destreza. Golpear y agarrar en el mismo ataque sin armas, ventaja contra quien agarras y moverlo sin coste extra." },
    { n: "Combate con armas a dos manos", cat: "estilo", req: { estilo: true }, r: "Con un arma a dos manos o versátil empuñada con ambas, los 1 y 2 de los dados de daño cuentan como 3." },
    { n: "Combate con dos armas", cat: "estilo", req: { estilo: true }, r: "El ataque extra de la propiedad ligera suma tu modificador al daño." },
    { n: "Defensa", cat: "estilo", req: { estilo: true }, ca: 1, r: "+1 a la CA mientras lleves armadura ligera, media o pesada." },
    { n: "Tiro con arco", cat: "estilo", req: { estilo: true }, r: "+2 a las tiradas de ataque con armas a distancia." },
    { n: "Don de la pericia en combate", cat: "epico", req: { nivel: 19 }, ab: ["*"], max: 30, r: "+1 a una característica (hasta 30). Una vez por ronda, conviertes un fallo de ataque en acierto." },
    { n: "Don de la visión verdadera", cat: "epico", req: { nivel: 19 }, ab: ["*"], max: 30, r: "+1 a una característica (hasta 30). Visión verdadera hasta 18 m." },
    { n: "Don del ataque imparable", cat: "epico", req: { nivel: 19 }, ab: ["fue", "des"], max: 30, r: "+1 a Fuerza o Destreza (hasta 30). Tu daño contundente, cortante y perforante ignora la resistencia; con un 20 natural sumas daño igual a la característica subida." },
    { n: "Don del destino", cat: "epico", req: { nivel: 19 }, ab: ["*"], max: 30, r: "+1 a una característica (hasta 30). Tras una prueba con d20 a 18 m, sumas o restas 2d4; se recupera al tirar iniciativa o descansar." },
    { n: "Don del espíritu de la noche", cat: "epico", req: { nivel: 19 }, ab: ["*"], max: 30, r: "+1 a una característica (hasta 30). En luz tenue u oscuridad, te vuelves invisible como acción adicional y resistes todo daño salvo psíquico y radiante." },
    { n: "Don del recuerdo de conjuros", cat: "epico", req: { nivel: 19, conjuros: true }, ab: ["int", "sab", "car"], max: 30, r: "+1 a Inteligencia, Sabiduría o Carisma (hasta 30). Al gastar un espacio de nivel 1 a 4, tira 1d4: si sale su nivel, no se gasta." },
    { n: "Don del viaje dimensional", cat: "epico", req: { nivel: 19 }, ab: ["*"], max: 30, r: "+1 a una característica (hasta 30). Tras atacar o usar magia, te teletransportas hasta 9 m." }
  ];

  /* Elecciones de especie. cj: truco de nivel 1 y conjuros de los niveles 3 y 5 (nombres exactos de data/srd-conjuros.json). */
  var LINAJES = {
    "Dracónido": { etq: "Linaje dracónico", ops: [["Azul", "relámpago"], ["Blanco", "frío"], ["Bronce", "relámpago"], ["Cobre", "ácido"], ["Negro", "ácido"], ["Oro", "fuego"], ["Oropel", "fuego"], ["Plata", "frío"], ["Rojo", "fuego"], ["Verde", "veneno"]].map(function (x) { return { n: x[0], r: "Aliento y resistencia de " + x[1] }; }) },
    "Elfo": { etq: "Linaje élfico", ops: [
      { n: "Alto elfo", r: "Truco de mago cambiable tras un descanso largo", cj: [[1, "Prestidigitación"], [3, "Detectar magia"], [5, "Paso brumoso"]] },
      { n: "Drow", r: "Visión en la oscuridad 36 m", cj: [[1, "Luces danzantes"], [3, "Fuego feérico"], [5, "Oscuridad"]] },
      { n: "Elfo de los bosques", r: "Velocidad 10,5 m", v: 10.5, cj: [[1, "Saber druídico"], [3, "Zancada prodigiosa"], [5, "Pasar sin rastro"]] }] },
    "Gnomo": { etq: "Linaje gnomo", ops: [
      { n: "Gnomo de las rocas", r: "Dispositivos mecánicos con prestidigitación", cj: [[1, "Prestidigitación"], [1, "Reparar"]] },
      { n: "Gnomo de los bosques", r: "Habla con los animales tantas veces como tu competencia", cj: [[1, "Ilusión menor"], [1, "Hablar con los animales"]] }] },
    "Goliat": { etq: "Linaje gigante", ops: [["Abrasión del fuego", "fuego", "+1d10 de fuego al acertar"], ["Caída de las colinas", "las colinas", "derriba al acertar"], ["Excursión de las nubes", "las nubes", "teletransporte de 9 m"], ["Frío de la escarcha", "escarcha", "+1d6 de frío y −3 m de velocidad"], ["Resistencia de la piedra", "piedra", "reduce el daño 1d12 + Constitución"], ["Trueno de la tormenta", "las tormentas", "1d8 de trueno a quien te dañe"]].map(function (x) { return { n: x[0], r: "gigante de " + x[1] + ", " + x[2] }; }) },
    "Tiefling": { etq: "Legado infernal", ops: [
      { n: "Abisal", r: "Resistencia al veneno", cj: [[1, "Taumaturgia"], [1, "Rociada venenosa"], [3, "Rayo nauseabundo"], [5, "Inmovilizar persona"]] },
      { n: "Ctónico", r: "Resistencia al daño necrótico", cj: [[1, "Taumaturgia"], [1, "Toque helado"], [3, "Falsa vida"], [5, "Rayo debilitador"]] },
      { n: "Infernal", r: "Resistencia al fuego", cj: [[1, "Taumaturgia"], [1, "Descarga de fuego"], [3, "Reprensión infernal"], [5, "Oscuridad"]] }] }
  };

  function lista(v) { return Array.isArray(v) ? v : []; }
  function texto(v, max) { return String(v == null ? "" : v).replace(/[\u0000-\u001f<>]/g, " ").replace(/\s+/g, " ").trim().slice(0, max); }
  function entre(n, a, b) { return Math.max(a, Math.min(b, Math.round(Number(n) || 0))); }
  function copia(ab) { var r = {}; ABK.forEach(function (k) { r[k] = Number(ab && ab[k]) || 10; }); return r; }
  function propias(L, tipo) { return lista(L).filter(function (x) { return x && x.tipo === tipo; }); }

  function subclasesDe(clase, libros) {
    var base = SUBCLASES[clase] ? [SUBCLASES[clase]] : [];
    return base.concat(propias(libros, "subclase").filter(function (x) { return x.clase === clase && base.indexOf(x.n) < 0; }).map(function (x) { return x.n; }));
  }
  function rasgosSub(sub, libros) {
    if (RASGOS_SUB[sub]) return RASGOS_SUB[sub];
    var p = propias(libros, "subclase").filter(function (x) { return x.n === sub; })[0];
    return p ? lista(p.rasgos) : null;
  }
  /* Rasgos ganados hasta el nivel lv. Sin subclase elegida, sus niveles salen como "Rasgo de subclase". */
  function rasgos(clase, lv, sub, libros) {
    var R = lista(RASGOS[clase]).filter(function (x) { return x[0] <= lv; }).map(function (x) { return { lv: x[0], n: x[1] }; });
    if (lv >= NIVEL_SUB && RASGOS[clase]) {
      var S = sub ? rasgosSub(sub, libros) : null;
      if (S) R = R.concat(S.filter(function (x) { return x[0] <= lv; }).map(function (x) { var o = { lv: x[0], n: x[1], sub: true }; if (x[2]) o.r = x[2]; return o; }));
      else R = R.concat(lista(RASGOS_SUB[SUBCLASES[clase]]).filter(function (x, i, A) { return x[0] <= lv && (i === 0 || A[i - 1][0] !== x[0]); }).map(function (x) { return { lv: x[0], n: x[0] === NIVEL_SUB ? "Subclase" : "Rasgo de subclase", sub: true }; }));
    }
    return R.sort(function (a, b) { return a.lv - b.lv; });
  }
  function elecciones(clase, lv) {
    var E = (MEJORAS[clase] || MEJORAS_BASE).filter(function (n) { return n <= lv; }).map(function (n) { return { nivel: n, tipo: "mejora" }; });
    if (lv >= EPICO) E.push({ nivel: EPICO, tipo: "epico" });
    return E;
  }
  function maestrias(clase, lv) { var n = 0; lista(MAESTRIA[clase]).forEach(function (x) { if (lv >= x[0]) n = x[1]; }); return n; }
  function estilo(clase, lv) { return !!ESTILO[clase] && lv >= ESTILO[clase]; }
  function armasDe(clase) {
    if (MARCIALES.indexOf(clase) >= 0) return ARMAS;
    if (clase === "Pícaro") return ARMAS.filter(function (a) { return a.c === "sencilla" || /sutil|ligera/.test(a.p); });
    return ARMAS.filter(function (a) { return a.c === "sencilla"; });
  }
  function clave(clase) { return String(clase || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, ""); }
  function conjuros(clase, lv) {
    var t = LANZA[clase], F = g.FICHA || {}, k = clave(clase);
    if (!t) return { trucos: 0, preparados: 0, max: 0 };
    var max = t === "medio" ? Math.min(5, Math.ceil(lv / 4)) : t === "pacto" ? Math.min(5, Math.ceil(lv / 2)) : Math.min(9, Math.ceil(lv / 2));
    return { trucos: F.TRUCOS && F.TRUCOS[k] ? F.TRUCOS[k][lv - 1] : 0, preparados: F.PREP && F.PREP[k] ? F.PREP[k][lv - 1] : 0, max: max };
  }

  function todasDotes(libros) {
    var nombres = DOTES.map(function (d) { return d.n; });
    return DOTES.concat(propias(libros, "dote").filter(function (d) { return nombres.indexOf(d.n) < 0; }).map(function (d) { return { n: d.n, cat: d.cat, r: d.r, ab: d.ab, max: 20, req: d.cat === "general" ? { nivel: 4 } : d.cat === "epico" ? { nivel: 19 } : d.cat === "estilo" ? { estilo: true } : {}, propia: true, libro: d.libro }; }));
  }
  function cumple(d, c) {
    var q = d.req || {}, ab = c.ab || {};
    if (q.nivel && (c.nivel || 1) < q.nivel) return false;
    if (q.estilo && !estilo(c.clase, c.nivel || 1)) return false;
    if (q.conjuros && !LANZA[c.clase]) return false;
    if (q.fd13 && !((ab.fue || 0) >= 13 || (ab.des || 0) >= 13)) return false;
    return true;
  }
  /* Dotes que puede tomar un personaje. cat filtra por categoría; sin cat, las de mejora (general y, desde el 19, épicas). */
  function dotesDisponibles(c, cat, libros) {
    return todasDotes(libros).filter(function (d) { return (cat ? d.cat === cat : d.cat === "general" || d.cat === "epico") && cumple(d, c || {}); });
  }
  function dote(n, libros) { return todasDotes(libros).filter(function (d) { return d.n === n; })[0] || null; }
  /* Características tras tomar una dote. eleccion: las características que sube (dos para Mejora de característica). */
  function aplicaDote(ab, n, eleccion, libros) {
    var d = dote(n, libros), r = copia(ab), E = lista(eleccion);
    if (!d || !d.ab) return r;
    var vale = function (k) { return ABK.indexOf(k) >= 0 && (d.ab[0] === "*" || d.ab.indexOf(k) >= 0); };
    var sube = d.dos ? E.slice(0, 2) : E.slice(0, 1);
    sube.filter(vale).forEach(function (k) { r[k] = Math.min(d.max || 20, r[k] + 1); });
    return r;
  }
  function extraIniciativa(dotes, pb) { return lista(dotes).indexOf("Alerta") >= 0 ? pb : 0; }
  function extraCA(dotes) { return lista(dotes).reduce(function (s, n) { var d = dote(n); return s + (d && d.ca ? d.ca : 0); }, 0); }

  function compraPuntos(ab) {
    var coste = 0, ok = true;
    ABK.forEach(function (k) { var v = ab && ab[k]; if (!(v in COSTE)) ok = false; else coste += COSTE[v]; });
    return { coste: coste, ok: ok && coste <= PUNTOS };
  }
  function tira4d6(rnd) {
    return ABK.map(function () { var d = [rnd(6), rnd(6), rnd(6), rnd(6)].sort(function (a, b) { return a - b; }); return d[1] + d[2] + d[3]; });
  }
  function conjurosLinaje(especie, linaje, lv) {
    var E = LINAJES[especie], o = E ? E.ops.filter(function (x) { return x.n === linaje; })[0] : null;
    return o ? lista(o.cj).filter(function (x) { return x[0] <= lv; }).map(function (x) { return x[1]; }) : [];
  }

  /* ---- Tus libros ---- */
  var TIPOS = ["especie", "trasfondo", "subclase", "dote"], CATS = ["origen", "general", "estilo", "epico"];
  function limpiaLibro(e) {
    if (!e || typeof e !== "object" || TIPOS.indexOf(e.tipo) < 0) return null;
    var n = texto(e.n, 60); if (!n) return null;
    var r = { tipo: e.tipo, n: n, r: texto(e.r, 1200), libro: texto(e.libro, 60) };
    if (e.tipo === "subclase") {
      if (!RASGOS[e.clase]) return null;
      r.clase = e.clase;
      r.rasgos = lista(e.rasgos).map(function (x) { var y = [entre(lista(x)[0], 1, 20), texto(lista(x)[1], 60)], res = texto(lista(x)[2], 400); if (res) y.push(res); return y; }).filter(function (x) { return x[1]; }).slice(0, 30);
    } else if (e.tipo === "trasfondo") {
      var ab = lista(e.ab), sk = lista(e.sk).map(function (x) { return texto(x, 40); }).filter(Boolean);
      var distintas = function (L) { return L.every(function (x, i) { return L.indexOf(x) === i; }); };
      if (ab.length !== 3 || !ab.every(function (k) { return ABK.indexOf(k) >= 0; }) || !distintas(ab) || sk.length < 1 || !distintas(sk)) return null;
      r.ab = ab.slice(); r.sk = sk.slice(0, 2); r.d = texto(e.d, 60); r.h = texto(e.h, 60);
    } else if (e.tipo === "especie") {
      r.v = Math.max(0, Math.min(30, Math.round((Number(e.v) || 9) * 2) / 2)); r.t = texto(e.t, 30) || "Mediano";
    } else {
      r.cat = CATS.indexOf(e.cat) >= 0 ? e.cat : "general";
      var a = lista(e.ab).filter(function (k) { return k === "*" || ABK.indexOf(k) >= 0; });
      if (a.length) r.ab = a;
    }
    return r;
  }

  g.PROGRESION = {
    SUBCLASES: SUBCLASES, ARMAS: ARMAS, MAESTRIAS: MAESTRIAS, DOTES: DOTES, LINAJES: LINAJES, NIVEL_SUB: NIVEL_SUB, TIPOS: TIPOS,
    rasgos: rasgos, subclasesDe: subclasesDe, elecciones: elecciones, maestrias: maestrias, estilo: estilo, armasDe: armasDe, conjuros: conjuros,
    todasDotes: todasDotes, dotesDisponibles: dotesDisponibles, dote: dote, aplicaDote: aplicaDote, extraIniciativa: extraIniciativa, extraCA: extraCA,
    compraPuntos: compraPuntos, tira4d6: tira4d6, conjurosLinaje: conjurosLinaje, limpiaLibro: limpiaLibro
  };
})(typeof window !== "undefined" ? window : globalThis);
