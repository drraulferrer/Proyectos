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
