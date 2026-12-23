import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import "../fechas.js";
const F = globalThis.FECHAS;
const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");
const A = "2027-01-09T18:00", B = "2027-01-10", C = "2027-01-16T17:30";

test("una fecha propuesta lleva día y, si se sabe, hora", () => {
  assert.equal(F.clave("2027-01-09", "18:00"), A);
  assert.equal(F.clave("2027-01-10", ""), B);
  for (const x of [["2027-02-30", ""], ["", "18:00"], ["2027-01-09", "25:00"], ["<b>", ""]]) assert.equal(F.clave(...x), "");
  assert.deepEqual(F.parte(A), { f: "2027-01-09", h: "18:00" });
  assert.deepEqual(F.parte(B), { f: "2027-01-10", h: "" });
  assert.equal(F.texto(A), "Sábado, 9 de enero, a las 18:00");
  assert.equal(F.texto(B), "Domingo, 10 de enero");
});

test("las propuestas salen ordenadas, sin repetir, sin basura y sin las que ya han pasado", () => {
  assert.deepEqual(F.limpia([C, A, B, A, "x", null, "2027-13-01"]), [A, B, C]);
  assert.deepEqual(F.limpia([A, B, C], "2027-01-10"), [B, C]);
  assert.deepEqual(F.limpia("nada"), []);
  assert.equal(F.limpia(Array.from({ length: 28 }, (_, i) => "2027-02-" + String(i + 1).padStart(2, "0"))).length, F.MAX);
});

test("de un voto solo pasa lo que se propuso y las tres respuestas", () => {
  assert.deepEqual(F.votos({ [A]: "si", [B]: "quiza", [C]: "no" }, [A, B]), { [A]: "si", [B]: "quiza" });
  assert.deepEqual(F.votos({ [A]: "<img>", __proto__: "si", constructor: "si" }, [A]), {});
  assert.deepEqual(F.votos(null, [A]), {});
  assert.deepEqual(F.votos([A], [A]), {});
});

test("el recuento dice quién puede, quién falta y qué fecha va mejor", () => {
  const J = [{ nombre: "Ana", fe: { [A]: "si", [B]: "si" } }, { nombre: "Bru", fe: { [A]: "si", [B]: "no" } }, { nombre: "Ces" }];
  const r = F.recuento(J, [A, B]);
  assert.deepEqual(r.filas[0], { k: A, si: ["Ana", "Bru"], quiza: [], no: [] });
  assert.deepEqual(r.filas[1], { k: B, si: ["Ana"], quiza: [], no: ["Bru"] });
  assert.deepEqual(r.faltan, ["Ces"]);
  assert.deepEqual(r.mejores, [A]);
  assert.deepEqual(F.recuento([{ nombre: "Ana", fe: { [A]: "no" } }], [A, B]).mejores, []);
  assert.deepEqual(F.recuento([{ nombre: "A", fe: { [A]: "si", [B]: "si" } }, { nombre: "B", fe: { [B]: "quiza" } }], [A, B]).mejores, [B], "a igualdad de síes, cuentan los quizá");
});

test("el mensaje de WhatsApp lleva las fechas y el enlace directo a la votación", () => {
  const url = F.enlace("https://app.cronicasdnd.com/?m=abc");
  assert.equal(url, "https://app.cronicasdnd.com/?m=abc#fechas=1");
  assert.ok(F.leer("#fechas=1")); assert.ok(!F.leer("#para=Ana")); assert.ok(!F.leer(undefined));
  const t = F.mensaje({ titulo: "La posada", claves: [A, B], enlace: url });
  for (const x of ["«La posada»", "Sábado, 9 de enero, a las 18:00", "Domingo, 10 de enero", url]) assert.ok(t.includes(x), x);
  const f = F.aviso({ titulo: "La posada", clave: A, lugar: "Casa de Marta", enlace: "https://x.es/?m=a" });
  assert.ok(f.includes("Sábado, 9 de enero, a las 18:00") && f.includes("Casa de Marta"));
  assert.equal(F.whatsapp("a b&c"), "https://wa.me/?text=a%20b%26c");
});

test("la página la usa: se publica en la invitación en lugar de la próxima sesión y ningún otro campo la borra", () => {
  assert.ok(/<script src="fechas\.js\?v=\d+"><\/script>/.test(html));
  assert.ok(html.includes("o.fe=fe;o.next={date:\"\",time:\"\"}"));
  assert.ok(!/s\.invite=\{lugar:/.test(html), "s.invite se rehace desde cero y perdería las fechas");
  assert.ok(html.includes('id="sj-fe-on"'));
});

test("quien ya ha dicho sus días no vuelve a ver la votación hasta que se le pregunta por otra fecha", () => {
  const A = "2027-01-09T18:00", B = "2027-01-10", C = "2027-01-16";
  assert.equal(F.contestada([A, B], {}, []), false, "sin votar");
  assert.equal(F.contestada([A, B], { [A]: "si" }, []), false, "a medias y sin dar a «Listo»");
  assert.equal(F.contestada([A, B], { [A]: "si" }, [A, B]), true, "dio a «Listo»");
  assert.equal(F.contestada([A, B], { [A]: "si", [B]: "no" }, []), true, "las ha marcado todas, quizá en otro móvil");
  assert.equal(F.contestada([A], { [A]: "si" }, [A, B]), true, "quitar una fecha no vuelve a preguntar");
  assert.equal(F.contestada([A, B, C], { [A]: "si" }, [A, B]), false, "una fecha nueva sí");
  assert.equal(F.contestada([A, B], {}, [A, B]), false, "votación nueva con los mismos días: los votos se vaciaron al fijar");
  assert.equal(F.contestada([], {}, [A]), false);
  assert.equal(F.contestada([A], { [A]: "si" }, null), true);
});

test("la página del jugador recoge la votación al darla por hecha y la abre si falla el guardado", () => {
  assert.ok(html.includes("data-fe-ok"));
  assert.ok(html.includes("data-fe-ab"));
  assert.match(html, /PS\.feMsg="No se ha guardado: "\+er\.message;PS\.feAb=true/);
});
