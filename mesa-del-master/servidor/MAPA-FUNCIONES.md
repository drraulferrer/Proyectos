# Mapa de funciones: cuatro pantallas para tres personas

Inventario hecho el 13 de diciembre de 2026 sobre `index.html` de `main` (commit 328f4ff). Hay 11 secciones y 224 botones. Este mapa asigna cada bloque a una de cuatro pantallas. Se mueve de sitio lo que ya existe; no se quita ninguna función.

| Pantalla | Quién la usa | Dónde |
|---|---|---|
| **Crear** | el máster que prepara | portátil, entre sesiones |
| **Dirigir** | el máster que juega | portátil, durante la partida (`#mesa`, después `/jugar`) |
| **Mesa** | todo el grupo | segunda ventana: en la tele como segundo monitor o compartida en la videollamada |
| **Jugador** | cada jugador | su móvil (el sitio de jugadores que ya existe) |

En la partida presencial, Dirigir va en el portátil, Mesa en la tele y el móvil es opcional. En la partida a distancia, Dirigir va en el portátil, Mesa se comparte por videollamada y el móvil del jugador es imprescindible para tirar y mover su ficha.

## Mesa (segunda ventana)

Hoy, "Pantalla de jugadores" abre `#jugadores`: la aplicación entera con el menú y la clase `players`, que oculta lo marcado `.dm`. En la tele se ve el menú lateral, el panel y los botones de una aplicación que nadie puede tocar.

**Pasa a ser:** una vista sin menú, a pantalla completa y sin controles, que solo muestra:

- el mapa activo con las fichas, la niebla y la luz como las ven los jugadores;
- lo enseñado (`S.show`: carta, retrato de PNJ, criatura, objeto o imagen) encima del mapa, hasta que el máster lo retire desde Dirigir;
- durante un combate, una franja con el orden de iniciativa y de quién es el turno, sin PG de los monstruos;
- el título de la historia y del capítulo en curso, en pequeño;
- un aviso para ponerse a pantalla completa, porque los navegadores exigen un gesto en esa ventana.

**Desaparece:** el interruptor "Pantalla de jugadores" que convertía tu propia ventana en la de los jugadores. Se sustituye por "Abrir la pantalla de mesa", que siempre abre la segunda ventana. Si el navegador bloquea la ventana emergente, se explica cómo permitirla en lugar de convertir la tuya.

## Dirigir (`#mesa`, después `/jugar`)

Hoy, "Mesa de juego" (`#mesa`) ya junta el mapa, la narración o el combate y una barra con Sesión 0, Jugar y Cerrar. Es la base de esta pantalla.

**Barra superior:** historia y capítulo en curso, tiempo de sesión, "Abrir la pantalla de mesa", "Enseñar", Buscar (`/`), Dados, Ambiente (con «Más sonidos») y Terminar la sesión. Encima, con la pantalla de mesa abierta, una franja dice qué ven los jugadores y permite dejarla en negro. Al lado del mapa, un panel con sus pestañas encima: «Narración», «Combate», «En la mesa» o «Sonido».

**Centro:** el mapa, con «Mover» y «Regla» a la vista y el resto en cinco grupos que se abren de uno en uno: Niebla, Efectos, Terreno, Figuras y Mapa.

| Bloque | Viene de | Se queda en Dirigir | Se va a Crear |
|---|---|---|---|
| Herramientas de partida del mapa | Mapa | Mover, Regla, Círculo, Cono, Línea, Cubo, Terreno difícil, Cobertura, Muro, Borrar terreno, Destapar o Tapar con el dedo, Destapar o Tapar todo, Vista de los personajes, Qué se ilumina, zoom, Centrar, Pantalla completa, Ver en 3D | |
| Figuras en el mapa | Mapa | Colocar al grupo y al combate, Colocar a los PNJ del capítulo, Quitar del mapa, Abrir el cofre | Importar .stl o .glb, Crear desde imagen, Girar, Poner de pie, Borrar figura, Añadir figura suelta |
| Escenario 3D | Mapa | Navegar | Crear escenario, Editar y todos sus pinceles, Biblioteca, Luz y niebla, Exportar e Importar |
| Ajustes del mapa y Drive | Mapa | | Nuevo mapa, Imagen y cuadrícula, Explorar mi carpeta de Drive, Describir el mapa con la IA, Eliminar este mapa |
| Cambiar de escena | Mesa de juego | el selector de lugares; el panel reúne su texto, su gente y su combate, que se empieza desde ahí | Preparar el combate de cada lugar |

**Panel izquierdo, con dos pestañas:**

