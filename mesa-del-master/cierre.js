/* Crónicas D&D: el cierre de la sesión. Cuántas horas se apuntan, qué queda a medias y cómo se pide el resumen.
   Sin dependencias y sin tocar la página: script normal (window.CIERRE), probado con node --test. */
(function (g) {
  "use strict";

  var HORA = 36e5, TOPE = 12;
  var QUE = "en español y en texto plano, lo que ocurrió en esta sesión de rol: qué hicieron los personajes, a quién conocieron, qué consiguieron y qué queda pendiente.";

  function num(v) { v = +v; return isFinite(v) ? v : 0; }
  function medias(h) { return Math.max(0.5, Math.round(h * 2) / 2); }

  /* o: { t0, ahora, ms: tiempo jugado según el reloj de sesión, plan: minutos previstos }.
     Más de doce horas abierta es que alguien se la dejó sin cerrar: valen el reloj o la duración prevista, y hay que avisar. */
  function horas(o) {
    var h = (num(o.ahora) - num(o.t0)) / HORA;
    if (h <= TOPE) return { h: medias(h), raro: false };
    return { h: medias(num(o.ms) > 0 ? num(o.ms) / HORA : (num(o.plan) || 180) / 60), raro: true };
  }

  /* o: { ocupado, combate, tiradas }. Lo que se queda a medias si se termina ahora. */
  function avisos(o) {
    var L = [], n = num(o.tiradas);
    if (o.ocupado) L.push("La IA está escribiendo: se parará su respuesta.");
    if (o.combate) L.push("Hay un combate sin acabar: se guarda como está para la próxima sesión.");
    if (n) L.push(n === 1 ? "Queda 1 tirada pendiente, que se descartará." : "Quedan " + n + " tiradas pendientes, que se descartarán.");
    return L;
  }

  function encargo(txt, palabras, i, de) {
    return "Resume en " + palabras + " palabras como máximo, " + QUE + (de > 1 ? " Es la parte " + i + " de " + de + " de la sesión." : "") + "\n\nTRANSCRIPCIÓN:\n" + txt;
  }
  function union(partes) {
    return "Estos son, por orden, los resúmenes de las partes de una sesión de rol. Júntalos en uno solo de 150 palabras como máximo, " + QUE + "\n\nRESÚMENES:\n" + partes;
  }

  /* pide(encargo) → promesa de { text, err }. Devuelve { texto, completo, err } y nunca falla: lo que se haya
     podido resumir antes de un error se conserva. avisa(texto) cuenta por dónde va. */
  function resumir(trozos, pide, avisa) {
    var R = [], n = trozos.length, di = avisa || function () {};
    function uno(p) {
      return pide(p).then(function (r) {
        var t = r && typeof r.text === "string" ? r.text.trim() : "", e = r && r.err || (t ? "" : "empty_completion");
        return { t: e ? "" : t, e: e };
      }, function () { return { t: "", e: "upstream_error" }; });
    }
    function parte(i) {
      if (i >= n) return Promise.resolve("");
      di(n > 1 ? "Escribiendo el resumen, parte " + (i + 1) + " de " + n + "…" : "Escribiendo el resumen…");
      return uno(encargo(trozos[i], n > 1 ? 90 : 120, i + 1, n)).then(function (x) {
        if (x.e) return x.e;
        R = R.concat([x.t]);
        return parte(i + 1);
      });
    }
    return parte(0).then(function (err) {
      var junto = R.join("\n");
      if (err || R.length < 2) return { texto: junto, completo: !err && !!junto, err: err };
      di("Uniendo las partes del resumen…");
      return uno(union(junto)).then(function (x) { return { texto: x.t || junto.slice(0, 1800), completo: true, err: "" }; });
    });
  }

  /* Un motor que no contesta no puede dejar la espera abierta: a los ms se corta y se devuelve err "lento". */
  function conLimite(promesa, ms, alCortar) {
    return new Promise(function (ok, mal) {
      var t = setTimeout(function () { if (alCortar) alCortar(); ok({ text: "", err: "lento" }); }, ms);
      promesa.then(function (r) { clearTimeout(t); ok(r); }, function (e) { clearTimeout(t); mal(e); });
    });
  }

  g.CIERRE = { horas: horas, avisos: avisos, resumir: resumir, conLimite: conLimite };
})(typeof window !== "undefined" ? window : globalThis);
