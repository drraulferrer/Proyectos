/* Portada de cronicasdnd.com: la puerta para los invitados, la tirada del d20 y las tres escenas de prueba.
   Las escenas son guiones fijos: no llaman a ningún motor de IA ni al servidor de la app. */
import { codigoDe, enlaceDe, escenaDe, ataque, cabeceraViva } from "./entrada.js?v=2";

const $ = (s) => document.querySelector(s);
const d = (n) => 1 + Math.floor(Math.random() * n);
const reduce = window.matchMedia && matchMedia("(prefers-reduced-motion:reduce)").matches;

/* ---- puerta de los invitados ---- */
$("#invitado").addEventListener("submit", (e) => {
  e.preventDefault();
  const c = codigoDe($("#codigo").value);
  if (!c) { $("#codigo-msg").textContent = "Eso no es un enlace de una mesa de Crónicas. El código tiene 12 letras y cifras."; return; }
  $("#codigo-msg").textContent = "";
  location.href = enlaceDe(c);
});

/* ---- cabecera en movimiento: la foto es el fondo; el vídeo se pide aparte y se enseña cuando ya se está moviendo ---- */
{
  const v = $("#portada-vivo");
  const ahorro = !!(navigator.connection && navigator.connection.saveData);
  const puede = !!(v && v.canPlayType && v.canPlayType('video/mp4; codecs="avc1.640028"'));
  if (cabeceraViva({ reduce, ahorro, puede })) {
    // si el navegador no deja reproducir sin que la persona toque nada, se queda la foto
    const anda = () => { const p = v.play(); if (p && p.catch) p.catch((e) => { if (e && e.name === "NotAllowedError") v.hidden = true; }); };
    v.addEventListener("playing", () => v.classList.add("va"), { once: true });
    v.addEventListener("error", () => { v.hidden = true; });
    v.muted = true;
    v.src = v.dataset.src;
    v.hidden = false;
    // fuera de la vista no gasta batería
    if ("IntersectionObserver" in window) new IntersectionObserver((e) => { if (e[0].isIntersecting) anda(); else v.pause(); }).observe(v);
    else anda();
  }
}

/* ---- dados 3D (los de la app); si no se pueden dibujar, el resultado sale igual en el texto ---- */
let dados = null;
function cargaDados() {
  if (!dados) dados = import("../dados3d.js?v=2").then(() => window.D3D || null, () => null);
  return dados;
}
function tira20(fin) {
  const v = d(20);
  cargaDados().then((D) => {
    const ok = !reduce && D && D.lanzar([{ s: 20, v, c: v === 20 ? "crit" : v === 1 ? "fumble" : "" }], { fin: () => fin(v), espera: 1400 });
    if (!ok) fin(v);
  });
}

/* ---- tirada que elige la escena ---- */
const NOMBRE = { mapa: "el mapa con niebla", combate: "un combate contra un goblin", movil: "la ficha en el móvil" };
let actual = "";
function abre(k, enfoca) {
  actual = k;
  $("#pestanas").hidden = false;
  document.querySelectorAll("[data-escena]").forEach((b) => b.setAttribute("aria-selected", String(b.dataset.escena === k)));
  ["mapa", "combate", "movil"].forEach((x) => { $("#esc-" + x).hidden = x !== k; });
  if (k === "mapa") nieblaPrepara();
  if (k === "combate" && !CB.empezado) cbEmpieza();
  if (k === "movil") movilEmpieza();
  if (enfoca) $("#esc-" + k).scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "nearest" });
}
$("#tirar").addEventListener("click", function () {
  this.disabled = true;
  $("#resultado").textContent = "Rodando…";
  tira20((v) => {
    this.disabled = false;
    this.textContent = "Tirar otra vez";
    const k = escenaDe(v);
    const b = document.createElement("b");
    b.textContent = String(v);
    $("#resultado").replaceChildren(b, "Te toca " + NOMBRE[k] + ".");
    abre(k, true);
  });
});
$("#pestanas").addEventListener("click", (e) => { const b = e.target.closest("[data-escena]"); if (b) abre(b.dataset.escena, false); });
$("#pestanas").addEventListener("keydown", (e) => {
  if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
  const L = ["mapa", "combate", "movil"], i = (L.indexOf(actual) + (e.key === "ArrowRight" ? 1 : 2)) % 3;
  abre(L[i], false);
  document.querySelector('[data-escena="' + L[i] + '"]').focus();
});

