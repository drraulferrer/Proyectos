/* Crónicas D&D: servidor del sitio de jugadores y de la cuenta del máster.
   Función de Cloudflare Pages con una base D1 enlazada como DB.
   Guarda, por cada mesa, lo que el máster publica (sin secretos), quién ha entrado,
   si viene a la sesión y el chat del grupo. En una mesa, el máster se identifica con
   la clave que recibe al crearla y cada jugador con la suya; los jugadores no tienen
   cuenta. El máster sí puede tener una (usuario y contraseña) para guardar su panel
   entero y abrirlo desde otro dispositivo. De las claves solo se guarda un resumen:
   SHA-256 para las aleatorias y PBKDF2 para la contraseña. */

import "../../hoja.js";
import "../../nube.js";
import "../../turno.js";
import "../../recursos.js";
import "../../tienda.js";
import "../../guia.js";
import "../../sonido.js";
import "../../fechas.js";
import "../../vivo.js";
import "../../limites.js";
import "../../banderas.js";
import "../../origen.js";
import * as AVISOS from "../../servidor/avisos.mjs";
import { reservado } from "../../servidor/nombres.mjs";
import { activoDe } from "../../servidor/activo.mjs";

const HOJA = globalThis.HOJA;
const NUBE = globalThis.NUBE;
const TURNO = globalThis.TURNO;
const REC = globalThis.RECURSOS;
const TIE = globalThis.TIENDA;
const GUIA = globalThis.GUIA;
const SON = globalThis.SONIDO;
const FE = globalThis.FECHAS;
const VIVO = globalThis.VIVO;

