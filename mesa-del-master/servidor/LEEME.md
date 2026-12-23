# Servidor del sitio de jugadores y de la cuenta del máster

El sitio de jugadores (invitación, diario y chat) necesita un sitio común donde guardar lo que el máster publica y lo que escribe el grupo. Es una función de Cloudflare Pages (`functions/api/[[ruta]].js`) con una base de datos D1. Si la página se sirve desde Cloudflare Pages, la función queda en la misma dirección (`/api/…`) y no hay nada que configurar en la app.

## Qué hay aquí

| Fichero | Para qué |
|---|---|
| `../functions/api/[[ruta]].js` | La API. Cloudflare Pages la publica sola por estar en `functions/` |
| `esquema.sql` | Las tablas: `mesas`, `jugadores` y `mensajes` (sitio de jugadores); `cuentas`, `sesiones`, `paneles`, `equipos` y `frenos` (cuenta del máster); `tableros`, `jugadas` y `modelos` (tablero en vivo y figuras 3D) |
| `nombres.mjs` | Qué nombres se parecen demasiado al del máster |
| `figura3d.test.mjs` | Pruebas de la lectura y reducción de figuras (`../figura3d.js`) |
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

### La clave de alta

`CLAVE_ALTA` está puesta en Producción: `api/ping` responde `"alta":true` y la pestaña «Sitio de jugadores» pide la clave al crear una mesa. Para cambiarla: Cloudflare → Workers y Pages → `cronicas` → Configuración → Variables y secretos, y volver a desplegar (Implementaciones → la última → Reintentar).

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

## La cuenta del máster

Sin cuenta, el panel vive en el navegador donde se prepara la partida. Con cuenta (tarjeta «Tu cuenta de máster», en la pestaña «Sitio de jugadores») se guarda además en el servidor y se abre desde cualquier dispositivo.

- **Registro**: usuario y contraseña de 10 caracteres como mínimo, sin correo. Crear una cuenta exige la clave de alta del servidor (`CLAVE_ALTA`), así que solo se registra quien la conozca. Hay un tope de 50 cuentas.
- **Qué viaja**: el panel entero (historias, personajes, PNJ con sus secretos, notas, sesiones) y las claves de máster de las mesas, para poder publicar y moderar desde otro dispositivo. No viajan las imágenes de mapa subidas desde archivo (están en IndexedDB) ni los ajustes del motor de IA.
- **Los jugadores no tienen cuenta**: siguen entrando con el enlace `?m=<código>`.
- **Recuperación**: al registrarse se enseña una sola vez un código de recuperación. Con el usuario y ese código se cambia la contraseña, se cierran las demás sesiones y se recibe un código nuevo. Sin contraseña y sin código, la cuenta no se puede recuperar: no hay correo al que escribir.
- **Dos dispositivos a la vez**: cada guardado lleva un número de versión. Si otro dispositivo guardó antes, el servidor responde 409 y la página pregunta con cuál quedarse. Las versiones no se mezclan: una sustituye a la otra.
- **Sesiones**: duran 90 días por navegador. «Salir» cierra la de ese navegador y deja el panel donde estaba.

Quien llega sin personaje (tabla `guias`, se crea sola): `PUT mesas/<id>/guia` (el jugador guarda sus respuestas), `GET mesas/<id>/guia` (el jugador ve las suyas y la propuesta; el máster, las de todos), `PUT mesas/<id>/guia/<jugador>` (el máster propone una ficha) y `POST mesas/<id>/guia` (el jugador acepta con `{ok:true}`, y entonces la ficha y el personaje quedan a su nombre, o pide otra con `{ok:false,nota}`).

Fichas de jugador: `PUT mesas/<id>/ficha` (el jugador envía su personaje, hasta 9.000 bytes ya limpio con `hoja.js`) y `GET mesas/<id>/ficha` (el jugador recibe la suya; el máster, las de todos). La tabla `fichas` se crea sola en la primera petición, así que no hace falta volver a ejecutar el esquema en D1.

Rutas: `POST cuentas`, `POST cuentas/recuperar`, `DELETE cuentas`, `POST sesiones`, `DELETE sesiones`, `GET panel`, `PUT panel`. Con sesión de máster, `POST mesas` no pide la clave de alta.

