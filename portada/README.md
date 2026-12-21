# Portada de cronicasdnd.com

Página de entrada a la app de Crónicas (que vive en `../mesa-del-master/` y se sirve en
`app.cronicasdnd.com`). Es un sitio estático aparte, sin servidor ni base de datos.

Tiene tres partes:

- **Dos puertas.** "Soy máster" abre la app; "Me han invitado" acepta el enlace de la invitación o el
  código de 12 caracteres de la mesa y lleva al sobre del jugador. Solo acepta enlaces de los dominios de
  la app (`entrada.js`, lista `HOSTS`), para no redirigir a ninguna otra web.
- **Una escena que se juega.** Se tira un d20 con los dados 3D de la app y el resultado abre el mapa con
  niebla, un combate contra un goblin o la ficha del móvil. Son guiones fijos: no llaman a ningún motor de
  IA ni al servidor, así que no gastan créditos.
- **Una noche de juego**, en cinco pasos con imagen.

## Ficheros

| Fichero | Qué hace |
|---|---|
| `index.html`, `portada.css` | La página y su estilo (colores y fuentes de la app) |
| `portada.js` | Puerta del invitado, tirada y las tres escenas |
| `entrada.js` | Lo que se prueba en Node: leer el código, montar el enlace, elegir escena, resolver un ataque |
| `dados3d.js`, `dados-calc.js` | Copia de los de `mesa-del-master/`; si cambian allí, se vuelven a copiar |
| `fuentes/` | Copia de las fuentes de la app (Solbera, CC BY-SA 4.0; Caveat, OFL 1.1) |
| `img/` | `portada`, `mesa`, `movil` y `diario` generadas con Kie (nano-banana-2) para esta página; el resto, de la app |

## Pruebas

```bash
node --test portada/pruebas/*.test.mjs
```

En local: `python3 -m http.server 8795` dentro de esta carpeta y abrir `http://127.0.0.1:8795/`.

## Publicación

Va como un segundo proyecto de Cloudflare Pages conectado a este repositorio, con `portada` como
directorio raíz y sin orden de compilación. Después, en el panel de Cloudflare, se añaden
`cronicasdnd.com` y `www.cronicasdnd.com` como dominios de ese proyecto y se quita la regla que hoy los
redirige a `app.cronicasdnd.com`. La app no cambia.
