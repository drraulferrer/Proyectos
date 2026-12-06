/* Terrenos de partida: escenarios hechos con las mismas herramientas del editor, que se adaptan al tamaño del mapa.
   Sin three.js. Cada uno recibe columnas y filas y devuelve un escenario v2 (o null si el mapa no cabe).
   No hay azar de verdad: la variedad sale de «semilla», así que el mismo mapa da siempre el mismo terreno. */
import { nuevo, pintar, poner, celda, semilla, MAX_NIVEL } from "./escenario-calc.js?v=3";

const cada = (b, fn) => { let o = b; for (let y = 0; y < b.h; y++) for (let x = 0; x < b.w; x++) o = fn(o, x, y) || o; return o; };
const suelo = (b, x, y, v) => pintar(b, x, y, { t: "suelo", v });
const pieza = (b, x, y, v) => (celda(b, x, y) ? pintar(pintar(b, x, y, { t: "quita" }), x, y, { t: "pieza", v }) : b);
const altura = (b, x, y, n) => pintar(b, x, y, { t: "aplana", n: Math.max(0, Math.min(MAX_NIVEL, Math.round(n))) });
const libre = (b, x, y) => { const c = celda(b, x, y); return !!c && c.f !== " " && c.p === "." && c.a < 0 && !b.o.some((o) => o[1] === x && o[2] === y); };
const cosa = (b, id, x, y, r) => (libre(b, x, y) ? poner(b, id, x, y, r || 0) : b);
const con = (b, extra) => ({ ...b, ...extra });
const entre = (n, a, z) => Math.max(a, Math.min(z, Math.round(n)));
/* rectángulo de piezas con huecos: «puertas» es una lista de [x, y, pieza] */
function recinto(b, x0, y0, x1, y1, muro, puertas) {
  let o = b;
  for (let x = x0; x <= x1; x++) { o = pieza(o, x, y0, muro); o = pieza(o, x, y1, muro); }
  for (let y = y0; y <= y1; y++) { o = pieza(o, x0, y, muro); o = pieza(o, x1, y, muro); }
  for (const [x, y, v] of puertas || []) o = pieza(o, x, y, v);
  return o;
}
const bosque = (b, densidad, donde) => cada(b, (o, x, y) => (donde(x, y) && libre(o, x, y) && semilla(x * 3 + 1, y * 5 + 2) < densidad ? pieza(o, x, y, semilla(y, x) < 0.35 ? "i" : semilla(y + 9, x) < 0.12 ? "r" : "t") : o));

function claro(w, h) {
  let b = nuevo(w, h, "g");
  if (!b) return null;
  const cx = (w - 1) / 2, cy = (h - 1) / 2, lejos = (x, y) => Math.hypot((x - cx) / (w / 2), (y - cy) / (h / 2));
  b = cada(b, (o, x, y) => (lejos(x, y) > 0.8 ? altura(o, x, y, (lejos(x, y) - 0.8) * 8) : lejos(x, y) < 0.25 && semilla(x, y) < 0.5 ? suelo(o, x, y, "d") : o));
  b = bosque(b, 0.55, (x, y) => lejos(x, y) > 0.62);
  b = cosa(b, "tocon", entre(cx - 2, 0, w - 1), entre(cy + 1, 0, h - 1));
  b = cosa(b, "pena", entre(cx + 2, 0, w - 1), entre(cy - 2, 0, h - 1));
  return con(b, { amb: "dia", base: "roca" });
}

function vado(w, h) {
  let b = nuevo(w, h, "g");
  if (!b) return null;
  const rio = (y) => w / 2 + Math.sin(y / 3.2) * Math.max(1, w / 9), ancho = Math.max(1, Math.round(w / 12)), paso = Math.floor(h / 2);
  b = cada(b, (o, x, y) => {
    const d = Math.abs(x - rio(y));
    if (d <= ancho) return Math.abs(y - paso) <= 1 ? suelo(o, x, y, "a") : pintar(suelo(o, x, y, "d"), x, y, { t: "inunda" });
    if (d <= ancho + 1) return suelo(o, x, y, "a");
    return x > w * 0.72 && y < h * 0.35 ? altura(o, x, y, (x - w * 0.72) * 0.9 + (h * 0.35 - y) * 0.6) : o;
  });
  b = bosque(b, 0.16, (x, y) => Math.abs(x - rio(y)) > ancho + 2 && Math.abs(y - paso) > 2);
  return con(b, { amb: "dia", base: "roca" });
}

