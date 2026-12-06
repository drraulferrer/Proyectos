/* Qué modelo del kit dibuja cada cosa. Sin three.js, para poder comprobarlo en Node.
   Modelos: KayKit Dungeon Remastered, de Kay Lousberg (CC0). Licencia en kits/kaykit/LICENSE.txt.
   Una loseta del kit mide 4 unidades; s es la escala (un número o [x, y, z]), y la altura a la que se cuelga,
   luz si alumbra y centra si hay que llevar el centro del modelo al centro de su huella. */
const MURO = [0.25, 0.4, 0.3], MEDIO = [0.25, 0.45, 0.45], M = 0.45;
export const MODELOS = {
  /* construcción: forma según las vecinas (ver tramo en escenario-calc.js) */
  "w:recto": { f: "wall", s: MURO }, "w:esquina": { f: "wall_corner", s: MURO }, "w:te": { f: "wall_Tsplit", s: MURO }, "w:cruz": { f: "wall_crossing", s: MURO },
  "d:recto": { f: "wall_doorway", s: MURO }, "o:recto": { f: "wall_arched", s: MURO }, "v:recto": { f: "wall_window_open", s: MURO },
  "g:recto": { f: "wall_gated", s: MURO }, "q:recto": { f: "wall_broken", s: MURO },
  "c:recto": { f: "barrier", s: MEDIO }, "c:esquina": { f: "barrier_corner", s: MEDIO }, "c:poste": { f: "barrier_column", s: MEDIO },
  /* piezas sueltas de una casilla que tienen modelo; las demás se dibujan con formas simples */
  "p": { f: "pillar", s: M }, "m": { f: "table_small", s: 0.7 }, "l": { f: "barrel_large", s: 0.36 }, "x": { f: "box_large", s: M },
  /* objetos */
  mesa_larga: { f: "table_long", s: M }, mesa: { f: "table_medium", s: M }, mesita: { f: "table_small", s: M }, silla: { f: "chair", s: M }, taburete: { f: "stool", s: M },
  cama: { f: "bed_decorated", s: M, centra: true }, catre: { f: "bed_frame", s: M },
  barril: { f: "barrel_large", s: M }, barriles: { f: "barrel_small_stack", s: M }, tonel: { f: "keg", s: M }, caja: { f: "box_large", s: M },
  cajones: { f: "crates_stacked", s: 0.42, centra: true }, cajas: { f: "box_stacked", s: 0.5, centra: true },
  cofre: { f: "chest", s: M }, cofre_oro: { f: "chest_gold", s: M }, baul: { f: "trunk_large_A", s: M }, monedas: { f: "coin_stack_large", s: M },
  pilar: { f: "pillar", s: M }, pilar_adornado: { f: "pillar_decorated", s: M }, columna: { f: "column", s: 0.6 },
  escombros: { f: "rubble_large", s: 0.36 }, escombro: { f: "rubble_half", s: M, centra: true }, pinchos: { f: "floor_tile_big_spikes", s: 0.25 },
  velas: { f: "candle_triple", s: 0.7, luz: 0.5, centra: true },
  antorcha_pared: { f: "torch_mounted", s: M, y: 1.0, luz: 1.2 }, estandarte_rojo: { f: "banner_red", s: M }, estandarte_azul: { f: "banner_blue", s: M },
  estanteria: { f: "shelves", s: M }, panoplia: { f: "sword_shield", s: M, y: 1.1 },
};
export const RUTA = "kits/kaykit/";
