/* Crónicas D&D: el conjuro sobre el tablero 3D. Va de quien lo lanza a quien lo recibe, dura menos de dos segundos y se
   retira solo. Con «reducir movimiento» activado en el sistema, solo se marca un instante a quien lo recibe. */
import * as THREE from "three";

const COLOR = { vida: 0x8ff0a4, fuego: 0xff8a3c, frio: 0x9fe4ff, trueno: 0xb9c8ff, acido: 0xb6e34a, veneno: 0x7fcf5a, luz: 0xffe9a8, sombra: 0x9a7bd6, mente: 0xf09ad8, magia: 0xc7a6ff };
const VUELO = 520, FIN = 900, QUIETO = 900, MOTAS = 18;
const suave = (p) => 1 - (1 - p) * (1 - p);

function material(color, opacity = 1) {
  return new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
}
function anillo(color) {
  const m = new THREE.Mesh(new THREE.RingGeometry(0.8, 1, 40), material(color));
  m.rotation.x = -Math.PI / 2;
  return m;
}
function motas(color) {
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(MOTAS * 3), 3));
  return new THREE.Points(geo, new THREE.PointsMaterial({ color, size: 0.12, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
}
function bola(color) {
  const g = new THREE.Group();
  [0.16, 0.12, 0.09, 0.06].forEach((r, i) => g.add(new THREE.Mesh(new THREE.SphereGeometry(r, 14, 10), material(color, 1 - i * 0.22))));
  return g;
}
function haz(color, de, a) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1, 10, 1, true), material(color));
  const v = new THREE.Vector3().subVectors(a, de);
  m.scale.y = Math.max(0.01, v.length());
  m.position.copy(de).addScaledVector(v, 0.5);
  m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), v.normalize());
  return m;
}

export function crearConjuros(escena, soltar) {
  let vivos = [];
  const calma = () => !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);

  function impacto(g, color, radio, a) {
    const aro = anillo(color), chispa = motas(color);
    aro.position.set(a.x, a.y + 0.08, a.z);
    chispa.position.copy(a);
    g.add(aro, chispa);
    const pos = chispa.geometry.attributes.position;
    return (p) => {
      const q = suave(p);
      aro.scale.setScalar(0.2 + radio * q);
      aro.material.opacity = 1 - p;
      chispa.material.opacity = 1 - p;
      for (let i = 0; i < MOTAS; i++) {
        const w = i * 2.4, r = radio * q * (0.5 + (i % 4) * 0.16);
        pos.setXYZ(i, Math.cos(w) * r, 0.5 + q * (0.3 + (i % 5) * 0.2), Math.sin(w) * r);
      }
      pos.needsUpdate = true;
    };
  }
  function curacion(g, color, a) {
    const luces = motas(color), aro = anillo(color);
    luces.position.copy(a);
    aro.position.set(a.x, a.y + 0.08, a.z);
    aro.scale.setScalar(0.6);
    g.add(luces, aro);
    const pos = luces.geometry.attributes.position;
    return (p) => {
      const o = p < 0.7 ? 1 : (1 - p) / 0.3;
      luces.material.opacity = aro.material.opacity = o;
      for (let i = 0; i < MOTAS; i++) pos.setXYZ(i, Math.cos(i * 2.4 + p * 3) * 0.42, ((p * 1.6 + i / MOTAS) % 1) * 1.6, Math.sin(i * 2.4 + p * 3) * 0.42);
      pos.needsUpdate = true;
    };
  }
  function cupula(g, color, a) {
    const m = new THREE.Mesh(new THREE.SphereGeometry(1, 28, 14, 0, Math.PI * 2, 0, Math.PI / 2), material(color, 0.35));
    m.position.copy(a);
    g.add(m);
    return (p) => { m.scale.setScalar(0.2 + 2.3 * suave(p)); m.material.opacity = 0.35 * (1 - p); };
  }

  /* e viene de conjuros-fx.js; de y a son los pies de cada figura. */
  function lanzar(e, de, a, ahora) {
    const g = new THREE.Group(), color = COLOR[e.c] || COLOR.magia;
    escena.add(g);
    if (calma()) {
      const aro = anillo(color);
      aro.position.set(a.x, a.y + 0.08, a.z);
      g.add(aro);
      vivos.push({ g, t0: ahora, dur: QUIETO, paso() {} });
      return;
    }
    if (e.f === "cura") { vivos.push({ g, t0: ahora, dur: 1500, paso: curacion(g, color, a) }); return; }
    const alto = (p) => new THREE.Vector3(p.x, p.y + 0.6, p.z), ini = alto(de), fin = alto(a);
    if (e.no) { fin.add(new THREE.Vector3().subVectors(fin, ini).setY(0).normalize().multiplyScalar(1.2)); fin.y = a.y + 0.05; }
    const vuelo = e.f === "rayo" ? haz(color, ini, fin) : bola(color);
    g.add(vuelo);
    let golpe = null, bulto = null;
    vivos.push({ g, t0: ahora, dur: VUELO + (e.no ? 150 : FIN), paso(p, ms) {
      const v = Math.min(1, ms / VUELO);
      if (e.f === "rayo") vuelo.material.opacity = Math.max(0, 1 - ms / (VUELO * 1.4));
      else {
        vuelo.visible = v < 1;
        vuelo.children.forEach((x, i) => { const q = Math.max(0, v - i * 0.05); x.position.lerpVectors(ini, fin, q); x.position.y += Math.sin(q * Math.PI) * 0.5; });
      }
      const ya = ms - (e.f === "rayo" ? 120 : VUELO);
      if (e.no || ya < 0) return;
      if (!golpe) { golpe = impacto(g, color, e.f === "area" ? 2.4 : 0.9, a); if (e.f === "area") bulto = cupula(g, color, a); }
      const q = Math.min(1, ya / FIN);
      golpe(q);
      if (bulto) bulto(q);
    } });
  }
  /* Avanza lo que haya en marcha y dice si queda algo. */
  function paso(ahora) {
    vivos = vivos.filter((x) => {
      const ms = ahora - x.t0;
      if (ms >= x.dur) { escena.remove(x.g); soltar(x.g); return false; }
      x.paso(ms / x.dur, ms);
      return true;
    });
    return vivos.length > 0;
  }
  return { lanzar, paso };
}
