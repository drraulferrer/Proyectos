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
