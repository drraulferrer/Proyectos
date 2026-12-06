# Crónicas D&D: documento de arranque

Guía para retomar el proyecto en una sesión nueva sin releer el historial.

## Qué es

Un gestor de campañas de D&D 5.5 para un máster novato, en una sola página web sin servidor. Lleva historias, personajes, combate, mapas con figuras, reglas y un máster IA que puede dirigir la partida.

## Dónde está

| Qué | Dónde |
|---|---|
| Código | `mesa-del-master/index.html` en `drraulferrer/Proyectos`, rama `main` |
| Imágenes de portada | `mesa-del-master/img/*.jpg` |
| Retratos de PNJ | `mesa-del-master/img/npc/*.jpg`, dieciséis arquetipos |
| Retratos de criaturas | `mesa-del-master/img/mon/*.jpg`, uno por criatura del bestiario base |
| Web pública | https://app.cronicasdnd.com (Cloudflare Pages, con sitio de jugadores). Copia sin servidor: https://drraulferrer.github.io/Proyectos/mesa-del-master/ |
| Copia dentro de Claude | https://claude.ai/artifact/LV8tHg1fo16eHC65Rf19rd |
| Despliegue | `.github/workflows/pages.yml`, publica al fusionar en `main` |
| Servidor del sitio de jugadores | `mesa-del-master/functions/api/[[ruta]].js` (Cloudflare Pages + D1), pruebas y guía en `mesa-del-master/servidor/` |

Todo el código vive en `index.html`: estilos, HTML y un único `<script>`. No hay dependencias que instalar ni paso de compilación.

## Las dos copias

La web de GitHub y la página dentro de Claude comparten el mismo código, pero no se comportan igual.

| | Web de GitHub | Página en Claude |
|---|---|---|
| Motor de IA | Cualquiera compatible con la API de OpenAI (Ollama, LM Studio, OpenRouter, Groq) | Solo Claude |
| Guardado | `localStorage` e IndexedDB del navegador | Base de datos de la página, privada del dueño |
| Mapas por enlace de Drive | Sí | No, solo desde archivo |
| Explorador de carpetas de Drive | Sí, con clave de API de Google | No |
| Voz | Navegador o ElevenLabs | Voz de Claude |
| Mapa en otra pestaña | Sí | No |

El código detecta dónde está con `inArtifact` (existe `window.claude.use`) y oculta lo que no aplica.

Para republicar la copia de Claude hay que quitar al archivo la primera línea, que es el envoltorio `<!doctype html>…<body>`, y el cierre `</body></html>`. La página de Claude se publica sin ese envoltorio, con las imágenes como archivos adjuntos y con las capacidades `db` (regla `mesa` solo para el dueño), `sample` con imágenes y `tts`.

## Apartados

