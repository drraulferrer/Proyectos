/* Escenario 3D hecho a mano: cada casilla tiene suelo, altura, pieza y giro.
   Aquí va el dato y sus operaciones, sin three.js: se prueba en Node. El dibujo está en escenario3d.js.
   Formato (v1): { v:1, w, h, f:[filas de suelo], l:[filas de altura], p:[filas de pieza], r:[filas de giro] },
   con una letra por casilla en cada fila. */

export const MAX_LADO = 80;
export const MAX_NIVEL = 6;
export const PASO = 0.5; // casillas de alto por nivel (0,75 m)
export const VACIO = " ";
export const SIN_PIEZA = ".";

export const SUELOS = [
  { id: "s", nombre: "Losas", color: 0x8a8594 },
  { id: "c", nombre: "Roca", color: 0x5d5763 },
  { id: "d", nombre: "Tierra", color: 0x7a5f44 },
  { id: "g", nombre: "Hierba", color: 0x5f8a4a },
  { id: "w", nombre: "Madera", color: 0x9a7448 },
  { id: "a", nombre: "Arena", color: 0xcdb685 },
  { id: "n", nombre: "Nieve", color: 0xe6ebf0 },
  { id: "u", nombre: "Agua", color: 0x3f7fb0 },
  { id: "v", nombre: "Lava", color: 0xe0562a },
  { id: VACIO, nombre: "Vacío", color: 0x000000 },
];
export const PIEZAS = [
  { id: "w", nombre: "Muro" },
  { id: "c", nombre: "Medio muro" },
  { id: "p", nombre: "Pilar" },
  { id: "d", nombre: "Puerta" },
  { id: "s", nombre: "Escalera" },
  { id: "t", nombre: "Árbol" },
  { id: "i", nombre: "Pino" },
  { id: "b", nombre: "Arbusto" },
  { id: "r", nombre: "Roca" },
  { id: "a", nombre: "Antorcha" },
  { id: "m", nombre: "Mesa" },
  { id: "l", nombre: "Barril" },
  { id: "x", nombre: "Caja" },
  { id: "e", nombre: "Estatua" },
];
const LETRAS_SUELO = SUELOS.map((s) => s.id).join("");
const LETRAS_PIEZA = SIN_PIEZA + PIEZAS.map((p) => p.id).join("");
const CAPAS = [["f", LETRAS_SUELO, VACIO], ["l", "0123456", "0"], ["p", LETRAS_PIEZA, SIN_PIEZA], ["r", "0123", "0"]];

const fila = (letra, n) => new Array(n + 1).join(letra);
const cabe = (cols, filas) => Number.isInteger(cols) && Number.isInteger(filas) && cols >= 1 && filas >= 1 && cols <= MAX_LADO && filas <= MAX_LADO;

/* Escenario nuevo con un suelo de base. «muros» son las casillas marcadas en el plano: {"x,y":"w"|"c"}. */
export function nuevo(cols, filas, base, muros) {
  if (!cabe(cols, filas)) return null;
  const suelo = LETRAS_SUELO.includes(base) ? base : "s";
  const b = { v: 1, w: cols, h: filas, f: [], l: [], p: [], r: [] };
  for (let y = 0; y < filas; y++) {
    let p = "";
    for (let x = 0; x < cols; x++) { const m = muros && muros[x + "," + y]; p += m === "w" || m === "c" ? m : SIN_PIEZA; }
    b.f.push(fila(suelo, cols)); b.l.push(fila("0", cols)); b.p.push(p); b.r.push(fila("0", cols));
  }
  return b;
}

/* Copia saneada y ajustada al tamaño del mapa (recorta o rellena con vacío). null si no vale. */
export function limpio(b, cols, filas) {
  if (!b || typeof b !== "object" || !cabe(cols, filas)) return null;
  const o = { v: 1, w: cols, h: filas };
  for (const [k, letras, relleno] of CAPAS) {
    const origen = Array.isArray(b[k]) ? b[k] : [];
    o[k] = [];
    for (let y = 0; y < filas; y++) {
      const s = typeof origen[y] === "string" ? origen[y] : "";
      let t = "";
      for (let x = 0; x < cols; x++) { const c = s.charAt(x); t += c && letras.includes(c) ? c : relleno; }
      o[k].push(t);
    }
  }
  return o;
}

