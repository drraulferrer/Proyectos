/* Escenario 3D hecho a mano. Aquí va el dato y sus operaciones, sin three.js: se prueba en Node.
   El dibujo está en escenario3d.js.
   Formato (v2): { v:2, w, h, f, l, a, p, r, o, amb, base }
     f, l, a, p, r: una fila de texto por fila del mapa y una letra por casilla
       f suelo · l altura (0-c, en pasos de un cuarto de casilla) · a agua («.» o la altura de su superficie)
       p pieza de construcción de una casilla · r giro de esa pieza (0-3)
     o: objetos sueltos, cada uno [id, x, y, giro], con la casilla de su esquina superior izquierda
     amb: ambiente de luz y niebla · base: remate del borde del mapa
   El formato v1 (alturas 0-6 de media casilla, sin agua ni objetos) se convierte al leerlo. */

export const MAX_LADO = 80;
export const MAX_NIVEL = 12;
export const PASO = 0.25; // casillas de alto por nivel
export const MAX_OBJETOS = 400;
export const VACIO = " ";
export const SIN_PIEZA = ".";
export const SIN_AGUA = ".";
const NIVELES = "0123456789abc";

export const SUELOS = [
  { id: "s", nombre: "Losas", color: 0x8a8594 },
  { id: "c", nombre: "Roca", color: 0x5d5763 },
  { id: "d", nombre: "Tierra", color: 0x7a5f44 },
  { id: "g", nombre: "Hierba", color: 0x5f8a4a },
  { id: "w", nombre: "Madera", color: 0x9a7448 },
  { id: "a", nombre: "Arena", color: 0xcdb685 },
  { id: "n", nombre: "Nieve", color: 0xe6ebf0 },
  { id: "u", nombre: "Agua", color: 0x3f7fb0 },
  { id: "v", nombre: "Lava", color: 0xe0562a },
  { id: VACIO, nombre: "Vacío", color: 0x000000 },
];
/* «une»: grupo de piezas que se enlazan entre sí al tocarse (esquinas y cruces salen solos). */
export const PIEZAS = [
  { id: "w", nombre: "Muro", une: "m" },
  { id: "d", nombre: "Puerta", une: "m" },
  { id: "o", nombre: "Arco", une: "m" },
  { id: "v", nombre: "Ventana", une: "m" },
  { id: "g", nombre: "Reja", une: "m" },
  { id: "q", nombre: "Muro roto", une: "m" },
  { id: "c", nombre: "Medio muro", une: "c" },
  { id: "h", nombre: "Verja", une: "h" },
  { id: "j", nombre: "Portón de verja", une: "h" },
  { id: "p", nombre: "Pilar" },
  { id: "s", nombre: "Escalera" },
  { id: "t", nombre: "Árbol" },
  { id: "i", nombre: "Pino" },
  { id: "b", nombre: "Arbusto" },
  { id: "r", nombre: "Roca" },
  { id: "a", nombre: "Antorcha" },
  { id: "m", nombre: "Mesa" },
  { id: "l", nombre: "Barril" },
  { id: "x", nombre: "Caja" },
  { id: "e", nombre: "Estatua" },
];
/* Objetos sueltos: w × d casillas con giro 0. «pared»: va colgado, comparte casilla con un muro. */
export const OBJETOS = [
  { id: "mesa_larga", nombre: "Mesa larga", cat: "Muebles", w: 1, d: 2 },
  { id: "mesa", nombre: "Mesa", cat: "Muebles", w: 1, d: 1 },
  { id: "mesita", nombre: "Mesita", cat: "Muebles", w: 1, d: 1 },
  { id: "silla", nombre: "Silla", cat: "Muebles", w: 1, d: 1 },
  { id: "taburete", nombre: "Taburete", cat: "Muebles", w: 1, d: 1 },
  { id: "cama", nombre: "Cama", cat: "Muebles", w: 1, d: 2 },
  { id: "catre", nombre: "Catre", cat: "Muebles", w: 1, d: 2 },
  { id: "barril", nombre: "Barril grande", cat: "Almacén", w: 1, d: 1 },
  { id: "barriles", nombre: "Barriles apilados", cat: "Almacén", w: 1, d: 1 },
  { id: "tonel", nombre: "Tonel", cat: "Almacén", w: 1, d: 1 },
  { id: "caja", nombre: "Caja grande", cat: "Almacén", w: 1, d: 1 },
  { id: "cajones", nombre: "Cajones", cat: "Almacén", w: 1, d: 1 },
  { id: "cajas", nombre: "Pila de cajas", cat: "Almacén", w: 2, d: 2 },
  { id: "cofre", nombre: "Cofre", cat: "Tesoro", w: 1, d: 1 },
  { id: "cofre_oro", nombre: "Cofre con oro", cat: "Tesoro", w: 1, d: 1 },
  { id: "baul", nombre: "Baúl", cat: "Tesoro", w: 1, d: 1 },
  { id: "monedas", nombre: "Montón de monedas", cat: "Tesoro", w: 1, d: 1 },
  { id: "pilar", nombre: "Pilar", cat: "Piedra", w: 1, d: 1 },
  { id: "pilar_adornado", nombre: "Pilar adornado", cat: "Piedra", w: 1, d: 1 },
  { id: "columna", nombre: "Columna baja", cat: "Piedra", w: 1, d: 1 },
  { id: "escombros", nombre: "Derrumbe", cat: "Piedra", w: 3, d: 1 },
  { id: "escombro", nombre: "Escombros", cat: "Piedra", w: 2, d: 1 },
  { id: "pinchos", nombre: "Trampa de pinchos", cat: "Piedra", w: 1, d: 1 },
  { id: "velas", nombre: "Velas", cat: "Luz y pared", w: 1, d: 1 },
  { id: "antorcha_pared", nombre: "Antorcha de pared", cat: "Luz y pared", w: 1, d: 1, pared: true },
  { id: "estandarte_rojo", nombre: "Estandarte rojo", cat: "Luz y pared", w: 1, d: 1, pared: true },
  { id: "estandarte_azul", nombre: "Estandarte azul", cat: "Luz y pared", w: 1, d: 1, pared: true },
  { id: "estanteria", nombre: "Estantería", cat: "Luz y pared", w: 1, d: 1, pared: true },
  { id: "panoplia", nombre: "Espada y escudo", cat: "Luz y pared", w: 1, d: 1, pared: true },
  { id: "farol", nombre: "Farol", cat: "Luz y pared", w: 1, d: 1 },
  { id: "farola", nombre: "Farola", cat: "Luz y pared", w: 1, d: 1 },
  { id: "arbol", nombre: "Árbol", cat: "Naturaleza", w: 1, d: 1 },
  { id: "abeto", nombre: "Abeto", cat: "Naturaleza", w: 1, d: 1 },
  { id: "arbol_seco", nombre: "Árbol seco grande", cat: "Naturaleza", w: 1, d: 1 },
  { id: "arbol_seco_2", nombre: "Árbol seco", cat: "Naturaleza", w: 1, d: 1 },
  { id: "tocon", nombre: "Tocón", cat: "Naturaleza", w: 1, d: 1 },
  { id: "pena", nombre: "Peña", cat: "Naturaleza", w: 1, d: 1 },
  { id: "pozo", nombre: "Pozo", cat: "Naturaleza", w: 1, d: 1 },
  { id: "calabaza", nombre: "Calabaza", cat: "Naturaleza", w: 1, d: 1 },
  { id: "banco", nombre: "Banco", cat: "Muebles", w: 1, d: 1 },
  { id: "tumba", nombre: "Tumba", cat: "Cementerio", w: 1, d: 1 },
  { id: "tumba_2", nombre: "Tumba con cruz", cat: "Cementerio", w: 1, d: 1 },
  { id: "lapida", nombre: "Lápida", cat: "Cementerio", w: 1, d: 1 },
  { id: "cruz", nombre: "Cruz de madera", cat: "Cementerio", w: 1, d: 1 },
  { id: "ataud", nombre: "Ataúd", cat: "Cementerio", w: 1, d: 2 },
  { id: "cripta", nombre: "Cripta", cat: "Cementerio", w: 2, d: 3 },
  { id: "calavera", nombre: "Calavera", cat: "Cementerio", w: 1, d: 1 },
  { id: "calavera_vela", nombre: "Calavera con vela", cat: "Cementerio", w: 1, d: 1 },
  { id: "hueso", nombre: "Hueso", cat: "Cementerio", w: 1, d: 1 },
  { id: "poste_calavera", nombre: "Poste con calavera", cat: "Cementerio", w: 1, d: 1 },
];
/* A qué distancia del centro se coloca la cámara para que quepa un mapa de «lado» casillas:
   en un teléfono en vertical hay que alejarse más. */
