# Optimización de Crónicas D&D

Empezado el 26-dic-2026. Rama `claude/rapido`, un commit por mejora. Encargo: que vaya mucho más rápido y haga exactamente lo mismo. Lo usa solo el máster, sobre todo en el ordenador, así que no hay analítica: mandan estas medidas.

## Cómo se mide

Un Chrome sin ventana contra un servidor local, con un panel inventado que tiene las proporciones del real: 3 historias, 12 personajes, 46 mapas, 48 miniaturas y 137 imágenes en el almacén del navegador. Tres pasadas y vale la del medio. Lo de producción son solo lecturas públicas.

## Lista, por tiempo multiplicado por las veces que pasa

| N.º | Qué | Cuándo pasa | Hoy | Estado |
|---|---|---|---|---|
| 1 | Cada imagen que sale del almacén repinta la app entera: decenas de repintados seguidos | Al abrir y al cambiar de historia | 904 ms de bloqueo al abrir | hecho y medido |
| 2 | La página principal llega sin marca de versión y se descarga entera | En cada apertura | 500 KB; 0,18-0,24 s con esta conexión | hecho y revisado: 0 KB si no ha cambiado |
| 3 | `draw()` pinta todas las pestañas, también las ocultas | En cada clic y cada cambio | 37-49 ms por acción | hecho y medido: solo se pinta al momento la pestaña que se ve |
| 4 | El sondeo del chat hace 10 consultas a la base de datos en fila | Cada 5 s, por pantalla abierta | 10 viajes; 111 ms si cada uno cuesta 10 | hecho y revisado |
| 5 | El resto de funciones del servidor encadenan de 2 a 4 consultas | Cada 2,5-8 s con la mesa abierta | 23-50 ms si cada una cuesta 10 | hecho y revisado |
| 6 | La página del jugador se repinta con cada sondeo | Cada 2,5-8 s | por medir | los sondeos ya eran baratos (57-134 ms por minuto) y no se tocan; se adelanta la apertura |
| 7 | Mapas de hasta 9 MB que se decodifican enteros | Al abrir el mapa | por medir | el mapa normal ya iba bien; arreglados el mapa completo con niebla y las figuras de «Personajes» |
| 8 | Escenas, dados y figuras 3D | Al abrirlas | por medir | abrir el 3D para la página la mitad de tiempo; la primera vez sigue lenta por la gráfica |
| 9 | Cada cambio vuelve a escribir y a subir los 858 KB del panel | En cada cambio | Convertirlo a texto, 0,2 ms; escribirlo, 0,7 ms; copiarlo antes de subirlo, 0,3 ms. La subida (1.015 KB en el banco) va por detrás y no bloquea | no compensa: nadie lo notaría, y subir solo lo cambiado obligaría a tocar cómo se guarda en la cuenta |
| 10 | 84 módulos de JavaScript sueltos | Primera visita; luego salen de la copia local | 300 KB comprimidos | hecho lo que compensa: ya no se comprueban en cada visita (de 94 peticiones a 6). Cargarlos bajo demanda ahorraría 3 ms |
| 11 | Tests | Al desarrollar | 1.130 en 7,9 s | no compensa |

## Resultados

Tres pasadas de cada versión, alternadas y sin nada más en marcha; vale la del medio. Con cuenta y todo junto.

| Qué | Antes | Ahora | ¿Se nota? |
|---|---|---|---|
| Página bloqueada al abrir, ordenador | 876 ms | 9 ms | sí |
| Peor parón al abrir, ordenador | 901 ms | 59 ms | sí |
| Página bloqueada al abrir, móvil emulado | 4.261 ms | 205 ms | sí |
| Abrir otra pestaña, ordenador (hasta pintarse) | 39-47 ms | 17-30 ms | no |
| Abrir otra pestaña, móvil emulado | 72-100 ms | 18-44 ms | a veces |
| Abrir Historia, ordenador | 38 ms | 42 ms | no, queda igual |

Sin el cambio de las pestañas ocultas, el bloqueo al abrir en el móvil emulado sería de 340 ms y las pestañas seguirían como antes: por eso se queda.

Servidor, con 10 ms simulados por viaje a la base (lo que tarda de verdad cada viaje en Cloudflare no está medido):

| Qué | Antes | Después |
|---|---|---|
| Sondeo del chat, jugador | 10 viajes, 112 ms | 2 viajes, 22 ms |
| Sondeo del chat, máster | 8 viajes, 88 ms | 2 viajes, 23 ms |
| Escribir en el chat | 7 viajes, 78 ms | 3 viajes, 34 ms |
| Mover ficha | 8 viajes | 4 viajes |
| Pedir el panel, versión nueva | 4 viajes, 47 ms | 1 viaje, 14 ms |
| Guardar el panel | 4 viajes, 49 ms | 2 viajes, 26 ms |

Página del jugador, móvil emulado con red lenta (100 ms de latencia y 1.250 kB/s):

| Qué | Antes | Después | ¿Se nota? |
|---|---|---|---|
| El chat, primera visita | 1.694 ms | 1.430 ms | a veces |
| El chat, con la página ya guardada | 1.008 ms | 555 ms | a veces |

Mapa y figuras (medido en su zona):

| Qué | Antes | Después | ¿Se nota? |
|---|---|---|---|
| Abrir «Personajes» con 12 figuras | 491-601 ms | 40-56 ms | sí |
| Mapa completo o pantalla de mesa, con niebla | 11-22 ms | 1-1,4 ms | a veces |
| Abrir el mapa en 3D | 125-148 ms | 56-74 ms | a veces |

## Descartado

- Guardar la portada y los retratos en el navegador del jugador (rama `claude/rapido-z5`, 461a205). Ahorra unos 400 KB por entrada, pero solo desde la tercera visita, y puede enseñar un rato la portada anterior después de cambiarla.

## Para el máster

- Mirar en Cloudflare el plan y las filas leídas al día. El chat ya no recuenta los mensajes en cada pregunta (26-dic-2026, tabla `chat_cuentas`): con 500 mensajes, medido en un D1 local, cada pregunta de un jugador pasa de 515 filas leídas a 16. Con cinco pantallas abiertas son unas 58.000 filas por hora en vez de 1,85 millones.
