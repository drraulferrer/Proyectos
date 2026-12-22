/* Expansiones: importa una hoja de cálculo (.xlsx) con opciones de otros manuales y decide cuáles cuentan en la mesa.
   Formato de la hoja (las cabeceras se reconocen sin tildes ni mayúsculas; las columnas que sobren se ignoran):
   - Libros: id_libro, abreviatura, titulo, edicion, linea_edicion, mundo, tipo
   - Subclases: id_clase o clase_es, subclase_es, libro, nivel, rasgo_es, resumen, estado (una fila por rasgo)
   - Dotes: dote_es, categoria (origen, general, estilo, epico), sube, libro, resumen
   - Especies: especie_es, tamano, velocidad, libro, resumen
   - Trasfondos: trasfondo_es, caracteristicas, habilidades, dote_origen, herramienta, libro, resumen
   Las filas de la SRD ya vienen en el panel y las marcadas "Pendiente" se saltan. Nada de esto viaja al repositorio:
   se guarda en el estado del panel de cada máster. */
(function (g) {
  "use strict";
  var MAX_ZIP = 8 * 1024 * 1024, MAX_XML = 24 * 1024 * 1024;
  var AB = { fuerza: "fue", destreza: "des", constitucion: "con", inteligencia: "int", sabiduria: "sab", carisma: "car", cualquiera: "*" };

  function plano(s) { return String(s == null ? "" : s).toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/\s+/g, " ").trim(); }
  function texto(v, max) { return String(v == null ? "" : v).replace(/[\u0000-\u001f<>]/g, " ").replace(/\s+/g, " ").trim().slice(0, max); }
  function err(m) { return new Error("No parece una hoja de cálculo .xlsx válida (" + m + ")."); }

  /* ---- ZIP mínimo: directorio central + inflado con DecompressionStream ---- */
  async function inflar(data) {
    if (typeof DecompressionStream === "undefined") throw err("este navegador no descomprime");
    var st = new Blob([data]).stream().pipeThrough(new DecompressionStream("deflate-raw"));
    return new Uint8Array(await new Response(st).arrayBuffer());
  }
  async function unzip(buf) {
    var u = new Uint8Array(buf), v = new DataView(buf instanceof ArrayBuffer ? buf : u.buffer, u.byteOffset, u.byteLength);
    if (u.length < 22 || u.length > MAX_ZIP) throw err(u.length > MAX_ZIP ? "pasa de 8 MB" : "demasiado pequeño");
    var e = -1; for (var i = u.length - 22; i >= Math.max(0, u.length - 65557); i--) if (v.getUint32(i, true) === 0x06054b50) { e = i; break; }
    if (e < 0) throw err("no es un ZIP");
    var n = v.getUint16(e + 10, true), p = v.getUint32(e + 16, true), out = {}, total = 0, dec = new TextDecoder();
    for (var k = 0; k < n; k++) {
      if (p + 46 > u.length || v.getUint32(p, true) !== 0x02014b50) throw err("directorio roto");
      var met = v.getUint16(p + 10, true), csz = v.getUint32(p + 20, true), usz = v.getUint32(p + 24, true), nl = v.getUint16(p + 28, true),
        xl = v.getUint16(p + 30, true), cl = v.getUint16(p + 32, true), lo = v.getUint32(p + 42, true), name = dec.decode(u.subarray(p + 46, p + 46 + nl));
      p += 46 + nl + xl + cl;
      if (!/^xl\/(workbook\.xml|sharedStrings\.xml|_rels\/workbook\.xml\.rels|worksheets\/[^/]+\.xml)$/.test(name)) continue;
      total += usz; if (total > MAX_XML) throw err("demasiado grande al descomprimir");
      if (v.getUint32(lo, true) !== 0x04034b50) throw err("cabecera rota");
      var ini = lo + 30 + v.getUint16(lo + 26, true) + v.getUint16(lo + 28, true), d = u.subarray(ini, ini + csz);
      if (met === 0) out[name] = dec.decode(d); else if (met === 8) out[name] = dec.decode(await inflar(d)); else throw err("compresión desconocida");
    }
    return out;
  }

  /* ---- XML de Excel, con expresiones regulares: solo lo que hace falta ---- */
  function ent(s) { return s.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&#(\d+);/g, function (m, c) { return String.fromCharCode(+c); }).replace(/&amp;/g, "&"); }
  function textos(xml) { var t = "", re = /<t(?:\s[^>]*)?>([\s\S]*?)<\/t>/g, m; while ((m = re.exec(xml))) t += ent(m[1]); return t; }
  function atr(tag, a) { var m = tag.match(new RegExp("\\s" + a + '="([^"]*)"')); return m ? ent(m[1]) : ""; }
  function colN(ref) { var c = (ref.match(/^[A-Z]+/) || [""])[0], n = 0; for (var i = 0; i < c.length; i++) n = n * 26 + c.charCodeAt(i) - 64; return n - 1; }
  function hoja(xml, ss) {
    var filas = [], re = /<row\b[^>]*>([\s\S]*?)<\/row>/g, m;
    while ((m = re.exec(xml))) {
      var fila = [], rc = /<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g, c;
      while ((c = rc.exec(m[1]))) {
        var a = c[1], body = c[2] || "", t = atr(a, "t"), vm = body.match(/<v>([\s\S]*?)<\/v>/), val = "";
        if (t === "s" && vm) val = ss[+vm[1]] || ""; else if (t === "inlineStr") val = textos(body); else if (vm) val = ent(vm[1]);
        fila[colN(atr(a, "r"))] = val;
      }
      filas.push(fila);
    }
    if (!filas.length) return [];
    var cab = filas[0].map(function (h) { return plano(h).replace(/ /g, "_"); });
    return filas.slice(1).map(function (f) { var o = {}; cab.forEach(function (h, i) { if (h) o[h] = f[i] == null ? "" : String(f[i]).trim(); }); return o; })
      .filter(function (o) { return Object.keys(o).some(function (k) { return o[k]; }); });
  }
  async function leeXlsx(buf) {
    var Z = await unzip(buf), wb = Z["xl/workbook.xml"], rels = Z["xl/_rels/workbook.xml.rels"];
    if (!wb || !rels) throw err("falta el libro");
    var ss = [], rs = /<si>([\s\S]*?)<\/si>/g, m; while ((m = rs.exec(Z["xl/sharedStrings.xml"] || ""))) ss.push(textos(m[1]));
    var R = {}, rr = /<Relationship\b[^>]*>/g; while ((m = rr.exec(rels))) R[atr(m[0], "Id")] = atr(m[0], "Target").replace(/^\/?(xl\/)?/, "xl/");
    var out = {}, sh = /<sheet\b[^>]*>/g;
    while ((m = sh.exec(wb))) { var name = atr(m[0], "name"), tg = R[atr(m[0], "r:id")]; if (name && Z[tg]) out[name] = hoja(Z[tg], ss); }
    return out;
  }

  /* ---- De la planilla a manuales y entradas de "Tus libros" ---- */
  function limpiaManual(x) {
    if (!x || typeof x !== "object") return null;
    var o = { id: texto(x.id, 60), t: texto(x.t, 90), ed: texto(x.ed, 30), linea: texto(x.linea, 40), mundo: texto(x.mundo, 60), tipo: texto(x.tipo, 60), ab: texto(x.ab, 20) };
    return o.id && o.t ? o : null;
  }
  function esSrd(s) { return /^srd\b|referencia del sistema|system reference/i.test(plano(s)); }
  function pendiente(s) { return /^pendiente/.test(plano(s)); }
  function hojaDe(H, n) { var k = Object.keys(H).filter(function (x) { return plano(x) === n; })[0]; return k ? H[k] : []; }
  function primero(o, L) { for (var i = 0; i < L.length; i++) if (o[L[i]]) return o[L[i]]; return ""; }
  function abs(s) { return String(s || "").split(/[,;/]| y /).map(function (x) { return AB[plano(x)]; }).filter(Boolean); }

  function dePlanilla(H) {
    var P = g.PROGRESION, cls = {}, om = { srd: 0, pendientes: 0, invalidas: 0 }, libros = [], porNombre = {};
    if (P) Object.keys(P.SUBCLASES).forEach(function (c) { cls[plano(c)] = c; });
    hojaDe(H, "libros").forEach(function (r) {
      var t = primero(r, ["titulo", "libro"]);
      if (!t || esSrd(t) || esSrd(r.abreviatura) || esSrd(r.id_libro)) return;
      if (/hoja de personaje|no aplica/.test(plano(r.tipo))) return;
      var m = limpiaManual({ id: String(r.id_libro || plano(t).replace(/[^a-z0-9]+/g, "-")).replace(/^drive-/, ""), t: t, ed: r.edicion, linea: r.linea_edicion, mundo: r.mundo, tipo: r.tipo, ab: r.abreviatura });
      if (!m) return; libros.push(m); [m.id, m.t, m.ab].forEach(function (k) { if (k) porNombre[plano(k)] = m.t; });
    });
    function libro(r) { var l = r.libro || ""; return porNombre[plano(l)] || texto(l, 60); }
    function salta(r) { if (pendiente(r.estado)) { om.pendientes++; return true; } if (esSrd(r.libro)) { om.srd++; return true; } return false; }
    var E = [], lim = function (e) { var x = P ? P.limpiaLibro(e) : null; if (x) E.push(x); else om.invalidas++; };
    var subs = {}, orden = [];
    hojaDe(H, "subclases").forEach(function (r) {
      if (salta(r)) return;
      var n = r.subclase_es || r.subclase, c = cls[plano(r.clase_es)] || cls[plano(r.id_clase)] || r.clase_es || r.id_clase, k = plano(n) + "|" + plano(c) + "|" + plano(libro(r));
      if (!n) { om.invalidas++; return; }
      if (!subs[k]) { subs[k] = { tipo: "subclase", n: n, clase: c, libro: libro(r), rasgos: [], r: "" }; orden.push(k); }
      if (r.rasgo_es) subs[k].rasgos.push([+r.nivel || 3, r.rasgo_es, r.resumen]);
    });
    var abDe = {}, vistos = {};
    libros.forEach(function (m) { abDe[m.t] = m.ab || m.t; });
    orden.forEach(function (k) { var s = subs[k], q = plano(s.n) + "|" + plano(s.clase);
      if (vistos[q]) s.n = s.n + " (" + (abDe[s.libro] || s.libro || "otro manual") + ")"; vistos[q] = 1; s.rasgos.sort(function (a, b) { return a[0] - b[0]; }); s.r = s.rasgos.map(function (x) { return x[1]; }).join(", "); lim(s); });
    hojaDe(H, "dotes").forEach(function (r) {
      if (salta(r)) return;
      var cat = plano(r.categoria).replace(/^de /, "").replace(/ .*/, "");
      lim({ tipo: "dote", n: r.dote_es || r.dote, cat: { epico: "epico", origen: "origen", estilo: "estilo" }[cat] || "general", ab: abs(r.sube), libro: libro(r), r: r.resumen });
    });
    hojaDe(H, "especies").forEach(function (r) {
      if (salta(r)) return;
      lim({ tipo: "especie", n: r.especie_es || r.especie, t: r.tamano, v: parseFloat(String(r.velocidad).replace(",", ".")), libro: libro(r), r: r.resumen });
    });
    hojaDe(H, "trasfondos").forEach(function (r) {
      if (salta(r)) return;
      lim({ tipo: "trasfondo", n: r.trasfondo_es || r.trasfondo, ab: abs(r.caracteristicas), sk: String(r.habilidades || "").split(/[,;]| y /).map(function (x) { return x.trim(); }).filter(Boolean),
        d: r.dote_origen, h: r.herramienta, libro: libro(r), r: r.resumen });
    });
    return { libros: libros, entradas: E, omitidas: om };
  }

  /* Entradas que cuentan: las de manuales activos y las que no dicen manual. Sin selector guardado (null), todas. */
  function activas(E, on) {
    if (!Array.isArray(on)) return (E || []).slice();
    return (E || []).filter(function (e) { return !e.libro || on.indexOf(e.libro) >= 0; });
  }
  /* Una importación nueva de un manual sustituye a la anterior de ese manual. */
  function fusiona(prev, nuevas) {
    var L = (nuevas || []).map(function (e) { return e.libro; }).filter(Boolean);
    return (prev || []).filter(function (e) { return !e.libro || L.indexOf(e.libro) < 0; }).concat(nuevas || []);
  }

  /* qué entradas de otros manuales usa un personaje: subclase (de su clase), dotes, especie y trasfondo */
  function usados(p, E) {
    if (!p || typeof p !== "object") return [];
    var feats = Array.isArray(p.feats) ? p.feats.map(plano) : [], R = [];
    (E || []).forEach(function (e) {
      if (!e || !e.libro) return;
      var n = plano(e.n), si = false;
      if (e.tipo === "subclase") si = n === plano(p.sub) && (!e.clase || !p.cls || plano(e.clase) === plano(p.cls));
      else if (e.tipo === "dote") si = feats.some(function (f) { return f === n || f.indexOf(n + " (") === 0; });
      else if (e.tipo === "especie") si = n === plano(p.race);
      else if (e.tipo === "trasfondo") si = n === plano(p.bg);
      if (si && !R.some(function (u) { return u.libro === e.libro && u.n === e.n; })) R.push({ libro: e.libro, tipo: e.tipo, n: e.n });
    });
    return R;
  }
  function choques(p, E, on) { on = Array.isArray(on) ? on : []; return usados(p, E).filter(function (u) { return on.indexOf(u.libro) < 0; }); }
  function librosDe(U) { return (U || []).map(function (u) { return u.libro; }).filter(function (x, i, A) { return A.indexOf(x) === i; }); }
  function resumen(on) {
    on = Array.isArray(on) ? on : [];
    if (!on.length) return "Solo la SRD 5.2.1";
    var L = ["SRD 5.2.1"].concat(on.slice(0, on.length > 4 ? 3 : on.length)), resto = on.length > 4 ? on.length - 3 : 0;
    return resto ? L.join(", ") + " y " + resto + " más" : L.slice(0, -1).join(", ") + " y " + L[L.length - 1];
  }
  function reglasIA(on, E, M) {
    on = Array.isArray(on) ? on : [];
    if (!on.length) return "REGLAS DE LA PARTIDA: D&D 2024, SRD 5.2.1. Solo valen las opciones de la SRD 5.2.1; no propongas subclases, dotes, especies, trasfondos ni objetos mágicos de otros manuales.";
    var ops = activas(E, on).filter(function (e) { return e.libro; }).slice(0, 60).map(function (e) { return e.n + " (" + e.libro + ")"; });
    return "REGLAS DE LA PARTIDA: D&D 2024, SRD 5.2.1 y estos manuales: " + on.join(", ") + ". Puedes usar sus opciones y sus objetos mágicos; los de manuales que no estén en esta lista no valen en esta partida." + (ops.length ? " Opciones disponibles de esos manuales: " + ops.join(", ") + "." : "") + ajustesIA(on, M);
  }

  /* Especie y subclase de un PNJ ({ sp, cl } en texto libre) que salen de un manual no aceptado en la historia.
     srd = { sp: especies de la SRD, subs: subclases de la SRD }: con esos nombres no hay aviso aunque otro libro los repita. */
  function pnjFuera(n, E, on, srd) {
    if (!n) return [];
    on = Array.isArray(on) ? on : []; E = Array.isArray(E) ? E : []; srd = srd || {};
    var SP = (srd.sp || []).map(plano), SB = (srd.subs || []).map(plano), out = [];
    function vale(L) { return L.some(function (e) { return !e.libro || on.indexOf(e.libro) >= 0; }); }
    var sp = plano(n.sp);
    if (sp && SP.indexOf(sp) < 0) {
      var L = E.filter(function (e) { return e && e.tipo === "especie" && plano(e.n) === sp; });
      if (L.length && !vale(L)) out.push({ que: "especie", n: L[0].n, libro: L[0].libro });
    }
    var cl = plano(n.cl), vistos = {};
    if (cl) E.forEach(function (e) {
      if (!e || e.tipo !== "subclase" || !e.n) return;
      var k = plano(e.n);
      if (vistos[k] || SB.indexOf(k) >= 0 || cl.indexOf(k) < 0) return;
      vistos[k] = 1;
      var M = E.filter(function (x) { return x && x.tipo === "subclase" && plano(x.n) === k; });
      if (!vale(M)) out.push({ que: "subclase", n: e.n, libro: e.libro });
    });
    return out;
  }

  /* Botín: de qué manuales pueden salir los objetos mágicos, y lectura de lo que propone la IA */
  function botinIA(on) {
    on = Array.isArray(on) ? on : [];
    return "OBJETOS MÁGICOS DE ESTA PARTIDA: " + (on.length ? "los de la SRD 5.2.1 y los de estos manuales: " + on.join(", ") + "." : "solo los de la SRD 5.2.1.") +
      " No uses objetos de otros manuales. Di en «manual» de cuál sale cada uno; si inventas uno para esta historia, pon «propio». Para monedas y objetos corrientes deja «manual» vacío.";
  }
  function leeBotin(j) {
    var L = j && Array.isArray(j.objetos) ? j.objetos : [];
    return L.map(function (o) {
      if (typeof o === "string") o = { nombre: o };
      if (!o || typeof o !== "object") return null;
      var n = texto(o.nombre, 80); if (!n) return null;
      var r = texto(o.rareza, 30), q = texto(o.que, 200);
      return { x: (n + (r ? " (" + r + ")" : "") + (q ? ": " + q : "")).slice(0, 300), libro: texto(o.manual, 60) };
    }).filter(Boolean).slice(0, 8);
  }

  /* Libros de la línea 5e (2014) que se usan con las reglas de 2024. Lista cerrada, decidida por Raúl el 22-dic-2026:
     Xanathar, Tasha, Monstruos del Multiverso, Fizban, Bigby y el Libro de las Muchas Cosas. */
  var L55 = [
    { ab: "xge", t: /xanathars guide to everything|guia de xanathar/, aj: "subclases desde nivel 3 y sin las que ya trae el manual de 2024" },
    { ab: "tce", t: /tashas cauldron|caldero de tasha/, aj: "sin lo que ya recogen los libros de 2024" },
    { ab: "mpmm", t: /monsters of the multiverse|monstruos del multiverso/, aj: "especies sin bonos de característica" },
    { ab: "ftd", t: /fizbans treasury|tesoro de (los )?dragones de fizban/, aj: "dracónidos de 2024, salvo el de gema" },
    { ab: "bgg", t: /glory of the giants|gloria de los gigantes/, aj: "dotes antiguas, nunca en nivel 1" },
    { ab: "bmt", t: /book of many things|libro de las muchas cosas/, aj: "se usa casi sin conversión" }
  ];
  function es5e(m) { return !!m && /2014/.test(m.linea || ""); }
  function sinTildesNiComillas(t) { return plano(t).replace(/['’`´]/g, ""); }
  /* Un manual apuntado a mano no trae edición: vale si su título es de la lista. */
  function ficha55(m) {
    if (!m || (m.linea && !es5e(m))) return null;
    var ab = plano(m.ab), t = sinTildesNiComillas(m.t);
    return L55.filter(function (x) { return x.ab === ab || x.t.test(t); })[0] || null;
  }
  function compatible55(m) { return es5e(m) && !!ficha55(m); }
  function ajuste55(m) { var f = ficha55(m); return f ? f.aj : ""; }
  /* M = manuales de la biblioteca: hacen falta la edición y la abreviatura, que la lista de elegidos no lleva */
  function ajustesIA(on, M) {
    var L = (M || []).filter(function (m) { return on.indexOf(m.t) >= 0 && ajuste55(m); }).map(function (m) { return m.t + ": " + ajuste55(m); });
    return L.length ? " AJUSTES A 2024 de los libros de 2014 (aplícalos al usar sus opciones): " + L.join("; ") + "." : "";
  }

  /* Subclases y dotes de Xanathar y Tasha que el Player's Handbook de 2024 volvió a publicar. Subclases: artículo oficial de
     D&D Beyond «Updates in the Player's Handbook (2024)»; dotes: catálogo de dotes de D&D Beyond (22-dic-2026). */
  var SUB24 = {
    "Bárbaro": /zealot|fanatic/, "Bardo": /glamou?r/, "Brujo": /celestial/, "Druida": /\bstars\b|estrellas/, "Explorador": /gloom|acechador|penumbra|fey wanderer|feerico/,
    "Guerrero": /\bpsi\b|psiquic|psionic/, "Hechicero": /aberran|clockwork|mecanic|relojer/, "Monje": /mercy|misericordia/, "Paladín": /\bglory\b|gloria/, "Pícaro": /soulknife|cuchilla animica|cuchillas? del alma/
  };
  var DOTE24 = /^(chef|cocinero|crusher|aplastador|triturador|piercer|perforador|slasher|cortador|rajador|poisoner|envenenador|skill expert|experto en (una )?habilidad(es)?|telekinetic|tele[qc]uinetic[oa]|telepathic|telepata|telepatic[oa]|shadow touched|tocado por (las? )?sombras?|fey touched|tocado por (las hadas|los feericos|lo feerico)|blind fighting|(combate|lucha) a ciegas|interception|intercepcion|thrown weapon fighting|combate con armas arrojadizas|unarmed fighting|combate sin armas)$/;
  function sinMarca(n) { return plano(n).replace(/ \([^)]*\)$/, ""); }
  function sinBonos(r) {
    var bono = /[+]\s?[123]\b|\b(aumenta|sube|suma|incrementa)/, car = /caracteristica|fuerza|destreza|constitucion|inteligencia|sabiduria|carisma/, otra = /tirada|salvacion|prueba|dano|ataque|\bca\b/;
    var P = String(r || "").split(/([.;]\s+|\n+)/), out = "";
    for (var i = 0; i < P.length; i += 2) { var q = plano(P[i]); if (!(bono.test(q) && car.test(q) && !otra.test(q))) out += P[i] + (P[i + 1] || ""); }
    return out.trim();
  }
  function con(e, k, v) { var o = {}; Object.keys(e).forEach(function (x) { o[x] = e[x]; }); o[k] = v; return o; }

  /* Opciones de personaje con los ajustes puestos. E = entradas, M = manuales, origen = dotes de origen de la SRD.
     Devuelve { L: entradas que quedan, fuera y cambios: [{ n, libro, por }] }. No toca E. */
  function ajusta55(E, M, origen) {
    var libro = {}, de24 = {}, L = [], fuera = [], cambios = [];
    (M || []).forEach(function (m) { libro[m.t] = { ab: (ficha55(m) || {}).ab || "", nuevo: /2024/.test(m.linea || "") }; });
    var clave = function (e) { return e.tipo + "|" + (e.clase || "") + "|" + sinMarca(e.n); }, info = function (e) { return libro[e.libro] || { ab: "", nuevo: false }; };
    (E || []).forEach(function (e) { if (info(e).nuevo) de24[clave(e)] = 1; });
    var deBigby = (E || []).filter(function (e) { return e.tipo === "dote" && info(e).ab === "bgg"; }).map(function (e) { return sinMarca(e.n); });
    (E || []).forEach(function (e) {
      var ab = info(e).ab, n = sinMarca(e.n), o = e;
      var quita = function (por) { fuera.push({ n: e.n, libro: e.libro, por: por }); };
      var cambia = function (k, v, por) { o = con(o, k, v); cambios.push({ n: e.n, libro: e.libro, por: por }); };
      if (!ab) { L.push(e); return; }
      if (ab === "xge" || ab === "tce") {
        if ((e.tipo === "subclase" && SUB24[e.clase] && SUB24[e.clase].test(n)) || (e.tipo === "dote" && DOTE24.test(n))) return quita("ya está en el manual del jugador de 2024");
        if (de24[clave(e)]) return quita("ya está en un manual de 2024 de tu biblioteca");
      }
      if (ab === "ftd" && e.tipo === "especie" && /draconid|dragonborn/.test(n) && !/\bgem/.test(n)) return quita("se usa el dracónido de 2024");
      if (e.tipo === "subclase" && (e.rasgos || []).some(function (x) { return x[0] < 3; }))
        cambia("rasgos", e.rasgos.map(function (x) { return x[0] < 3 ? [3].concat(x.slice(1)) : x; }), "los rasgos anteriores pasan a nivel 3");
      if (e.tipo === "especie" && sinBonos(e.r) !== String(e.r || "").trim()) cambia("r", sinBonos(e.r), "sin bonos de característica");
      if (ab === "bgg" && e.tipo === "dote" && e.cat === "origen") cambia("cat", "general", "no se puede elegir en nivel 1");
      if (ab === "bgg" && e.tipo === "trasfondo" && e.d && (deBigby.indexOf(sinMarca(e.d)) >= 0 || (origen || []).map(sinMarca).indexOf(sinMarca(e.d)) < 0)) cambia("d", "", "su dote no vale en nivel 1; elige una de origen");
      L.push(o);
    });
    return { L: L, fuera: fuera, cambios: cambios };
  }
  /* Deja marcados, de la línea 5e, solo los compatibles; lo marcado de otras líneas no se toca. */
  function marcar55(M, on) {
    var cinco = M.filter(es5e).map(function (m) { return m.t; });
    return on.filter(function (t) { return cinco.indexOf(t) < 0; }).concat(M.filter(compatible55).map(function (m) { return m.t; }));
  }

  g.EXPANSIONES = { compatible55: compatible55, ajuste55: ajuste55, ajustesIA: ajustesIA, ajusta55: ajusta55, marcar55: marcar55, botinIA: botinIA, leeBotin: leeBotin, pnjFuera: pnjFuera, leeXlsx: leeXlsx, dePlanilla: dePlanilla, activas: activas, fusiona: fusiona, limpiaManual: limpiaManual,
    usados: usados, choques: choques, librosDe: librosDe, resumen: resumen, reglasIA: reglasIA };
})(typeof window !== "undefined" ? window : globalThis);
