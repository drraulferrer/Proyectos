/* Dados 3D que ruedan por la pantalla. El resultado ya viene decidido por la app:
   aquí solo se dibuja la tirada, y cada dado termina con la cara que ha salido hacia arriba.
   three.js llega por el importmap de index.html (CDN), igual que en vista3d.js. */
import * as THREE from "three";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { trapezoedro, caras, numerar, vertices, piezas, valida, rotulo, rejilla, bote, freno } from "./dados-calc.js?v=1";

const ARRIBA = new THREE.Vector3(0, 0, 1);
const TAM = { 4: 1.22, 6: 1, 8: 1.08, 10: 1.08, 12: 1.02, 20: 1.08 };
const COLOR = { cuerpo: 0xd9862f, decenas: 0x9c5a24, tinta: "#17120c", descartado: 0x67625a, critico: 0x72c49a, pifia: 0xf16d64 };
const FOV = 28, ESPERA = 3800, FUNDIDO = 350;
const MOLDES = new Map(), TEXTOS = new Map();
let E = null, tanda = null;

const vec = (a) => new THREE.Vector3(a[0], a[1], a[2]);
const azar = (a, b) => a + Math.random() * (b - a);
const suave = (a, b, t) => { const u = Math.max(0, Math.min(1, (t - a) / (b - a))); return u * u * (3 - 2 * u); };

function sopa(s) {
  if (s === 10) return trapezoedro();
  const g = s === 4 ? new THREE.TetrahedronGeometry(1) : s === 6 ? new THREE.BoxGeometry(1.155, 1.155, 1.155)
    : s === 8 ? new THREE.OctahedronGeometry(1) : s === 12 ? new THREE.DodecahedronGeometry(1) : new THREE.IcosahedronGeometry(1);
  const plano = g.index ? g.toNonIndexed() : g, pos = Array.from(plano.attributes.position.array);
  g.dispose(); if (plano !== g) plano.dispose();
  return pos;
}

function texto(t, raya) {
  const k = t + (raya ? "_" : "");
  if (TEXTOS.has(k)) return TEXTOS.get(k);
  const c = document.createElement("canvas"); c.width = c.height = 128;
  const x = c.getContext("2d"), px = t.length > 1 ? 66 : 88;
  x.fillStyle = COLOR.tinta; x.textAlign = "center"; x.textBaseline = "middle";
  x.font = "700 " + px + "px Oranienbaum, Georgia, 'Times New Roman', serif";
  x.fillText(t, 64, 66);
  if (raya) x.fillRect(64 - px * 0.24, 66 + px * 0.42, px * 0.48, 6);
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  TEXTOS.set(k, mat);
  return mat;
}

/* Calcomanía con el número: un plano pegado a la cara, con «arriba» hacia donde se lee. */
function calco(mat, centro, normal, arriba, medio) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(medio * 2, medio * 2), mat);
  const y = arriba.clone().normalize(), x = new THREE.Vector3().crossVectors(y, normal).normalize();
  m.matrixAutoUpdate = false;
  m.matrix.makeBasis(x, y, normal).setPosition(centro.clone().addScaledVector(normal, 0.012));
  return m;
}

/* Molde de un tipo de dado: geometría de radio 1, caras con su valor y números ya colocados. */
function molde(s, tipo) {
  const k = s + tipo;
  if (MOLDES.has(k)) return MOLDES.get(k);
  const pos = sopa(s), geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  geo.computeVertexNormals();
  const cs = caras(pos), numeros = new THREE.Group(), m = { s, geo, numeros, caras: [], vert: null, fondo: cs[0].fondo };
  if (s === 4) {
    m.vert = vertices(pos).map(vec);
    for (const f of cs) {
      const c = vec(f.c), n = vec(f.n);
      for (const p of f.v) {
        const v = vec(p), i = m.vert.findIndex((q) => q.distanceTo(v) < 1e-3);
        numeros.add(calco(texto(String(i + 1), false), c.clone().lerp(v, 0.5), n, v.clone().sub(c), f.radio * 0.36));
      }
    }
  } else {
    const valores = numerar(cs);
    cs.forEach((f, i) => {
      const t = rotulo(s, valores[i], tipo), raya = s >= 10 && tipo !== "decenas" && (t === "6" || t === "9");
      const medio = f.radio * (f.v.length === 3 ? 0.62 : f.v.length === 4 && s === 10 ? 0.78 : 0.72);
      const cara = { n: vec(f.n), arriba: vec(f.arriba), valor: valores[i] };
      m.caras.push(cara);
      numeros.add(calco(texto(t, raya), vec(f.c), cara.n, cara.arriba, medio));
    });
  }
  MOLDES.set(k, m);
  return m;
}