- **Panel**: indicadores, historia en marcha, próxima sesión, actividad y personajes en mesa.
- **Historias**: tarjetas, generador de historia completa con IA y detalle con capítulos, misiones, PNJ, criaturas propias, sesiones y notas del máster.
- **Personajes**: tarjetas editables, experiencia, guía de subida de nivel e importador desde el PDF o una captura de D&D Beyond.
- **Combate**: modo manual y modo automático, que monta el encuentro, tira iniciativa, resuelve los monstruos y las salvaciones contra muerte, y lleva un registro. Incluye conjuros (lista `SPELLS`), espacios de conjuro, enfrentamientos visibles, botín y experiencia al ganar, y vista a pantalla completa o en otra pestaña.
- **Criaturas**: retratos del bestiario base, foto propia por criatura, y alta desde una foto de un manual leída por una IA con visión. Se muestran en «Combate» y se amplían al pulsarlas.
- **Mapa**: selector, imagen desde archivo o Drive, cuadrícula, figuras con retrato, regla, plantillas de efectos, niebla de guerra, líneas de enfrentamiento, pantalla completa y pestaña aparte.
- **Máster IA**: copiloto, narrador y autónomo; lectura en voz alta; motor y voz configurables.
- **Retratos a medida**: criaturas propias y personajes tienen un campo de aspecto y un botón «Generar imagen», que redacta un prompt en el estilo del bestiario para pegarlo en un generador externo y subir el resultado. Los retratos de personajes se ven en tarjetas, Panel, combate y mapa.
- **Mapas a medida**: cada capítulo tiene «Generar mapa», que redacta un prompt de mapa cenital horizontal con el contexto de la historia; al subir el resultado se crea el mapa (`story` en el mapa), se asigna al capítulo y se carga al iniciar. El selector de mapas agrupa los de la historia en mesa.
- **Niebla con visión**: `fog.mode` vale `vision` (solo se ilumina lo que ven los personajes ahora y lo ya explorado queda en penumbra) o `memo` (todo lo descubierto queda iluminado).
- **Sesión 0**: cada historia guarda una introducción para jugadores (`zero`, `zeroDone`). «Iniciar historia» la muestra la primera vez, antes de empezar a jugar.
- **PNJ en el mapa**: cada PNJ puede tener un capítulo (`chap`) y la marca `follow`, «Acompaña al grupo». Su figura (`npc:<id>`) vive en un solo mapa. Al cambiar de mapa (`placeNpcs(s,true)`), solo aparecen los que acompañan al grupo y los del capítulo que aún no tienen figura y cuyo `where` coincide con ese lugar (`npcHere`); los demás se quedan donde estaban. Si la IA coloca a un PNJ con `[COLOCAR]`, su figura se muda a ese mapa. `npcWhere()` le dice a la IA dónde está cada uno. El botón «Colocar a los PNJ del capítulo» los trae todos a mano.
- **Ayudas para la mesa**: en «Máster IA», «Dar contexto» y «¿Qué podemos hacer?» responden solo con lo que los personajes ya saben (`pubCtx`), con respuesta de reserva si no hay motor de IA.
- **Lugares de la historia**: cada historia lleva una lista de lugares (`places`, con `title`, `mapHint` y `map`). El generador de historias la rellena y «Revisar qué mapas hacen falta» la completa con la IA. Si el máster IA lleva la escena a un lugar sin mapa, `needMap()` crea un tablero en blanco con las figuras y abre en «Máster IA» un panel para redactar el prompt y subir la imagen a ese mismo mapa.
- **Generación con Kie.ai**: en la web de GitHub, con la clave del usuario guardada en su navegador (`kieGen()`), los botones «Generar con Kie.ai» crean y colocan la imagen en criaturas, personajes, PNJ y mapas. La API y el servidor de imágenes admiten llamadas desde el navegador. No existe en la copia de Claude.
- **Figuras del mapa**: al pulsar una figura sale una etiqueta con su nombre y sus datos (`tokLines`); los jugadores ven solo lo público. Las figuras sueltas toman la imagen del personaje, PNJ o criatura con su mismo nombre. Los cofres (`isChest`) se dibujan como cofres, guardan un contenido y al abrirlos pasan al botín.
- **Catálogo**: lista propia `CAT` de objetos mágicos, pociones, tesoros, trampas y hallazgos, en el detalle de la historia. Los objetos van al botín y las trampas a las notas del DM.
- **Mis listados**: en «Reglas», el usuario carga sus hojas .xlsx o .csv (SheetJS desde cdnjs). Un glosario se busca por término; un índice de criaturas con nombre, tipo y VD permite añadirlas a la historia con cifras estimadas (`miEst`). Se guardan en IndexedDB, clave `lists`, y no van al repositorio.
- **Ficha completa**: cada personaje tiene `ab` (seis características), `sv`, `sk`, `speed`, `cast`, `spells` y `full`. «Calcular desde la ficha» (`sheetCalc`) rellena iniciativa, percepción pasiva, ataque, conjuros y espacios según clase y nivel.
- **Conjuros**: en combate salen los conjuros de la ficha (`spellPool`). Con espacios configurados, un nivel agotado bloquea sus conjuros hasta el descanso largo; el descanso corto recarga a los brujos. Los conjuros aplican estados (`setFx`, `CONDTXT`) que dan ventaja, desventaja o hacen perder turnos, con salvación al final de cada turno (`endSaves`). Los trucos escalan con el nivel.
- **Paso a paso**: con «Explicaciones» activas, el combate automático se para tras cada acción (`C.wait`, `waitHtml`) y explica cada tirada (`why`).
- **Tiradas guiadas**: el máster IA pide tiradas con `[TIRADA: personaje | prueba | CD]`; el panel las tira con el modificador de la ficha (`rollMod`) y le envía el resultado. «Quién actúa» antepone el nombre del personaje al mensaje y «Por turnos» hace hablar a los jugadores de uno en uno.
- **Monstruos con rasgo**: `monKit()` asigna a cada criatura, por su nombre, un rasgo propio del panel: aliento, agarre, veneno, derribo, regeneración, esconderse, frenesí, manada o aguantar al caer. `KITTXT` lo describe.
- **Moral**: `moraleCheck()` hace que un enemigo malherido, o que pierde a la mitad del grupo, tire una vez para no huir o rendirse (`c.fled`). Se apaga al montar el combate.
- **Objetivos**: `S.combat.goal` con `all`, `hold`, `task`, `guard` (añade un aliado `c.ally`) o `boss`. Se elige al montar el combate o lo pide la IA con `[OBJETIVO: …]`. `checkOver()` decide victoria y derrota.
- **Distancias**: con figuras en el mapa (`tokOf`), los monstruos avanzan hacia su objetivo (`reach`, `stepToward`) y el cuerpo a cuerpo exige estar al lado (`pcReach`). «Acercarse al objetivo» mueve la figura del personaje. `m.ter` guarda casillas de terreno difícil (`d`, cuesta el doble) y de cobertura (`c`, +2 a la CA contra ataques a distancia).
- **Concentración**: los conjuros de `CONC` se guardan en `c.conc`; recibir daño obliga a salvar CON (`concHit`) y lanzar otro termina el anterior.
- **Rasgos de clase**: `featList()` da los rasgos con usos (`p.feat`): furia, tomar aliento, acción súbita, imposición de manos, inspiración bárdica, expulsar muertos vivientes y ráfaga de golpes. Automáticos: ataque furtivo, ataque adicional a nivel 5 y castigo divino (`pcStrike`).
- **Monstruos que lanzan conjuros**: `casterOf()` reconoce por el nombre a lanzadores arcanos y divinos; `monCast()` decide entre curar a un aliado, inmovilizar, un conjuro de área, uno de daño o un truco, con un número de conjuros según su VD. Un personaje paralizado pierde el turno y repite la salvación. El bestiario base suma «Acólito oscuro», «Chamán goblin» y «Mago renegado», sin retrato.
- **Encuentros mixtos**: `buildEncounter()` acepta varios grupos. El combate automático mezcla un líder con secuaces (`mixPick`, se apaga con «Mezclar tipos de criatura») y la IA puede pedir varios tipos separados por comas en `[COMBATE: …]`.
- **Criatura personalizada**: en «Combate», «Añadir criatura», y en la historia, un cuadro de texto acepta las estadísticas pegadas de un creador externo; `monParse()` saca VD, PG, CA, iniciativa, ataque, daño y número de ataques sin IA. `rollF()` admite daño con varias partes, como `1d6+2+1d4`. Desde ese formulario se sube o genera la imagen; para guardarla, `mEnsure()` mete la criatura en `mons` de la historia en mesa.
- **Importador completo**: `sheetFromFields()` lee del PDF de D&D Beyond características, salvaciones y habilidades con competencia (las deduce comparando el bono con el modificador), velocidad, ataque, daño y conjuros; `sheetApply()` las vuelca en la ficha, también desde el JSON que devuelve la IA al leer una captura. Los nombres de campo siguen sin contrastarse con un PDF real.
- **Ataques de oportunidad y alcance**: `oppByFoes()` y `oppByHeroes()` resuelven el ataque gratis al alejarse de un enemigo contiguo con «Acercarse al objetivo»; arrastrar la figura a mano no lo provoca. `SPRNG` da el alcance de cada conjuro, 18 m si no figura.
- **Calibrador de dificultad**: `simRun(N)` juega el combate N veces sobre una copia del estado (`SIM`), con una táctica sencilla para los personajes (`simPc`), y `simTxt()` da el pronóstico. Se calcula al montar un encuentro automático y con «Calcular la dificultad»; «Quitar un enemigo» aligera el combate.
- **Muros**: casillas `w` en `m.ter`, pintadas con la herramienta «Muro» y ocultas a los jugadores. Bloquean el paso (`pathTo`, búsqueda de camino), la visión de la niebla (`losClear`, `fogLos`) y los disparos y conjuros.
- **Misiones como objetivo**: cada misión tiene `main` (una sola principal), `chap` (capítulo), `steps` (hitos `{id,x,done}`), `src` (`plan` si se planteó al crear la historia, `sesion` si surgió jugando) y `parent` (la planteada a la que sirve). El generador de historias ya pide misión principal, hitos y capítulo. `qObjectives()` las mete en `lead()` como prioridad narrativa, con el siguiente hito de cada una. La IA usa las marcas `[HITO: misión | logro]`, `[MISION: título | encarga | recompensa | sirve a: misión]`, `[MISION CUMPLIDA: título]` y `[MISION FALLIDA: título]`, que procesa `questsFromText()`; al cumplirla, la recompensa pasa al botín. `#q-live` las muestra en Máster IA y en la Mesa de juego.
- **Esquema visual «Obsidiana viva»** (diciembre de 2026, de la propuesta ARCANUM): basalto `#0b0b0d`, superficies `#141419` y `#1c1c23`, texto marfil `#f1e9da`, un solo acento ámbar `#e9a65b` (`--brass`), brasa `#c65d3b` (`--ember`), verde `#72c49a` y rojo `#f16d64` solo para estado. Títulos en Oranienbaum (un único peso, por eso van en 400) y controles en Liter. Todo sale de las variables de `:root`; el sitio de jugadores conserva su pergamino en la invitación.
- **Carga** (`sw.js`, pruebas en `servidor/sw.test.mjs`): la página se abre desde la copia guardada y se refresca por detrás, en vez de esperar a la red en cada apertura. Si la red trae una versión distinta (por `etag` o, si no hay, por contenido), el service worker avisa a los 3 s y la página muestra «Hay una versión nueva» con el botón «Actualizar» (`#nueva-v`). Consecuencia: tras un despliegue, la primera apertura enseña la versión anterior. La hoja de fuentes de Google ya no bloquea el primer pintado y no se pide Inter.
- **Teléfono** (`<style id="movil">`, al final para ganar a las reglas anteriores, hasta 820 px): barra inferior de siete destinos en una fila (el «Sitio de jugadores» va en «Más»), menú «Más» como hoja de casillas con fondo oscurecido, acciones de cabecera y herramientas del mapa en tiras que se deslizan en horizontal, pestañas de la historia fijas arriba, campos a 16 px para que iOS no amplíe la página y botones de las fichas con 40 px de alto. «Abrir en otra pestaña» se oculta en el teléfono.
- **Ritmo de la historia** (`ritmo.js`, `window.RITMO`, cargado con `?v=`; pruebas en `servidor/ritmo.test.mjs`): reúne los textos que se dan a la IA para crear historias y mapas. Cada capítulo puede llevar `k` (tramo: entrada, exploración, reto, interludio, retorno, clímax o cierre), `ten` (tensión de 1 a 5), `rest` (el interludio que lo acompaña) y `foes` (enemigos reactivos, solo para el máster); cada hito puede llevar `d` (dificultad de 1 a 5). Todos son opcionales: una historia anterior no los tiene y no recibe avisos ni instrucciones nuevas. En «Generar con IA», el selector «Ritmo» viene en «Creciente, con interludios» y añade `fundamentos()` y `ritmoHistoria(n)` al prompt; en «Libre, sin plantilla» se envía el prompt de antes. La casilla «Enemigos reactivos» es aparte y viene desmarcada. `leerCapitulo()` y `leerHitos()` limpian lo que devuelve la IA y ordenan los hitos de menor a mayor dificultad. `chapRitmo()` pinta el tramo y deja cambiarlo a mano; `mgMake()` adapta el prompt del mapa al tramo (`mapaTramo()`); `iaCtx()` pasa el ritmo al máster IA (`ctxNarrador()`), y `storyCheck()` añade los avisos de `revisar()`, que solo mira la estructura: si hay interludios, dónde cae la tensión más alta y si los hitos suben de dificultad. No juzga si la historia es buena. El diseño parte de tres reels (Dice Whisperer, Jesús Machina y MythShard) analizados en un informe de diciembre de 2026; la capa de facilitación para equipos de ese informe no está hecha.
- **Coherencia**: `storyCheck()` hace comprobaciones sin IA (misiones sin principal, sin hitos o sin capítulo; quien encarga una misión y no es PNJ; capítulos que no avanzan ninguna misión; PNJ sin papel; nombres casi iguales; criaturas demasiado fuertes; hechos que dicen que alguien murió). Se ven en la pestaña «Coherencia» de la historia con botones para arreglar. Ahí está también la revisión con IA (`cohReview()`, admite un modelo distinto en `-rmodel`) y el libro de hechos (`s.facts`), que se rellena con la marca `[HECHOS: …]` y entra en cada respuesta del máster. Durante la partida, `contCheck()` avisa en `#coh-live` de PNJ muertos que actúan, nombres nuevos y deriva respecto a la misión.
- **Miniaturas de retratos**: las fotos subidas o generadas viven en IndexedDB, que es de cada navegador. Para que se vean en otro navegador, en el móvil, en la copia de Claude o tras restaurar una copia de seguridad, `idbPut()` guarda además una miniatura de 200 px en `S.thumbs` (clave `pc-`, `npc-` o `mon-`). `pcPic()`, `npcPic()` y `monPic()` usan la miniatura si falta la imagen completa, y `thumbFill()` crea las que falten al abrir la campaña en el navegador que tiene las fotos.
- **Corrección automática**: la revisión con IA (`cohReview()`) numera PNJ (P), misiones (M), capítulos (C) y hechos (H) y pide, además del problema, una lista de `cambios` con operaciones cerradas: `pnj`, `unificar`, `mision`, `mision_capitulo`, `hito`, `capitulo`, `descripcion`, `hecho`, `quitar_hecho` y `nota`. `opPlan()` valida cada una contra la historia (números que existen, campos permitidos, estados válidos) y descarta lo que no encaja; `revHtml()` enseña el antes y el después. «Aplicar estos cambios», «Corregir todo» y «Aplicar sin vista previa» pasan por `revApply()`, que guarda una copia para «Deshacer la corrección» y repite `storyCheck()` para contar los avisos antes y después. Lo ya narrado se arregla dentro de la ficción con hechos y notas de continuidad. «Arreglar todo lo automático» aplica de golpe los arreglos sin IA.
- **Qué hacer ahora**: `coach()` mira el estado (historias, grupo, motor de IA, Sesión 0, sesión en marcha, combate, tiradas pendientes, última respuesta del máster) y devuelve el siguiente paso con sus botones (`data-coach`); `coachAfter()` cubre el cierre (subir de nivel, fijar la próxima sesión). Se dibuja en el Panel, en Máster IA y en la barra de la Mesa de juego con las cuatro fases: Preparar, Sesión 0, Jugar y Cerrar. «Narraré yo» guarda la marca `-manual` en el navegador.
- **Objetos para los jugadores**: `hoShow()` pone en `S.show` un retrato de PNJ, una criatura, un objeto del botín, una nota o una imagen subida (IndexedDB, clave `ho-<id>`), y lo apunta en `s.hand`. La pestaña de jugadores lo enseña a pantalla completa (`#ho-view`). Se envía con «Enseñar» en PNJ, criaturas y botín, o con «Enseñar a los jugadores» en la Mesa de juego (`#ho-dlg`).
- **Protagonismo**: `S.spot` cuenta por mapa cuántas veces actúa cada personaje (al elegirlo en «Quién actúa» o pulsando su chapa). Avisa de quien apenas ha actuado y se lo dice al máster IA en `iaCtx()`.
- **Modo mesa** (`#mesa`): una pantalla para jugar. `route` se envuelve: con `#mesa` muestra Máster IA o Combate a la izquierda (`mesaSide()`, automático según haya combate) y el mapa a la derecha, con una barra de sesión (`#mesa-bar`, `mesaHtml()`) que marca Sesión 0, Jugar y Cerrar y permite cambiar de escena (`sceneGo()`: carga el mapa del lugar, coloca grupo y PNJ y elige ambiente por palabras clave). El combate que lanza la IA no saca del modo mesa.
- **Turno por acciones**: `turnHtml(c)` sustituye al turno largo. Cinco pestañas (Atacar, Conjuro, Moverse, Curar, Otra cosa) en `auState`, sugerencia de la acción más útil (`suggest()`), cifras en «Ajustar cifras», pronóstico como etiqueta (`simPill()`).
- **Ajustes de la auditoría**: deshacer siete segundos tras cualquier borrado (`#undo`, instantánea de `S`), personajes sin historia adoptados por la historia que se abre (`adoptParty()`), dados como botón flotante (`#dice-fab`), barra inferior en el móvil con menú «Más» (`#more-sheet`), aviso de motor de IA (`#ia-setup`) y botones agrupados, detalle de historia en pestañas (`SDT`, `sdApply()`), herramientas del mapa agrupadas, «Añadir criatura» plegado, ayudas plegadas, pantalla de jugadores en su propia pestaña (`#jugadores`, marca en `sessionStorage`) y pantalla de victoria en el escenario del combate.
- **Ambiente y efectos**: diez ambientes grabados en `snd/amb-*.mp3` y doce efectos en `snd/sfx-*.mp3`, todos CC0 de OpenGameArt (fuentes en `snd/CREDITOS.md`). `ambPlay()` los carga con Web Audio y los repite en bucle; si un archivo no carga, `ambSynth()` sintetiza el ambiente como antes. `sfx(nombre)` suena en dados, golpes, fallos, críticos, conjuros, curas, caídas y cofres; se apaga con «Efectos» en el menú.
- **Dado animado**: `diceFx()` muestra el dado rodando a pantalla completa con cualquier tirada. El mapa tiene un módulo «Dados» (`#map-dice`) que se ve también a pantalla completa, y cada tirada se transmite a las otras pestañas por `localStorage` (clave `-dado`).
- **Pronóstico visual**: `simObj()` guarda el resultado de la simulación en `S.combat.sim` y `simCard()` lo dibuja con anillo de victorias, escala de dificultad y tres cifras.
- **Escenario del combate**: en «Combate» a pantalla completa o en otra pestaña, `#cb-stage` enseña en grande al atacante y al objetivo con animación de impacto, fallo, crítico, conjuro o cura y la barra de PG cambiando. Los eventos (`S.combat.fx`, `fxn`) salen de `atkRoll`, `hurt` y `mend`. Las barras de PG de la lista también se animan.
- **Pronóstico en cualquier combate**: `simAuto()` lanza 150 simulaciones cada vez que cambian los bandos (`simKey()`), también en combates montados a mano o por la IA. En modo manual se ve en `#sim-man`; en el escenario a pantalla completa, como franja compacta (`simStrip()`). Tras `simRun()` hay que releer `S.combat`, porque la simulación lo sustituye.
- **Pantalla completa sin desplazamiento**: en `body.solo-cb` el combate se reparte en dos columnas (escenario a la izquierda, iniciativa a la derecha) y oculta lo que no hace falta en una pantalla estática (registro, enemigos, duelos, controles del máster). `fitSolo()` reduce la lista con `zoom: var(--fl)` y el escenario con `--fz` hasta que todo cabe; mide alturas sin transformaciones para que las animaciones no encojan la vista.
- **Modo guarro (+18)**: apagado por defecto. Se activa en la tarjeta `#guarro` del Panel tras confirmar que todos los jugadores son mayores de edad, y se guarda en `localStorage` (clave `-guarro`); al cambiarlo se recarga la página. Con él activo, `run()` antepone `GTONE` a las peticiones a la IA (no a las de imágenes), el generador de historias tiene el tono «Guarro (+18)», `BEST` suma cuatro monstruos con el rasgo `pox` y `MAGIC` siete objetos picantes. Las enfermedades de `POX` tienen efecto en las reglas (desventaja al atacar, ventaja contra él, −2 a la CA o −2 a las salvaciones), se guardan en `p.ets` del personaje, vuelven en cada combate (`poxSync()`) y se curan desde el Panel o quitando el estado. El «Anillo de la protección profiláctica» en la ficha evita el contagio.
- **Tomos y lances picantes** (modo guarro): `MAGIC` suma tres «Tomo del Kamasutra»; en el Panel, «Tomos sin leer» enseña a un personaje una postura al azar de `POS` (se guardan en `p.pos`). «Lance picante» tira Persuasión más el bono de la postura contra una CD; si sale bien, tira el riesgo de ETS (según la fama de la otra parte, `RISK`, por el multiplicador de la postura) y el de embarazo (15 % por su multiplicador; «Marcha atrás» lo deja en el 30 % y no toca las ETS). Algunas posturas dejan un estado para el siguiente combate (`p.glow`). Cada lance queda en las notas de la historia.
- **Seducir en combate** (modo guarro): pestaña «Seducir» en el turno de cada personaje (`sedHtml`, `sedDo`). Persuasión más la postura contra `sedDC()` (10 + VD, +3 los jefes, −2 los malheridos, −3 los rendidos). Si sale bien, el enemigo se marca `fled="seducido"` y cuenta como vencido; después se tiran ETS (35 % con los monstruos `pox`, 20 % el resto, por la postura) y embarazo. Si sale mal, el personaje queda Marcado y el enemigo va a por él. `canSeduce()` excluye animales, no muertos, autómatas, cienos y criaturas sin juicio.
- **Lance picante como objetivo** (modo guarro): `GOALS.lance`, también con la marca `[OBJETIVO: lance picante]`. Los personajes abren el turno en «Seducir»; los enemigos seducibles no hacen daño, intentan seducir (1d20 + su ataque contra 10 + la Persuasión del personaje, con riesgo de ETS) y a la tercera el personaje queda «Seducido» (pierde sus turnos). Se gana cuando no queda nadie sin conquistar y se pierde si todo el grupo cae rendido. El pronóstico se oculta porque solo simula peleas.
- **Historias +18**: cada historia tiene `adult`. Las que existían quedan en `false`; las que se crean o se generan con el modo guarro activo nacen en `true` (`openStory` la fija al abrirla por primera vez). Llevan la insignia «+18» en la tarjeta, la ficha y el Panel, y la ficha permite marcarla o quitar la marca. El tono de la IA (`adultNow()`) solo se aplica con el modo activo y una historia +18 en mesa, sin historia o durante la generación. Con historias +18, la IA puede proponer misiones e hitos picantes, y el copiloto tiene cuatro botones más (`Q18`).
- **Lance en modo manual**: tarjeta `#sed-man` con la casilla de encuentro picante, la seducción de un personaje y el intento de un enemigo (`sedCore`, `flirtCore`).
- **Riesgos visibles**: cada seducción guarda un resultado en `S.combat.lfx` y `#lfx-box` lo dibuja con los retratos y dos barras de riesgo (ETS y embarazo) con la tirada marcada. Al terminar el combate sale «La resaca del lance» con conquistas, calabazas, contagios y herederos. A pantalla completa la tarjeta aparece en el escenario.
- **Posturas y enfermedades propias** (modo guarro): en la tarjeta del Panel, «Crear posturas y enfermedades propias». Se guardan en `S.g18` (`pos` con el formato de `POS`, `pox` con nombre, texto y tipo `dis`, `adv`, `ac` o `save`), van en la copia de seguridad y se cargan con `posAdd`/`poxAdd`. Desde ahí también se enseña cualquier postura a un personaje.
- **Reparto de personajes**: en «Personajes», la tarjeta plegable «Repartir personajes entre historias» (`#cast`) cambia la historia de cada uno con un desplegable, y mueve o copia (`pcClone`, con retrato y miniatura) varios a la vez. La ficha de la historia tiene «Personajes en esta historia» (`#sd-cast`) para meter o sacar a cada uno con un toque. Cada personaje sigue perteneciendo a una sola historia (`p.story`).
- **Borrar historias**: papelera en cada tarjeta de «Historias» (`.scdel`, envuelta en `.scw`) y botón «Eliminar historia» bajo la portada de la ficha. Las dos piden confirmación y se pueden deshacer durante unos segundos (`RMK["data-stdel"]`).
- **Documentación**: «Documentación de la historia» en la ficha y «Documentación» en «Personajes» (o la campaña filtrada) abren `#doc-view`, un documento con sinopsis, introducción, capítulos, misiones con hitos, PNJ con sus secretos, lugares, criaturas, hechos, botín, sesiones, notas y fichas. Se imprime o se guarda en PDF con el navegador; en la web también se descarga como .html.
- **Bestiario libre (SRD 5.2.1)**: `data/srd-monstruos.json` trae 341 perfiles de la SRD 5.2.1 (CC-BY-4.0, atribución en `data/CREDITOS.md` y en la propia pantalla) con el nombre oficial en castellano, tipo, tamaño, CA, PG, VD, mejor ataque y velocidad. Se busca en «Bestiario libre» dentro de las criaturas de la historia y se añade con un clic (`monArr`). Se genera con `srdbuild52.py` (estadísticas de 5e-bits/5e-database, carpeta 2024, y nombres del PDF oficial en español). Los ataques solo suman el segundo dado de daño si no depende de una condición.
- **Retratos del bestiario libre**: `img/srd/` (267 retratos propios generados con Kie con el mismo estilo; los dragones comparten uno por color y 25 criaturas reutilizan `img/mon/`). La columna 17 de `srd-monstruos.json` guarda la ruta y `SRDPIC` (nombre en castellano → ruta) hace que `monPic` los encuentre en combate y en el mapa. Se regeneran con `kie6.py` y se colocan con `srdpics.py`.
- **Criaturas caseras en JSON propio**: formato `{"formato":"cronicas-criaturas","version":1,"criaturas":[{nombre, tipo, tamano, ca, pg, vd, ataque, dano, ataques, nombre_ataque, velocidad, des, sab, con}]}`. Se pegan o se cargan en «Mis criaturas caseras», se guardan en el navegador (IndexedDB, clave `bestiario-5e`) y se exportan con las de la historia. Ya no hay importador de 5e.tools.
- **Panel como cuadro de mando** (`dashDraw`, `#dash`): seis cifras arriba (con misiones abiertas y salud del grupo) y tarjetas de misiones con barra de hitos, pendientes (avisos de coherencia, subidas de nivel, PG a 0, fecha de la sesión, enfermedades), el grupo con PG, experiencia y estados, capítulos, combate en curso, el mundo de la historia y atajos.
- **Glosario y conjuros de la SRD 5.2.1**: en «Reglas», `#srdx` busca en `data/srd-glosario.json` (138 entradas) y `data/srd-conjuros.json` (339 conjuros, con filtro por clase y nivel), en castellano oficial.
- **Reglas 2024 corregidas**: PX de VD 0 a 30; espacios de conjuro de nivel 1 a 9 (`slotTable`, `slvl`, `slotUse` gasta el espacio libre más bajo que sirva; las fichas completas con la tabla antigua se recalculan solas); Cansancio por niveles (`p.cans`, −2 por nivel a ataques y salvaciones, el descanso largo quita uno); descanso corto con dados de golpe de uno en uno (`#rest-box`, `p.hdUsed`); el descanso largo devuelve PG, dados de golpe y espacios; el ataque de oportunidad exige ver a quien se aleja; la cobertura máxima se llama «completa».
- La barra de la Mesa de juego (`#mesa-bar`) se oculta al salir de `#mesa`; antes se quedaba en las demás pantallas. En el móvil, las cifras del Panel van en dos columnas.
- **Creador de personajes** (`#cc`, botón «Crear con ayuda» en Personajes): datos de la SRD 5.2.1 codificados en `CC_SP` (9 especies), `CC_BG` (4 trasfondos) y `CC_CL` (12 clases: dado de golpe, prioridad de características, salvaciones, habilidades, CA inicial, arma, trucos y conjuros de nivel 1). Las características salen del conjunto estándar ordenado por la clase, con +2/+1 del trasfondo. Con motor de IA (cualquiera compatible con OpenAI, por ejemplo Qwen en Ollama u OpenRouter), `ccTurn()` pregunta de una en una y devuelve JSON (`pregunta`/`opciones` o `personaje`); el prompt lleva las listas cerradas, las dotes de origen y los conjuros exactos de `data/srd-conjuros.json`. `ccApply()` solo acepta valores de esas listas. Al crear, `sheetCalc()` deja la ficha completa. Prosa de especies y dotes en `data/srd-origenes.json`.
- **Modelos con razonamiento**: `stripThink()` envuelve `other()` y quita los bloques `<think>…</think>` que escriben Qwen3, DeepSeek R1 y similares, tanto al ir llegando el texto como en la respuesta final.
- **Motores de pago**: el selector «Preajuste» de «Motor de IA» separa los gratuitos o locales de los de pago (OpenAI `https://api.openai.com/v1`, xAI Grok `https://api.x.ai/v1` y Claude `https://api.anthropic.com`). OpenAI y xAI usan el camino compatible de siempre (`other()`). Claude usa la API nativa de Mensajes con el SDK oficial `@anthropic-ai/sdk@1.6.0`, cargado bajo demanda desde jsDelivr con `dangerouslyAllowBrowser: true` (`anthCall`): streaming, `max_tokens` 64000, modelo por defecto `claude-opus-5-5` y respaldo automático ante rechazos (`fallbacks: "default"` con la beta `server-side-fallback-2026-07-01`) en los modelos que lo admiten. «Probar y ver modelos» usa `client.models.list()`. La clave se guarda solo en el navegador del usuario.
- Retratos de Ladilla gigante, Ninfa de mala fama, Sátiro borracho e Íncubo de taberna en `img/mon/`, generados con Kie.
- **Copia de seguridad**: en el Panel, descarga y restauración de toda la campaña.
- **Reglas**: chuleta, estados y guía para la primera sesión.