| Bloque | Viene de | Se queda en Dirigir | Se va a otra pantalla |
|---|---|---|---|
| Narración | Máster IA | Copiloto, Narrador y Autónomo; Describe el lugar, Improvisa un PNJ, ¿Qué hace el monstruo?, Complica la escena; Quién actúa y Enviar; Empezar la aventura; Repetir la última lectura; Mapa para esta escena; En episodios anteriores; Dar contexto; Tiradas; Descubrir lo oculto; ¿Qué podemos hacer?; Decidir; Usar lo último de la mesa; Aceptar, Otra versión, Descartar; Leer en voz alta | Motor de IA, Kie.ai y Voz de lectura van a Crear › Ajustes. Resumir la historia antigua y Borrar la historia van a Crear › Historia |
| Combate | Combate | todo el combate: Manual o Automático, Siguiente turno, iniciativa de monstruos, Meter al grupo, Terminar combate, turnos con sus pestañas, Añadir criatura (del bestiario o pegada) | Generar imagen y Generar con Kie.ai de una criatura van a Crear › Historia › Criaturas |

**Panel derecho, plegable:** el grupo en mesa con PG, estados, Descanso corto y Descanso largo, los PNJ del capítulo con su botón "Enseñar", las misiones abiertas y las notas rápidas de la sesión.

**Reglas:** salen del menú durante la partida y se consultan con el buscador (`/`), que ya busca en el glosario.

**Al terminar:** "Terminar y registrar la sesión" queda aquí, y el resumen entra en el Diario de Crear.

## Crear (dominio principal)

**Menú:** Inicio, Historias, Personajes, Mapas, Reglas y manuales, Sitio de jugadores, Ajustes. Encima, un botón fijo: "Jugar" (abre Dirigir).

| Sección | Qué contiene | Viene de |
|---|---|---|
| **Inicio** | Seguir preparando (la historia en curso y lo que le falta), Jugar, la próxima sesión, actividad reciente | Panel, sin la copia de seguridad |
| **Historias** | lista, + Nueva historia, Generar con IA, Mundo | Historias |
| **Historia** | ver el detalle en la tabla siguiente | Historia y Diario |
| **Personajes** | fichas, asistente, Importar de D&D Beyond, banderas, retratos, figuras 3D | Personajes, sin los descansos |
| **Mapas** | Nuevo mapa y tres pasos: Imagen y cuadrícula (con Drive y la descripción), Muros y terreno, Figuras; editor del escenario 3D | Mapa, sin medir, áreas de efecto, rumbo ni niebla, que están en Jugar |
| **Reglas y manuales** | glosario, listados, manuales aceptados | Reglas |
| **Sitio de jugadores** | crear el sitio de la historia, enlaces de invitación, mensaje, Publicar cambios, cerrar el sitio | Sitio de jugadores, sin la cuenta |
| **Ajustes** | Cuenta (usuario, contraseña, recuperación, claves en la cuenta, borrar), Motor de IA, Kie.ai, Voz de lectura, Explicaciones, Modo +18, Copia de seguridad | Sitio de jugadores, Máster IA, Panel y barra lateral |

**Historia, ordenada para preparar.** Arriba hay un menú fijo con ocho entradas, que no cambia de sitio y cuenta lo que hay en cada lista. En el móvil se desliza. Las entradas y lo que lleva cada una están en `historia-nav.js`.

| Entrada | Qué contiene |
|---|---|
| Resumen | Preparación: los cinco pasos (De qué va, Personajes, Capítulos, Lugares, Sesión 0), con el siguiente destacado; Por revisar, con los primeros avisos de la revisión; Esta historia: Libros, Nivel, Próxima sesión y Videollamada; Progreso, cuando hay sesiones |
| Resumen, Datos de la historia | Editar historia (título, sistema, nivel, portada, próxima sesión, descripción), Crear capítulos, PNJ y misiones desde un texto |
| Resumen, Sesión 0 | introducción (Escribirla con la IA, Editar, Leer en voz alta), Qué puede ocultar el máster, Límites de la mesa, banderas de quien juega |
| Resumen, Revisión | Coherencia de la historia, Revisión con IA, criaturas en la historia, Libro de hechos |
| Capítulos | uno abierto cada vez, con su texto, su mapa, sus lugares, PNJ, criaturas, objetos y misiones, e Ideas con las banderas |
| Lugares | una línea por lugar, con "Falta el mapa" o "Con mapa"; al abrirla, el texto para leer, Generar mapa, el mapa asignado y Quitar lugar. Una abierta cada vez |
| PNJ | una línea por PNJ, con papel, capítulo y actitud; al abrirla, lo que quiere, su secreto, Editar, Enseñar a los jugadores, la actitud, el capítulo, las imágenes y Quitar PNJ. Una abierta cada vez |
| Criaturas, Objetos | una línea por ficha, con CA, PG y VD o con el tipo y la rareza; el resto, al abrirla. Objetos lleva el catálogo y, debajo, el botín. Un solo botón "Añadir" por lista |
| Misiones | la lista completa, con sus hitos, y debajo los objetivos personales con su estado y sus pistas (solo máster) |
| Diario | Sesiones registradas, Registrar sesión, Notas del DM |
| Más | Documentación de la historia, Eliminar historia |

