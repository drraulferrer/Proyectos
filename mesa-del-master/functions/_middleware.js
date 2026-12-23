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

/* El enlace de una mesa (/?m=código) tiene que salir del servidor con el manifiesto de esa mesa ya puesto. La página
   también lo cambia al cargar, pero Safari en iPhone, al añadir la app a la pantalla de inicio, se queda con el que
   venía en el HTML: con el del panel, la app instalada se abría en el panel del máster y no en la mesa. */
const MESA = /(?:^\?|&)m=([a-z0-9]{12})(?:&|$)/;

export function mesaDe(ruta, busca) {
  if (ruta !== "/" && ruta !== "/index.html") return null;
  const m = MESA.exec(String(busca || ""));
  return m ? m[1] : null;
}

/* Rewriter es el HTMLRewriter de Cloudflare. En el servidor local no existe y la página se sirve como está. */
export function conManifiesto(res, id, Rewriter) {
  if (!Rewriter || !res || !res.ok || !/^text\/html/i.test(res.headers.get("content-type") || "")) return res;
  const etag = res.headers.get("etag");
  const r = new Rewriter().on('link[rel="manifest"]', { element(e) { e.setAttribute("href", "/api/mesas/" + id + "/manifest"); } }).transform(res);
  if (!etag || r.headers.get("etag")) return r;
  /* el service worker compara esta marca para saber si hay versión nueva: las dos variantes de la página llevan la misma */
  const h = new Headers(r.headers);
  h.set("etag", etag);
  return new Response(r.body, { status: r.status, statusText: r.statusText, headers: h });
}

export async function onRequest(context) {
  const url = new URL(context.request.url);
  if (oculto(url.pathname)) return new Response("No existe.", { status: 404, headers: { "content-type": "text/plain; charset=utf-8" } });
  const p = portadaDe(url.hostname, url.pathname);
  if (p && context.env && context.env.ASSETS) return context.env.ASSETS.fetch(new Request(new URL(p, url), context.request));
  const id = p ? null : mesaDe(url.pathname, url.search);
  if (id) return conManifiesto(await context.next(), id, globalThis.HTMLRewriter);
  return context.next();
}
