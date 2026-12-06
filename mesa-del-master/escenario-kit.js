/* Qué modelo dibuja cada cosa. Sin three.js, para poder comprobarlo en Node.
   Modelos de Kay Lousberg (CC0): KayKit Dungeon Remastered (kits/kaykit), Halloween Bits (kits/halloween)
   y Medieval Hexagon Pack (kits/medieval). Cada carpeta lleva su LICENSE.txt.
   f es el fichero y k su kit (por defecto, la mazmorra); s la escala (un número o [x, y, z]); y la altura a la que
   se cuelga; luz si alumbra; centra si hay que llevar el centro del modelo al centro de su huella. */
const MURO = [0.25, 0.4, 0.3], MEDIO = [0.25, 0.45, 0.45], VERJA = [0.25, 0.42, 0.45], M = 0.45, H = "halloween", N = "medieval";
export const KITS = { kaykit: { ruta: "kits/kaykit/", ext: ".glb" }, halloween: { ruta: "kits/halloween/", ext: ".gltf" }, medieval: { ruta: "kits/medieval/", ext: ".gltf" } };
export const MODELOS = {
  /* construcción: forma según las vecinas (ver tramo en escenario-calc.js) */
  "w:recto": { f: "wall", s: MURO }, "w:esquina": { f: "wall_corner", s: MURO }, "w:te": { f: "wall_Tsplit", s: MURO }, "w:cruz": { f: "wall_crossing", s: MURO },
  "d:recto": { f: "wall_doorway", s: MURO }, "o:recto": { f: "wall_arched", s: MURO }, "v:recto": { f: "wall_window_open", s: MURO },
  "g:recto": { f: "wall_gated", s: MURO }, "q:recto": { f: "wall_broken", s: MURO },
  "c:recto": { f: "barrier", s: MEDIO }, "c:esquina": { f: "barrier_corner", s: MEDIO }, "c:poste": { f: "barrier_column", s: MEDIO },
  /* la verja no trae esquinas: en los cruces se dibuja un poste y medio tramo hacia cada vecina */
  "h:recto": { f: "fence", k: H, s: VERJA }, "h:poste": { f: "fence_pillar", k: H, s: 0.45 }, "j:recto": { f: "fence_gate", k: H, s: VERJA },
  /* piezas sueltas de una casilla que tienen modelo; las demás se dibujan con formas simples */
  "p": { f: "pillar", s: M }, "m": { f: "table_small", s: 0.7 }, "l": { f: "barrel_large", s: 0.36 }, "x": { f: "box_large", s: M },
  "t": { f: "tree_single_A", k: N, s: 1.6 }, "i": { f: "tree_single_B", k: N, s: 1.5 }, "r": { f: "rock_single_E", k: N, s: 2 },
  /* objetos */
  mesa_larga: { f: "table_long", s: M }, mesa: { f: "table_medium", s: M }, mesita: { f: "table_small", s: M }, silla: { f: "chair", s: M }, taburete: { f: "stool", s: M },
  cama: { f: "bed_decorated", s: M, centra: true }, catre: { f: "bed_frame", s: M }, banco: { f: "bench", k: H, s: M },
  barril: { f: "barrel_large", s: M }, barriles: { f: "barrel_small_stack", s: M }, tonel: { f: "keg", s: M }, caja: { f: "box_large", s: M },
  cajones: { f: "crates_stacked", s: 0.42, centra: true }, cajas: { f: "box_stacked", s: 0.5, centra: true },
  cofre: { f: "chest", s: M }, cofre_oro: { f: "chest_gold", s: M }, baul: { f: "trunk_large_A", s: M }, monedas: { f: "coin_stack_large", s: M },
  pilar: { f: "pillar", s: M }, pilar_adornado: { f: "pillar_decorated", s: M }, columna: { f: "column", s: 0.6 },
  escombros: { f: "rubble_large", s: 0.36 }, escombro: { f: "rubble_half", s: M, centra: true }, pinchos: { f: "floor_tile_big_spikes", s: 0.25 },
  velas: { f: "candle_triple", s: 0.7, luz: 0.5, centra: true },
  antorcha_pared: { f: "torch_mounted", s: M, y: 1.0, luz: 1.2 }, estandarte_rojo: { f: "banner_red", s: M }, estandarte_azul: { f: "banner_blue", s: M },
  estanteria: { f: "shelves", s: M }, panoplia: { f: "sword_shield", s: M, y: 1.1 },
  farol: { f: "lantern_standing", k: H, s: 0.6, luz: 0.8 }, farola: { f: "post_lantern", k: H, s: M, luz: 1.2, yluz: 1.2 },
  arbol: { f: "tree_single_A", k: N, s: 1.7 }, abeto: { f: "tree_single_B", k: N, s: 1.7 },
  arbol_seco: { f: "tree_dead_large", k: H, s: M, centra: true }, arbol_seco_2: { f: "tree_dead_medium", k: H, s: M, centra: true },
  tocon: { f: "tree_single_A_cut", k: N, s: 2.2 }, pena: { f: "rock_single_E", k: N, s: 3.2 }, pozo: { f: "building_well_blue", k: N, s: 1.3 }, calabaza: { f: "pumpkin_orange", k: H, s: 0.5 },
  tumba: { f: "grave_A", k: H, s: M }, tumba_2: { f: "grave_B", k: H, s: M }, lapida: { f: "gravestone", k: H, s: M }, cruz: { f: "gravemarker_A", k: H, s: 0.6 },
  ataud: { f: "coffin", k: H, s: M }, cripta: { f: "crypt", k: H, s: 0.33 }, calavera: { f: "skull", k: H, s: 0.4 }, calavera_vela: { f: "skull_candle", k: H, s: 0.4, luz: 0.5 },
  hueso: { f: "bone_A", k: H, s: 0.6, y: 0.08 }, poste_calavera: { f: "post_skull", k: H, s: M },
};
