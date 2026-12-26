// world-map.js — the open world itself: a 3200x2400 map with five visually
// distinct districts joined by a visible road network. Pure data + collision
// queries (no DOM), so it is shared by rendering, logic and headless tests.
//
//   Pinewood Forest (NW) ── Mirror Lake + Lighthouse (N) ── Sunken Ruins (NE)
//            │                        │                            │
//        Embervale Village (SW) ──────┴────── Golden Dunes (SE) ───┘

import { mulberry, clamp } from './util.js';

export const VIEW_W = 1200, VIEW_H = 675;          // canvas viewport
export const WORLD_W = 3200, WORLD_H = 2400;       // whole open world

export const DISTRICTS = [
  { id: 'forest',  name: 'Pinewood Forest', x: 430,  y: 520,  color: '#2e6b3a', label: '🌲 Pinewood Forest' },
  { id: 'lake',    name: 'Mirror Lake',     x: 1580, y: 470,  color: '#3f9fd8', label: '🌊 Mirror Lake' },
  { id: 'ruins',   name: 'Sunken Ruins',    x: 2680, y: 620,  color: '#8a7f9e', label: '🏛 Sunken Ruins' },
  { id: 'village', name: 'Embervale',       x: 890,  y: 1650, color: '#e0a83c', label: '🏡 Embervale Village' },
  { id: 'dunes',   name: 'Golden Dunes',    x: 2450, y: 1900, color: '#e8c268', label: '🏜 Golden Dunes' },
];

export const LAKE = { x: 1580, y: 470, rx: 580, ry: 310 };
export const FOUNTAIN = { x: 890, y: 1700, r: 74 };
export const ANCIENT_TREE = { x: 430, y: 400, r: 46 };
export const LIGHTHOUSE = { x: 2245, y: 420, r: 44 };
export const ARENA = { x: 2680, y: 640, r: 270 };          // boss arena in the ruins
export const OASIS = { x: 2450, y: 1930, rx: 170, ry: 105 };
export const DOCK = { x: 1536, y: 640, w: 92, h: 230 };    // walkable pier into the lake
export const HORSE_HOME = { x: 1560, y: 1760 };            // paddock by the village stable

/** Road network: polylines connecting every district and landmark. */
export const ROADS = [
  // village -> pinewood forest
  [[850, 1600], [720, 1280], [580, 980], [480, 700], [445, 545]],
  // pinewood -> mirror lake west shore
  [[445, 545], [760, 450], [1020, 470]],
  // village -> lake dock (the main north road)
  [[930, 1620], [1120, 1320], [1300, 1020], [1440, 820], [1560, 850]],
  // lake south shore -> lighthouse -> ruins gate
  [[1560, 850], [1900, 820], [2160, 640], [2245, 540]],
  [[2245, 540], [2420, 760], [2620, 900], [2680, 920]],
  // village -> golden dunes (east road)
  [[980, 1760], [1420, 1980], [1880, 1980], [2240, 1940], [2450, 1900]],
  // dunes -> ruins (the long eastern climb)
  [[2450, 1900], [2620, 1520], [2690, 1140], [2680, 920]],
  // village main street
  [[560, 1630], [890, 1630], [1240, 1630]],
];

export const SIGNPOSTS = [
  { x: 1010, y: 1560, lines: ['← Embervale', 'Mirror Lake ↑'] },
  { x: 560,  y: 1010, lines: ['🌲 Pinewood ↑', 'Embervale ↓'] },
  { x: 2050, y: 730,  lines: ['🗼 Lighthouse ↑', '🏛 Ruins →'] },
  { x: 1900, y: 1880, lines: ['← Embervale', '🏜 Dunes →'] },
  { x: 2620, y: 1010, lines: ['🏛 Sunken Ruins ↑', '🏜 Dunes ↓'] },
  { x: 1360, y: 1660, lines: ['🐴 Stable →', '🏡 Village ←'] },
];