function colina(w, h) {
  let b = nuevo(w, h, "g");
  if (!b) return null;
  const cx = Math.floor(w / 2), cy = Math.floor(h / 2), r = Math.min(w, h) / 2;
  b = cada(b, (o, x, y) => { const d = Math.hypot(x - cx, y - cy) / r; return d < 1 ? altura(o, x, y, Math.min(6, (1 - d) * 9)) : o; });
  const m = entre(r / 4, 1, 4);
  b = cada(b, (o, x, y) => (Math.abs(x - cx) <= m && Math.abs(y - cy) <= m ? suelo(o, x, y, "s") : o));
  b = recinto(b, cx - m, cy - m, cx + m, cy + m, "w", [[cx, cy + m, "o"], [cx - m, cy, "q"], [cx + m, cy - m, "."], [cx + m, cy - m + 1, "q"]]);
  b = pintar(b, cx + m, cy - m, { t: "quita" });
  b = cosa(cosa(b, "columna", cx - 1, cy - 1), "columna", cx + 1, cy - 1);
  b = cosa(b, "escombro", cx, cy);
  b = bosque(b, 0.18, (x, y) => Math.hypot(x - cx, y - cy) > r * 0.85);
  return con(b, { amb: "atardecer", base: "roca" });
}

function mazmorra(w, h) {
  let b = nuevo(w, h, "s");
  if (!b) return null;
  const nx = Math.max(1, Math.round(w / 9)), ny = Math.max(1, Math.round(h / 8)), X = (i) => Math.round((i * (w - 1)) / nx), Y = (j) => Math.round((j * (h - 1)) / ny);
  for (let i = 0; i <= nx; i++) for (let y = 0; y < h; y++) b = pieza(b, X(i), y, "w");
  for (let j = 0; j <= ny; j++) for (let x = 0; x < w; x++) b = pieza(b, x, Y(j), "w");
  for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) {
    const x0 = X(i), x1 = X(i + 1), y0 = Y(j), y1 = Y(j + 1), mx = Math.floor((x0 + x1) / 2), my = Math.floor((y0 + y1) / 2), s = semilla(i * 7 + 3, j * 11 + 5);
    if (x1 - x0 < 3 || y1 - y0 < 3) continue;
    if (i < nx - 1) b = pieza(b, x1, my, s < 0.3 ? "g" : "d");
    if (j < ny - 1) b = pieza(b, mx, y1, s > 0.7 ? "o" : "d");
    b = cosa(b, "antorcha_pared", mx, y0);
    const mueble = ["cofre", "barriles", "mesa", "cajones", "catre", "pilar", "monedas", "pinchos"][Math.floor(s * 8)];
    b = cosa(b, mueble, s < 0.5 ? x0 + 1 : x1 - 1, s * 2 % 1 < 0.5 ? y0 + 1 : y1 - 1);
    if (x1 - x0 > 5 && y1 - y0 > 5 && s > 0.45) b = cosa(b, "pilar", mx, my);
  }
  return con(b, { amb: "antorchas", base: "roca" });
}

function taberna(w, h) {
  let b = nuevo(w, h, "g");
  if (!b) return null;
  const x0 = Math.max(1, Math.round(w * 0.18)), x1 = Math.min(w - 2, Math.round(w * 0.82)), y0 = Math.max(1, Math.round(h * 0.15)), y1 = Math.min(h - 3, Math.round(h * 0.75)), mx = Math.floor((x0 + x1) / 2);
  if (x1 - x0 < 4 || y1 - y0 < 4) return con(b, { amb: "interior" });
  b = cada(b, (o, x, y) => (x >= x0 && x <= x1 && y >= y0 && y <= y1 ? suelo(o, x, y, "w") : y > y1 && Math.abs(x - mx) <= 1 ? suelo(o, x, y, "d") : o));
  const huecos = [[mx, y1, "d"]];
  for (let x = x0 + 2; x < x1 - 1; x += 3) if (x !== mx) huecos.push([x, y1, "v"], [x, y0, "v"]);
  b = recinto(b, x0, y0, x1, y1, "w", huecos);
  for (let x = x0 + 2; x <= Math.min(x1 - 2, x0 + 5); x++) b = pieza(b, x, y0 + 2, "c"); // la barra
  b = cosa(cosa(cosa(b, "tonel", x0 + 1, y0 + 1), "barriles", x0 + 2, y0 + 1), "estanteria", x0 + 3, y0);
  for (let y = y0 + 4; y < y1 - 1; y += 3) for (let x = x0 + 2; x < x1 - 1; x += 4) {
    b = cosa(b, semilla(x, y) < 0.5 ? "mesa" : "mesita", x, y);
    b = cosa(cosa(b, "taburete", x + 1, y), "silla", x - 1, y, 1);
  }
  b = cosa(cosa(cosa(b, "antorcha_pared", x1 - 1, y0), "velas", x1 - 1, y0 + 1), "cajones", x1 - 1, y1 - 1);
  b = cosa(cosa(b, "pozo", Math.min(w - 1, x1 + 1), y1 + 1), "banco", Math.max(0, mx - 2), Math.min(h - 1, y1 + 1));
  return con(b, { amb: "interior", base: "marco" });
}

