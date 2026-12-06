/* Dibujo del escenario 3D hecho a mano: columnas de suelo por casilla y piezas encima.
   El dato y sus reglas están en escenario-calc.js; aquí solo se convierte en mallas de three.js. */
import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { SUELOS, PASO, VACIO, SIN_PIEZA, celda, techo, semilla, tramo, vecinas, huella } from "./escenario-calc.js?v=3";
import { MODELOS, KITS } from "./escenario-kit.js?v=2";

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
PARTES.o = PARTES.v = PARTES.g = PARTES.q = PARTES.w;
PARTES.h = PARTES.j = PARTES.c; // sin el modelo del kit, un bloque
const NATURAL = "tibr"; // piezas que cambian algo de tamaño y de giro en cada casilla

/* ---- modelos de los kits: se piden la primera vez que hacen falta y se guardan ----
   Los de un mismo kit comparten atlas de color, así que se quedan con un único material por kit. */
const cargador = new GLTFLoader(), CACHE = new Map(), oyentes = new Set(), MAT = new Map();
function pedir(spec) {
  const kit = spec.k || "kaykit", clave = kit + "/" + spec.f;
  if (CACHE.has(clave)) return CACHE.get(clave);
  const e = { partes: null, promesa: null };
  CACHE.set(clave, e);
  e.promesa = new Promise((ok, ko) => {
    cargador.load(KITS[kit].ruta + spec.f + KITS[kit].ext, (g) => {
      const partes = [], caja = new THREE.Box3();
      g.scene.updateMatrixWorld(true);
      g.scene.traverse((x) => {
        if (!x.isMesh) return;
        if (!MAT.has(kit)) { x.material.roughness = 0.9; x.material.metalness = 0; x.material.userData.fijo = true; MAT.set(kit, x.material); }
        else if (x.material !== MAT.get(kit)) { if (x.material.map) x.material.map.dispose(); x.material.dispose(); }
        x.geometry.userData.fijo = true;
        partes.push({ geo: x.geometry, m: x.matrixWorld.clone() });
        caja.expandByObject(x);
      });
      partes.centro = caja.getCenter(new THREE.Vector3());
      partes.caja = caja;
      partes.mat = MAT.get(kit);
      e.partes = partes;
      ok(partes);
      oyentes.forEach((fn) => fn());
    }, undefined, () => { if (window.console) console.warn("Crónicas · no se ha podido cargar el modelo", clave); ko(new Error("modelo")); });
  });
  e.promesa.catch(() => {});
  return e;
}
const modelo = (spec) => pedir(spec).partes;
/* Avisa cuando llega un modelo, para volver a levantar el escenario. Devuelve cómo dejar de escuchar. */
export function alCargarModelo(fn) { oyentes.add(fn); return () => oyentes.delete(fn); }

/* ---- miniaturas para la biblioteca: cada objeto se dibuja una vez en un lienzo pequeño y se guarda como imagen ---- */
const MINI = new Map();
let foto = null;
export function miniatura(id) {
  if (MINI.has(id)) return MINI.get(id);
  const spec = MODELOS[id];
  const p = !spec ? Promise.reject(new Error("sin modelo")) : pedir(spec).promesa.then((partes) => {
    if (!foto) {
      const rend = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
      rend.setSize(128, 128, false);
      const escena = new THREE.Scene(), cam = new THREE.PerspectiveCamera(30, 1, 0.1, 200), sol = new THREE.DirectionalLight(0xffffff, 2.2);
      sol.position.set(-3, 6, 4);
      escena.add(new THREE.HemisphereLight(0xffffff, 0x54496a, 1.6), sol);
      foto = { rend, escena, cam };
    }
    const g = new THREE.Group();
    for (const parte of partes) { const m = new THREE.Mesh(parte.geo, partes.mat); m.applyMatrix4(parte.m); g.add(m); }
    const c = partes.centro, t = partes.caja.getSize(new THREE.Vector3()), r = Math.max(t.x, t.y, t.z) * 0.62 || 1, d = r / Math.tan((15 * Math.PI) / 180);
    foto.escena.add(g);
    foto.cam.position.set(c.x + d * 0.62, c.y + d * 0.5, c.z + d * 0.62);
    foto.cam.lookAt(c);
    foto.rend.render(foto.escena, foto.cam);
    foto.escena.remove(g);
    return foto.rend.domElement.toDataURL("image/png");
  });
  MINI.set(id, p);
  return p;
}