## Cómo se conectan las piezas

- La **historia en mesa** es la última abierta. El combate, el mapa y el máster IA trabajan sobre ella y sobre sus personajes.
- El máster IA recibe en cada llamada un texto de contexto, construido por `iaCtx()`: historia, capítulos con su mapa, PNJ, misiones, personajes, combate, registro del combate, mapa en pantalla y notas.
- La IA controla el panel con marcas al final de su respuesta, que se ocultan al mostrar el texto:
  - `[MAPA: nombre]` carga un mapa.
  - `[COMBATE: criatura x cantidad]` lanza el combate automático.
  - `[COLOCAR: Nombre=columna,fila; …]` coloca figuras.
  - `[AMBIENTE: nombre]` cambia el sonido de fondo.
  - `[TIRADA: personaje | prueba | CD]` pide una tirada que resuelve el panel.
  - `[OBJETIVO: aguantar 4 rondas | proteger a nombre | jefe | tarea]` fija el objetivo del combate siguiente.
- Cada capítulo puede tener un mapa asignado, que se carga al ponerlo «en curso».
- Cada historia guarda su propia narración. `iaBind()` la intercambia al cambiar de historia.

## Estado guardado

Un único objeto `S`, saneado por `norm()`:

- `stories[]`: `title`, `desc`, `status`, `cover`, `mapId`, `chapters[]` (`title`, `note`, `st`, `map`, `mapHint`), `npcs[]`, `quests[]`, `mons[]`, `sessions[]`, `notes[]`, `next`, `live`.
- `party[]`: personajes, con `story` y `status`.
- `combat`: `list[]`, `round`, `turnId`, `auto`, `log[]`, `over`, `byIA`.
- `maps[]`: `name`, `desc`, `src`, `w`, `h`, `cell`, `ox`, `oy`, `tokens[]`, `fx[]`.
- `ia`: `mode`, `log[]`, `summary`, `sid`.
- `activity[]`, `checks`.

