/* Crónicas D&D: figuras 3D. Lee un .stl, reduce la malla y la guarda en un formato compacto.
   No depende de ninguna librería: se prueba con node --test. */

export const MAX_TRIS = 40000;
export const MAX_VERTS = 65535;
export const MAX_ARCHIVO = 120 * 1024 * 1024;
const CABECERA = 24;
const PASOS = [1023, 400, 300, 220, 160, 130, 110, 90, 76, 64, 56, 48, 40, 32, 24, 16, 10];

function caja(sopa) {
  const min = [Infinity, Infinity, Infinity];
  const max = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < sopa.length; i += 3) {
    for (let k = 0; k < 3; k++) {
      const v = sopa[i + k];
      if (v < min[k]) min[k] = v;
      if (v > max[k]) max[k] = v;
    }
  }
  return { min, size: [max[0] - min[0], max[1] - min[1], max[2] - min[2]] };
}

/* Un .stl binario son 80 bytes de cabecera, el número de triángulos y 50 bytes por triángulo. */
function stlBinario(buf) {
  if (buf.byteLength < 84) return null;
  const dv = new DataView(buf);
  const n = dv.getUint32(80, true);
  if (84 + n * 50 !== buf.byteLength) return null;
  const sopa = new Float32Array(n * 9);
  for (let i = 0; i < n; i++) {
    const o = 84 + i * 50 + 12;
    for (let k = 0; k < 9; k++) sopa[i * 9 + k] = dv.getFloat32(o + k * 4, true);
  }
  return sopa;
}

/* Devuelve los triángulos sueltos (9 números cada uno), con el eje vertical en Y.
   Los .stl de impresión vienen con Z hacia arriba. */
export function leerStl(buf) {
  let sopa = stlBinario(buf);
  if (!sopa) {
    const t = new TextDecoder().decode(buf);
    const re = /vertex\s+(\S+)\s+(\S+)\s+(\S+)/g;
    const v = [];
    let m;
    while ((m = re.exec(t))) v.push(+m[1], +m[2], +m[3]);
    sopa = Float32Array.from(v.slice(0, v.length - (v.length % 9)));
  }
  if (sopa.length < 9) throw new Error("El archivo no contiene ninguna figura .stl legible.");
  for (let i = 0; i < sopa.length; i += 3) {
    const y = sopa[i + 1];
    sopa[i + 1] = sopa[i + 2];
    sopa[i + 2] = -y;
  }
  for (let i = 0; i < sopa.length; i++) if (!Number.isFinite(sopa[i])) throw new Error("El archivo .stl tiene coordenadas que no son números.");
  return sopa;
}

/* Agrupa los vértices en una rejilla de R divisiones: los que caen en la misma celda se funden. */
function agrupar(sopa, c, R) {
  const k = R / (Math.max(c.size[0], c.size[1], c.size[2]) || 1);
  const lado = R + 1;
  const celdas = new Map();
  const suma = [];
  const cuenta = [];
  const ids = new Uint32Array(sopa.length / 3);
  let n = 0;
  for (let i = 0, j = 0; i < sopa.length; i += 3, j++) {
    const x = Math.min(R, Math.floor((sopa[i] - c.min[0]) * k));
    const y = Math.min(R, Math.floor((sopa[i + 1] - c.min[1]) * k));
    const z = Math.min(R, Math.floor((sopa[i + 2] - c.min[2]) * k));
    const clave = x + y * lado + z * lado * lado;
    let id = celdas.get(clave);
    if (id === undefined) {
      if (n >= MAX_VERTS) return null;
      id = n++;
      celdas.set(clave, id);
      suma.push(0, 0, 0);
      cuenta.push(0);
    }
    suma[id * 3] += sopa[i];
    suma[id * 3 + 1] += sopa[i + 1];
    suma[id * 3 + 2] += sopa[i + 2];
    cuenta[id]++;
    ids[j] = id;
  }
  const vistos = new Set();
  const idx = [];
  for (let j = 0; j < ids.length; j += 3) {
    const a = ids[j], b = ids[j + 1], d = ids[j + 2];
    if (a === b || b === d || a === d) continue;
    const s = [a, b, d].sort((p, q) => p - q);
    const clave = (s[0] * n + s[1]) * n + s[2];
    if (vistos.has(clave)) continue;
    vistos.add(clave);
    idx.push(a, b, d);
    if (idx.length / 3 > MAX_TRIS) return null;
  }
  const pos = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) for (let q = 0; q < 3; q++) pos[i * 3 + q] = suma[i * 3 + q] / cuenta[i];
  return { pos, idx: Uint16Array.from(idx) };
}