export function lejania(lado, aspecto) { return lado * Math.min(3, Math.max(1, 1.35 / (aspecto || 1))); }
/* La densidad de un ambiente está pensada para una cámara a NIEBLA_LEJOS casillas. Más lejos se rebaja
   en proporción, o un mapa grande quedaría tapado entero. */
export const NIEBLA_LEJOS = 12;
export function espesor(densidad, lejos) { return densidad * Math.min(1, NIEBLA_LEJOS / Math.max(1, lejos)); }
/* Ambientes: cielo, luz de ambiente [cielo, suelo, fuerza], sol [color, fuerza] y niebla [color, densidad]. */
export const AMBIENTES = [
  { id: "", nombre: "Mesa de juego", cielo: 0x0b090f, hemi: [0xffffff, 0x3a3048, 1.3], sol: [0xffffff, 1.5], niebla: null },
  { id: "dia", nombre: "Día despejado", cielo: 0x8fc1e8, hemi: [0xdfeeff, 0x6b6250, 1.5], sol: [0xfff4dc, 2.1], niebla: null },
  { id: "nublado", nombre: "Nublado", cielo: 0x9aa3ad, hemi: [0xe6ebf0, 0x5a5a5e, 1.7], sol: [0xffffff, 0.6], niebla: null },
  { id: "atardecer", nombre: "Atardecer", cielo: 0xd98a54, hemi: [0xffc48a, 0x4a3542, 1.1], sol: [0xff9a4a, 2.0], niebla: null },
  { id: "luna", nombre: "Luz de luna", cielo: 0x0c1428, hemi: [0x6f8fd0, 0x10121c, 0.9], sol: [0x9db8ff, 0.7], niebla: null },
  { id: "antorchas", nombre: "Solo antorchas", cielo: 0x050406, hemi: [0x554a40, 0x0a0808, 0.35], sol: [0xffffff, 0.08], niebla: [0x050406, 0.05] },
  { id: "interior", nombre: "Sala techada", cielo: 0x14110f, hemi: [0xb09a80, 0x18120e, 0.7], sol: [0xffd9a8, 1.1], niebla: null },
  { id: "bruma", nombre: "Bruma fría", cielo: 0xaab4bd, hemi: [0xdfe6ee, 0x666a70, 1.4], sol: [0xffffff, 0.6], niebla: [0xaab4bd, 0.035] },
  { id: "pantano", nombre: "Niebla de pantano", cielo: 0x1b2a1e, hemi: [0x7fa07a, 0x141a12, 0.8], sol: [0xa8d49a, 0.5], niebla: [0x2a3c2b, 0.05] },
  { id: "terror", nombre: "Calina roja", cielo: 0x1c0607, hemi: [0xa04848, 0x120405, 0.8], sol: [0xff5a4a, 0.8], niebla: [0x3a0a0c, 0.045] },
  { id: "ventisca", nombre: "Ventisca", cielo: 0xdfe6ee, hemi: [0xffffff, 0x9aa6b4, 1.6], sol: [0xffffff, 0.5], niebla: [0xdfe6ee, 0.07] },
  { id: "ceniza", nombre: "Ceniza", cielo: 0x4a4038, hemi: [0xb8a48e, 0x2a221c, 1.0], sol: [0xffb070, 0.8], niebla: [0x5a4c40, 0.05] },
];
export const BASES = [
  { id: "", nombre: "Sin base" },
  { id: "roca", nombre: "Corte de roca" },
  { id: "marco", nombre: "Marco de madera" },
  { id: "isla", nombre: "Isla flotante" },
];