Las preferencias de cada dispositivo van aparte en `localStorage`: motor de IA, voz, dados, explicaciones y pantalla de jugadores. Las imágenes subidas van en IndexedDB.

## Cómo trabajar

1. Editar `mesa-del-master/index.html`.
2. Comprobar la sintaxis del script con `node --check` sobre su contenido.
3. Probar en Chromium con Playwright, sirviendo la carpeta en local y simulando el motor de IA con `page.route`. Los guiones de prueba de sesiones anteriores no están en el repositorio.
4. Publicar: rama `claude/…`, PR, fusionar en `main`. La web se actualiza sola en un minuto.
5. Republicar la copia de Claude con el mismo contenido.

## Decisiones tomadas

- **Nada con derechos de autor en el repositorio.** El repositorio y la web son públicos. Los mapas del pack comprado se cargan desde Drive en cada navegador y no se copian. Las aventuras y manuales no se vuelcan: el usuario pega su texto o elige sus páginas y el resultado se queda en su navegador.
- **Ninguna clave en el código.** Las claves de IA, Google y ElevenLabs las escribe el usuario en la web y se guardan en su navegador.
- **Datos reales, no de muestra.** Los indicadores salen de lo que el usuario registra. La única historia de ejemplo, «La campana hundida», es original y va marcada como ejemplo.
- **Un solo tema, oscuro**, según el diseño «Crónicas» del usuario: Cinzel para títulos, Liter para texto, acento dorado.
- **Las cifras del bestiario son aproximadas** y editables. Conviene contrastarlas con el Manual de Monstruos.

