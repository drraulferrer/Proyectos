/* Crónicas D&D: relieve del mapa. Convierte la imagen del mapa en una rejilla de alturas entre 0 y 1.
   No hay sensor de profundidad: la altura se deduce de la luminosidad. En un mapa de mazmorra lo oscuro
   suele ser muro y lo claro suelo, así que por defecto sube lo oscuro; «claroAlto» lo invierte.
   Sin dependencias: se prueba con node --test. */

function suavizar(d, nx, ny) {
  const o = new Float32Array(d.length);
  for (let y = 0; y < ny; y++) {
    for (let x = 0; x < nx; x++) {
      let s = 0, n = 0;
      for (let j = -1; j <= 1; j++) {
        const yy = y + j;
        if (yy < 0 || yy >= ny) continue;
        for (let i = -1; i <= 1; i++) {
          const xx = x + i;
          if (xx < 0 || xx >= nx) continue;
          s += d[yy * nx + xx];
          n++;
        }
      }
      o[y * nx + x] = s / n;
    }
  }
  return o;
}

function escalon(a, b, v) {
  const t = Math.max(0, Math.min(1, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
}

/* rgba: los píxeles de la imagen ya reducida a nx × ny (4 bytes por píxel).
   Devuelve { nx, ny, d } con una altura por píxel, o null si la imagen no tiene contraste que leer. */
export function alturasDe(rgba, nx, ny, claroAlto) {
  if (!rgba || nx < 2 || ny < 2 || rgba.length < nx * ny * 4) return null;
  let luz = new Float32Array(nx * ny);
  for (let i = 0; i < nx * ny; i++) luz[i] = (0.2126 * rgba[i * 4] + 0.7152 * rgba[i * 4 + 1] + 0.0722 * rgba[i * 4 + 2]) / 255;
  luz = suavizar(suavizar(luz, nx, ny), nx, ny);
  const cuenta = new Uint32Array(256);
  for (let i = 0; i < luz.length; i++) cuenta[Math.min(255, Math.floor(luz[i] * 255))]++;
  let bajo = 0, alto = 255;
  for (let s = 0; bajo < 255 && (s += cuenta[bajo]) < luz.length * 0.05; bajo++);
  for (let s = 0; alto > 0 && (s += cuenta[alto]) < luz.length * 0.05; alto--);
  const rango = (alto - bajo) / 255;
  if (rango < 0.08) return null;
  const d = new Float32Array(nx * ny);
  for (let i = 0; i < d.length; i++) {
    const n = Math.max(0, Math.min(1, (luz[i] - bajo / 255) / rango));
    const v = claroAlto ? n : 1 - n;
    /* dos niveles con el borde suave (suelo y muro) y un poco de detalle encima */
    d[i] = escalon(0.42, 0.68, v) * 0.85 + v * 0.15;
  }
  return { nx, ny, d: suavizar(d, nx, ny) };
}

/* Altura en un punto, con u y v entre 0 y 1 (esquina superior izquierda de la imagen = 0,0). */
export function muestra(a, u, v) {
  if (!a) return 0;
  const x = Math.max(0, Math.min(1, u)) * (a.nx - 1), y = Math.max(0, Math.min(1, v)) * (a.ny - 1);
  const x0 = Math.floor(x), y0 = Math.floor(y), x1 = Math.min(a.nx - 1, x0 + 1), y1 = Math.min(a.ny - 1, y0 + 1);
  const fx = x - x0, fy = y - y0;
  const arriba = a.d[y0 * a.nx + x0] * (1 - fx) + a.d[y0 * a.nx + x1] * fx;
  const abajo = a.d[y1 * a.nx + x0] * (1 - fx) + a.d[y1 * a.nx + x1] * fx;
  return arriba * (1 - fy) + abajo * fy;
}

/* Cuántas muestras tomar para un mapa de W × H casillas. */
export function rejillaPara(W, H) {
  const k = Math.min(6, 320 / Math.max(W, H, 1));
  return { nx: Math.max(2, Math.round(W * k)), ny: Math.max(2, Math.round(H * k)) };
}
