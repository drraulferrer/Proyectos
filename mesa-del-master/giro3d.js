/* Crónicas D&D: convierte una figura .glb con textura en una vuelta completa de fotogramas, para la tarjeta del personaje.
   Se usa una sola vez, al crear o importar la figura: la tarjeta solo pasa los fotogramas y no necesita el 3D ni el .glb. */
import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";

export const VUELTA = { n: 72, cols: 9, w: 300, h: 450 };

function escena(g) {
  const sc = new THREE.Scene();
  const fig = g.scene;
  const caja = new THREE.Box3().setFromObject(fig);
  const t = caja.getSize(new THREE.Vector3()), c = caja.getCenter(new THREE.Vector3());
  const pivote = new THREE.Group();
  fig.position.set(-c.x, -caja.min.y, -c.z);
  pivote.add(fig);
  sc.add(pivote);
  // luz de estudio: la cámara está quieta y la figura gira, así que la luz de frente ilumina todas las caras
  sc.add(new THREE.HemisphereLight(0xffffff, 0x4a4050, 2.6));
  const frente = new THREE.DirectionalLight(0xfff4e6, 2.6);
  frente.position.set(0.6, 1.4, 3);
  sc.add(frente);
  const lado = new THREE.DirectionalLight(0xffe2c0, 1.4);
  lado.position.set(3, 2.5, 1);
  sc.add(lado);
  const contra = new THREE.DirectionalLight(0x9ab4ff, 1.6);
  contra.position.set(-2, 3, -3);
  sc.add(contra);
  const { w, h } = VUELTA;
  // cabe entera con cualquier giro: lo que manda es la altura o el ancho máximo en planta
  const ancho = Math.hypot(t.x, t.z);
  const alto = Math.max(t.y, (ancho * h) / w, 1e-3);
  const cam = new THREE.PerspectiveCamera(30, w / h, alto / 50, alto * 20);
  const d = (alto / 2 / Math.tan((30 * Math.PI) / 360)) * 1.04 + ancho * 0.3;
  cam.position.set(0, t.y * 0.5 + alto * 0.06, d);
  cam.lookAt(0, t.y * 0.5, 0);
  return { sc, cam, pivote };
}

function soltar(o) {
  o.traverse((x) => {
    if (x.geometry) x.geometry.dispose();
    const m = x.material;
    if (m) (Array.isArray(m) ? m : [m]).forEach((y) => { for (const k in y) if (y[k] && y[k].isTexture) y[k].dispose(); y.dispose(); });
  });
}

/* Devuelve un Blob con la vuelta: VUELTA.n fotogramas en una rejilla de VUELTA.cols columnas, fondo transparente. */
export async function vuelta(buf) {
  const g = await new Promise((ok, ko) => new GLTFLoader().parse(buf, "", ok, ko)).catch(() => {
    throw new Error("No se ha podido leer el .glb. Si viene comprimido, descárgalo de Meshy sin compresión.");
  });
  const { n, cols, w, h } = VUELTA;
  const filas = Math.ceil(n / cols);
  const r = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
  try {
    r.setPixelRatio(1);
    r.setSize(w, h, false);
    r.outputColorSpace = THREE.SRGBColorSpace;
    r.toneMapping = THREE.ACESFilmicToneMapping;
    r.setClearColor(0x000000, 0);
    const e = escena(g);
    const hoja = document.createElement("canvas");
    hoja.width = cols * w;
    hoja.height = filas * h;
    const c = hoja.getContext("2d");
    for (let i = 0; i < n; i++) {
      e.pivote.rotation.y = (i / n) * Math.PI * 2 - 0.5;
      r.render(e.sc, e.cam);
      c.drawImage(r.domElement, (i % cols) * w, Math.floor(i / cols) * h, w, h);
      if (i % 8 === 7) await new Promise((ok) => setTimeout(ok, 0));
    }
    soltar(g.scene);
    const blob = await new Promise((ok) => hoja.toBlob(ok, "image/webp", 0.82));
    if (blob && blob.type === "image/webp") return blob;
    // Safari no guarda .webp: PNG, más pesado pero con transparencia
    return await new Promise((ok, ko) => hoja.toBlob((b) => (b ? ok(b) : ko(new Error("No se ha podido guardar la vuelta."))), "image/png"));
  } finally {
    r.dispose();
    r.forceContextLoss();
  }
}

window.GIRO3D = { vuelta, VUELTA };