## Límites conocidos

- El combate automático cubre ataques y veintisiete conjuros comunes, con sus estados. Los rasgos de clase cubiertos son los más comunes de cada clase, no todos. Los muros son casillas enteras, no líneas finas, y el ataque de oportunidad solo salta al moverse con el botón del panel. Los espacios de conjuro llegan a nivel 3. Los rasgos de los monstruos son reglas simplificadas del panel, no las del manual. Las salvaciones de los monstruos son una aproximación a partir de su iniciativa y su VD.
- La IA no ve los mapas salvo que el modelo tenga visión; trabaja con la descripción escrita de cada mapa.
- Un modelo pequeño puede escribir mal las marcas o devolver un JSON ilegible. El panel lo avisa y basta con repetir.
- La sincronía entre pestañas solo funciona en el mismo navegador.
- El importador de D&D Beyond se probó con un PDF de prueba, no con uno exportado de verdad.

## Servicios usados en las sesiones

Las claves quedaron guardadas en el entorno de la sesión, no en el repositorio: Kie.ai para generar portadas y retratos con el modelo `seedream/4.5-text-to-image`, y ElevenLabs para probar la voz.

## Ideas pendientes

- Probar con un PDF real de D&D Beyond y ajustar los nombres de campo.
- Vista propia para cada jugador en su móvil.
- Muros finos entre casillas y puertas que se abren.
- Probar la coherencia con un modelo pequeño real: las marcas de misión y de hechos dependen de que el modelo las escriba bien.

