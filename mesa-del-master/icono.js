/* Crónicas D&D: el icono de la pantalla de inicio del iPhone lleva dentro el acceso del jugador.
   La app que abre ese icono no comparte nada con Safari, ni cookies ni datos guardados, y llegaba sin saber quién era. Lo único que
   conserva es la dirección de inicio, que sale del manifiesto. Safari lo lee una sola vez, al cargar la página: por eso, al entrar en
   la mesa, se deja el acceso en una cookie que solo viaja al pedir el manifiesto y la página se recarga una vez.
   El acceso va como parámetro porque iOS recorta lo que haya detrás de la almohadilla; la página lo quita de la dirección al leerlo. */
(function (g) {
  "use strict";
  var FORMA = /[?&]yo=([0-9a-f]{12})\.(j_[0-9a-f]{48})(?=&|$)/;

  function leer(busca) {
    var m = FORMA.exec(typeof busca === "string" ? busca : "");
    return m ? { id: m[1], token: m[2] } : null;
  }
  function limpia(busca) { return String(busca || "").replace(/([?&])yo=[^&]*(&|$)/, function (x, a, b) { return b ? a : ""; }); }
  /* Lo que se apunta al salir de la mesa, para que el icono no vuelva a meter a quien se fue. */
  function marca(token) { return String(token || "").slice(-8); }
  /* Manda lo guardado: puede ser más nuevo que el icono. */
  function quien(guardado, busca, fuera) {
    if (guardado) return guardado;
    var y = leer(busca);
    return y && marca(y.token) !== fuera ? y : null;
  }
  /* «standalone» solo existe en el iPhone y el iPad: es falso en el navegador y verdadero en la app instalada. */
  function haceFalta(nav) { return !!nav && nav.standalone === false; }
  /* e: { vuelo: envíos sin contestar, foco: etiqueta del elemento activo, falta: ficha que no ha llegado, abierto: formulario a medias } */
  function puede(e) { return !e.vuelo && !/^(INPUT|TEXTAREA|SELECT)$/.test(e.foco || "") && !e.falta && !e.abierto; }

  g.ICONO = { leer: leer, limpia: limpia, marca: marca, quien: quien, haceFalta: haceFalta, puede: puede };
})(typeof window !== "undefined" ? window : globalThis);
