import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import "../zip.js";

const Z = globalThis.ZIPS;
const u8 = (t) => new TextEncoder().encode(t);

test("crc32 da el valor de referencia", () => {
  assert.equal(Z.crc32(u8("123456789")), 0xcbf43926);
  assert.equal(Z.crc32(new Uint8Array(0)), 0);
});

test("el nombre de archivo pierde acentos, barras y puntos de ruta", () => {
  assert.equal(Z.nombre("Torre del Farol Verde"), "torre-del-farol-verde");
  assert.equal(Z.nombre("../Cripta: ñu/á"), "cripta-nu-a");
  assert.equal(Z.nombre("   "), "mapa");
  assert.ok(Z.nombre("x".repeat(200)).length <= 60);
});

test("la extensión sale del tipo de la imagen y solo admite imágenes conocidas", () => {
  assert.equal(Z.ext("image/png"), "png");
  assert.equal(Z.ext("image/jpeg"), "jpg");
  assert.equal(Z.ext("image/webp"), "webp");
  assert.equal(Z.ext("text/html"), "jpg");
  assert.equal(Z.ext(""), "jpg");
});

test("la lista da tablero, ambientación y plano de cada lugar, numerados y sin repetir mapa", () => {
  const maps = [
    { id: "a", name: "Muelle", src: { t: "idb", v: "a" }, cen: 1, amb: "1", plan: "2:9" },
    { id: "b", name: "Torre", src: { t: "idb", v: "b" } },
    { id: "c", name: "Remoto", src: { t: "url", v: "https://x/y.jpg" } },
    { id: "d", name: "Vacío" },
  ];
  const places = [{ title: "El muelle", map: "a" }, { title: "La torre", map: "b" }, { title: "Otra vez el muelle", map: "a" }, { title: "Lejos", map: "c" }, { title: "Nada", map: "d" }, { title: "Sin mapa" }];
  const L = Z.lista(places, maps);
  assert.deepEqual(L.map((x) => [x.k, x.name]), [
    ["a", "01-el-muelle-tablero"],
    ["amb-a", "01-el-muelle-ambientacion"],
    ["plan-a", "01-el-muelle-plano"],
    ["b", "02-la-torre-ambientacion"],
  ]);
});

test("un plano del encargo antiguo no entra en la lista", () => {
  const L = Z.lista([{ title: "A", map: "a" }], [{ id: "a", src: { t: "idb", v: "a" }, cen: 1, plan: "123" }]);
  assert.deepEqual(L.map((x) => x.k), ["a"]);
});

test("el zip lo abre unzip y devuelve los mismos bytes", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "zips-"));
  const f = path.join(dir, "t.zip");
  const z = Z.armar([{ name: "01-muelle-tablero.jpg", data: u8("hola") }, { name: "02-torre.png", data: new Uint8Array([0, 255, 7]) }], new Date(2026, 11, 8, 20, 30, 0));
  fs.writeFileSync(f, z);
  execFileSync("unzip", ["-tq", f]);
  execFileSync("unzip", ["-q", f, "-d", dir]);
  assert.equal(fs.readFileSync(path.join(dir, "01-muelle-tablero.jpg"), "utf8"), "hola");
  assert.deepEqual([...fs.readFileSync(path.join(dir, "02-torre.png"))], [0, 255, 7]);
  fs.rmSync(dir, { recursive: true });
});

test("dos archivos con el mismo nombre no se pisan", () => {
  const z = Z.armar([{ name: "a.jpg", data: u8("1") }, { name: "a.jpg", data: u8("2") }]);
  const t = new TextDecoder("latin1").decode(z);
  assert.ok(t.includes("a.jpg") && t.includes("a-2.jpg"));
});
