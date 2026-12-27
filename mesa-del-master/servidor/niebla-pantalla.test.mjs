/* La pantalla de la mesa y el mapa completo calculan la vista del grupo una vez por repintado, y enseñan lo mismo que antes. */
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import "../cuadricula.js";
import "../muros.js";

const h = readFileSync(new URL("../index.html", import.meta.url), "utf8");
const linea = (a) => { const i = h.indexOf(a); assert.ok(i >= 0, a); return i; };
const niebla = h.slice(linea("function fogOf(m){"), linea("function drawFogUI(){"));
const pinta = h.slice(linea("function drawSvg(){"), linea("function tokPicUrl(t){"));
const los = h.slice(linea("function losClear("), linea("function tokLos("));

function mapa() {
  const f = [];
  for (let y = 0; y < 20; y++) f.push(Array.from({ length: 30 }, (_, x) => ((x * 7 + y * 3) % 11 ? "1" : "0")).join(""));
  const t = [];
  for (let i = 0; i < 6; i++) t.push({ id: "p" + i, ref: "p" + i, x: 3 + i * 2, y: 4 + (i % 3) * 3, size: i === 2 ? 2 : 1 });
  for (let i = 0; i < 24; i++) t.push({ id: "b" + i, ref: null, name: "Bicho " + i, x: (i * 5) % 30, y: (i * 3) % 20, hidden: i % 9 === 0 });
  return { id: "m", w: 1500, h: 1000, cell: 50, ox: 0, oy: 0, src: { t: "url", v: "x" }, fx: [], marks: [], ter: { "8,5": "w", "9,5": "w", "10,8": "w" }, tokens: t, fog: { on: true, auto: true, rad: 4, mode: "vision", r: f } };
}
function monta(m, solo) {
  const sv = { setAttribute() {}, innerHTML: "" }, n = { vis: 0 };
  const dib = new Function("window", "m", "sv", "solo", "n", `var players=false,drag=null,placing=[],ghost=null,lastRule=null,selTok=null,V={z:1},S={combat:{list:[]}},CQ=window.CUADRICULA,MURO=window.MUROS;
    function $(){return sv}function curMap(){return m}function int(v,d){v=parseInt(v,10);return isNaN(v)?d:v}function pc(r){return /^p/.test(r||"")?{id:r}:null}function find(){return null}
    function terOf(m,x,y){return m.ter[x+","+y]||""}function terSvg(){return""}function murSvg(){return""}function mzSvg(){return""}function tbMarks(){return""}function tokName(t){return t.name||t.id}function tokKind(){return"oth"}function isChest(){return false}
    function esc(x){return x}function tokBody(){return""}function peleaSvg(){return""}function paseo(){}
    ${los}\n${niebla}\n${pinta}
    var v0=fogVisSet;fogVisSet=function(x){n.vis++;return v0(x)};
    return{dibuja:drawSvg,ve:fogShow}`)(globalThis, m, sv, solo, n);
  return { ...dib, sv, n };
}
const fichas = (html) => [...html.matchAll(/data-tok="([^"]+)"/g)].map((x) => x[1]);

test("en la pantalla de la mesa la vista del grupo se calcula una vez por repintado", () => {
  const a = monta(mapa(), true);
  a.dibuja();
  assert.equal(a.n.vis, 1);
  a.dibuja();
  assert.equal(a.n.vis, 2, "no se guarda de un repintado a otro");
});

test("salen las mismas fichas que preguntando casilla a casilla, y las ocultas nunca", () => {
  for (const modo of ["vision", "memo"]) {
    const m = mapa(); m.fog.mode = modo;
    const a = monta(m, true); a.dibuja();
    const esperadas = m.tokens.filter((t) => !t.hidden && (/^p/.test(t.ref || "") || a.ve(m, t.x, t.y))).map((t) => t.id);
    assert.deepEqual(fichas(a.sv.innerHTML), esperadas);
    assert.ok(esperadas.length < m.tokens.length);
  }
});

test("si una ficha se mueve, el repintado siguiente ya usa la vista nueva", () => {
  const m = mapa(), a = monta(m, true); a.dibuja();
  const antes = fichas(a.sv.innerHTML).join();
  m.tokens.slice(0, 6).forEach((t) => { t.x += 14; t.y += 5; });
  a.dibuja();
  assert.notEqual(fichas(a.sv.innerHTML).join(), antes);
  const b = monta(m, true); b.dibuja();
  assert.equal(a.sv.innerHTML, b.sv.innerHTML);
});
