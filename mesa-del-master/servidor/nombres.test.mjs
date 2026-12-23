import test from "node:test";
import assert from "node:assert/strict";
import { reservado } from "./nombres.mjs";

test("el nombre del máster está reservado, también con tildes, números y espacios", () => {
  for (const n of ["Máster", "el máster", "DM", "D.M.", "Dungeon Master", "MASTERA", "DM1", "M4st3r", "eI Master"]) assert.equal(reservado(n), true, n);
});

test("tampoco vale escribirlo con letras de otros alfabetos que se ven igual", () => {
  for (const n of ["Мaster", "Ꮇaster", "ᎷᎪՏᎢᎬᎡ", "ꓟꓮꓢꓔꓰꓣ", "ᴍᴀꜱᴛᴇʀ", "🅼🅰🆂🆃🅴🆁", "🅜aster", "🇩🇲", "Ⅾ M", "ＤＭ", "Mɑstеr", "D\u200bM"]) assert.equal(reservado(n), true, n);
});

test("una letra desconocida en medio de un nombre latino no lo salva", () => {
  assert.equal(reservado("ꓪaster"), true);
  assert.equal(reservado("maꙅter"), true);
});

test("los nombres de verdad pasan, sean del alfabeto que sean", () => {
  for (const n of ["Dámaso", "Ana", "Мария", "Дмитрий", "Ελένη", "ᏣᎳᎩ", "山田", "مريم", "Dima", "Mastín", "Damián", "Им", "3", "🐉", "Ma", "Edmundo"]) assert.equal(reservado(n), false, n);
});