export function celda(b, x, y) {
  if (!b || x < 0 || y < 0 || x >= b.w || y >= b.h || x !== Math.floor(x) || y !== Math.floor(y)) return null;
  return { f: b.f[y].charAt(x), l: +b.l[y].charAt(x), p: b.p[y].charAt(x), r: +b.r[y].charAt(x) };
}

/* Altura de una casilla, en casillas. El agua y la lava quedan algo hundidas. */
export function alto(b, x, y) {
  const c = celda(b, Math.floor(x), Math.floor(y));
  return c && c.f !== VACIO ? c.l * PASO : 0;
}

/* Lo más alto del escenario, piezas incluidas: hasta ahí tiene que llegar la niebla. */
export function techo(b) {
  let nivel = 0;
  for (const s of b.l) for (const c of s) if (+c > nivel) nivel = +c;
  return nivel * PASO + 2.5;
}

const cambia = (filas, y, x, letra) => filas.map((s, i) => (i === y ? s.slice(0, x) + letra + s.slice(x + 1) : s));

/* Aplica una herramienta a una casilla y devuelve un escenario nuevo (o el mismo si no cambia nada).
   op: {t:"suelo",v} · {t:"sube"} · {t:"baja"} · {t:"pieza",v} · {t:"gira"} · {t:"quita"} */
export function pintar(b, x, y, op) {
  const c = celda(b, x, y);
  if (!c || !op) return b;
  if (op.t === "suelo") {
    if (!LETRAS_SUELO.includes(op.v) || op.v === c.f) return b;
    if (op.v !== VACIO) return { ...b, f: cambia(b.f, y, x, op.v) };
    return { ...b, f: cambia(b.f, y, x, VACIO), l: cambia(b.l, y, x, "0"), p: cambia(b.p, y, x, SIN_PIEZA), r: cambia(b.r, y, x, "0") };
  }
  if (c.f === VACIO) return b; // sobre el vacío no se levanta ni se coloca nada
  if (op.t === "sube" || op.t === "baja") {
    const n = Math.max(0, Math.min(MAX_NIVEL, c.l + (op.t === "sube" ? 1 : -1)));
    return n === c.l ? b : { ...b, l: cambia(b.l, y, x, String(n)) };
  }
  if (op.t === "pieza") {
    if (op.v === SIN_PIEZA || !LETRAS_PIEZA.includes(op.v) || op.v === c.p) return b;
    return { ...b, p: cambia(b.p, y, x, op.v) };
  }
  if (op.t === "quita") return c.p === SIN_PIEZA ? b : { ...b, p: cambia(b.p, y, x, SIN_PIEZA), r: cambia(b.r, y, x, "0") };
  if (op.t === "gira") return c.p === SIN_PIEZA ? b : { ...b, r: cambia(b.r, y, x, String((c.r + 1) % 4)) };
  return b;
}

/* Lo que puede ver un jugador: las casillas que la niebla tapa del todo («0») viajan vacías. */
export function visible(b, niebla) {
  if (!b || !Array.isArray(niebla)) return b;
  const o = { v: 1, w: b.w, h: b.h, f: [], l: [], p: [], r: [] };
  for (let y = 0; y < b.h; y++) {
    const n = typeof niebla[y] === "string" ? niebla[y] : "";
    for (const [k, , relleno] of CAPAS) {
      let t = "";
      for (let x = 0; x < b.w; x++) t += (n.charAt(x) || "0") === "0" ? relleno : b[k][y].charAt(x);
      o[k].push(t);
    }
  }
  return o;
}

/* Número estable entre 0 y 1 para una casilla: da variedad a árboles y rocas sin que bailen al repintar. */
export function semilla(x, y) {
  let n = (x * 374761393 + y * 668265263) | 0;
  n = (n ^ (n >>> 13)) * 1274126177;
  return ((n ^ (n >>> 16)) >>> 0) / 4294967295;
}