/* ---- escena 1: la niebla ---- */
const N = { lista: false, pinta: false, ultimo: 0 };
function nieblaPrepara() {
  const cv = $("#niebla"), caja = $("#mapa").getBoundingClientRect();
  if (N.lista && cv.width === Math.round(caja.width)) return;
  cv.width = Math.round(caja.width); cv.height = Math.round(caja.height);
  nieblaCubre();
  N.lista = true;
}
function nieblaCubre() {
  const cv = $("#niebla"), g = cv.getContext("2d");
  g.globalCompositeOperation = "source-over";
  const gr = g.createRadialGradient(cv.width / 2, cv.height / 2, 10, cv.width / 2, cv.height / 2, cv.width * 0.7);
  gr.addColorStop(0, "rgba(28,24,36,.96)"); gr.addColorStop(1, "rgba(10,8,14,.99)");
  g.fillStyle = gr; g.fillRect(0, 0, cv.width, cv.height);
  $("#mapa-pc").textContent = "";
}
function nieblaBorra(e) {
  const cv = $("#niebla"), r = cv.getBoundingClientRect(), g = cv.getContext("2d");
  const x = (e.clientX - r.left) * (cv.width / r.width), y = (e.clientY - r.top) * (cv.height / r.height), rad = Math.max(34, cv.width * 0.07);
  g.globalCompositeOperation = "destination-out";
  const gr = g.createRadialGradient(x, y, rad * 0.3, x, y, rad);
  gr.addColorStop(0, "rgba(0,0,0,1)"); gr.addColorStop(1, "rgba(0,0,0,0)");
  g.fillStyle = gr; g.beginPath(); g.arc(x, y, rad, 0, Math.PI * 2); g.fill();
  if (Date.now() - N.ultimo > 400) { N.ultimo = Date.now(); nieblaCuenta(); }
}
function nieblaCuenta() {
  const cv = $("#niebla"), px = cv.getContext("2d").getImageData(0, 0, cv.width, cv.height).data;
  let claro = 0, n = 0;
  for (let i = 3; i < px.length; i += 4 * 37) { n++; if (px[i] < 60) claro++; }
  const pc = Math.round((claro / n) * 100);
  $("#mapa-pc").textContent = pc >= 60 ? "Ya veis casi toda Oreval. En la app, el máster lo hace sala a sala con un toque." : pc > 3 ? "Descubierto: " + pc + " %." : "";
}
$("#mapa").addEventListener("pointerdown", (e) => { N.pinta = true; $("#mapa").setPointerCapture(e.pointerId); nieblaBorra(e); });
$("#mapa").addEventListener("pointermove", (e) => { if (N.pinta || e.pointerType === "mouse") nieblaBorra(e); });
$("#mapa").addEventListener("pointerup", () => { N.pinta = false; nieblaCuenta(); });
$("#mapa").addEventListener("pointercancel", () => { N.pinta = false; });
$("#mapa-otra").addEventListener("click", nieblaCubre);
window.addEventListener("resize", () => { if (actual === "mapa") { N.lista = false; nieblaPrepara(); } });

