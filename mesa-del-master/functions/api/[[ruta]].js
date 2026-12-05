/* Crónicas D&D: servidor del sitio de jugadores.
   Función de Cloudflare Pages con una base D1 enlazada como DB.
   Guarda, por cada mesa, lo que el máster publica (sin secretos), quién ha entrado,
   si viene a la sesión y el chat del grupo. No hay cuentas: el máster se identifica
   con la clave que recibe al crear la mesa y cada jugador con la suya. En la base
   solo se guarda el resumen SHA-256 de cada clave. */

export const LIM = {
  snap: 300000, // bytes de lo publicado
  texto: 600, // caracteres por mensaje
  nombre: 40,
  jugadores: 12,
  mensajes: 500, // se conservan los últimos
  porMinuto: 12, // mensajes por autor
  mesas: 200,
  altasPorMinuto: 5, // jugadores nuevos por mesa
  mesaPorMinuto: 60, // mensajes por mesa, entre todos
  caduca: 30 * 864e5, // una mesa creada y nunca publicada se borra a los 30 días
  pagina: 100,
};

const CORS = {
  "access-control-allow-origin": "*",
  "access-control-allow-methods": "GET,POST,PUT,PATCH,DELETE,OPTIONS",
  "access-control-allow-headers": "authorization,content-type",
  "access-control-max-age": "86400",
};
const RSVP = ["", "si", "no", "quiza"];

class Fallo extends Error {
  constructor(estado, mensaje) {
    super(mensaje);
    this.estado = estado;
  }
}

function responder(estado, cuerpo) {
  return new Response(JSON.stringify(cuerpo), {
    status: estado,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", ...CORS },
  });
}
const bien = (data) => responder(200, { ok: true, data, error: null });

function azar(n) {
  const b = new Uint8Array(n);
  crypto.getRandomValues(b);
  return Array.from(b, (x) => x.toString(16).padStart(2, "0")).join("");
}
/* Código de mesa: 12 caracteres sin letras que se confundan al dictarlo. */
function codigo() {
  const abc = "abcdefghjkmnpqrstuvwxyz23456789";
  const b = new Uint8Array(12);
  crypto.getRandomValues(b);
  return Array.from(b, (x) => abc[x % abc.length]).join("");
}
async function resumen(texto) {
  const h = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(texto));
  return Array.from(new Uint8Array(h), (x) => x.toString(16).padStart(2, "0")).join("");
}
function limpio(v, max) {
  if (typeof v !== "string") return "";
  // nombres y personajes: una sola línea, sin caracteres de control
  return v.replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\s+/g, " ").trim().slice(0, max);
}
const bytes = (t) => new TextEncoder().encode(t).length;
/* Nadie puede hacerse pasar por el máster con el nombre. */
function nombreLibre(n) {
  const llano = n.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z]/g, "");
  if (["master", "elmaster", "dm", "dungeonmaster", "mastera"].indexOf(llano) >= 0) throw new Fallo(400, "Ese nombre está reservado para el máster.");
}
async function cuerpo(req, max) {
  if (Number(req.headers.get("content-length")) > max) throw new Fallo(413, "Demasiado grande.");
  const t = await req.text();
  if (bytes(t) > max) throw new Fallo(413, "Demasiado grande.");
  try {
    const o = JSON.parse(t || "{}");
    if (!o || typeof o !== "object" || Array.isArray(o)) throw 0;
    return o;
  } catch (e) {
    throw new Fallo(400, "El cuerpo no es JSON válido.");
  }
}
function portador(req) {
  const m = /^Bearer\s+([A-Za-z0-9_]{20,80})$/.exec(req.headers.get("authorization") || "");
  return m ? m[1] : "";
}

/* Quién llama: { dm:true } con la clave del máster, { j:fila } con la de un jugador, o null. */
async function quien(db, mesa, req) {
  const tk = portador(req);
  if (!tk) return null;
  const h = await resumen(tk);
  if (h === mesa.clave) return { dm: true };
  const j = await db.prepare("SELECT id,nombre,pj,rsvp FROM jugadores WHERE mesa=? AND token=?").bind(mesa.id, h).first();
  return j ? { j } : null;
}
async function mesaDe(db, id) {
  if (!/^[a-z0-9]{12}$/.test(id || "")) throw new Fallo(404, "Esa mesa no existe.");
  const m = await db.prepare("SELECT id,clave,snap,t FROM mesas WHERE id=?").bind(id).first();
  if (!m) throw new Fallo(404, "Esa mesa no existe.");
  return m;
}
async function lista(db, id) {
  const r = await db.prepare("SELECT id,nombre,pj,rsvp FROM jugadores WHERE mesa=? ORDER BY t").bind(id).all();
  return r.results || [];
}
function soloDm(q) {
  if (!q || !q.dm) throw new Fallo(403, "Solo el máster puede hacer esto.");
}
function miembro(q) {
  if (!q) throw new Fallo(401, "Entra en la mesa antes.");
}

