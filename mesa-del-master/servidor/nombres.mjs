/* Nadie puede hacerse pasar por el máster con el nombre, aunque lo escriba con letras de otro alfabeto que se ven igual. */
const RESERVADOS = ["master", "elmaster", "dm", "dungeonmaster", "mastera"];
/* Letra latina y las que se le parecen: griego, cirílico, armenio, cheroqui, lisu y versalitas fonéticas. */
const IGUALES = {
  a: "аɑαᎪꓮᴀ", d: "ԁⅾᎠꓓᴅ", e: "еεᎬꓰᴇ", g: "ɡᏀꓖɢ", l: "ιӏіⅼᏞꓡʟ", m: "мμⅿᎷꓟᴍ", n: "ոꓠɴ",
  o: "оοօꓳᴏ", p: "рρᏢꓑᴘ", c: "сⅽᏟꓚᴄ", r: "гᎡꓣʀ", s: "ѕՏᏚꓢꜱ", t: "тτᎢꓔᴛ", u: "սꓴᴜυ",
};
const LETRA = new Map(Object.entries(IGUALES).flatMap(([l, v]) => [...v].flatMap((c) => [[c, l], [c.toLowerCase(), l]])));
const CIFRA = { 0: "o", 1: "l", 3: "e", 4: "a", 5: "s", 7: "t" };
/* Letras dentro de un círculo, un cuadro o una bandera: van seguidas de la A a la Z y no se descomponen solas. */
const DIBUJADAS = [0x1f130, 0x1f150, 0x1f170, 0x1f1e6];

function letra(c) {
  const n = c.codePointAt(0);
  const base = DIBUJADAS.find((x) => n >= x && n < x + 26);
  if (base) return String.fromCharCode(97 + n - base);
  if (/[a-z]/.test(c)) return c;
  return LETRA.get(c) || (/\p{L}/u.test(c) ? "?" : /\d/.test(c) ? c : "");
}
const plega = (t) => t.replace(/i/g, "l"); // la i mayúscula se confunde con la ele

function parecido(t) {
  const raros = (t.match(/\?/g) || []).length;
  return RESERVADOS.some((r) => r.length === t.length && raros * 2 <= t.length && [...t].every((c, i) => c === "?" || c === r[i]));
}
export function reservado(nombre) {
  const llano = String(nombre).normalize("NFKD").replace(/\p{M}/gu, "").toLowerCase();
  const t = plega([...llano].map(letra).join(""));
  // una letra desconocida solo cuenta como disfraz si el resto del nombre está escrito en latino
  const mezcla = /[a-z]/.test(llano);
  return [t.replace(/\d/g, ""), t.replace(/\d/g, (c) => CIFRA[c] || "")].some((x) => (mezcla || !x.includes("?")) && parecido(x));
}
