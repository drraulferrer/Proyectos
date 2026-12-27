-- Crónicas D&D: tablas del sitio de jugadores (Cloudflare D1).
-- Se puede ejecutar más de una vez sin perder datos.
CREATE TABLE IF NOT EXISTS mesas (
  id TEXT PRIMARY KEY,
  clave TEXT NOT NULL,          -- SHA-256 de la clave del máster
  snap TEXT NOT NULL DEFAULT '', -- lo publicado, en JSON
  t INTEGER NOT NULL DEFAULT 0,  -- última publicación
  creada INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS jugadores (
  id TEXT PRIMARY KEY,
  mesa TEXT NOT NULL,
  token TEXT NOT NULL,          -- SHA-256 de la clave del jugador
  nombre TEXT NOT NULL,
  pj TEXT NOT NULL DEFAULT '',
  rsvp TEXT NOT NULL DEFAULT '',
  t INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS jugadores_mesa ON jugadores(mesa, token);
CREATE TABLE IF NOT EXISTS mensajes (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  mesa TEXT NOT NULL,
  de TEXT NOT NULL,
  nombre TEXT NOT NULL,
  dm INTEGER NOT NULL DEFAULT 0,
  texto TEXT NOT NULL,
  t INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS mensajes_mesa ON mensajes(mesa, id);
-- Recuento del chat de cada mesa, para no contar los mensajes en cada pregunta. El servidor también la crea sola si falta.
CREATE TABLE IF NOT EXISTS chat_cuentas (
  mesa TEXT PRIMARY KEY,
  a INTEGER NOT NULL,             -- primer mensaje que ve un jugador
  n INTEGER NOT NULL,             -- cuántos ve un jugador
  ad INTEGER NOT NULL,            -- lo mismo para el máster, con las tiradas ocultas
  nd INTEGER NOT NULL
);

-- Cuenta del máster: guarda el panel entero para abrirlo desde cualquier dispositivo.
CREATE TABLE IF NOT EXISTS cuentas (
  id TEXT PRIMARY KEY,
  usuario TEXT NOT NULL UNIQUE,   -- en minúsculas
  sal TEXT NOT NULL,
  clave TEXT NOT NULL,            -- PBKDF2-SHA256 de la contraseña
  rec TEXT NOT NULL,              -- SHA-256 del código de recuperación
  fallos INTEGER NOT NULL DEFAULT 0,   -- intentos fallidos en la ventana
  tfallo INTEGER NOT NULL DEFAULT 0,   -- cuándo empezó esa ventana
  creada INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS sesiones (
  token TEXT PRIMARY KEY,         -- SHA-256 de la clave de sesión
  cuenta TEXT NOT NULL,
  caduca INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS sesiones_cuenta ON sesiones(cuenta);
-- Navegadores que ya han entrado en cada cuenta: no les afecta el bloqueo que provoquen otros. El servidor también la crea solo si falta.
CREATE TABLE IF NOT EXISTS equipos (
  token TEXT PRIMARY KEY,         -- SHA-256 de la clave que guarda el navegador
  cuenta TEXT NOT NULL,
  t INTEGER NOT NULL,             -- última vez que entró
  fallos INTEGER NOT NULL DEFAULT 0,
  tfallo INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS paneles (
  cuenta TEXT PRIMARY KEY,
  datos TEXT NOT NULL,            -- el panel del máster, en JSON
  v INTEGER NOT NULL,             -- sube en cada guardado: detecta dos dispositivos a la vez
  t INTEGER NOT NULL
);
-- Intentos fallidos por dirección IP, para frenar a quien prueba claves. t es el inicio de la ventana.
CREATE TABLE IF NOT EXISTS frenos (
  k TEXT PRIMARY KEY,
  n INTEGER NOT NULL,
  t INTEGER NOT NULL
);

-- Tablero en vivo: lo que el máster enseña del mapa en mesa (sin lo que tapa la niebla).
CREATE TABLE IF NOT EXISTS tableros (
  mesa TEXT PRIMARY KEY,
  estado TEXT NOT NULL,           -- rejilla, fichas visibles, niebla y dibujos, en JSON
  img TEXT NOT NULL DEFAULT '',   -- imagen del mapa como data: URL, si se subió desde archivo
  imgk TEXT NOT NULL DEFAULT '',  -- qué imagen es, para no volver a subirla
  v INTEGER NOT NULL,
  t INTEGER NOT NULL
);
-- Lo que piden los jugadores (mover su ficha, dibujar) hasta que la app del máster lo aplica.
CREATE TABLE IF NOT EXISTS jugadas (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  mesa TEXT NOT NULL,
  de TEXT NOT NULL,
  tipo TEXT NOT NULL,
  datos TEXT NOT NULL,
  t INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS jugadas_mesa ON jugadas(mesa, id);

-- Figuras 3D que el máster importa desde .stl, ya reducidas, para que las vean los jugadores.
CREATE TABLE IF NOT EXISTS modelos (
  mesa TEXT NOT NULL,
  id TEXT NOT NULL,
  nombre TEXT NOT NULL,
  datos TEXT NOT NULL,            -- malla compacta en base64
  t INTEGER NOT NULL,
  PRIMARY KEY (mesa, id)
);

-- El personaje que envía cada jugador desde su invitación. El servidor también la crea solo si falta.
CREATE TABLE IF NOT EXISTS fichas (
  jugador TEXT PRIMARY KEY,
  mesa TEXT NOT NULL,
  datos TEXT NOT NULL,           -- la ficha ya limpia, en JSON
  t INTEGER NOT NULL
);

-- Imágenes de la cuenta del máster (retratos, objetos, mapas…), con la clave que tienen en el navegador.
-- El servidor también la crea solo si falta.
CREATE TABLE IF NOT EXISTS imagenes (
  cuenta TEXT NOT NULL,
  k TEXT NOT NULL,
  tipo TEXT NOT NULL,            -- sacado de los primeros bytes, no de lo que diga quien sube
  datos BLOB NOT NULL,
  n INTEGER NOT NULL,            -- bytes
  t INTEGER NOT NULL,
  PRIMARY KEY (cuenta, k)
);

-- Personaje que un jugador ha pedido llevar y que el máster todavía no ha aprobado.
-- El servidor la crea sola la primera vez; está aquí para tener el esquema entero a la vista.
CREATE TABLE IF NOT EXISTS pedidos_pj (jugador TEXT PRIMARY KEY, mesa TEXT NOT NULL, pj TEXT NOT NULL, t INTEGER NOT NULL);
-- Qué mesa pidió cada figura a Meshy: ninguna consulta las de otra.
CREATE TABLE IF NOT EXISTS tareas_meshy (id TEXT PRIMARY KEY, mesa TEXT NOT NULL, t INTEGER NOT NULL);
-- Quién tiene el micrófono abierto ahora mismo (solo el aviso, nunca el audio). El servidor también la crea solo si falta.
CREATE TABLE IF NOT EXISTS hablando (jugador TEXT PRIMARY KEY, mesa TEXT NOT NULL, t INTEGER NOT NULL);
-- Quien llega sin personaje: lo que contesta en la invitación y la propuesta que le manda el máster.
-- estado: '' (solo respuestas), 'nueva', 'si' (aceptada) o 'no' (pide cambios, en nota). El servidor también la crea solo si falta.
CREATE TABLE IF NOT EXISTS guias (jugador TEXT PRIMARY KEY, mesa TEXT NOT NULL, gustos TEXT NOT NULL DEFAULT '', propuesta TEXT NOT NULL DEFAULT '', estado TEXT NOT NULL DEFAULT '', nota TEXT NOT NULL DEFAULT '', t INTEGER NOT NULL);
-- Ambiente y música que suenan en la mesa, para la página de los jugadores. El servidor también la crea solo si falta.
CREATE TABLE IF NOT EXISTS sonidos (mesa TEXT PRIMARY KEY, datos TEXT NOT NULL, t INTEGER NOT NULL);
-- Qué puede cada jugador en la votación de fechas. Se vacía al fijar una. El servidor también la crea solo si falta.
CREATE TABLE IF NOT EXISTS votos (jugador TEXT PRIMARY KEY, mesa TEXT NOT NULL, v TEXT NOT NULL, t INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS dados (jugador TEXT PRIMARY KEY, mesa TEXT NOT NULL, c INTEGER NOT NULL);
-- Quién ha hecho la partida de práctica; solo la lee el máster. El servidor también la crea solo si falta.
CREATE TABLE IF NOT EXISTS practicas (jugador TEXT PRIMARY KEY, mesa TEXT NOT NULL, v INTEGER NOT NULL);
-- Lo que cada jugador quiere que su personaje luzca o explore (banderas.js). El servidor también la crea solo si falta.
CREATE TABLE IF NOT EXISTS banderas (jugador TEXT PRIMARY KEY, mesa TEXT NOT NULL, pj TEXT NOT NULL, v TEXT NOT NULL, t INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS limites (jugador TEXT PRIMARY KEY, mesa TEXT NOT NULL, v TEXT NOT NULL);
-- Lo que sale del prólogo de origen (origen.js), con la respuesta de cada jugador. El servidor también la crea solo si falta.
CREATE TABLE IF NOT EXISTS origenes (jugador TEXT PRIMARY KEY, mesa TEXT NOT NULL, v TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS pausas (mesa TEXT PRIMARY KEY, t INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS reacciones (mesa TEXT NOT NULL, j TEXT NOT NULL, k TEXT NOT NULL, t INTEGER NOT NULL, PRIMARY KEY(mesa,j));
-- Avisos con la app cerrada (servidor/avisos.mjs): un móvil por fila y la llave con la que el servidor los firma. También se crean solas.
CREATE TABLE IF NOT EXISTS avisos (punto TEXT NOT NULL, jugador TEXT NOT NULL, mesa TEXT NOT NULL, p TEXT NOT NULL, a TEXT NOT NULL, t INTEGER NOT NULL, voto INTEGER NOT NULL DEFAULT 0, PRIMARY KEY(punto,jugador));
CREATE TABLE IF NOT EXISTS llaves_aviso (id INTEGER PRIMARY KEY CHECK(id=1), pub TEXT NOT NULL, jwk TEXT NOT NULL);
-- Código de un solo uso para seguir siendo el mismo jugador en otro navegador; solo su resumen.
CREATE TABLE IF NOT EXISTS pases (jugador TEXT PRIMARY KEY, mesa TEXT NOT NULL, c TEXT NOT NULL, t INTEGER NOT NULL);
