// Códice prohibido del modo +18: enfermedades de fantasía y saberes amatorios.
// Enfermedades: inspiradas en la «Lista de ITS» de Wikipedia en español (consulta del 22-dic-2026) y llevadas a la fantasía.
//   Fuera del chiste: el VIH y los demás retrovirus, la sífilis congénita, la meningococemia y la hepatitis C.
//   Las de humanos, goliats y aasimars salen de otras infecciones que también se contagian en la cama.
// Saberes: ideas del Kama Sutra de Vatsyayana, traducción de 1883 (Project Gutenberg, 27827), con una explicación clara de cómo se hace cada una.
//   Quedan fuera los pasajes sobre chicas jóvenes, los forzados, los golpes y los besos a niños o a quien duerme. Todo ocurre entre adultos que quieren.
(function (g) {
  "use strict";
  var PUEBLOS = ["Hadas", "Elfos", "Gnomos", "Enanos", "Medianos", "Orcos", "Dracónidos", "Tieflings", "Tritones", "Humanos", "Goliats", "Aasimars"];
  // de cada 100 contagios, cuántos salen de cada grupo
  var GRUPOS = [{ n: "Habituales", w: 60 }, { n: "Recientes", w: 25 }, { n: "Ocasionales", w: 15 }];
  // grupo, pueblo, nombre, enfermedad real, efecto (dis, adv, ac o save), por qué pasa, remedio
  var ENF = [
    [0, 0, "Silencio de la reina hada", "Clamidiasis", "adv", "le han salido dos alitas mustias, no lo sabe, y todo el mundo le ve venir", "Rocío de campanilla recogido por alguien que sepa guardar un secreto."],
    [0, 3, "Galería sellada", "Linfogranuloma venéreo", "ac", "se le ha hinchado la ingle como un saco de mineral y anda encogido", "Caldo de la abuela enana, que además pregunta con quién has estado."],
    [0, 2, "Fuga de la caldera", "Gonorrea", "adv", "corre a la letrina en mitad de la guardia", "Una junta nueva, dos oraciones y no volver a esa posada."],
    [0, 3, "Gotera de la mina honda", "Infección gonocócica", "save", "cada gota le arranca una maldición y le corta la concentración", "Cerveza negra hervida con azufre. La primera jarra ya no cura a nadie."],
    [0, 1, "Rosa sin espinas", "Sífilis temprana", "ac", "luce una marca redonda que no duele y la enseña bajando la guardia", "Moho sagrado del templo, en ayunas y sin discutir."],
    [0, 0, "Máscara del bufón feérico", "Sífilis tardía", "save", "cada mañana parece una dolencia distinta y ya no sabe contra qué resistirse", "Espejo de la verdad y moho sagrado en dosis de ogro."],
    [0, 7, "Mordisco del diablillo", "Chancroide", "dis", "tiene un diablillo agarrado donde no se debe y se dobla en cada golpe", "Agua bendita, con el diablillo mirando hacia otro lado."],
    [0, 5, "Pintura de guerra traidora", "Donovanosis", "dis", "una pintura roja que no se puso nadie le tira de la piel al moverse", "Barro de ciénaga sagrada y repintarse entero."],
    [0, 3, "Termitas de la barba baja", "Ftiriasis (ladillas)", "ac", "se ha quitado la armadura de cintura para abajo", "Afeitado ritual. El enano negará que ocurriera."],
    [0, 6, "Muda ardiente", "Herpes genital", "adv", "se le levantan las escamas por donde menos conviene, y vuelve cada luna", "Ceniza tibia hasta que la muda se calme. Volverá."],
    [0, 7, "Los ocho besos del infierno", "Herpesvirus", "dis", "le arde el labio en ocho idiomas y no acierta ni a insultar", "Hielo de Estigia envuelto en un pañuelo limpio."],
    [0, 0, "Verbena de duendecillos", "Tricomoniasis", "dis", "hay una fiesta en sus calzones y no le han invitado", "Flauta de encantador: salen en fila y bailando."],
    [1, 4, "Levadura de la abuela mediana", "Candidiasis", "adv", "huele a pan recién hecho y todos se le arriman", "Yogur bendecido. No es para comer."],
    [1, 2, "Engranaje mudo", "Mycoplasma genitalium", "dis", "algo ha dejado de hacer clic por dentro y pierde el compás", "Aceite de relojero bendecido. Se bebe, no se unta."],
    [1, 5, "Meada de lava", "Ureaplasma", "dis", "pelea con las rodillas juntas", "Barro frío, aplicado con dignidad."],
    [1, 4, "Huerto de coliflores", "Condiloma acuminado", "ac", "le ha brotado la cosecha y la armadura ya no cierra", "Un druida con hoz pequeña y pulso firme."],
    [2, 5, "Venganza del pollo asado", "Campilobacteriosis", "adv", "el pollo contraataca desde dentro y abre la guardia", "Tres días de arroz y ningún festín tribal."],
    [2, 1, "Melancolía de media luna", "Citomegalovirus", "save", "suspira mirando al horizonte y no oye los avisos", "Tres noches sin poesía y una infusión de hoja de plata."],
    [2, 7, "Caldero revuelto", "Criptosporidiosis", "save", "le burbujea la tripa y solo piensa en la salida", "Hervir el agua, aunque la jure bendita un demonio."],
    [2, 8, "Canto de sirena constipada", "Gardnerella", "adv", "el aroma a puerto anuncia por dónde viene", "Baño de espuma de mar, lejos de la lonja."],
    [2, 5, "Tambores de la tribu inquieta", "Giardiasis", "adv", "le retumban las tripas y delatan su posición", "Ahumarse sobre salvia hasta que callen los tambores."],
    [2, 6, "Tez de oro viejo", "Hepatitis B", "ac", "se ha puesto dorado y va sin armadura para que se vea", "Reposo, nada de vino y dejar de decir que es linaje."],
    [2, 2, "Corro de setas", "Infección por hongos", "save", "le ha crecido un corro y a medianoche bailan encima", "Mantenerse seco y pedir a las setas que se muden."],
    [2, 4, "Queso de la cripta", "Listeriosis", "save", "el queso compartido en la cama tenía ideas propias", "Exorcismo de despensa."],
    [2, 2, "Tuercas sueltas", "Micoplasmas genitales", "adv", "se rasca con un destornillador en mitad del combate", "Imán bendecido y una noche sin inventar nada."],
    [2, 8, "Percebes de abordaje", "Molusco contagioso", "ac", "le han colonizado el casco y no hay coraza que encaje", "Rascador de quilla y mucha delicadeza."],
    [2, 6, "Escama impostora", "Virus del papiloma humano", "save", "una escama que no es suya le susurra que todo va bien", "Unas pinzas de plata y un hechizo aprendido de joven."],
    [2, 4, "Huevo de basilisco poco hecho", "Salmonelosis", "adv", "se queda de piedra justo cuando le atacan", "Caldo claro y pedir el huevo cuajado."],
    [2, 6, "Ascua tapada", "Micobacteriosis", "dis", "la tos le saca humo y le desvía el golpe", "Carbón consagrado, una cucharada antes de cada comida."],
    [2, 3, "Minería sin licencia", "Sarna", "dis", "alguien muy pequeño le abre túneles bajo la piel", "Azufre del bueno y hervir todas las mantas del clan."],
    [2, 1, "Rescoldo del solsticio", "Vaginitis", "save", "algo le arde a fuego lento y pierde el hilo", "Bálsamo de helecho nocturno. A los elfos varones también les pasa, a su manera."],
    [2, 8, "Marea baja", "Vaginosis bacteriana", "save", "las gaviotas le siguen y no le dejan pensar", "Perlas disueltas en vinagre. Las gaviotas se van solas."],
    [1, 9, "El beso del posadero", "Mononucleosis infecciosa", "save", "se duerme en mitad de la guardia y despierta a mitad del hechizo", "Dos semanas de cama. Esta vez, para dormir."],
    [1, 9, "Viruela del mono de feria", "Mpox", "ac", "le han salido ampollas justo donde abrochan las correas", "Cuarentena en la torre, con libros y sin visitas."],
    [1, 9, "El impuesto del recaudador", "Uretritis no gonocócica", "dis", "cada visita a la letrina le cuesta un impuesto y sale doblado", "Diez días de jarabe del gremio, a dos personas y con recibo."],
    [2, 9, "Procesión de medianoche", "Enterobiasis (oxiuros)", "adv", "una procesión diminuta le recorre la retaguardia y no para quieto", "Uñas cortas, sábanas hervidas y otra dosis a los quince días."],
    [1, 10, "Alud de medianoche", "Shigelosis", "adv", "el alud baja sin avisar y le pilla de espaldas", "Caldo de cabra, agua hervida y dormir cerca de la letrina."],
    [1, 10, "Cumbre inflamada", "Balanitis", "ac", "la cumbre se ha puesto roja y no soporta ni el roce del cinturón", "Nieve limpia en la cumbre y jabón suave. En ese orden."],
    [2, 10, "Las dos rocas del gigante", "Epididimitis", "dis", "camina como si llevara dos rocas y una hubiera crecido", "Reposo, un paño frío y una honda bien acolchada."],
    [2, 10, "Cólico del mamut", "Amebiasis", "save", "algo sin patas fijas le excava por dentro y no le deja concentrarse", "Raíz amarga durante diez días y no beber del abrevadero."],
    [1, 11, "Halo amarillo", "Hepatitis A", "save", "el halo se le ha puesto amarillo, como los ojos, y bosteza en plena plegaria", "Reposo, nada de vino de misa y lavarse las manos como manda el templo."],
    [1, 11, "Zumbido del serafín", "Zika", "dis", "le duelen las articulaciones, le escuecen los ojos y ve doble al enemigo", "Mosquitera bendecida, agua y sombra. Tres meses de amor con funda."],
    [1, 11, "Lamento del santuario", "Cervicitis", "save", "el santuario interior está en obras y cada oración acaba en un quejido", "Ungüento del templo durante siete noches y avisar a quien estuvo de visita."],
    [2, 11, "Pluma caída", "Proctitis", "adv", "no puede sentarse ni en una nube y pelea dando la espalda", "Baño de asiento en agua templada y confesarlo todo, también lo de la nube."]];

  // qué hace en combate cada tipo de enfermedad
  var EFECTO = { dis: "ataca con desventaja", adv: "los ataques contra él tienen ventaja", ac: "−2 a la CA", save: "−2 a las tiradas de salvación" };

  var TIPOS = ["Abrazos", "Besos", "Posturas", "Riendas", "Marcas", "Ritmos", "Con la boca"];
  // tipo, nombre, nombre en la fuente, capítulo (parte II), descripción, bono, embarazo, ETS, extra, cómo se hace
  var SAB = [
    [0, "El roce del claro del bosque", "Touching embrace", "II", "Dos viajeros se cruzan en un sendero donde cabía un ejército y, qué casualidad, se tocan.", -1, 0, 0, "",
      "Con cualquier excusa, una persona se pone delante o al lado de la otra y le roza el cuerpo con el suyo."],
    [0, "El paso de los dos centinelas", "Rubbing embrace", "II", "Hacen la ronda hombro con hombro y tardan tres horas en dar una vuelta a la muralla.", -1, 0, 0, "",
      "Paseando despacio, los dos cuerpos se frotan de costado o de frente, sin quitarse la ropa."],
    [0, "La hiedra de la dríade", "Twining of a creeper", "II", "Una parte es el roble y la otra, la hiedra. El roble no piensa moverse de ahí.", 0, 0, 0.2, "",
      "De pie, una persona rodea a la otra como una enredadera, le baja la cabeza para besarla y se queda pegada a su cuerpo."],
    [0, "La escalada del árbol del mundo", "Climbing of a tree", "II", "Un pie aquí, otro allá y arriba, que en la copa espera un beso.", 1, 0, 0.2, "tumbo",
      "Con un pie sobre el de la otra persona y el otro en su muslo, un brazo por la espalda y otro en el hombro, se trepa hasta el beso."],
    [0, "El granero del mediano", "Mixture of sesamum seed with rice", "II", "Tan revueltos como dos sacos de grano volcados. A ver quién los separa ahora.", 0, 0, 0.5, "",
      "Tumbados y tan enlazados que los brazos y los muslos de una persona se frotan con los de la otra."],
    [0, "La leche y la miel de las hadas", "Milk and water embrace", "II", "Se abrazan como si quisieran ocupar la misma silla, y a menudo la ocupan.", 0, 0, 0.5, "bendice",
      "Una persona se sienta en el regazo de la otra, de frente, o se tumban cara a cara, y se aprietan como si quisieran entrar una en otra."],
    [0, "El cepo del trampero", "Embrace of the thighs", "II", "Quien cae en este cepo pide que nadie avise al guardabosques.", 1, 0, 0.5, "",
      "Una persona atrapa uno o los dos muslos de la otra entre los suyos y aprieta con fuerza."],
    [0, "Coraza contra coraza", "Embrace of the breasts", "II", "Pecho con pecho, como dos paladines que se saludan y no encuentran el momento de soltarse.", 0, 0, 0.2, "",
      "Una persona apoya el pecho en el de la otra y deja caer encima todo su peso."],
    [0, "La comunión de los oráculos", "Embrace of the forehead", "II", "Frente con frente, se leen el pensamiento. Los dos estaban pensando lo mismo.", -1, 0, 0, "bendice",
      "Boca con boca, ojos con ojos y una frente contra la otra."],

    [1, "El beso del juramento", "Straight kiss", "III", "Directo, de frente y sin florituras, como firman los paladines.", 0, 0, 0.2, "",
      "Los labios de las dos personas se tocan de frente, sin inclinar la cabeza."],
    [1, "El beso de las dos lunas", "Bent kiss", "III", "Cada cabeza se inclina hacia un lado. Con yelmo no sale.", 0, 0, 0.2, "",
      "Las dos cabezas se inclinan, cada una hacia un lado, y se besan así."],
    [1, "El beso del retratista elfo", "Turned kiss", "III", "Una mano en la barbilla, un cuarto de giro, buena luz. El elfo lo repite siete veces por si acaso.", 1, 0, 0.2, "",
      "Una persona sujeta la cabeza y la barbilla de la otra, le levanta la cara y la besa."],
    [1, "El sello de lacre enano", "Pressed kiss", "III", "Se aprieta, se espera a que enfríe y queda firmado ante el clan.", 1, 0, 0.5, "",
      "Un beso que aprieta con fuerza el labio inferior."],
    [1, "El reparto del botín", "Kiss of the upper lip", "III", "El labio de arriba para ti, el de abajo para mí, y nadie ha discutido el reparto.", 0, 0, 0.5, "",
      "Una persona besa el labio de arriba mientras la otra le besa el de abajo."],
    [1, "El duelo de bardos", "Fighting of the tongue", "III", "Dos lenguas muy entrenadas y ningún verso. El público pide otra.", 2, 0, 0.5, "",
      "En un beso a boca abierta, la lengua toca los dientes, el paladar y la lengua de la otra persona."],
    [1, "El beso que para las guerras", "Kiss that turns away", "III", "Se da en mitad de una discusión sobre mapas. Nadie recuerda ya dónde estaba el frente.", 1, 0, 0.2, "",
      "Se besa a la pareja cuando está ocupada, discutiendo o mirando a otra parte, para que se olvide de lo que hacía."],
    [1, "El beso del espejo encantado", "Kiss showing the intention", "III", "Se besa el reflejo y se espera. El espejo suele opinar.", -1, 0, 0, "",
      "Se besa el reflejo de la persona deseada en un espejo o en el agua, o su sombra en la pared, para que lo vea."],
    [1, "El besamanos de la reina hada", "Demonstrative kiss", "III", "Un dedo, solo un dedo, y toda la corte abanicándose.", 0, 0, 0, "",
      "En público se besa un dedo de la mano; en privado, durante un masaje, se apoya la cara en el muslo y se besa el muslo o el dedo del pie."],
    [1, "La apuesta de los gnomos", "Wager of the kiss", "III", "Gana quien atrape antes el labio de la otra parte. Quien pierde exige la revancha, y otra.", 0, 0, 0.5, "ventaja",
      "Se apuesta a ver quién atrapa antes con los labios el labio inferior de la otra persona. Quien pierde protesta y pide otra ronda."],

    [2, "Las puertas del alba", "Widely opened position", "VI", "La fortaleza abre de par en par y no ha hecho falta ariete.", 1, 1, 1, "",
      "Boca arriba, quien recibe echa la cabeza hacia atrás y levanta las caderas, a menudo con un cojín debajo. Quien entra usa aceite para empezar con suavidad."],
    [2, "El bostezo de la dragona", "Yawning position", "VI", "La dragona se despereza, abre las alas y el caballero olvida a qué venía.", 1, 1, 1, "",
      "Boca arriba, quien recibe levanta los muslos y los mantiene muy abiertos mientras la otra persona entra entre ellos."],
    [2, "El trono de Indrani", "Position of Indrani", "VI", "Postura de reina de los cielos. La fuente avisa de que solo se aprende practicando.", 3, 1, 1, "agujetas",
      "Boca arriba, quien recibe dobla las piernas, con los talones pegados a los muslos, y lleva las rodillas a los costados. Permite entrar muy hondo y pide práctica."],
    [2, "Dos espadas en una vaina", "Clasping position, side", "VI", "De lado, frente a frente y estirados: cabe hasta en el catre de una galera.", 0, 1, 1, "",
      "Tumbados de lado y cara a cara, con las piernas estiradas y pegadas a las de la otra persona. La penetración es corta y muy estrecha."],
    [2, "El río y su cauce", "Clasping position, supine", "VI", "Uno se deja llevar y el otro hace de orilla. Se cambian los papeles en cada recodo.", 0, 1, 1, "",
      "Una persona boca arriba y la otra encima, las cuatro piernas estiradas. Es la que sabe todo el mundo, con las piernas juntas."],
    [2, "El anillo de la sierpe", "Pressing position", "VI", "Cuando ya parecía que no se podía estar más cerca, la sierpe aprieta un poco.", 1, 1, 1, "",
      "Una persona boca arriba y la otra encima, con las piernas estiradas. Ya dentro, quien recibe aprieta con los muslos."],
    [2, "Las raíces del viejo roble", "Twining position", "VI", "Una pierna se cruza y echa raíces. Levantarse queda para la primavera.", 0, 1, 1, "bendice",
      "Tumbados, quien recibe cruza un muslo por encima del muslo de la otra persona y la atrae hacia sí."],
    [2, "La yegua feérica", "Mare's position", "VI", "Nadie se mueve y pasa de todo. Las hadas tardan cien años en dominarla.", 2, 1, 1, "agujetas",
      "Con el miembro dentro, quien recibe lo aprieta con los músculos de la vagina y lo retiene. Casi no hay movimiento, y se aprende practicando."],
    [2, "Las dos almenas", "Rising position", "VI", "Dos torres en alto y la bandera izada. El castillo se rinde encantado.", 1, 1, 1, "",
      "Boca arriba, quien recibe levanta los dos muslos rectos hacia el techo y la otra persona entra de rodillas."],
    [2, "Las alforjas del buhonero", "Yawning position, legs on shoulders", "VI", "Piernas al hombro y camino adelante, que el mercado está lejos.", 2, 1, 1, "agujetas",
      "Boca arriba, quien recibe apoya las dos piernas en los hombros de la otra persona, que entra de rodillas e inclinada hacia delante."],
    [2, "El escudo plegado", "Pressed position", "VI", "Rodillas al pecho, como un escudero que esquiva una bola de fuego. Esta no la esquiva.", 1, 1, 1, "",
      "Quien recibe encoge las piernas y la otra persona las sujeta contra su pecho mientras entra."],
    [2, "El arquero elfo", "Half pressed position", "VI", "Una pierna recogida y la otra estirada: la figura exacta de tensar el arco.", 1, 1, 1, "",
      "Quien recibe encoge una pierna, que la otra persona sujeta contra su pecho, y deja la otra estirada."],
    [2, "La caña que se parte", "Splitting of a bamboo", "VI", "Ahora esta pierna al hombro, ahora la otra. Hay que llevar la cuenta y nadie la lleva.", 2, 1, 1, "tumbo",
      "Quien recibe pone una pierna en el hombro de la otra persona y estira la otra; luego las cambia, y así todo el rato, sin parar el movimiento."],
    [2, "El clavo del maestro herrero", "Fixing of a nail", "VI", "Hace falta pulso, puntería y un clérigo de guardia.", 3, 1, 1, "agujetas",
      "Quien recibe estira una pierna y lleva la otra hasta la cabeza de la otra persona. Pide mucha flexibilidad."],
    [2, "El cangrejo de la marisma", "Crab's position", "VI", "Todo recogido, y se avanza de lado si hace falta huir.", 0, 1, 1, "",
      "Quien recibe encoge las dos piernas y las apoya sobre su propio vientre, con la otra persona encima."],
    [2, "El petate bien atado", "Packed position", "VI", "Todo cruzado y apretado, como el equipaje de quien lleva diez campañas.", 1, 1, 1, "",
      "Boca arriba, los muslos levantados y cruzados uno sobre otro. Todo queda más apretado."],
    [2, "El loto de la monja guerrera", "Lotus-like position", "VI", "Piernas en loto, respiración honda y el monasterio entero fingiendo que medita.", 1, 1, 1, "bendice",
      "Boca arriba y con las piernas cruzadas en loto, los pies sobre los muslos. La otra persona entra por encima."],
    [2, "El giro de la llave maestra", "Turning position", "VI", "Media vuelta sin soltarse. Los ladrones la practican antes con cerraduras.", 3, 1, 1, "tumbo",
      "Sin salir, quien está encima gira hasta quedar de espaldas mientras la otra persona le abraza la cintura. La fuente dice que solo sale practicando."],
    [2, "El baño de las ondinas", "Congress in water", "VI", "En el agua todo pesa menos y sale mejor. Los sacerdotes lo desaconsejan, los peces también.", 0, 1, 1, "ventaja",
      "Cualquiera de las posturas, tumbados, sentados o de pie, dentro del agua, que sostiene el peso."],
    [2, "La columna del templo", "Supported congress", "VI", "De pie y contra una columna. El templo aguantó mil años, a ver esta noche.", 1, 1, 1, "",
      "De pie, apoyados uno en otro o contra una pared o una columna."],
    [2, "El nido del grifo", "Suspended congress", "VI", "Una espalda contra el muro, un par de brazos fuertes y la otra parte en vilo.", 3, 1, 1, "tumbo",
      "Quien entra apoya la espalda en la pared y sostiene a la otra persona, sentada en sus manos entrelazadas. Ella le rodea el cuello y la cintura y se mueve empujando la pared con los pies."],
    [2, "La esfinge", "Congress of a cow", "VI", "A cuatro apoyos y mirada al frente. Propone un acertijo y no espera la respuesta.", 1, 1, 1, "",
      "Quien recibe se apoya en manos y pies y la otra persona entra desde detrás. Las caricias que irían al pecho van a la espalda."],
    [2, "El salto de la mantícora", "Jump of a tiger", "VI", "Se toma carrerilla, se ruge y se calcula mal la altura de la cama.", 2, 1, 1, "tumbo",
      "Desde detrás, con un impulso brusco al entrar, entre juegos y rugidos."],
    [2, "La pantera desplazadora", "Congress of a cat", "VI", "Parecía que estaba en un lado y estaba en el otro. Hay arañazos.", 1, 1, 1, "",
      "Desde detrás y a ras de cama, con quien recibe arqueando la espalda. Entran las uñas y los mordiscos suaves en la nuca."],
    [2, "El brinco del ciervo blanco", "Congress of a deer", "VI", "Ligero, nervioso y con una oreja puesta en la puerta de la tienda.", 0, 1, 1, "",
      "Desde detrás y de pie, muy ligero, con pausas para escuchar y vuelta a empezar."],
    [2, "El paso del mamut", "Pressing of an elephant", "VI", "Lento, solemne y se nota en el piso de abajo.", 1, 1, 1, "bendice",
      "Quien recibe se tumba boca abajo y la otra persona se tiende encima con todo su cuerpo. Movimientos lentos y mucha presión."],
    [2, "La carga del jabalí dorado", "Rubbing of a boar", "VI", "Cabeza gacha y para adelante. De la mesilla no quedó nada.", 2, 1, 1, "agujetas",
      "Desde detrás, con la cabeza baja, frotando el cuerpo entero contra la otra persona sin dejar de empujar."],
    [2, "La cabalgata del pegaso", "Mounting of a horse", "VI", "Al paso, al trote y, con suerte, despegando.", 1, 1, 1, "",
      "Desde detrás, con las manos en las caderas de quien recibe: primero al paso, luego al trote y al final a galope."],

    [3, "La amazona al mando", "Acting the part of a man", "VIII", "Cambian las tornas: quien estaba debajo lleva las riendas y da las órdenes.", 1, 1, 1, "",
      "Quien recibe se pone encima, a horcajadas o tumbada sobre la otra persona, y marca el ritmo y la profundidad."],
    [3, "Las tenazas de la forja", "Pair of tongs", "VIII", "Se agarra el hierro mientras está caliente y no se suelta hasta que canta.", 2, 1, 1, "",
      "Quien está encima retiene el miembro dentro, lo aprieta con los músculos, lo atrae y lo mantiene así un buen rato."],
    [3, "La peonza gnoma", "Top", "VIII", "Un giro completo, con planos y todo. La fuente insiste en practicar antes.", 3, 1, 1, "tumbo",
      "Quien está encima gira como una rueda, sin que el miembro salga, hasta dar la vuelta entera. Pide práctica."],
    [3, "El columpio de la druida", "Swing", "VIII", "Una parte sube, la otra gira y las lianas se encargan del resto.", 2, 1, 1, "",
      "Quien está debajo levanta las caderas y quien está encima mueve las suyas en círculo."],

    [1, "El precinto de la aduana", "Greatly pressed kiss", "III", "Nada sale de este puerto sin que lo aprieten dos veces.", 1, 0, 0.5, "",
      "Se sujeta el labio inferior de la otra persona entre dos dedos, se roza con la lengua y se aprieta fuerte con los labios."],
    [1, "La trampa del mímico", "Clasping kiss", "III", "Parecía una boca corriente. Se ha cerrado y no hay prisa por abrirla.", 1, 0, 0.5, "",
      "Una boca toma entera la otra: los dos labios de una persona quedan dentro de los de la otra. La fuente la desaconseja con bigote."],
    [1, "El centinela que se hace el dormido", "Kiss that awakens", "III", "Ronca muy mal. Lo sabe todo el campamento, y quien llega también.", 0, 0, 0.2, "ventaja",
      "Quien llega tarde besa a su pareja en la cama para decirle a qué viene. Quien espera finge dormir, de común acuerdo, hasta decidir que despierta."],
    [2, "El lobo huargo de guardia", "Congress of a dog", "VI", "A cuatro apoyos, sin ceremonias y con el hocico en la nuca.", 1, 1, 1, "",
      "Quien recibe se apoya en manos y rodillas. Quien entra se arrodilla detrás, se inclina sobre su espalda y se sujeta a sus caderas, con movimientos cortos y seguidos."],
    [2, "El chivo de la cornisa", "Congress of a goat", "VI", "Un pie donde no cabe, un brinco y otra vez arriba.", 1, 1, 1, "tumbo",
      "Desde detrás y de pie, con un pie más alto que el otro (un escalón, el borde de la cama). Los empujes son breves y a saltos, y conviene agarrarse a algo."],
    [2, "El concilio de los tres reinos", "United congress", "VI", "Tres coronas, un solo trono y un orden del día que nadie respeta.", 2, 1, 2, "agujetas",
      "Tres personas que se gustan por igual, y que lo han hablado antes, comparten la cama a la vez. Una puede entrar en otra mientras besa a la tercera, y luego se cambian los turnos."],
    [2, "La estampida de los centauros", "Congress of a herd of cows", "VI", "Se oye desde el valle. Nadie sabe cuántos eran, tampoco ellos.", 3, 1, 2, "agujetas",
      "Un grupo de adultos que se han puesto de acuerdo antes. Cada cual busca su sitio, se cambia de pareja cuando apetece y se para en cuanto alguien lo pide."],
    [2, "La puerta trasera del castillo", "Lower congress", "VI", "La conocen los de la casa. Se llama antes, se engrasa la bisagra y se entra despacio.", 1, 0, 1, "",
      "Es la penetración anal. Pide mucho aceite, empezar con los dedos, entrar muy poco a poco y parar si duele. Quien recibe marca el ritmo. No trae herederos, pero el contagio es el de siempre."],
    [4, "El roce del búho", "Sounding with the nails", "IV", "No deja marca. El vello de la nuca se cuadra solo.", 0, 0, 0, "",
      "Las uñas pasan por la piel tan suaves que no dejan señal, por la barbilla, el pecho o el vientre: solo suenan y ponen la carne de gallina."],
    [4, "La media luna del druida", "Half moon", "IV", "Una curva en el cuello, visible hasta la próxima fase.", 0, 0, 0, "",
      "Se presiona con una sola uña para dejar una marca curva en el cuello o en el pecho."],
    [4, "El círculo de invocación", "Circle", "IV", "Dos lunas enfrentadas. Lo que se invoca suele acudir.", 1, 0, 0, "",
      "Dos medias lunas, una frente a otra, dejadas con las uñas alrededor del ombligo, en las nalgas o en la ingle."],
    [4, "La frontera del mapa", "Line", "IV", "Una raya corta. De aquí para allá, territorio por explorar.", 0, 0, 0, "",
      "Una línea corta hecha con la uña en cualquier parte del cuerpo."],
    [4, "La garra del rakshasa", "Tiger's nail", "IV", "Una línea que se curva al final, como la sonrisa de quien la hace.", 1, 0, 0, "",
      "Una línea curva hecha con la uña en el pecho."],
    [4, "La firma del pavo real", "Peacock's foot", "IV", "Cinco dedos, un solo trazo. Se hace para presumir y se presume.", 1, 0, 0, "agujetas",
      "Con las cinco uñas a la vez se dibuja una marca curva en el pecho. La fuente avisa de que pide mucha mano."],
    [4, "El salto de la liebre", "Jump of a hare", "IV", "Cinco huellas muy juntas. La liebre andaba cerca y no huía.", 1, 0, 0, "",
      "Cinco marcas de uña muy juntas, alrededor del pezón."],
    [4, "El nenúfar de la sacerdotisa", "Leaf of a blue lotus", "IV", "Una hoja azul en la cadera, para quien sepa leer el estanque.", 0, 0, 0, "bendice",
      "Una marca con forma de hoja de loto, dibujada con las uñas en el pecho o en la cadera."],
    [4, "El recuerdo del que embarca", "Token of remembrance", "IV", "Tres rayas antes de zarpar. Se cuentan cada noche en alta mar.", 0, 0, 0, "bendice",
      "Tres o cuatro líneas muy juntas, en el muslo o en el pecho, que se dejan antes de un viaje para que duren hasta la vuelta."],
    [4, "El mordisco del vampiro educado", "Hidden bite", "V", "No deja herida. Pide permiso, da las gracias y se va antes del alba.", 0, 0, 0.2, "",
      "Un mordisco suave en el labio inferior que solo enrojece la piel."],
    [4, "La picadura de la mantis reina", "Swollen bite", "V", "Aprieta por los dos lados. Al día siguiente abulta y se explica mal.", 0, 0, 0.2, "",
      "Se toma la piel del labio o de la mejilla entre los dientes por los dos lados, hasta que se hincha un poco."],
    [4, "La punta de la daga", "Point", "V", "Dos dientes, un milímetro y toda la atención del mundo.", 1, 0, 0.2, "",
      "Con solo dos dientes se pellizca un trocito muy pequeño de piel, casi siempre en el labio."],
    [4, "El collar de la medusa", "Line of points", "V", "Va de un lado al otro del cuello. Quien lo lleva se queda de piedra.", 1, 0, 0.2, "",
      "Una hilera de mordiscos pequeños con todos los dientes, en el cuello, la frente o los muslos."],
    [4, "El coral y la perla", "Coral and the jewel", "V", "El labio pone el coral. Los dientes, la joya. El tritón pone la cama.", 1, 0, 0.5, "",
      "Labios y dientes se cierran juntos sobre la mejilla: el labio es el coral y el diente, la joya."],
    [4, "La gargantilla del dragón", "Line of jewels", "V", "Todos los dientes, uno al lado del otro. Tasada en más que el tesoro.", 1, 0, 0.2, "",
      "Un mordisco con toda la dentadura en el cuello, la axila o la ingle, que deja una fila de marcas."],
    [4, "La nube rota", "Broken cloud", "V", "Un redondel con claros y chubascos. Se ve venir la tormenta.", 1, 0, 0.2, "tumbo",
      "Un mordisco redondo en el pecho que deja un cerco desigual, con huecos."],
    [4, "El colmillo del jabalí", "Biting of the boar", "V", "Varias filas y sin disimulo. Pide cuello alto hasta la primavera.", 2, 0, 0.2, "agujetas",
      "Varias filas anchas de marcas de dientes, muy juntas, en el hombro o en el pecho. La fuente la reserva a los muy apasionados: pregunta antes."],
    [5, "El avance de la vanguardia", "Moving forward", "VIII", "En línea recta y por el camino principal. La infantería no se complica.", 0, 1, 1, "",
      "Es el movimiento básico: entrar y salir de frente, en línea recta, sin prisas."],
    [5, "El caldero de la bruja", "Churning", "VIII", "Se remueve en círculos, siempre hacia el mismo lado, hasta que espesa.", 2, 1, 1, "",
      "Quien entra sujeta el miembro con la mano y lo hace girar en círculos dentro."],
    [5, "La estocada alta", "Piercing", "VIII", "De arriba abajo, como enseñan en la escuela de esgrima de la capital.", 2, 1, 1, "",
      "Quien recibe baja las caderas y quien entra lo hace desde arriba, de modo que roza la parte alta."],
    [5, "La estocada baja", "Rubbing", "VIII", "La que nadie ve venir y todo el mundo recuerda.", 1, 1, 1, "",
      "Quien entra lo hace desde abajo, con las caderas más bajas, y roza la parte baja."],
    [5, "El asedio paciente", "Pressing", "VIII", "Se llega hasta la muralla y se acampa allí. El hambre no tiene prisa.", 1, 1, 1, "bendice",
      "Entrar hasta el fondo y quedarse apretando, sin moverse, durante un buen rato."],
    [5, "El ariete de medianoche", "Giving a blow", "VIII", "Atrás del todo, un silencio y la puerta que tiembla.", 2, 1, 1, "agujetas",
      "Salir casi del todo y volver a entrar de una vez, con fuerza. Solo si a las dos partes les gusta fuerte."],
    [5, "El navajazo del jabalí", "Blow of a boar", "VIII", "Siempre por el mismo lado. El jabalí no conoce otro.", 1, 1, 1, "",
      "Los empujes rozan siempre el mismo costado."],
    [5, "La embestida del minotauro", "Blow of a bull", "VIII", "Un cuerno a la derecha, otro a la izquierda. El laberinto se queda sin rincones.", 2, 1, 1, "tumbo",
      "Los empujes alternan: primero un costado, luego el otro."],
    [5, "El gorrión en el nido", "Sporting of a sparrow", "VIII", "Aleteo corto, muy deprisa y sin salir del nido. Avisa de que se acaba.", 1, 1, 1, "",
      "Movimientos cortos y rápidos arriba y abajo, sin salir. La fuente la coloca al final."],
    [6, "La flauta del sátiro", "Nominal congress", "IX", "Se sostiene con la mano, se apoya en los labios y se busca la nota.", 1, 0, 0.5, "",
      "Una mano sujeta el miembro y los labios se cierran en la punta, moviendo despacio la boca alrededor."],
    [6, "El capullo de la dríade", "Biting the sides", "IX", "Los dedos cierran la flor y la boca recorre el tallo.", 1, 0, 0.5, "",
      "Los dedos cubren la punta, juntos como un capullo, y los labios recorren los lados. Los dientes, apenas."],
    [6, "El sello del pergamino", "Pressing outside", "IX", "Los labios cerrados, un beso en la punta y el lacre todavía caliente.", 0, 0, 0.5, "",
      "Con los labios cerrados se aprieta la punta y se besa como si se quisiera tirar de ella."],
    [6, "La cueva del eco", "Pressing inside", "IX", "Se entra un poco, se oye un gemido, se sale. El eco repite.", 1, 0, 0.5, "",
      "El miembro entra un poco más en la boca, los labios lo aprietan y lo dejan salir."],
    [6, "El beso de la varita", "Kissing", "IX", "La varita se besa antes de usarla. Da suerte y, a veces, chispas.", 0, 0, 0.5, "",
      "Se sujeta con la mano y se besa igual que se besaría un labio."],
    [6, "El pincel del iluminador", "Rubbing with the tongue", "IX", "Se moja la punta y se repasa el dibujo entero, sin dejar un hueco.", 2, 0, 0.5, "",
      "Después de los besos, la lengua recorre el miembro entero y se detiene en la punta."],
    [6, "El mango de las islas del sur", "Sucking a mangoe fruit", "IX", "Se pela, se come a medias y se chupa el hueso. No hay forma fina.", 2, 0, 0.5, "ventaja",
      "La mitad del miembro entra en la boca, que besa y chupa con ganas."],
    [6, "El tragasables de la feria", "Swallowing up", "IX", "El sable entero, sin truco. El público guarda silencio y luego se cae la carpa.", 3, 0, 0.5, "agujetas",
      "El miembro entra entero en la boca, hasta el final. Pide práctica y respirar por la nariz, y manda quien traga."],
    [6, "La fuente de las ondinas", "Kissing of the yoni", "IX", "Se bebe sin manos, de rodillas y sin salpicar. La fuente avisa cuando rebosa.", 2, 0, 0.5, "bendice",
      "Boca y lengua besan la vulva como se besa una boca: primero alrededor, después más adentro, atendiendo a lo que pide quien recibe."],
    [6, "Los dos cuervos del oráculo", "Congress of a crow", "IX", "Uno mira al norte y el otro al sur. Entre los dos se enteran de todo.", 2, 0, 0.5, "tumbo",
      "Dos personas tumbadas en sentido contrario, la cabeza de una hacia los pies de la otra, se dan placer con la boca a la vez."]];

  // cada entrada tiene su lámina en img/codice/, con el nombre en minúsculas y sin tildes
  function lamina(n) { return "img/codice/" + plano(n).replace(/[^a-z0-9]+/g, "-") + ".webp"; }
  var pox = ENF.map(function (e) { return { g: GRUPOS[e[0]].n, pueblo: PUEBLOS[e[1]], n: e[2], real: e[3], ef: e[4], x: e[5], cura: e[6], img: lamina(e[2]) }; });
  var pos = SAB.map(function (s) { return { t: TIPOS[s[0]], n: s[1], src: s[2], cap: s[3], x: s[4], b: s[5], pr: s[6], et: s[7], ex: s[8], como: s[9], img: lamina(s[1]) }; });

  // Elige una enfermedad de `libres` (nombres). Las que no son del códice salen una de cada cuatro veces;
  // en el resto pesa el grupo y, dentro de él, todas por igual.
  function elige(libres, azar) {
    var r = azar || Math.random, uno = function (L) { return L[Math.min(L.length - 1, Math.floor(r() * L.length))]; };
    var mias = pox.filter(function (p) { return libres.indexOf(p.n) >= 0; }), nombres = mias.map(function (p) { return p.n; });
    var otras = libres.filter(function (n) { return nombres.indexOf(n) < 0; });
    if (!mias.length) return otras.length ? uno(otras) : "";
    if (otras.length && r() < 0.25) return uno(otras);
    var G = GRUPOS.filter(function (x) { return mias.some(function (p) { return p.g === x.n; }); });
    var x = r() * G.reduce(function (a, y) { return a + y.w; }, 0), el = G[G.length - 1];
    for (var i = 0; i < G.length; i++) { x -= G[i].w; if (x < 0) { el = G[i]; break; } }
    return uno(mias.filter(function (p) { return p.g === el.n; })).n;
  }
  // la que sabe todo el mundo, sin modificadores
  var INICIAL = "El río y su cauce";
  // lo que había antes del códice, por si algún personaje lo lleva todavía
  var VIEJAS = { "Picor de sátiro": "Verbena de duendecillos", "Ladillas de grifo": "Levadura de la abuela mediana", "Fiebre de la ninfa": "Termitas de la barba baja", "Escozor del íncubo": "Rescoldo del solsticio",
    "El misionero": INICIAL, "Marcha atrás": "El paso de los dos centinelas", "Funda de tripa de cordero": "El roce del claro del bosque", "La carretilla enana": "La caña que se parte", "El dragón dormido": "La comunión de los oráculos",
    "El puente colgante": "El clavo del maestro herrero", "El abrazo del oso lechuza": "El paso del mamut", "El molinillo gnomo": "La peonza gnoma", "El loto élfico": "El baño de las ondinas" };
  function alDia(L) {
    return (Array.isArray(L) ? L : []).map(function (n) { return VIEJAS[n] || n; }).filter(function (n, i, T) { return T.indexOf(n) === i; });
  }
  function plano(s) { return String(s || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, ""); }
  // filtra por texto y por grupo (pueblo en las enfermedades, tipo en los saberes)
  function busca(que, q, grupo) {
    var t = plano(q).trim();
    return (que === "pox" ? pox : pos).filter(function (o) {
      return (!grupo || (o.pueblo || o.t) === grupo) && (!t || plano([o.n, o.x, o.como, o.cura, o.real, o.pueblo, o.t].join(" ")).indexOf(t) >= 0);
    });
  }
  function como(n) { var o = pos.filter(function (x) { return x.n === n; })[0]; return o ? o.como : ""; }
  // para los desplegables: [[tipo, nombres]] en el orden del códice; lo que no está en él va al final
  function porTipo(L) {
    var de = function (n) { var o = pos.filter(function (x) { return x.n === n; })[0]; return o ? o.t : "De la casa"; };
    return TIPOS.concat(["De la casa"]).map(function (t) { return [t, L.filter(function (n) { return de(n) === t; })]; }).filter(function (g) { return g[1].length; });
  }
  // lo que le queda a un personaje al quitarle una enfermedad o una postura; la de partida no se olvida
  function quita(p, que, n) {
    return ((que === "pox" ? p.ets : p.pos) || []).filter(function (k) { return k !== n || (que === "pos" && k === INICIAL); });
  }
  var TONO = " Cada pueblo arrastra sus propias enfermedades venéreas, como " + [0, 8, 9, 13].map(function (i) { return "«" + pox[i].n + "» (" + pox[i].pueblo.toLowerCase() + ")"; }).join(", ") + ".";
  g.CODICE = { PUEBLOS: PUEBLOS, GRUPOS: GRUPOS, EFECTO: EFECTO, TIPOS: TIPOS, pox: pox, pos: pos, elige: elige, busca: busca, como: como, porTipo: porTipo, quita: quita, alDia: alDia, INICIAL: INICIAL, VIEJAS: VIEJAS, TONO: TONO };
})(window);
