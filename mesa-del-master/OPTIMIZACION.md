# Optimización de Crónicas D&D

Empezado el 26-dic-2026. Rama `claude/rapido`, un commit por mejora. Encargo: que vaya mucho más rápido y haga exactamente lo mismo. Lo usa solo el máster, sobre todo en el ordenador, así que no hay analítica: mandan estas medidas.

## Cómo se mide

Un Chrome sin ventana contra un servidor local, con un panel inventado que tiene las proporciones del real: 3 historias, 12 personajes, 46 mapas, 48 miniaturas y 137 imágenes en el almacén del navegador. Tres pasadas y vale la del medio. Lo de producción son solo lecturas públicas.

## Lista, por tiempo multiplicado por las veces que pasa

| N.º | Qué | Cuándo pasa | Hoy | Estado |
|---|---|---|---|---|
| 1 | Cada imagen que sale del almacén repinta la app entera: decenas de repintados seguidos | Al abrir y al cambiar de historia | 904 ms de bloqueo al abrir | hecho: de 64 repintados al abrir a 2; falta la medida buena |
| 2 | La página principal llega sin marca de versión y se descarga entera | En cada apertura | 500 KB; 0,18-0,24 s con esta conexión | hecho, en revisión: 0 KB si no ha cambiado |
| 3 | `draw()` pinta todas las pestañas, también las ocultas | En cada clic y cada cambio | 37-49 ms por acción | en curso |
| 4 | El sondeo del chat hace 10 consultas a la base de datos en fila | Cada 5 s, por pantalla abierta | 10 viajes; 111 ms si cada uno cuesta 10 | hecho, falta la revisión |
| 5 | El resto de funciones del servidor encadenan de 2 a 4 consultas | Cada 2,5-8 s con la mesa abierta | 23-50 ms si cada una cuesta 10 | hecho, falta la revisión |
| 6 | La página del jugador se repinta con cada sondeo | Cada 2,5-8 s | por medir | en curso |
| 7 | Mapas de hasta 9 MB que se decodifican enteros | Al abrir el mapa | por medir | en curso |
| 8 | Escenas, dados y figuras 3D | Al abrirlas | por medir | en curso |
| 9 | Cada cambio vuelve a escribir y a subir los 858 KB del panel | En cada cambio | Convertirlo a texto, 0,2 ms; escribirlo, 0,7 ms; copiarlo antes de subirlo, 0,3 ms. La subida (1.015 KB en el banco) va por detrás y no bloquea | no compensa: nadie lo notaría, y subir solo lo cambiado obligaría a tocar cómo se guarda en la cuenta |
| 10 | 84 módulos de JavaScript sueltos | Primera visita; luego salen de la copia local | 300 KB comprimidos | hecho lo que compensa: ya no se comprueban en cada visita (de 94 peticiones a 6). Cargarlos bajo demanda ahorraría 3 ms |
| 11 | Tests | Al desarrollar | 1.130 en 7,9 s | no compensa |

## Resultados

Servidor, con 10 ms simulados por viaje a la base (lo que tarda de verdad cada viaje en Cloudflare no está medido):

| Qué | Antes | Después |
|---|---|---|
| Sondeo del chat, jugador | 10 viajes, 112 ms | 2 viajes, 22 ms |
| Sondeo del chat, máster | 8 viajes, 88 ms | 2 viajes, 23 ms |
| Escribir en el chat | 7 viajes, 78 ms | 3 viajes, 34 ms |
| Mover ficha | 8 viajes | 4 viajes |
| Pedir el panel, versión nueva | 4 viajes, 47 ms | 1 viaje, 14 ms |
| Guardar el panel | 4 viajes, 49 ms | 2 viajes, 26 ms |

## Para el máster

- Mirar en Cloudflare el plan y las filas leídas al día: cada sondeo del chat recuenta todos los mensajes de la mesa (hasta 500). Ya pasaba antes.