const LETRAS_SUELO = SUELOS.map((s) => s.id).join("");
const LETRAS_PIEZA = SIN_PIEZA + PIEZAS.map((p) => p.id).join("");
const CAPAS = [["f", LETRAS_SUELO, VACIO], ["l", NIVELES, "0"], ["a", SIN_AGUA + NIVELES, SIN_AGUA], ["p", LETRAS_PIEZA, SIN_PIEZA], ["r", "0123", "0"]];
const PIEZA = new Map(PIEZAS.map((p) => [p.id, p]));
const OBJETO = new Map(OBJETOS.map((o) => [o.id, o]));
const vale = (lista, id) => lista.some((x) => x.id === id);

const fila = (letra, n) => new Array(n + 1).join(letra);
const cabe = (cols, filas) => Number.isInteger(cols) && Number.isInteger(filas) && cols >= 1 && filas >= 1 && cols <= MAX_LADO && filas <= MAX_LADO;
const nivel = (c) => Math.max(0, NIVELES.indexOf(c));
const topa = (n) => Math.max(0, Math.min(MAX_NIVEL, Math.round(n)));

/* Escenario nuevo con un suelo de base. «muros» son las casillas marcadas en el plano: {"x,y":"w"|"c"}. */
export function nuevo(cols, filas, base, muros) {
  if (!cabe(cols, filas)) return null;
  const suelo = LETRAS_SUELO.includes(base) ? base : "s";
  const b = { v: 2, w: cols, h: filas, f: [], l: [], a: [], p: [], r: [], o: [], amb: "", base: "" };
  for (let y = 0; y < filas; y++) {
    let p = "";
    for (let x = 0; x < cols; x++) { const m = muros && muros[x + "," + y]; p += m === "w" || m === "c" ? m : SIN_PIEZA; }
    b.f.push(fila(suelo, cols)); b.l.push(fila("0", cols)); b.a.push(fila(SIN_AGUA, cols)); b.p.push(p); b.r.push(fila("0", cols));
  }
  return b;
}

