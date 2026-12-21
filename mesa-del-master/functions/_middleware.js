/* Crónicas D&D: la carpeta entera se publica en Cloudflare Pages, también lo que solo sirve para trabajar
   (las pruebas y el esquema de servidor/, la configuración de wrangler.toml, las notas de ARRANQUE.md).
   Este filtro responde 404 a esas rutas. _routes.json hace que solo pase por aquí lo que hace falta: el resto
   de la web sigue siendo estático y no gasta invocaciones. */
const OCULTOS = [/^\/servidor(\/|$)/, /^\/functions(\/|$)/, /^\/wrangler\.toml$/, /^\/arranque\.md$/];

export function oculto(ruta) {
  let r = String(ruta || "/");
  try {
    r = decodeURIComponent(r);
  } catch (e) {
    return true; // una ruta mal codificada no lleva a nada útil
  }
  r = r.toLowerCase().replace(/\/{2,}/g, "/");
  return OCULTOS.some((x) => x.test(r));
}

/* La portada (carpeta portada/) se sirve en la raíz de www.cronicasdnd.com y cronicasdnd.com. Solo la raíz pasa
   por aquí: la portada pide sus ficheros con rutas /portada/..., que salen estáticos desde cualquier dominio. */
const PORTADA = ["www.cronicasdnd.com", "cronicasdnd.com"];

export function portadaDe(host, ruta) {
  return ruta === "/" && PORTADA.includes(String(host || "").toLowerCase()) ? "/portada/" : null;
}

export async function onRequest(context) {
  const url = new URL(context.request.url);
  if (oculto(url.pathname)) return new Response("No existe.", { status: 404, headers: { "content-type": "text/plain; charset=utf-8" } });
  const p = portadaDe(url.hostname, url.pathname);
  if (p && context.env && context.env.ASSETS) return context.env.ASSETS.fetch(new Request(new URL(p, url), context.request));
  return context.next();
}