/** Buildings. Inn + smithy are enterable; cottages and the stable dress the village. */
export const BUILDINGS = [
  { id: 'inn',     name: 'The Sleepy Fox Inn',    x: 430,  y: 1310, w: 340, h: 235, wall: '#f0dcb2', wallD: '#d9bd8a', roof: '#b8432f', roofD: '#8f3122', doorX: 600,  doorY: 1545, enterable: true,  sign: '🦊 INN' },
  { id: 'smith',   name: 'Ember & Anvil Smithy',  x: 1030, y: 1310, w: 340, h: 235, wall: '#d8cbb6', wallD: '#b8a78c', roof: '#4a4f5e', roofD: '#353a47', doorX: 1200, doorY: 1545, enterable: true,  sign: '⚒ SMITHY' },
  { id: 'cottage1', name: '', x: 430,  y: 1880, w: 270, h: 190, wall: '#ecd6ac', wallD: '#d3b57f', roof: '#7a5a30', roofD: '#5e4423', doorX: 565,  doorY: 2070, locked: true },
  { id: 'cottage2', name: '', x: 1030, y: 1880, w: 270, h: 190, wall: '#e2d0a4', wallD: '#c6ab74', roof: '#5e7a3a', roofD: '#47602c', doorX: 1165, doorY: 2070, locked: true },
  { id: 'stable',  name: 'Village Stable', x: 1440, y: 1380, w: 290, h: 190, wall: '#c9a06a', wallD: '#a87f4c', roof: '#8a5a33', roofD: '#6b4425', doorX: 1585, doorY: 1570, stable: true, sign: '🐴 STABLE' },
];

/** Three braziers around the ruins arena — light all three to wake the golem. */
export const BEACONS = [
  { id: 0, x: 2385, y: 430 }, { id: 1, x: 2680, y: 285 }, { id: 2, x: 2975, y: 430 },
];

/** Broken pillars ringing the arena (also colliders). */
export const PILLARS = [];
for (let i = 0; i < 10; i++) {
  const a = i / 10 * Math.PI * 2 + 0.31;
  PILLARS.push({ x: ARENA.x + Math.cos(a) * 320, y: ARENA.y + Math.sin(a) * 320,
                 h: 90 + ((i * 53) % 130), broken: i % 3 === 0 });
}
export const RUIN_GATE = { x: 2680, y: 930 };

/* ---------------- deterministic decoration ---------------- */
const rng = mulberry(20261226);

function distToSegment(px, py, ax, ay, bx, by) {
  const dx = bx - ax, dy = by - ay, len2 = dx * dx + dy * dy || 1;
  const t = clamp(((px - ax) * dx + (py - ay) * dy) / len2, 0, 1);
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
}
export function distToRoads(x, y) {
  let best = 1e9;
  for (const road of ROADS)
    for (let i = 0; i < road.length - 1; i++)
      best = Math.min(best, distToSegment(x, y, road[i][0], road[i][1], road[i + 1][0], road[i + 1][1]));
  return best;
}
export const inLake = (x, y, pad = 0) => {
  const dx = (x - LAKE.x) / (LAKE.rx + pad), dy = (y - LAKE.y) / (LAKE.ry + pad);
  return dx * dx + dy * dy < 1;
};
export const inOasis = (x, y, pad = 0) => {
  const dx = (x - OASIS.x) / (OASIS.rx + pad), dy = (y - OASIS.y) / (OASIS.ry + pad);
  return dx * dx + dy * dy < 1;
};
export const inDunes = (x, y) => x > 1980 && y > 1420;
export const inRuins = (x, y) => x > 2280 && y < 1080;
const inBuilding = (x, y, pad) => BUILDINGS.some(b =>
  x > b.x - pad && x < b.x + b.w + pad && y > b.y - pad && y < b.y + b.h + pad);
const inVillage = (x, y) => x > 330 && x < 1820 && y > 1180 && y < 2240;

