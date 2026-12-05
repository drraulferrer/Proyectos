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

## Dónde está desplegado

Desde el 5 de diciembre de 2026 la app y su API están en **https://app.cronicasdnd.com**. Esa es la dirección que se pasa a los jugadores, con `?m=<código>` al final; la pestaña «Sitio de jugadores» la compone sola.

| Pieza | Dónde |
|---|---|
| Proyecto de Cloudflare Pages | `cronicas`, conectado por Git a `drraulferrer/Proyectos` (rama `main`, directorio raíz `mesa-del-master`, sin comando de compilación). Dirección propia: `cronicas-60f.pages.dev` |
| Base de datos D1 | `cronicas-mesa`, id `59d35e6f-ce97-48cc-8913-803c421b8043`, enlazada como `DB` desde `../wrangler.toml` |
| Dominio | `cronicasdnd.com` está registrado en Hostinger y sus DNS siguen allí. Un registro CNAME `app` apunta a `cronicas-60f.pages.dev`; en Cloudflare, `app.cronicasdnd.com` figura como dominio personalizado del proyecto |

**Publicar una versión nueva** no requiere nada más que fusionar en `main`: Cloudflare despliega solo en uno o dos minutos. Para comprobarlo, `https://app.cronicasdnd.com/api/ping` debe responder `{"ok":true,"data":{"v":1,"db":true,…}}`.

El despliegue se hizo desde el panel de Cloudflare, no con Wrangler. Las tablas se crearon pegando `esquema.sql` en la consola de D1 (Almacenamiento y bases de datos → D1 → `cronicas-mesa` → Consola). Si el esquema cambia, hay que volver a ejecutarlo ahí: el despliegue por Git no toca la base.

### Pendiente: la clave de alta

Mientras `api/ping` responda `"alta":false`, cualquiera que encuentre la dirección puede crear mesas hasta ocupar las 200 que admite el servidor. Para cerrarlo: Cloudflare → Workers y Pages → `cronicas` → Configuración → Variables y secretos → añadir `CLAVE_ALTA` de tipo «Secreto» en Producción, y volver a desplegar (Implementaciones → la última → Reintentar). Después, la pestaña «Sitio de jugadores» pide esa clave al crear una mesa.

### Si un día no carga

El 5 de diciembre de 2026, sábado por la tarde, las direcciones de Cloudflare que sirven el sitio (188.114.96.5 y 188.114.97.5) no respondían desde la conexión de casa, mientras que desde fuera `api/ping` contestaba bien; horas después volvió a cargar sin tocar nada. La explicación más probable son los bloqueos de rangos de Cloudflare que aplican los operadores españoles durante los partidos de LaLiga, pero no está comprobada. Antes de dar el sitio por caído, conviene probar con datos móviles de otro operador o con una VPN.

La copia de GitHub Pages (https://drraulferrer.github.io/Proyectos/mesa-del-master/) sigue funcionando para preparar partidas. Para crear un sitio desde ella hay que escribir `https://app.cronicasdnd.com` como servidor en la pestaña, y los jugadores entran siempre por esa dirección.

### Rehacerlo desde cero con Wrangler

Por si hubiera que montarlo en otra cuenta. Los comandos se ejecutan dentro de `mesa-del-master/` y están escritos según la documentación de Wrangler; no se han ejecutado contra una cuenta real.

1. Entrar: `npx wrangler login`
2. Crear la base: `npx wrangler d1 create cronicas-mesa`. Copia el `database_id` que devuelve en `wrangler.toml`.
3. Crear las tablas: `npx wrangler d1 execute cronicas-mesa --remote --file=servidor/esquema.sql`
4. Crear el proyecto: `npx wrangler pages project create cronicas --production-branch main`
5. Publicar: `npx wrangler pages deploy . --project-name cronicas`
6. Clave de alta: `npx wrangler pages secret put CLAVE_ALTA --project-name cronicas`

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