/* De triángulos sueltos a una malla con índices que quepa en los límites. */
export function reducir(sopa) {
  if (!(sopa instanceof Float32Array) || sopa.length < 9 || sopa.length % 9) throw new Error("La figura no tiene triángulos.");
  const c = caja(sopa);
  for (const R of PASOS) {
    const r = agrupar(sopa, c, R);
    if (r && r.idx.length >= 3) return r;
  }
  throw new Error("No se ha podido reducir la figura. Prueba con otra exportación.");
}

function aBase64(b) {
  let s = "";
  for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode.apply(null, b.subarray(i, i + 0x8000));
  return btoa(s);
}
function deBase64(t) {
  const s = atob(t);
  const b = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) b[i] = s.charCodeAt(i);
  return b;
}

/* Formato: «M3», versión, 0, nº de vértices, nº de triángulos, tamaño de la caja (3 float32),
   posiciones en 16 bits relativas a la caja e índices en 16 bits. Todo en little-endian. */
export function empaquetar(malla) {
  const nv = malla.pos.length / 3, nt = malla.idx.length / 3;
  if (nv < 3 || nv > MAX_VERTS || nt < 1 || nt > MAX_TRIS * 2) throw new Error("La figura no cabe en el formato.");
  const c = caja(malla.pos);
  const buf = new ArrayBuffer(CABECERA + nv * 6 + nt * 6);
  const dv = new DataView(buf);
  dv.setUint8(0, 77); dv.setUint8(1, 51); dv.setUint8(2, 1);
  dv.setUint32(4, nv, true); dv.setUint32(8, nt, true);
  for (let k = 0; k < 3; k++) dv.setFloat32(12 + k * 4, c.size[k], true);
  let o = CABECERA;
  for (let i = 0; i < nv * 3; i++, o += 2) {
    const k = i % 3;
    dv.setUint16(o, c.size[k] > 0 ? Math.round(((malla.pos[i] - c.min[k]) / c.size[k]) * 65535) : 0, true);
  }
  for (let i = 0; i < nt * 3; i++, o += 2) dv.setUint16(o, malla.idx[i], true);
  return aBase64(new Uint8Array(buf));
}

/* Lo que llega del servidor no se da por bueno: se comprueba antes de pintarlo. */
export function desempaquetar(texto) {
  if (typeof texto !== "string" || texto.length < 40 || texto.length > 1200000 || !/^[A-Za-z0-9+/]+=*$/.test(texto)) throw new Error("La figura no es válida.");
  const b = deBase64(texto);
  const dv = new DataView(b.buffer);
  if (b.length < CABECERA || dv.getUint8(0) !== 77 || dv.getUint8(1) !== 51 || dv.getUint8(2) !== 1) throw new Error("La figura no es válida.");
  const nv = dv.getUint32(4, true), nt = dv.getUint32(8, true);
  if (nv < 3 || nv > MAX_VERTS || nt < 1 || nt > MAX_TRIS * 2 || b.length !== CABECERA + nv * 6 + nt * 6) throw new Error("La figura no es válida.");
  const size = [0, 1, 2].map((k) => dv.getFloat32(12 + k * 4, true));
  if (size.some((v) => !Number.isFinite(v) || v < 0 || v > 1e7)) throw new Error("La figura no es válida.");
  const pos = new Float32Array(nv * 3);
  let o = CABECERA;
  for (let i = 0; i < nv * 3; i++, o += 2) pos[i] = (dv.getUint16(o, true) / 65535) * size[i % 3];
  const idx = new Uint16Array(nt * 3);
  for (let i = 0; i < nt * 3; i++, o += 2) {
    const v = dv.getUint16(o, true);
    if (v >= nv) throw new Error("La figura no es válida.");
    idx[i] = v;
  }
  return { pos, idx };
}

/* De triángulos sueltos al texto que se guarda y se envía a la mesa. «fina» es la malla de figura-fina.js, si la hay. */
export function deSopa(sopa, fina) {
  const malla = fina || reducir(sopa);
  return { datos: empaquetar(malla), tris: malla.idx.length / 3, verts: malla.pos.length / 3, antes: sopa.length / 9 };
}