/* Convierte un escenario en mallas. «e» es el estado del tablero (ox, oy, c). */
export function construir(b, e) {
  const grupo = new THREE.Group(), suelos = [], ox = e.ox / e.c, oy = e.oy / e.c;
  const porSuelo = new Map(), porParte = new Map(), porModelo = new Map(), luces = [], agua = [], bultos = [];
  const m4 = new THREE.Matrix4(), base = new THREE.Matrix4(), v = new THREE.Vector3(), q = new THREE.Quaternion(), sc = new THREE.Vector3(), eje = new THREE.Vector3(0, 1, 0);
  const luz = (x, y, z, fuerza) => { if (luces.length < MAX_LUCES) luces.push({ p: new THREE.Vector3(x, y, z), fuerza }); };
  /* una copia del modelo en un sitio: x, z en casillas del mapa, giro en cuartos de vuelta (sentido de three.js) */
  const copia = (spec, partes, x, y, z, giro, k, largo) => {
    const s = spec.s, sx = Array.isArray(s) ? s : [s, s, s], e = k || 1;
    q.setFromAxisAngle(eje, (giro * Math.PI) / 2);
    base.compose(v.set(x, y + (spec.y || 0), z), q, sc.set(sx[0] * e * (largo || 1), sx[1] * e, sx[2] * e));
    if (spec.centra) base.multiply(m4.makeTranslation(-partes.centro.x, 0, -partes.centro.z));
    const clave = (spec.k || "") + "/" + spec.f;
    if (!porModelo.has(clave)) porModelo.set(clave, { partes, L: [] });
    porModelo.get(clave).L.push(base.clone());
    if (spec.luz) luz(x, y + (spec.y || 0) + (spec.yluz || 0.5), z, spec.luz);
  };
  /* piezas que se unen pero no traen esquina en el kit: un poste y medio tramo hacia cada vecina */
  const RUMBO = [[1, 0], [0, -1], [-1, 0], [0, 1]];
  const brazos = (id, cx, cy, cz, hay) => {
    const tramoM = MODELOS[id + ":recto"], poste = MODELOS[id + ":poste"], pt = modelo(tramoM), pp = modelo(poste);
    if (!pt || !pp) return false;
    copia(poste, pp, cx, cy, cz, 0);
    hay.forEach((si, i) => { if (si) copia(tramoM, pt, cx + RUMBO[i][0] * 0.25, cy, cz + RUMBO[i][1] * 0.25, i % 2, 1, 0.5); });
    return true;
  };
  const simple = (id, x, y, z, giro, k) => {
    q.setFromAxisAngle(eje, (giro * Math.PI) / 2);
    base.compose(v.set(x, y, z), q, sc.set(k, k, k));
    for (const p of PARTES[id]) {
      const clave = p.g + "|" + p.c + "|" + (p.luz ? 1 : 0);
      if (!porParte.has(clave)) porParte.set(clave, { p, L: [] });
      const m = base.clone().multiply(p.m);
      porParte.get(clave).L.push(m);
      if (p.luz) { const pos = new THREE.Vector3().setFromMatrixPosition(m); luz(pos.x, pos.y, pos.z, 1); }
    }
  };
  for (let y = 0; y < b.h; y++) for (let x = 0; x < b.w; x++) {
    const c = celda(b, x, y);
    if (!c || c.f === VACIO) continue;
    if (!porSuelo.has(c.f)) porSuelo.set(c.f, []);
    porSuelo.get(c.f).push([x, y, c.l]);
    if (c.a > c.l) agua.push([x, y, c.l, c.a]);
    if (c.p === SIN_PIEZA || !PARTES[c.p]) continue;
    const cx = ox + x + 0.5, cz = oy + y + 0.5, cy = c.l * PASO, t = tramo(b, x, y);
    if (t && t.forma !== "recto" && MODELOS[c.p + ":poste"] && !MODELOS[c.p + ":" + t.forma] && c.p !== "c") {
      if (!brazos(c.p, cx, cy, cz, vecinas(b, x, y))) simple("c", cx, cy, cz, 0, 1);
      continue;
    }
    if (t) {
      /* el medio muro no tiene te ni cruz en el kit: dos tramos cruzados */
      const formas = c.p === "c" && (t.forma === "te" || t.forma === "cruz") ? [["recto", 0], ["recto", 1]] : c.p === "c" && t.forma === "recto" && !t.vecinos ? [["poste", t.giro]] : [[t.forma, t.giro]];
      for (const [forma, giro] of formas) {
        const spec = MODELOS[c.p + ":" + forma], partes = spec && modelo(spec);
        if (partes) copia(spec, partes, cx, cy, cz, giro);
        else simple(c.p, cx, cy, cz, giro, 1);
      }
      continue;
    }
    const spec = MODELOS[c.p], partes = spec && modelo(spec), natural = NATURAL.includes(c.p), s = semilla(x, y);
    if (partes) copia(spec, partes, cx, cy, cz, natural ? s * 4 : -c.r, natural ? 0.85 + 0.35 * s : 1);
    else simple(c.p, cx, cy, cz, natural ? s * 4 : -c.r, natural ? 0.85 + 0.35 * s : 1);
  }
  for (const o of b.o) {
    const hu = huella(o), spec = MODELOS[o[0]], c = celda(b, o[1], o[2]);
    if (!hu || !spec || !c) continue;
    const partes = modelo(spec), cx = ox + hu.x + hu.w / 2, cz = oy + hu.y + hu.d / 2, cy = c.l * PASO;
    if (partes) copia(spec, partes, cx, cy, cz, -o[3]);
    else bultos.push([cx, cy, cz, hu.w, hu.d]);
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
  if (agua.length) {
    /* la capa de agua: una lámina por casilla, desde el suelo hasta su superficie */
    const im = new THREE.InstancedMesh(cubo, material(SUELOS.find((s) => s.id === "u")), agua.length);
    agua.forEach(([x, y, suelo, nivel], i) => {
      const tope = nivel * PASO - 0.05, alto = tope - suelo * PASO;
      m4.compose(v.set(ox + x + 0.5, tope - alto / 2, oy + y + 0.5), q.identity(), sc.set(1, alto, 1));
      im.setMatrixAt(i, m4);
    });
    im.receiveShadow = true;
    grupo.add(im);
  }
  for (const { p, L } of porParte.values()) {
    const mat = new THREE.MeshStandardMaterial({ color: p.c, roughness: 0.85, flatShading: p.g === "roca" || p.g === "bola" });
    if (p.luz) { mat.emissive = new THREE.Color(p.c); mat.emissiveIntensity = 1.6; }
    const im = new THREE.InstancedMesh(GEO[p.g](), mat, L.length);
    L.forEach((m, i) => im.setMatrixAt(i, m));
    im.castShadow = !p.luz; im.receiveShadow = true;
    grupo.add(im);
  }
  for (const { partes, L } of porModelo.values()) for (const parte of partes) {
    const im = new THREE.InstancedMesh(parte.geo, partes.mat, L.length);
    L.forEach((m, i) => im.setMatrixAt(i, m4.multiplyMatrices(m, parte.m)));
    im.castShadow = im.receiveShadow = true;
    grupo.add(im);
  }
  if (bultos.length) {
    /* objetos cuyo modelo aún no ha llegado: un bulto del tamaño de su huella */
    const im = new THREE.InstancedMesh(cubo, new THREE.MeshStandardMaterial({ color: C.madera, roughness: 0.9 }), bultos.length);
    bultos.forEach(([x, y, z, w, d], i) => im.setMatrixAt(i, m4.compose(v.set(x, y + 0.25, z), q.identity(), sc.set(w * 0.8, 0.5, d * 0.8))));
    grupo.add(im);
  }
  for (const l of luces) { const pl = new THREE.PointLight(0xffa040, 7 * l.fuerza, 7, 2); pl.position.copy(l.p); grupo.add(pl); }
  remate(grupo, b, ox, oy);
  return { grupo, suelos, techo: techo(b) };
}

/* Base del mapa: nada, un corte de roca, ese corte dentro de un marco de madera o una isla que flota. */
function remate(grupo, b, ox, oy) {
  if (!b.base) return;
  const W = b.w, H = b.h, cx = ox + W / 2, cz = oy + H / 2, roca = new THREE.MeshStandardMaterial({ color: 0x4f463f, roughness: 1, flatShading: true });
  const pon = (geo, mat, x, y, z, sx, sy, sz) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.scale.set(sx, sy, sz); m.receiveShadow = true; grupo.add(m); return m; };
  if (b.base === "isla") {
    const g = new THREE.ConeGeometry(0.72, 1, 9, 3), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) { const k = 1 + 0.16 * (semilla(i, 7) - 0.5); p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k); }
    g.computeVertexNormals();
    const fondo = Math.max(W, H) * 0.55;
    pon(g, roca, cx, -FONDO - fondo / 2, cz, W, -fondo, H);
    return;
  }
  const grosor = 1.1;
  pon(GEO.caja(), roca, cx, -FONDO - grosor / 2, cz, W, grosor, H);
  if (b.base !== "marco") return;
  const madera = new THREE.MeshStandardMaterial({ color: C.madera2, roughness: 0.8 }), a = 0.35, alto = grosor + 0.25, y = -FONDO - grosor + alto / 2;
  pon(GEO.caja(), madera, cx, y, oy - a / 2, W + 2 * a, alto, a);
  pon(GEO.caja(), madera, cx, y, oy + H + a / 2, W + 2 * a, alto, a);
  pon(GEO.caja(), madera, ox - a / 2, y, cz, a, alto, H);
  pon(GEO.caja(), madera, ox + W + a / 2, y, cz, a, alto, H);
}

/* Casilla que toca un rayo: la primera columna de suelo que encuentra. null si no toca ninguna. */
export function casillaEn(rayo, suelos) {
  const hit = rayo.intersectObjects(suelos, false)[0];
  if (!hit || hit.instanceId === undefined) return null;
  const c = hit.object.userData.celdas;
  return { x: c[hit.instanceId * 2], y: c[hit.instanceId * 2 + 1] };
}