function cementerio(w, h) {
  let b = nuevo(w, h, "g");
  if (!b) return null;
  const mx = Math.floor(w / 2);
  if (w < 7 || h < 7) return con(b, { amb: "bruma" });
  b = cada(b, (o, x, y) => (Math.abs(x - mx) <= 0 && y > 0 ? suelo(o, x, y, "d") : semilla(x, y) < 0.12 ? suelo(o, x, y, "d") : o));
  b = recinto(b, 0, 0, w - 1, h - 1, "h", [[mx, h - 1, "j"]]);
  b = cosa(b, "cripta", mx - 1, 1);
  const tumbas = ["tumba", "lapida", "tumba_2", "cruz", "lapida"];
  for (let y = 3; y < h - 2; y += 2) for (let x = 2; x < w - 2; x += 2) {
    if (Math.abs(x - mx) <= 1 || (y < 5 && Math.abs(x - mx) <= 2)) continue;
    const s = semilla(x * 5, y * 3);
    if (s < 0.78) b = cosa(b, tumbas[Math.floor(s * 6.4) % 5], x, y);
    else if (s > 0.93) b = cosa(b, "arbol_seco", x, y);
  }
  b = cosa(cosa(b, "farola", mx - 1, h - 3, 1), "farola", mx + 1, h - 3, 3);
  b = cosa(cosa(b, "calavera_vela", mx + 1, 4), "hueso", mx - 1, 5);
  return con(b, { amb: "bruma", base: "roca" });
}

function isla(w, h) {
  let b = nuevo(w, h, "a");
  if (!b) return null;
  const cx = (w - 1) / 2, cy = (h - 1) / 2, lejos = (x, y) => Math.hypot((x - cx) / (w * 0.4), (y - cy) / (h * 0.4)) + (semilla(x, y) - 0.5) * 0.12;
  b = cada(b, (o, x, y) => {
    const d = lejos(x, y);
    if (d > 1) return pintar(suelo(o, x, y, "d"), x, y, { t: "inunda", n: 2 });
    if (d > 0.85) return altura(o, x, y, 2);
    return altura(suelo(o, x, y, "g"), x, y, 2 + (0.85 - d) * 5);
  });
  b = bosque(b, 0.3, (x, y) => lejos(x, y) < 0.6 && lejos(x, y) > 0.25);
  b = cosa(b, "cofre", Math.round(cx), Math.round(cy));
  return con(b, { amb: "dia", base: "isla" });
}

function emboscada(w, h) {
  let b = nuevo(w, h, "g");
  if (!b) return null;
  const camino = (x) => h / 2 + Math.sin(x / 4.5) * Math.max(1, h / 10), ancho = h < 12 ? 1 : 1.6;
  b = cada(b, (o, x, y) => { const d = Math.abs(y - camino(x)); return d <= ancho ? suelo(o, x, y, "d") : d > ancho + 2 ? altura(o, x, y, Math.min(5, (d - ancho - 2) * 1.3 + 1)) : o; });
  b = bosque(b, 0.3, (x, y) => Math.abs(y - camino(x)) > ancho + 2);
  const px = Math.floor(w * 0.55), py = Math.round(camino(px));
  b = cosa(cosa(cosa(b, "cajones", px, py), "barril", px + 1, py), "caja", px, entre(py - 1, 0, h - 1));
  b = pieza(pieza(b, entre(px - 3, 0, w - 1), py, "r"), entre(px - 3, 0, w - 1), entre(py + 1, 0, h - 1), "r");
  return con(b, { amb: "atardecer", base: "roca" });
}

export const TERRENOS = [
  { id: "claro", nombre: "Claro del bosque", hacer: claro },
  { id: "vado", nombre: "Vado del río", hacer: vado },
  { id: "emboscada", nombre: "Camino de la emboscada", hacer: emboscada },
  { id: "colina", nombre: "Colina con ruinas", hacer: colina },
  { id: "isla", nombre: "Isla en el lago", hacer: isla },
  { id: "mazmorra", nombre: "Mazmorra de salas", hacer: mazmorra },
  { id: "taberna", nombre: "Taberna", hacer: taberna },
  { id: "cementerio", nombre: "Cementerio", hacer: cementerio },
];
export function terreno(id, cols, filas) {
  const t = TERRENOS.find((x) => x.id === id);
  return t ? t.hacer(cols, filas) : null;
}
