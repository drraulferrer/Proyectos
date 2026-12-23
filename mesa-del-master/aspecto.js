/* Crónicas D&D: qué se ve en la imagen de una criatura. Decide su forma (persona, animal, objeto, cieno, enjambre…) y da
   el encargo en inglés para el generador, sin los chistes ni los nombres propios de su descripción.
   Lo que redacta la IA se guarda en la fila de la criatura, en la posición 14: {d, f, t}. d es la huella del nombre y del
   aspecto con los que se redactó: si cambian, deja de valer.
   Sin dependencias y sin tocar la página: script normal (window.ASPECTO), probado con node --test. */
(function (g) {
  "use strict";

  var POS = 14, TOPE = 12;
  var FORMAS = ["persona", "humanoide", "grupo", "bestia", "objeto", "masa", "enjambre", "criatura"];

  /* Las que el generador confunde si solo recibe su nombre: forma y lo que se ve. */
  var TABLA = {
    "bandido": ["persona", "a scruffy human bandit in worn leather armor and a patched hooded cloak, stubble, a curved scimitar in hand"],
    "capitan bandido": ["persona", "a seasoned human bandit captain in fine studded leather, a long coat and tall boots, scimitar and dagger at the belt, commanding stare"],
    "guardia": ["persona", "a human town guard in a chain shirt, simple steel helmet and tabard, holding a spear upright and a round shield"],
    "espia": ["persona", "a human spy in plain dark traveling clothes and a short hooded cape, a slim dagger half hidden in one hand, watchful eyes"],
    "maton": ["persona", "a big broad-shouldered human thug with a broken nose, rolled-up sleeves and a leather vest, holding a heavy wooden club"],
    "artista": ["persona", "a flamboyant human bard in a colorful doublet and feathered hat, playing a lute with a cheeky grin"],
    "plebeyo": ["persona", "a human villager in simple linen clothes and an apron, holding a wooden club"],
    "sectario": ["persona", "a human cultist in dark ritual robes, hood over the brow, holding a sickle"],
    "acolito oscuro": ["persona", "a human acolyte in dark priestly robes with a mace and a tarnished holy symbol"],
    "mago renegado": ["persona", "a human rogue wizard in a torn embroidered robe, a glowing spell in one hand and a staff in the other"],
    "satiro borracho": ["humanoide", "a satyr: the upper body and face of a cheerful bearded man, small curled ram horns, furry goat legs with hooves, a loose shirt and vest, a wine bottle in one hand and a battered lute in the other"],
    "ninfa de mala fama": ["humanoide", "a nymph: a graceful adult fey woman with pointed ears, flowers and leaves woven in her long hair, a long elegant green gown, a mischievous smile"],
    "incubo de taberna": ["humanoide", "an incubus: a handsome adult man with small horns, folded bat wings and a thin tail, in an elegant velvet coat, holding a wine goblet"],
    "ladilla gigante": ["bestia", "a giant crab louse the size of a cat: a flat, round, pale translucent insect body, six short bristly legs ending in big hooked pincers, tiny eyes, seen from above at an angle"],
    "rata gigante": ["bestia", "a giant rat the size of a dog, on all fours, matted brown fur, long bare tail, yellow incisors"],
    "sapo gigante": ["bestia", "a giant toad the size of a barrel, squatting on all four legs, warty olive-green skin, huge mouth, long sticky tongue shooting out"],
    "estirge": ["bestia", "a stirge: a cat-sized flying pest, half bat and half mosquito, four leathery wings, a long needle-like proboscis, thin hooked legs, caught in mid-flight"],
    "mimico": ["objeto", "a mimic: an old wooden treasure chest with iron bands whose half-open lid is a mouth full of sharp teeth, with a long purple tongue hanging out and one sticky tentacle"],
    "escoba animada": ["objeto", "an enchanted old broom floating upright in the air by itself, a worn wooden stick and frayed straw bristles, dust swirling around it"],
    "alfombra asfixiante": ["objeto", "an enchanted oriental rug rearing up by itself like a wave, rich red and gold woven patterns, fringed edges curling forward as if to wrap somebody"],
    "alfombra asfixiante animada": ["objeto", "an enchanted oriental rug rearing up by itself like a wave, rich red and gold woven patterns, fringed edges curling forward as if to wrap somebody"],
    "armadura animada": ["objeto", "an empty suit of steel plate armor standing by itself, darkness inside the open visor, nobody within"],
    "espada voladora animada": ["objeto", "an enchanted longsword hovering in the air by itself, faint glow along the blade"],
    "cieno gris": ["masa", "a gray ooze: a low spreading puddle of thick wet gray slime creeping over the stone floor, one shapeless pseudopod rising from it, a corroded belt buckle half sunk in it"],
    "pudin negro": ["masa", "a black pudding: a huge glossy tar-black mass of slime spreading over the floor, bubbling, dissolving a sword"],
    "gelatina ocre": ["masa", "an ochre jelly: a translucent yellow-orange mass of slime sliding over the floor"],
    "cubo gelatinoso": ["masa", "a gelatinous cube: a perfect transparent greenish cube of jelly filling a corridor, bones and coins suspended inside"],
    "enjambre de ratas": ["enjambre", "a swarm of dozens of separate ordinary brown rats running together over the floor like a carpet, all on four legs"],
    "enjambre de murcielagos": ["enjambre", "a cloud of dozens of separate small bats in flight"],
    "enjambre de insectos": ["enjambre", "a swarm of hundreds of separate beetles and centipedes crawling over the floor"],
    "mephit de vapor": ["criatura", "a steam mephit: a small winged imp the size of a child, made of boiling water and white steam, bat-like wings of vapor, a sly gossipy grin, hot droplets falling from its body"]
  };

  var TIPO = { "Bestia": "bestia", "Autómata": "objeto", "Cieno": "masa", "Enjambre": "enjambre", "Humanoide": "persona" };
  var CLASE = { "Bestia": "beast", "Monstruosidad": "monstrosity", "Dragón": "dragon", "Infernal": "fiend", "Humanoide": "human", "Muerto viviente": "undead", "Elemental": "elemental being", "Feérico": "fey being", "Celestial": "celestial being", "Autómata": "construct", "Gigante": "giant humanoid", "Aberración": "aberration", "Enjambre": "swarm", "Planta": "plant creature", "Cieno": "ooze" };
  var TAMANO = { "diminuto": "tiny", "pequeño": "small", "mediano": "human-sized", "grande": "large", "enorme": "huge", "gargantuesco": "colossal" };
  /* Autómatas con cuerpo de criatura: no son un objeto suelto. */
  var CON_CUERPO = /golem|homunculo|guardian|gorgon/;
  /* Para las inventadas: la primera regla que casa con el nombre; si ninguna, con el aspecto. */
  var REGLAS = [
    ["enjambre", /\b(enjambre|nube de|plaga)\b/],
    ["grupo", /\b(turba|multitud|muchedumbre|banda de|cuadrilla|pina de|vecinos|paisanos)\b/],
    ["objeto", /\b(animad[oa]s?|encantad[oa]s?|alfombra|escoba|armario|cofre|espejo|mueble|estatua)\b/],
    ["masa", /\b(cieno|limo|baba|babosidad|gelatina|moho|mucosidad)\b/],
    ["bestia", /\b(perro|gato|rata|lobo|oso|arana|serpiente|sapo|rana|jabali|caballo|cuervo|insecto|escarabajo|pez|cabra|gallina)\b/],
    ["persona", /\b(human[oa]|hombre|mujer|guardia|soldad[oa]|bandid[oa]|ladron|ladrona|mercenari[oa]|sicari[oa]|alguacil|cultista|mercader|marinero|pirata|campesin[oa]|sacerdote|sacerdotisa)\b/]
  ];

  /* Cómo es el cuerpo en cada forma. Sin esto el generador da a todo piernas, cuernos y cola. */
  var CUERPO = {
    persona: "one single real person with ordinary human anatomy and a natural human face, adult, fully dressed, seen from head to boots; no horns, no tail, no claws, no fur, no monster features",
    humanoide: "one single adult humanoid being, fully dressed, seen from head to feet, only with the features described",
    grupo: "a tight group of six to eight different ordinary human villagers side by side, adults, all dressed, each with a separate body, two arms and a natural face; no horns, no tails, no extra arms, not fused together",
    bestia: "one single animal with its true natural anatomy and its natural number of legs, not humanoid, not standing upright, no clothes, its whole body visible",
    objeto: "only this one object, moved by magic, its whole shape visible; no human or monster body, no arms, no legs, nobody holding it",
    masa: "one shapeless mass of slime, its whole extent visible; no body, no limbs, no head, no face, no teeth, not humanoid",
    enjambre: "many small separate animals moving together, each one complete; not fused into one body, no giant figure",
    criatura: "one single creature, only with the limbs and features described, its whole body visible, nothing cut off by the frame"
  };
  var RETRATO = {
    persona: "portrait, head and shoulders of one real person with ordinary human anatomy and a natural human face, adult, fully dressed; no horns, no fangs, no monster features",
    humanoide: "portrait, head and shoulders of one adult humanoid being, dressed, only with the features described",
    grupo: "close view of five or six different ordinary human villagers shoulder to shoulder, adults, dressed, natural faces; no horns, no monster features",
    bestia: "portrait of the head and front of one single animal with its true natural anatomy, not humanoid, no clothes",
    objeto: "close view of only this one object, moved by magic; no human or monster body, no arms, no legs, nobody holding it",
    masa: "close view of one shapeless mass of slime; no body, no limbs, no head, no face, not humanoid",
    enjambre: "close view of many small separate animals moving together, not fused into one body",
    criatura: "portrait of the head and upper body of one single creature, only with the features described"
  };
  var ESTILO = " Style: fantasy digital painting, painterly detailed concept art, true-to-life colors, clear front light that shows every detail, soft rim light, dark purple misty background. No letters, no words, no captions, no labels, no watermark, no frame.";

  function arr(v) { return Array.isArray(v) ? v : []; }
  function txt(v, n) { return typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, n || 600) : ""; }
  function clave(t) { return txt(t).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase(); }
  function huella(m) { return clave(m[0]) + "|" + clave(m[10]); }

  function regla(t) {
    var k = clave(t), r = REGLAS.filter(function (x) { return x[1].test(k); })[0];
    return r ? r[0] : "";
  }
  function formaSrd(r) { return TIPO[r[2]] === "objeto" && CON_CUERPO.test(clave(r[0])) ? "criatura" : TIPO[r[2]] || "criatura"; }

  /* Lo guardado por la IA sigue valiendo si la criatura no ha cambiado de nombre ni de aspecto. */
  function vale(m) {
    var x = m && m[POS];
    return !!(x && typeof x === "object" && txt(x.t) && FORMAS.indexOf(x.f) >= 0 && x.d === huella(m));
  }

  /* {f, t, propio}: su forma y lo que se ve. propio dice si ya no hace falta añadir la descripción en español. */
  function ficha(m, srd) {
    if (vale(m)) return { f: m[POS].f, t: txt(m[POS].t), propio: true };
    var k = clave(m[0]), b = TABLA[k];
    if (b) return { f: b[0], t: b[1], propio: false };
    var r = arr(srd).filter(function (x) { return clave(x[0]) === k; })[0];
    if (r) return { f: formaSrd(r), t: ["a", TAMANO[r[3]], CLASE[r[2]] || "creature"].filter(Boolean).join(" ") + ": " + txt(r[1], 80), propio: false };
    return { f: regla(m[0]) || regla(m[10]) || "criatura", t: txt(m[0], 80), propio: false };
  }

  function descrito(m, srd) {
    var x = ficha(m, srd), look = x.propio ? "" : txt(m[10], 300);
    return x.t + (look ? ". Extra details in Spanish, to be painted and never written: " + look : "");
  }

  function encargo(m, srd, entero) {
    var f = ficha(m, srd).f;
    return "Subject: " + descrito(m, srd) + " Framing: " + (entero ? CUERPO[f] + ", centered, vertical 2:3 format." : RETRATO[f] + ", centered, square format.") + ESTILO;
  }

  /* Lo que describe a la criatura dentro de un encargo, para pedirlo sobre una imagen de referencia. */
  function sujeto(t) {
    var r = /^Subject: ([\s\S]*?) Framing: /.exec(String(t || ""));
    return r ? r[1] : txt(t, 1200);
  }

  function peticion(L) {
    return "Prepara la descripción visual de estas criaturas de una partida de fantasía para un generador de imágenes. Responde solo con JSON, sin más texto, con esta forma: {\"criaturas\":[{\"n\":1,\"forma\":\"\",\"ingles\":\"\",\"espanol\":\"\"}]}, con una entrada por criatura y su mismo número en «n».\n" +
      "«forma» es una de estas palabras: persona (humanos y gente corriente: guardias, bandidos, artistas), humanoide (gente que no es humana: sátiros, goblins, ninfas), grupo (varias personas), bestia (animales, también los gigantes), objeto (cosas animadas y mímicos), masa (cienos y gelatinas), enjambre (muchos animales pequeños) o criatura (los demás monstruos).\n" +
      "«ingles» describe en inglés, en 30 a 50 palabras, solo lo que se ve: qué es, tamaño, anatomía real, piel, pelaje o material, colores, ropa y qué lleva en las manos. Respeta cómo es esa criatura en Dungeons & Dragons y los rasgos visibles de su descripción. Si es un objeto, una masa o un enjambre, dilo y no le des cuerpo de persona. Sin chistes, sin historia, sin nombres propios, sin comillas y sin frases que haya que escribir en la imagen.\n" +
      "Las personas y los humanoides son adultos y van vestidos: nada de desnudos ni de contenido sexual, aunque la descripción lo insinúe.\n" +
      "«espanol» cuenta lo mismo en español, en una frase de 30 palabras como máximo.\n\nCRIATURAS\n" +
      arr(L).map(function (m, i) { return (i + 1) + ". " + txt(m[0], 60) + ". " + (txt(m[10], 300) || "Sin descripción: dedúcela del nombre.") + " Ataca con: " + (txt(m[8], 60) || "sin dato") + "."; }).join("\n");
  }

  /* De la respuesta, lo que vale: [{i, f, t, es}], con i la posición en la lista que se pidió. */
  function leer(j, L, srd) {
    var visto = {};
    return arr(j && j.criaturas).map(function (o) {
      var i = Math.round(Number(o && o.n)) - 1, t = txt(o && o.ingles).replace(/["«»“”]/g, "").trim();
      if (!(i >= 0 && i < arr(L).length) || visto[i] || !t) return null;
      visto[i] = 1;
      return { i: i, f: FORMAS.indexOf(o.forma) >= 0 ? o.forma : ficha(L[i], srd).f, t: t, es: txt(o.espanol, 300) };
    }).filter(Boolean);
  }

  function sello(m, x) { return { d: huella(m), f: x.f, t: txt(x.t) }; }

  /* Una fila nueva con lo redactado. La descripción que ya tenía no se toca; si estaba vacía, se rellena. */
  function poner(m, x) {
    var n = m.slice();
    while (n.length < POS) n.push("");
    if (!txt(n[10]) && x.es) n[10] = x.es;
    n[POS] = sello(n, x);
    return n;
  }

  g.ASPECTO = { FORMAS: FORMAS, TOPE: TOPE, POS: POS, vale: vale, ficha: ficha, descrito: descrito, encargo: encargo, sujeto: sujeto, peticion: peticion, leer: leer, sello: sello, poner: poner };
})(typeof window !== "undefined" ? window : globalThis);
