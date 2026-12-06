/* Dibujo del escenario 3D hecho a mano: columnas de suelo por casilla y piezas encima.
   El dato y sus reglas están en escenario-calc.js; aquí solo se convierte en mallas de three.js. */
import * as THREE from "three";
import { SUELOS, PASO, VACIO, SIN_PIEZA, celda, techo, semilla } from "./escenario-calc.js?v=1";

const FONDO = 0.3; // lo que baja cada columna por debajo del nivel 0
const HUNDIDO = 0.12; // el agua y la lava quedan por debajo del borde
const MAX_LUCES = 8;
const C = { piedra: 0x777184, piedra2: 0x5f5a6b, madera: 0x8a623a, madera2: 0x5e4127, hoja: 0x3f7a3a, hoja2: 0x2f6234, pino: 0x2c5a3a, roca: 0x7b7780, fuego: 0xffa53a, hierro: 0x3a3740, marmol: 0xc9c4bb };

/* ---- texturas de suelo, pintadas una vez en un lienzo pequeño ---- */
const LIENZOS = new Map();
function azarDe(n) { let s = n >>> 0; return () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
function lienzo(id, color) {
  if (LIENZOS.has(id)) return LIENZOS.get(id);
  const n = 64, cv = document.createElement("canvas"); cv.width = cv.height = n;
  const x = cv.getContext("2d"), az = azarDe(id.charCodeAt(0) * 7919), base = new THREE.Color(color);
  const tono = (k) => "#" + base.clone().multiplyScalar(k).getHexString();
  x.fillStyle = tono(1); x.fillRect(0, 0, n, n);
  const motas = (cuantas, k, t) => { x.fillStyle = tono(k); for (let i = 0; i < cuantas; i++) x.fillRect(az() * n, az() * n, t, t); };
  if (id === "s") { motas(60, 0.93, 3); x.strokeStyle = tono(0.62); x.lineWidth = 2; x.strokeRect(1, 1, n / 2 - 1, n / 2 - 1); x.strokeRect(n / 2, 1, n / 2 - 1, n / 2 - 1); x.strokeRect(1, n / 2, n / 2 - 1, n / 2 - 1); x.strokeRect(n / 2, n / 2, n / 2 - 1, n / 2 - 1); }
  else if (id === "c") { motas(70, 0.82, 5); motas(40, 1.12, 3); }
  else if (id === "d") { motas(90, 0.85, 2); motas(50, 1.1, 2); }
  else if (id === "g") { for (let i = 0; i < 150; i++) { x.fillStyle = tono(0.8 + az() * 0.45); x.fillRect(az() * n, az() * n, 1.5, 3 + az() * 3); } }
  else if (id === "w") { motas(40, 0.93, 2); x.fillStyle = tono(0.6); for (let i = 1; i < 4; i++) x.fillRect(0, (i * n) / 4, n, 2); for (let i = 0; i < 4; i++) x.fillRect(8 + az() * 44, (i * n) / 4, 2, n / 4); }
  else if (id === "a") { motas(120, 0.93, 1.5); motas(60, 1.06, 1.5); }
  else if (id === "n") { x.fillStyle = "#c9d6e6"; for (let i = 0; i < 30; i++) x.fillRect(az() * n, az() * n, 2, 2); }
  else if (id === "u") { x.strokeStyle = tono(1.35); x.lineWidth = 1.5; for (let i = 0; i < 5; i++) { const y = 6 + i * 12 + az() * 4; x.beginPath(); x.moveTo(0, y); x.bezierCurveTo(16, y - 5, 32, y + 5, 64, y); x.stroke(); } }
  else if (id === "v") { motas(40, 0.6, 6); x.strokeStyle = "#ffd257"; x.lineWidth = 2; for (let i = 0; i < 4; i++) { x.beginPath(); x.moveTo(az() * n, az() * n); x.lineTo(az() * n, az() * n); x.lineTo(az() * n, az() * n); x.stroke(); } }
  if (id !== "s") { x.strokeStyle = "rgba(0,0,0,.22)"; x.lineWidth = 1; x.strokeRect(0.5, 0.5, n - 1, n - 1); } // el borde hace de cuadrícula
  LIENZOS.set(id, cv);
  return cv;
}
function material(s) {
  const tex = new THREE.CanvasTexture(lienzo(s.id, s.color));
  tex.colorSpace = THREE.SRGBColorSpace;
  const m = new THREE.MeshStandardMaterial({ map: tex, roughness: s.id === "u" ? 0.18 : 0.95, metalness: 0 });
  if (s.id === "u") { m.transparent = true; m.opacity = 0.86; }
  if (s.id === "v") { m.emissive = new THREE.Color(0xff5a1e); m.emissiveIntensity = 0.55; m.emissiveMap = tex; }
  return m;
}

/* ---- piezas: listas de partes sencillas (caja, cilindro, cono, bola), con el origen en el suelo de la casilla ---- */
const GEO = {
  caja: () => new THREE.BoxGeometry(1, 1, 1),
  cil: () => new THREE.CylinderGeometry(1, 1, 1, 14),
  cono: () => new THREE.ConeGeometry(1, 1, 9),
  bola: () => new THREE.IcosahedronGeometry(1, 1),
  roca: () => new THREE.DodecahedronGeometry(1, 0),
};
const parte = (g, c, x, y, z, sx, sy, sz, luz) => ({ g, c, luz: !!luz, m: new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion(), new THREE.Vector3(sx, sy, sz)) });
const caja = (w, h, d, x, y, z, c) => parte("caja", c, x, y + h / 2, z, w, h, d);
const cil = (r, h, x, y, z, c) => parte("cil", c, x, y + h / 2, z, r, h, r);
const cono = (r, h, x, y, z, c) => parte("cono", c, x, y + h / 2, z, r, h, r);
const bola = (r, x, y, z, c, luz) => parte("bola", c, x, y, z, r, r, r, luz);
const PARTES = {
  w: [caja(1, 1.6, 1, 0, 0, 0, C.piedra)],
  c: [caja(1, 0.6, 1, 0, 0, 0, C.piedra2)],
  p: [caja(0.7, 0.14, 0.7, 0, 0, 0, C.piedra2), cil(0.26, 1.5, 0, 0.14, 0, C.piedra), caja(0.7, 0.14, 0.7, 0, 1.64, 0, C.piedra2)],
  d: [caja(0.16, 1.6, 0.24, -0.42, 0, 0, C.piedra2), caja(0.16, 1.6, 0.24, 0.42, 0, 0, C.piedra2), caja(1, 0.16, 0.24, 0, 1.6, 0, C.piedra2), caja(0.68, 1.5, 0.08, 0, 0, 0, C.madera), caja(0.06, 0.06, 0.14, 0.22, 0.75, 0, C.hierro)],
  s: [0, 1, 2].map((i) => caja(1, (PASO / 3) * (i + 1), 1 / 3, 0, 0, -1 / 3 + i / 3, C.piedra2)),
  t: [cil(0.09, 0.7, 0, 0, 0, C.madera2), bola(0.5, 0, 1.0, 0, C.hoja), bola(0.34, 0.22, 1.35, 0.1, C.hoja2)],
  i: [cil(0.08, 0.4, 0, 0, 0, C.madera2), cono(0.46, 0.7, 0, 0.35, 0, C.pino), cono(0.36, 0.6, 0, 0.75, 0, C.pino), cono(0.24, 0.5, 0, 1.15, 0, C.pino)],
  b: [bola(0.3, 0, 0.24, 0, C.hoja2), bola(0.2, 0.2, 0.2, 0.12, C.hoja)],
  r: [parte("roca", C.roca, 0, 0.2, 0, 0.4, 0.27, 0.36), parte("roca", C.roca, 0.3, 0.1, 0.2, 0.2, 0.14, 0.18)],
  a: [cil(0.045, 1.0, 0, 0, 0, C.madera2), cil(0.08, 0.1, 0, 1.0, 0, C.hierro), bola(0.1, 0, 1.17, 0, C.fuego, true)],
  m: [caja(0.92, 0.07, 0.62, 0, 0.5, 0, C.madera), caja(0.07, 0.5, 0.07, -0.4, 0, -0.25, C.madera2), caja(0.07, 0.5, 0.07, 0.4, 0, -0.25, C.madera2), caja(0.07, 0.5, 0.07, -0.4, 0, 0.25, C.madera2), caja(0.07, 0.5, 0.07, 0.4, 0, 0.25, C.madera2)],
  l: [cil(0.26, 0.56, 0, 0, 0, C.madera), cil(0.275, 0.05, 0, 0.1, 0, C.hierro), cil(0.275, 0.05, 0, 0.41, 0, C.hierro)],
  x: [caja(0.56, 0.56, 0.56, 0, 0, 0, C.madera), caja(0.6, 0.06, 0.6, 0, 0.25, 0, C.madera2)],
  e: [caja(0.6, 0.3, 0.6, 0, 0, 0, C.piedra2), cil(0.16, 0.75, 0, 0.3, 0, C.marmol), bola(0.17, 0, 1.2, 0, C.marmol), caja(0.5, 0.1, 0.14, 0, 0.8, 0, C.marmol)],
};
const NATURAL = "tibr"; // piezas que cambian algo de tamaño y de giro en cada casilla