## Hitos colados entre los PNJ

- La revisión de coherencia avisa cuando un PNJ es en realidad una tarea o un hito, por ejemplo «Entregar la carta a la familia de Nyx». Ofrece pasarlo a hito de la misión principal, sin duplicar si ya existe, o quitarlo de los PNJ. Con varios, hay un botón para pasarlos todos.
- La corrección automática ya no puede renombrar un PNJ con el texto de una tarea, y tiene una operación propia para marcar un hito como cumplido.
- Al generar una historia o importar material con IA se descartan los PNJ que son tareas, y el prompt pide que en «pnj» solo vayan personas o criaturas con nombre.

## Historia personal y retratos de los personajes

- Al editar un personaje hay un campo «Historia personal y trasfondo». Se guarda al escribir, se ve plegada en la tarjeta y sale en la documentación de personajes. El desplegable que antes se llamaba «Historia» ahora se llama «Campaña en la que juega», para no confundirlos.
- El botón «Retrato con Kie.ai» está también en la tarjeta, sin entrar a editar, y se ve siempre. Sin clave de Kie.ai, lleva al apartado donde se pone. En la versión de claude.ai explica que Kie.ai solo funciona en la web.

## Máster con IA usando créditos de Kie.ai

- Nuevo preajuste «Kie.ai, con tus créditos (Claude, Gemini, GPT)» en el grupo de pago. Al elegirlo copia la clave del generador de imágenes de Kie.ai y pone claude-sonnet-5-5 como modelo.
- El modelo decide el formato: claude-… usa /claude/v1/messages, gpt-… usa /codex/v1/responses y gemini-… usa /<modelo>-openai/v1/chat/completions. Las tres respuestas llegan por streaming.
- «Probar y ver modelos» lista los Claude y GPT que Kie.ai ofrece y añade los Gemini conocidos. Si Kie.ai retira un modelo (código 410) o faltan créditos, sale un aviso claro.
- Kie.ai solo deja pasar las cabeceras Authorization y Content-Type desde el navegador, por eso no se usa el SDK de Anthropic con este proveedor.