/* ---- escena 2: el combate ---- */
const CB = { empezado: false, z: 18, zMax: 18, g: 10, gMax: 10, esp: 2, fin: false };
function cbPg() {
  const pon = (id, v, m) => { const i = $("#" + id + "-pg-b"); i.style.width = Math.max(0, (v / m) * 100) + "%"; i.classList.toggle("bajo", v / m <= 0.34); $("#" + id + "-pg").textContent = Math.max(0, v) + " de " + m + " PG"; };
  pon("zyra", CB.z, CB.zMax); pon("gob", CB.g, CB.gMax);
}
function cbLog(t, cls) { const li = document.createElement("li"); li.textContent = t; if (cls) li.className = cls; $("#cb-log").append(li); }
function cbBotones(L) {
  const box = $("#cb-acciones"); box.textContent = "";
  L.forEach(([t, fn, fino]) => { const b = document.createElement("button"); b.type = "button"; b.textContent = t; if (fino) b.className = "fino"; b.onclick = () => { box.querySelectorAll("button").forEach((x) => { x.disabled = true; }); fn(); }; box.append(b); });
}
function cbEmpieza() {
  Object.assign(CB, { empezado: true, z: 18, g: 10, esp: 2, fin: false });
  $("#cb-log").textContent = "";
  cbPg();
  cbLog("Un goblin guerrero sale de entre los árboles con la cimitarra en alto. Tira iniciativa: empieza Zyra.");
  cbTurno();
}
function cbTurno() { cbBotones([["Lanzar Rayo de fuego", cbAtaca]]); }
function cbAtaca() {
  tira20((v) => {
    const a = ataque(v, 5, 15);
    if (!a.acierta) { cbLog("Rayo de fuego: " + v + " + 5 = " + a.total + " contra CA 15. Falla.", "no"); setTimeout(cbGoblin, 700); return; }
    const dm = d(10) + (a.critico ? d(10) : 0);
    CB.g -= dm; cbPg();
    cbLog("Rayo de fuego: " + v + " + 5 = " + a.total + (a.critico ? ". ¡Crítico!" : ". Acierta.") + " " + dm + " de daño de fuego.", "si");
    if (CB.g <= 0) { cbLog("El goblin cae entre humo y hojas quemadas. Victoria."); cbFin(); return; }
    setTimeout(cbGoblin, 700);
  });
}
function cbGoblin() {
  const v = d(20), a = ataque(v, 4, 12);
  if (!a.acierta) { cbLog("El goblin ataca: " + v + " + 4 = " + a.total + " contra CA 12. Falla.", "si"); cbTurno(); return; }
  const golpe = () => { const dm = d(6) + 2 + (a.critico ? d(6) : 0); CB.z -= dm; cbPg(); cbLog("La cimitarra te alcanza: " + dm + " de daño.", "no"); if (CB.z <= 0) { cbLog("Zyra cae inconsciente. El grupo tendrá que rescatarla."); cbFin(); } else cbTurno(); };
  // Escudo sube la CA a 17: solo sirve si el golpe no llega a 17 y no es crítico
  if (CB.esp > 0 && !a.critico && a.total < 17) {
    cbLog("El goblin ataca: " + v + " + 4 = " + a.total + ". Te daría. Puedes reaccionar.");
    cbBotones([["Lanzar Escudo (reacción)", () => { CB.esp--; cbLog("Escudo: tu CA sube a 17 y la cimitarra rebota. " + (CB.esp === 1 ? "Te queda 1 espacio" : CB.esp ? "Te quedan " + CB.esp + " espacios" : "Ya no te quedan espacios") + " de nivel 1.", "si"); cbTurno(); }], ["Recibir el golpe", golpe, true]]);
    return;
  }
  cbLog("El goblin ataca: " + v + " + 4 = " + a.total + (a.critico ? ". ¡Crítico!" : "."));
  golpe();
}
function cbFin() { CB.fin = true; cbBotones([["Volver a empezar", cbEmpieza, true]]); }

/* ---- escena 3: el móvil ---- */
const MV = { pg: 11, max: 18, esp: 3, poc: 2, nota: false };
function movilPinta() {
  $("#tel-pg").textContent = MV.pg + " de " + MV.max;
  const b = $("#tel-pg-b"); b.style.width = (MV.pg / MV.max) * 100 + "%"; b.classList.toggle("bajo", MV.pg / MV.max <= 0.34);
  $("#tel-esp").textContent = "●".repeat(MV.esp) + "○".repeat(4 - MV.esp);
  $("#tel-poc-n").textContent = "×" + MV.poc;
  $("#tel-escudo").disabled = MV.esp < 1; $("#tel-escudo").textContent = MV.esp ? "Lanzar con un espacio de nivel 1" : "Sin espacios de nivel 1";
  $("#tel-pocion").disabled = MV.poc < 1; $("#tel-pocion").textContent = MV.poc ? "Usar 1" : "Agotado";
}
function movilNota() { if (MV.nota) return; MV.nota = true; setTimeout(() => { $("#tel-nota").hidden = false; }, 1600); }
function movilEmpieza() { movilPinta(); setTimeout(movilNota, 4000); }
$("#tel-escudo").addEventListener("click", () => {
  if (MV.esp < 1) return; MV.esp--; movilPinta();
  $("#tel-chat").textContent = "Chat: ✨ Zyra lanza Escudo con un espacio de nivel 1. " + (MV.esp ? "Le quedan " + MV.esp + "." : "Ya no le quedan.");
  movilNota();
});
$("#tel-pocion").addEventListener("click", () => {
  if (MV.poc < 1) return; const c = d(4) + d(4) + 2; MV.poc--; MV.pg = Math.min(MV.max, MV.pg + c); movilPinta();
  $("#tel-chat").textContent = "Chat: 🎒 Zyra gasta 1 Poción de curación y recupera " + c + " PG.";
  movilNota();
});
movilPinta();
