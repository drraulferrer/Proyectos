/* Crónicas D&D: vista 3D del tablero. Se carga solo cuando alguien la abre.
   Si cambia este archivo, figura3d.js o relieve3d.js, hay que subir el «?v=» con que se cargan: la copia local los guarda.
   Recibe el mismo estado que el tablero plano (rejilla, niebla, fichas, dibujos) y lo levanta en 3D.
   Una casilla mide una unidad. */
import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { leerStl, deSopa, desempaquetar, MAX_ARCHIVO } from "./figura3d.js?v=3";
import { alturasDe, muestra, rejillaPara } from "./relieve3d.js?v=1";
import * as esc from "./escenario-calc.js?v=4";
import * as ter from "./escenario-terrenos.js?v=2";
import { crearConjuros } from "./conjuros3d.js?v=1";
import { enfoque, colorPeana, ALTO, FONDO, VER } from "./jugador3d.js?v=1";
import { construir, casillaEn, alCargarModelo, miniatura } from "./escenario3d.js?v=4";

const COLOR = { pc: 0x3f7fc0, mon: 0xb84444, oth: 0x7d7494, chest: 0xb8862e };
const TRAZO = [0xe8c36a, 0xe25d5d, 0x5db4e2, 0x7bd67b, 0xc58be8, 0xffffff];
const PEANA = 0.07;
/* cuánto sube el relieve, en casillas, según el nivel elegido por el máster */
const RELIEVE = [0, 0.35, 0.7, 1.3];
const MURO = { 1: { alto: 1.5, color: 0x625c70 }, 2: { alto: 0.55, color: 0x7d6b4e } };

/* ---- importar una figura ---- */

async function leerGlb(buf) {
  const { GLTFLoader } = await import("three/addons/loaders/GLTFLoader.js");
  const g = await new Promise((ok, ko) => new GLTFLoader().parse(buf, "", ok, ko)).catch(() => {
    throw new Error("No se ha podido leer el .glb. Si viene comprimido, expórtalo como .stl.");
  });
  g.scene.updateMatrixWorld(true);
  const trozos = [];
  let total = 0;
  const v = new THREE.Vector3();
  g.scene.traverse((o) => {
    const p = o.isMesh && o.geometry && o.geometry.attributes.position;
    if (!p) return;
    const ix = o.geometry.index;
    const n = ix ? ix.count : p.count;
    const out = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      v.fromBufferAttribute(p, ix ? ix.getX(i) : i).applyMatrix4(o.matrixWorld);
      out[i * 3] = v.x; out[i * 3 + 1] = v.y; out[i * 3 + 2] = v.z;
    }
    trozos.push(out);
    total += out.length;
  });
  const sopa = new Float32Array(total - (total % 9));
  let o = 0;
  for (const t of trozos) {
    const cabe = Math.min(t.length, sopa.length - o);
    sopa.set(t.subarray(0, cabe), o);
    o += cabe;
  }
  return sopa;
}

/* meshoptimizer solo se descarga si la figura no cabe entera. Sin él, la figura se reduce por rejilla. */
async function fina(sopa) {
  try {
    const F = await import("./figura-fina.js?v=1");
    if (!F.haceFalta(sopa)) return null;
    const { MeshoptSimplifier } = await import("./terceros/meshoptimizer/meshopt_simplifier.js?v=1.3.0");
    await MeshoptSimplifier.ready;
    return F.reducirFino(sopa, MeshoptSimplifier);
  } catch (e) {
    console.warn("No se ha podido cargar la reducción fina:", e);
    return null;
  }
}

/* Lee un .stl o un .glb y devuelve la figura ya reducida: { datos, tris, verts, antes }. */
export async function leerFigura(archivo) {
  if (!archivo || !archivo.size) throw new Error("El archivo está vacío.");
  if (archivo.size > MAX_ARCHIVO) throw new Error("El archivo pesa más de 120 MB. Expórtalo con menos detalle.");
  const buf = await archivo.arrayBuffer();
  if (buf.byteLength < 84) throw new Error("El archivo es demasiado pequeño para ser una figura.");
  const glb = /\.glb$/i.test(archivo.name) || new DataView(buf).getUint32(0, true) === 0x46546c67;
  const sopa = glb ? await leerGlb(buf) : leerStl(buf);
  return deSopa(sopa, await fina(sopa));
}

/* eje: 0 tal cual, 1 y 2 tumban la figura hacia un lado u otro, para las que llegan acostadas. */
function geometria(malla, eje) {
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(malla.pos.slice(), 3));
  g.setIndex(new THREE.BufferAttribute(malla.idx, 1));
  if (eje === 1) g.rotateX(-Math.PI / 2);
  else if (eje === 2) g.rotateX(Math.PI / 2);
  g.computeBoundingBox();
  const b = g.boundingBox;
  g.translate(-(b.min.x + b.max.x) / 2, -b.min.y, -(b.min.z + b.max.z) / 2);
  g.computeVertexNormals();
  g.computeBoundingBox();
  return g;
}