## Instalar como app

- La web es una app instalable (PWA): `manifest.webmanifest`, iconos en `img/app/` y `sw.js`.
- `sw.js` guarda una copia para abrir sin conexión. La página se pide siempre primero a la red, así que las actualizaciones llegan solas. Imágenes, sonidos y datos se sirven de la copia y se refrescan en segundo plano. Las llamadas a motores de IA y a Kie.ai no pasan por él.
- La cabecera y el registro del service worker están en `head.html` y `tail.html` del directorio de trabajo; los parches los añaden al generar `index.html`. El artefacto de claude.ai no los lleva.

## App de Mac desde Claude (artefacto instalado)

- El artefacto declara la capacidad `desktop` y pide `full-access` en la etiqueta `claude-artifacts-manifest`. Dentro de claude.ai muestra el botón «Instalar como app de Mac».
- En la app instalada aparece «Quién narra»: Claude de tu cuenta o «Otro motor». Con otro motor, LM Studio, Ollama, Kie.ai, OpenAI, Claude por API y Grok funcionan igual que en la web, y también los retratos con Kie.ai.
- Las peticiones a otros servidores pasan por `curl` en el Mac, con el permiso «Acceso completo». Las cabeceras y las claves van por la entrada estándar, nunca en la línea de comandos. El cuerpo va a un archivo temporal en `~/Library/Caches/CronicasDnD`, que se borra al terminar. Las descargas binarias, como las imágenes, se guardan primero en archivo y luego se leen.
- Sin «Acceso completo» solo funciona Claude de tu cuenta, y el aviso explica cómo cambiarlo.
- El icono del Dock es el d20 de `img/app`, incrustado en la página.

## Buscador, textos para leer y diario de campaña

- **Buscador global** (`#gs`, tecla `/` o Cmd/Ctrl+K): busca en la historia abierta, los personajes y el SRD (`gsBuild`, `gsFind`), con vista previa y salto al apartado.
- **Textos para leer en voz alta**: cada capítulo y cada lugar guardan un texto (`read`) que se edita en `#ra-dlg`, se lee con la voz configurada y se puede enseñar a los jugadores. La barra de mesa muestra el del capítulo en curso.
- **Diario de campaña** (pestaña `#diario`, `djPagesOf`): un libro con lo que la mesa ya sabe. Las sesiones y las misiones entran salvo que se quiten (`diary.hide`); los PNJ y los lugares, solo si se marcan (`diary.show`). Nunca salen `secret`, `wants`, las notas del máster ni los capítulos pendientes. Admite páginas propias (`diary.pages`).

## Sitio de jugadores

