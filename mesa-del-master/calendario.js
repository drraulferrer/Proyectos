/* Crónicas D&D: la próxima sesión como evento de calendario (.ics), para el botón «Añadir al calendario» de la invitación.
   La hora va sin zona horaria («hora flotante»): el calendario la coloca en la hora local de quien la añade, que es la de la mesa.
   Cuentas puras, probadas con node --test. */
(function (g) {
  "use strict";

  var DURACION_H = 4; // lo que suele durar una sesión
  function dos(n) { return (n < 10 ? "0" : "") + n; }
  function dia(d) { return d.getUTCFullYear() + dos(d.getUTCMonth() + 1) + dos(d.getUTCDate()); }
  function fechaOk(f) {
    var m = /^(\d{4})-(\d\d)-(\d\d)$/.exec(f || "");
    if (!m) return null;
    var d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));
    return d.getUTCMonth() === +m[2] - 1 && d.getUTCDate() === +m[3] ? d : null;
  }
  // RFC 5545: barra, punto y coma, coma y saltos de línea se escapan; el resto de controles se quitan
  function esc(t, n) {
    return String(t || "").slice(0, n).replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,")
      .replace(/\r\n|\r|\n/g, "\\n").replace(/[\u0000-\u001f\u007f]/g, "");
  }

  function ics(o) {
    o = o || {};
    var d = fechaOk(o.fecha);
    if (!d) return "";
    var h = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(o.hora || ""), L = [];
    var sello = new Date(isFinite(o.ahora) ? o.ahora : Date.now());
    L.push("BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Cronicas D&D//Invitacion//ES", "CALSCALE:GREGORIAN", "BEGIN:VEVENT");
    L.push("UID:" + esc(o.uid || dia(d), 80).replace(/[^A-Za-z0-9_.-]/g, "") + "@cronicasdnd.com");
    L.push("DTSTAMP:" + dia(sello) + "T" + dos(sello.getUTCHours()) + dos(sello.getUTCMinutes()) + dos(sello.getUTCSeconds()) + "Z");
    if (h) {
      var ini = new Date(d.getTime() + (+h[1] * 60 + +h[2]) * 60000), fin = new Date(ini.getTime() + DURACION_H * 3600000);
      var hm = function (x) { return dia(x) + "T" + dos(x.getUTCHours()) + dos(x.getUTCMinutes()) + "00"; };
      L.push("DTSTART:" + hm(ini), "DTEND:" + hm(fin));
    } else {
      L.push("DTSTART;VALUE=DATE:" + dia(d), "DTEND;VALUE=DATE:" + dia(new Date(d.getTime() + 86400000)));
    }
    L.push("SUMMARY:Crónicas: " + esc(o.titulo || "Sesión", 120));
    var reu = /^https:\/\/[^\s]+$/.test(o.reunion || "") ? o.reunion : "", des = reu ? ["Videollamada: " + reu] : [];
    if (o.lugar || reu) L.push("LOCATION:" + (o.lugar ? esc(o.lugar, 120) : esc(reu, 300)));
    if (/^https?:\/\/[^\s]+$/.test(o.enlace || "")) {
      L.push("URL:" + esc(o.enlace, 300));
      des.push("Tu sitio en la mesa: " + o.enlace);
    }
    if (des.length) L.push("DESCRIPTION:" + esc(des.join("\n"), 700));
    L.push("END:VEVENT", "END:VCALENDAR");
    return L.join("\r\n") + "\r\n";
  }

  function nombre(t) {
    var s = String(t || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase()
      .replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60);
    return (s || "sesion") + ".ics";
  }

  g.CALENDARIO = { ics: ics, nombre: nombre };
})(typeof window !== "undefined" ? window : globalThis);