/* Giro con el que el dado queda en reposo enseñando el valor pedido, con el número casi derecho. */
function reposo(m, valor) {
  const q = new THREE.Quaternion();
  if (m.s === 4) {
    q.setFromUnitVectors(m.vert[valor - 1].clone().normalize(), ARRIBA);
    return q.premultiply(new THREE.Quaternion().setFromAxisAngle(ARRIBA, azar(0, Math.PI * 2)));
  }
  const cara = m.caras.find((c) => c.valor === valor) || m.caras[0];
  q.setFromUnitVectors(cara.n, ARRIBA);
  const a = cara.arriba.clone().applyQuaternion(q);
  return q.premultiply(new THREE.Quaternion().setFromAxisAngle(ARRIBA, Math.atan2(a.x, a.y) + azar(-0.4, 0.4)));
}

function montar() {
  const lienzo = document.createElement("canvas");
  lienzo.id = "d3d"; lienzo.setAttribute("aria-hidden", "true");
  const r = new THREE.WebGLRenderer({ canvas: lienzo, alpha: true, antialias: true });
  r.setClearColor(0x000000, 0);
  r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap;
  r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 0.95;
  const escena = new THREE.Scene(), pm = new THREE.PMREMGenerator(r);
  escena.environment = pm.fromScene(new RoomEnvironment(r), 0.04).texture; pm.dispose();
  const cam = new THREE.PerspectiveCamera(FOV, 1, 10, 5000);
  const luz = new THREE.DirectionalLight(0xfff1dc, 3.2);
  luz.castShadow = true; luz.shadow.radius = 5; luz.shadow.bias = -0.0004; luz.shadow.normalBias = 1.2;
  const suelo = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShadowMaterial({ opacity: 0.55 }));
  suelo.receiveShadow = true;
  escena.add(luz, luz.target, suelo, new THREE.AmbientLight(0xffffff, 0.12));
  const e = { r, lienzo, escena, cam, luz, suelo, roto: false };
  lienzo.addEventListener("webglcontextlost", () => { e.roto = true; limpiar(); });
  document.body.appendChild(lienzo);
  return e;
}

function ajustar(w, h) {
  const { r, cam, luz, suelo } = E, d = h / 2 / Math.tan((FOV * Math.PI) / 360);
  r.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  r.setSize(w, h, false);
  cam.aspect = w / h; cam.near = d * 0.1; cam.far = d * 2; cam.position.set(0, 0, d); cam.lookAt(0, 0, 0); cam.updateProjectionMatrix();
  luz.position.set(-w * 0.22, h * 0.3, d * 0.55);
  const m = Math.hypot(w, h) * 0.62, sc = luz.shadow.camera;
  sc.left = -m; sc.right = m; sc.top = m; sc.bottom = -m; sc.near = 1; sc.far = d * 2; sc.updateProjectionMatrix();
  luz.shadow.mapSize.setScalar(Math.min(w, h) < 520 ? 1024 : 2048);
  if (luz.shadow.map) { luz.shadow.map.dispose(); luz.shadow.map = null; }
  suelo.scale.set(w * 2, h * 2, 1);
}

function limpiar() {
  if (!tanda) return;
  cancelAnimationFrame(tanda.raf); clearTimeout(tanda.reloj);
  for (const d of tanda.dados) { E.escena.remove(d.g); d.mat.dispose(); }
  if (E && !E.roto) { E.r.render(E.escena, E.cam); E.lienzo.style.opacity = "0"; }
  tanda = null;
}

/* Recorrido hasta salir de pantalla desde p hacia atrás (contra la dirección del tiro). */
function fuera(p, dir, w, h, r) {
  const lx = Math.abs(dir.x) < 1e-3 ? Infinity : (w / 2 + 2.5 * r + p.x * Math.sign(dir.x)) / Math.abs(dir.x);
  const ly = Math.abs(dir.y) < 1e-3 ? Infinity : (h / 2 + 2.5 * r + p.y * Math.sign(dir.y)) / Math.abs(dir.y);
  return Math.min(lx, ly);
}