**Al desplegar esta versión por primera vez** hay que volver a pegar `esquema.sql` en la consola de D1 antes de fusionar: añade cuatro tablas y no toca las que ya había. Sin ellas, crear mesas y entrar en la cuenta responden 503.

## Tablero en vivo, dados y figuras 3D

El máster decide en la tarjeta «Tablero en vivo» si los jugadores ven el mapa, si pueden mover su ficha y si pueden dibujar. Su app es la que manda: publica el estado, aplica lo que piden los jugadores y lo borra de la cola.

- **Tablero**: `PUT mesas/:id/tablero` (solo máster) guarda el estado en JSON (200 KB como mucho) y, si el mapa se subió desde archivo, una copia reducida de la imagen (1,4 MB como mucho). `GET mesas/:id/tablero?v=` lo devuelve a cualquier miembro, y al máster le añade las jugadas pendientes. `GET tablero/img` devuelve la imagen. `DELETE tablero` lo retira.
- **Jugadas**: `POST tablero/jugadas` con `{tipo:"mover",tok,x,y}` o `{tipo:"trazo",c,p}`. El servidor comprueba que el permiso esté dado y que la ficha sea la del personaje del jugador; un movimiento nuevo sustituye al que ese jugador tuviera en cola, y se admiten 30 jugadas pendientes por jugador y 300 por mesa. `DELETE tablero/jugadas?hasta=` las retira cuando el máster las ha aplicado.
- **Dados**: un mensaje de chat que empieza por `/roll`, `/r`, `/tira` o `/tirar` se sustituye por la tirada hecha en el servidor, hasta 100 dados por expresión. `/secreta` solo la admite del máster y no se entrega a los jugadores.
- **Figuras**: `PUT mesas/:id/modelos/:fid` (solo máster) guarda una malla ya reducida, en base64, de 900.000 caracteres como mucho; hay un tope de 16 por mesa. `GET modelos` las lista y `GET modelos/:fid` devuelve una a cualquier miembro. `DELETE modelos/:fid` la borra.

- **Figuras con Meshy**: `POST mesas/:id/meshy` (solo máster) envía una imagen a la API de Meshy y devuelve el identificador de la tarea; `GET meshy/:tarea` da el estado y el avance; `GET meshy/:tarea/archivo` entrega el modelo ya terminado. La clave es el secreto `CLAVE_MESHY` (Cloudflare → proyecto `cronicas` → Configuración → Variables y secretos); sin ella las tres rutas responden 503 y el botón no aparece. Hay un tope de 20 figuras por mesa y día y de 60 para el servidor entero. `api/ping` dice si está configurada (`meshy`).

**Al desplegar esta versión por primera vez** hay que volver a pegar `esquema.sql` en la consola de D1 antes de fusionar: añade `tableros`, `jugadas` y `modelos` y no toca las demás.

## Qué guarda y qué no

- Lo publicado por el máster, que es lo mismo que enseña el diario de campaña: sin secretos de PNJ, sin notas del máster, sin capítulos pendientes.
- De cada jugador: el nombre que escriba, el personaje que elija y su respuesta a la sesión. Ni correo ni contraseña.
- Los últimos 500 mensajes del chat de cada mesa.
- Si el máster tiene cuenta: su usuario y su panel entero, secretos incluidos, en claro dentro de la base. Quien administre la cuenta de Cloudflare puede leerlo.
- De las claves aleatorias (mesa, jugador, sesión, recuperación), solo el resumen SHA-256. De la contraseña, su derivación PBKDF2-SHA256 con 100.000 vueltas y sal propia. La excepción son las claves de máster de las mesas, que van dentro del panel de la cuenta para poder usarlas desde otro dispositivo.

- Con el tablero en vivo: el estado del mapa abierto, la imagen del mapa si se subió desde archivo, las jugadas hasta que el máster las aplica y las figuras 3D que salgan en el tablero.

«Cerrar el sitio» borra del servidor todo lo de esa mesa.

## Seguridad: lo que conviene saber