/* Pasa un escenario v1 a v2: las alturas valían media casilla y ahora un cuarto. */
export function migrar(b) {
  if (!b || typeof b !== "object" || b.v === 2) return b;
  const l = (Array.isArray(b.l) ? b.l : []).map((s) => String(s).replace(/[0-6]/g, (d) => NIVELES.charAt(+d * 2)));
  return { ...b, v: 2, l, a: [], o: [], amb: "", base: "" };
}

export function huella(o) {
  const d = OBJETO.get(o[0]);
  if (!d) return null;
  const gira = o[3] % 2 === 1;
  return { x: o[1], y: o[2], w: gira ? d.d : d.w, d: gira ? d.w : d.d };
}
const dentro = (h, cols, filas) => !!h && h.x >= 0 && h.y >= 0 && h.x + h.w <= cols && h.y + h.d <= filas;

/* Copia saneada y ajustada al tamaño del mapa (recorta o rellena con vacío). null si no vale. */
export function limpio(b0, cols, filas) {
  if (!b0 || typeof b0 !== "object" || !cabe(cols, filas)) return null;
  const b = migrar(b0), o = { v: 2, w: cols, h: filas };
  for (const [k, letras, relleno] of CAPAS) {
    const origen = Array.isArray(b[k]) ? b[k] : [];
    o[k] = [];
    for (let y = 0; y < filas; y++) {
      const s = typeof origen[y] === "string" ? origen[y] : "";
      let t = "";
      for (let x = 0; x < cols; x++) { const c = s.charAt(x); t += c && letras.includes(c) ? c : relleno; }
      o[k].push(t);
    }
  }
  o.o = [];
  for (const x of Array.isArray(b.o) ? b.o : []) {
    if (o.o.length >= MAX_OBJETOS) break;
    if (!Array.isArray(x) || !OBJETO.has(x[0]) || !Number.isInteger(x[1]) || !Number.isInteger(x[2])) continue;
    const n = [x[0], x[1], x[2], (x[3] | 0) & 3];
    if (dentro(huella(n), cols, filas)) o.o.push(n);
  }
  o.amb = vale(AMBIENTES, b.amb) ? b.amb : "";
  o.base = vale(BASES, b.base) ? b.base : "";
  return o;
}

