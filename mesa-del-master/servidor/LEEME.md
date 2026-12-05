# Servidor del sitio de jugadores

El sitio de jugadores (invitación, diario y chat) necesita un sitio común donde guardar lo que el máster publica y lo que escribe el grupo. Es una función de Cloudflare Pages (`functions/api/[[ruta]].js`) con una base de datos D1. Si la página se sirve desde Cloudflare Pages, la función queda en la misma dirección (`/api/…`) y no hay nada que configurar en la app.

## Qué hay aquí

| Fichero | Para qué |
|---|---|
| `../functions/api/[[ruta]].js` | La API. Cloudflare Pages la publica sola por estar en `functions/` |
| `esquema.sql` | Las tres tablas: `mesas`, `jugadores`, `mensajes` |
| `api.test.mjs` | Pruebas de la API con SQLite en memoria |
| `local.mjs` | Servidor de pruebas en tu ordenador, sin Cloudflare |
| `../wrangler.toml` | Configuración del proyecto de Pages y enlace con D1 |

## Probar en tu ordenador

```bash
node --test mesa-del-master/servidor/api.test.mjs
```

```bash
node mesa-del-master/servidor/local.mjs
```

Abre `http://localhost:8788/`, ve a «Sitio de jugadores» y crea una mesa. Los datos se pierden al parar el servidor.

## Desplegar en Cloudflare

Hace falta una cuenta de Cloudflare. Los comandos se ejecutan dentro de `mesa-del-master/`. Están escritos según la documentación de Wrangler; no se han ejecutado todavía contra una cuenta real, así que conviene leer lo que responde cada uno.

1. Entrar: `npx wrangler login`
2. Crear la base: `npx wrangler d1 create cronicas-mesa`. Copia el `database_id` que devuelve en `wrangler.toml`.
3. Crear las tablas: `npx wrangler d1 execute cronicas-mesa --remote --file=servidor/esquema.sql`
4. Crear el proyecto: `npx wrangler pages project create cronicas --production-branch main`
5. Publicar: `npx wrangler pages deploy . --project-name cronicas`
6. Antes de dar la dirección a nadie: `npx wrangler pages secret put CLAVE_ALTA --project-name cronicas`. Con esa clave puesta, solo quien la conozca puede crear mesas. Sin ella, cualquiera que encuentre la dirección puede ocupar las 200 que admite el servidor.

Al terminar, Wrangler da una dirección del tipo `https://cronicas.pages.dev`. Esa es la que se pasa a los jugadores, con `?m=<código>` al final; la pestaña «Sitio de jugadores» la compone sola.

La copia de GitHub Pages sigue funcionando para preparar partidas. Para crear un sitio desde ella hay que escribir la dirección de Cloudflare en la pestaña, y los jugadores entrarán siempre por la de Cloudflare.

## Qué guarda y qué no

- Lo publicado por el máster, que es lo mismo que enseña el diario de campaña: sin secretos de PNJ, sin notas del máster, sin capítulos pendientes.
- De cada jugador: el nombre que escriba, el personaje que elija y su respuesta a la sesión. Ni correo ni contraseña.
- Los últimos 500 mensajes del chat de cada mesa.
- De las claves, solo el resumen SHA-256.

«Cerrar el sitio» borra del servidor todo lo de esa mesa.

## Seguridad: lo que conviene saber

- El enlace es la llave de entrada. Quien lo tenga puede ver lo publicado y entrar como jugador. El máster puede sacar a cualquiera y borrar mensajes.
- La clave de máster vive en el navegador donde se creó la mesa. Si se pierde, no se puede recuperar: hay que crear otra mesa.
- La API admite llamadas desde cualquier origen porque no usa cookies: todo va con la clave en la cabecera `Authorization`.
- Cloudflare publica la carpeta entera, así que `servidor/`, `wrangler.toml` y `ARRANQUE.md` quedan a la vista, igual que ya lo están en GitHub. No contienen claves; el `database_id` no sirve de nada sin la cuenta.
- Lo que sale en el diario sale del ordenador del máster al publicarlo: resúmenes de sesión, misiones, botín y el nombre real que tenga cada personaje en «Jugador». Antes de publicar conviene repasar «Qué entra en el diario».
- No hay cifrado de extremo a extremo. No es sitio para datos personales ni nada que no dirías en la mesa.
