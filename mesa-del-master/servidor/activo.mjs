/* Modo activo en el servidor: quién gana y gasta Puntos de Impulso. Las reglas están en activo.js.
   Aquí no llega vídeo, ni la calibración, ni la movilidad de nadie: solo la serie hecha. Los puntos caducan con la sesión.
   Las sentencias que cobran o pagan llevan la condición dentro: dos toques a la vez no pagan ni gastan dos veces. */
import "../activo.js";
import "../turno.js";
import "../hoja.js";

const A = globalThis.ACTIVO;
const TURNO = globalThis.TURNO;
const HOJA = globalThis.HOJA;
const DIA = 86400000;
const ESTADO = "CREATE TABLE IF NOT EXISTS activo (mesa TEXT PRIMARY KEY, sesion TEXT NOT NULL, d TEXT NOT NULL, t INTEGER NOT NULL)";
const MOV = "CREATE TABLE IF NOT EXISTS activo_mov (id TEXT PRIMARY KEY, mesa TEXT NOT NULL, jugador TEXT NOT NULL, sesion TEXT NOT NULL, tipo TEXT NOT NULL, k TEXT NOT NULL, n INTEGER NOT NULL, via TEXT NOT NULL, st TEXT NOT NULL, pi INTEGER NOT NULL, pide INTEGER NOT NULL DEFAULT 0, reto TEXT NOT NULL, turno TEXT NOT NULL, apl INTEGER NOT NULL, t INTEGER NOT NULL)";
const SALDO = "(SELECT COALESCE(SUM(pi),0) FROM activo_mov WHERE mesa=? AND jugador=? AND sesion=? AND st='ok')";
const PON = "INSERT INTO activo_mov(id,mesa,jugador,sesion,tipo,k,n,via,st,pi,pide,reto,turno,apl,t) SELECT ?,?,?,?,?,?,?,?,?,?,?,?,?,?,? WHERE ";

