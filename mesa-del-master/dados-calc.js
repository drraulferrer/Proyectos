/* Cálculo de los dados 3D, sin three.js: se puede probar en Node.
   dados3d.js pone el dibujo; aquí van las caras, el reparto en pantalla y el bote. */

export const LADOS = [4, 6, 8, 10, 12, 20, 100];
export const MAX_DADOS = 20;
const COS36 = Math.cos(Math.PI / 5);
/* Altura del anillo del d10 para que las diez caras (cometas) sean planas */
export const ANILLO_D10 = (1 - COS36) / (1 + COS36);

const resta = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cruz = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const punto = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const largo = (a) => Math.sqrt(punto(a, a));
const unidad = (a) => { const l = largo(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };

/* Trapezoedro pentagonal (d10) como sopa de triángulos de radio 1: devuelve las posiciones seguidas. */
export function trapezoedro() {
  const h = ANILLO_D10, arriba = [0, 0, 1], abajo = [0, 0, -1], anillo = [];
  for (let j = 0; j < 10; j++) {
    const a = (j * Math.PI) / 5;
    anillo.push([Math.cos(a), Math.sin(a), j % 2 ? -h : h]);
  }
  const tris = [];
  const cara = (p, a, b, c) => { tris.push([p, a, b], [p, b, c]); };
  for (let i = 0; i < 5; i++) {
    const u0 = anillo[2 * i], l0 = anillo[2 * i + 1], u1 = anillo[(2 * i + 2) % 10], l1 = anillo[(2 * i + 3) % 10];
    cara(arriba, u0, l0, u1);
    cara(abajo, l0, u1, l1);
  }
  const out = [];
  for (const t of tris) {
    const n = cruz(resta(t[1], t[0]), resta(t[2], t[0]));
    const centro = [(t[0][0] + t[1][0] + t[2][0]) / 3, (t[0][1] + t[1][1] + t[2][1]) / 3, (t[0][2] + t[1][2] + t[2][2]) / 3];
    const orden = punto(n, centro) < 0 ? [t[0], t[2], t[1]] : t;
    for (const v of orden) out.push(v[0], v[1], v[2]);
  }
  return out;
}

/* Agrupa los triángulos de un poliedro convexo por cara (misma normal).
   Cada cara: normal n, centro c, vértices v (sin repetir), arriba (hacia el vértice más lejano), radio (al vértice más cercano). */
export function caras(pos) {
  const lista = [];
  for (let i = 0; i + 8 < pos.length; i += 9) {
    const a = [pos[i], pos[i + 1], pos[i + 2]], b = [pos[i + 3], pos[i + 4], pos[i + 5]], c = [pos[i + 6], pos[i + 7], pos[i + 8]];
    const n = unidad(cruz(resta(b, a), resta(c, a)));
    let f = lista.find((x) => punto(x.n, n) > 0.999);
    if (!f) { f = { n, v: [] }; lista.push(f); }
    for (const p of [a, b, c]) if (!f.v.some((q) => largo(resta(q, p)) < 1e-4)) f.v.push(p);
  }
  for (const f of lista) {
    const c = [0, 0, 0];
    for (const p of f.v) { c[0] += p[0] / f.v.length; c[1] += p[1] / f.v.length; c[2] += p[2] / f.v.length; }
    f.c = c;
    let lejos = f.v[0], dl = -1, dc = Infinity;
    for (const p of f.v) { const d = largo(resta(p, c)); if (d > dl + 1e-6) { dl = d; lejos = p; } if (d < dc) dc = d; }
    f.arriba = unidad(resta(lejos, c));
    if (f.v.length === 4 && dl - dc < 1e-6) {
      /* cara cuadrada (d6): el número se lee hacia un lado, no hacia una esquina */
      let vecino = f.v[1], dv = Infinity;
      for (const p of f.v.slice(1)) { const d = largo(resta(p, f.v[0])); if (d < dv) { dv = d; vecino = p; } }
      f.arriba = unidad(resta([(f.v[0][0] + vecino[0]) / 2, (f.v[0][1] + vecino[1]) / 2, (f.v[0][2] + vecino[2]) / 2], c));
    }
    f.radio = dc;
    f.fondo = Math.abs(punto(c, f.n));
  }
  return lista;
}

/* Reparte los valores 1..n de modo que las caras opuestas sumen n+1, como en un dado de verdad. */
export function numerar(lista) {
  const n = lista.length, valor = new Array(n).fill(0);
  let k = 1;
  for (let i = 0; i < n; i++) {
    if (valor[i]) continue;
    const j = lista.findIndex((x, q) => q !== i && !valor[q] && punto(x.n, lista[i].n) < -0.999);
    valor[i] = k;
    if (j >= 0) valor[j] = n + 1 - k;
    k++;
    while (valor.includes(k) && k <= n) k++;
  }
  return valor;
}

/* Vértices distintos de una sopa de triángulos (para el d4, que se lee en la punta). */
export function vertices(pos) {
  const out = [];
  for (let i = 0; i + 2 < pos.length; i += 3) {
    const p = [pos[i], pos[i + 1], pos[i + 2]];
    if (!out.some((q) => largo(resta(q, p)) < 1e-4)) out.push(p);
  }
  return out;
}

/* Un d100 son dos d10: decenas (00-90) y unidades (0-9). 100 sale como 00 y 0. */
export function piezas(tirada) {
  const out = [];
  for (const t of tirada) {
    const s = +t.s, v = +t.v;
    if (s === 100) {
      const r = v % 100;
      out.push({ s: 10, v: Math.floor(r / 10) || 10, tipo: "decenas", x: !!t.x, c: t.c || "" });
      out.push({ s: 10, v: r % 10 || 10, tipo: "unidades", x: !!t.x, c: t.c || "" });
    } else out.push({ s, v, tipo: "", x: !!t.x, c: t.c || "" });
  }
  return out;
}

/* ¿Se puede dibujar esta tirada en 3D? */
export function valida(tirada) {
  if (!Array.isArray(tirada) || !tirada.length) return false;
  let n = 0;
  for (const t of tirada) {
    const s = +t.s, v = +t.v;
    if (!LADOS.includes(s) || !(v >= 1 && v <= s) || v !== Math.floor(v)) return false;
    n += s === 100 ? 2 : 1;
  }
  return n <= MAX_DADOS;
}

/* Texto de una cara */
export function rotulo(s, v, tipo) {
  if (tipo === "decenas") return v === 10 ? "00" : v + "0";
  if (tipo === "unidades") return v === 10 ? "0" : String(v);
  return String(v);
}

/* Dónde descansa cada dado: rejilla centrada, con el radio que quepa. Devuelve {r, puntos:[[x,y]]} con el origen en el centro. */
export function rejilla(n, ancho, alto) {
  const util = [ancho * 0.84, alto * 0.62];
  let r = Math.max(26, Math.min(64, Math.min(ancho, alto) * 0.085));
  let cols = 1, filas = 1;
  for (let i = 0; i < 40; i++) {
    const paso = r * 2.7;
    cols = Math.max(1, Math.min(n, Math.floor(util[0] / paso)));
    filas = Math.ceil(n / cols);
    if (filas * paso <= util[1] || r <= 14) break;
    r *= 0.92;
  }
  const paso = r * 2.7, puntos = [];
  for (let i = 0; i < n; i++) {
    const f = Math.floor(i / cols), enFila = f === filas - 1 ? n - f * cols : cols, c = i - f * cols;
    puntos.push([(c - (enFila - 1) / 2) * paso, ((filas - 1) / 2 - f) * paso]);
  }
  return { r, puntos };
}

/* Altura del bote entre 0 y 1 según el avance t (0..1): botes cada vez más cortos y más bajos, y quieto al final. */
const BOTES = [[-0.22, 0.3, 1], [0.3, 0.55, 0.42], [0.55, 0.72, 0.17], [0.72, 0.83, 0.06]];
export function bote(t) {
  for (const [a, b, h] of BOTES) {
    if (t >= a && t < b) { const s = (t - a) / (b - a); return h * 4 * s * (1 - s); }
  }
  return 0;
}

/* Avance del recorrido: sale rápido y frena hasta pararse. */
export function freno(t) {
  const u = Math.max(0, Math.min(1, t));
  return 1 - (1 - u) * (1 - u) * (1 - u);
}