export const LIM = {
  snap: 300000, // bytes de lo publicado
  texto: 600, // caracteres por mensaje
  nombre: 40,
  jugadores: 12,
  mensajes: 500, // se conservan los últimos
  porMinuto: 12, // mensajes por autor
  dmPorMinuto: 40, // el máster tira muchos dados seguidos en un combate
  mesas: 200,
  altasPorMinuto: 5, // jugadores nuevos por mesa
  mesaPorMinuto: 60, // mensajes por mesa, entre todos
  caduca: 30 * 864e5, // una mesa creada y nunca publicada se borra a los 30 días
  pagina: 100,
  panel: 1500000, // bytes del panel del máster (una fila de D1 admite 2 MB)
  cuentas: 50,
  claveMin: 10,
  fallos: 30, // intentos fallidos sobre una cuenta, desde cualquier IP, antes de bloquearla
  bloqueo: 15 * 60000, // ventana en la que se cuentan y lo que dura el bloqueo
  sesion: 90 * 864e5,
  equipos: 10, // navegadores que se recuerdan por cuenta
  equipo: 180 * 864e5, // un navegador que no entra en medio año deja de ser conocido
  fallosEquipo: 10, // intentos fallidos desde un navegador conocido, en la misma ventana que «bloqueo»
  frenoIp: 10, // intentos fallidos por IP en la ventana; menos que «fallos», para que una sola IP no bloquee una cuenta
  frenoVentana: 10 * 60000,
  altaDia: 100, // claves de alta falladas al día entre todas las IP: repartirse en muchas direcciones no da intentos sin fin
  vueltas: 100000, // PBKDF2
  tablero: 200000, // bytes del estado del tablero
  tableroImg: 1400000, // caracteres de la imagen del mapa
  ambImg: 700000, // caracteres de la imagen de ambientación del tablero
  trailer: 1900000, // caracteres del vídeo de la invitación: una fila de la base de datos no admite más de 2 MB
  jugadasPorMinuto: 40, // por jugador
  meshyImg: 1400000, meshyDia: 20, meshyDiaTotal: 60, meshyArchivo: 80000000,
  jugadasPorJugador: 30, jugadasPendientes: 300, // por mesa, hasta que la app del máster las recoge
  trazo: 200, // puntos por dibujo
  dados: 100, // dados por tirada
  pausa: 6 * 36e5, // una pausa olvidada se quita sola
  reaccion: 15000, // lo que se sirve: tres consultas del chat
  reaccionCada: 2000,
  moviles: 3, // móviles con avisos por jugador
  votoCada: 5 * 60000, // proponer fechas de una en una da un solo aviso
  pase: 10 * 60000, // lo que vale el código para seguir en otro sitio
  marcha: 150000, // ms que vale el aviso de sesión en marcha; el panel lo renueva cada 45 s, y cada 60 s en segundo plano
  habla: 25000, // ms que vale el aviso de que alguien habla por el micrófono; su página lo renueva cada 10 s
  modelo: 900000, // caracteres de una figura 3D ya reducida
  modelos: 16, // figuras por mesa
  sonido: 5 * 60000, // ms que vale lo que suena sin que la app del máster lo repita
  prueba: 2 * 3600000, // ms que vale una tirada pedida al móvil
  vista: 6 * 3600000, // ms que sigue en los móviles algo enseñado si el máster no lo retira
  notaGuia: 300, // caracteres de lo que pide cambiar quien rechaza una propuesta
  ficha: 9000, // bytes del personaje que envía un jugador, con sus conjuros y su equipo
  imagen: NUBE.MAX, // bytes de una imagen guardada en la cuenta
  imagenesCuenta: 300000000, // bytes de imágenes por cuenta: la base gratuita de D1 llega a 500 MB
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

const CABECERAS = { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", ...CORS };
function responder(estado, cuerpo) {
  return new Response(JSON.stringify(cuerpo), {
    status: estado,
    headers: CABECERAS,
  });
}
const bien = (data) => responder(200, { ok: true, data, error: null });
/* bien({ datos, ...resto }) cuando «datos» ya está escrito en JSON: se comprueba que se lee, pero no se vuelve a escribir. */
function conTexto(datos, resto) {
  let t = datos;
  try {
    JSON.parse(t);
  } catch (e) {
    t = "null";
  }
  return new Response('{"ok":true,"data":{"datos":' + t + "," + JSON.stringify(resto).slice(1) + ',"error":null}', { status: 200, headers: CABECERAS });
}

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
/* Compara sin cortar en la primera diferencia. */
function igual(a, b) {
  if (typeof a !== "string" || typeof b !== "string" || a.length !== b.length) return false;
  let d = 0;
  for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return d === 0;
}
async function derivar(clave, sal) {
  const k = await crypto.subtle.importKey("raw", new TextEncoder().encode(clave), "PBKDF2", false, ["deriveBits"]);
  const b = await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt: new TextEncoder().encode(sal), iterations: LIM.vueltas }, k, 256);
  return Array.from(new Uint8Array(b), (x) => x.toString(16).padStart(2, "0")).join("");
}
/* Código de recuperación: cuatro grupos de cinco, fácil de copiar a mano. */
function codigoRec() {
  const abc = "abcdefghjkmnpqrstuvwxyz23456789";
  const b = new Uint8Array(20);
  crypto.getRandomValues(b);
  const s = Array.from(b, (x) => abc[x % abc.length]).join("");
  return s.replace(/(.{5})(?=.)/g, "$1-");
}
function limpio(v, max) {
  if (typeof v !== "string") return "";
  // nombres y personajes: una sola línea, sin caracteres de control
  return v.replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\s+/g, " ").trim().slice(0, max);
}
const bytes = (t) => new TextEncoder().encode(t).length;
/* Nadie puede hacerse pasar por el máster con el nombre. */
function nombreLibre(n) {
  if (reservado(n)) throw new Fallo(400, "Ese nombre está reservado para el máster.");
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

function idMesa(id) {
  if (!/^[a-z0-9]{12}$/.test(id || "")) throw new Fallo(404, "Esa mesa no existe.");
  return id;
}
/* Lo publicado llega a 300 KB y casi ninguna petición lo usa: «snap» solo se lee si se pide. «fe» dice si lleva una votación de fechas. */
const sqlMesa = (db, id, conSnap) => db.prepare("SELECT id,clave," + (conSnap ? "snap," : "") + "t,instr(snap,'\"fe\":[')>0 AS fe FROM mesas WHERE id=?").bind(id);
/* La mesa y quién llama, en un viaje a la base: q es { dm:true } con la clave del máster, { j:fila } con la de un jugador, o null.
   Aquí no se lee nada más: lo que depende del permiso se pide después de comprobarlo. */
async function acceso(db, id, req, conSnap) {
  const tk = portador(req);
  const h = tk ? await resumen(tk) : "";
  const L = [sqlMesa(db, idMesa(id), conSnap)];
  if (h) L.push(db.prepare("SELECT id,nombre,pj,rsvp FROM jugadores WHERE mesa=? AND token=?").bind(id, h));
  const [m, j] = (await db.batch(L)).map((r) => r.results[0]);
  if (!m) throw new Fallo(404, "Esa mesa no existe.");
  return { mesa: m, q: h && h === m.clave ? { dm: true } : j ? { j } : null };
}
/* Los jugadores de la mesa. Los votos solo se leen si lo publicado lleva una votación: la lista se pide cada pocos segundos. */
function lecturaLista(db, mesa) {
  const L = [[db.prepare("SELECT j.id,j.nombre,j.pj,COALESCE(p.pj,'') AS pide,j.rsvp,d.c AS dado FROM jugadores j LEFT JOIN pedidos_pj p ON p.jugador=j.id AND p.mesa=j.mesa LEFT JOIN dados d ON d.jugador=j.id WHERE j.mesa=? ORDER BY j.t,j.rowid").bind(mesa.id), PEDIDOS, DADOS]];
  if (mesa.fe) L.push([db.prepare("SELECT jugador,v FROM votos WHERE mesa=?").bind(mesa.id), VOTOS]);
  return L;
}
function lista(filas, votos) {
  const L = filas.map(({ dado, ...j }) => (dado == null ? j : { ...j, dado }));
  if (!votos) return L;
  const de = new Map(votos.map((x) => [x.jugador, objeto(x.v)]));
  return L.map((j) => (de.has(j.id) ? { ...j, fe: de.get(j.id) } : j));
}
function objeto(t) {
  try {
    const o = JSON.parse(t);
    return o && typeof o === "object" ? o : {};
  } catch (e) {
    return {};
  }
}
/* Tablas que se crean la primera vez que hacen falta, para no obligar a migrar la base de datos a mano. */
async function conTabla(db, nombre, sql, fn) {
  try {
    return await fn();
  } catch (e) {
    if (!new RegExp("no such table: " + nombre, "i").test(String(e && e.message))) throw e;
    await db.prepare(sql).run();
    return await fn();
  }
}
/* Varias sentencias en un solo viaje: L es una lista de [sentencia, ...las tablas suyas que pueden faltar], y devuelve lo de cada una.
   Un batch de D1 es una transacción: si falta una tabla no queda nada hecho, se crean las que falten y se repite entero. */
async function deUnViaje(db, L) {
  const pide = () => db.batch(L.map((x) => x[0]));
  try {
    return await pide();
  } catch (e) {
    const falta = /no such table: (\w+)/i.exec(String(e && e.message));
    const tablas = [...new Set(L.flatMap((x) => x.slice(1)))];
    if (!falta || !tablas.some((sql) => sql.startsWith("CREATE TABLE IF NOT EXISTS " + falta[1] + " "))) throw e;
    await db.batch(tablas.map((sql) => db.prepare(sql)));
    return await pide();
  }
}
const PEDIDOS = "CREATE TABLE IF NOT EXISTS pedidos_pj (jugador TEXT PRIMARY KEY, mesa TEXT NOT NULL, pj TEXT NOT NULL, t INTEGER NOT NULL)";
const conPedidos = (db, fn) => conTabla(db, "pedidos_pj", PEDIDOS, fn);
const DADOS = "CREATE TABLE IF NOT EXISTS dados (jugador TEXT PRIMARY KEY, mesa TEXT NOT NULL, c INTEGER NOT NULL)";
const conDados = (db, fn) => conTabla(db, "dados", DADOS, fn);
const PRACTICAS = "CREATE TABLE IF NOT EXISTS practicas (jugador TEXT PRIMARY KEY, mesa TEXT NOT NULL, v INTEGER NOT NULL)";
const conPracticas = (db, fn) => conTabla(db, "practicas", PRACTICAS, fn);
const TAREAS = "CREATE TABLE IF NOT EXISTS tareas_meshy (id TEXT PRIMARY KEY, mesa TEXT NOT NULL, t INTEGER NOT NULL)";
const HABLANDO = "CREATE TABLE IF NOT EXISTS hablando (jugador TEXT PRIMARY KEY, mesa TEXT NOT NULL, t INTEGER NOT NULL)";
const MARCHA = "CREATE TABLE IF NOT EXISTS marcha (mesa TEXT PRIMARY KEY, d TEXT NOT NULL, t INTEGER NOT NULL)";
const conMarcha = (db, fn) => conTabla(db, "marcha", MARCHA, fn);
const conHablando = (db, fn) => conTabla(db, "hablando", HABLANDO, fn);
const conTareas = (db, fn) => conTabla(db, "tareas_meshy", TAREAS, fn);
function soloDm(q) {
  if (!q || !q.dm) throw new Fallo(403, "Solo el máster puede hacer esto.");
}
function miembro(q) {
  if (!q) throw new Fallo(401, "Entra en la mesa antes.");
}

const ACT = activoDe({ Fallo, bien, cuerpo, objeto, azar, deUnViaje, soloDm, soloJugador, conVentaja, ponerMensaje, conPruebas: (db, fn) => conPruebas(db, fn) });

/* ---- freno por IP: quien falla muchas veces seguidas espera ---- */
function ipDe(req) {
  return (req.headers.get("cf-connecting-ip") || "local").slice(0, 60);
}
/* Cuenta el intento antes de comprobar nada y en una sola sentencia: así, cien peticiones
   a la vez no leen todas «cero fallos». Si acierta, acierto() lo descuenta. */
async function intento(db, req) {
  const ahora = Date.now();
  const desde = ahora - LIM.frenoVentana;
  const f = await db
    .prepare("INSERT INTO frenos(k,n,t) VALUES(?,1,?) ON CONFLICT(k) DO UPDATE SET n=CASE WHEN t>? THEN n+1 ELSE 1 END, t=CASE WHEN t>? THEN t ELSE excluded.t END RETURNING n")
    .bind(ipDe(req), ahora, desde, desde)
    .first();
  if (f && f.n > LIM.frenoIp) throw new Fallo(429, "Demasiados intentos fallidos. Espera diez minutos.");
  if (f && f.n === 1) await db.prepare("DELETE FROM frenos WHERE t<? AND k NOT LIKE 'meshy:%' AND k NOT LIKE 'alta:%'").bind(desde).run();
}
async function acierto(db, req) {
  await db.prepare("UPDATE frenos SET n=n-1 WHERE k=? AND n>0").bind(ipDe(req)).run();
}
/* Dar de alta (una mesa o una cuenta) exige la clave de alta, si el servidor la tiene. */
async function exigirAlta(db, env, req, alta) {
  if (!env.CLAVE_ALTA) return;
  await intento(db, req);
  /* Además del freno por IP, un tope diario entre todas: quien reparte los intentos en muchas direcciones se queda sin ellos igual. */
  const hoy = Date.now() - 864e5;
  const g = await db.prepare("SELECT n FROM frenos WHERE k='alta:*' AND t>?").bind(hoy).first();
  if (g && g.n >= LIM.altaDia) throw new Fallo(429, "Demasiadas claves de alta falladas hoy. Prueba mañana.");
  if (!igual(await resumen(String(alta || "")), await resumen(env.CLAVE_ALTA))) {
    await db
      .prepare("INSERT INTO frenos(k,n,t) VALUES('alta:*',1,?) ON CONFLICT(k) DO UPDATE SET n=CASE WHEN t>? THEN n+1 ELSE 1 END, t=CASE WHEN t>? THEN t ELSE excluded.t END")
      .bind(Date.now(), hoy, hoy)
      .run();
    throw new Fallo(403, "La clave de alta no es correcta.");
  }
  await acierto(db, req);
}

/* ---- cuenta del máster ---- */
function usuarioDe(v) {
  const u = typeof v === "string" ? v.trim().toLowerCase() : "";
  if (!/^[a-z0-9][a-z0-9._-]{2,29}$/.test(u)) throw new Fallo(400, "El usuario tiene de 3 a 30 caracteres: letras sin tilde, números, punto o guion.");
  return u;
}
function claveDe(v) {
  if (typeof v !== "string" || v.length < LIM.claveMin || v.length > 200) throw new Fallo(400, "La contraseña tiene que tener al menos " + LIM.claveMin + " caracteres.");
  return v;
}
async function abrirSesion(db, cuenta) {
  const token = "s_" + azar(24);
  const ahora = Date.now();
  await db.batch([
    db.prepare("DELETE FROM sesiones WHERE caduca<?").bind(ahora),
    db.prepare("INSERT INTO sesiones(token,cuenta,caduca) VALUES(?,?,?)").bind(await resumen(token), cuenta, ahora + LIM.sesion),
  ]);
  return token;
}
/* Navegadores que ya han entrado en la cuenta. Con su clave no les afecta el bloqueo que provoquen otros:
   tienen su propia cuenta de fallos. No abre nada por sí sola, la contraseña hace falta igual. */
const EQUIPOS = "CREATE TABLE IF NOT EXISTS equipos (token TEXT PRIMARY KEY, cuenta TEXT NOT NULL, t INTEGER NOT NULL, fallos INTEGER NOT NULL DEFAULT 0, tfallo INTEGER NOT NULL DEFAULT 0)";
const conEquipos = (db, fn) => conTabla(db, "equipos", EQUIPOS, fn);
const equipoDe = (v) => (typeof v === "string" && /^e_[0-9a-f]{48}$/.test(v) ? v : "");
const SUMA_FALLO = "fallos=CASE WHEN tfallo>? THEN fallos+1 ELSE 1 END, tfallo=CASE WHEN tfallo>? THEN tfallo ELSE ? END";
/* Apunta el intento en el navegador conocido y dice cuántos lleva, o null si no lo es de esa cuenta. */
async function intentoEquipo(db, cuenta, equipo, ahora) {
  const desde = ahora - LIM.bloqueo;
  const h = await resumen(equipo || "e_");
  return await conEquipos(db, () =>
    db.prepare("UPDATE equipos SET " + SUMA_FALLO + " WHERE token=? AND cuenta=? AND t>? RETURNING fallos").bind(desde, desde, ahora, h, cuenta, ahora - LIM.equipo).first()
  );
}
/* Deja este navegador como conocido, sea nuevo o no, y devuelve su clave. */
async function recordarEquipo(db, cuenta, equipo) {
  const ahora = Date.now();
  if (equipo) {
    const h = await resumen(equipo);
    const r = await conEquipos(db, () =>
      db.prepare("UPDATE equipos SET t=?,fallos=0,tfallo=0 WHERE token=? AND cuenta=? AND t>? RETURNING cuenta").bind(ahora, h, cuenta, ahora - LIM.equipo).first()
    );
    if (r) return equipo;
  }
  const nuevo = "e_" + azar(24);
  await conEquipos(db, async () => db.prepare("INSERT INTO equipos(token,cuenta,t) VALUES(?,?,?)").bind(await resumen(nuevo), cuenta, ahora).run());
  await db.prepare("DELETE FROM equipos WHERE t<? OR (cuenta=? AND token NOT IN (SELECT token FROM equipos WHERE cuenta=? ORDER BY t DESC,rowid DESC LIMIT ?))").bind(ahora - LIM.equipo, cuenta, cuenta, LIM.equipos).run();
  return nuevo;
}
const olvidarEquipos = (db, cuenta) => conEquipos(db, () => db.prepare("DELETE FROM equipos WHERE cuenta=?").bind(cuenta).run());
/* La cuenta de quien llama, o null. «mas» añade en el mismo viaje datos de esa misma cuenta: { campos, junta, args }. */
async function sesionDe(db, req, mas) {
  const tk = portador(req);
  if (!/^s_[0-9a-f]{48}$/.test(tk)) return null;
  const { campos, junta, args } = mas || { campos: "", junta: "", args: [] };
  return await db
    .prepare("SELECT c.id,c.usuario,c.sal,c.clave" + campos + " FROM sesiones s JOIN cuentas c ON c.id=s.cuenta" + junta + " WHERE s.token=? AND s.caduca>?")
    .bind(...args, await resumen(tk), Date.now())
    .first();
}
async function conSesion(db, req, mas) {
  const c = await sesionDe(db, req, mas);
  if (!c) throw new Fallo(401, "La sesión ha caducado. Vuelve a entrar con tu usuario y contraseña.");
  return c;
}
async function registrar(db, env, req) {
  // sin clave de alta el registro quedaría abierto a cualquiera, y diría qué usuarios existen
  if (!env.CLAVE_ALTA) throw new Fallo(403, "Este servidor no admite cuentas: le falta la clave de alta.");
  const b = await cuerpo(req, 2000);
  await exigirAlta(db, env, req, b.alta);
  const usuario = usuarioDe(b.usuario);
  const clave = claveDe(b.clave);
  const n = await db.prepare("SELECT COUNT(*) AS n FROM cuentas").first();
  if (n && n.n >= LIM.cuentas) throw new Fallo(429, "Este servidor ya no admite más cuentas.");
  if (await db.prepare("SELECT id FROM cuentas WHERE usuario=?").bind(usuario).first()) throw new Fallo(409, "Ese usuario ya existe.");
  const id = azar(8);
  const sal = azar(16);
  const rec = codigoRec();
  await db
    .prepare("INSERT INTO cuentas(id,usuario,sal,clave,rec,fallos,tfallo,creada) VALUES(?,?,?,?,?,0,0,?)")
    .bind(id, usuario, sal, await derivar(clave, sal), await resumen(rec), Date.now())
    .run();
  return bien({ usuario, token: await abrirSesion(db, id), rec, equipo: await recordarEquipo(db, id, "") });
}
/* Comprueba un secreto de la cuenta (contraseña o código de recuperación). Cada intento se
   apunta antes de comprobar, por IP y por cuenta. Una cuenta con demasiados fallos en un
   cuarto de hora responde como si el secreto fuera erróneo: quien prueba no sabe si existe. */
async function comprobar(db, req, usuario, acierta, equipo) {
  await intento(db, req);
  const c = await db.prepare("SELECT id,usuario,sal,clave,rec FROM cuentas WHERE usuario=?").bind(usuario).first();
  const ahora = Date.now();
  const desde = ahora - LIM.bloqueo;
  const eq = await intentoEquipo(db, c ? c.id : "", equipo, ahora);
  let n = eq ? eq.fallos : 0;
  if (c && !eq) {
    const r = await db.prepare("UPDATE cuentas SET " + SUMA_FALLO + " WHERE id=? RETURNING fallos").bind(desde, desde, ahora, c.id).first();
    n = r ? r.fallos : 0;
  }
  // si el usuario no existe se hace el mismo trabajo, para que la respuesta tarde lo mismo
  const ok = await acierta(c || { sal: "0000", clave: "", rec: "" });
  if (!c || !ok || n > (eq ? LIM.fallosEquipo : LIM.fallos)) return null;
  // entrar desde un navegador conocido no pone a cero los fallos de los demás
  if (!eq) await db.prepare("UPDATE cuentas SET fallos=0,tfallo=0 WHERE id=?").bind(c.id).run();
  await acierto(db, req);
  return c;
}
async function entrarCuenta(db, req) {
  const b = await cuerpo(req, 2000);
  const usuario = typeof b.usuario === "string" ? b.usuario.trim().toLowerCase().slice(0, 30) : "";
  const clave = typeof b.clave === "string" ? b.clave.slice(0, 200) : "";
  const equipo = equipoDe(b.equipo);
  const c = await comprobar(db, req, usuario, async (x) => igual(await derivar(clave, x.sal), x.clave), equipo);
  if (!c) throw new Fallo(401, "Usuario o contraseña incorrectos. Tras muchos fallos seguidos, la cuenta no admite intentos durante un cuarto de hora.");
  return bien({ usuario: c.usuario, token: await abrirSesion(db, c.id), equipo: await recordarEquipo(db, c.id, equipo) });
}
async function recuperar(db, req) {
  const b = await cuerpo(req, 2000);
  const usuario = typeof b.usuario === "string" ? b.usuario.trim().toLowerCase().slice(0, 30) : "";
  const rec = typeof b.rec === "string" ? b.rec.trim().toLowerCase().slice(0, 40) : "";
  const clave = claveDe(b.clave);
  const c = await comprobar(db, req, usuario, async (x) => igual(await resumen(rec), x.rec), equipoDe(b.equipo));
  if (!c) throw new Fallo(401, "El usuario o el código de recuperación no son correctos.");
  const sal = azar(16);
  const nuevo = codigoRec();
  await db.batch([
    db.prepare("UPDATE cuentas SET sal=?,clave=?,rec=? WHERE id=?").bind(sal, await derivar(clave, sal), await resumen(nuevo), c.id),
    db.prepare("DELETE FROM sesiones WHERE cuenta=?").bind(c.id),
  ]);
  await olvidarEquipos(db, c.id);
  return bien({ usuario: c.usuario, token: await abrirSesion(db, c.id), rec: nuevo, equipo: await recordarEquipo(db, c.id, "") });
}
async function salir(db, req) {
  const tk = portador(req);
  if (tk) await db.prepare("DELETE FROM sesiones WHERE token=?").bind(await resumen(tk)).run();
  return bien({});
}
/* Cierra las sesiones de la cuenta en los demás navegadores y deja de reconocerlos. */
async function cerrarOtras(db, req) {
  const c = await conSesion(db, req);
  const b = await cuerpo(req, 2000);
  const r = await db.prepare("DELETE FROM sesiones WHERE cuenta=? AND token<>?").bind(c.id, await resumen(portador(req))).run();
  const mio = await resumen(equipoDe(b.equipo));
  await conEquipos(db, () => db.prepare("DELETE FROM equipos WHERE cuenta=? AND token<>?").bind(c.id, mio).run());
  return bien({ cerradas: (r && r.meta && r.meta.changes) || 0 });
}
async function borrarCuenta(db, req) {
  const c = await conSesion(db, req);
  const b = await cuerpo(req, 2000);
  const clave = typeof b.clave === "string" ? b.clave.slice(0, 200) : "";
  if (!(await comprobar(db, req, c.usuario, async (x) => igual(await derivar(clave, x.sal), x.clave), equipoDe(b.equipo)))) throw new Fallo(403, "La contraseña no es correcta.");
  await conImagenes(db, () => db.prepare("DELETE FROM imagenes WHERE cuenta=?").bind(c.id).run());
  await olvidarEquipos(db, c.id);
  await db.batch([
    db.prepare("DELETE FROM paneles WHERE cuenta=?").bind(c.id),
    db.prepare("DELETE FROM sesiones WHERE cuenta=?").bind(c.id),
    db.prepare("DELETE FROM cuentas WHERE id=?").bind(c.id),
  ]);
  return bien({});
}
async function leerPanel(db, req, url) {
  const tiene = url.searchParams.get("v");
  // quien ya tiene esa versión no vuelve a descargarla: el panel ni sale de la base
  const p = await conSesion(db, req, {
    campos: ",p.v,p.t,CASE WHEN CAST(p.v AS TEXT)=? THEN NULL ELSE p.datos END AS datos",
    junta: " LEFT JOIN paneles p ON p.cuenta=c.id",
    args: [tiene],
  });
  if (p.v == null) return bien({ datos: null, v: 0, t: 0 });
  if (String(p.v) === tiene) return bien({ igual: true, v: p.v, t: p.t });
  return conTexto(p.datos, { v: p.v, t: p.t });
}
async function guardarPanel(db, req) {
  const c = await conSesion(db, req);
  const b = await cuerpo(req, LIM.panel + 2000);
  if (!b.datos || typeof b.datos !== "object" || Array.isArray(b.datos)) throw new Fallo(400, "Falta el panel.");
  const s = JSON.stringify(b.datos);
  if (bytes(s) > LIM.panel) throw new Fallo(413, "El panel ocupa demasiado para guardarlo en el servidor.");
  const base = Number.isInteger(b.v) ? b.v : -1;
  const t = Date.now();
  if (b.forzar !== true) {
    // la propia escritura comprueba la versión: si otro dispositivo ha guardado antes, no cambia ninguna fila
    const r = base === 0 ? await panelNuevo(db, c.id, s, t).run() : await panelSobre(db, c.id, s, t, base).run();
    if (r.meta.changes === 0) throw new Fallo(409, "El panel se ha guardado desde otro dispositivo.");
    return bien({ v: base + 1, t });
  }
  // b.forzar es la respuesta del máster a «quédate con lo de este dispositivo»
  const p = await db.prepare("SELECT v FROM paneles WHERE cuenta=?").bind(c.id).first();
  const actual = p ? p.v : 0;
  const r = p ? await panelSobre(db, c.id, s, t, actual).run() : await panelNuevo(db, c.id, s, t).run();
  if (r.meta.changes === 0) throw new Fallo(409, "El panel se ha guardado desde otro dispositivo.");
  return bien({ v: actual + 1, t });
}
/* El primer guardado de la cuenta y los siguientes. Ninguno escribe si la versión no es la esperada. */
const panelNuevo = (db, cuenta, s, t) => db.prepare("INSERT OR IGNORE INTO paneles(cuenta,datos,v,t) VALUES(?,?,1,?)").bind(cuenta, s, t);
const panelSobre = (db, cuenta, s, t, v) => db.prepare("UPDATE paneles SET datos=?,v=?,t=? WHERE cuenta=? AND v=?").bind(s, v + 1, t, cuenta, v);

/* ---- imágenes de la cuenta del máster (nube.js) ----
   Retratos, cuerpos enteros, objetos, mapas y ambientaciones que el navegador guarda en IndexedDB.
   Aquí quedan a salvo de que se borre el navegador y llegan a cualquier dispositivo con la misma cuenta.
   La tabla se crea sola la primera vez, como la de fichas. */
const IMAGENES = "CREATE TABLE IF NOT EXISTS imagenes (cuenta TEXT NOT NULL, k TEXT NOT NULL, tipo TEXT NOT NULL, datos BLOB NOT NULL, n INTEGER NOT NULL, t INTEGER NOT NULL, PRIMARY KEY (cuenta, k))";
async function conImagenes(db, fn) {
  try {
    return await fn();
  } catch (e) {
    if (!/no such table: imagenes/i.test(String(e && e.message))) throw e;
    await db.prepare(IMAGENES).run();
    return await fn();
  }
}
function claveImagen(k) {
  let x = "";
  try {
    x = decodeURIComponent(k || "");
  } catch (e) {
    x = "";
  }
  const c = NUBE.clave(x);
  if (!c) throw new Fallo(400, "El nombre de la imagen no es válido.");
  return c;
}
async function listarImagenes(db, req) {
  const c = await conSesion(db, req);
  const r = await conImagenes(db, () => db.prepare("SELECT k,n,t FROM imagenes WHERE cuenta=? ORDER BY k").bind(c.id).all());
  const lista = (r.results || []).map((x) => ({ k: x.k, n: x.n, t: x.t }));
  return bien({ lista, total: lista.reduce((a, x) => a + x.n, 0), tope: LIM.imagenesCuenta });
}
async function subirImagen(db, req, k) {
  const c = await conSesion(db, req);
  if (Number(req.headers.get("content-length")) > LIM.imagen) throw new Fallo(413, "La imagen pasa de 1,9 MB.");
  const datos = new Uint8Array(await req.arrayBuffer());
  if (datos.length > LIM.imagen) throw new Fallo(413, "La imagen pasa de 1,9 MB.");
  const tipo = NUBE.tipo(datos, k);
  if (!tipo) throw new Fallo(415, NUBE.esFigura(k) ? "Eso no es una figura 3D de la app." : "Solo se guardan imágenes JPEG, PNG, WebP o GIF.");
  const uso = await conImagenes(db, () => db.prepare("SELECT COALESCE(SUM(n),0) AS total FROM imagenes WHERE cuenta=? AND k<>?").bind(c.id, k).first());
  if ((uso ? uso.total : 0) + datos.length > LIM.imagenesCuenta) throw new Fallo(507, "Tu cuenta no tiene más espacio para imágenes.");
  const t = Date.now();
  await db.prepare("INSERT OR REPLACE INTO imagenes(cuenta,k,tipo,datos,n,t) VALUES(?,?,?,?,?,?)").bind(c.id, k, tipo, datos, datos.length, t).run();
  return bien({ k, n: datos.length, t });
}
async function verImagenCuenta(db, req, k) {
  const c = await conSesion(db, req);
  const f = await conImagenes(db, () => db.prepare("SELECT tipo,datos FROM imagenes WHERE cuenta=? AND k=?").bind(c.id, k).first());
  if (!f) throw new Fallo(404, "Esa imagen no está en tu cuenta.");
  // D1 devuelve los BLOB como lista de números; SQLite local, como Uint8Array
  return new Response(new Uint8Array(f.datos), { status: 200, headers: { ...CORS, "content-type": f.tipo, "x-content-type-options": "nosniff", "cache-control": "no-store" } });
}
async function borrarImagen(db, req, k) {
  const c = await conSesion(db, req);
  await conImagenes(db, () => db.prepare("DELETE FROM imagenes WHERE cuenta=? AND k=?").bind(c.id, k).run());
  return bien({});
}

async function crearMesa(db, env, req) {
  const b = await cuerpo(req, 2000);
  // con sesión de máster no hace falta repetir la clave de alta: ya se pidió al registrarse
  if (!(await sesionDe(db, req))) await exigirAlta(db, env, req, b.alta);
  await db.prepare("DELETE FROM mesas WHERE t=0 AND creada<?").bind(Date.now() - LIM.caduca).run();
  /* Lo que colgaba de una mesa que ya no existe se va con ella: nombres, chat, figuras y tablero no se quedan huérfanos. */
  try {
    await db.batch(["jugadas", "tableros", "modelos", "mensajes", "jugadores"].map((t) => db.prepare("DELETE FROM " + t + " WHERE mesa NOT IN (SELECT id FROM mesas)")));
  } catch (e) {
    console.error("limpieza de mesas caducadas:", e && e.message); // la limpieza no impide crear la mesa
  }
  try {
    await conAmbientes(db, () => db.prepare("DELETE FROM ambientes WHERE mesa NOT IN (SELECT id FROM mesas)").run());
    await conRetratos(db, () => db.prepare("DELETE FROM retratos WHERE mesa NOT IN (SELECT id FROM mesas)").run());
    await conTrailers(db, () => db.prepare("DELETE FROM trailers WHERE mesa NOT IN (SELECT id FROM mesas)").run());
    await conRecursos(db, () => db.batch([db.prepare("DELETE FROM recursos WHERE mesa NOT IN (SELECT id FROM mesas)"), db.prepare("DELETE FROM usos WHERE mesa NOT IN (SELECT id FROM mesas)")]));
    await conNotas(db, () => db.prepare("DELETE FROM notas WHERE mesa NOT IN (SELECT id FROM mesas)").run());
    await conSonidos(db, () => db.prepare("DELETE FROM sonidos WHERE mesa NOT IN (SELECT id FROM mesas)").run());
    await conVotos(db, () => db.prepare("DELETE FROM votos WHERE mesa NOT IN (SELECT id FROM mesas)").run());
    await conVistas(db, () => db.prepare("DELETE FROM vistas WHERE mesa NOT IN (SELECT id FROM mesas)").run());
    await conPruebas(db, () => db.prepare("DELETE FROM pruebas WHERE mesa NOT IN (SELECT id FROM mesas)").run());
    await conDados(db, () => db.prepare("DELETE FROM dados WHERE mesa NOT IN (SELECT id FROM mesas)").run());
    await conPracticas(db, () => db.prepare("DELETE FROM practicas WHERE mesa NOT IN (SELECT id FROM mesas)").run());
    await conBanderas(db, () => db.prepare("DELETE FROM banderas WHERE mesa NOT IN (SELECT id FROM mesas)").run());
    await conLimites(db, () => db.prepare("DELETE FROM limites WHERE mesa NOT IN (SELECT id FROM mesas)").run());
    await conOrigenes(db, () => db.prepare("DELETE FROM origenes WHERE mesa NOT IN (SELECT id FROM mesas)").run());
    await conPausas(db, () => db.prepare("DELETE FROM pausas WHERE mesa NOT IN (SELECT id FROM mesas)").run());
    await conMarcha(db, () => db.prepare("DELETE FROM marcha WHERE mesa NOT IN (SELECT id FROM mesas)").run());
    await ACT.huerfanos(db);
    await deUnViaje(db, [[db.prepare("DELETE FROM chat_cuentas WHERE mesa NOT IN (SELECT id FROM mesas)"), CHAT_CUENTAS]]);
    await conReacciones(db, () => db.prepare("DELETE FROM reacciones WHERE mesa NOT IN (SELECT id FROM mesas)").run());
    await conAvisos(db, () => db.prepare("DELETE FROM avisos WHERE mesa NOT IN (SELECT id FROM mesas)").run());
    await conPases(db, () => db.prepare("DELETE FROM pases WHERE mesa NOT IN (SELECT id FROM mesas) OR t<?").bind(Date.now() - LIM.pase).run());
  } catch (e) {
    console.error("limpieza de ambientaciones:", e && e.message);
  }
  const n = await db.prepare("SELECT COUNT(*) AS n FROM mesas").first();
  if (n && n.n >= LIM.mesas) throw new Fallo(429, "Este servidor ya no admite más mesas.");
  const id = codigo();
  const clave = "d_" + azar(24);
  const ahora = Date.now();
  await db.prepare("INSERT INTO mesas(id,clave,snap,t,creada) VALUES(?,?,?,?,?)").bind(id, await resumen(clave), "", 0, ahora).run();
  return bien({ id, clave });
}

/* El día de la próxima sesión que lleva algo publicado, o "". */
function diaDe(snap) {
  const d = snap && snap.next && typeof snap.next === "object" ? snap.next.date : "";
  return typeof d === "string" ? d : "";
}
async function publicar(db, mesa, req, avisa) {
  const b = await cuerpo(req, LIM.snap + 2000);
  if (!b.snap || typeof b.snap !== "object" || Array.isArray(b.snap)) throw new Fallo(400, "Falta lo que se publica.");
  const s = JSON.stringify(b.snap);
  if (bytes(s) > LIM.snap) throw new Fallo(413, "Lo publicado ocupa demasiado. Quita páginas o texto.");
  const t = Date.now();
  const pon = db.prepare("UPDATE mesas SET snap=?,t=? WHERE id=?").bind(s, t, mesa.id);
  // «Voy» se dijo para un día concreto: si ese día cambia o se quita, se vuelve a preguntar. Poner fecha donde no la había
  // conserva las respuestas, que es también lo que pasa al fijar una fecha votada.
  const antes = diaDe(objeto(mesa.snap || "{}"));
  if (antes && antes !== diaDe(b.snap)) await db.batch([pon, db.prepare("UPDATE jugadores SET rsvp='' WHERE mesa=?").bind(mesa.id)]);
  else await pon.run();
  await avisa(() => avisarCambios(db, mesa, b.snap, avisa.pedir));
  return bien({ t });
}

async function verMesa(db, mesa) {
  let snap = null;
  try {
    snap = mesa.snap ? JSON.parse(mesa.snap) : null;
  } catch (e) {
    snap = null;
  }
  const [filas, votos] = (await deUnViaje(db, lecturaLista(db, mesa))).map((r) => r.results);
  return bien({ snap, t: mesa.t, jugadores: lista(filas, votos) });
}

async function borrarMesa(db, mesa) {
  await conAvisos(db, () => db.prepare("DELETE FROM avisos WHERE mesa=?").bind(mesa.id).run());
  await conPases(db, () => db.prepare("DELETE FROM pases WHERE mesa=?").bind(mesa.id).run());
  await conFichas(db, () => db.prepare("DELETE FROM fichas WHERE mesa=?").bind(mesa.id).run());
  await conGuias(db, () => db.prepare("DELETE FROM guias WHERE mesa=?").bind(mesa.id).run());
  await conPedidos(db, () => db.prepare("DELETE FROM pedidos_pj WHERE mesa=?").bind(mesa.id).run());
  await conTareas(db, () => db.prepare("DELETE FROM tareas_meshy WHERE mesa=?").bind(mesa.id).run());
  await conHablando(db, () => db.prepare("DELETE FROM hablando WHERE mesa=?").bind(mesa.id).run());
  await conAmbientes(db, () => db.prepare("DELETE FROM ambientes WHERE mesa=?").bind(mesa.id).run());
  await conRetratos(db, () => db.prepare("DELETE FROM retratos WHERE mesa=?").bind(mesa.id).run());
  await conTrailers(db, () => db.prepare("DELETE FROM trailers WHERE mesa=?").bind(mesa.id).run());
  await conRecursos(db, () => db.batch([db.prepare("DELETE FROM recursos WHERE mesa=?").bind(mesa.id), db.prepare("DELETE FROM usos WHERE mesa=?").bind(mesa.id)]));
  await conNotas(db, () => db.prepare("DELETE FROM notas WHERE mesa=?").bind(mesa.id).run());
  await conSonidos(db, () => db.prepare("DELETE FROM sonidos WHERE mesa=?").bind(mesa.id).run());
  await conVotos(db, () => db.prepare("DELETE FROM votos WHERE mesa=?").bind(mesa.id).run());
  await conVistas(db, () => db.prepare("DELETE FROM vistas WHERE mesa=?").bind(mesa.id).run());
  await conPruebas(db, () => db.prepare("DELETE FROM pruebas WHERE mesa=?").bind(mesa.id).run());
  await conDados(db, () => db.prepare("DELETE FROM dados WHERE mesa=?").bind(mesa.id).run());
  await conPracticas(db, () => db.prepare("DELETE FROM practicas WHERE mesa=?").bind(mesa.id).run());
  await conBanderas(db, () => db.prepare("DELETE FROM banderas WHERE mesa=?").bind(mesa.id).run());
  await conLimites(db, () => db.prepare("DELETE FROM limites WHERE mesa=?").bind(mesa.id).run());
  await conOrigenes(db, () => db.prepare("DELETE FROM origenes WHERE mesa=?").bind(mesa.id).run());
  await quitarPausa(db, mesa);
  await ACT.deMesa(db, mesa);
  await conMarcha(db, () => db.prepare("DELETE FROM marcha WHERE mesa=?").bind(mesa.id).run());
  await conReacciones(db, () => db.prepare("DELETE FROM reacciones WHERE mesa=?").bind(mesa.id).run());
  await deUnViaje(db, [[db.prepare("DELETE FROM chat_cuentas WHERE mesa=?").bind(mesa.id), CHAT_CUENTAS]]);
  await db.batch([
    db.prepare("DELETE FROM jugadas WHERE mesa=?").bind(mesa.id),
    db.prepare("DELETE FROM tableros WHERE mesa=?").bind(mesa.id),
    db.prepare("DELETE FROM modelos WHERE mesa=?").bind(mesa.id),
    db.prepare("DELETE FROM mensajes WHERE mesa=?").bind(mesa.id),
    db.prepare("DELETE FROM jugadores WHERE mesa=?").bind(mesa.id),
    db.prepare("DELETE FROM mesas WHERE id=?").bind(mesa.id),
  ]);
  return bien({});
}

/* Un personaje, un jugador: quien lo lleva es quien mueve su ficha en el tablero. */
async function pjLibre(db, mesa, pj, yo) {
  if (!pj) return;
  const k = pj.toLowerCase();
  const r = await db.prepare("SELECT pj FROM jugadores WHERE mesa=? AND id<>?").bind(mesa.id, yo).all();
  if ((r.results || []).some((x) => String(x.pj || "").toLowerCase() === k)) throw new Fallo(409, "Ese personaje ya lo lleva otro jugador. Si es un error, pide al máster que lo saque de la mesa.");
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
  const pj = limpio(b.pj, LIM.nombre);
  await pjLibre(db, mesa, pj, "");
  const id = azar(6);
  const token = "j_" + azar(24);
  await db
    .prepare("INSERT INTO jugadores(id,mesa,token,nombre,pj,rsvp,t) VALUES(?,?,?,?,?,?,?)")
    .bind(id, mesa.id, await resumen(token), nombre, pj, "", Date.now())
    .run();
  return bien({ id, token });
}

/* Reacciones: una fila por persona, que se reescribe. Viven unos segundos y no pasan por el chat, que lee el máster IA. */
const REACCIONES = "CREATE TABLE IF NOT EXISTS reacciones (mesa TEXT NOT NULL, j TEXT NOT NULL, k TEXT NOT NULL, t INTEGER NOT NULL, PRIMARY KEY(mesa,j))";
const conReacciones = (db, fn) => conTabla(db, "reacciones", REACCIONES, fn);
const lecturaReacciones = (db, mesa) => [db.prepare("SELECT j,k,t FROM reacciones WHERE mesa=? AND t>? ORDER BY t").bind(mesa.id, Date.now() - LIM.reaccion), REACCIONES];
async function reaccionar(db, mesa, q, req) {
  miembro(q);
  const k = (await cuerpo(req, 200)).k, j = q.dm ? "dm" : q.j.id, t = Date.now();
  if (!VIVO.reac(k)) throw new Fallo(400, "Esa reacción no existe.");
  const antes = await conReacciones(db, () => db.prepare("SELECT t FROM reacciones WHERE mesa=? AND j=?").bind(mesa.id, j).first());
  if (antes && t - antes.t < LIM.reaccionCada) throw new Fallo(429, "Espera un par de segundos entre reacciones.");
  await db.prepare("INSERT OR REPLACE INTO reacciones(mesa,j,k,t) VALUES(?,?,?,?)").bind(mesa.id, j, k, t).run();
  return bien({ t });
}

/* Lo que sale del prólogo (origen.js): el máster lo manda a cada jugador, que contesta elemento por elemento. */
const ORIGENES = "CREATE TABLE IF NOT EXISTS origenes (jugador TEXT PRIMARY KEY, mesa TEXT NOT NULL, v TEXT NOT NULL)";
const conOrigenes = (db, fn) => conTabla(db, "origenes", ORIGENES, fn);
const leeOrigen = (f) => globalThis.ORIGEN.elementos(f ? objeto(f.v).L : []);
const origenDe = async (db, mesa, jid) => leeOrigen(await conOrigenes(db, () => db.prepare("SELECT v FROM origenes WHERE jugador=? AND mesa=?").bind(jid, mesa.id).first()));
const ponOrigen = (db, mesa, jid, L) => db.prepare("INSERT OR REPLACE INTO origenes(jugador,mesa,v) VALUES(?,?,?)").bind(jid, mesa.id, JSON.stringify({ L })).run();
async function verOrigen(db, mesa, q) {
  miembro(q);
  if (!q.dm) return bien({ L: await origenDe(db, mesa, q.j.id) });
  const r = await conOrigenes(db, () => db.prepare("SELECT jugador,v FROM origenes WHERE mesa=?").bind(mesa.id).all());
  return bien({ L: (r.results || []).map((f) => ({ j: f.jugador, L: leeOrigen(f) })) });
}
async function mandarOrigen(db, mesa, jid, req, avisa) {
  const L = globalThis.ORIGEN.elementos((await cuerpo(req, 12000)).L);
  if (!L.length) throw new Fallo(400, "No hay ninguna propuesta que mandar.");
  if (!(await db.prepare("SELECT id FROM jugadores WHERE id=? AND mesa=?").bind(jid, mesa.id).first())) throw new Fallo(404, "Ese jugador ya no está en la mesa.");
  const antes = await origenDe(db, mesa, jid);
  const v = globalThis.ORIGEN.junta(antes, L);
  await ponOrigen(db, mesa, jid, v);
  if (v.some((e) => !e.st && !antes.some((x) => x.id === e.id && !x.st))) await avisa(async () => mandarAviso(db, mesa, (await movilesDe(db, mesa)).filter((s) => s.jugador === jid), AVISOS.ORIGEN, avisa.pedir));
  return bien({ L: v });
}
async function responderOrigen(db, mesa, q, req) {
  miembro(q);
  if (q.dm) throw new Fallo(403, "Esto lo contesta cada jugador.");
  const b = await cuerpo(req, 12000), L = await origenDe(db, mesa, q.j.id);
  if (!L.some((e) => !e.st)) throw new Fallo(404, "No tienes ninguna propuesta pendiente.");
  const v = globalThis.ORIGEN.responde(L, b.r);
  await ponOrigen(db, mesa, q.j.id, v);
  return bien({ L: v });
}

/* Avisos con la app cerrada: una fila por móvil que los ha pedido. La llave del servidor se crea sola la primera vez. */
const AVISOS_T = "CREATE TABLE IF NOT EXISTS avisos (punto TEXT NOT NULL, jugador TEXT NOT NULL, mesa TEXT NOT NULL, p TEXT NOT NULL, a TEXT NOT NULL, t INTEGER NOT NULL, voto INTEGER NOT NULL DEFAULT 0, PRIMARY KEY(punto,jugador))";
const conAvisos = (db, fn) => conTabla(db, "avisos", AVISOS_T, fn);
const LLAVES_T = "CREATE TABLE IF NOT EXISTS llaves_aviso (id INTEGER PRIMARY KEY CHECK(id=1), pub TEXT NOT NULL, jwk TEXT NOT NULL)";
const conLlaves = (db, fn) => conTabla(db, "llaves_aviso", LLAVES_T, fn);
async function llavesDe(db) {
  const lee = () => conLlaves(db, () => db.prepare("SELECT pub,jwk FROM llaves_aviso WHERE id=1").first());
  let f = await lee();
  if (!f) {
    const n = await AVISOS.llaves();
    // si dos peticiones la crean a la vez, vale la primera
    await db.prepare("INSERT OR IGNORE INTO llaves_aviso(id,pub,jwk) VALUES(1,?,?)").bind(n.pub, JSON.stringify(n.jwk)).run();
    f = await lee();
  }
  return { pub: f.pub, jwk: JSON.parse(f.jwk) };
}
function soloJugador(q) {
  miembro(q);
  if (q.dm) throw new Fallo(403, "Esto es para los jugadores de la mesa.");
}
async function ponerAviso(db, mesa, q, req) {
  soloJugador(q);
  const s = AVISOS.suscripcion(await cuerpo(req, 3000));
  if (!s) throw new Fallo(400, "Este navegador no ha dado una dirección de avisos válida.");
  await conAvisos(db, () => db.prepare("INSERT INTO avisos(punto,jugador,mesa,p,a,t) VALUES(?,?,?,?,?,?) ON CONFLICT(punto,jugador) DO UPDATE SET p=excluded.p,a=excluded.a,t=excluded.t").bind(s.e, q.j.id, mesa.id, s.p, s.a, Date.now()).run());
  await db.prepare("DELETE FROM avisos WHERE jugador=? AND punto NOT IN (SELECT punto FROM avisos WHERE jugador=? ORDER BY t DESC,rowid DESC LIMIT ?)").bind(q.j.id, q.j.id, LIM.moviles).run();
  return bien({});
}
async function quitarAviso(db, q, req) {
  soloJugador(q);
  const e = (await cuerpo(req, 3000)).e;
  await conAvisos(db, () => db.prepare("DELETE FROM avisos WHERE jugador=? AND punto=?").bind(q.j.id, String(e || "")).run());
  return bien({});
}
async function movilesDe(db, mesa) {
  const r = await conAvisos(db, () => db.prepare("SELECT punto AS e,jugador,p,a,voto FROM avisos WHERE mesa=?").bind(mesa.id).all());
  return r.results || [];
}
async function mandarAviso(db, mesa, L, aviso, pedir) {
  if (!L.length) return;
  const muertas = await AVISOS.envia(L, aviso, mesa.id, await llavesDe(db), pedir);
  if (muertas.length) await db.batch(muertas.map((e) => db.prepare("DELETE FROM avisos WHERE punto=?").bind(e)));
}
async function avisarCambios(db, mesa, snap, pedir) {
  const t = Date.now(), C = AVISOS.cambios(objeto(mesa.snap || "{}"), snap, new Date(t).toISOString().slice(0, 10));
  if (!C.length) return;
  const L = await movilesDe(db, mesa);
  if (!L.length) return;
  for (const c of C) {
    if (c.k !== "voto") {
      await mandarAviso(db, mesa, L, c, pedir);
      continue;
    }
    const r = await conVotos(db, () => db.prepare("SELECT jugador,v FROM votos WHERE mesa=?").bind(mesa.id).all());
    const de = new Map((r.results || []).map((x) => [x.jugador, objeto(x.v)]));
    const faltan = L.filter((s) => t - s.voto >= LIM.votoCada && c.nuevas.some((k) => !(de.get(s.jugador) || {})[k]));
    if (faltan.length) await db.batch(faltan.map((s) => db.prepare("UPDATE avisos SET voto=? WHERE punto=? AND jugador=?").bind(t, s.e, s.jugador)));
    await mandarAviso(db, mesa, faltan, c, pedir);
  }
}

/* Un código de un solo uso para seguir siendo el mismo jugador en otro navegador. En un iPhone la app de la pantalla de
   inicio no comparte nada con Safari. Al usarlo, el acceso anterior se cierra. Solo se guarda su resumen. */
const PASES = "CREATE TABLE IF NOT EXISTS pases (jugador TEXT PRIMARY KEY, mesa TEXT NOT NULL, c TEXT NOT NULL, t INTEGER NOT NULL)";
const conPases = (db, fn) => conTabla(db, "pases", PASES, fn);
async function crearPase(db, mesa, jid) {
  const c = codigo().slice(0, 8);
  await conPases(db, async () => db.prepare("INSERT OR REPLACE INTO pases(jugador,mesa,c,t) VALUES(?,?,?,?)").bind(jid, mesa.id, await resumen(mesa.id + c), Date.now()).run());
  return bien({ c });
}
/* El mismo código, pedido por el máster para quien ya no conserva ningún acceso. */
async function paseDelMaster(db, mesa, jid) {
  if (!(await db.prepare("SELECT id FROM jugadores WHERE id=? AND mesa=?").bind(jid, mesa.id).first())) throw new Fallo(404, "Ese jugador ya no está en la mesa.");
  return crearPase(db, mesa, jid);
}
async function usarPase(db, mesa, req) {
  const c = String((await cuerpo(req, 200)).c || "").toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 20);
  const h = await resumen(mesa.id + c);
  const f = await conPases(db, () => db.prepare("SELECT jugador FROM pases WHERE mesa=? AND c=? AND t>?").bind(mesa.id, h, Date.now() - LIM.pase).first());
  // si dos lo usan a la vez, solo entra quien lo borra
  const b = f && (await db.prepare("DELETE FROM pases WHERE jugador=? AND c=?").bind(f.jugador, h).run());
  if (!b || !b.meta.changes) throw new Fallo(404, "Ese código no vale o ha caducado. Pide otro desde donde ya estás en la mesa, o al máster.");
  const token = "j_" + azar(24);
  await db.prepare("UPDATE jugadores SET token=? WHERE id=? AND mesa=?").bind(await resumen(token), f.jugador, mesa.id).run();
  await conAvisos(db, () => db.prepare("DELETE FROM avisos WHERE jugador=?").bind(f.jugador).run());
  return bien({ id: f.jugador, token });
}
/* En el iPhone la app de la pantalla de inicio no comparte nada con Safari: el acceso del jugador viaja en la dirección de inicio
   (icono.js). La cookie solo sale hacia el manifiesto de su mesa y la página no puede leerla. */