function crear(p, r, destino, dir, w, h, tono) {
  const m = molde(p.s, p.tipo), radio = r * TAM[p.s];
  const mat = new THREE.MeshPhysicalMaterial({ color: tono ? new THREE.Color(tono).multiplyScalar(p.tipo === "decenas" ? 0.6 : 1) : p.tipo === "decenas" ? COLOR.decenas : COLOR.cuerpo, roughness: 0.38, metalness: 0.05, clearcoat: 0.6, clearcoatRoughness: 0.25, envMapIntensity: 0.5 });
  const cuerpo = new THREE.Mesh(m.geo, mat); cuerpo.castShadow = true;
  const g = new THREE.Group(); g.add(cuerpo, m.numeros.clone()); g.scale.setScalar(radio); g.visible = false;
  const p1 = new THREE.Vector2(destino[0], destino[1]), lado = new THREE.Vector2(-dir.y, dir.x);
  const tramo = fuera(p1, dir, w, h, r), p0 = p1.clone().addScaledVector(dir, -tramo).addScaledVector(lado, azar(-1.2, 1.2) * r);
  return {
    g, mat, p, p0, p1, radio, fondo: m.fondo * radio, q1: reposo(m, p.v),
    eje: new THREE.Vector3(-dir.y, dir.x, 0), giro: (p0.distanceTo(p1) / radio) * 0.9,
    eje2: new THREE.Vector3(azar(-1, 1), azar(-1, 1), azar(-1, 1)).normalize(), giro2: azar(3, 6) * (Math.random() < 0.5 ? -1 : 1),
    retraso: azar(0, 140), dura: azar(1250, 1700), alto: radio * azar(1.8, 2.6),
  };
}

const qa = new THREE.Quaternion(), qb = new THREE.Quaternion();
function colocar(d, t) {
  const e = freno(t), resto = 1 - e;
  qa.setFromAxisAngle(d.eje, -d.giro * resto);
  qb.setFromAxisAngle(d.eje2, d.giro2 * resto * resto);
  d.g.quaternion.copy(qa).multiply(qb).multiply(d.q1);
  const base = d.radio * 0.94 + (d.fondo - d.radio * 0.94) * suave(0.5, 1, t);
  d.g.position.set(d.p0.x + (d.p1.x - d.p0.x) * e, d.p0.y + (d.p1.y - d.p0.y) * e, base + d.alto * bote(t));
}

function marcar(d) {
  if (d.p.x) { d.mat.color.setHex(COLOR.descartado); d.g.scale.setScalar(d.radio * 0.82); d.g.position.z = d.fondo * 0.82; }
  else if (d.p.c === "crit" || d.p.c === "fumble") {
    const c = d.p.c === "crit" ? COLOR.critico : COLOR.pifia;
    d.mat.color.setHex(c); d.mat.emissive.setHex(c); d.mat.emissiveIntensity = 0.35; d.pulso = true;
  }
}

function cuadro(ahora) {
  const T = tanda; if (!T) return;
  let rodando = false;
  for (const d of T.dados) {
    const t = (ahora - T.inicio - d.retraso) / d.dura;
    if (t < 0) { rodando = true; continue; }
    d.g.visible = true;
    if (t < 1) { colocar(d, t); rodando = true; }
    else if (!d.quieto) { colocar(d, 1); d.quieto = true; }
  }
  if (!rodando && !T.fin) {
    T.fin = ahora; T.dados.forEach(marcar);
    try { if (T.alAcabar) T.alAcabar(); } catch (err) { console.error("Dados 3D · fin", err); }
    T.reloj = setTimeout(() => { if (tanda !== T) return; E.lienzo.style.opacity = "0"; T.reloj = setTimeout(() => { if (tanda === T) limpiar(); }, FUNDIDO + 40); }, T.espera);
  }
  if (T.fin) for (const d of T.dados) if (d.pulso) {
    const u = (ahora - T.fin) / 700;
    d.g.scale.setScalar(d.radio * (1 + (u < 1 ? 0.16 * Math.sin(u * Math.PI) : 0)));
  }
  E.r.render(E.escena, E.cam);
  T.raf = requestAnimationFrame(cuadro);
}

/* Lanza la tirada: [{s:lados, v:valor, x:descartado, c:"crit"|"fumble"}]. opts.tono: color del cuerpo, "#rrggbb".
   Devuelve false si no puede dibujarla. */
export function lanzar(tirada, opts) {
  if (!valida(tirada)) return false;
  try {
    if (!E) E = montar();
    if (E.roto) return false;
    limpiar();
    const w = window.innerWidth, h = window.innerHeight, ps = piezas(tirada), sitio = rejilla(ps.length, w, h);
    ajustar(w, h);
    const a = azar(0, Math.PI * 2), dir = new THREE.Vector2(Math.cos(a), Math.sin(a));
    const dados = ps.map((p, i) => crear(p, sitio.r, sitio.puntos[i], dir, w, h, opts && opts.tono));
    for (const d of dados) E.escena.add(d.g);
    tanda = { dados, inicio: performance.now(), fin: 0, raf: 0, reloj: 0, alAcabar: opts && opts.fin, espera: (opts && opts.espera) || ESPERA };
    E.lienzo.style.opacity = "1";
    tanda.raf = requestAnimationFrame(cuadro);
    return true;
  } catch (err) {
    console.error("Dados 3D", err);
    try { limpiar(); } catch (e2) { /* ya se ha avisado arriba */ }
    return false;
  }
}

window.D3D = { lanzar, valida, limpiar };