export function celda(b, x, y) {
  if (!b || x < 0 || y < 0 || x >= b.w || y >= b.h || x !== Math.floor(x) || y !== Math.floor(y)) return null;
  const a = b.a[y].charAt(x);
  return { f: b.f[y].charAt(x), l: nivel(b.l[y].charAt(x)), a: a === SIN_AGUA ? -1 : nivel(a), p: b.p[y].charAt(x), r: +b.r[y].charAt(x) };
}

/* Altura del suelo de una casilla, en casillas. */
export function alto(b, x, y) {
  const c = celda(b, Math.floor(x), Math.floor(y));
  return c && c.f !== VACIO ? c.l * PASO : 0;
}

/* Lo más alto del escenario, piezas incluidas: hasta ahí tiene que llegar la niebla. */
export function techo(b) {
  let n = 0;
  for (const s of b.l) for (const c of s) n = Math.max(n, nivel(c));
  return n * PASO + 2.5;
}

/* Casillas que cubre un pincel de lado n (1, 3 o 5; el de 5 es redondo) centrado en x, y. */
export function pincel(b, x, y, n) {
  const r = n >= 5 ? 2 : n >= 3 ? 1 : 0, L = [];
  for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) {
    if (r === 2 && Math.abs(i) + Math.abs(j) > 3) continue;
    if (x + i >= 0 && y + j >= 0 && x + i < b.w && y + j < b.h) L.push([x + i, y + j]);
  }
  return L;
}

const cambia = (filas, y, x, letra) => filas.map((s, i) => (i === y ? s.slice(0, x) + letra + s.slice(x + 1) : s));
const pon = (b, k, x, y, letra) => (b[k][y].charAt(x) === letra ? b : { ...b, [k]: cambia(b[k], y, x, letra) });

/* Aplica una herramienta a una casilla y devuelve un escenario nuevo (o el mismo si no cambia nada).
   suelo{v} · sube · baja · aplana{n} · suaviza · inunda{n?} · talla · seca · pieza{v} · gira · quita
   «ref» es el escenario de antes del trazo: suavizar mira ahí a los vecinos para no arrastrar el cambio. */
