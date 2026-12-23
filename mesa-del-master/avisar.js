/* Crónicas D&D: lo que decide si este navegador puede recibir avisos con la app cerrada.
   Cuentas puras, probadas con node --test. */
(function (g) {
  "use strict";
  var NOTA = {
    inicio: "En iPhone y iPad los avisos solo llegan con la app en la pantalla de inicio. En Safari, pulsa «Compartir» y «Añadir a pantalla de inicio». Ábrela desde ahí y entra con un código de «Seguir en otro sitio».",
    bloqueado: "Este navegador tiene bloqueadas las notificaciones de Crónicas. Permítelas en sus ajustes y vuelve a marcar la casilla.",
    no: "Este navegador no puede recibir avisos con la app cerrada."
  };
  /* o: {sw, push, permiso, ios, app}. Devuelve "si", "inicio", "bloqueado" o "no". */
  function estado(o) {
    if (o.ios && !o.app) return "inicio";
    if (!o.sw || !o.push || !o.permiso) return "no";
    return o.permiso === "denied" ? "bloqueado" : "si";
  }
  function mira(w) {
    var n = w.navigator, ua = n.userAgent || "";
    return estado({
      sw: "serviceWorker" in n, push: "PushManager" in w, permiso: w.Notification ? w.Notification.permission : "",
      ios: /iPhone|iPad|iPod/.test(ua) || /Macintosh/.test(ua) && n.maxTouchPoints > 1,
      app: n.standalone === true || !!w.matchMedia && w.matchMedia("(display-mode: standalone)").matches
    });
  }
  function clave(s) {
    var b = atob(s.replace(/-/g, "+").replace(/_/g, "/"));
    return Uint8Array.from(b, function (c) { return c.charCodeAt(0); });
  }
  /* Lo que se manda al servidor de una suscripción del navegador. */
  function datos(s) { var j = s.toJSON(); return { e: j.endpoint, p: j.keys.p256dh.replace(/=+$/, ""), a: j.keys.auth.replace(/=+$/, "") }; }
  function pase(c) { return String(c || "").replace(/^(.{4})(?=.)/, "$1 "); }
  g.AVISAR = { NOTA: NOTA, estado: estado, mira: mira, clave: clave, datos: datos, pase: pase };
})(typeof window !== "undefined" ? window : globalThis);