export const DECOR = { pines: [], trees: [], flowers: [], grass: [], rocks: [], bushes: [],
                       cacti: [], palms: [], mushrooms: [], reeds: [], lamps: [], fences: [] };

for (let i = 0; i < 900; i++) {                       // dense pinewood, NW
  const x = 50 + rng() * 900, y = 60 + rng() * 1080;
  if (distToRoads(x, y) < 78 || Math.hypot(x - ANCIENT_TREE.x, y - ANCIENT_TREE.y) < 190) continue;
  DECOR.pines.push({ x, y, s: 0.85 + rng() * 0.75, hue: rng() });
}
for (let i = 0; i < 1500; i++) {                      // round trees elsewhere
  const x = 50 + rng() * (WORLD_W - 100), y = 60 + rng() * (WORLD_H - 120);
  if (inLake(x, y, 36) || inOasis(x, y, 30) || distToRoads(x, y) < 80 || inBuilding(x, y, 30)) continue;
  if (inVillage(x, y) && rng() < 0.82) continue;      // keep the village open & readable
  if (inDunes(x, y) || inRuins(x, y)) continue;       // dunes/ruins get their own flora
  if (x < 980 && y < 1180) continue;                  // that's pinewood
  DECOR.trees.push({ x, y, s: 0.8 + rng() * 0.7, hue: rng(), blossom: rng() < 0.14 });
}
for (let i = 0; i < 2600; i++) {
  const x = rng() * WORLD_W, y = rng() * WORLD_H;
  if (inLake(x, y, 6) || inOasis(x, y, 6) || distToRoads(x, y) < 52 || inDunes(x, y) || inRuins(x, y)) continue;
  DECOR.flowers.push({ x, y, c: ['#ff8fb2', '#ffd166', '#ffffff', '#c39bff', '#ff7a59'][i % 5], s: 0.8 + rng() * 0.7 });
}
for (let i = 0; i < 3200; i++) {
  const x = rng() * WORLD_W, y = rng() * WORLD_H;
  if (inLake(x, y, 2) || inOasis(x, y, 2) || inDunes(x, y)) continue;
  DECOR.grass.push({ x, y, s: 0.7 + rng() * 0.9, dry: inRuins(x, y) });
}
for (let i = 0; i < 240; i++) {
  const x = 50 + rng() * (WORLD_W - 100), y = 60 + rng() * (WORLD_H - 120);
  if (inLake(x, y, 14) || distToRoads(x, y) < 66 || inBuilding(x, y, 16)) continue;
  DECOR.rocks.push({ x, y, s: 0.6 + rng() * 1.1, ruin: inRuins(x, y), sand: inDunes(x, y) });
}
for (let i = 0; i < 420; i++) {
  const x = 50 + rng() * (WORLD_W - 100), y = 60 + rng() * (WORLD_H - 120);
  if (inLake(x, y, 18) || inOasis(x, y, 14) || distToRoads(x, y) < 64 || inBuilding(x, y, 22) || inDunes(x, y)) continue;
  DECOR.bushes.push({ x, y, s: 0.7 + rng() * 0.8, hue: rng() });
}
for (let i = 0; i < 130; i++) {                       // cacti in the dunes
  const x = 2050 + rng() * 1080, y = 1480 + rng() * 860;
  if (inOasis(x, y, 60) || distToRoads(x, y) < 80) continue;
  DECOR.cacti.push({ x, y, s: 0.8 + rng() * 0.9, arms: 1 + (i % 2) });
}
for (let i = 0; i < 9; i++) {                         // palms around the oasis
  const a = i / 9 * Math.PI * 2 + 0.4;
  DECOR.palms.push({ x: OASIS.x + Math.cos(a) * (OASIS.rx + 46), y: OASIS.y + Math.sin(a) * (OASIS.ry + 40),
                     s: 0.9 + rng() * 0.5, lean: Math.cos(a) * 0.5 });
}
for (let i = 0; i < 90; i++) {                        // glowing mushrooms, deep forest
  const x = 60 + rng() * 860, y = 80 + rng() * 1020;
  if (distToRoads(x, y) < 60) continue;
  DECOR.mushrooms.push({ x, y, s: 0.7 + rng() * 0.8, c: i % 3 ? '#ff6b6b' : '#6be8ff' });
}
for (let i = 0; i < 46; i++) {                        // reeds on the lake shore
  const a = i / 46 * Math.PI * 2 + rng() * 0.1;
  DECOR.reeds.push({ x: LAKE.x + Math.cos(a) * (LAKE.rx + 6), y: LAKE.y + Math.sin(a) * (LAKE.ry + 5), s: 0.8 + rng() * 0.6 });
}
DECOR.lamps.push(
  { x: 790, y: 1610 }, { x: 990, y: 1610 }, { x: 790, y: 1800 }, { x: 990, y: 1800 },
  { x: 520, y: 1600 }, { x: 1280, y: 1600 }, { x: 1120, y: 1290 }, { x: 1440, y: 845 },
  { x: 1900, y: 760 }, { x: 2620, y: 980 }, { x: 1880, y: 1920 }, { x: 560, y: 1030 });