const galleta = (req) => (/(?:^|;\s*)icono=(j_[0-9a-f]{48})(?:;|$)/.exec(req.headers.get("cookie") || "") || [])[1] || "";
function conGalleta(res, req, mesa, valor) {
  const h = new Headers(res.headers), seguro = new URL(req.url).protocol === "https:" ? "; Secure" : "";
  h.set("set-cookie", "icono=" + valor + "; Path=/api/mesas/" + mesa.id + "/manifest; HttpOnly; SameSite=Lax; Max-Age=" + (valor ? 31536000 : 0) + seguro);
  return new Response(res.body, { status: res.status, headers: h });
}
/* ya: la petición traía la cookie, así que el manifiesto con el que se cargó la página ya llevaba el acceso. */
function ponerIcono(mesa, q, req) {
  soloJugador(q);
  const tk = portador(req);
  return conGalleta(bien({ ya: galleta(req) === tk }), req, mesa, tk);
}
/* Instalada desde el enlace de una mesa, la app se abre en esa mesa. */
async function manifiesto(db, mesa, req) {
  const tk = galleta(req);
  const j = tk && (await db.prepare("SELECT id FROM jugadores WHERE mesa=? AND token=?").bind(mesa.id, await resumen(tk)).first());
  const ruta = "/?m=" + mesa.id, inicio = ruta + (j ? "&yo=" + j.id + "." + tk : ""), icono = (n, t, p) => ({ src: "/img/app/" + n + ".png", sizes: t, type: "image/png", purpose: p });
  return new Response(
    JSON.stringify({ name: "Crónicas D&D", short_name: "Crónicas D&D", lang: "es", id: ruta, start_url: inicio, scope: "/", display: "standalone", background_color: "#0b0b0d", theme_color: "#0b0b0d", icons: [icono("icono-192", "192x192", "any"), icono("icono-512", "512x512", "any"), icono("icono-mascara-512", "512x512", "maskable")] }),
    { headers: { "content-type": "application/manifest+json; charset=utf-8", "cache-control": "no-store", ...CORS } }
  );
}