function etiqueta(texto) {
  const cv = document.createElement("canvas");
  cv.width = 256; cv.height = 64;
  const c = cv.getContext("2d");
  c.font = "600 30px system-ui,sans-serif";
  c.textAlign = "center"; c.textBaseline = "middle";
  c.lineWidth = 7; c.strokeStyle = "rgba(0,0,0,.85)"; c.lineJoin = "round";
  const t = texto.length > 16 ? texto.slice(0, 15) + "…" : texto;
  c.strokeText(t, 128, 32);
  c.fillStyle = "#fff";
  c.fillText(t, 128, 32);
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthTest: false, transparent: true }));
  s.scale.set(1.5, 0.375, 1);
  s.renderOrder = 10;
  return s;
}

/* Las imágenes guardadas en el navegador (blob:) se descomprimen fuera del hilo de la página: hacerlo al subirlas a la gráfica
   la dejaba parada. Las de otro sitio, o si algo falla, van por el camino de siempre: aquí sale null.
   Las alturas del relieve no van por aquí: reducir un mapa de bits da píxeles algo distintos, y cambiarían. */
async function descomprimir(img) {
  if (!/^blob:/.test(img) || typeof createImageBitmap !== "function") return null;
  try {
    return await createImageBitmap(await (await fetch(img)).blob(), { premultiplyAlpha: "none", colorSpaceConversion: "none" });
  } catch (x) { return null; }
}
/* el mapa de bits llega con la fila de arriba primero y no se puede girar al subirlo: lo gira la propia textura */
function texturaDe(bits) {
  const tex = new THREE.Texture(bits);
  tex.flipY = false;
  tex.repeat.set(1, -1);
  tex.offset.set(0, 1);
  tex.needsUpdate = true;
  tex.addEventListener("dispose", () => bits.close());
  return tex;
}

function soltar(o) {
  o.traverse((x) => {
    if (x.isInstancedMesh) x.dispose();
    if (x.geometry && !x.geometry.userData.fijo) x.geometry.dispose();
    const m = x.material;
    if (m) (Array.isArray(m) ? m : [m]).forEach((y) => { if (y.userData.fijo) return; if (y.map) y.map.dispose(); y.dispose(); });
  });
}

/* ---- la vista ----
   o.puedeMover(ficha) dice si quien mira puede mover esa ficha; o.alMover(ficha, x, y) recibe el movimiento;
   o.datos(id) devuelve una promesa con la figura empaquetada; o.elegir(id), o.noMueve(ficha) y o.perfil(id), que salta con dos toques, son opcionales;
   o.dorar marca con la peana dorada las fichas que se pueden mover; o.mia(tablero) da la figura del jugador, y la vista se abre cerca de ella. */
