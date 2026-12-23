/* Crónicas D&D: el enlace de la videollamada de una historia. El máster crea la reunión en su servicio (Meet, Zoom, Discord…)
   y pega aquí el enlace, que sirve para todas las sesiones hasta que lo cambie. Cuentas puras, probadas con node --test. */
(function (g) {
  "use strict";

  var NUEVA = "https://meet.google.com/new", MAX = 300;
  var SERVICIOS = [["meet.google.com", "Google Meet"], ["zoom.us", "Zoom"], ["discord.gg", "Discord"], ["discord.com", "Discord"],
    ["teams.microsoft.com", "Microsoft Teams"], ["teams.live.com", "Microsoft Teams"], ["meet.jit.si", "Jitsi"], ["whereby.com", "Whereby"]];

  function url(t) {
    var s = typeof t === "string" ? t.trim() : "";
    if (!s || s.length > MAX || /\s/.test(s)) return null;
    if (!/^[a-z][a-z0-9+.-]*:/i.test(s)) s = "https://" + s;
    try { return new URL(s); } catch (e) { return null; }
  }
  /* "" si no es un enlace https normal. La dirección de «crear reunión» no vale: abriría una distinta a cada uno. */
  function limpia(t) {
    var u = url(t);
    if (!u || u.protocol !== "https:" || u.username || u.password || !/^[a-z0-9.-]+\.[a-z0-9-]{2,}$/i.test(u.hostname)) return "";
    if (u.hostname === "meet.new" || (u.hostname === "meet.google.com" && /^\/(new)?\/?$/.test(u.pathname))) return "";
    return u.href.length <= MAX ? u.href.replace(/'/g, "%27") : "";
  }
  /* El nombre del servicio, o el dominio tal cual si no es conocido. */
  function servicio(t) {
    var u = url(t), h = u ? u.hostname : "";
    var x = SERVICIOS.filter(function (s) { return h === s[0] || h.slice(-s[0].length - 1) === "." + s[0]; })[0];
    return x ? x[1] : h;
  }

  function mensaje(o) {
    return (o.cuando ? "Próxima sesión de «" + o.titulo + "»: " + o.cuando.charAt(0).toLowerCase() + o.cuando.slice(1) + "." : "Videollamada de «" + o.titulo + "».") +
      "\n\nPara entrar: " + o.enlace + (o.sitio ? "\n\nTu sitio en la mesa: " + o.sitio : "");
  }
  function correo(asunto, texto) {
    return "mailto:?subject=" + encodeURIComponent(asunto) + "&body=" + encodeURIComponent(texto.replace(/\r?\n/g, "\r\n"));
  }

  g.REUNION = { NUEVA: NUEVA, limpia: limpia, servicio: servicio, mensaje: mensaje, correo: correo };
})(typeof window !== "undefined" ? window : globalThis);