/* Límites y pausa (limites.js). El máster nunca recibe quién marcó qué, y de la pausa no se guarda quién la pide. */
const LIMITES_T = "CREATE TABLE IF NOT EXISTS limites (jugador TEXT PRIMARY KEY, mesa TEXT NOT NULL, v TEXT NOT NULL)";
const conLimites = (db, fn) => conTabla(db, "limites", LIMITES_T, fn);
const PAUSAS = "CREATE TABLE IF NOT EXISTS pausas (mesa TEXT PRIMARY KEY, t INTEGER NOT NULL)";
const conPausas = (db, fn) => conTabla(db, "pausas", PAUSAS, fn);
async function verLimites(db, mesa, q) {
  miembro(q);
  const LT = globalThis.LIMITES;
  if (!q.dm) {
    const f = await conLimites(db, () => db.prepare("SELECT v FROM limites WHERE jugador=? AND mesa=?").bind(q.j.id, mesa.id).first());
    return bien({ mio: f ? LT.limpia(objeto(f.v)) : null });
  }
  const r = await conLimites(db, () => db.prepare("SELECT v FROM limites WHERE mesa=?").bind(mesa.id).all());
  const n = await db.prepare("SELECT COUNT(*) AS n FROM jugadores WHERE mesa=?").bind(mesa.id).first();
  return bien({ suma: LT.suma((r.results || []).map((x) => objeto(x.v))), de: n.n });
}
async function ponerLimites(db, mesa, q, req) {
  if (!q || !q.j) throw new Fallo(403, "Esto es para los jugadores de la mesa.");
  const v = globalThis.LIMITES.limpia(await cuerpo(req, 3000));
  await conLimites(db, () => db.prepare("INSERT OR REPLACE INTO limites(jugador,mesa,v) VALUES(?,?,?)").bind(q.j.id, mesa.id, JSON.stringify(v)).run());
  return bien({ mio: v });
}
const lecturaPausa = (db, mesa) => [db.prepare("SELECT t FROM pausas WHERE mesa=? AND t>?").bind(mesa.id, Date.now() - LIM.pausa), PAUSAS];
async function pausaDe(db, mesa) {
  const f = await conPausas(db, () => lecturaPausa(db, mesa)[0].first());
  return f ? f.t : 0;
}
async function pedirPausa(db, mesa, q) {
  miembro(q);
  if (!(await pausaDe(db, mesa))) await conPausas(db, () => db.prepare("INSERT OR REPLACE INTO pausas(mesa,t) VALUES(?,?)").bind(mesa.id, Date.now()).run());
  return bien({ pausa: await pausaDe(db, mesa) });
}
async function quitarPausa(db, mesa) {
  await conPausas(db, () => db.prepare("DELETE FROM pausas WHERE mesa=?").bind(mesa.id).run());
  return bien({ pausa: 0 });
}

/* Lo que cada jugador quiere que su personaje luzca o explore (banderas.js). Vale para el personaje que llevaba al escribirlo. */
const BANDERAS_T = "CREATE TABLE IF NOT EXISTS banderas (jugador TEXT PRIMARY KEY, mesa TEXT NOT NULL, pj TEXT NOT NULL, v TEXT NOT NULL, t INTEGER NOT NULL)";
const conBanderas = (db, fn) => conTabla(db, "banderas", BANDERAS_T, fn);
async function verBanderas(db, mesa, q) {
  miembro(q);
  const BF = globalThis.BANDERAS;
  if (!q.dm) {
    const f = await conBanderas(db, () => db.prepare("SELECT v FROM banderas WHERE jugador=? AND mesa=? AND pj=?").bind(q.j.id, mesa.id, q.j.pj || "").first());
    return bien({ mio: f ? BF.delJugador(objeto(f.v)) : null });
  }
  const r = await conBanderas(db, () => db.prepare("SELECT b.pj,b.v,b.t FROM banderas b JOIN jugadores j ON j.id=b.jugador AND j.mesa=b.mesa AND j.pj=b.pj WHERE b.mesa=?").bind(mesa.id).all());
  return bien({ L: (r.results || []).map((x) => ({ pj: x.pj, b: BF.delJugador(objeto(x.v)), t: x.t })) });
}
async function ponerBanderas(db, mesa, q, req) {
  if (!q || !q.j) throw new Fallo(403, "Esto es para los jugadores de la mesa.");
  if (!q.j.pj) throw new Fallo(409, "Todavía no llevas ningún personaje.");
  const v = globalThis.BANDERAS.delJugador(await cuerpo(req, 6000));
  await conBanderas(db, () => db.prepare("INSERT OR REPLACE INTO banderas(jugador,mesa,pj,v,t) VALUES(?,?,?,?,?)").bind(q.j.id, mesa.id, q.j.pj, JSON.stringify(v), Date.now()).run());
  return bien({ mio: v });
}

/* El color de los dados: un número de la paleta de tiradas.js. */
async function colorDado(db, mesa, q, req) {
  if (!q || !q.j) throw new Fallo(403, "Esto es para los jugadores de la mesa.");
  const c = (await cuerpo(req, 100)).c;
  if (!Number.isInteger(c) || c < 0 || c > 7) throw new Fallo(400, "Ese color no está en la paleta.");
  await conDados(db, () => db.prepare("INSERT OR REPLACE INTO dados(jugador,mesa,c) VALUES(?,?,?)").bind(q.j.id, mesa.id, c).run());
  return bien({ c });
}

/* La partida de práctica (practica.js): 1 la ha terminado, 2 la ha pasado saltándose pasos, 3 dice que ya conoce la app.
   Solo la ve el máster: la lista de jugadores la recibe todo el grupo, así que no va ahí. */
async function apuntaPractica(db, mesa, q, req) {
  if (!q || !q.j) throw new Fallo(403, "Esto es para los jugadores de la mesa.");
  const v = (await cuerpo(req, 100)).v;
  if (!Number.isInteger(v) || v < 1 || v > 3) throw new Fallo(400, "Ese estado de la práctica no existe.");
  await conPracticas(db, () => db.prepare("INSERT OR REPLACE INTO practicas(jugador,mesa,v) VALUES(?,?,?)").bind(q.j.id, mesa.id, v).run());
  return bien({ v });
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
  // dejar el personaje no pide permiso; quedarse con otro sí, porque da derecho a mover su ficha
  let queda = q.j.pj, pide = "";
  if (pj !== q.j.pj && !pj) queda = "";
  else if (pj !== q.j.pj) {
    await pjLibre(db, mesa, pj, q.j.id);
    pide = pj;
  }
  await db.prepare("UPDATE jugadores SET nombre=?,pj=?,rsvp=? WHERE id=? AND mesa=?").bind(nombre, queda, rsvp, q.j.id, mesa.id).run();
  if (pide) {
    await conPedidos(db, () => db.prepare("INSERT OR REPLACE INTO pedidos_pj(jugador,mesa,pj,t) VALUES(?,?,?,?)").bind(q.j.id, mesa.id, pide, Date.now()).run());
  } else if (b.pj !== undefined) {
    await conPedidos(db, () => db.prepare("DELETE FROM pedidos_pj WHERE jugador=? AND mesa=?").bind(q.j.id, mesa.id).run());
  }
  return bien({ id: q.j.id, nombre, pj: queda, pide, rsvp });
}

/* El máster aprueba o rechaza el personaje que ha pedido un jugador, o le asigna uno directamente ({ pj }; "" lo deja sin personaje). */
async function decidirPj(db, mesa, jid, req) {
  const b = await cuerpo(req, 200);
  if (typeof b.pj === "string") {
    const j = await db.prepare("SELECT id FROM jugadores WHERE id=? AND mesa=?").bind(jid, mesa.id).first();
    if (!j) throw new Fallo(404, "Ese jugador ya no está en la mesa.");
    const pj = limpio(b.pj, LIM.nombre);
    await pjLibre(db, mesa, pj, jid);
    await db.prepare("UPDATE jugadores SET pj=? WHERE id=? AND mesa=?").bind(pj, jid, mesa.id).run();
    await conPedidos(db, () => db.prepare("DELETE FROM pedidos_pj WHERE jugador=? AND mesa=?").bind(jid, mesa.id).run());
    return bien({ pj });
  }
  const p = await conPedidos(db, () => db.prepare("SELECT pj FROM pedidos_pj WHERE jugador=? AND mesa=?").bind(jid, mesa.id).first());
  if (!p) throw new Fallo(404, "Ese jugador no ha pedido ningún personaje.");
  if (b.ok === true) {
    await pjLibre(db, mesa, p.pj, jid);
    await db.prepare("UPDATE jugadores SET pj=? WHERE id=? AND mesa=?").bind(p.pj, jid, mesa.id).run();
  }
  await db.prepare("DELETE FROM pedidos_pj WHERE jugador=? AND mesa=?").bind(jid, mesa.id).run();
  return bien({ pj: b.ok === true ? p.pj : null });
}

/* Cuántos mensajes tiene cada mesa y cuál es el primero: a, n para los jugadores; ad, nd para el máster, que ve también las tiradas ocultas.
   D1 cobra por fila leída y el chat se pregunta cada 5 s desde cada pantalla, así que solo se cuenta al escribir o borrar, entero y en el
   mismo batch: si alguna vez se desviara, el mensaje siguiente lo corrige. */
const CHAT_CUENTAS = "CREATE TABLE IF NOT EXISTS chat_cuentas (mesa TEXT PRIMARY KEY, a INTEGER NOT NULL, n INTEGER NOT NULL, ad INTEGER NOT NULL, nd INTEGER NOT NULL)";
function cuentaChat(db, mesa, siHay) {
  return [db.prepare("INSERT OR " + siHay + " INTO chat_cuentas(mesa,a,n,ad,nd) SELECT ?,COALESCE(MIN(CASE WHEN dm<2 THEN id END),0),COUNT(CASE WHEN dm<2 THEN 1 END),COALESCE(MIN(id),0),COUNT(*) FROM mensajes WHERE mesa=?").bind(mesa.id, mesa.id), CHAT_CUENTAS];
}
function lecturaCuentaChat(db, mesa) {
  return [db.prepare("SELECT a,n,ad,nd FROM chat_cuentas WHERE mesa=?").bind(mesa.id), CHAT_CUENTAS];
}

async function leerChat(db, mesa, q, url) {
  miembro(q);
  const desde = Math.max(0, parseInt(url.searchParams.get("desde"), 10) || 0);
  const tope = q.dm ? 2 : 1; // dm=2 es una tirada secreta: solo la ve el máster
  const L = [
    [desde
      ? db.prepare("SELECT id,de,nombre,dm,texto,t FROM mensajes WHERE mesa=? AND dm<=? AND id>? ORDER BY id LIMIT ?").bind(mesa.id, tope, desde, LIM.pagina)
      : db.prepare("SELECT id,de,nombre,dm,texto,t FROM mensajes WHERE mesa=? AND dm<=? ORDER BY id DESC LIMIT ?").bind(mesa.id, tope, LIM.pagina)],
    // "vivos" permite a cada pantalla retirar los mensajes que el máster ha borrado
    lecturaCuentaChat(db, mesa),
    [db.prepare("SELECT jugador FROM hablando WHERE mesa=? AND t>?").bind(mesa.id, Date.now() - LIM.habla), HABLANDO],
    lecturaVista(db, mesa, q, "id"),
    lecturaPausa(db, mesa),
    lecturaReacciones(db, mesa),
    [db.prepare("SELECT d FROM marcha WHERE mesa=? AND t>?").bind(mesa.id, Date.now() - LIM.marcha), MARCHA],
    ...(q.dm ? [[db.prepare("SELECT p.jugador,p.v FROM jugadores j JOIN practicas p ON p.jugador=j.id WHERE j.mesa=?").bind(mesa.id), PRACTICAS]] : [lecturaPruebas(db, mesa, q.j.id), ...ACT.lectura(db, mesa, q.j.id)]),
  ];
  const deLista = L.length;
  const R = (await deUnViaje(db, [...L, ...lecturaLista(db, mesa)])).map((r) => r.results);
  const [mensajes, [cuenta], hablan, [vista], [pausa], reac, [enMarcha]] = R;
  // una mesa anterior a esta tabla se cuenta la primera vez que alguien pregunta
  const vivos = cuenta || (await deUnViaje(db, [cuentaChat(db, mesa, "IGNORE"), lecturaCuentaChat(db, mesa)]))[1].results[0];
  const filas = desde ? mensajes : [...mensajes].reverse();
  return bien({
    mensajes: filas.map((m) => ({ id: m.id, de: m.de, nombre: m.nombre, dm: !!m.dm, secreta: m.dm === 2, texto: m.texto, t: m.t })),
    jugadores: lista(R[deLista], R[deLista + 1]),
    hablan: hablan.map((h) => h.jugador),
    vista: vista ? vista.id : "",
    pausa: pausa ? pausa.t : 0,
    marcha: enMarcha ? objeto(enMarcha.d) : { on: false },
    reac,
    pruebas: q.dm ? [] : R[deLista - 3].map(pruebaMovil),
    ...(q.dm ? { practicas: Object.fromEntries(R[deLista - 1].map((x) => [x.jugador, x.v])) } : { activo: ACT.movil(R[deLista - 2][0], R[deLista - 1]) }),
    t: mesa.t,
    yo: q.dm ? "dm" : q.j.id,
    primero: q.dm ? vivos.ad : vivos.a,
    total: q.dm ? vivos.nd : vivos.n,
  });
}

/* Narración cooperativa: la pregunta que espera respuesta y de quién. */
function preguntaAbierta(v, nombre) {
  const pj = nombre(v && v.pj), t = v && typeof v.t === "string" ? v.t.trim().slice(0, 300) : "";
  return pj && t ? { pregunta: { pj, t, espera: v.espera === true } } : {};
}

/* El panel del máster dice si hay sesión en marcha, si narra la IA y de quién es el turno. Caduca solo: cerrar el panel también la para. */
async function ponerMarcha(db, mesa, q, req) {
  soloDm(q);
  const b = await cuerpo(req, 60000);
  if (b.on !== true) {
    await conMarcha(db, () => db.prepare("DELETE FROM marcha WHERE mesa=?").bind(mesa.id).run());
    return bien({});
  }
  const nombre = (v) => (typeof v === "string" ? v.trim().slice(0, 60) : "");
  const d = {
    on: true, auto: b.auto === true, turnos: b.turnos === true, toca: nombre(b.toca),
    orden: (Array.isArray(b.orden) ? b.orden : []).slice(0, 20).map(nombre).filter(Boolean),
    piensa: b.piensa === true, tiradas: b.tiradas === true,
    ...preguntaAbierta(b.pregunta, nombre),
  };
  await conMarcha(db, () => db.prepare("INSERT OR REPLACE INTO marcha(mesa,d,t) VALUES(?,?,?)").bind(mesa.id, JSON.stringify(d), Date.now()).run());
  return bien({});
}

/* Un jugador tiene el micrófono abierto o está repasando lo dictado: el turno lo espera. Aquí no llega audio, solo el aviso. */
async function hablar(db, mesa, q, req) {
  miembro(q);
  if (q.dm) throw new Fallo(403, "El aviso es de los jugadores.");
  const b = await cuerpo(req, 200);
  await conHablando(db, () => b.si === true
    ? db.prepare("INSERT INTO hablando(jugador,mesa,t) VALUES(?,?,?) ON CONFLICT(jugador) DO UPDATE SET t=excluded.t").bind(q.j.id, mesa.id, Date.now()).run()
    : db.prepare("DELETE FROM hablando WHERE jugador=? AND mesa=?").bind(q.j.id, mesa.id).run());
  return bien({});
}

/* ---- dados: se tiran en el servidor, para que nadie pueda escribir el resultado que quiera ---- */
function dado(caras) {
  const tope = Math.floor(4294967296 / caras) * caras;
  const b = new Uint32Array(1);
  do crypto.getRandomValues(b);
  while (b[0] >= tope);
  return (b[0] % caras) + 1;
}
/* "2d6+3", "d20", "1d20+1d4-1". Devuelve el texto del mensaje o lanza un Fallo. */
/* Con «dadas» (un grupo de resultados por término de dados) no se tira: se comprueba y se escribe lo que salió en la mesa del máster. */
export function tirar(expr, dadas, motivo) {
  const e = String(expr || "").toLowerCase().replace(/\s+/g, "");
  if (!e || e.length > 60 || !/^[+-]?(\d*d\d+|\d+)([+-](\d*d\d+|\d+))*$/.test(e)) throw new Fallo(400, "No entiendo esa tirada. Prueba con /roll 2d6+3.");
  let total = 0;
  let n = 0;
  let grupo = 0;
  const partes = [];
  for (const m of e.matchAll(/([+-]?)(?:(\d*)d(\d+)|(\d+))/g)) {
    const signo = m[1] === "-" ? -1 : 1;
    if (m[4] !== undefined) {
      const k = parseInt(m[4], 10);
      if (k > 10000) throw new Fallo(400, "Ese modificador es demasiado grande.");
      total += signo * k;
      partes.push((signo < 0 ? "− " : partes.length ? "+ " : "") + k);
      continue;
    }
    const cuantos = m[2] ? parseInt(m[2], 10) : 1;
    const caras = parseInt(m[3], 10);
    n += cuantos;
    if (cuantos < 1 || n > LIM.dados || caras < 2 || caras > 1000) throw new Fallo(400, "Como mucho " + LIM.dados + " dados por tirada, de 2 a 1000 caras.");
    const r = dadas ? dadas[grupo++] : Array.from({ length: cuantos }, () => dado(caras));
    if (dadas && (!Array.isArray(r) || r.length !== cuantos || r.some((x) => !Number.isInteger(x) || x < 1 || x > caras))) throw new Fallo(400, "Esa tirada no cuadra con sus dados.");
    total += signo * r.reduce((a, x) => a + x, 0);
    partes.push((signo < 0 ? "− " : partes.length ? "+ " : "") + "[" + r.join(", ") + "]");
  }
  if (dadas && grupo !== dadas.length) throw new Fallo(400, "Esa tirada no cuadra con sus dados.");
  return DADO + (motivo ? motivo + " · " : "") + e + ": " + partes.join(" ") + " = " + total;
}
/* Tirada hecha en la caja de dados del máster: {e:"2d6+3", r:[[3,5]]} o {modo:"adv"|"dis", r:[[a,b]], k:modificador}. */
export function deMesa(m, motivo) {
  const r = m && Array.isArray(m.r) ? m.r : null;
  if (!r || !r.length || r.length > 20) throw new Fallo(400, "Esa tirada no es válida.");
  if (m.modo !== "adv" && m.modo !== "dis") return tirar(m.e, r, motivo);
  const p = r[0];
  const k = m.k === undefined ? 0 : m.k;
  if (r.length !== 1 || !Array.isArray(p) || p.length !== 2 || p.some((x) => !Number.isInteger(x) || x < 1 || x > 20) || !Number.isInteger(k) || Math.abs(k) > 10000) throw new Fallo(400, "Esa tirada no es válida.");
  const queda = m.modo === "adv" ? Math.max(p[0], p[1]) : Math.min(p[0], p[1]);
  return DADO + (motivo ? motivo + " · " : "") + "d20 con " + (m.modo === "adv" ? "ventaja" : "desventaja") + ": [" + p[0] + ", " + p[1] + "]" + (k ? (k > 0 ? " + " : " − ") + Math.abs(k) : "") + " = " + (queda + k);
}
/* Ventaja o desventaja de un jugador: los dos d20 los tira el servidor. {modo:"adv"|"dis", k:modificador}. */
export function conVentaja(t, motivo) {
  if (!t || (t.modo !== "adv" && t.modo !== "dis")) throw new Fallo(400, "Esa tirada no es válida.");
  return deMesa({ modo: t.modo, k: t.k, r: [[dado(20), dado(20)]] }, motivo);
}
const DADO = "🎲 ";
/* Caracteres que no se ven (de control, de formato y rellenos en blanco): delante del dado harían pasar un mensaje por una tirada de verdad. */
const INVISIBLES = /[\u0000-\u0009\u000b-\u001f\u007f\p{Cf}\u034f\u115f\u1160\u17b4\u17b5\u180b-\u180f\u2800\u3164\uffa0]/gu;

