// seasons.js: colours, light and starting materials for each part of the shop, built from the Seasons of Ireland brand colours.
// colours: [name, hex, role]. Anchors carry the room, mids warm it up, pops are used in small doses.
// extra: in the strip of the season, but not on its starting board.
// Add a line to items and it appears in the library. id, look, params and scale work as in the palette file; use says where it goes.
const L = (name, use, id, look, params, more = {}) => ({ name, use, id, look, ...(params ? { params } : {}), ...more });
const paint = (base, gloss) => ({ base, gloss, app: 2, texture_: gloss > .6 ? .08 : .2, fade: .05 });
const MOSS = '#646f4b', SAGE = '#a9b56f', TIMBER = '#835431', CREAM = '#f4ebd4', HONEY = '#e8bd81', CORAL = '#f79a6b', RED = '#c2362b';
const timber = { light: '#9a683f', dark: '#5c3820' };
export const SECTIONS = [
  { key: 'shop', label: 'Whole shop', board: 'Seasons of Ireland', bg: '#d8cbac', light: 'overcast', note: 'warm and even, with a soft glow near the shelves, 3000 K',
    colours: [['Moss', MOSS, 'brand, anchor'], ['Cream', CREAM, 'brand, anchor'], ['Timber', TIMBER, 'brand, anchor'], ['Sage', SAGE, 'brand, mid'], ['Honey', HONEY, 'brand, mid'], ['Coral', CORAL, 'brand, pop'], ['Umbrella', RED, 'small pop']], items: [
    L('Moss plaster', 'Main walls', 'limewash', undefined, { base: '#646f4b', wash: '#7d8860', brush: .4, cloud: .6 }),
    L('Cream bouclé', 'Seating', 'boucle', undefined, { c1: '#fbf4e2', c2: '#eadfc4' }),
    L('Cream terrazzo', 'Main floor', 'terrazzo', undefined, { base: '#efe5cd', c1: '#a9b56f', c2: '#c98a5c', c3: '#835431', size: 11, fill: .38 }),
    L('Shopfront timber', 'Shelving, sign, counter', 'planks', undefined, timber),
    L('Sage felt', 'Wall panels, curtains', 'felt', undefined, { c1: '#b0b980', c2: '#ccd1a8', mel: .5, fuzz: .7 }),
    L('Rainy glass', 'Partitions, windows', 'rainglass', 'Soft day'),
    L('Honey lacquer', 'Plinths, display tables', 'paint', undefined, paint(HONEY, .6)),
    L('Moss glazed tile', 'Till, slick walls', 'zellige', undefined, { c1: '#6d7a50', c2: '#4d5839', grout: '#cfc4a4', count: 5, vary: .55, glaze: 1 }),
    L('Cream Aran', 'Cushions, soft panels', 'aran', undefined, { c1: '#fbf4e4', c2: '#e4d8bb' }),
    L('Coral lacquer', 'Signposts, small accents', 'paint', undefined, paint('#f08a5a', .85)),
  ] },
  { key: 'spring', label: 'Spring', board: 'Spring', bg: '#dfe0bf', light: 'spring', note: 'fresh skylight dappled through leaves, 3500 K',
    colours: [['Sage', SAGE, 'brand, anchor'], ['Cream', CREAM, 'brand, anchor'], ['Moss', MOSS, 'brand, anchor'], ['Clover', '#6f9450', 'mid'], ['Primrose', '#f0d488', 'mid'], ['Blossom', '#f3bfa4', 'mid'], ['Rain', '#afc8c8', 'relief'], ['Coral', CORAL, 'pop']], items: [
    L('Sage plaster', 'Zone wall', 'limewash', undefined, { base: '#a9b56f', wash: '#c0ca8f', brush: .4, cloud: .55 }),
    L('Synthetic grass', 'Floor, displays', 'turf', 'Shop lawn', undefined, { extra: true }),
    L('Clover moss', 'Feature wall', 'moss', undefined, { c1: '#a3b85e', c2: '#6a8443', c3: '#2f4023' }),
    L('Blossom bouclé', 'Seating', 'boucle', undefined, { c1: '#f6cdb5', c2: '#d99f82', mel: .5 }),
    L('Primrose glaze', 'Slick wall', 'rainwall', undefined, { base: '#f0d488', shade: '#d3b05c', made: 1, count: 4, rain: .5, runs: .4 }),
    L('Pale oak', 'Shelving', 'planks', undefined, { light: '#dfc399', dark: '#b8925f' }),
    L('Rainy glass', 'Partitions', 'rainglass', 'Soft day'),
    L('Clover lacquer', 'Plinths', 'paint', undefined, paint('#6f9450', .8)),
    L('Meadow terrazzo', 'Floor', 'terrazzo', undefined, { base: '#f1e9d3', c1: '#a9b56f', c2: '#f0b795', c3: '#e8cd86', size: 11, fill: .4 }),
    L('Coral velvet', 'Cushions, small accents', 'velvet', undefined, { base: '#d9714a', tip: '#f9b593', crush: .15 }),
    L('Soft rain linen', 'Curtains', 'linen', undefined, { warp: '#c4d6d2', weft: '#a3bdb9', slub: .5 }),
  ] },
  { key: 'summer', label: 'Summer', board: 'Summer', bg: '#e6c493', light: 'summer', note: 'low golden sun and warm glow, 2700 K',
    colours: [['Honey', HONEY, 'brand, anchor'], ['Cream', CREAM, 'brand, anchor'], ['Timber', TIMBER, 'brand, anchor'], ['Terracotta', '#c66f45', 'mid'], ['Sand', '#ecd6a8', 'mid'], ['Sage', SAGE, 'relief'], ['Coral', CORAL, 'brand, pop'], ['Umbrella', RED, 'small pop']], items: [
    L('Honey plaster', 'Zone wall', 'limewash', undefined, { base: '#e3b475', wash: '#f0cd9a', brush: .4, cloud: .6 }),
    L('Honey corduroy', 'Seating', 'corduroy', undefined, { base: '#c48f4c', tip: '#f0cb92', wales: 12 }),
    L('Terracotta tile', 'Slick wall, counter', 'zellige', undefined, { c1: '#c66f45', c2: '#a1532f', grout: '#e6cda4', count: 4, vary: .5, glaze: 1 }),
    L('Toasted shearling', 'Seating, soft walls', 'shearling', undefined, { c1: '#f2e2c0', c2: '#cda673' }),
    L('Woven rattan', 'Baskets, screens', 'basket', 'Rattan weave'),
    L('Sage mosaic', 'Fitting rooms, niches', 'mosaic', undefined, { c1: '#a9b56f', c2: '#8b9857', grout: '#ecdcb6', count: 8, glaze: 1 }),
    L('Backlit honey', 'Light panel', 'lit', undefined, { base: '#e9b266', lamp: '#ffe6bd' }),
    L('Warm travertine', 'Floor', 'travertine', undefined, { base: '#ead4ab', band: '#cfa672' }),
    L('Coral lacquer', 'Small accents', 'paint', undefined, paint('#f28d5d', 1)),
    L('Awning stripe', 'Fitting room curtains', 'check', undefined, { c1: '#f6ecd6', c2: '#e08d61', pattern: 4, reps: 2 }),
  ] },
  { key: 'autumn', label: 'Autumn', board: 'Autumn', bg: '#6b4a30', light: 'autumn', note: 'one round skylight, amber glow from the shelves, 2400 K',
    colours: [['Timber', TIMBER, 'brand, anchor'], ['Deep moss', '#454e34', 'anchor'], ['Cream', CREAM, 'brand, anchor'], ['Rust', '#b4602f', 'mid'], ['Bracken', '#cf9a4e', 'mid'], ['Heather', '#9a7680', 'mid'], ['Umbrella', RED, 'pop']], items: [
    L('Bracken lacquer', 'Plinth, display tables', 'paint', undefined, paint('#d79a48', .55)),
    L('Bark', 'Column cladding', 'bark', undefined, { ridge: '#94694a', fissure: '#33211a', growth: '#7f8a48', mossy: .3 }),
    L('Conker leather', 'Seating', 'leather', undefined, { base: '#87472a', dark: '#46200f', wax: .7, grain: 70 }),
    L('Moss and honey tweed', 'Wall panels, seating', 'tweed', undefined, { warp: '#565f3c', weft: '#8d9361', fleck: '#e8bd81', flecks: .6 }),
    L('Wet leaf tile', 'Slick wall', 'rainwall', undefined, { base: '#b4602f', shade: '#874020', made: 1, count: 5, rain: .6, runs: .5 }),
    L('Amber glass', 'Partitions, lamps', 'glass', 'Amber', { reeds: 10 }),
    L('Forest floor moss', 'Planting, plinth tops', 'moss', 'Forest floor'),
    L('Hammered copper', 'Rails, details', 'hammered', 'Copper'),
    L('Umbrella wool', 'Small accents', 'felt', undefined, { c1: '#bd3a2d', c2: '#d96a52', mel: .4 }),
    L('Dark timber', 'Shelving, floor', 'planks', undefined, { light: '#6e4529', dark: '#3e2414' }),
  ] },
  { key: 'winter', label: 'Winter', board: 'Winter', bg: '#eef2f3', light: 'winter', note: 'bright, soft snow light with one candle-warm lamp, 3500 K',
    colours: [['Night moss', '#333c2a', 'anchor'], ['Oat', '#e6dabb', 'brand, anchor'], ['Pine', '#41593f', 'anchor'], ['Moss', MOSS, 'brand, mid'], ['Lichen', '#bcc5a0', 'mid'], ['Frost', '#dde1d2', 'relief'], ['Candle', '#e3b05e', 'pop'], ['Umbrella', RED, 'pop']], items: [
    L('Snow', 'Floor, displays', 'snow', 'Soft snow', undefined, { extra: true }),
    L('Rain pool panel', 'Feature wall', 'ripple', undefined, { deep: '#263424', shallow: '#5d7a55', light_: '#dbe6c4', made: 0, lines: .45 }),
    L('Moss velvet', 'Curtains, seating', 'velvet', undefined, { base: '#46522f', tip: '#93a06a', crush: .25 }, { shape: 'swatch' }),
    L('Rippled brass', 'Ceiling, counter', 'ripple', 'Rippled brass'),
    L('Oat Aran', 'Soft wall panels', 'aran', undefined, { c1: '#f6eedb', c2: '#dccfae' }),
    L('Cream fleece', 'Furry seating, walls', 'fleece', undefined, { c1: '#f7f0df', c2: '#d9cbaa', length_: .65, curl: .6 }),
    L('Water glass', 'Partitions', 'ripple', 'Water glass'),
    L('Lichen bouclé', 'Seating', 'boucle', undefined, { c1: '#d2d4bb', c2: '#a9ad90', mel: .5 }),
    L('Wet slate', 'Floor', 'slate', 'Puddles', { base: '#4b4e42', tint: '#5d6350' }),
    L('Umbrella satin', 'Small accents', 'satin', undefined, { base: '#b5322a', shot: '#64160f', gloss: .85 }),
    L('Candle brass', 'Rails, details', 'hammered', 'Brass'),
  ] },
];
export const boardOf = key => { const s = SECTIONS.find(x => x.key === key) || SECTIONS[0]; return { name: s.board, bg: s.bg, light: s.light, items: s.items.filter(i => !i.extra) }; };
