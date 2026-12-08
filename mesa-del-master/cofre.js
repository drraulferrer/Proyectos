/* Crónicas D&D: el cofre de la cuenta. Las claves del motor de IA, del generador de imágenes y de la voz se cifran en el
   navegador con una llave que sale de la contraseña de la cuenta, y lo que viaja al servidor con el panel es solo el cifrado:
   el servidor no puede leerlas. Al entrar en otro dispositivo con la misma contraseña se vuelven a abrir.
   Si la contraseña se cambia con el código de recuperación, el cofre anterior ya no se abre y hay que escribir las claves otra vez.
   PBKDF2-SHA256 (310.000 vueltas) y AES-GCM de 256 bits, con WebCrypto. Script normal (window.COFRE), probado con node --test. */
(function (g) {
  "use strict";

  var VUELTAS = 310000, SAL = "cronicas-dnd:cofre:v1:", MAX = 60000;
  var CAMPOS = { motor: ["base", "model", "key"], kie: ["key", "model"], voz: ["eng", "key", "voice", "name", "model", "rate"] };

  function sub() { var c = g.crypto; if (!c || !c.subtle) throw new Error("Este navegador no puede cifrar."); return c.subtle; }
  function b64(buf) { var b = new Uint8Array(buf), s = ""; for (var i = 0; i < b.length; i++) s += String.fromCharCode(b[i]); return btoa(s); }
  function bytes(s) { var t = atob(s), b = new Uint8Array(t.length); for (var i = 0; i < t.length; i++) b[i] = t.charCodeAt(i); return b; }
  function utf(s) { return new TextEncoder().encode(s); }

  /* La llave del cofre, en base64. No sale del navegador. */
  function derivar(usuario, clave) {
    return Promise.resolve().then(function () {
      var u = String(usuario == null ? "" : usuario).trim().toLowerCase(), p = String(clave == null ? "" : clave);
      if (!u || !p) throw new Error("Faltan el usuario o la contraseña.");
      return sub().importKey("raw", utf(p), "PBKDF2", false, ["deriveBits"]).then(function (k) {
        return sub().deriveBits({ name: "PBKDF2", hash: "SHA-256", salt: utf(SAL + u), iterations: VUELTAS }, k, 256);
      }).then(b64);
    });
  }
  function llave(k64, uso) { return sub().importKey("raw", bytes(k64), "AES-GCM", false, [uso]); }

  function cerrar(k64, obj) {
    return Promise.resolve().then(function () {
      var iv = g.crypto.getRandomValues(new Uint8Array(12));
      return llave(k64, "encrypt").then(function (k) { return sub().encrypt({ name: "AES-GCM", iv: iv }, k, utf(JSON.stringify(obj))); })
        .then(function (ct) { return { v: 1, iv: b64(iv), ct: b64(ct) }; });
    });
  }
  function abrir(k64, c) {
    return Promise.resolve().then(function () {
      if (!valido(c)) throw new Error("El cofre no es válido.");
      return llave(k64, "decrypt").then(function (k) { return sub().decrypt({ name: "AES-GCM", iv: bytes(c.iv) }, k, bytes(c.ct)); })
        .then(function (b) { return JSON.parse(new TextDecoder().decode(b)); });
    });
  }
  function valido(c) {
    return !!c && typeof c === "object" && c.v === 1 && typeof c.iv === "string" && /^[A-Za-z0-9+/=]{16}$/.test(c.iv) &&
      typeof c.ct === "string" && c.ct.length > 0 && c.ct.length <= MAX && /^[A-Za-z0-9+/=]+$/.test(c.ct);
  }

  /* Lo que se guarda en el cofre: solo campos conocidos, como texto y recortados. */
  function ajustes(o) {
    o = o && typeof o === "object" ? o : {};
    var r = { t: +o.t > 0 ? +o.t : 0 };
    Object.keys(CAMPOS).forEach(function (k) {
      var x = o[k] && typeof o[k] === "object" ? o[k] : {};
      r[k] = {};
      CAMPOS[k].forEach(function (f) { r[k][f] = typeof x[f] === "string" ? x[f].slice(0, 400) : ""; });
    });
    r.rmodel = typeof o.rmodel === "string" ? o.rmodel.slice(0, 120) : "";
    return r;
  }
  function hayClaves(a) { return !!(a && (a.motor.key || a.kie.key || a.voz.key || (a.motor.base && a.motor.model))); }

  g.COFRE = { derivar: derivar, cerrar: cerrar, abrir: abrir, valido: valido, ajustes: ajustes, hayClaves: hayClaves };
})(typeof window !== "undefined" ? window : globalThis);