async function crearMesa(db, env, req) {
  const b = await cuerpo(req, 2000);
  if (env.CLAVE_ALTA && b.alta !== env.CLAVE_ALTA) throw new Fallo(403, "La clave de alta no es correcta.");
  await db.prepare("DELETE FROM mesas WHERE t=0 AND creada<?").bind(Date.now() - LIM.caduca).run();
  const n = await db.prepare("SELECT COUNT(*) AS n FROM mesas").first();
  if (n && n.n >= LIM.mesas) throw new Fallo(429, "Este servidor ya no admite más mesas.");
  const id = codigo();
  const clave = "d_" + azar(24);
  const ahora = Date.now();
  await db.prepare("INSERT INTO mesas(id,clave,snap,t,creada) VALUES(?,?,?,?,?)").bind(id, await resumen(clave), "", 0, ahora).run();
  return bien({ id, clave });
}

async function publicar(db, mesa, req) {
  const b = await cuerpo(req, LIM.snap + 2000);
  if (!b.snap || typeof b.snap !== "object" || Array.isArray(b.snap)) throw new Fallo(400, "Falta lo que se publica.");
  const s = JSON.stringify(b.snap);
  if (bytes(s) > LIM.snap) throw new Fallo(413, "Lo publicado ocupa demasiado. Quita páginas o texto.");
  const t = Date.now();
  await db.prepare("UPDATE mesas SET snap=?,t=? WHERE id=?").bind(s, t, mesa.id).run();
  return bien({ t });
}

async function verMesa(db, mesa) {
  let snap = null;
  try {
    snap = mesa.snap ? JSON.parse(mesa.snap) : null;
  } catch (e) {
    snap = null;
  }
  return bien({ snap, t: mesa.t, jugadores: await lista(db, mesa.id) });
}

async function borrarMesa(db, mesa) {
  await db.batch([
    db.prepare("DELETE FROM mensajes WHERE mesa=?").bind(mesa.id),
    db.prepare("DELETE FROM jugadores WHERE mesa=?").bind(mesa.id),
    db.prepare("DELETE FROM mesas WHERE id=?").bind(mesa.id),
  ]);
  return bien({});
}

async function entrar(db, mesa, req) {
  const b = await cuerpo(req, 2000);
  const nombre = limpio(b.nombre, LIM.nombre);
  if (!nombre) throw new Fallo(400, "Escribe tu nombre.");
  nombreLibre(nombre);
  const hace = await db.prepare("SELECT COUNT(*) AS n FROM jugadores WHERE mesa=? AND t>?").bind(mesa.id, Date.now() - 60000).first();
  if (hace && hace.n >= LIM.altasPorMinuto) throw new Fallo(429, "Está entrando mucha gente a la vez. Prueba en un minuto.");
  const n = await db.prepare("SELECT COUNT(*) AS n FROM jugadores WHERE mesa=?").bind(mesa.id).first();
  if (n && n.n >= LIM.jugadores) throw new Fallo(429, "La mesa está completa.");
  const id = azar(6);
  const token = "j_" + azar(24);
  await db
    .prepare("INSERT INTO jugadores(id,mesa,token,nombre,pj,rsvp,t) VALUES(?,?,?,?,?,?,?)")
    .bind(id, mesa.id, await resumen(token), nombre, limpio(b.pj, LIM.nombre), "", Date.now())
    .run();
  return bien({ id, token });
}

async function cambiarYo(db, mesa, q, req) {
  if (!q || !q.j) throw new Fallo(401, "Entra en la mesa antes.");
  const b = await cuerpo(req, 2000);
  const nombre = b.nombre === undefined ? q.j.nombre : limpio(b.nombre, LIM.nombre);
  const pj = b.pj === undefined ? q.j.pj : limpio(b.pj, LIM.nombre);
  const rsvp = b.rsvp === undefined ? q.j.rsvp : b.rsvp;
  if (!nombre) throw new Fallo(400, "Escribe tu nombre.");
  nombreLibre(nombre);
  if (RSVP.indexOf(rsvp) < 0) throw new Fallo(400, "Respuesta no válida.");
  await db.prepare("UPDATE jugadores SET nombre=?,pj=?,rsvp=? WHERE id=? AND mesa=?").bind(nombre, pj, rsvp, q.j.id, mesa.id).run();
  return bien({ id: q.j.id, nombre, pj, rsvp });
}

async function leerChat(db, mesa, q, url) {
  miembro(q);
  const desde = Math.max(0, parseInt(url.searchParams.get("desde"), 10) || 0);
  let filas;
  if (desde) {
    filas = (await db.prepare("SELECT id,de,nombre,dm,texto,t FROM mensajes WHERE mesa=? AND id>? ORDER BY id LIMIT ?").bind(mesa.id, desde, LIM.pagina).all()).results || [];
  } else {
    filas = (await db.prepare("SELECT id,de,nombre,dm,texto,t FROM mensajes WHERE mesa=? ORDER BY id DESC LIMIT ?").bind(mesa.id, LIM.pagina).all()).results || [];
    filas.reverse();
  }
  // "vivos" permite a cada pantalla retirar los mensajes que el máster ha borrado
  const vivos = (await db.prepare("SELECT MIN(id) AS a, COUNT(*) AS n FROM mensajes WHERE mesa=?").bind(mesa.id).first()) || {};
  return bien({
    mensajes: filas.map((m) => ({ id: m.id, de: m.de, nombre: m.nombre, dm: !!m.dm, texto: m.texto, t: m.t })),
    jugadores: await lista(db, mesa.id),
    t: mesa.t,
    yo: q.dm ? "dm" : q.j.id,
    primero: vivos.a || 0,
    total: vivos.n || 0,
  });
}