/* Convierte un escenario en mallas. «e» es el estado del tablero (ox, oy, c). */
export function construir(b, e) {
  const grupo = new THREE.Group(), suelos = [], ox = e.ox / e.c, oy = e.oy / e.c;
  const porSuelo = new Map(), porParte = new Map(), luces = [];
  const m4 = new THREE.Matrix4(), base = new THREE.Matrix4(), v = new THREE.Vector3(), q = new THREE.Quaternion(), sc = new THREE.Vector3(), eje = new THREE.Vector3(0, 1, 0);
  for (let y = 0; y < b.h; y++) for (let x = 0; x < b.w; x++) {
    const c = celda(b, x, y);
    if (!c || c.f === VACIO) continue;
    if (!porSuelo.has(c.f)) porSuelo.set(c.f, []);
    porSuelo.get(c.f).push([x, y, c.l]);
    if (c.p === SIN_PIEZA || !PARTES[c.p]) continue;
    const natural = NATURAL.includes(c.p), s = semilla(x, y), k = natural ? 0.85 + 0.35 * s : 1;
    q.setFromAxisAngle(eje, natural ? s * Math.PI * 2 : (-c.r * Math.PI) / 2);
    base.compose(v.set(ox + x + 0.5, c.l * PASO, oy + y + 0.5), q, sc.set(k, k, k));
    for (const p of PARTES[c.p]) {
      const clave = p.g + "|" + p.c + "|" + (p.luz ? 1 : 0);
      if (!porParte.has(clave)) porParte.set(clave, { p, L: [] });
      const m = base.clone().multiply(p.m);
      porParte.get(clave).L.push(m);
      if (p.luz && luces.length < MAX_LUCES) luces.push(new THREE.Vector3().setFromMatrixPosition(m));
    }
  }
  const cubo = GEO.caja(), tinte = new THREE.Color();
  for (const s of SUELOS) {
    const L = porSuelo.get(s.id);
    if (!L) continue;
    const liquido = s.id === "u" || s.id === "v";
    const im = new THREE.InstancedMesh(cubo, material(s), L.length), celdas = new Int16Array(L.length * 2);
    L.forEach(([x, y, nivel], i) => {
      const tope = nivel * PASO - (liquido ? HUNDIDO : 0), alto = tope + FONDO;
      m4.compose(v.set(ox + x + 0.5, tope - alto / 2, oy + y + 0.5), q.identity(), sc.set(1, alto, 1));
      im.setMatrixAt(i, m4);
      im.setColorAt(i, tinte.setScalar(0.9 + 0.2 * semilla(x + 31, y + 17)));
      celdas[i * 2] = x; celdas[i * 2 + 1] = y;
    });
    im.receiveShadow = true; im.castShadow = !liquido;
    im.userData.celdas = celdas;
    grupo.add(im); suelos.push(im);
  }
  for (const { p, L } of porParte.values()) {
    const mat = new THREE.MeshStandardMaterial({ color: p.c, roughness: 0.85, flatShading: p.g === "roca" || p.g === "bola" });
    if (p.luz) { mat.emissive = new THREE.Color(p.c); mat.emissiveIntensity = 1.6; }
    const im = new THREE.InstancedMesh(GEO[p.g](), mat, L.length);
    L.forEach((m, i) => im.setMatrixAt(i, m));
    im.castShadow = !p.luz; im.receiveShadow = true;
    grupo.add(im);
  }
  for (const p of luces) { const l = new THREE.PointLight(0xffa040, 7, 7, 2); l.position.copy(p); grupo.add(l); }
  return { grupo, suelos, techo: techo(b) };
}

/* Casilla que toca un rayo: la primera columna de suelo que encuentra. null si no toca ninguna. */
export function casillaEn(rayo, suelos) {
  const hit = rayo.intersectObjects(suelos, false)[0];
  if (!hit || hit.instanceId === undefined) return null;
  const c = hit.object.userData.celdas;
  return { x: c[hit.instanceId * 2], y: c[hit.instanceId * 2 + 1] };
}