## Jugador (móvil)

No cambia en estos pasos: su ficha, Tirar, Dados sueltos, el chat, Quién viene, El grupo, mover su ficha en el tablero y Enviar tu personaje al máster. Para más adelante quedan sus banderas y, si interesa, ver la Mesa en el móvil sin compartir pantalla, lo que exige que la Mesa pase por el servidor.

## Orden de trabajo

1. **Mesa.** Una ventana limpia y "Abrir la pantalla de mesa" en lugar del interruptor. No toca el servidor.
2. **Dirigir.** `#mesa` se convierte en la pantalla de juego, con la barra, los dos paneles y lo que se queda según las tablas; el menú de Crear deja de mostrar Combate, Mapa, Máster IA y Reglas como secciones. `/jugar` como dirección propia llega cuando lo anterior funcione.
3. **Crear.** Menú nuevo, Ajustes con todo lo de configuración, Inicio sin la copia y la Historia en los apartados de la tabla.

**Misma barra en toda la web.** Cada sección lleva arriba una barra fija con el título, un solo botón principal y, debajo, su menú en texto subrayado. Los paneles plegados que se amontonaban sobre el contenido son ahora páginas de ese menú. Qué páginas tiene cada sección está en `secciones.js`:

- Historias: Historias, Mundo. "Nueva historia" pregunta si en blanco o con IA.
- Personajes: Personajes, Descansos, Repartir entre historias. "Añadir personaje" pregunta si a mano, con ayuda o desde D&D Beyond.
- Sitio de jugadores: Enlaces, Invitación, Jugadores, Tablero, Chat, Clave y cierre.
- Ajustes: Cuenta, IA y voz, Libros, Copia de seguridad, Contenido.

## Estado

- **Paso 1, Mesa:** hecho. Ventana limpia con mapa, rótulo, franja de turnos, portada y lo enseñado.
- **Paso 2, Dirigir:** hecho dentro de `#mesa`, y se abre también con `/jugar`. Menú de juego con "Volver a preparar", "En la mesa" con grupo, PNJ del capítulo, misiones y notas, y la edición de mapas en "Mapas".
- **Paso 3, Crear:** hecho en parte. El menú empieza por "Jugar" e "Inicio", y la historia se reparte en Resumen, Capítulos, Lugares, PNJ, Criaturas, Objetos, Misiones y Diario, con el menú fijo arriba. Ajustes ya reunía la cuenta, la IA, la voz, la copia y el modo +18.
- **Escenas:** hecho. Cada capítulo muestra sus PNJ (los asignados y los que nombra su texto), sus criaturas y sus objetos (los que nombra su texto, o cuyo sitio nombra el capítulo), sus lugares (los que nombra o comparten su mapa) y sus misiones abiertas (las que nombra o encarga su gente), con "Enseñar" en PNJ y criaturas. Se deduce del texto: no hay campos nuevos.
- **Tablero:** el mapa va encajado y fijo; "Mover el mapa" lo suelta para acercar, alejar o desplazar. En "Ajustes de este mapa" cada mapa elige cuadrados o hexágonos y el grosor de la cuadrícula (`cuadricula.js`). La vista 3D solo trabaja con cuadrados.
- **Menú cerrado:** "Explicaciones" está en Ajustes › Contenido; resumir y borrar lo narrado con la IA, en el Diario de la historia; `/jugar` abre la mesa de juego (`_redirects`).

## Lo que queda abierto

- La ventana Mesa se sincroniza a través del navegador, así que tiene que abrirse en el mismo ordenador que Dirigir. Cubre la tele y la videollamada; no cubre que cada jugador la vea en su propio navegador.
- Las figuras 3D y el escenario editable reparten botones entre Dirigir y Crear. Si en la partida hace falta improvisar una figura, se abre Crear en otra pestaña; está por ver si eso molesta en la mesa.
- Mover las reglas al buscador supone que el buscador las encuentra bien. Hay que probarlo con consultas reales antes de quitar la sección del menú de juego.
