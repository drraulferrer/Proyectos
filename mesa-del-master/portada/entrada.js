/* Lo que la portada tiene que acertar sin depender de la página: el código de la mesa que pega
   un jugador, adónde se le manda, qué escena sale con cada tirada y si un ataque acierta. */

export const APP = "https://app.cronicasdnd.com/";
const CODIGO = /^[a-z0-9]{12}$/;
// solo se aceptan enlaces de la propia app, para no mandar a nadie a otra web
const HOSTS = ["app.cronicasdnd.com", "cronicasdnd.com", "www.cronicasdnd.com", "cronicas-60f.pages.dev", "drraulferrer.github.io"];

/* Un código de 12 letras y cifras, o un enlace de invitación entero (con o sin https://). */
export function codigoDe(texto) {
  const t = String(texto || "").trim();
  if (!t) return null;
  // el código se enseña en grupos de cuatro («hvgm 56q4 5cat»): se aceptan espacios y guiones entre medias
  const junto = /^[a-z0-9\s-]+$/i.test(t) ? t.replace(/[\s-]/g, "").toLowerCase() : "";
  if (CODIGO.test(junto)) return { m: junto, para: "" };
  let u;
  try { u = new URL(/^https?:\/\//i.test(t) ? t : "https://" + t); } catch (e) { return null; }
  if (HOSTS.indexOf(u.hostname.toLowerCase()) < 0) return null;
  const m = (u.searchParams.get("m") || "").toLowerCase();
  if (!CODIGO.test(m)) return null;
  return { m, para: (u.searchParams.get("para") || "").trim().slice(0, 40) };
}

export function enlaceDe(c) {
  return APP + "?m=" + c.m + (c.para ? "&para=" + encodeURIComponent(c.para) : "");
}

/* La cabecera se mueve solo si no molesta: ni con «reducir movimiento», ni con ahorro de datos,
   ni cuando el navegador no reproduce el vídeo. En esos casos se queda la foto. */
export function cabeceraViva(o) {
  const x = o || {};
  return !x.reduce && !x.ahorro && !!x.puede;
}

/* 1-7 el mapa, 8-14 el combate, 15-20 el móvil. */
export function escenaDe(d20) {
  return d20 <= 7 ? "mapa" : d20 <= 14 ? "combate" : "movil";
}

/* Reglas del SRD 5.2.1: se acierta si el total iguala o supera la CA; un 20 natural siempre acierta y es crítico,
   un 1 natural siempre falla. */
export function ataque(d20, bono, ca) {
  const total = d20 + bono;
  return { total, acierta: d20 === 20 || (d20 !== 1 && total >= ca), critico: d20 === 20 };
}
