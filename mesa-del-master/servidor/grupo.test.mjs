import { test } from "node:test";
import assert from "node:assert/strict";
import "../grupo.js";

const G = globalThis.GRUPO;
const P = () => [
  { id: "a", story: "h1", status: "activo" },
  { id: "b", story: "h1", status: "pausa" },
  { id: "c", story: "", status: "activo", libre: true },
  { id: "d", story: "", status: "activo" },
  { id: "e", story: "h2", status: "activo" },
  { id: "f", story: "borrada", status: "activo" }
];

test("en la mesa solo juegan los activos de la historia en curso", () => {
  assert.deepEqual(P().filter((p) => G.enGrupo(p, "h1")).map((p) => p.id), ["a"]);
  assert.deepEqual(P().filter((p) => G.enGrupo(p, null)).map((p) => p.id), ["a", "c", "d", "e", "f"]);
});

test("al abrir una historia se queda con los que nunca tuvieron historia, no con los que quitaste", () => {
  const existe = (id) => id === "h1" || id === "h2";
  assert.deepEqual(G.adoptar(P(), "h1", existe), ["d", "f"]);
  assert.deepEqual(G.adoptar(P(), null, existe), []);
});

test("quitar a un personaje lo deja libre y asignarlo le devuelve una historia", () => {
  const p = { id: "a", story: "h1" };
  G.asignar(p, "");
  assert.equal(p.story, ""); assert.equal(p.libre, true);
  G.asignar(p, "h2");
  assert.equal(p.story, "h2"); assert.equal("libre" in p, false);
});

test("fuera dice qué personajes tienen que salir del mapa y del combate", () => {
  assert.deepEqual(G.fuera(P(), "h1"), ["b", "c", "d", "e", "f"]);
});
