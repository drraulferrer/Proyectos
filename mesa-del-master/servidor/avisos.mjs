/* Crónicas D&D: avisos con la app cerrada (Web Push).
   El contenido va cifrado para cada móvil (RFC 8291) y el envío, firmado con la llave del servidor (RFC 8292).
   Aquí no se toca la base de datos: eso lo hace functions/api/[[ruta]].js. */
import "../fechas.js";

const FE = globalThis.FECHAS;
const SITIO = "https://www.cronicasdnd.com"; // con quién contactar si un envío da problemas; nunca un correo
const VIDA = 3 * 86400; // segundos que el servicio guarda un aviso para un móvil apagado
const ESPERA = 8000;
const REGISTRO = 4096;
const SERVICIOS = /^(fcm\.googleapis\.com|([a-z0-9-]+\.)+push\.services\.mozilla\.com|([a-z0-9-]+\.)+push\.apple\.com|([a-z0-9-]+\.)+notify\.windows\.com)$/;
const CURVA = { name: "ECDH", namedCurve: "P-256" };
const FIRMA = { name: "ECDSA", namedCurve: "P-256" };
const txt = (s) => new TextEncoder().encode(s);

export function b64(b) {
  return btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}
export function bytes(s) {
  return Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));
}
function une(...L) {
  return Uint8Array.from(L.flatMap((x) => Array.from(x)));
}
async function par(tipo, usos) {
  const k = await crypto.subtle.generateKey(tipo, true, usos);
  return { pub: b64(await crypto.subtle.exportKey("raw", k.publicKey)), jwk: await crypto.subtle.exportKey("jwk", k.privateKey) };
}
/* La pareja de llaves del servidor: se crea una vez y la privada no sale de la base de datos. */
export const llaves = () => par(FIRMA, ["sign", "verify"]);

async function deriva(secreto, sal, info, n) {
  const k = await crypto.subtle.importKey("raw", secreto, "HKDF", false, ["deriveBits"]);
  return new Uint8Array(await crypto.subtle.deriveBits({ name: "HKDF", hash: "SHA-256", salt: sal, info }, k, n * 8));
}
/* «fija» solo la usan las pruebas, para repetir el ejemplo del RFC. */
export async function cifra(texto, s, fija) {
  const mia = fija || { sal: crypto.getRandomValues(new Uint8Array(16)), ...(await par(CURVA, ["deriveBits"])) };
  const suya = bytes(s.p), pub = bytes(mia.pub);
  const { kty, crv, x, y, d } = mia.jwk;
  const priv = await crypto.subtle.importKey("jwk", { kty, crv, x, y, d }, CURVA, false, ["deriveBits"]);
  const comun = await crypto.subtle.deriveBits({ name: "ECDH", public: await crypto.subtle.importKey("raw", suya, CURVA, false, []) }, priv, 256);
  const base = await deriva(comun, bytes(s.a), une(txt("WebPush: info\0"), suya, pub), 32);
  const clave = await deriva(base, mia.sal, txt("Content-Encoding: aes128gcm\0"), 16);
  const iv = await deriva(base, mia.sal, txt("Content-Encoding: nonce\0"), 12);
  const k = await crypto.subtle.importKey("raw", clave, "AES-GCM", false, ["encrypt"]);
  const c = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv }, k, une(txt(texto), [2])));
  return une(mia.sal, [0, 0, REGISTRO >> 8, REGISTRO & 255, pub.length], pub, c);
}
export async function firma(punto, ll, ahora) {
  const parte = (o) => b64(txt(JSON.stringify(o)));
  const t = parte({ typ: "JWT", alg: "ES256" }) + "." + parte({ aud: new URL(punto).origin, exp: Math.floor(ahora / 1000) + 12 * 3600, sub: SITIO });
  const { kty, crv, x, y, d } = ll.jwk;
  const k = await crypto.subtle.importKey("jwk", { kty, crv, x, y, d }, FIRMA, false, ["sign"]);
  return t + "." + b64(await crypto.subtle.sign({ name: "ECDSA", hash: "SHA-256" }, k, txt(t)));
}

/* La dirección la manda el navegador del jugador y el servidor llama a ella: solo valen las de los servicios conocidos. */
export function suscripcion(b) {
  const { e, p, a } = b && typeof b === "object" ? b : {};
  if (typeof e !== "string" || e.length > 1000 || !/^B[A-Za-z0-9_-]{86}$/.test(p || "") || !/^[A-Za-z0-9_-]{22}$/.test(a || "")) return null;
  let u;
  try {
    u = new URL(e);
  } catch (z) {
    return null;
  }
  return u.protocol === "https:" && !u.port && !u.username && !u.password && SERVICIOS.test(u.hostname) ? { e, p, a } : null;
}

const cuando = (s) => {
  const n = s && s.next && typeof s.next === "object" ? s.next : {};
  return FE.clave(n.date, n.time) || FE.clave(n.date);
};
/* De qué hay que avisar al pasar de lo publicado antes a lo de ahora. «nuevas» son los días que falta por votar. */
export function cambios(antes, ahora, hoy) {
  const f = cuando(ahora);
  const viejas = FE.limpia(antes && antes.fe), nuevas = FE.limpia(ahora && ahora.fe, hoy).filter((k) => viejas.indexOf(k) < 0);
  return [
    ...(f && f !== cuando(antes) && f.slice(0, 10) >= hoy ? [{ k: "fecha", x: "Próxima sesión: " + FE.texto(f) + "." }] : []),
    ...(nuevas.length ? [{ k: "voto", x: "El máster propone fechas para jugar. Falta tu voto.", nuevas }] : []),
  ];
}
export const ORIGEN = { k: "origen", x: "El máster te ha mandado una propuesta para tu personaje." };

/* Manda un aviso a varios móviles. Devuelve las direcciones que ya no existen, para borrarlas. */
export async function envia(L, aviso, mesa, ll, pedir) {
  const firmas = new Map(), carga = JSON.stringify({ k: aviso.k, x: aviso.x, m: mesa });
  for (const s of L) {
    const o = new URL(s.e).origin;
    if (!firmas.has(o)) firmas.set(o, await firma(s.e, ll, Date.now()));
  }
  const R = await Promise.all(L.map(async (s) => {
    try {
      const r = await pedir(s.e, {
        method: "POST",
        redirect: "manual",
        signal: AbortSignal.timeout(ESPERA),
        headers: { authorization: "vapid t=" + firmas.get(new URL(s.e).origin) + ", k=" + ll.pub, "content-type": "application/octet-stream", "content-encoding": "aes128gcm", ttl: String(VIDA), topic: aviso.k + mesa },
        body: await cifra(carga, s),
      });
      if (r.status === 404 || r.status === 410) return s.e;
      if (r.status >= 300) console.error("aviso rechazado:", r.status, new URL(s.e).hostname);
    } catch (e) {
      console.error("aviso sin enviar:", e && e.message);
    }
    return "";
  }));
  return R.filter(Boolean);
}