- **Qué es**: una página para el grupo, desde el dispositivo de cada jugador, con una invitación que se abre como un sobre, la respuesta a la sesión (voy, quizá, no puedo), el diario de campaña y un chat.
- **Por qué necesita servidor**: la web guarda todo en el navegador del máster, así que no puede compartir nada con otros móviles. El servidor es una función de Cloudflare Pages con una base D1; GitHub Pages solo sirve ficheros y no vale para esto. Está desplegado en https://app.cronicasdnd.com y se actualiza solo al fusionar en `main`; el detalle (proyecto, base D1, DNS en Hostinger y la clave de alta pendiente) está en `servidor/LEEME.md`.
- **Lado del máster** (pestaña `#sitio`, funciones `sj*`): crea la mesa, edita la invitación (`s.invite`), publica (`psSnap` reutiliza `djPagesOf`, así que hereda el filtro de secretos), ve quién ha entrado, modera el chat y cierra el sitio. Nada llega a los jugadores hasta que se pulsa «Publicar cambios».
- **Lado del jugador** (`?m=<código>`, funciones `ps*`): la página tapa el resto de la app (`body.ps-on`). No hay cuentas: al entrar, el navegador guarda una clave propia en `localStorage` (`-ps-<código>`).
- **Claves**: la del máster se guarda solo en su navegador (`-sitio`) y se puede copiar para usarla en otro. En la base solo hay resúmenes SHA-256. Quien tenga el enlace puede entrar como jugador; el máster puede sacar a cualquiera.
- **Lo que llega del servidor no es de fiar**: `psSafe()` solo deja pasar unas pocas etiquetas, clases del diario e imágenes de `img/`; los mensajes del chat se pintan siempre con `esc()`.
- **Chat**: consulta cada cinco segundos con la pestaña visible (`chPoll`). No es instantáneo ni avisa con la página cerrada.
- **Límites del servidor** (`LIM` en la función): 12 jugadores por mesa y 5 altas por minuto, 600 caracteres por mensaje, 12 mensajes por minuto y autor y 60 por mesa, 500 mensajes guardados, 300 KB publicados. Una mesa creada y nunca publicada se borra a los 30 días. Nadie puede llamarse «Máster».
- **Dentro de Claude** la pestaña explica que solo funciona en la web: la página de Claude no puede hablar con un servidor externo.
- **Cuenta del máster** (dic-2026): tarjeta `#cu-card` en la pestaña del sitio, módulo `cu*` en `index.html`. Reutiliza el guardado que ya existía para Claude: fuera de Claude, `ref` pasa a ser `cuRef`, que sube `{panel:S, mesas:psCfg.mesas}` a `PUT api/panel` con número de versión. La sesión vive en `localStorage` (`mesa-master-v1-cuenta`: usuario, token, versión y `rev` del último guardado). `cuSync` compara al entrar, al abrir y al volver a la página; si las dos copias han cambiado, pregunta con cuál quedarse y no mezcla. Registro, recuperación y límites, en `servidor/LEEME.md`.
- **Tablero en vivo** (dic-2026): tarjeta «Tablero en vivo» de la pestaña del sitio, módulo `tb*`. La app del máster manda: cada 2,5 s con la pestaña visible, `tbTick` publica lo que los jugadores pueden ver del mapa abierto (`tbState`: sin figuras ocultas ni las que tapa la niebla) en `PUT mesas/:id/tablero`, recoge lo que piden los jugadores (`tablero/jugadas`: mover su ficha o dibujar, cada cosa con su permiso), lo aplica con `tbPlays` y lo borra de la cola. Los ajustes viven en `psCfg.mesas[historia].tab` (`on`, `mv`, `dr`). Un jugador solo mueve la ficha cuyo nombre coincide con el personaje que eligió al entrar. La niebla es un velo sobre la imagen completa del mapa, que sí viaja al móvil: tapa, pero no protege de quien inspeccione la página. Con la pestaña del máster en segundo plano el tablero no se actualiza.
- **Dados en el chat**: `/roll 2d6+3` (también `/r`, `/tira`, `/tirar`) los tira el servidor (`tirar` en la función), no el navegador, así que nadie puede inventarse el resultado. `/secreta` es solo para el máster y los jugadores no la reciben. Los mensajes que empiezan por «🎲 » están reservados al servidor.
- **Vista 3D y figuras** (dic-2026): botón «Ver en 3D» en el mapa del máster y en el tablero del jugador. El código vive fuera de `index.html`, en dos módulos que se cargan solo al abrir la vista: `vista3d.js` (escena con three.js 0.160, que llega de jsDelivr por el `importmap` de la cabecera; sin conexión no hay 3D) y `figura3d.js` (lee `.stl`, reduce la malla y la empaqueta; sin dependencias, con pruebas en `servidor/figura3d.test.mjs`). La vista recibe el mismo estado que el tablero plano, así que no hay una segunda fuente de verdad: una casilla es una unidad, se toca una figura y después la casilla de destino. Si se cambia cualquiera de los dos módulos hay que subir el `?v=` con que se cargan, porque `sw.js` los guarda.
- **Relieve del mapa** (dic-2026): la vista 3D levanta el mapa a partir de su propia imagen. `relieve3d.js` (sin dependencias, pruebas en `servidor/relieve3d.test.mjs`) reduce la imagen a una rejilla de hasta 320 muestras por lado y deduce la altura de la luminosidad: por defecto sube lo oscuro, que en una mazmorra suele ser el muro, y «Lo claro es lo alto» lo invierte. No hay medición de profundidad: es una lectura de claros y oscuros, así que un mapa de exterior con sombras o un río oscuro puede salir al revés y se corrige con ese ajuste o bajando el nivel a «Plano». El ajuste vive en cada mapa (`m.r3`: nivel 0-3, inversión y si los jugadores ven los bloques) y viaja en el estado del tablero (`rl`). Los muros y coberturas que el máster marca con las herramientas de terreno se levantan como bloques (`wl`); a los jugadores solo les llegan si el máster marca la casilla, y nunca los de casillas tapadas por la niebla. Una imagen servida desde otro sitio sin permiso de lectura (CORS) se queda plana. Las figuras se apoyan sobre el terreno.
- **Figura desde imagen, con Meshy** (dic-2026): botón «Crear desde imagen» en la barra de la figura, visible solo si el servidor tiene el secreto `CLAVE_MESHY`. La imagen se reduce a 1.024 px, pasa por `POST mesas/:id/meshy` (hace falta una mesa creada) y el navegador pregunta el avance cada 5 s hasta descargar el resultado por `meshy/:tarea/archivo`; después sigue el mismo camino que una figura importada. Se pide sin textura, porque la figura se pinta de un solo tono. Cada figura gasta créditos de la cuenta de Meshy del máster.
- **Importar figuras**: en la barra de la figura seleccionada, «Importar .stl o .glb». Sirve para lo que se descarga de Hero Forge (su `.stl` es de pago y no hay API pública con la que conectar) o de Meshy (imagen a modelo 3D, exportado a `.stl` o `.glb`). El archivo se reduce en el navegador a 40.000 triángulos como mucho por agrupación de vértices, se guarda en IndexedDB (`m3:<id>`) y la lista queda en `S.models`. La asignación (`S.fig3`) va por personaje o por tipo de criatura, no por ficha: todos los «Goblin» comparten figura y recolocar al grupo no la pierde. Las figuras que salen en un tablero publicado se suben solas a `mesas/:id/modelos` (16 por mesa, 900.000 caracteres cada una). Se pierden el color y las texturas: la figura se pinta de un solo tono. La licencia de cada figura es cosa de quien la sube; la de Hero Forge es de uso personal y conviene leerla antes de repartir la malla entre los jugadores.
- **Probar sin Cloudflare**: `node mesa-del-master/servidor/local.mjs` sirve la página y la API con SQLite en memoria. Pruebas: `node --test mesa-del-master/servidor/api.test.mjs mesa-del-master/servidor/figura3d.test.mjs mesa-del-master/servidor/relieve3d.test.mjs`.
- **Sin hacer**: voz entre jugadores (necesita un servicio externo), relieve medido de verdad (con un modelo de profundidad o con la malla que devuelva un servicio externo), retratos propios en el sitio (viven en IndexedDB del máster y no se publican), avisos con la página cerrada y que cada jugador edite su ficha.