- El enlace es la llave de entrada. Quien lo tenga puede ver lo publicado y entrar como jugador. El máster puede sacar a cualquiera y borrar mensajes.
- La clave de máster vive en el navegador donde se creó la mesa y, si hay cuenta, también en el panel guardado. Sin cuenta, si se pierde no se puede recuperar: hay que crear otra mesa.
- Diez fallos desde una misma IP (contraseña, código de recuperación o clave de alta) frenan esa IP diez minutos, y treinta fallos sobre una cuenta en un cuarto de hora, vengan de donde vengan, la dejan sin admitir intentos ese tiempo. Como el tope por IP es menor, hacen falta al menos tres direcciones distintas para bloquear una cuenta ajena. El navegador en el que ya has entrado queda recordado 180 días (tabla `equipos`, diez por cuenta, con la llave en forma de hash) y lleva su propia cuenta de fallos, así que ese bloqueo no te deja fuera de él; desde uno nuevo, sí hay que esperar. Un navegador con la sesión ya abierta sigue guardando.
- Una cuenta bloqueada responde igual que una contraseña errónea, para no revelar qué usuarios existen. Si estás seguro de la contraseña y no entra, espera un cuarto de hora.
- Sin `CLAVE_ALTA` configurada, el servidor no admite registros. En `local.mjs` la clave de alta es `local`.
- **Revisión de seguridad del 8-dic-2026** (servidor y cuentas, sin hallazgos críticos ni altos). Arreglado: la clave de alta tiene además un tope de 100 fallos al día entre todas las IP (`frenos`, clave `alta:*`); al crear una mesa se borran los jugadores, mensajes, figuras, tableros y jugadas de mesas que ya no existen; un jugador no puede anteponer caracteres invisibles al dado para falsificar una tirada; y nadie toma el nombre del máster con letras de otros alfabetos parecidas (`nombres.mjs`). Pendiente y conocido: la contraseña llega al servidor en claro, así que quien controle el código desplegado podría derivar la llave del cofre (el arreglo cambia el inicio de sesión: derivar en el navegador una clave maestra y enviar solo una subclave); el hash de la contraseña en D1 son 100.000 vueltas frente a las 310.000 del cofre; y quien sepa el usuario puede impedir la entrada desde navegadores nuevos con fallos desde varias IP. Resuelto después: las tareas de Meshy se ligan a su mesa (`tareas_meshy`) y en la cuenta hay «Cerrar la sesión en los demás navegadores».
- La sesión de la cuenta se guarda en el `localStorage` del navegador. En un ordenador compartido hay que pulsar «Salir».
- La API admite llamadas desde cualquier origen porque no usa cookies: todo va con la clave en la cabecera `Authorization`.
- Cloudflare publica la carpeta entera, así que `servidor/`, `wrangler.toml` y `ARRANQUE.md` quedan a la vista, igual que ya lo están en GitHub. No contienen claves; el `database_id` no sirve de nada sin la cuenta.
- Lo que sale en el diario sale del ordenador del máster al publicarlo: resúmenes de sesión, misiones, botín y el nombre real que tenga cada personaje en «Jugador». Antes de publicar conviene repasar «Qué entra en el diario».
- Un personaje solo lo puede llevar un jugador de la mesa, y quien lo lleva es quien mueve su ficha. El primero que lo elige se lo queda: si alguien coge el de otro antes de que su dueño entre, el máster lo ve en la lista de jugadores y puede sacarlo.
- La niebla de guerra tapa, pero no protege: la imagen completa del mapa llega al móvil de cada jugador y quien inspeccione la página puede verla. Las figuras ocultas y las que tapa la niebla sí se quedan en el ordenador del máster.
- La vista 3D carga three.js 0.160.0 desde jsDelivr, con la versión fijada y sin comprobación de integridad. Si se prefiere no depender de un tercero, basta con copiar esos archivos al repositorio y cambiar el `importmap` de `index.html`.
- La imagen que se envía a Meshy sale del servidor hacia un tercero y queda en la cuenta de Meshy del máster. La clave de Meshy no llega nunca al navegador.
- Los topes diarios de Meshy (20 por mesa, 60 en total) limitan el gasto si una clave de máster se filtra. Los créditos son los de la cuenta de Meshy, que tiene su propio límite.
- Una figura importada se reparte a todos los miembros de la mesa. La licencia de uso es responsabilidad de quien la sube.
- No hay cifrado de extremo a extremo. No es sitio para datos personales ni nada que no dirías en la mesa.
