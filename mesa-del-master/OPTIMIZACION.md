# Optimización de Crónicas D&D

Empezado el 26-dic-2026. Rama `claude/rapido`, un commit por mejora. Encargo: que vaya mucho más rápido y haga exactamente lo mismo. Lo usa solo el máster, sobre todo en el ordenador, así que no hay analítica: mandan estas medidas.

## Cómo se mide

Un Chrome sin ventana contra un servidor local, con un panel inventado que tiene las proporciones del real: 3 historias, 12 personajes, 46 mapas, 48 miniaturas y 137 imágenes en el almacén del navegador. Tres pasadas y vale la del medio. Lo de producción son solo lecturas públicas.

## Lista, por tiempo multiplicado por las veces que pasa

| N.º | Qué | Cuándo pasa | Hoy | Estado |
|---|---|---|---|---|
| 1 | Cada imagen que sale del almacén repinta la app entera: decenas de repintados seguidos | Al abrir y al cambiar de historia | 904 ms de bloqueo al abrir | en curso |
| 2 | La página principal llega sin marca de versión y se descarga entera | En cada apertura | 500 KB; 0,18-0,24 s con esta conexión | en curso |
| 3 | `draw()` pinta todas las pestañas, también las ocultas | En cada clic y cada cambio | 37-49 ms por acción | en curso |
| 4 | El sondeo del chat hace 10 consultas a la base de datos en fila | Cada 5 s, por pantalla abierta | 10 viajes; 111 ms si cada uno cuesta 10 | en curso |
| 5 | El resto de funciones del servidor encadenan de 2 a 4 consultas | Cada 2,5-8 s con la mesa abierta | 23-50 ms si cada una cuesta 10 | en curso |
| 6 | La página del jugador se repinta con cada sondeo | Cada 2,5-8 s | por medir | en curso |
| 7 | Mapas de hasta 9 MB que se decodifican enteros | Al abrir el mapa | por medir | en curso |
| 8 | Escenas, dados y figuras 3D | Al abrirlas | por medir | en curso |
| 9 | Cada cambio vuelve a escribir y a subir los 858 KB del panel | En cada cambio | Convertirlo a texto, 0,2 ms; escribirlo, 0,7 ms; copiarlo antes de subirlo, 0,3 ms. La subida (1.015 KB en el banco) va por detrás y no bloquea | no compensa: nadie lo notaría, y subir solo lo cambiado obligaría a tocar cómo se guarda en la cuenta |
| 10 | 84 módulos de JavaScript sueltos | Primera visita; luego salen de la copia local | 300 KB comprimidos | pendiente |
| 11 | Tests | Al desarrollar | 1.130 en 7,9 s | no compensa |

## Resultados

Pendiente.
