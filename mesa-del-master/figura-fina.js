/* Crónicas D&D: reducción fina de figuras 3D con meshoptimizer (terceros/meshoptimizer, licencia MIT).
   Se usa al importar una figura que no cabe entera. Si algo falla devuelve null y figura3d.js la reduce por rejilla. */
import { MAX_TRIS, MAX_VERTS } from "./figura3d.js?v=3";

const VACIO = 0xffffffff;
const SIN_TOPE = 1; // error admitido: el que haga falta para llegar al número de triángulos
/* Primero conserva todas las piezas; si así no baja lo bastante, se le deja quitar las sueltas más pequeñas. */
const INTENTOS = [[], ["Prune"]];

export function haceFalta(sopa) { return sopa.length / 9 > MAX_TRIS; }

/* De triángulos sueltos a una malla con índices: los vértices en el mismo punto exacto son uno. */
export function soldar(sopa) {
  const n = sopa.length / 3;
  const pos = Float32Array.from(sopa, (x) => x + 0); // -0 + 0 es 0: así los dos ceros tienen los mismos bits
  const bits = new Uint32Array(pos.buffer);
  const huecos = 2 ** Math.ceil(Math.log2(n * 2));
  const tabla = new Uint32Array(huecos).fill(VACIO);
  const ids = new Uint32Array(n);
  let nv = 0;
  for (let j = 0; j < n; j++) {
    const a = bits[j * 3], b = bits[j * 3 + 1], c = bits[j * 3 + 2];
    let h = Math.imul(a, 73856093) ^ Math.imul(b, 19349663) ^ Math.imul(c, 83492791);
    h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d);
    h = (h ^ (h >>> 13)) & (huecos - 1);
    while (tabla[h] !== VACIO) {
      const o = tabla[h] * 3;
      if (bits[o] === a && bits[o + 1] === b && bits[o + 2] === c) break;
      h = (h + 1) & (huecos - 1);
    }
    if (tabla[h] === VACIO) {
      // nv nunca pasa de j: se escribe en un sitio que ya se ha leído
      bits[nv * 3] = a; bits[nv * 3 + 1] = b; bits[nv * 3 + 2] = c;
      tabla[h] = nv++;
    }
    ids[j] = tabla[h];
  }
  const idx = new Uint32Array(n);
  let k = 0;
  for (let j = 0; j < n; j += 3) {
    const a = ids[j], b = ids[j + 1], c = ids[j + 2];
    if (a === b || b === c || a === c) continue;
    idx[k++] = a; idx[k++] = b; idx[k++] = c;
  }
  return { pos: pos.slice(0, nv * 3), idx: idx.slice(0, k) };
}

/* Deja solo los vértices que se usan, con los índices en 16 bits. */
function compactar(pos, idx, M) {
  const [nuevo, n] = M.compactMesh(idx);
  if (n > MAX_VERTS) return null;
  const out = new Float32Array(n * 3);
  nuevo.forEach((d, i) => { if (d !== VACIO) out.set(pos.subarray(i * 3, i * 3 + 3), d * 3); });
  return { pos: out, idx: Uint16Array.from(idx) };
}

export function reducirFino(sopa, M) {
  if (!M) return null;
  try {
    const m = soldar(sopa);
    const meta = Math.min(m.idx.length, MAX_TRIS * 3);
    for (const opciones of INTENTOS) {
      const [idx] = M.simplify(m.idx, m.pos, 3, meta, SIN_TOPE, opciones);
      const r = idx.length >= 3 && idx.length <= MAX_TRIS * 3 ? compactar(m.pos, idx, M) : null;
      if (r) return r;
    }
  } catch (e) {
    console.warn("Reducción fina de la figura:", e);
  }
  return null;
}