async function escribir(db, mesa, q, req) {
  miembro(q);
  const b = await cuerpo(req, 4000);
  const texto = typeof b.texto === "string" ? b.texto.replace(/[\u0000-\u0009\u000b-\u001f\u007f]/g, "").trim().slice(0, LIM.texto) : "";
  if (!texto) throw new Fallo(400, "El mensaje está vacío.");
  const de = q.dm ? "dm" : q.j.id;
  const ahora = Date.now();
  const rec = await db.prepare("SELECT COUNT(*) AS n FROM mensajes WHERE mesa=? AND de=? AND t>?").bind(mesa.id, de, ahora - 60000).first();
  if (rec && rec.n >= LIM.porMinuto) throw new Fallo(429, "Vas muy deprisa. Espera un momento.");
  const todos = await db.prepare("SELECT COUNT(*) AS n FROM mensajes WHERE mesa=? AND t>?").bind(mesa.id, ahora - 60000).first();
  if (todos && todos.n >= LIM.mesaPorMinuto) throw new Fallo(429, "El chat va muy cargado. Espera un momento.");
  const r = await db
    .prepare("INSERT INTO mensajes(mesa,de,nombre,dm,texto,t) VALUES(?,?,?,?,?,?)")
    .bind(mesa.id, de, q.dm ? "Máster" : q.j.nombre, q.dm ? 1 : 0, texto, ahora)
    .run();
  await db
    .prepare("DELETE FROM mensajes WHERE mesa=? AND id NOT IN (SELECT id FROM mensajes WHERE mesa=? ORDER BY id DESC LIMIT ?)")
    .bind(mesa.id, mesa.id, LIM.mensajes)
    .run();
  return bien({ id: r && r.meta ? r.meta.last_row_id : 0, t: ahora });
}

export async function atender(req, env) {
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: CORS });
  const url = new URL(req.url);
  const p = url.pathname.replace(/^.*?\/api\/?/, "").split("/").filter(Boolean);
  const M = req.method;
  try {
    if (p[0] === "ping" && M === "GET") return bien({ v: 1, db: !!env.DB, alta: !!env.CLAVE_ALTA });
    const db = env.DB;
    if (!db) throw new Fallo(503, "El servidor no tiene base de datos enlazada.");
    if (p[0] !== "mesas") throw new Fallo(404, "No existe.");
    if (p.length === 1 && M === "POST") return await crearMesa(db, env, req);
    const mesa = await mesaDe(db, p[1]);
    if (p.length === 2 && M === "GET") return await verMesa(db, mesa);
    if (p.length === 3 && p[2] === "jugadores" && M === "POST") return await entrar(db, mesa, req);
    const q = await quien(db, mesa, req);
    if (p.length === 2 && M === "PUT") return soloDm(q), await publicar(db, mesa, req);
    if (p.length === 2 && M === "DELETE") return soloDm(q), await borrarMesa(db, mesa);
    if (p.length === 3 && p[2] === "yo" && M === "PATCH") return await cambiarYo(db, mesa, q, req);
    if (p.length === 3 && p[2] === "chat" && M === "GET") return await leerChat(db, mesa, q, url);
    if (p.length === 3 && p[2] === "chat" && M === "POST") return await escribir(db, mesa, q, req);
    if (p.length === 4 && p[2] === "chat" && M === "DELETE") {
      soloDm(q);
      await db.prepare("DELETE FROM mensajes WHERE mesa=? AND id=?").bind(mesa.id, parseInt(p[3], 10) || 0).run();
      return bien({});
    }
    if (p.length === 4 && p[2] === "jugadores" && M === "DELETE") {
      soloDm(q);
      await db.prepare("DELETE FROM jugadores WHERE mesa=? AND id=?").bind(mesa.id, String(p[3]).slice(0, 20)).run();
      return bien({});
    }
    throw new Fallo(404, "No existe.");
  } catch (e) {
    if (e instanceof Fallo) return responder(e.estado, { ok: false, data: null, error: e.message });
    console.error("mesa-api", e && e.stack ? e.stack : e);
    const sinTablas = /no such table/i.test(String(e && e.message));
    return responder(sinTablas ? 503 : 500, { ok: false, data: null, error: sinTablas ? "A la base de datos le faltan las tablas (servidor/esquema.sql)." : "Error del servidor." });
  }
}

export function onRequest(context) {
  return atender(context.request, context.env);
}
