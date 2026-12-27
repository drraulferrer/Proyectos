/* Crónicas D&D: lo que la vista 3D hace para el jugador. Cálculo puro; lo dibuja vista3d.js. */
import { lejania } from "./escenario-calc.js?v=4";

/* La cámara se coloca a «d» de alto y de fondo en esta proporción, y mira al suelo. */
export const ALTO = 0.7, FONDO = 0.75, VER = 45;
/* Lado mínimo de una casilla, en píxeles: con él, una figura de una casilla mide unos 44, lo que pide un dedo. */
export const CASILLA_PX = 30;
const INCLINADA = Math.hypot(ALTO, FONDO), MEDIA = Math.tan((VER / 2) * Math.PI / 180);

/* El centro no se acerca al borde más de lo que se ve hacia ese lado, para no enseñar vacío. */
function centro(n, medio, total) { const m = Math.min(medio, total / 2); return Math.max(m, Math.min(total - m, n)); }

/* st: { w, h, c, ox, oy } del tablero; ancho y alto del hueco en píxeles; f: la figura del jugador, si la hay.
   Devuelve a dónde mira la cámara, en casillas, y a qué distancia se pone. */
export function enfoque(st, ancho, alto, f) {
  const W = st.w / st.c, H = st.h / st.c, hay = ancho > 0 && alto > 0;
  const lejos = lejania(Math.max(W, H), hay ? ancho / alto : 1), todo = { x: W / 2, z: H / 2, d: lejos };
  if (!f || !hay) return todo;
  const d = Math.min(lejos, alto / (2 * INCLINADA * MEDIA * CASILLA_PX));
  if (d === lejos) return todo;
  const s = f.s || 1, medio = ancho / 2 / CASILLA_PX, hondo = alto / 2 / CASILLA_PX * INCLINADA / ALTO;
  return { x: centro((st.ox || 0) / st.c + f.x + s / 2, medio, W), z: centro((st.oy || 0) / st.c + f.y + s / 2, hondo, H), d: d };
}

const ORO = 0xe0ad2f, BRILLO = 0x4a3405, ELEGIDA = 0xb0b0b0;
/* color y brillo de la peana: el dorado sustituye al color de la figura, porque sumado al azul daba lila */
export function colorPeana(base, dorada, elegida) {
  return { color: dorada ? ORO : base, brillo: elegida ? ELEGIDA : dorada ? BRILLO : 0 };
}