export function pintar(b, x, y, op, ref) {
  const c = celda(b, x, y);
  if (!c || !op) return b;
  if (op.t === "suelo") {
    if (!LETRAS_SUELO.includes(op.v) || op.v === c.f) return b;
    if (op.v !== VACIO) return pon(b, "f", x, y, op.v);
    return { ...b, f: cambia(b.f, y, x, VACIO), l: cambia(b.l, y, x, "0"), a: cambia(b.a, y, x, SIN_AGUA), p: cambia(b.p, y, x, SIN_PIEZA), r: cambia(b.r, y, x, "0") };
  }
  if (c.f === VACIO) return b; // sobre el vacío no se levanta ni se coloca nada
  if (op.t === "sube" || op.t === "baja") return pon(b, "l", x, y, NIVELES.charAt(topa(c.l + (op.t === "sube" ? 1 : -1))));
  if (op.t === "aplana") return pon(b, "l", x, y, NIVELES.charAt(topa(+op.n || 0)));
  if (op.t === "suaviza") {
    const o = ref || b;
    let suma = 0, n = 0;
    for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { const v = celda(o, x + i, y + j); if (v && v.f !== VACIO) { suma += v.l; n++; } }
    return n ? pon(b, "l", x, y, NIVELES.charAt(topa(suma / n))) : b;
  }
  if (op.t === "inunda") return pon(b, "a", x, y, NIVELES.charAt(topa(op.n === undefined ? c.l + 1 : Math.max(+op.n, c.l + 1))));
  if (op.t === "talla") { const fondo = Math.max(0, c.l - 2); return pon(pon(b, "l", x, y, NIVELES.charAt(fondo)), "a", x, y, NIVELES.charAt(fondo + 1)); }
  if (op.t === "seca") return pon(b, "a", x, y, SIN_AGUA);
  if (op.t === "pieza") {
    if (op.v === SIN_PIEZA || !PIEZA.has(op.v) || op.v === c.p) return b;
    return pon(b, "p", x, y, op.v);
  }
  if (op.t === "quita") return c.p === SIN_PIEZA ? b : { ...b, p: cambia(b.p, y, x, SIN_PIEZA), r: cambia(b.r, y, x, "0") };
  if (op.t === "gira") return c.p === SIN_PIEZA ? b : pon(b, "r", x, y, String((c.r + 1) % 4));
  return b;
}

/* La misma herramienta sobre varias casillas (un golpe de pincel). */
export function trazo(b, celdas, op, ref) {
  const o = ref || b;
  return celdas.reduce((acc, [x, y]) => pintar(acc, x, y, op, o), b);
}

/* ---- objetos sueltos ---- */
/* Índice del objeto que ocupa una casilla (el último colocado manda), o -1. */
export function objetoEn(b, x, y) {
  for (let i = b.o.length - 1; i >= 0; i--) { const h = huella(b.o[i]); if (h && x >= h.x && y >= h.y && x < h.x + h.w && y < h.y + h.d) return i; }
  return -1;
}
/* Coloca un objeto con su esquina en x, y. Si ya hay uno igual en esa misma casilla, no hace nada. */
export function poner(b, id, x, y, giro) {
  const n = [id, x, y, (giro | 0) & 3], h = huella(n), base = celda(b, x, y);
  if (!dentro(h, b.w, b.h) || !base || base.f === VACIO || b.o.length >= MAX_OBJETOS) return b;
  if (b.o.some((o) => o[0] === id && o[1] === x && o[2] === y && o[3] === n[3])) return b;
  return { ...b, o: [...b.o.filter((o) => !(o[1] === x && o[2] === y)), n] };
}
/* Quita lo que haya en la casilla: primero el objeto, si no la pieza. */
export function quitarEn(b, x, y) {
  const i = objetoEn(b, x, y);
  return i >= 0 ? { ...b, o: b.o.filter((_, k) => k !== i) } : pintar(b, x, y, { t: "quita" });
}
/* Gira un cuarto de vuelta lo que haya en la casilla. Un objeto que al girar se sale del mapa no gira. */
export function girarEn(b, x, y) {
  const i = objetoEn(b, x, y);
  if (i < 0) return pintar(b, x, y, { t: "gira" });
  const n = [b.o[i][0], b.o[i][1], b.o[i][2], (b.o[i][3] + 1) % 4];
  return dentro(huella(n), b.w, b.h) ? { ...b, o: b.o.map((o, k) => (k === i ? n : o)) } : b;
}
/* Mueve lo que haya en «de» lo mismo que va de «de» a «a». */
export function mover(b, de, a) {
  const dx = a.x - de.x, dy = a.y - de.y, i = objetoEn(b, de.x, de.y);
  if (!dx && !dy) return b;
  if (i >= 0) {
    const n = [b.o[i][0], b.o[i][1] + dx, b.o[i][2] + dy, b.o[i][3]], dest = celda(b, n[1], n[2]);
    if (!dentro(huella(n), b.w, b.h) || !dest || dest.f === VACIO) return b;
    return { ...b, o: b.o.map((o, k) => (k === i ? n : o)) };
  }
  const c = celda(b, de.x, de.y), d = celda(b, a.x, a.y);
  if (!c || !d || c.p === SIN_PIEZA || d.f === VACIO || d.p !== SIN_PIEZA) return b;
  const sin = pintar(b, de.x, de.y, { t: "quita" });
  return { ...sin, p: cambia(sin.p, a.y, a.x, c.p), r: cambia(sin.r, a.y, a.x, String(c.r)) };
}

