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

export async function onRequest(context) {
  if (oculto(new URL(context.request.url).pathname)) return new Response("No existe.", { status: 404, headers: { "content-type": "text/plain; charset=utf-8" } });
  return context.next();
}