/* h: lo que presta la API (Fallo, bien, cuerpo, objeto, azar, deUnViaje, soloDm, soloJugador, ponerMensaje, conVentaja) */
export function activoDe(h) {
  const { Fallo } = h;
  const viaje = (db, L) => h.deUnViaje(db, L.map((s) => [s, ESTADO, MOV]));
  const uno = async (db, s) => (await viaje(db, [s]))[0];
  const deEstado = (db, mesa) => db.prepare("SELECT sesion,d FROM activo WHERE mesa=? AND t>?").bind(mesa.id, Date.now() - A.PI.sesion);
  const deMovs = (db, mesa, j) => db.prepare("SELECT tipo,k,st,pi,reto,turno,apl,t FROM activo_mov WHERE mesa=? AND jugador=? AND sesion=(SELECT sesion FROM activo WHERE mesa=?) ORDER BY t").bind(mesa.id, j, mesa.id);

  function estado(f) {
    if (!f) return null;
    const d = h.objeto(f.d);
    const reto = d.reto && (!d.reto.hasta || d.reto.hasta > Date.now()) ? d.reto : null;
    return { sesion: f.sesion, sin: d.sin === true, reto };
  }
  const suma = (L) => L.reduce((n, m) => n + (m.st === "ok" ? m.pi : 0), 0);
  function movil(f, L) {
    const e = estado(f);
    if (!e) return { on: false };
    const S = L.filter((m) => m.tipo === "ej" && m.st !== "no");
    const libre = S.reduce((t, m) => (m.reto ? t : Math.max(t, m.t + A.PI.descanso)), 0);
    return {
      on: true, sin: e.sin, saldo: Math.max(0, suma(L)), pend: S.filter((m) => m.st === "pend").length, libre, series: S.length, hechos: [...new Set(S.map((m) => m.k))],
      danio: L.some((m) => m.k === "danio" && m.st === "ok" && !m.apl),
      reto: e.reto ? { ...e.reto, hecho: S.some((m) => m.reto === e.reto.id) } : null,
    };
  }
  const lectura = (db, mesa, j) => [[deEstado(db, mesa), ESTADO, MOV], [deMovs(db, mesa, j), ESTADO, MOV]];

  async function abierta(db, mesa, j) {
    const [a, b, c] = (await viaje(db, [
      deEstado(db, mesa), deMovs(db, mesa, j),
      db.prepare("SELECT COUNT(*) AS n FROM activo_mov WHERE mesa=? AND jugador=? AND tipo='ej' AND st<>'no' AND t>?").bind(mesa.id, j, Date.now() - DIA),
    ])).map((r) => r.results);
    const e = estado(a[0]);
    if (!e) throw new Fallo(409, "El modo activo está apagado en esta sesión.");
    return { ...e, L: b, saldo: Math.max(0, suma(b)), hoy: c[0].n };
  }

  async function poner(db, mesa, q, req) {
    h.soloDm(q);
    const b = await h.cuerpo(req, 2000);
    if (b.on !== true) {
      await uno(db, db.prepare("DELETE FROM activo WHERE mesa=?").bind(mesa.id));
      return h.bien({});
    }
    const antes = estado((await uno(db, deEstado(db, mesa))).results[0]);
    const nuevo = b.reto ? A.reto(b.reto) : null;
    if (b.reto && !nuevo) throw new Fallo(400, "Ese reto no es válido.");
    const reto = nuevo ? { ...nuevo, id: h.azar(6), hasta: nuevo.min ? Date.now() + nuevo.min * 60000 : 0 } : b.reto === null || !antes ? null : antes.reto;
    const sin = typeof b.sin === "boolean" ? b.sin : !!(antes && antes.sin);
    await viaje(db, [
      db.prepare("INSERT OR REPLACE INTO activo(mesa,sesion,d,t) VALUES(?,?,?,?)").bind(mesa.id, antes ? antes.sesion : h.azar(6), JSON.stringify({ sin, reto }), Date.now()),
      // de las sesiones pasadas solo hace falta el último día, para el tope por salud
      db.prepare("DELETE FROM activo_mov WHERE mesa=? AND t<? AND sesion<>(SELECT sesion FROM activo WHERE mesa=?)").bind(mesa.id, Date.now() - DIA, mesa.id),
    ]);
    if (nuevo) await avisa(db, mesa, q, "Reto de escena" + (reto.texto ? ": " + reto.texto : "") + ". Vuestra serie " + (reto.larga ? "larga" : "corta") + " de " + A.EJ[reto.ej].n.pie.toLowerCase() + ", en la variante de cada cual, vale " + reto.pi + " PI" + (reto.min ? " durante " + reto.min + " min" : "") + ".");
    return h.bien({});
  }
  /* un aviso que no cabe en el chat no deshace lo que ya está hecho */
  async function avisa(db, mesa, q, texto) {
    try {
      await h.ponerMensaje(db, mesa, q, texto, false);
    } catch (e) {
      if (!(e instanceof Fallo)) throw e;
    }
  }

  async function ver(db, mesa, q) {
    h.soloDm(q);
    const [a, b] = (await viaje(db, [
      deEstado(db, mesa),
      db.prepare("SELECT m.id,m.jugador AS j,u.nombre,u.pj,m.tipo,m.k,m.n,m.via,m.st,m.pi,m.pide,m.reto,m.apl,m.t FROM activo_mov m JOIN jugadores u ON u.id=m.jugador WHERE m.mesa=? AND m.sesion=(SELECT sesion FROM activo WHERE mesa=?) ORDER BY m.t DESC LIMIT 60").bind(mesa.id, mesa.id),
    ])).map((r) => r.results);
    const e = estado(a[0]);
    return h.bien(e ? { on: true, sin: e.sin, reto: e.reto, L: b.map((m) => ({ ...m, apl: !!m.apl })) } : { on: false, L: [] });
  }

  async function serie(db, mesa, q, req) {
    h.soloJugador(q);
    const b = await h.cuerpo(req, 1000);
    const ej = Object.prototype.hasOwnProperty.call(A.EJ, b.ej) ? A.EJ[b.ej] : null;
    const cam = b.via === "cam";
    if (!ej || !Number.isInteger(b.n) || b.n < ej.min || b.n > ej.tope || (cam && !(Number.isFinite(b.ms) && A.creible(b.ej, b.n, b.ms)))) throw new Fallo(400, "Esa serie no es válida.");
    const e = await abierta(db, mesa, q.j.id);
    const reto = b.reto ? String(b.reto).slice(0, 20) : "";
    if (reto && (!e.reto || e.reto.id !== reto)) throw new Fallo(409, "Ese reto ya ha terminado.");
    if (reto && e.reto.ej !== b.ej) throw new Fallo(400, "El reto pide otro ejercicio.");
    if (e.hoy >= A.PI.dia) throw new Fallo(429, "Por hoy ya has hecho bastantes series. Mañana vuelven a dar Impulso.");
    const S = e.L.filter((m) => m.tipo === "ej" && m.st !== "no");
    const pide = A.premio({ reto: reto ? e.reto.pi : 0, larga: b.larga === true, previas: S.length, nueva: !S.some((m) => m.k === b.ej), saldo: 0 });
    const pi = cam ? Math.min(pide, A.PI.cartera - e.saldo) : 0;
    const ahora = Date.now();
    const guarda = reto ? "NOT EXISTS (SELECT 1 FROM activo_mov WHERE mesa=? AND jugador=? AND st<>'no' AND reto=?)" : "NOT EXISTS (SELECT 1 FROM activo_mov WHERE mesa=? AND jugador=? AND st<>'no' AND tipo='ej' AND reto='' AND t>?)";
    const r = await uno(db, db.prepare(PON + guarda).bind(h.azar(8), mesa.id, q.j.id, e.sesion, "ej", b.ej, b.n, cam ? "cam" : "decl", cam ? "ok" : "pend", pi, pide, reto, "", 1, ahora, mesa.id, q.j.id, reto || ahora - A.PI.descanso));
    if (!r.meta.changes) throw reto ? new Fallo(409, "Ya has superado este reto.") : new Fallo(429, "Entre serie y serie con premio pasan diez minutos.");
    if (reto && cam) await avisa(db, mesa, q, "⚡ Supera el reto de escena" + (e.reto.texto ? ": " + e.reto.texto : "") + ".");
    return h.bien({ pi, pend: !cam });
  }

  async function turnoDe(db, mesa) {
    const f = await db.prepare("SELECT estado FROM tableros WHERE mesa=?").bind(mesa.id).first();
    const cb = f && TURNO.limpia(h.objeto(f.estado).cb);
    return cb && cb.r > 0 ? cb.r + ":" + cb.t : "";
  }
  async function pruebaPara(db, mesa, q, id, bono) {
    const f = await h.conPruebas(db, () => db.prepare("SELECT que,modo FROM pruebas WHERE mesa=? AND id=? AND jugador=? AND d IS NULL").bind(mesa.id, id, q.j.id).first());
    if (!f) throw new Fallo(404, "Esa tirada ya no está pendiente.");
    if (A.bonoDe(f.que) !== bono) throw new Fallo(400, "Ese bonificador no vale para esa tirada.");
    if (f.modo === "adv") throw new Fallo(409, "Esa tirada ya tiene ventaja.");
  }

  async function gasto(db, mesa, q, req) {
    h.soloJugador(q);
    const b = await h.cuerpo(req, 1000);
    const bono = A.bono(b.b);
    if (!bono) throw new Fallo(400, "Ese bonificador no existe.");
    const prueba = bono.a && b.prueba ? String(b.prueba).slice(0, 40) : "";
    const suelta = bono.a && !prueba;
    if (suelta && (A.bonoDe(b.que) !== bono || !Number.isInteger(b.k) || Math.abs(b.k) > 30)) throw new Fallo(400, "Elige a qué tirada va la ventaja.");
    const e = await abierta(db, mesa, q.j.id);
    if (e.sin) throw new Fallo(409, "El máster ha marcado esta escena como sin Impulso.");
    if (prueba) await pruebaPara(db, mesa, q, prueba, bono);
    if (e.saldo < bono.c) throw new Fallo(409, "No te llega el Impulso: cuesta " + bono.c + " PI.");
    const turno = await turnoDe(db, mesa);
    if (turno && e.L.reduce((n, m) => n - (m.st === "ok" && m.turno === turno ? m.pi : 0), 0) + bono.c > A.PI.turno) throw new Fallo(409, "En un turno de combate se gastan " + A.PI.turno + " PI como mucho.");
    const id = h.azar(8);
    const yo = [mesa.id, q.j.id, e.sesion];
    const r = await uno(db, db.prepare(PON + SALDO + ">=? AND (?='' OR (SELECT COALESCE(SUM(-pi),0) FROM activo_mov WHERE mesa=? AND jugador=? AND sesion=? AND st='ok' AND turno=?)+?<=?) AND (?<>'danio' OR NOT EXISTS (SELECT 1 FROM activo_mov WHERE mesa=? AND jugador=? AND sesion=? AND st='ok' AND k='danio' AND apl=0))")
      .bind(id, ...yo, "gasto", bono.id, 0, "", "ok", -bono.c, 0, "", turno, bono.a ? 1 : 0, Date.now(), ...yo, bono.c, turno, ...yo, turno, bono.c, A.PI.turno, bono.id, ...yo));
    if (!r.meta.changes) throw new Fallo(409, bono.id === "danio" ? "Ya tienes un +1d4 guardado para tu próximo daño." : "Ese Impulso ya está gastado.");
    try {
      if (prueba) {
        const u = await db.prepare("UPDATE pruebas SET modo=CASE modo WHEN 'dis' THEN 'n' ELSE 'adv' END WHERE mesa=? AND id=? AND jugador=? AND d IS NULL AND modo<>'adv'").bind(mesa.id, prueba, q.j.id).run();
        if (!u.meta.changes) throw new Fallo(409, "Esa tirada ya está hecha.");
      } else if (suelta) await h.ponerMensaje(db, mesa, q, h.conVentaja({ modo: "adv", k: b.k }, HOJA.motivo(bono.a.find((x) => A.bonoDe(x) === bono && x.toLowerCase() === String(b.que).toLowerCase()) || bono.a[0]) + " con Impulso"), false);
    } catch (x) {
      await db.prepare("DELETE FROM activo_mov WHERE id=?").bind(id).run(); // no se ha aplicado: no cuesta
      throw x;
    }
    if (!suelta) await avisa(db, mesa, q, "⚡ Gasta " + bono.c + " PI. " + bono.n + ".");
    return h.bien({});
  }

  /* El máster aprueba o anula una serie, da por aplicado un gasto o lo veta. Vetar devuelve los puntos. */
  async function decidir(db, mesa, q, id, req) {
    h.soloDm(q);
    const b = await h.cuerpo(req, 200);
    const f = (await uno(db, db.prepare("SELECT jugador,sesion,tipo,pide FROM activo_mov WHERE mesa=? AND id=?").bind(mesa.id, id))).results[0];
    if (!f) throw new Fallo(404, "Eso ya no está en el registro.");
    const s = b.ok !== true
      ? db.prepare("UPDATE activo_mov SET st='no' WHERE mesa=? AND id=? AND st<>'no'").bind(mesa.id, id)
      : f.tipo === "gasto"
        ? db.prepare("UPDATE activo_mov SET apl=1 WHERE mesa=? AND id=? AND st='ok' AND apl=0").bind(mesa.id, id)
        : db.prepare("UPDATE activo_mov SET st='ok', pi=MAX(0,MIN(pide,?-MAX(0," + SALDO + "))) WHERE mesa=? AND id=? AND st='pend'").bind(A.PI.cartera, mesa.id, f.jugador, f.sesion, mesa.id, id);
    if (!(await s.run()).meta.changes) throw new Fallo(409, "Eso ya estaba decidido.");
    return h.bien({});
  }

  /* el +1d4 guardado: devuelve cómo darlo por usado, o null */
  async function danio(db, mesa, j) {
    const [a, b] = (await viaje(db, [deEstado(db, mesa), db.prepare("SELECT id FROM activo_mov WHERE mesa=? AND jugador=? AND k='danio' AND st='ok' AND apl=0 AND sesion=(SELECT sesion FROM activo WHERE mesa=?)").bind(mesa.id, j, mesa.id)])).map((r) => r.results[0]);
    return a && b ? () => db.prepare("UPDATE activo_mov SET apl=1 WHERE id=?").bind(b.id).run() : null;
  }

  async function ruta(db, mesa, q, p, M, req) {
    if (p.length === 3 && M === "GET") return ver(db, mesa, q);
    if (p.length === 3 && M === "POST") return poner(db, mesa, q, req);
    if (p.length === 4 && M === "POST" && p[3] === "serie") return serie(db, mesa, q, req);
    if (p.length === 4 && M === "POST" && p[3] === "gasto") return gasto(db, mesa, q, req);
    if (p.length === 4 && M === "PATCH") return decidir(db, mesa, q, String(p[3]).slice(0, 20), req);
    throw new Fallo(404, "No existe.");
  }
  const borra = (db, donde, ...v) => viaje(db, ["activo", "activo_mov"].map((t) => db.prepare("DELETE FROM " + t + " WHERE " + donde).bind(...v)));
  return {
    ruta, lectura, movil, danio,
    deMesa: (db, mesa) => borra(db, "mesa=?", mesa.id),
    huerfanos: (db) => borra(db, "mesa NOT IN (SELECT id FROM mesas)"),
    deJugador: (db, mesa, j) => uno(db, db.prepare("DELETE FROM activo_mov WHERE mesa=? AND jugador=?").bind(mesa.id, j)),
  };
}
