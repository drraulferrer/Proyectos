/* Menú fijo de cada sección: sus páginas, las que se abren desde un botón y los bloques que lleva cada una. */
(function (g) {
  "use strict";
  var SEC = {
    historias: {
      menu: [["lista", "Historias"], ["mundo", "Mundo"]],
      dentro: { gen: ["lista", "Generar con IA"] },
      bloques: { lista: ["st-filters", "st-cards"], mundo: ["mu"], gen: ["gen"] },
    },
    personajes: {
      menu: [["lista", "Personajes"], ["desc", "Descansos"], ["rep", "Repartir entre historias"], ["fig", "Figuras 3D"]],
      dentro: { ayuda: ["lista", "Crear con ayuda"] },
      bloques: { lista: ["ch-filters", "ch-cards"], desc: ["rest-box"], rep: ["cast"], fig: ["fg-box"], ayuda: ["cc"] },
    },
    sitio: {
      menu: [["enlaces", "Enlaces"], ["inv", "Invitación"], ["jug", "Jugadores"], ["tab", "Tablero"], ["chat", "Chat"], ["notas", "Notas"], ["clave", "Clave y cierre"]],
      dentro: {},
      bloques: { enlaces: ["sj-link", "sj-reu", "sj-para"], inv: ["sj-lugar", "sj-fe"], jug: ["sj-players", "sj-eq"], tab: ["sj-tb-on"], chat: ["sj-chat"], notas: ["sj-notas"], clave: ["sj-key"] },
    },
    ajustes: {
      menu: [["cuenta", "Cuenta"], ["ia", "IA y voz"], ["libros", "Libros"], ["copia", "Copia de seguridad"], ["cont", "Contenido"]],
      dentro: {},
      bloques: { cuenta: ["cu-card"], ia: ["aj-ia"], libros: ["lb"], copia: ["bk-save"], cont: ["aj-help", "guarro"] },
    },
  };
  var tiene = function (o, k) { return Object.prototype.hasOwnProperty.call(o, k); };

  function menu(s) { return tiene(SEC, s) ? SEC[s].menu : []; }
  function pagina(s, p) {
    if (!tiene(SEC, s)) return "";
    return tiene(SEC[s].bloques, String(p)) ? String(p) : SEC[s].menu[0][0];
  }
  function entrada(s, p) { var k = pagina(s, p); return k && tiene(SEC[s].dentro, k) ? SEC[s].dentro[k][0] : k; }
  function titulo(s, p) { return tiene(SEC, s) && tiene(SEC[s].dentro, p) ? SEC[s].dentro[p][1] : ""; }
  function visible(s, p, hay) {
    var k = pagina(s, p);
    if (hay(k)) return k;
    var otra = menu(s).filter(function (x) { return hay(x[0]); })[0];
    return otra ? otra[0] : k;
  }
  function bloques(s) { return Object.keys(SEC[s].bloques).map(function (k) { return [k, SEC[s].bloques[k]]; }); }
  function todas() { return Object.keys(SEC); }
  function donde(id) {
    var r = null;
    todas().forEach(function (s) { bloques(s).forEach(function (b) { if (b[1].indexOf(id) >= 0) r = { seccion: s, pagina: b[0] }; }); });
    return r;
  }

  g.SECCIONES = { menu: menu, pagina: pagina, entrada: entrada, titulo: titulo, visible: visible, bloques: bloques, todas: todas, donde: donde };
})(typeof window !== "undefined" ? window : globalThis);