for (let x = 1400; x <= 1730; x += 42) {              // horse paddock fence (gap on west side)
  DECOR.fences.push({ x, y: 1650 }, { x, y: 1900 });
}
for (let y = 1692; y <= 1900; y += 42) DECOR.fences.push({ x: 1730, y });

/* Canopy clearance: roads are 96px wide (48 half-width) but a round tree's
   canopy reaches ~114px from its trunk, a pine ~69px, a cactus arm ~60px.
   Generation only kept trunks 78-80px from road centers, so canopies south
   of a road hung right over riders on it. Post-filter (after all RNG use,
   so every other decor placement is unchanged) keeps canopies off the
   road centerline: roads read as routes and riders stay visible. */
DECOR.trees = DECOR.trees.filter(t => distToRoads(t.x, t.y) >= 130);
DECOR.pines = DECOR.pines.filter(t => distToRoads(t.x, t.y) >= 108);
DECOR.cacti = DECOR.cacti.filter(c => distToRoads(c.x, c.y) >= 124);
DECOR.palms = DECOR.palms.filter(p => distToRoads(p.x, p.y) >= 64);

/* ---------------- collision ---------------- */
/** Can a character stand at (x,y) in the open world? */
export function worldBlocked(x, y) {
  if (x < 46 || y < 60 || x > WORLD_W - 46 || y > WORLD_H - 30) return true;
  for (const b of BUILDINGS)
    if (x > b.x - 8 && x < b.x + b.w + 8 && y > b.y + 26 && y < b.y + b.h + 6) return true;
  const onDock = x > DOCK.x && x < DOCK.x + DOCK.w && y > DOCK.y && y < DOCK.y + DOCK.h;
  if (inLake(x, y, -14) && !onDock) return true;
  if (inOasis(x, y, -18)) return true;
  if (Math.hypot(x - FOUNTAIN.x, y - FOUNTAIN.y) < FOUNTAIN.r + 12) return true;
  if (Math.hypot(x - ANCIENT_TREE.x, y - ANCIENT_TREE.y) < ANCIENT_TREE.r) return true;
  if (Math.hypot(x - LIGHTHOUSE.x, y - LIGHTHOUSE.y) < LIGHTHOUSE.r) return true;
  for (const p of PILLARS) if (Math.hypot(x - p.x, y - p.y) < 34) return true;
  for (const b of BEACONS) if (Math.hypot(x - b.x, y - b.y) < 30) return true;
  return false;
}

/** Interior bounds (inn / smithy share one room layout). */
export function interiorBlocked(x, y) {
  return x < 90 || x > VIEW_W - 90 || y < 300 || y > VIEW_H - 56;
}