async function escribir(db, mesa, q, req) {
  miembro(q);
  const b = await cuerpo(req, 4000);
  let texto = typeof b.texto === "string" ? b.texto.replace(INVISIBLES, "").trim().slice(0, LIM.texto) : "";
  // el dado al principio queda reservado a las tiradas de verdad
  while (texto.startsWith(DADO.trim())) texto = texto.slice(DADO.trim().length).trim();
  const mesaDm = b.mesa && typeof b.mesa === "object";
  if (mesaDm && !q.dm) throw new Fallo(403, "Solo el máster tira en la mesa.");
  const propia = !mesaDm && b.tirada && typeof b.tirada === "object";
  if (!texto && !mesaDm && !propia) throw new Fallo(400, "El mensaje está vacío.");
  const motivo = HOJA.motivo(b.motivo);
  const orden = mesaDm || propia ? null : /^\/(roll|r|tira|tirar|secreta)\s+(.+)$/i.exec(texto);
  let secreta = false;
  if (orden) {
    secreta = orden[1].toLowerCase() === "secreta" || b.secreta === true;
    if (secreta && !q.dm) throw new Fallo(403, "Las tiradas secretas son del máster.");
    texto = tirar(orden[2], undefined, motivo);
  }
  if (propia) {
    secreta = b.secreta === true;
    if (secreta && !q.dm) throw new Fallo(403, "Las tiradas secretas son del máster.");
    texto = conVentaja(b.tirada, motivo);
  }
  if (mesaDm) {
    secreta = b.secreta === true;
    texto = deMesa(b.mesa, motivo);
  }
  return bien(await ponerMensaje(db, mesa, q, texto, secreta));
}
/* Escribe un mensaje (o una tirada) en el chat de la mesa, con los frenos de siempre. */
async function ponerMensaje(db, mesa, q, texto, secreta) {
  const de = q.dm ? "dm" : q.j.id;
  const ahora = Date.now();
  const [rec, todos] = (
    await db.batch([
      db.prepare("SELECT COUNT(*) AS n FROM mensajes WHERE mesa=? AND de=? AND t>?").bind(mesa.id, de, ahora - 60000),
      db.prepare("SELECT COUNT(*) AS n FROM mensajes WHERE mesa=? AND t>?").bind(mesa.id, ahora - 60000),
    ])
  ).map((r) => r.results[0]);
  if (rec.n >= (q.dm ? LIM.dmPorMinuto : LIM.porMinuto)) throw new Fallo(429, "Vas muy deprisa. Espera un momento.");
  if (todos.n >= LIM.mesaPorMinuto) throw new Fallo(429, "El chat va muy cargado. Espera un momento.");
  const L = [
    [db.prepare("INSERT INTO mensajes(mesa,de,nombre,dm,texto,t) VALUES(?,?,?,?,?,?)").bind(mesa.id, de, q.dm ? "Máster" : q.j.nombre, q.dm ? (secreta ? 2 : 1) : 0, texto, ahora)],
    [db.prepare("DELETE FROM mensajes WHERE mesa=? AND id<=(SELECT id FROM mensajes WHERE mesa=? ORDER BY id DESC LIMIT 1 OFFSET ?)").bind(mesa.id, mesa.id, LIM.mensajes)],
    cuentaChat(db, mesa, "REPLACE"),
  ];
  if (!q.dm) L.push([db.prepare("DELETE FROM hablando WHERE jugador=?").bind(q.j.id), HABLANDO]);
  const [puesto] = await deUnViaje(db, L);
  return { id: puesto.meta.last_row_id, t: ahora };
}

/* ---- el personaje que envía cada jugador ----
   La tabla se crea sola la primera vez: así una base ya desplegada no necesita que nadie ejecute el esquema. */
const FICHAS = "CREATE TABLE IF NOT EXISTS fichas (jugador TEXT PRIMARY KEY, mesa TEXT NOT NULL, datos TEXT NOT NULL, t INTEGER NOT NULL)";
async function conFichas(db, fn) {
  try {
    return await fn();
  } catch (e) {
    if (!/no such table: fichas/i.test(String(e && e.message))) throw e;
    await db.prepare(FICHAS).run();
    return await fn();
  }
}
function leeFicha(datos) {
  try {
    return HOJA.limpia(JSON.parse(datos));
  } catch (e) {
    return null;
  }
}
async function guardarFicha(db, mesa, q, req) {
  miembro(q);
  if (q.dm) throw new Fallo(403, "La ficha la envía cada jugador desde su invitación.");
  const b = await cuerpo(req, LIM.ficha + 2000);
  const f = HOJA.limpia(b.ficha);
  if (!f) throw new Fallo(400, "Al personaje le falta el nombre.");
  const s = JSON.stringify(f);
  if (bytes(s) > LIM.ficha) throw new Fallo(413, "La ficha ocupa demasiado. Acorta la historia del personaje.");
  const t = Date.now();
  await conFichas(db, () => db.prepare("INSERT INTO fichas(jugador,mesa,datos,t) VALUES(?,?,?,?) ON CONFLICT(jugador) DO UPDATE SET datos=excluded.datos,t=excluded.t").bind(q.j.id, mesa.id, s, t).run());
  return bien({ ficha: f, t });
}
async function verFichas(db, mesa, q) {
  miembro(q);
  if (!q.dm) {
    const f = await conFichas(db, () => db.prepare("SELECT datos FROM fichas WHERE jugador=? AND mesa=?").bind(q.j.id, mesa.id).first());
    return bien({ ficha: f ? leeFicha(f.datos) : null });
  }
  const r = await conFichas(db, () => db.prepare("SELECT f.jugador AS id,j.nombre AS nombre,f.datos AS datos,f.t AS t FROM fichas f JOIN jugadores j ON j.id=f.jugador WHERE f.mesa=? ORDER BY f.t").bind(mesa.id).all());
  return bien({ fichas: (r.results || []).map((x) => ({ id: x.id, nombre: x.nombre, ficha: leeFicha(x.datos), t: x.t })).filter((x) => x.ficha) });
}

/* ---- tablero en vivo ---- */
const IMG_OK = /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/]+=*$/;
/* ---- quien llega sin personaje: sus respuestas y la propuesta que le manda el máster ---- */
const GUIAS = "CREATE TABLE IF NOT EXISTS guias (jugador TEXT PRIMARY KEY, mesa TEXT NOT NULL, gustos TEXT NOT NULL DEFAULT '', propuesta TEXT NOT NULL DEFAULT '', estado TEXT NOT NULL DEFAULT '', nota TEXT NOT NULL DEFAULT '', t INTEGER NOT NULL)";
const conGuias = (db, fn) => conTabla(db, "guias", GUIAS, fn);
function leeGuia(x) {
  let gustos = null;
  try {
    gustos = x && x.gustos ? GUIA.limpia(JSON.parse(x.gustos)) : null;
  } catch {
    gustos = null; // una fila estropeada cuenta como sin respuestas
  }
  return { gustos, propuesta: x && x.propuesta ? leeFicha(x.propuesta) : null, estado: (x && x.estado) || "", nota: (x && x.nota) || "" };
}
async function guardarGustos(db, mesa, q, req) {
  miembro(q);
  if (q.dm) throw new Fallo(403, "Las preguntas las contesta cada jugador.");
  const gustos = GUIA.limpia((await cuerpo(req, 4000)).gustos);
  if (!gustos) throw new Fallo(400, "Contesta al menos una pregunta.");
  await conGuias(db, () => db.prepare("INSERT INTO guias(jugador,mesa,gustos,t) VALUES(?,?,?,?) ON CONFLICT(jugador) DO UPDATE SET gustos=excluded.gustos,t=excluded.t").bind(q.j.id, mesa.id, JSON.stringify(gustos), Date.now()).run());
  return bien({ gustos });
}
async function verGuias(db, mesa, q) {
  miembro(q);
  if (!q.dm) return bien(leeGuia(await conGuias(db, () => db.prepare("SELECT * FROM guias WHERE jugador=? AND mesa=?").bind(q.j.id, mesa.id).first())));
  const r = await conGuias(db, () => db.prepare("SELECT g.* FROM guias g JOIN jugadores j ON j.id=g.jugador WHERE g.mesa=? ORDER BY g.t").bind(mesa.id).all());
  return bien({ guias: (r.results || []).map((x) => ({ id: x.jugador, t: x.t, ...leeGuia(x) })) });
}
async function proponer(db, mesa, jid, req) {
  const b = await cuerpo(req, LIM.ficha + 2000);
  const j = await db.prepare("SELECT id FROM jugadores WHERE id=? AND mesa=?").bind(jid, mesa.id).first();
  if (!j) throw new Fallo(404, "Ese jugador ya no está en la mesa.");
  const f = HOJA.limpia(b.ficha);
  if (!f) throw new Fallo(400, "Al personaje le falta el nombre.");
  const s = JSON.stringify(f);
  if (bytes(s) > LIM.ficha) throw new Fallo(413, "La ficha ocupa demasiado. Acorta la historia del personaje.");
  await conGuias(db, () => db.prepare("INSERT INTO guias(jugador,mesa,propuesta,estado,t) VALUES(?,?,?,'nueva',?) ON CONFLICT(jugador) DO UPDATE SET propuesta=excluded.propuesta,estado='nueva',nota='',t=excluded.t").bind(jid, mesa.id, s, Date.now()).run());
  return bien({ propuesta: f });
}
async function responderPropuesta(db, mesa, q, req) {
  miembro(q);
  if (q.dm) throw new Fallo(403, "La propuesta la contesta el jugador.");
  const b = await cuerpo(req, 2000);
  const g = leeGuia(await conGuias(db, () => db.prepare("SELECT * FROM guias WHERE jugador=? AND mesa=?").bind(q.j.id, mesa.id).first()));
  if (!g.propuesta || g.estado !== "nueva") throw new Fallo(404, "No tienes ninguna propuesta pendiente.");
  const cierra = (estado, nota) => db.prepare("UPDATE guias SET estado=?,nota=?,t=? WHERE jugador=? AND mesa=?").bind(estado, nota, Date.now(), q.j.id, mesa.id);
  if (b.ok !== true) {
    await cierra("no", limpio(b.nota, LIM.notaGuia).replace(/[<>]/g, "")).run();
    return bien({ estado: "no" });
  }
  // la ha preparado el máster, así que no hace falta que vuelva a aprobarla
  const pj = limpio(g.propuesta.nombre, LIM.nombre);
  await pjLibre(db, mesa, pj, q.j.id);
  await conPedidos(db, () => db.prepare("DELETE FROM pedidos_pj WHERE jugador=? AND mesa=?").bind(q.j.id, mesa.id).run());
  await conFichas(db, () =>
    db.batch([
      db.prepare("INSERT OR REPLACE INTO fichas(jugador,mesa,datos,t) VALUES(?,?,?,?)").bind(q.j.id, mesa.id, JSON.stringify(g.propuesta), Date.now()),
      db.prepare("UPDATE jugadores SET pj=? WHERE id=? AND mesa=?").bind(pj, q.j.id, mesa.id),
      cierra("si", ""),
    ])
  );
  return bien({ estado: "si", pj, ficha: g.propuesta });
}

const AMBIENTES = "CREATE TABLE IF NOT EXISTS ambientes (mesa TEXT PRIMARY KEY, img TEXT NOT NULL, k TEXT NOT NULL, t INTEGER NOT NULL)";
const conAmbientes = (db, fn) => conTabla(db, "ambientes", AMBIENTES, fn);
async function publicarTablero(db, mesa, req) {
  const b = await cuerpo(req, LIM.tablero + LIM.tableroImg + LIM.ambImg + 4000);
  if (b.amb !== undefined) {
    if (typeof b.amb !== "string" || b.amb.length > LIM.ambImg || !IMG_OK.test(b.amb)) throw new Fallo(400, "La imagen de ambientación no es válida o pesa demasiado.");
    const ak = b.estado && typeof b.estado.ak === "string" ? b.estado.ak.slice(0, 80) : "";
    await conAmbientes(db, () => db.prepare("INSERT INTO ambientes(mesa,img,k,t) VALUES(?,?,?,?) ON CONFLICT(mesa) DO UPDATE SET img=excluded.img,k=excluded.k,t=excluded.t").bind(mesa.id, b.amb, ak, Date.now()).run());
  }
  if (!b.estado || typeof b.estado !== "object" || Array.isArray(b.estado)) throw new Fallo(400, "Falta el tablero.");
  const s = JSON.stringify(b.estado);
  if (bytes(s) > LIM.tablero) throw new Fallo(413, "El tablero ocupa demasiado. Quita fichas o dibujos.");
  const imgk = typeof b.imgk === "string" ? b.imgk.slice(0, 80) : "";
  const t = Date.now();
  let pon;
  if (b.img !== undefined) {
    if (typeof b.img !== "string" || b.img.length > LIM.tableroImg || (b.img && !IMG_OK.test(b.img))) throw new Fallo(400, "La imagen del mapa no es válida o pesa demasiado.");
    pon = db
      .prepare("INSERT INTO tableros(mesa,estado,img,imgk,v,t) VALUES(?,?,?,?,1,?) ON CONFLICT(mesa) DO UPDATE SET estado=excluded.estado,img=excluded.img,imgk=excluded.imgk,v=v+1,t=excluded.t")
      .bind(mesa.id, s, b.img, imgk, t);
  } else {
    // sin imagen nueva: se conserva la que hubiera solo si sigue siendo la misma
    pon = db
      .prepare("INSERT INTO tableros(mesa,estado,img,imgk,v,t) VALUES(?,?,'',?,1,?) ON CONFLICT(mesa) DO UPDATE SET estado=excluded.estado,img=CASE WHEN imgk=excluded.imgk THEN img ELSE '' END,imgk=excluded.imgk,v=v+1,t=excluded.t")
      .bind(mesa.id, s, imgk, t);
  }
  const f = (await db.batch([pon, db.prepare("SELECT v,imgk,length(img) AS n FROM tableros WHERE mesa=?").bind(mesa.id)]))[1].results[0];
  return bien({ v: f.v, falta: !!imgk && !f.n });
}
async function verTablero(db, mesa, q, url) {
  miembro(q);
  const tiene = url.searchParams.get("v");
  // quien ya tiene esa versión no vuelve a descargar el tablero
  const L = [db.prepare("SELECT v,imgk,CASE WHEN CAST(v AS TEXT)=? THEN NULL ELSE estado END AS estado FROM tableros WHERE mesa=?").bind(tiene, mesa.id)];
  // al máster se le dan además las jugadas que esperan a que su app las aplique
  if (q.dm) L.push(db.prepare("SELECT id,de,tipo,datos FROM jugadas WHERE mesa=? ORDER BY id LIMIT 60").bind(mesa.id));
  const [[f], cola] = (await db.batch(L)).map((r) => r.results);
  const jugadas = cola && cola.map((j) => ({ id: j.id, de: j.de, tipo: j.tipo, datos: leeJson(j.datos) }));
  if (!f) return bien({ estado: null, v: 0, jugadas });
  if (String(f.v) === tiene) return bien({ igual: true, v: f.v, jugadas });
  return bien({ estado: leeJson(f.estado), v: f.v, imgk: f.imgk, jugadas });
}
function leeJson(t) {
  try {
    return JSON.parse(t);
  } catch (e) {
    return null;
  }
}
/* Recursos de los personajes (experiencia, cansancio, espacios, usos de rasgos y mochila): los publica la app del
   máster cuando cambian y cada jugador lee los de su personaje. Lo que gasta el jugador baja aquí al momento y queda
   apuntado en «usos» hasta que la app del máster lo recoge. */
const RECURSOS = "CREATE TABLE IF NOT EXISTS recursos (mesa TEXT PRIMARY KEY, datos TEXT NOT NULL, t INTEGER NOT NULL)";
const USOS = "CREATE TABLE IF NOT EXISTS usos (id INTEGER PRIMARY KEY AUTOINCREMENT, mesa TEXT NOT NULL, jugador TEXT NOT NULL, pj TEXT NOT NULL, n TEXT NOT NULL, t INTEGER NOT NULL)";
const conRecursos = (db, fn) => conTabla(db, "recursos", RECURSOS, () => conTabla(db, "usos", USOS, fn));
async function leerRecursos(db, mesa) {
  const f = await conRecursos(db, () => db.prepare("SELECT datos FROM recursos WHERE mesa=?").bind(mesa.id).first());
  if (!f) return null;
  try {
    return REC.todos(JSON.parse(f.datos));
  } catch (e) {
    return null;
  }
}
async function guardarRecursos(db, mesa, r) {
  await conRecursos(db, () => db.prepare("INSERT INTO recursos(mesa,datos,t) VALUES(?,?,?) ON CONFLICT(mesa) DO UPDATE SET datos=excluded.datos, t=excluded.t").bind(mesa.id, JSON.stringify(r), Date.now()).run());
}
async function publicarRecursos(db, mesa, req) {
  const b = await cuerpo(req, 180000);
  if (!b.r || typeof b.r !== "object" || Array.isArray(b.r)) throw new Fallo(400, "Faltan los recursos de los personajes.");
  await guardarRecursos(db, mesa, REC.todos(b.r));
  return bien({});
}
async function verRecursos(db, mesa, q) {
  miembro(q);
  const r = await leerRecursos(db, mesa);
  if (!r) throw new Fallo(404, "El máster todavía no ha publicado los recursos.");
  if (q.dm) return bien({ r });
  const k = String((q.j && q.j.pj) || "").toLowerCase();
  return bien({ r: (k && r[k]) || null });
}
/* El catálogo de la tienda (data/srd-equipo.json) se sirve como fichero de la página: se lee de ahí una vez y se guarda
   mientras dure el proceso. Si no se puede leer, no se guarda el fallo: la siguiente compra lo vuelve a intentar. */
