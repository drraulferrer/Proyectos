# Portada de cronicasdnd.com

Página de entrada a la app de Crónicas. Vive dentro de la app y usa sus dados 3D (`../dados3d.js`) y sus
fuentes (`../fuentes/`), pero no comparte nada más: no tiene servidor ni base de datos.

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
| `img/` | `portada`, `mesa`, `movil` y `diario` generadas con Kie (nano-banana-2) para esta página; el resto, de la app |
| `img/portada.mp4` | La foto de cabecera en movimiento: cinco segundos en bucle, sin sonido (844 KB, 1600×892) |

## La cabecera en movimiento

El fondo de la cabecera sigue siendo `img/portada.jpg`. Encima va `img/portada.mp4`, la misma foto con la
vela temblando y el mapa de la tableta brillando, con el mismo encuadre para que aparezca sin salto.
`portada.js` solo pide el vídeo si `cabeceraViva()` dice que sí: no lo pide con "reducir movimiento", con
el ahorro de datos del navegador activado ni si el navegador no reproduce MP4. Se enseña cuando ya se está
reproduciendo y se para al salir de la vista.

Se hizo en Kie.ai con `kling-4.5-preview/image-to-video` (la foto como primera y última imagen, cámara
fija, borrador de 6 s) y `kling-4.5-preview/draft-to-video` para pasarlo a 1080p; después se fundió el
último segundo con el primero y se recomprimió en H.264 sin sonido y con calidad constante.

## Pruebas

```bash
node --test servidor/portada.test.mjs   (desde mesa-del-master/)
```

En local: `node servidor/local.mjs 8791` desde `mesa-del-master/` y abrir `http://127.0.0.1:8791/portada/`.

## Publicación

Se publica con la app, en el mismo proyecto de Cloudflare Pages (`cronicas`). `functions/_middleware.js`
sirve esta carpeta en la raíz de `www.cronicasdnd.com` (y de `cronicasdnd.com` si algún día pasa a
Cloudflare); en `app.cronicasdnd.com` la raíz sigue siendo la app. Por eso `index.html` pide sus ficheros
con rutas `/portada/...`: así salen estáticos y solo la raíz gasta una invocación de función.

El DNS está en Hostinger: `www` es un CNAME a `cronicas-60f.pages.dev` y el dominio raíz redirige a
`https://www.cronicasdnd.com/`.
