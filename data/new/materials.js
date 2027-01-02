// Finishes of the new state. Change a line here to change that surface everywhere.
//   map: picture from textures/ (size = metres it covers: across, along the grain)   color: plain colour, or a tint over the picture
//   shine: how strongly it mirrors the room (1 is natural)
//   graze: how much light from above brings out the relief in the evening
//   rough: 0 mirror to 1 matt   metal: 0 or 1   bump: strength of the relief
export const materials = {
  // floors and walls
  tile: { name: 'Concrete-look tile 30 × 60', map: 'tile', size: [2.4, 2.4], rough: 0.5, bump: 0.7 },
  oldtile: { name: 'Basement tile', color: '#a08f7c', rough: 0.8 },
  floor: { name: 'Walnut floor', map: 'floor', size: [2.16, 2.16], rough: 0.45, bump: 0.6 },
  paint: { name: 'Cold beige paint', color: '#d1cdc5', relief: 'plaster_n', size: [0.5, 0.5], rough: 0.92, bump: 0.35 },
  ceiling: { name: 'White ceiling', color: '#efeeea', rough: 0.95 },
  brick: { name: 'Center-cut brick veneer', map: 'brick', color: '#a18e86', size: [2.08, 1.2], rough: 0.9, bump: 1, graze: 2.6 },
  green: { name: 'Dark green glazed tile', map: 'green', size: [1.2, 1.2], rough: 0.16, bump: 0.5 },
  greenpaint: { name: 'Dark green paint', color: '#38483c', relief: 'plaster_n', size: [0.5, 0.5], rough: 0.85, bump: 0.35 },
  olivepaint: { name: 'Muted olive green paint', color: '#3f412e', relief: 'plaster_n', size: [0.5, 0.5], rough: 0.88, bump: 0.35 },
  burgundy: { name: 'Burgundy plaster', map: 'cloud', relief: 'plaster_n', color: '#6a3a3d', size: [1.6, 1.6], rough: 0.6, bump: 0.3 },
  cement: { name: 'Grey micro-cement', map: 'cloud', relief: 'plaster_n', color: '#8d8a84', size: [1.4, 1.4], rough: 0.6, bump: 0.4 },
  slats: { name: 'Beige-grey slats', color: '#aaa59b', rough: 0.8 },
  // wood
  walnut: { name: 'Walnut', map: 'walnut', color: '#dcd8d6', size: [0.9, 2.4], rough: 0.42, bump: 0.5, wood: true },
  cherry: { name: 'Cherry, stained darker', map: 'cherry', color: '#6a544a', size: [0.9, 2.4], rough: 0.36, bump: 0.4, wood: true },
  // textiles
  olive: { name: 'Olive corduroy', map: 'cord', relief: 'cord_n', color: '#6f6b3c', size: [0.13, 0.13], rough: 1, bump: 0.9, sheen: '#a19c69' },
  teal: { name: 'Blue-green woven fabric', map: 'linen', relief: 'linen_n', color: '#475e5c', size: [0.07, 0.07], rough: 1, bump: 0.9, sheen: '#86a09e' },
  rust: { name: 'Rust corduroy', map: 'cord', relief: 'cord_n', color: '#a9502c', size: [0.11, 0.11], rough: 1, bump: 0.9, sheen: '#e08d5c' },
  olivebed: { name: 'Olive linen', map: 'linen', relief: 'linen_n', color: '#6d6b46', size: [0.06, 0.06], rough: 1, bump: 0.6 },
  curtain: { name: 'Olive curtain', map: 'linen', relief: 'linen_n', color: '#504f37', size: [0.06, 0.06], rough: 1, bump: 0.6 },
  linenwhite: { name: 'White linen', map: 'linen', relief: 'linen_n', color: '#f4f0e8', size: [0.06, 0.06], rough: 1, bump: 0.5 },
  fleece: { name: 'Sheepskin', map: 'linen', relief: 'linen_n', color: '#efe5d3', size: [0.05, 0.05], rough: 1, bump: 1, sheen: '#fff3df' },
  rugsand: { name: 'Sand-coloured wool rug', map: 'linen', relief: 'linen_n', color: '#b7a88f', size: [0.12, 0.12], rough: 1, bump: 1 },
  matdark: { name: 'Dark doormat', map: 'linen', relief: 'linen_n', color: '#4b443b', size: [0.08, 0.08], rough: 1, bump: 1 },
  rugblue: { name: 'Blue wool rug', map: 'linen', relief: 'linen_n', color: '#47566f', size: [0.12, 0.12], rough: 1, bump: 1 },
  // stone, ceramic, metal
  quartz: { name: 'White quartz worktop', map: 'cloud', color: '#f6f2ea', size: [1.1, 1.1], rough: 0.25 },
  glaze: { name: 'Red-brown glazed stove tile', map: 'glaze', size: [1.2, 1.2], rough: 0.14, bump: 0.22 },
  grout: { name: 'Stove joints', color: '#6b5648', rough: 0.95 },
  steel: { name: 'Brushed steel', color: '#a19e98', rough: 0.36, metal: 1 },
  ceramic: { name: 'White ceramic', color: '#f3f2ee', rough: 0.12 },
  pvc: { name: 'White PVC', color: '#e6e7e5', rough: 0.35 },
  black: { name: 'Black metal', color: '#1d1c1b', rough: 0.42, metal: 0.3 },
  nickel: { name: 'Polished nickel', color: '#b3b4b6', rough: 0.12, metal: 1 },
  brass: { name: 'Brushed brass', color: '#b48a4c', rough: 0.34, metal: 1 },
  brassmatt: { name: 'Satin brass', color: '#c0924f', rough: 0.5, metal: 0.3 },
  iron: { name: 'Cast iron', color: '#232221', rough: 0.55, metal: 0.4 },
  flue: { name: 'Flue pipe, dark grey steel', color: '#383532', rough: 0.55, metal: 0.1 },
  logend: { name: 'Cut wood', color: '#b5905f', rough: 0.95 },
  gap: { name: 'Shadow gap', color: '#0d0a08', rough: 1 },
  lacquer: { name: 'Beige lacquer, like the walls', color: '#cbc6bc', rough: 0.5 },
  white: { name: 'White lacquer', color: '#ebe9e3', rough: 0.4 },
  coral: { name: 'Coral shell', color: '#d9604f', rough: 0.45 },
  piano: { name: 'Piano, dark walnut', map: 'walnut', color: '#8a7468', size: [0.9, 2.4], rough: 0.2, bump: 0.15, wood: true },
  keys: { name: 'Piano keys', color: '#efece2', rough: 0.25 }, ebony: { name: 'Black keys', color: '#121110', rough: 0.3 }, sheet: { name: 'Sheet music', color: '#ddd8ca', rough: 0.9 },
  screen: { name: 'TV', color: '#08090a', rough: 0.22, shine: 0.35 }, fireglass: { name: 'Stove glass', color: '#0b0908', rough: 0.08 }, firebrick: { name: 'Fire bricks', color: '#3b2a20', rough: 0.95 }, charred: { name: 'Burning logs', color: '#2b1d15', rough: 0.95 }, log: { name: 'Firewood', color: '#7a5a3c', rough: 0.95 },
  pot: { name: 'Clay pot', color: '#b9a893', rough: 0.85 }, soil: { name: 'Soil', color: '#33271d', rough: 1 }, leaf: { name: 'Leaves', color: '#3d5a2d', rough: 0.5, double: true },
  vase: { name: 'Vase', color: '#4c5a40', rough: 0.3 }, dried: { name: 'Dried flowers', color: '#b08a5a', rough: 0.9, double: true },
  cliffs: { name: 'Painting', map: 'cliffs', fit: true, rough: 0.65 }, rustsea: { name: 'Painting', map: 'rustsea', fit: true, rough: 0.6 }, mountains: { name: 'Painting', map: 'mountains', fit: true, rough: 0.6 }, redpeak: { name: 'Painting', map: 'redpeak', fit: true, rough: 0.65 },
  tealpeak: { name: 'Painting', map: 'tealpeak', fit: true, rough: 0.65 }, campfire: { name: 'Painting', map: 'campfire', fit: true, rough: 0.55 }, sunnypath: { name: 'Painting', map: 'sunnypath', fit: true, rough: 0.6 },
  print1: { name: 'Print', map: 'print1', fit: true, rough: 0.5 }, print2: { name: 'Print', map: 'print2', fit: true, rough: 0.5 }, print3: { name: 'Print', map: 'print3', fit: true, rough: 0.5 },
  // outside
  exterior: { name: 'Facade', color: '#d5d0c5', rough: 0.95 }, landing: { name: 'Concrete outside', map: 'cloud', relief: 'plaster_n', color: '#bdb8ae', size: [1.4, 1.4], rough: 0.9, bump: 0.3 }, deck: { name: 'Wooden deck', map: 'deck', size: [0.56, 0.56], rough: 0.8, bump: 0.5 }, pavers: { name: 'Grey pavers', map: 'pavers', size: [1.6, 1.6], rough: 0.95 },
  slab: { name: 'Cut through the wall', color: '#3a3733', rough: 1 }, tank: { name: 'Oil tank', color: '#93402b', rough: 0.8 },
  stringer: { name: 'White stair wall', color: '#e4e0d8', rough: 0.85 },
  // lamps: glow is how bright they look, day and evening
  globe: { name: 'Opal glass lamp', color: '#ffe6c4', rough: 0.3, glow: [0.35, 3.2] }, bulb: { name: 'Lamp', color: '#ffd9a3', rough: 0.5, glow: [0.9, 7] }, strip: { name: 'Light strip', color: '#ffce8c', rough: 0.5, glow: [1.1, 8] },
  // see-through and mirrors, drawn separately
  glass: { name: 'Glass' }, mirror: { name: 'Mirror' },
};
// Which finish each room gets.
export const rooms = {
  P1: ['paint', 'tile'], P3: ['paint', 'tile'], P4: ['green', 'tile'], P5: ['paint', 'tile'], P7: ['paint', 'tile'], P8: ['paint', 'tile'],
  N1: ['paint', 'floor'], N2: ['burgundy', 'tile'], N3: ['paint', 'floor'], N4: ['paint', 'floor'], N5: ['paint', 'floor'],
  K1: ['paint', 'oldtile'], K2: ['paint', 'oldtile'],
};
// Building parts.
export const parts = { reveal: 'paint', frame: 'pvc', darkframe: 'pvc', casing: 'walnut', door: 'walnut', tile: 'oldtile', glassblock: 'glass' };
export const finish = (key) => { const [a, r] = key.split(':'); return r ? rooms[r][a === 'wall' ? 0 : 1] : parts[a] ?? a; };