let CATALOGO = null;
async function catalogo(env, req) {
  if (CATALOGO) return CATALOGO;
  let L = [];
  try {
    const r = env.ASSETS ? await env.ASSETS.fetch(new Request(new URL("/data/srd-equipo.json", req.url))) : null;
    if (r && r.ok) L = TIE.limpia(await r.json());
  } catch (e) {
    console.error("catálogo de la tienda", e && e.message);
  }
  if (!L.length) throw new Fallo(503, "La tienda no responde ahora. Prueba dentro de un momento.");
  CATALOGO = L;
  return L;
}
/* Lo que el jugador gasta desde el móvil: un objeto de la mochila, un espacio de conjuro o un uso de un rasgo.
   Baja al momento, lo cuenta en el chat y queda en «usos» como «esp:N», «ras:Nombre» o el nombre del objeto.
   Con una tienda abierta en la escena también compra y vende: queda como «tie:c:2:Daga» (tienda.js). */
function gastoDe(rec, b, cat) {
  if (b.k === "tie") {
    const h = TIE.atiende(rec.moch, cat, rec.td, b, REC.LIM.moch);
    if (!h.ok) return { no: TIE.motivo(h) };
    return { rec: { ...rec, moch: h.mochila.map(REC.objeto) }, n: h.clave, texto: "🛒 {pj} " + TIE.hecho(h) + (h.en ? " en " + h.en : "") + "." };
  }
  const quedan = (c, uno, cero) => (c === 0 ? cero : c === 1 ? uno : "Le quedan " + c + ".");
  if (b.k === "esp") {
    const h = REC.lanza(rec, b.nivel);
    if (!h) return { no: "No te quedan espacios de ese nivel." };
    const con = REC.objeto({ n: b.con }).n;
    return { rec: h.rec, n: "esp:" + h.nivel, texto: "✨ {pj} " + (con ? "lanza " + con + " con" : "gasta") + " un espacio de nivel " + h.nivel + ". " + quedan(h.q, "Le queda 1 de ese nivel.", "Ya no le quedan de ese nivel.").replace(/^Le quedan (\d+)\.$/, "Le quedan $1 de ese nivel.") };
  }
  if (b.k === "ras") {
    const h = REC.usaRasgo(rec, b.n);
    if (!h) return { no: "No te quedan usos de eso." };
    return { rec: h.rec, n: "ras:" + h.ras.n, texto: "⚡ {pj} usa " + h.ras.n + ". " + quedan(h.ras.q, "Le queda 1 uso.", "Ya no le quedan usos.").replace(/^Le quedan (\d+)\.$/, "Le quedan $1 usos.") };
  }
  const h = REC.gasta(rec, b.n);
  if (!h) return { no: "No te queda de eso en la mochila." };
  return { rec: h.rec, n: h.obj.n, texto: "🎒 {pj} gasta 1 " + h.obj.n + ". " + quedan(h.obj.c, "Le queda 1.", "Ya no le quedan."), obj: h.obj };
}
async function gastarObjeto(db, mesa, q, req, env) {
  if (!q || !q.j) throw new Fallo(403, "Esto es para los jugadores de la mesa.");
  if (!q.j.pj) throw new Fallo(403, "Todavía no llevas ningún personaje.");
  const b = await cuerpo(req, 2000);
  const r = await leerRecursos(db, mesa);
  const k = String(q.j.pj).toLowerCase();
  const cat = b.k === "tie" && r && r[k] && r[k].td ? await catalogo(env, req) : [];
  const g = r && r[k] ? gastoDe(r[k], b, cat) : { no: "El máster todavía no ha publicado tus recursos." };
  if (g.no) throw new Fallo(409, g.no);
  const n = await conRecursos(db, () => db.prepare("SELECT COUNT(*) AS n FROM usos WHERE mesa=?").bind(mesa.id).first());
  if (n && n.n >= 100) throw new Fallo(429, "Hay demasiados gastos sin apuntar. Espera a que el máster abra su app.");
  r[k] = g.rec;
  await guardarRecursos(db, mesa, r);
  await db.prepare("INSERT INTO usos(mesa,jugador,pj,n,t) VALUES(?,?,?,?,?)").bind(mesa.id, q.j.id, q.j.pj, g.n, Date.now()).run();
  // si el chat va cargado, el gasto vale igual
  await ponerMensaje(db, mesa, q, g.texto.replace("{pj}", q.j.pj), false).catch(() => null);
  return bien({ obj: g.obj || null, rec: g.rec });
}
async function verUsos(db, mesa) {
  const f = await conRecursos(db, () => db.prepare("SELECT id,pj,n,t FROM usos WHERE mesa=? ORDER BY id LIMIT 100").bind(mesa.id).all());
  return bien({ usos: (f.results || []).map((u) => ({ id: u.id, pj: u.pj, n: u.n, t: u.t })) });
}
/* La votación de fechas (fechas.js): el máster propone en lo publicado y cada jugador guarda su respuesta. */
const VOTOS = "CREATE TABLE IF NOT EXISTS votos (jugador TEXT PRIMARY KEY, mesa TEXT NOT NULL, v TEXT NOT NULL, t INTEGER NOT NULL)";
const conVotos = (db, fn) => conTabla(db, "votos", VOTOS, fn);
async function votar(db, mesa, q, req) {
  if (!q || !q.j) throw new Fallo(401, "Entra en la mesa antes.");
  const b = await cuerpo(req, 2000);
  const L = FE.limpia(objeto(mesa.snap || "{}").fe);
  if (!L.length) throw new Fallo(409, "La votación de fechas ya está cerrada.");
  const v = FE.votos(b.v, L);
  await conVotos(db, () => db.prepare("INSERT OR REPLACE INTO votos(jugador,mesa,v,t) VALUES(?,?,?,?)").bind(q.j.id, mesa.id, JSON.stringify(v), Date.now()).run());
  return bien({ v });
}
/* Al fijar una fecha, lo que cada uno votó para ella pasa a ser su respuesta a «¿Vienes?», y la votación se vacía. */
async function fijarFecha(db, mesa, req) {
  const k = (await cuerpo(req, 200)).k;
  if (!FE.parte(k)) throw new Fallo(400, "Esa fecha no es válida.");
  const r = await conVotos(db, () => db.prepare("SELECT jugador,v FROM votos WHERE mesa=?").bind(mesa.id).all());
  const pone = (r.results || []).map((x) => [x.jugador, FE.votos(objeto(x.v), [k])[k]]).filter((x) => x[1]);
  await db.batch([
    db.prepare("UPDATE jugadores SET rsvp='' WHERE mesa=?").bind(mesa.id),
    ...pone.map((x) => db.prepare("UPDATE jugadores SET rsvp=? WHERE id=? AND mesa=?").bind(x[1], x[0], mesa.id)),
    db.prepare("DELETE FROM votos WHERE mesa=?").bind(mesa.id),
  ]);
  return bien({});
}
/* Qué página está publicada: la marca del fichero o, si no la trae, su huella. Cloudflare quita la marca al servir la página,
   y la app la necesita para avisar de que hay versión nueva sin descargarla entera (version.js). */