/* muro fino y puerta, en casillas */
const FINO = [{ color: 0x8d857a, alto: 1, largo: 1.08, grueso: 0.1 }, { color: 0x7a4a22, alto: 0.85, largo: 0.96, grueso: 0.07 }];
const PASO3 = 0.07; // casillas que avanza por fotograma una figura que sigue un recorrido
export function crear(caja, o) {
  const escena = new THREE.Scene();
  escena.background = new THREE.Color(0x0b090f);
  const cam = new THREE.PerspectiveCamera(VER, 1, 0.5, 2000);
  const rend = new THREE.WebGLRenderer({ antialias: true });
  rend.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  rend.shadowMap.enabled = true;
  rend.shadowMap.type = THREE.PCFSoftShadowMap;
  const lienzo = rend.domElement;
  lienzo.style.cssText = "display:block;width:100%;height:100%;touch-action:none;outline:none";
  caja.appendChild(lienzo);
  const ctl = new OrbitControls(cam, lienzo);
  ctl.maxPolarAngle = Math.PI / 2 - 0.06;
  ctl.minDistance = 2;
  const cielo = new THREE.HemisphereLight(0xffffff, 0x3a3048, 1.3);
  escena.add(cielo);
  const sol = new THREE.DirectionalLight(0xffffff, 1.5);
  sol.position.set(-6, 14, 8);
  escena.add(sol, sol.target);

  const plano = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  const rayo = new THREE.Raycaster();
  const fichas = new Map();
  let toque = { id: "", t: 0 };
  const mallas = new Map();
  let st = null, tam = "", clave = "", claveVelo = "", claveTrazos = "", claveMuros = "", claveFinos = "", sel = "", vivo = true, pendiente = false;
  let suelo = null, rejilla = null, velo = [], trazos = null, muros = [], finos = [], bajado = null;
  let alt = null, amp = 0;
  /* escenario hecho a mano (e.b3): sustituye a la imagen con relieve */
  let esce = null, claveEsc = "", editando = false, pintando = false, ultima = "", cursor = null, paseo = false;
  const marca = { w: 1, d: 1, centrada: true }; // tamaño del cursor: el pincel o la huella del objeto
  const dedos = new Set();
  const conjuros = crearConjuros(escena, soltar);
  let visto = null; // el último conjuro dibujado

  /* altura del terreno en un punto del mapa, en casillas */
  function h(x, z) {
    if (esce && st && st.b3) return esc.alto(st.b3, x - st.ox / st.c, z - st.oy / st.c);
    return alt && st ? muestra(alt, x / (st.w / st.c), z / (st.h / st.c)) * amp : 0;
  }
  function leerAlturas(img, e) {
    return new Promise((ok) => {
      const im = new Image();
      im.crossOrigin = "anonymous";
      im.onload = () => {
        try {
          const r = rejillaPara(e.w / e.c, e.h / e.c), cv = document.createElement("canvas");
          cv.width = r.nx; cv.height = r.ny;
          const c = cv.getContext("2d", { willReadFrequently: true });
          c.drawImage(im, 0, 0, r.nx, r.ny);
          ok(alturasDe(c.getImageData(0, 0, r.nx, r.ny).data, r.nx, r.ny, !!(e.rl && e.rl.i)));
        } catch (x) { ok(null); } // una imagen de otro sitio sin permiso de lectura: se queda plano
      };
      im.onerror = () => ok(null);
      im.src = img;
    });
  }

  function pedir() {
    if (pendiente || !vivo) return;
    pendiente = true;
    requestAnimationFrame(cuadro);
  }
  function cuadro() {
    pendiente = false;
    if (!vivo) return;
    let sigue = false;
    fichas.forEach((g) => {
      const d = g.userData.destino, cola = g.userData.cola;
      if (!d) return;
      /* con recorrido (marcha.js) va casilla a casilla a paso constante; sin él, directa */
      if (cola && cola.length) {
        const falta = g.position.distanceTo(cola[0]);
        if (falta <= PASO3) g.position.copy(cola.shift());
        else g.position.lerp(cola[0], PASO3 / falta);
        sigue = true;
        return;
      }
      g.position.lerp(d, 0.22);
      if (g.position.distanceToSquared(d) < 1e-4) { g.position.copy(d); g.userData.destino = null; }
      else sigue = true;
    });
    if (conjuros.paso(performance.now())) sigue = true;
    rend.render(escena, cam);
    if (sigue) pedir();
  }
  ctl.addEventListener("change", pedir);

  function medir() {
    const w = caja.clientWidth, h = caja.clientHeight;
    if (!w || !h) return;
    rend.setSize(w, h, false);
    cam.aspect = w / h;
    cam.updateProjectionMatrix();
    pedir();
  }
  const ojo = new ResizeObserver(medir);
  ojo.observe(caja);

  function quitar(x) {
    if (!x) return;
    escena.remove(x);
    soltar(x);
  }
  let densa = 0;
  function encuadrar() {
    if (!st) return;
    const v = enfoque(st, caja.clientWidth, caja.clientHeight, o.mia && o.mia(st));
    ctl.target.set(v.x, 0, v.z);
    cam.position.set(v.x, v.d * ALTO, v.z + v.d * FONDO);
    ctl.maxDistance = Math.max(st.w, st.h) / st.c * 6;
    nublar();
    ctl.update();
  }

  /* el suelo y la rejilla, planos o siguiendo las alturas */
  function levantar(e, mat) {
    if (suelo) { escena.remove(suelo); suelo.geometry.dispose(); }
    quitar(rejilla);
    const W = e.w / e.c, H = e.h / e.c;
    const geo = (alt ? new THREE.PlaneGeometry(W, H, alt.nx - 1, alt.ny - 1) : new THREE.PlaneGeometry(W, H)).rotateX(-Math.PI / 2).translate(W / 2, 0, H / 2);
    if (alt) {
      const pos = geo.attributes.position;
      for (let i = 0; i < pos.count; i++) pos.setY(i, alt.d[i] * amp);
      geo.computeVertexNormals();
    }
    suelo = new THREE.Mesh(geo, mat);
    escena.add(suelo);
    const p = [], paso = alt ? Math.max(0.5, Math.max(W, H) / 200) : Math.max(W, H);
    const ox = (((e.ox / e.c) % 1) + 1) % 1, oy = (((e.oy / e.c) % 1) + 1) % 1;
    for (let x = ox; x <= W + 1e-6; x++) for (let z = 0; z < H - 1e-6; z += paso) { const z2 = Math.min(H, z + paso); p.push(x, h(x, z) + 0.02, z, x, h(x, z2) + 0.02, z2); }
    for (let z = oy; z <= H + 1e-6; z++) for (let x = 0; x < W - 1e-6; x += paso) { const x2 = Math.min(W, x + paso); p.push(x, h(x, z) + 0.02, z, x2, h(x2, z) + 0.02, z); }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(p, 3));
    rejilla = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.2 }));
    escena.add(rejilla);
  }
  function base(e, img) {
    quitar(suelo);
    suelo = null;
    alt = null;
    amp = img ? RELIEVE[(e.rl && e.rl.a) | 0] || 0 : 0;
    const mia = clave;
    /* con relieve el suelo recibe luz, que es lo que deja ver las alturas */
    const mat = amp ? new THREE.MeshStandardMaterial({ color: 0x2a2436, roughness: 1 }) : new THREE.MeshBasicMaterial({ color: 0x1d1826 });
    levantar(e, mat);
    if (!img) return;
    const vestir = (tex) => {
      if (!vivo || mia !== clave) { tex.dispose(); return; }
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.anisotropy = Math.min(8, rend.capabilities.getMaxAnisotropy());
      mat.map = tex; mat.color.set(0xffffff); mat.needsUpdate = true;
      pedir();
    };
    descomprimir(img).then((bits) => {
      if (bits) vestir(texturaDe(bits));
      else if (vivo && mia === clave) new THREE.TextureLoader().load(img, vestir, undefined, () => {});
    });
    if (!amp) return;
    leerAlturas(img, e).then((a) => {
      if (!vivo || mia !== clave || !a || !st) return;
      alt = a;
      levantar(st, mat);
      claveVelo = claveTrazos = claveMuros = claveFinos = "\u0000";
      tapar(st); dibujar(st); amurallar(st); tabicar(st);
      st.tk.forEach((t) => {
        const g = fichas.get(t.i);
        if (!g) return;
        if (g.userData.destino) g.userData.destino = sitio(st, t);
        else g.position.copy(sitio(st, t));
      });
      pedir();
    });
  }

  /* muros y coberturas que el máster marcó en el mapa, como bloques */
  function amurallar(e) {
    const k = JSON.stringify(e.wl || []);
    if (k === claveMuros) return;
    claveMuros = k;
    muros.forEach(quitar);
    muros = [];
    if (!e.wl || !e.wl.length) return;
    const cubo = new THREE.BoxGeometry(1, 1, 1), m4 = new THREE.Matrix4(), v = new THREE.Vector3(), q = new THREE.Quaternion(), sc = new THREE.Vector3();
    [1, 2].forEach((tipo) => {
      const L = e.wl.filter((w) => w[2] === tipo);
      if (!L.length) return;
      const im = new THREE.InstancedMesh(cubo, new THREE.MeshStandardMaterial({ color: MURO[tipo].color, roughness: 0.9 }), L.length);
      L.forEach((w, i) => {
        const x = e.ox / e.c + w[0] + 0.5, z = e.oy / e.c + w[1] + 0.5, y0 = h(x, z);
        m4.compose(v.set(x, y0 + MURO[tipo].alto / 2, z), q, sc.set(1, MURO[tipo].alto, 1));
        im.setMatrixAt(i, m4);
      });
      escena.add(im);
      muros.push(im);
    });
  }

  /* muros finos y puertas (e.mu): van sobre la línea entre dos casillas. La hoja abierta gira sobre su bisagra. */
  function tabicar(e) {
    const k = JSON.stringify(e.mu || []) + "|" + (alt ? amp : 0) + "|" + claveEsc;
    if (k === claveFinos) return;
    claveFinos = k;
    finos.forEach(quitar);
    finos = (e.mu || []).map(([x, y, arriba, tipo]) => {
      const X = e.ox / e.c + x, Z = e.oy / e.c + y, cx = X + (arriba ? 0.5 : 0), cz = Z + (arriba ? 0 : 0.5);
      const g = new THREE.Group(), F = FINO[tipo === 1 ? 0 : 1];
      const hoja = new THREE.Mesh(new THREE.BoxGeometry(F.largo, F.alto, F.grueso), new THREE.MeshStandardMaterial({ color: F.color, roughness: 0.85 }));
      hoja.position.set(0.5, F.alto / 2, 0);
      hoja.castShadow = hoja.receiveShadow = true;
      g.add(hoja);
      g.position.set(X, Math.max(h(cx + 0.01, cz + 0.01), h(cx - 0.01, cz - 0.01)), Z);
      /* igual que en el plano: la de arriba se abre hacia abajo y la de la izquierda, hacia la derecha */
      g.rotation.y = !!arriba === (tipo !== 3) ? 0 : -Math.PI / 2;
      escena.add(g);
      return g;
    });
  }

  /* niebla: «0» tapa del todo, «1» deja entrever, «2» está despejado */
  function tapar(e) {
    const tope = esce ? esce.techo : amp;
    const k = (e.fog ? e.fog.join("/") : "") + "|" + tope;
    if (k === claveVelo) return;
    claveVelo = k;
    velo.forEach(quitar);
    velo = [];
    if (!e.fog) return;
    /* cada casilla tapada es un bloque que llega por encima del relieve, para que no asome nada */
    const losa = new THREE.BoxGeometry(1, 1, 1);
    const m4 = new THREE.Matrix4(), v = new THREE.Vector3(), q = new THREE.Quaternion(), sc = new THREE.Vector3();
    [["0", { color: 0x07050b }, tope + 0.06], ["1", { color: 0x07050b, transparent: true, opacity: 0.52, depthWrite: false }, tope + 0.05]].forEach(([c, mat, y]) => {
      const sitios = [];
      e.fog.forEach((fila, fy) => { for (let x = 0; x < fila.length; x++) if (fila.charAt(x) === c) sitios.push(x, fy); });
      if (!sitios.length) return;
      const im = new THREE.InstancedMesh(losa, new THREE.MeshBasicMaterial(mat), sitios.length / 2);
      for (let i = 0; i < sitios.length; i += 2) {
        m4.compose(v.set(e.ox / e.c + sitios[i] + 0.5, y / 2, e.oy / e.c + sitios[i + 1] + 0.5), q, sc.set(1, y, 1));
        im.setMatrixAt(i / 2, m4);
      }
      escena.add(im);
      velo.push(im);
    });
  }

  function dibujar(e) {
    const k = JSON.stringify(e.mk || []);
    if (k === claveTrazos) return;
    claveTrazos = k;
    quitar(trazos);
    trazos = null;
    if (!e.mk || !e.mk.length) return;
    trazos = new THREE.Group();
    e.mk.forEach((m) => {
      const p = [];
      for (let i = 0; i + 1 < m.p.length; i += 2) p.push(m.p[i] / e.c, h(m.p[i] / e.c, m.p[i + 1] / e.c) + 0.05, m.p[i + 1] / e.c);
      if (p.length < 6) return;
      const g = new THREE.BufferGeometry();
      g.setAttribute("position", new THREE.Float32BufferAttribute(p, 3));
      trazos.add(new THREE.Line(g, new THREE.LineBasicMaterial({ color: TRAZO[m.c] || TRAZO[0] })));
    });
    escena.add(trazos);
  }

  function malla(id) {
    if (!mallas.has(id)) {
      const p = Promise.resolve(o.datos(id)).then((d) => (d ? desempaquetar(d) : null)).catch(() => null);
      mallas.set(id, p);
      /* si aún no ha llegado al servidor, se vuelve a pedir más tarde */
      p.then((m) => {
        const n = (reintentos.get(id) || 0) + 1;
        if (m || !vivo) return;
        reintentos.set(id, n);
        /* cada vez se espera más: la figura puede tardar en subir desde el ordenador del máster */
        setTimeout(() => { mallas.delete(id); if (vivo && st) { claveFichas = ""; colocar(st); pedir(); } }, 8000 * Math.min(n, 8));
      });
    }
    return mallas.get(id);
  }
  let claveFichas = "";
  const reintentos = new Map();

  function aspecto(t) {
    return [t.s, t.k, t.n, t.m || "", t.g || 0, t.e || 0, t.o ? 1 : 0].join("|");
  }
  function sitio(e, t) {
    const x = (e.ox + (t.x + t.s / 2) * e.c) / e.c, z = (e.oy + (t.y + t.s / 2) * e.c) / e.c;
    return new THREE.Vector3(x, h(x, z), z);
  }
  /* casillas intermedias del recorrido, desde la más cercana a donde está ahora la figura */
  function cola(e, t, pos) {
    if (!Array.isArray(t.r) || t.r.length < 3) return [];
    const L = t.r.map((c) => sitio(e, { x: c[0], y: c[1], s: t.s }));
    const i = L.findIndex((q) => Math.hypot(q.x - pos.x, q.z - pos.z) < 0.6);
    return i < 0 ? [] : L.slice(i + 1, -1);
  }
  function velar(g, t) {
    if (!t.o) return;
    g.traverse((x) => { if (x.material && !x.isSprite) { x.material.transparent = true; x.material.opacity = 0.45; } });
  }
  function ficha(t) {
    const g = new THREE.Group();
    g.userData.id = t.i;
    g.userData.aspecto = aspecto(t);
    const col = COLOR[t.k] || COLOR.oth, r = 0.43 * t.s;
    const peana = new THREE.Mesh(new THREE.CylinderGeometry(r, r * 1.05, PEANA, 40), new THREE.MeshStandardMaterial({ color: col, roughness: 0.55 }));
    peana.position.y = PEANA / 2;
    g.add(peana);
    g.userData.peana = peana;
    g.userData.color = col;
    const peon = new THREE.Group();
    const mat = new THREE.MeshStandardMaterial({ color: new THREE.Color(col).lerp(new THREE.Color(0xffffff), 0.18), roughness: 0.5 });
    const cuerpo = new THREE.Mesh(new THREE.CylinderGeometry(0.1 * t.s, 0.27 * t.s, 0.62 * t.s, 24), mat);
    cuerpo.position.y = PEANA + 0.31 * t.s;
    const cabeza = new THREE.Mesh(new THREE.SphereGeometry(0.17 * t.s, 24, 16), mat);
    cabeza.position.y = PEANA + 0.72 * t.s;
    peon.add(cuerpo, cabeza);
    g.add(peon);
    const nombre = etiqueta(t.n || "?");
    nombre.position.y = PEANA + 0.95 * t.s + 0.3;
    g.add(nombre);
    velar(g, t);
    g.traverse((x) => { if (x.isMesh) x.castShadow = true; });
    if (t.m) {
      g.userData.figura = "espera";
      malla(t.m).then((m) => {
        if (!m) g.userData.figura = "no";
        if (!vivo || !m || fichas.get(t.i) !== g) return;
        g.userData.figura = "si";
        const geo = geometria(m, t.e | 0), b = geo.boundingBox;
        const ancho = Math.max(b.max.x - b.min.x, b.max.z - b.min.z, 1e-6), alto = Math.max(b.max.y, 1e-6);
        const k = Math.min((0.8 * t.s) / ancho, (1.9 * t.s) / alto);
        const fig = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: 0xd2cabd, roughness: 0.7, metalness: 0.05, side: THREE.DoubleSide }));
        fig.scale.setScalar(k);
        fig.position.y = PEANA;
        fig.rotation.y = ((t.g | 0) * Math.PI) / 2;
        fig.castShadow = true;
        g.remove(peon);
        soltar(peon);
        g.add(fig);
        nombre.position.y = PEANA + alto * k + 0.3;
        velar(g, t);
        pedir();
      });
    }
    return g;
  }
  function resaltar() {
    fichas.forEach((g, id) => {
      const t = st && st.tk.find((x) => x.i === id);
      const m = g.userData.peana.material, p = colorPeana(g.userData.color, !!(o.dorar && t && o.puedeMover(t)), id === sel);
      m.color.setHex(p.color);
      m.emissive.setHex(p.brillo);
    });
  }
  function colocar(e) {
    const k = e.tk.map((t) => t.i + ":" + aspecto(t)).join(";");
    const rehacer = k !== claveFichas;
    claveFichas = k;
    const vistos = new Set();
    e.tk.forEach((t) => {
      vistos.add(t.i);
      let g = fichas.get(t.i);
      const p = sitio(e, t);
      if (g && rehacer && (g.userData.aspecto !== aspecto(t) || g.userData.figura === "no")) {
        const antes = g.position.clone();
        quitar(g);
        g = ficha(t);
        g.position.copy(antes);
        fichas.set(t.i, g);
        escena.add(g);
      }
      if (!g) {
        g = ficha(t);
        g.position.copy(p);
        fichas.set(t.i, g);
        escena.add(g);
      } else if (!g.userData.destino ? g.position.distanceToSquared(p) > 1e-6 : g.userData.destino.distanceToSquared(p) > 1e-6) {
        g.userData.destino = p;
        g.userData.cola = cola(e, t, g.position);
      }
    });
    fichas.forEach((g, id) => { if (!vistos.has(id)) { quitar(g); fichas.delete(id); } });
    if (sel && !vistos.has(sel)) sel = "";
    resaltar();
  }

  /* luz y niebla del escenario; sin escenario, la mesa de juego de siempre */
  function ambientar(id) {
    const a = esc.AMBIENTES.find((x) => x.id === id) || esc.AMBIENTES[0];
    escena.background.setHex(a.cielo);
    cielo.color.setHex(a.hemi[0]); cielo.groundColor.setHex(a.hemi[1]); cielo.intensity = a.hemi[2];
    sol.color.setHex(a.sol[0]); sol.intensity = a.sol[1];
    escena.fog = a.niebla ? new THREE.FogExp2(a.niebla[0], a.niebla[1]) : null;
    densa = a.niebla ? a.niebla[1] : 0;
    nublar();
  }
  /* la niebla se mide contra el encuadre: igual de espesa en un mapa de 10 casillas que en uno de 40 */
  function nublar() {
    if (!escena.fog || !st) return;
    escena.fog.density = esc.espesor(densa, esc.lejania(Math.max(st.w, st.h) / st.c, cam.aspect));
  }
  /* cuando llega un modelo del kit hay que volver a levantar el escenario; varios seguidos, de una vez */
  let llegada = 0;
  const dejarDeOir = alCargarModelo(() => {
    clearTimeout(llegada);
    llegada = setTimeout(() => { if (vivo && st && st.b3) { claveEsc = "\u0000"; escenificar(st); pedir(); } }, 120);
  });

  /* levanta el escenario hecho a mano, o lo retira si el mapa ya no lo tiene */
  function escenificar(e) {
    const k = e.b3 ? JSON.stringify(e.b3) + "|" + e.ox + "|" + e.oy + "|" + e.c : "";
    if (k === claveEsc) return;
    claveEsc = k;
    if (esce) { quitar(esce.grupo); esce = null; }
    if (suelo) suelo.visible = !e.b3;
    if (rejilla) rejilla.visible = !e.b3;
    sol.castShadow = !!e.b3;
    if (e.b3) {
      esce = construir(e.b3, e);
      escena.add(esce.grupo);
      const W = e.w / e.c, H = e.h / e.c, m = Math.max(W, H) * 0.75 + 4, sc = sol.shadow.camera;
      sol.position.set(W / 2 - m * 0.5, m * 1.3, H / 2 + m * 0.6);
      sol.target.position.set(W / 2, 0, H / 2);
      sc.left = -m; sc.right = m; sc.top = m; sc.bottom = -m; sc.near = 0.5; sc.far = m * 4; sc.updateProjectionMatrix();
      sol.shadow.mapSize.setScalar(2048); sol.shadow.bias = -0.0005; sol.shadow.normalBias = 0.03;
    } else { sol.position.set(-6, 14, 8); sol.target.position.set(0, 0, 0); }
    sol.target.updateMatrixWorld();
    ambientar(e.b3 ? e.b3.amb : "");
    claveVelo = claveTrazos = "\u0000";
    e.tk.forEach((t) => {
      const g = fichas.get(t.i);
      if (!g) return;
      if (g.userData.destino) g.userData.destino = sitio(e, t);
      else g.position.copy(sitio(e, t));
    });
  }

  function poner(e, img) {
    if (!vivo || !e) return;
    st = e;
    const k = [e.w, e.h, e.c, e.ox, e.oy, e.b3 ? "b3" : img ? img.length + ":" + img.slice(-48) : "", e.rl ? (e.rl.a | 0) + (e.rl.i ? "i" : "") : ""].join("|");
    if (k !== clave) { clave = k; claveEsc = "\u0000"; base(e, e.b3 ? "" : img); }
    escenificar(e);
    const t = e.w + "x" + e.h + "x" + e.c;
    if (t !== tam) { tam = t; medir(); encuadrar(); }
    tapar(e);
    dibujar(e);
    amurallar(e.b3 ? { wl: [] } : e);
    tabicar(e);
    colocar(e);
    conjurar(e);
    pedir();
  }
  /* Los conjuros nuevos del combate. Si llegan varios juntos salen uno detrás de otro. */
  function conjurar(e) {
    const F = window.CONJUROSFX;
    if (!F) return;
    const r = F.nuevos(e.fx, visto), pie = (id) => { const t = e.tk.find((x) => x.i === id); return t && sitio(e, t); };
    visto = r.v;
    r.L.forEach((x, i) => setTimeout(() => {
      if (!vivo) return;
      const de = pie(x.d), a = pie(x.a);
      if (de && a) { conjuros.lanzar(x, de, a, performance.now()); pedir(); }
    }, i * 700));
  }

  function apuntar(ev) {
    const r = lienzo.getBoundingClientRect();
    rayo.setFromCamera(new THREE.Vector2(((ev.clientX - r.left) / r.width) * 2 - 1, -((ev.clientY - r.top) / r.height) * 2 + 1), cam);
  }
  /* casilla bajo el rayo ya apuntado, o null si cae fuera del mapa */
  function casilla() {
    let c = esce ? casillaEn(rayo, esce.suelos) : null;
    if (!c) {
      const p = new THREE.Vector3(), toque = !esce && suelo && rayo.intersectObject(suelo)[0];
      if (toque) p.copy(toque.point);
      else if (!rayo.ray.intersectPlane(plano, p)) return null;
      c = { x: Math.floor(p.x - st.ox / st.c), y: Math.floor(p.z - st.oy / st.c) };
    }
    return c.x < 0 || c.y < 0 || c.x >= Math.ceil(st.w / st.c) || c.y >= Math.ceil(st.h / st.c) ? null : c;
  }

  /* modo edición: el botón izquierdo (o un dedo) pinta casillas; se gira con el derecho o con dos dedos */
  function botones() {
    const pinta = editando && !paseo;
    ctl.mouseButtons.LEFT = pinta ? -1 : THREE.MOUSE.ROTATE;
    ctl.mouseButtons.RIGHT = pinta ? THREE.MOUSE.ROTATE : THREE.MOUSE.PAN;
    ctl.touches.ONE = pinta ? -1 : THREE.TOUCH.ROTATE;
    lienzo.style.cursor = pinta ? "crosshair" : "";
    if (cursor && !pinta) cursor.visible = false;
  }
  function editar(on) {
    editando = !!on; pintando = false;
    botones();
    pedir();
  }
  /* «navegar» sin salir de la herramienta: fijo desde la paleta o mientras se mantiene el espacio */
  function pasear(on) { paseo = !!on; pintando = false; botones(); pedir(); }
  function tecla(ev) {
    if (!editando || ev.code !== "Space" || ev.repeat || /^(INPUT|TEXTAREA|SELECT|BUTTON)$/.test((ev.target && ev.target.tagName) || "")) return;
    ev.preventDefault();
    if (o.alPasear) o.alPasear(ev.type === "keydown");
  }
  window.addEventListener("keydown", tecla);
  window.addEventListener("keyup", tecla);
  function marcaDe(w, d, centrada) { marca.w = w || 1; marca.d = d || 1; marca.centrada = centrada !== false; if (cursor) cursor.visible = false; pedir(); }
  function marcar(c) {
    if (!cursor) {
      const g = new THREE.BufferGeometry();
      g.setAttribute("position", new THREE.Float32BufferAttribute([0, 0, 0, 1, 0, 0, 1, 0, 1, 0, 0, 1], 3));
      cursor = new THREE.LineLoop(g, new THREE.LineBasicMaterial({ color: 0xe9a65b }));
      escena.add(cursor);
    }
    const x0 = st.ox / st.c + c.x, z0 = st.oy / st.c + c.y, dx = marca.centrada ? (marca.w - 1) / 2 : 0, dz = marca.centrada ? (marca.d - 1) / 2 : 0;
    cursor.position.set(x0 - dx, h(x0 + 0.5, z0 + 0.5) + 0.04, z0 - dz);
    cursor.scale.set(marca.w, 1, marca.d);
    cursor.visible = true;
    pedir();
  }
  function pinta(ev, fase) {
    apuntar(ev);
    const c = casilla();
    if (!c) return;
    const k = c.x + "," + c.y;
    if (k === ultima) return;
    ultima = k;
    if (o.alPintar) o.alPintar(c.x, c.y, fase);
    marcar(c);
  }
  function soltarTrazo() { if (pintando && o.alSoltar) o.alSoltar(); pintando = false; }
  function mueve(ev) {
    if (!editando || !st) return;
    if (paseo) return;
    if (dedos.size > 1) soltarTrazo();
    if (pintando) pinta(ev, "mov");
    else if (ev.pointerType === "mouse" && !ev.buttons) { apuntar(ev); const c = casilla(); if (c) marcar(c); }
  }
  function suelta(ev) { dedos.delete(ev.pointerId); soltarTrazo(); }

  function tocar(ev) {
    apuntar(ev);
    const hit = rayo.intersectObjects([...fichas.values()], true)[0];
    let id = "";
    for (let x = hit && hit.object; x && !id; x = x.parent) id = x.userData.id || "";
    if (id) {
      const t = st.tk.find((x) => x.i === id), ahora = Date.now(), doble = toque.id === id && ahora - toque.t < 400;
      toque = { id: doble ? "" : id, t: ahora };
      if (doble && o.perfil) { sel = ""; resaltar(); pedir(); o.perfil(id); return; }
      if (t && o.puedeMover(t)) {
        sel = sel === id ? "" : id;
        if (sel && o.elegir) o.elegir(sel);
        resaltar(); pedir();
        return;
      }
      if (!sel) { if (t && o.noMueve) o.noMueve(t); return; }
    }
    if (!sel) return;
    const cas = casilla();
    if (!cas) return;
    const x = cas.x, y = cas.y;
    const t = st.tk.find((q) => q.i === sel), g = fichas.get(sel);
    sel = "";
    if (t && g) {
      g.userData.destino = sitio(st, { x, y, s: t.s });
      o.alMover(t, x, y);
    }
    resaltar(); pedir();
  }
  function abajo(ev) {
    dedos.add(ev.pointerId);
    if (editando && !paseo) { bajado = null; ultima = ""; pintando = !ev.button && dedos.size === 1 && !!st; if (pintando) pinta(ev, "ini"); return; }
    if (editando) { bajado = null; return; }
    bajado = ev.button ? null : { x: ev.clientX, y: ev.clientY };
  }
  function arriba(ev) {
    dedos.delete(ev.pointerId);
    if (editando) { soltarTrazo(); return; }
    const b = bajado;
    bajado = null;
    if (b && st && Math.hypot(ev.clientX - b.x, ev.clientY - b.y) < 7) tocar(ev);
  }
  lienzo.addEventListener("pointerdown", abajo);
  lienzo.addEventListener("pointerup", arriba);
  lienzo.addEventListener("pointermove", mueve);
  lienzo.addEventListener("pointercancel", suelta);

  function cerrar() {
    if (!vivo) return;
    vivo = false;
    dejarDeOir(); clearTimeout(llegada);
    window.removeEventListener("keydown", tecla);
    window.removeEventListener("keyup", tecla);
    ojo.disconnect();
    lienzo.removeEventListener("pointerdown", abajo);
    lienzo.removeEventListener("pointerup", arriba);
    lienzo.removeEventListener("pointermove", mueve);
    lienzo.removeEventListener("pointercancel", suelta);
    ctl.dispose();
    soltar(escena);
    rend.forceContextLoss();
    rend.dispose();
    lienzo.remove();
  }

  medir();
  return { poner, cerrar, editar, pasear, marca: marcaDe, encuadrar: () => { encuadrar(); pedir(); } };
}

window.V3M = { crear, leerFigura, esc, miniatura, ter };