/* ---- muros que se unen solos ----
   Forma y giro de la pieza de una casilla según sus vecinas del mismo grupo.
   El giro son cuartos de vuelta en torno al eje vertical (sentido de three.js: el este pasa al norte).
   Formas de base: recto a lo largo del eje este-oeste · esquina con brazos al oeste y al sur ·
   te con brazos al este, al oeste y al sur · cruz. null si la pieza no es de las que se unen. */
const RUMBOS = [[1, 0], [0, -1], [-1, 0], [0, 1]]; // este, norte, oeste, sur
/* Hacia qué rumbos (este, norte, oeste, sur) tiene la pieza de una casilla vecinas de su grupo. null si no se une. */
export function vecinas(b, x, y) {
  const c = celda(b, x, y), d = c && PIEZA.get(c.p);
  if (!d || !d.une) return null;
  return RUMBOS.map(([i, j]) => { const v = celda(b, x + i, y + j), p = v && PIEZA.get(v.p); return !!p && p.une === d.une; });
}
export function tramo(b, x, y) {
  const c = celda(b, x, y), hay = vecinas(b, x, y);
  if (!hay) return null;
  const n = hay.filter(Boolean).length, [E, N, O, S] = hay;
  const recto = (g) => ({ forma: "recto", giro: g, vecinos: n });
  if (c.p !== "w" && c.p !== "c") return recto(E || O ? 0 : N || S ? 1 : c.r % 2); // puertas y ventanas no hacen esquina
  if (n === 4) return { forma: "cruz", giro: 0, vecinos: 4 };
  if (n === 3) return { forma: "te", giro: !N ? 0 : !O ? 1 : !S ? 2 : 3, vecinos: 3 };
  if (n === 2 && !(E && O) && !(N && S)) return { forma: "esquina", giro: O && S ? 0 : S && E ? 1 : E && N ? 2 : 3, vecinos: 2 };
  return recto(n === 0 ? c.r % 2 : E || O ? 0 : 1);
}

/* Lo que puede ver un jugador: las casillas que la niebla tapa del todo («0») viajan vacías. */
export function visible(b, niebla) {
  if (!b || !Array.isArray(niebla)) return b;
  const tapada = (x, y) => ((typeof niebla[y] === "string" ? niebla[y] : "").charAt(x) || "0") === "0";
  const o = { ...b, o: b.o.filter((q) => !tapada(q[1], q[2])) };
  for (const [k, , relleno] of CAPAS) {
    o[k] = [];
    for (let y = 0; y < b.h; y++) {
      let t = "";
      for (let x = 0; x < b.w; x++) t += tapada(x, y) ? relleno : b[k][y].charAt(x);
      o[k].push(t);
    }
  }
  return o;
}

/* Número estable entre 0 y 1 para una casilla: da variedad a árboles y rocas sin que bailen al repintar. */
export function semilla(x, y) {
  let n = (x * 374761393 + y * 668265263) | 0;
  n = (n ^ (n >>> 13)) * 1274126177;
  return ((n ^ (n >>> 16)) >>> 0) / 4294967295;
}