async function publicada(env, req) {
  if (!env.ASSETS) return "";
  const r = await env.ASSETS.fetch(new Request(new URL("/", req.url)));
  if (!r.ok) return "";
  const marca = (r.headers.get("etag") || "").replace(/^W\//, "").replace(/"/g, "");
  if (marca) return marca.slice(0, 80);
  const h = await crypto.subtle.digest("SHA-256", await r.arrayBuffer());
  return [...new Uint8Array(h)].map((x) => x.toString(16).padStart(2, "0")).join("");
}
/* Lo que suena en la mesa: la app del máster manda el ambiente y la música al cambiarlos y los repite cada minuto
   mientras suenan. Si deja de repetirlos (ha cerrado la página), a los cinco minutos los jugadores dejan de oírlos. */
const SONIDOS = "CREATE TABLE IF NOT EXISTS sonidos (mesa TEXT PRIMARY KEY, datos TEXT NOT NULL, t INTEGER NOT NULL)";
const conSonidos = (db, fn) => conTabla(db, "sonidos", SONIDOS, fn);
async function publicarSonido(db, mesa, req) {
  const s = JSON.stringify(SON.publico(await cuerpo(req, 4000)));
  await conSonidos(db, () => db.prepare("INSERT INTO sonidos(mesa,datos,t) VALUES(?,?,?) ON CONFLICT(mesa) DO UPDATE SET datos=excluded.datos, t=excluded.t").bind(mesa.id, s, Date.now()).run());
  return bien({});
}
async function verSonido(db, mesa, q) {
  miembro(q);
  const f = await conSonidos(db, () => db.prepare("SELECT datos,t FROM sonidos WHERE mesa=?").bind(mesa.id).first());
  let s = null;
  try {
    s = f && Date.now() - f.t < LIM.sonido ? JSON.parse(f.datos) : null;
  } catch (e) {
    s = null;
  }
  return bien({ s: SON.publico(s) });
}
/* Lo que el máster enseña en los móviles: una cosa cada vez, para todos o para un solo jugador (para = su id).
   A quien no va dirigida no le llega ni que existe. */
const VISTAS = "CREATE TABLE IF NOT EXISTS vistas (mesa TEXT PRIMARY KEY, id TEXT NOT NULL, para TEXT NOT NULL, datos TEXT NOT NULL, t INTEGER NOT NULL)";
const conVistas = (db, fn) => conTabla(db, "vistas", VISTAS, fn);
const lecturaVista = (db, mesa, q, campos) => [
  db.prepare("SELECT " + campos + " FROM vistas WHERE mesa=? AND t>? AND (para='' OR para=? OR ?=1)").bind(mesa.id, Date.now() - LIM.vista, q.dm ? "" : q.j.id, q.dm ? 1 : 0),
  VISTAS,
];
async function verVista(db, mesa, q) {
  miembro(q);
  const f = await conVistas(db, () => lecturaVista(db, mesa, q, "para,datos")[0].first());
  const v = f && VIVO.vista(objeto(f.datos));
  return bien({ v: v ? { ...v, solo: !!f.para } : null });
}
async function ponerVista(db, mesa, req) {
  const b = await cuerpo(req, VIVO.MAX.img + 40000);
  const v = VIVO.vista(b);
  if (!v) throw new Fallo(400, "No hay nada que enseñar.");
  const para = typeof b.para === "string" ? b.para.slice(0, 20) : "";
  if (para && !(await db.prepare("SELECT id FROM jugadores WHERE id=? AND mesa=?").bind(para, mesa.id).first())) throw new Fallo(404, "Ese jugador ya no está en la mesa.");
  await conVistas(db, () => db.prepare("INSERT INTO vistas(mesa,id,para,datos,t) VALUES(?,?,?,?,?) ON CONFLICT(mesa) DO UPDATE SET id=excluded.id, para=excluded.para, datos=excluded.datos, t=excluded.t").bind(mesa.id, v.id, para, JSON.stringify(v), Date.now()).run());
  return bien({});
}
async function quitarVista(db, mesa) {
  await conVistas(db, () => db.prepare("DELETE FROM vistas WHERE mesa=?").bind(mesa.id).run());
  return bien({});
}
/* Tiradas que el máster pide al móvil. El modificador lo manda él y el dado lo tira el servidor, una sola vez.
   Si la mesa ha pactado ocultar la dificultad (ver = 0), la CD no sale del servidor hacia el jugador. */
const PRUEBAS = "CREATE TABLE IF NOT EXISTS pruebas (mesa TEXT NOT NULL, id TEXT NOT NULL, jugador TEXT NOT NULL, que TEXT NOT NULL, why TEXT NOT NULL, m INTEGER NOT NULL, modo TEXT NOT NULL, cd INTEGER, ver INTEGER NOT NULL, d INTEGER, tot INTEGER, t INTEGER NOT NULL, PRIMARY KEY (mesa, id))";
const conPruebas = (db, fn) => conTabla(db, "pruebas", PRUEBAS, fn);
const pruebaMovil = (f) => ({ id: f.id, que: f.que, why: f.why, m: f.m, modo: f.modo, ...(f.ver && f.cd != null ? { cd: f.cd } : {}) });
const lecturaPruebas = (db, mesa, jugador) => [
  db.prepare("SELECT id,que,why,m,modo,cd,ver FROM pruebas WHERE mesa=? AND jugador=? AND d IS NULL AND t>? ORDER BY t, id LIMIT 10").bind(mesa.id, jugador, Date.now() - LIM.prueba),
  PRUEBAS,
];
async function pedirPruebas(db, mesa, req) {
  const b = await cuerpo(req, 8000);
  const L = (Array.isArray(b.L) ? b.L : []).slice(0, LIM.jugadores).map(VIVO.prueba).filter(Boolean);
  if (!L.length) throw new Fallo(400, "Falta qué tirar y quién.");
  const J = new Set(((await db.prepare("SELECT id FROM jugadores WHERE mesa=?").bind(mesa.id).all()).results || []).map((j) => j.id));
  if (L.some((x) => !J.has(x.j))) throw new Fallo(404, "Ese jugador ya no está en la mesa.");
  const t = Date.now();
  await conPruebas(db, () => db.prepare("DELETE FROM pruebas WHERE mesa=? AND t<?").bind(mesa.id, t - LIM.prueba).run());
  await db.batch(L.map((x) => db.prepare("INSERT OR IGNORE INTO pruebas(mesa,id,jugador,que,why,m,modo,cd,ver,t) VALUES(?,?,?,?,?,?,?,?,?,?)").bind(mesa.id, x.id, x.j, x.que, x.why, x.m, x.modo, x.cd, x.ver ? 1 : 0, t)));
  return bien({});
}
async function verPruebas(db, mesa) {
  const f = await conPruebas(db, () => db.prepare("SELECT id,jugador AS j,que,why,m,modo,cd,ver,d,tot,t FROM pruebas WHERE mesa=? AND t>? ORDER BY t, id").bind(mesa.id, Date.now() - LIM.prueba).all());
  return bien({ L: f.results || [] });
}
async function tirarPrueba(db, mesa, q, id) {
  if (!q || !q.j) throw new Fallo(403, "Esto es para los jugadores de la mesa.");
  const f = await conPruebas(db, () => db.prepare("SELECT que,m,modo,cd,ver,d FROM pruebas WHERE mesa=? AND id=? AND jugador=? AND t>?").bind(mesa.id, id, q.j.id, Date.now() - LIM.prueba).first());
  if (!f) throw new Fallo(404, "El máster ha retirado esa tirada.");
  const r = f.modo === "n" ? [dado(20)] : [dado(20), dado(20)];
  const d = f.modo === "dis" ? Math.min(...r) : Math.max(...r);
  const hecho = await db.prepare("UPDATE pruebas SET d=?, tot=? WHERE mesa=? AND id=? AND d IS NULL").bind(d, d + f.m, mesa.id, id).run();
  if (f.d != null || !hecho.meta.changes) throw new Fallo(409, "Esa tirada ya está hecha.");
  const motivo = f.que + " (pedida)"; // un jugador no puede escribir paréntesis en su motivo: así se distingue de una tirada suelta
  const texto = f.modo === "n" ? tirar("1d20" + (f.m > 0 ? "+" + f.m : f.m || ""), [r], motivo) : deMesa({ modo: f.modo, k: f.m, r: [r] }, motivo);
  try {
    await ponerMensaje(db, mesa, q, texto, false);
  } catch (e) {
    if (!(e instanceof Fallo)) throw e; // el chat va cargado: la tirada vale igual y el máster ya la tiene
  }
  return bien({ d, tot: d + f.m, ...(f.ver && f.cd != null ? { cd: f.cd } : {}) });
}
async function quitarPrueba(db, mesa, id) {
  await conPruebas(db, () => db.prepare("DELETE FROM pruebas WHERE mesa=? AND id=? AND d IS NULL").bind(mesa.id, id).run());
  return bien({});
}
/* Las notas del diario de cada personaje. «auto» las manda la app del máster en cuanto salen en la partida
   (misiones, hitos, hechos y lo que un PNJ le dice a alguien); «dm», las escribe el máster; «mano», el jugador. pj vacío es para todo el grupo.
   Cada jugador ve las del grupo, las que el máster deja a su personaje y las suyas; el máster, todas. */
const NOTAS = "CREATE TABLE IF NOT EXISTS notas (id INTEGER PRIMARY KEY AUTOINCREMENT, mesa TEXT NOT NULL, pj TEXT NOT NULL, autor TEXT NOT NULL, x TEXT NOT NULL, o TEXT NOT NULL, t INTEGER NOT NULL)";
const conNotas = (db, fn) => conTabla(db, "notas", NOTAS, fn);
const NOTAS_MAX = 3000;
async function verNotas(db, mesa, q, url) {
  miembro(q);
  const desde = parseInt(url.searchParams.get("desde"), 10) || 0;
  const f = q.dm
    ? await conNotas(db, () => db.prepare("SELECT id,pj,autor,x,o,t FROM notas WHERE mesa=? AND id>? ORDER BY id LIMIT 500").bind(mesa.id, desde).all())
    : await conNotas(db, () => db.prepare("SELECT id,pj,autor,x,o,t FROM notas WHERE mesa=? AND id>? AND (pj='' OR lower(pj)=lower(?)) AND (autor='dm' OR autor=?) ORDER BY id LIMIT 500").bind(mesa.id, desde, String(q.j.pj || ""), q.j.id).all());
  return bien({ notas: (f.results || []).map((n) => REC.nota({ id: n.id, pj: n.pj, x: n.x, o: n.o, t: n.t, mia: !q.dm && n.autor === q.j.id })).filter(Boolean) });
}
async function ponerNotas(db, mesa, q, req) {
  miembro(q);
  const b = await cuerpo(req, 30000);
  let L;
  if (q.dm && b.notas === undefined) L = [REC.nota({ pj: b.pj, x: b.x, o: "dm" })].filter(Boolean);
  else if (q.dm) L = (Array.isArray(b.notas) ? b.notas.slice(0, 30) : []).map((n) => REC.nota({ pj: n && n.pj, x: n && n.x, o: "auto" })).filter(Boolean);
  else L = b.notas !== undefined ? [] : [REC.nota({ pj: q.j.pj || "", x: b.x, o: "mano" })].filter(Boolean);
  if (!L.length) throw new Fallo(400, "Escribe la nota.");
  const n = await conNotas(db, () => db.prepare("SELECT COUNT(*) AS n FROM notas WHERE mesa=?").bind(mesa.id).first());
  if (n && n.n + L.length > NOTAS_MAX) throw new Fallo(409, "El diario de esta mesa está lleno. Borra notas antiguas.");
  const de = q.dm ? "dm" : q.j.id, ahora = Date.now();
  await db.batch(L.map((x) => db.prepare("INSERT INTO notas(mesa,pj,autor,x,o,t) VALUES(?,?,?,?,?,?)").bind(mesa.id, x.pj, de, x.x, x.o, ahora)));
  return bien({ n: L.length });
}
async function borrarNota(db, mesa, q, nid) {
  miembro(q);
  const f = await conNotas(db, () => db.prepare("SELECT autor FROM notas WHERE mesa=? AND id=?").bind(mesa.id, nid).first());
  if (!f) throw new Fallo(404, "Esa nota ya no está.");
  if (!q.dm && f.autor !== q.j.id) throw new Fallo(403, "Solo puedes borrar tus notas.");
  await db.prepare("DELETE FROM notas WHERE mesa=? AND id=?").bind(mesa.id, nid).run();
  return bien({});
}
/* La ilustración de cuerpo entero de cada personaje, para la pestaña «Personaje» del móvil. */
const RETRATOS = "CREATE TABLE IF NOT EXISTS retratos (mesa TEXT NOT NULL, k TEXT NOT NULL, img TEXT NOT NULL, t INTEGER NOT NULL, PRIMARY KEY (mesa, k))";
const conRetratos = (db, fn) => conTabla(db, "retratos", RETRATOS, fn);
async function subirRetrato(db, mesa, k, req) {
  const b = await cuerpo(req, LIM.ambImg + 2000);
  if (typeof b.img !== "string" || b.img.length > LIM.ambImg || !IMG_OK.test(b.img)) throw new Fallo(400, "La imagen del personaje no es válida o pesa demasiado.");
  const pj = k.split("-")[0];
  // un retrato por personaje: el nuevo sustituye a los anteriores
  await conRetratos(db, () => db.prepare("DELETE FROM retratos WHERE mesa=? AND (k=? OR k LIKE ?)").bind(mesa.id, k, pj + "-%").run());
  const n = await db.prepare("SELECT COUNT(*) AS n FROM retratos WHERE mesa=?").bind(mesa.id).first();
  if (n && n.n >= LIM.jugadores * 3) throw new Fallo(429, "Esta mesa ya tiene demasiados retratos.");
  await db.prepare("INSERT INTO retratos(mesa,k,img,t) VALUES(?,?,?,?)").bind(mesa.id, k, b.img, Date.now()).run();
  return bien({});
}
async function verRetrato(db, mesa, q, k) {
  // la portada de la historia ya es pública como el resto de la invitación; los retratos, solo para la mesa
  const portada = /^portada-\d{1,16}$/.test(k); // la versión es Date.now(): 13 cifras
  if (!portada) miembro(q);
  let f = await conRetratos(db, () => db.prepare("SELECT img FROM retratos WHERE mesa=? AND k=?").bind(mesa.id, k).first());
  // solo se guarda la última portada: quien tenga una versión anterior de la invitación recibe la actual
  if (!f && portada) f = await db.prepare("SELECT img FROM retratos WHERE mesa=? AND k LIKE 'portada-%' ORDER BY t DESC").bind(mesa.id).first();
  if (!f) throw new Fallo(404, "Ese retrato no existe.");
  return bien({ img: f.img });
}
/* El tráiler de la sesión 0: un vídeo corto y sin sonido que abre la invitación. Uno por mesa.
   Es público como la portada, porque se ve antes de entrar; solo lo sube y lo quita el máster. */
const TRAILERS = "CREATE TABLE IF NOT EXISTS trailers (mesa TEXT PRIMARY KEY, k TEXT NOT NULL, vid TEXT NOT NULL, t INTEGER NOT NULL)";
const conTrailers = (db, fn) => conTabla(db, "trailers", TRAILERS, fn);
const VID_OK = /^data:video\/mp4;base64,[A-Za-z0-9+/]+=*$/;
async function subirTrailer(db, mesa, k, req) {
  const b = await cuerpo(req, LIM.trailer + 2000);
  if (typeof b.vid !== "string" || b.vid.length > LIM.trailer || !VID_OK.test(b.vid)) throw new Fallo(400, "El tráiler no es un vídeo válido o pesa demasiado.");
  await conTrailers(db, () => db.prepare("INSERT INTO trailers(mesa,k,vid,t) VALUES(?,?,?,?) ON CONFLICT(mesa) DO UPDATE SET k=excluded.k, vid=excluded.vid, t=excluded.t").bind(mesa.id, k, b.vid, Date.now()).run());
  return bien({});
}
async function verTrailer(db, mesa) {
  // solo se guarda el último: quien tenga una versión anterior de la invitación recibe el actual
  const f = await conTrailers(db, () => db.prepare("SELECT vid FROM trailers WHERE mesa=?").bind(mesa.id).first());
  if (!f || !f.vid) throw new Fallo(404, "Esta mesa no tiene tráiler.");
  return bien({ vid: f.vid });
}
async function quitarTrailer(db, mesa) {
  await conTrailers(db, () => db.prepare("DELETE FROM trailers WHERE mesa=?").bind(mesa.id).run());
  return bien({});
}
async function verAmbiente(db, mesa, q) {
  miembro(q);
  const f = await conAmbientes(db, () => db.prepare("SELECT img,k FROM ambientes WHERE mesa=?").bind(mesa.id).first());
  if (!f || !f.img) throw new Fallo(404, "Este tablero no tiene ambientación.");
  return bien({ img: f.img, k: f.k });
}
async function verImagen(db, mesa, q) {
  miembro(q);
  const f = await db.prepare("SELECT img,imgk FROM tableros WHERE mesa=?").bind(mesa.id).first();
  if (!f || !f.img) throw new Fallo(404, "Este tablero no tiene imagen.");
  return bien({ img: f.img, imgk: f.imgk });
}
/* Un jugador pide mover su ficha o dibujar. El servidor comprueba que puede; quien cambia
   el tablero de verdad es la app del máster, que recoge la jugada y vuelve a publicar. */
async function jugar(db, mesa, q, req) {
  if (!q || !q.j) throw new Fallo(403, "Esto es para los jugadores de la mesa.");
  const b = await cuerpo(req, 12000);
  const ahora = Date.now();
  const [f, mias] = (
    await db.batch([
      db.prepare("SELECT estado FROM tableros WHERE mesa=?").bind(mesa.id),
      db.prepare("SELECT COUNT(*) AS n FROM jugadas WHERE mesa=? AND de=? AND t>?").bind(mesa.id, q.j.id, ahora - 60000),
    ])
  ).map((r) => r.results[0]);
  if (!f) throw new Fallo(404, "El máster no está enseñando ningún tablero.");
  const e = leeJson(f.estado);
  if (!e || typeof e !== "object") throw new Fallo(404, "El máster no está enseñando ningún tablero.");
  const w = Number(e.w) || 0;
  const h = Number(e.h) || 0;
  const c = Number(e.c) || 1;
  let datos;
  // Con hexágonos las filas van más juntas: la misma cuenta que filas() en cuadricula.js.
  const r = c / Math.sqrt(3);
  const filas = Math.max(1, Math.ceil(e.hx === true ? (h - r / 2) / (1.5 * r) - 1e-6 : h / c));
  if (b.tipo === "mover") {
    if (e.mv !== true) throw new Fallo(403, "El máster no ha dado permiso para mover fichas.");
    const tk = (Array.isArray(e.tk) ? e.tk : []).find((x) => x && x.i === b.tok);
    if (!tk || tk.pj !== true || !q.j.pj || tk.n !== q.j.pj) throw new Fallo(403, "Solo puedes mover la ficha de tu personaje.");
    const x = Number(b.x);
    const y = Number(b.y);
    if (!Number.isInteger(x) || !Number.isInteger(y) || x < 0 || y < 0 || x >= Math.ceil(w / c) || y >= filas) throw new Fallo(400, "Esa casilla queda fuera del mapa.");
    datos = { tok: String(b.tok).slice(0, 40), x, y };
  } else if (b.tipo === "trazo") {
    if (e.dr !== true) throw new Fallo(403, "El máster no ha dado permiso para dibujar.");
    const p = Array.isArray(b.p) ? b.p : [];
    if (p.length < 4 || p.length > LIM.trazo * 2 || p.length % 2) throw new Fallo(400, "Ese dibujo no es válido.");
    for (let i = 0; i < p.length; i++) {
      const tope = i % 2 ? h : w;
      if (typeof p[i] !== "number" || !isFinite(p[i]) || p[i] < 0 || p[i] > tope) throw new Fallo(400, "Ese dibujo se sale del mapa.");
    }
    const color = Number.isInteger(b.c) && b.c >= 0 && b.c < 6 ? b.c : 0;
    datos = { c: color, p: p.map((n) => Math.round(n)) };
  } else if (b.tipo === "borrar") {
    if (e.dr !== true) throw new Fallo(403, "El máster no ha dado permiso para dibujar.");
    const x = Number(b.x);
    const y = Number(b.y);
    if (!isFinite(x) || !isFinite(y) || x < 0 || y < 0 || x > w || y > h) throw new Fallo(400, "Ese punto queda fuera del mapa.");
    datos = { x: Math.round(x), y: Math.round(y) };
  } else if (b.tipo === "ataque" || b.tipo === "danio") {
    datos = await jugadaCombate(db, mesa, q, b, e);
  } else throw new Fallo(400, "Jugada desconocida.");
  if (mias.n >= LIM.jugadasPorMinuto) throw new Fallo(429, "Vas muy deprisa. Espera un momento.");
  // un movimiento nuevo sustituye al que ese jugador tuviera en cola, y nadie llena la cola él solo
  const L = [
    db.prepare("SELECT COUNT(*) AS n FROM jugadas WHERE mesa=? AND de=?").bind(mesa.id, q.j.id),
    db.prepare("SELECT COUNT(*) AS n FROM jugadas WHERE mesa=?").bind(mesa.id),
  ];
  if (b.tipo === "mover") L.unshift(db.prepare("DELETE FROM jugadas WHERE mesa=? AND de=? AND tipo='mover'").bind(mesa.id, q.j.id));
  const [cola, todas] = (await db.batch(L)).slice(-2).map((r) => r.results[0]);
  if (cola.n >= LIM.jugadasPorJugador) throw new Fallo(429, "El máster aún no ha recogido tus dibujos. Espera a que vuelva.");
  if (todas.n >= LIM.jugadasPendientes) throw new Fallo(429, "El máster no tiene la app abierta: el tablero no admite más cambios hasta que vuelva.");
  await db.prepare("INSERT INTO jugadas(mesa,de,tipo,datos,t) VALUES(?,?,?,?,?)").bind(mesa.id, q.j.id, b.tipo, JSON.stringify(datos), ahora).run();
  return bien({});
}

/* Ataque o daño pedido desde el móvil durante un combate. Tira el servidor, con el bono y el daño que publicó el máster
   para ese personaje, y deja la tirada en el chat para que la vea toda la mesa. La app del máster la resuelve en el motor. */
async function jugadaCombate(db, mesa, q, b, e) {
  const cb = TURNO.limpia(e.cb);
  if (!cb) throw new Fallo(409, "Ahora no hay ningún combate en el tablero.");
  const yo = TURNO.mio(cb, q.j.pj);
  if (!yo) throw new Fallo(403, "Tu personaje no está en este combate.");
  if (b.tipo === "ataque") {
    if (!yo.toca) throw new Fallo(403, yo.danio ? "Primero tira el daño de tu ataque." : "Todavía no es tu turno.");
    const obj = cb.obj.find((x) => x.i === b.obj);
    if (!obj) throw new Fallo(400, "Ese objetivo ya no está en el combate.");
    const texto = tirar(TURNO.d20(yo.pc.atk), undefined, HOJA.motivo("Ataque a " + obj.n));
    const t = TURNO.lee(texto);
    await ponerMensaje(db, mesa, q, texto, false);
    return { obj: obj.i, pj: yo.pc.n, nat: t.nat, total: t.total };
  }
  if (!yo.danio) throw new Fallo(403, "No tienes ningún daño pendiente de tirar.");
  const obj = cb.obj.find((x) => x.i === cb.pd.i);
  const usado = await ACT.danio(db, mesa, q.j.id);
  const texto = tirar(TURNO.danio(yo.pc.dmg, cb.pd.c) + (usado ? "+1d4" : ""), undefined, HOJA.motivo("Daño a " + obj.n));
  await ponerMensaje(db, mesa, q, texto, false);
  if (usado) await usado();
  return { obj: obj.i, pj: yo.pc.n, total: TURNO.lee(texto).total };
}

/* ---- figuras 3D ---- */
function idModelo(v) {
  if (!/^[A-Za-z0-9_-]{4,40}$/.test(v || "")) throw new Fallo(404, "Esa figura no existe.");
  return v;
}
async function subirModelo(db, mesa, mid, req) {
  const b = await cuerpo(req, LIM.modelo + 2000);
  if (typeof b.datos !== "string" || b.datos.length < 16 || b.datos.length > LIM.modelo || !/^[A-Za-z0-9+/]+=*$/.test(b.datos)) throw new Fallo(400, "La figura no es válida o pesa demasiado.");
  const hay = await db.prepare("SELECT COUNT(*) AS n FROM modelos WHERE mesa=? AND id<>?").bind(mesa.id, mid).first();
  if (hay && hay.n >= LIM.modelos) throw new Fallo(429, "Esta mesa ya tiene " + LIM.modelos + " figuras. Borra alguna antes.");
  await db
    .prepare("INSERT INTO modelos(mesa,id,nombre,datos,t) VALUES(?,?,?,?,?) ON CONFLICT(mesa,id) DO UPDATE SET nombre=excluded.nombre,datos=excluded.datos,t=excluded.t")
    .bind(mesa.id, mid, limpio(b.nombre, 60), b.datos, Date.now())
    .run();
  return bien({});
}
async function verModelo(db, mesa, mid) {
  const f = await db.prepare("SELECT nombre,datos FROM modelos WHERE mesa=? AND id=?").bind(mesa.id, mid).first();
  if (!f) throw new Fallo(404, "Esa figura no existe.");
  return bien({ nombre: f.nombre, datos: f.datos });
}
async function listarModelos(db, mesa) {
  const r = await db.prepare("SELECT id,nombre FROM modelos WHERE mesa=? ORDER BY t").bind(mesa.id).all();
  return bien({ modelos: r.results || [] });
}

/* ---- figuras creadas desde una imagen, con Meshy ----
   La clave de Meshy es un secreto del servidor (CLAVE_MESHY): el navegador nunca la ve.
   Cada figura gasta créditos de esa cuenta, así que solo las pide el máster y con tope diario por mesa. */
const MESHY = "https://api.meshy.ai/openapi/v1/image-to-3d";
function conMeshy(env) {
  if (!env.CLAVE_MESHY) throw new Fallo(503, "Este servidor no tiene configurada la clave de Meshy.");
  return { pedir: env.FETCH || ((u, o) => fetch(u, o)), cab: { authorization: "Bearer " + env.CLAVE_MESHY, "content-type": "application/json" } };
}
async function meshyCrear(db, env, mesa, req) {
  const m = conMeshy(env);
  const b = await cuerpo(req, LIM.meshyImg + 2000);
  if (typeof b.img !== "string" || b.img.length > LIM.meshyImg || !IMG_OK.test(b.img)) throw new Fallo(400, "La imagen no es válida o pesa demasiado.");
  const ahora = Date.now();
  const desde = ahora - 86400000;
  // dos topes diarios: por mesa y para el servidor entero, porque crear otra mesa no debe dar más créditos
  const contar = (k) =>
    db
      .prepare("INSERT INTO frenos(k,n,t) VALUES(?,1,?) ON CONFLICT(k) DO UPDATE SET n=CASE WHEN t>? THEN n+1 ELSE 1 END, t=CASE WHEN t>? THEN t ELSE excluded.t END RETURNING n")
      .bind(k, ahora, desde, desde)
      .first();
  const total = await contar("meshy:*");
  if (!total || total.n > LIM.meshyDiaTotal) throw new Fallo(429, "Este servidor ya ha pedido " + LIM.meshyDiaTotal + " figuras en un día. Vuelve a probar mañana.");
  const f = await contar("meshy:" + mesa.id);
  if (!f || f.n > LIM.meshyDia) throw new Fallo(429, "Esta mesa ya ha pedido " + LIM.meshyDia + " figuras en un día. Vuelve a probar mañana.");
  const r = await m.pedir(MESHY, { method: "POST", headers: m.cab, body: JSON.stringify(b.textura === true
    ? { image_url: b.img, should_remesh: true, target_polycount: 30000, should_texture: true, texture_resolution: "2k", enable_pbr: false }
    : { image_url: b.img, should_remesh: true, target_polycount: 30000, should_texture: false }) });
  const d = await r.json().catch(() => null);
  if (!r.ok || !d || typeof d.result !== "string") {
    throw new Fallo(502, r.status === 401 ? "Meshy no acepta la clave configurada." : r.status === 402 ? "La cuenta de Meshy se ha quedado sin créditos." : "Meshy no ha aceptado la imagen.");
  }
  const ahora2 = Date.now();
  await conTareas(db, () =>
    db.batch([
      db.prepare("DELETE FROM tareas_meshy WHERE t<?").bind(ahora2 - 30 * 86400000),
      db.prepare("INSERT OR REPLACE INTO tareas_meshy(id,mesa,t) VALUES(?,?,?)").bind(d.result, mesa.id, ahora2),
    ])
  );
  return bien({ tarea: d.result });
}
/* Una mesa solo pregunta por las figuras que ha pedido ella: el id de tarea no basta. */
async function tareaDe(db, mesa, v) {
  const tid = idTarea(v);
  const r = await conTareas(db, () => db.prepare("SELECT id FROM tareas_meshy WHERE id=? AND mesa=?").bind(tid, mesa.id).first());
  if (!r) throw new Fallo(404, "Esa tarea no existe.");
  return tid;
}
/* La dirección la da Meshy: aun así, nunca una IP ni un nombre de red interna, con o sin punto final. */
export function hostInterno(host) {
  const h = String(host || "").toLowerCase().replace(/\.+$/, "");
  return !h || h.indexOf(".") < 0 || /^[\d.]+$/.test(h) || h[0] === "[" || /(^|\.)(localhost|local|internal|localdomain|home|lan)$/.test(h);
}
function idTarea(v) {
  if (!/^[A-Za-z0-9_-]{8,80}$/.test(v || "")) throw new Fallo(404, "Esa tarea no existe.");
  return v;
}
async function meshyTarea(env, tid) {
  const m = conMeshy(env);
  const r = await m.pedir(MESHY + "/" + tid, { headers: m.cab });
  if (r.status === 404) throw new Fallo(404, "Esa tarea no existe.");
  const d = await r.json().catch(() => null);
  if (!r.ok || !d || typeof d !== "object") throw new Fallo(502, "Meshy no responde. Prueba en un momento.");
  return { d, m };
}
/* sin textura basta el .stl; la textura solo viaja en el .glb */
function archivoDe(d, quiere) {
  const u = d.model_urls && typeof d.model_urls === "object" ? d.model_urls : {};
  const hay = (k) => typeof u[k] === "string" && !!u[k];
  const fmt = quiere === "glb" && hay("glb") ? "glb" : hay("stl") ? "stl" : hay("glb") ? "glb" : "";
  return { fmt, url: fmt ? u[fmt] : "" };
}
async function meshyVer(env, tid) {
  const { d } = await meshyTarea(env, tid);
  const estado = ["PENDING", "IN_PROGRESS", "SUCCEEDED", "FAILED", "CANCELED"].indexOf(d.status) >= 0 ? d.status : "PENDING";
  return bien({
    estado,
    progreso: Math.max(0, Math.min(100, Math.round(Number(d.progress) || 0))),
    listo: estado === "SUCCEEDED" && !!archivoDe(d).fmt,
    error: estado === "FAILED" ? limpio(d.task_error && d.task_error.message, 200) || "Meshy no ha podido crear la figura." : "",
  });
}
async function meshyArchivo(env, tid, quiere) {
  const { d, m } = await meshyTarea(env, tid);
  const a = archivoDe(d, quiere);
  if (d.status !== "SUCCEEDED" || !a.fmt) throw new Fallo(409, "La figura todavía no está lista.");
  let u;
  try {
    u = new URL(a.url);
  } catch (e) {
    throw new Fallo(502, "Meshy ha devuelto una dirección que no vale.");
  }
  // la dirección la da Meshy: aun así, solo https y nunca una IP ni un nombre interno
  if (u.protocol !== "https:" || hostInterno(u.hostname)) throw new Fallo(502, "Meshy ha devuelto una dirección que no vale.");
  const r = await m.pedir(u.href);
  if (!r.ok) throw new Fallo(502, "No se ha podido descargar la figura de Meshy.");
  if ((Number(r.headers.get("content-length")) || 0) > LIM.meshyArchivo) throw new Fallo(413, "La figura que ha creado Meshy pesa demasiado.");
  // si el origen no dice cuánto pesa, se cuenta al pasar y se corta al llegar al tope
  let visto = 0;
  const tope = new TransformStream({
    transform(trozo, c) {
      visto += trozo.byteLength;
      if (visto > LIM.meshyArchivo) c.error(new Error("demasiado"));
      else c.enqueue(trozo);
    },
  });
  return new Response(r.body.pipeThrough(tope), { status: 200, headers: { ...CORS, "access-control-expose-headers": "x-formato", "content-type": "application/octet-stream", "x-formato": a.fmt, "cache-control": "no-store" } });
}

/* Avisar nunca retrasa ni rompe lo que hace el máster: en Cloudflare sigue después de responder («tras»), y si falla solo se apunta. */
function avisador(env, tras) {
  const avisa = (fn) => {
    const p = fn().catch((e) => console.error("avisos:", e && e.message));
    return tras ? tras(p) : p;
  };
  return Object.assign(avisa, { pedir: env.AVISA || ((u, o) => fetch(u, o)) });
}
export async function atender(req, env, tras) {
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: CORS });
  const url = new URL(req.url);
  const p = url.pathname.replace(/^.*?\/api\/?/, "").split("/").filter(Boolean);
  const M = req.method;
  try {
    if (p[0] === "version" && p.length === 1 && M === "GET") return bien({ p: await publicada(env, req) });
    if (p[0] === "ping" && M === "GET") return bien({ v: 2, db: !!env.DB, alta: !!env.CLAVE_ALTA, cuentas: !!env.CLAVE_ALTA, meshy: !!env.CLAVE_MESHY });
    const db = env.DB;
    if (!db) throw new Fallo(503, "El servidor no tiene base de datos enlazada.");
    if (p[0] === "cuentas" && p.length === 1 && M === "POST") return await registrar(db, env, req);
    if (p[0] === "cuentas" && p.length === 1 && M === "DELETE") return await borrarCuenta(db, req);
    if (p[0] === "cuentas" && p[1] === "recuperar" && p.length === 2 && M === "POST") return await recuperar(db, req);
    if (p[0] === "sesiones" && p.length === 1 && M === "POST") return await entrarCuenta(db, req);
    if (p[0] === "sesiones" && p[1] === "cerrar" && p.length === 2 && M === "POST") return await cerrarOtras(db, req);
    if (p[0] === "sesiones" && p.length === 1 && M === "DELETE") return await salir(db, req);
    if (p[0] === "panel" && p.length === 1 && M === "GET") return await leerPanel(db, req, url);
    if (p[0] === "panel" && p.length === 1 && M === "PUT") return await guardarPanel(db, req);
    if (p[0] === "imagenes" && p.length === 1 && M === "GET") return await listarImagenes(db, req);
    if (p[0] === "imagenes" && p.length === 2) {
      const k = claveImagen(p[1]);
      if (M === "GET") return await verImagenCuenta(db, req, k);
      if (M === "PUT") return await subirImagen(db, req, k);
      if (M === "DELETE") return await borrarImagen(db, req, k);
    }
    if (p[0] !== "mesas") throw new Fallo(404, "No existe.");
    if (p.length === 1 && M === "POST") return await crearMesa(db, env, req);
    // solo publicar y votar una fecha miran lo publicado
    const { mesa, q } = await acceso(db, p[1], req, p.length === 2 || (p.length === 3 && p[2] === "votos"));
    if (p.length === 2 && M === "GET") return await verMesa(db, mesa);
    if (p.length === 3 && p[2] === "jugadores" && M === "POST") return await entrar(db, mesa, req);
    if (p.length === 2 && M === "PUT") return soloDm(q), await publicar(db, mesa, req, avisador(env, tras));
    if (p.length === 2 && M === "DELETE") return soloDm(q), await borrarMesa(db, mesa);
    if (p.length === 3 && p[2] === "reaccion" && M === "POST") return await reaccionar(db, mesa, q, req);
    if (p[2] === "origen") {
      if (p.length === 3 && M === "GET") return await verOrigen(db, mesa, q);
      if (p.length === 3 && M === "POST") return await responderOrigen(db, mesa, q, req);
      if (p.length === 4 && M === "PUT") return soloDm(q), await mandarOrigen(db, mesa, String(p[3]).slice(0, 20), req, avisador(env, tras));
    }
    if (p.length === 3 && p[2] === "banderas" && M === "GET") return await verBanderas(db, mesa, q);
    if (p.length === 3 && p[2] === "banderas" && M === "PUT") return await ponerBanderas(db, mesa, q, req);
    if (p.length === 3 && p[2] === "limites" && M === "GET") return await verLimites(db, mesa, q);
    if (p.length === 3 && p[2] === "limites" && M === "PUT") return await ponerLimites(db, mesa, q, req);
    if (p.length === 3 && p[2] === "pausa" && M === "PUT") return await pedirPausa(db, mesa, q);
    if (p.length === 3 && p[2] === "pausa" && M === "DELETE") return soloDm(q), await quitarPausa(db, mesa);
    if (p.length === 3 && p[2] === "dado" && M === "PUT") return await colorDado(db, mesa, q, req);
    if (p.length === 3 && p[2] === "practica" && M === "PUT") return await apuntaPractica(db, mesa, q, req);
    if (p.length === 3 && p[2] === "yo" && M === "PATCH") return await cambiarYo(db, mesa, q, req);
    if (p.length === 3 && p[2] === "ficha" && M === "PUT") return await guardarFicha(db, mesa, q, req);
    if (p.length === 3 && p[2] === "ficha" && M === "GET") return await verFichas(db, mesa, q);
    if (p[2] === "guia") {
      if (p.length === 3 && M === "PUT") return await guardarGustos(db, mesa, q, req);
      if (p.length === 3 && M === "GET") return await verGuias(db, mesa, q);
      if (p.length === 3 && M === "POST") return await responderPropuesta(db, mesa, q, req);
      if (p.length === 4 && M === "PUT") return soloDm(q), await proponer(db, mesa, String(p[3]).slice(0, 20), req);
    }
    if (p.length === 3 && p[2] === "chat" && M === "GET") return await leerChat(db, mesa, q, url);
    if (p.length === 3 && p[2] === "chat" && M === "POST") return await escribir(db, mesa, q, req);
    if (p.length === 3 && p[2] === "hablando" && M === "POST") return await hablar(db, mesa, q, req);
    if (p.length === 3 && p[2] === "marcha" && M === "POST") return await ponerMarcha(db, mesa, q, req);
    if (p[2] === "meshy") {
      soloDm(q);
      if (p.length === 3 && M === "POST") return await meshyCrear(db, env, mesa, req);
      if (p.length === 4 && M === "GET") return conMeshy(env), await meshyVer(env, await tareaDe(db, mesa, p[3]));
      if (p.length === 5 && p[4] === "archivo" && M === "GET") return conMeshy(env), await meshyArchivo(env, await tareaDe(db, mesa, p[3]), url.searchParams.get("formato"));
    }
    if (p[2] === "modelos") {
      if (p.length === 3 && M === "GET") return miembro(q), await listarModelos(db, mesa);
      if (p.length === 4 && M === "GET") return miembro(q), await verModelo(db, mesa, idModelo(p[3]));
      if (p.length === 4 && M === "PUT") return soloDm(q), await subirModelo(db, mesa, idModelo(p[3]), req);
      if (p.length === 4 && M === "DELETE") {
        soloDm(q);
        await db.prepare("DELETE FROM modelos WHERE mesa=? AND id=?").bind(mesa.id, idModelo(p[3])).run();
        return bien({});
      }
    }
    if (p[2] === "recursos") {
      if (p.length === 3 && M === "PUT") return soloDm(q), await publicarRecursos(db, mesa, req);
      if (p.length === 3 && M === "GET") return await verRecursos(db, mesa, q);
      if (p.length === 4 && p[3] === "usos" && M === "POST") return await gastarObjeto(db, mesa, q, req, env);
      if (p.length === 4 && p[3] === "usos" && M === "GET") return soloDm(q), await verUsos(db, mesa);
      if (p.length === 4 && p[3] === "usos" && M === "DELETE") {
        soloDm(q);
        await conRecursos(db, () => db.prepare("DELETE FROM usos WHERE mesa=? AND id<=?").bind(mesa.id, parseInt(url.searchParams.get("hasta"), 10) || 0).run());
        return bien({});
      }
    }
    if (p.length === 3 && p[2] === "avisos") {
      if (M === "GET") return miembro(q), bien({ clave: (await llavesDe(db)).pub });
      if (M === "PUT") return await ponerAviso(db, mesa, q, req);
      if (M === "DELETE") return await quitarAviso(db, q, req);
    }
    if (p.length === 3 && p[2] === "pase" && M === "POST") return soloJugador(q), await crearPase(db, mesa, q.j.id);
    if (p.length === 3 && p[2] === "pase" && M === "PUT") return await usarPase(db, mesa, req);
    if (p.length === 3 && p[2] === "manifest" && M === "GET") return await manifiesto(db, mesa, req);
    if (p.length === 3 && p[2] === "manifest" && M === "POST") return ponerIcono(mesa, q, req);
    if (p.length === 3 && p[2] === "manifest" && M === "DELETE") return conGalleta(bien({}), req, mesa, "");
    if (p.length === 3 && p[2] === "votos" && M === "PUT") return await votar(db, mesa, q, req);
    if (p.length === 4 && p[2] === "votos" && p[3] === "fijar" && M === "POST") return soloDm(q), await fijarFecha(db, mesa, req);
    if (p.length === 3 && p[2] === "sonido" && M === "PUT") return soloDm(q), await publicarSonido(db, mesa, req);
    if (p.length === 3 && p[2] === "sonido" && M === "GET") return await verSonido(db, mesa, q);
    if (p[2] === "activo") return await ACT.ruta(db, mesa, q, p, M, req);
    if (p[2] === "pruebas") {
      if (p.length === 3 && M === "POST") return soloDm(q), await pedirPruebas(db, mesa, req);
      if (p.length === 3 && M === "GET") return soloDm(q), await verPruebas(db, mesa);
      if (p.length === 4 && M === "POST") return await tirarPrueba(db, mesa, q, String(p[3]).slice(0, 40));
      if (p.length === 4 && M === "DELETE") return soloDm(q), await quitarPrueba(db, mesa, String(p[3]).slice(0, 40));
    }
    if (p.length === 3 && p[2] === "vista") {
      if (M === "GET") return await verVista(db, mesa, q);
      if (M === "PUT") return soloDm(q), await ponerVista(db, mesa, req);
      if (M === "DELETE") return soloDm(q), await quitarVista(db, mesa);
    }
    if (p[2] === "notas") {
      if (p.length === 3 && M === "GET") return await verNotas(db, mesa, q, url);
      if (p.length === 3 && M === "POST") return await ponerNotas(db, mesa, q, req);
      if (p.length === 4 && M === "DELETE") return await borrarNota(db, mesa, q, parseInt(p[3], 10) || 0);
    }
    if (p[2] === "retratos" && p.length === 4) {
      const k = String(p[3]);
      if (!/^[A-Za-z0-9_-]{1,40}$/.test(k)) throw new Fallo(404, "Ese retrato no existe.");
      if (M === "PUT") return soloDm(q), await subirRetrato(db, mesa, k, req);
      if (M === "GET") return await verRetrato(db, mesa, q, k);
    }
    if (p[2] === "trailer" && p.length === 4) {
      if (!/^trailer-\d{1,16}$/.test(String(p[3]))) throw new Fallo(404, "Ese tráiler no existe.");
      if (M === "PUT") return soloDm(q), await subirTrailer(db, mesa, String(p[3]), req);
      if (M === "GET") return await verTrailer(db, mesa);
      if (M === "DELETE") return soloDm(q), await quitarTrailer(db, mesa);
    }
    if (p[2] === "tablero") {
      if (p.length === 3 && M === "PUT") return soloDm(q), await publicarTablero(db, mesa, req);
      if (p.length === 3 && M === "GET") return await verTablero(db, mesa, q, url);
      if (p.length === 3 && M === "DELETE") {
        soloDm(q);
        await db.batch([db.prepare("DELETE FROM tableros WHERE mesa=?").bind(mesa.id), db.prepare("DELETE FROM jugadas WHERE mesa=?").bind(mesa.id)]);
        await conAmbientes(db, () => db.prepare("DELETE FROM ambientes WHERE mesa=?").bind(mesa.id).run());
        return bien({});
      }
      if (p.length === 4 && p[3] === "img" && M === "GET") return await verImagen(db, mesa, q);
      if (p.length === 4 && p[3] === "amb" && M === "GET") return await verAmbiente(db, mesa, q);
      if (p.length === 4 && p[3] === "jugadas" && M === "POST") return await jugar(db, mesa, q, req);
      if (p.length === 4 && p[3] === "jugadas" && M === "DELETE") {
        soloDm(q);
        await db.prepare("DELETE FROM jugadas WHERE mesa=? AND id<=?").bind(mesa.id, parseInt(url.searchParams.get("hasta"), 10) || 0).run();
        return bien({});
      }
    }
    if (p.length === 4 && p[2] === "chat" && M === "DELETE") {
      soloDm(q);
      await deUnViaje(db, [[db.prepare("DELETE FROM mensajes WHERE mesa=? AND id=?").bind(mesa.id, parseInt(p[3], 10) || 0)], cuentaChat(db, mesa, "REPLACE")]);
      return bien({});
    }
    if (p.length === 5 && p[2] === "jugadores" && p[4] === "pj" && M === "POST") return soloDm(q), await decidirPj(db, mesa, String(p[3]).slice(0, 20), req);
    if (p.length === 5 && p[2] === "jugadores" && p[4] === "pase" && M === "POST") return soloDm(q), await paseDelMaster(db, mesa, String(p[3]).slice(0, 20));
    if (p.length === 4 && p[2] === "jugadores" && M === "DELETE") {
      soloDm(q);
      await conPedidos(db, () => db.prepare("DELETE FROM pedidos_pj WHERE mesa=? AND jugador=?").bind(mesa.id, String(p[3]).slice(0, 20)).run());
      await conFichas(db, () => db.prepare("DELETE FROM fichas WHERE mesa=? AND jugador=?").bind(mesa.id, String(p[3]).slice(0, 20)).run());
      await conGuias(db, () => db.prepare("DELETE FROM guias WHERE mesa=? AND jugador=?").bind(mesa.id, String(p[3]).slice(0, 20)).run());
      await conHablando(db, () => db.prepare("DELETE FROM hablando WHERE mesa=? AND jugador=?").bind(mesa.id, String(p[3]).slice(0, 20)).run());
      await conPruebas(db, () => db.prepare("DELETE FROM pruebas WHERE mesa=? AND jugador=?").bind(mesa.id, String(p[3]).slice(0, 20)).run());
      await conDados(db, () => db.prepare("DELETE FROM dados WHERE mesa=? AND jugador=?").bind(mesa.id, String(p[3]).slice(0, 20)).run());
      await conPracticas(db, () => db.prepare("DELETE FROM practicas WHERE mesa=? AND jugador=?").bind(mesa.id, String(p[3]).slice(0, 20)).run());
      await conBanderas(db, () => db.prepare("DELETE FROM banderas WHERE mesa=? AND jugador=?").bind(mesa.id, String(p[3]).slice(0, 20)).run());
      await conLimites(db, () => db.prepare("DELETE FROM limites WHERE mesa=? AND jugador=?").bind(mesa.id, String(p[3]).slice(0, 20)).run());
      await conOrigenes(db, () => db.prepare("DELETE FROM origenes WHERE mesa=? AND jugador=?").bind(mesa.id, String(p[3]).slice(0, 20)).run());
      await conAvisos(db, () => db.prepare("DELETE FROM avisos WHERE mesa=? AND jugador=?").bind(mesa.id, String(p[3]).slice(0, 20)).run());
      await conPases(db, () => db.prepare("DELETE FROM pases WHERE mesa=? AND jugador=?").bind(mesa.id, String(p[3]).slice(0, 20)).run());
      await ACT.deJugador(db, mesa, String(p[3]).slice(0, 20));
      await conVotos(db, () => db.prepare("DELETE FROM votos WHERE mesa=? AND jugador=?").bind(mesa.id, String(p[3]).slice(0, 20)).run());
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
  return atender(context.request, context.env, (p) => context.waitUntil(p));
}
