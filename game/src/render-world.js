// render-world.js — painting the open world: five district terrains, the road
// network, Mirror Lake, detailed buildings, landmarks (fountain, lighthouse,
// Ancient Tree, ruins gate + beacons, oasis), depth-sorted entities, ambient
// petals/fireflies and warm sunlight. Everything is procedural canvas art.

import { clamp, dist } from './util.js';
import { VIEW_W, VIEW_H, WORLD_W, WORLD_H, DISTRICTS, ROADS, SIGNPOSTS, BUILDINGS,
         BEACONS, PILLARS, LAKE, OASIS, DOCK, FOUNTAIN, ANCIENT_TREE, LIGHTHOUSE,
         ARENA, RUIN_GATE, DECOR } from './world-map.js';
import { NPCS, HERO_LOOK } from './character.js';
import { currentObjective } from './quests.js';
import { px, rr, ell, circ, shadow, labelPill, nameTag, questMark,
         drawPerson, drawHorse, drawSlime, drawBoss } from './render-characters.js';

export function cameraFor(G) {
  let cx = G.camOverride ? G.camOverride.x : G.px;
  let cy = G.camOverride ? G.camOverride.y : G.py - 30;
  cx = clamp(cx - VIEW_W / 2, 0, WORLD_W - VIEW_W);
  cy = clamp(cy - VIEW_H / 2, 0, WORLD_H - VIEW_H);
  if (G.shake > 0) { cx += (Math.random() - 0.5) * G.shake; cy += (Math.random() - 0.5) * G.shake; }
  return { x: cx, y: cy };
}

export function drawWorld(ctx, G, t) {
  const cam = cameraFor(G);
  const inView = (x, y, m) => x > cam.x - (m || 90) && x < cam.x + VIEW_W + (m || 90) &&
                              y > cam.y - (m || 90) && y < cam.y + VIEW_H + (m || 90);
  ctx.save();
  ctx.translate(-cam.x, -cam.y);

  drawTerrain(ctx, cam, t);
  drawRoads(ctx, cam);
  drawLakeAndOasis(ctx, t, inView);
  drawPlazas(ctx, G, t);
  drawGroundDecor(ctx, cam, t, inView);
  drawPickups(ctx, G, t, inView);
  drawQuestTrail(ctx, G, t);
  drawEntities(ctx, G, t, inView);
  drawAmbient(ctx, cam, t);
  ctx.restore();

  // warm sunlight wash + vignette (screen space)
  const sun = ctx.createLinearGradient(0, 0, VIEW_W, VIEW_H);
  sun.addColorStop(0, 'rgba(255,214,130,.16)');
  sun.addColorStop(0.5, 'rgba(255,214,130,0)');
  sun.addColorStop(1, 'rgba(60,40,90,.10)');
  ctx.fillStyle = sun; ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  const vg = ctx.createRadialGradient(VIEW_W / 2, VIEW_H / 2, VIEW_H * 0.46, VIEW_W / 2, VIEW_H / 2, VIEW_H * 1.02);
  vg.addColorStop(0, 'rgba(20,16,40,0)'); vg.addColorStop(1, 'rgba(20,16,40,.34)');
  ctx.fillStyle = vg; ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  if (G.hurtT > 0) { ctx.fillStyle = 'rgba(220,40,40,' + (G.hurtT * 0.55) + ')'; ctx.fillRect(0, 0, VIEW_W, VIEW_H); }
  return cam;
}

/* ================= terrain & districts ================= */
function drawTerrain(ctx, cam, t) {
  const g = ctx.createLinearGradient(cam.x, cam.y, cam.x + VIEW_W, cam.y + VIEW_H);
  g.addColorStop(0, '#86c45e'); g.addColorStop(0.55, '#74b653'); g.addColorStop(1, '#5f9e46');
  ctx.fillStyle = g; ctx.fillRect(cam.x, cam.y, VIEW_W, VIEW_H);

  // mown-meadow checker + dappled light pools
  const tile = 120;
  for (let gx = Math.floor(cam.x / tile); gx * tile < cam.x + VIEW_W; gx++)
    for (let gy = Math.floor(cam.y / tile); gy * tile < cam.y + VIEW_H; gy++) {
      if ((gx + gy) % 2 === 0) { ctx.fillStyle = 'rgba(255,255,220,.055)'; ctx.fillRect(gx * tile, gy * tile, tile, tile); }
      const h = ((gx * 31 + gy * 17) % 97) / 97;
      if (h > 0.72) ell(ctx, gx * tile + 60, gy * tile + 60, 52, 30, 'rgba(255,240,180,.10)');
    }

  // district ground tints (soft-edged blobs so districts read at a glance)
  const tint = (x, y, rx, ry, c) => {
    const rg = ctx.createRadialGradient(x, y, 60, x, y, rx);
    rg.addColorStop(0, c); rg.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = rg; ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, 0, 6.29); ctx.fill();
  };
  tint(430, 520, 640, 620, 'rgba(34,84,44,.55)');        // pinewood deep green
  tint(890, 1680, 760, 560, 'rgba(255,214,130,.20)');    // village warm meadow
  tint(2680, 620, 620, 540, 'rgba(122,108,150,.42)');    // ruins violet-grey
  tint(1580, 470, 760, 470, 'rgba(240,220,160,.30)');    // lake sandy shore

  // golden dunes: full sand field with wind waves
  if (cam.x + VIEW_W > 1960 && cam.y + VIEW_H > 1400) {
    const sg = ctx.createLinearGradient(1960, 1400, 3200, 2400);
    sg.addColorStop(0, '#eed188'); sg.addColorStop(0.6, '#e6c268'); sg.addColorStop(1, '#d9ac4e');
    ctx.fillStyle = sg;
    ctx.beginPath();
    ctx.moveTo(2020, 2400); ctx.quadraticCurveTo(1980, 1900, 2140, 1500);
    ctx.quadraticCurveTo(2260, 1400, 3200, 1380); ctx.lineTo(3200, 2400);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(190,140,60,.4)'; ctx.lineWidth = 5; ctx.lineCap = 'round';
    for (let i = 0; i < 26; i++) {
      const wx = 2100 + (i * 173) % 1020, wy = 1500 + (i * 211) % 840;
      if (wx < cam.x - 160 || wx > cam.x + VIEW_W + 160 || wy < cam.y - 80 || wy > cam.y + VIEW_H + 80) continue;
      ctx.beginPath(); ctx.moveTo(wx - 90, wy);
      ctx.quadraticCurveTo(wx, wy - 26, wx + 90, wy); ctx.stroke();
      ctx.strokeStyle = 'rgba(255,244,200,.5)';
      ctx.beginPath(); ctx.moveTo(wx - 90, wy - 7);
      ctx.quadraticCurveTo(wx, wy - 33, wx + 90, wy - 7); ctx.stroke();
      ctx.strokeStyle = 'rgba(190,140,60,.4)';
    }
  }
  // ruins stone ground with cracked flagstones
  if (cam.x + VIEW_W > 2260 && cam.y < 1120) {
    ctx.fillStyle = 'rgba(138,127,158,.5)';
    ctx.beginPath(); ctx.ellipse(2680, 640, 560, 500, 0, 0, 6.29); ctx.fill();
    ctx.strokeStyle = 'rgba(70,60,92,.35)'; ctx.lineWidth = 3;
    for (let i = 0; i < 30; i++) {
      const fx = 2280 + (i * 149) % 820, fy = 190 + (i * 197) % 880;
      if (fx < cam.x - 90 || fx > cam.x + VIEW_W + 90 || fy < cam.y - 90 || fy > cam.y + VIEW_H + 90) continue;
      ctx.strokeRect(fx, fy, 74, 54);
    }
  }
}

/* ================= road network ================= */
function drawRoads(ctx, cam) {
  const strokeRoad = (width, style, dash) => {
    ctx.strokeStyle = style; ctx.lineWidth = width; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.setLineDash(dash || []);
    for (const road of ROADS) {
      ctx.beginPath();
      road.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y));
      ctx.stroke();
    }
    ctx.setLineDash([]);
  };
  strokeRoad(96, 'rgba(122,90,52,.85)');                 // dark earth edge
  strokeRoad(82, '#d9b878');                             // packed dirt
  strokeRoad(64, '#e6c98c');                             // sunlit center
  strokeRoad(7, 'rgba(255,244,205,.55)', [4, 44]);       // worn center dashes
  // stepping stones scattered along the roads
  ctx.fillStyle = 'rgba(160,140,105,.8)';
  for (const road of ROADS)
    for (let i = 0; i < road.length - 1; i++) {
      const [ax, ay] = road[i], [bx, by] = road[i + 1];
      const len = Math.hypot(bx - ax, by - ay), steps = Math.floor(len / 58);
      for (let s = 0; s < steps; s++) {
        const tt = (s + ((i * 7 + s * 13) % 10) / 14) / steps;
        const x = ax + (bx - ax) * tt + ((s * 37) % 41) - 20;
        const y = ay + (by - ay) * tt + ((s * 53) % 41) - 20;
        if (x < cam.x - 30 || x > cam.x + VIEW_W + 30 || y < cam.y - 30 || y > cam.y + VIEW_H + 30) continue;
        ell(ctx, x, y, 9 + (s % 3) * 3, 5.5, 'rgba(168,148,112,.75)');
      }
    }
}

/* ================= water ================= */
function drawLakeAndOasis(ctx, t, inView) {
  if (inView(LAKE.x, LAKE.y, 700)) {
    ell(ctx, LAKE.x, LAKE.y + 14, LAKE.rx + 34, LAKE.ry + 30, '#ecd9a0');       // sand shore
    ell(ctx, LAKE.x, LAKE.y + 8, LAKE.rx + 14, LAKE.ry + 14, '#d9c184');
    const wg = ctx.createRadialGradient(LAKE.x - 190, LAKE.y - 120, 80, LAKE.x, LAKE.y, LAKE.rx);
    wg.addColorStop(0, '#8fd8f2'); wg.addColorStop(0.45, '#3f9fd8'); wg.addColorStop(1, '#1f6fa8');
    ctx.fillStyle = wg; ctx.beginPath();
    ctx.ellipse(LAKE.x, LAKE.y, LAKE.rx, LAKE.ry, 0, 0, 6.29); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,.65)'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.ellipse(LAKE.x, LAKE.y, LAKE.rx - 6, LAKE.ry - 6, 0, 0.3, 2.6); ctx.stroke();
    // animated sparkles + ripple rings
    for (let i = 0; i < 42; i++) {
      const a = i * 2.39, r = 0.18 + ((i * 37) % 72) / 100;
      const sx = LAKE.x + Math.cos(a) * LAKE.rx * r, sy = LAKE.y + Math.sin(a) * LAKE.ry * r;
      const tw = 0.3 + 0.7 * Math.abs(Math.sin(t * 2.6 + i * 1.7));
      ell(ctx, sx, sy, 13 * tw + 4, 3.2, 'rgba(255,255,255,' + (0.5 * tw) + ')');
    }
    for (let i = 0; i < 7; i++) {
      const ph = (t * 0.32 + i / 7) % 1;
      const rx2 = LAKE.x + Math.cos(i * 2.2) * LAKE.rx * 0.55, ry2 = LAKE.y + Math.sin(i * 2.2) * LAKE.ry * 0.55;
      ctx.strokeStyle = 'rgba(255,255,255,' + (0.4 * (1 - ph)) + ')'; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.ellipse(rx2, ry2, 16 + ph * 52, 7 + ph * 22, 0, 0, 6.29); ctx.stroke();
    }
    // little sailboat drifting
    const bx = LAKE.x - 240 + Math.sin(t * 0.14) * 90, by = LAKE.y - 60 + Math.cos(t * 0.11) * 34;
    shadow(ctx, bx, by + 16, 42, 9, 0.25);
    ctx.fillStyle = '#8a5a33'; ctx.beginPath();
    ctx.moveTo(bx - 44, by); ctx.lineTo(bx + 44, by); ctx.lineTo(bx + 30, by + 17); ctx.lineTo(bx - 30, by + 17);
    ctx.closePath(); ctx.fill();
    px(ctx, bx - 2, by - 62, 4.5, 62, '#6b4a2a');
    ctx.fillStyle = '#fff6dd'; ctx.beginPath();
    ctx.moveTo(bx + 4, by - 60); ctx.quadraticCurveTo(bx + 40, by - 34, bx + 4, by - 6);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#e84a3c'; ctx.beginPath();
    ctx.moveTo(bx - 3, by - 52); ctx.quadraticCurveTo(bx - 30, by - 32, bx - 3, by - 8);
    ctx.closePath(); ctx.fill();
    // wooden dock reaching into the water
    shadow(ctx, DOCK.x + DOCK.w / 2, DOCK.y + DOCK.h / 2 + 8, DOCK.w / 2 + 8, DOCK.h / 2, 0.18);
    for (let y = DOCK.y; y < DOCK.y + DOCK.h; y += 21) {
      px(ctx, DOCK.x, y, DOCK.w, 18, (y / 21 | 0) % 2 ? '#a87c4c' : '#96703f');
      px(ctx, DOCK.x, y, DOCK.w, 3, 'rgba(255,230,180,.35)');
    }
    for (const [postX, postY] of [[DOCK.x + 6, DOCK.y + 14], [DOCK.x + DOCK.w - 14, DOCK.y + 14],
                                  [DOCK.x + 6, DOCK.y + DOCK.h - 30], [DOCK.x + DOCK.w - 14, DOCK.y + DOCK.h - 30]]) {
      circ(ctx, postX + 4, postY, 8, '#6b4a2a'); circ(ctx, postX + 4, postY - 3, 5.5, '#8a6238');
    }
    labelPill(ctx, DOCK.x + DOCK.w / 2, DOCK.y + DOCK.h + 42, '🌊 Mirror Lake', 18);
  }
  if (inView(OASIS.x, OASIS.y, 340)) {
    ell(ctx, OASIS.x, OASIS.y + 8, OASIS.rx + 26, OASIS.ry + 22, '#c9a85e');
    const og = ctx.createRadialGradient(OASIS.x - 50, OASIS.y - 34, 20, OASIS.x, OASIS.y, OASIS.rx);
    og.addColorStop(0, '#9fe2f2'); og.addColorStop(1, '#2e8fb8');
    ctx.fillStyle = og; ctx.beginPath();
    ctx.ellipse(OASIS.x, OASIS.y, OASIS.rx, OASIS.ry, 0, 0, 6.29); ctx.fill();
    for (let i = 0; i < 14; i++) {
      const sx = OASIS.x + Math.cos(i * 2.6) * OASIS.rx * 0.6, sy = OASIS.y + Math.sin(i * 2.6) * OASIS.ry * 0.6;
      const tw = 0.3 + 0.7 * Math.abs(Math.sin(t * 3 + i * 2));
      ell(ctx, sx, sy, 11 * tw + 3, 2.8, 'rgba(255,255,255,' + (0.55 * tw) + ')');
    }
    labelPill(ctx, OASIS.x, OASIS.y + OASIS.ry + 52, '🏜 Dunes Oasis', 17);
  }
}

/* ================= plazas & arena ================= */
function drawPlazas(ctx, G, t) {
  // village square cobbles around the fountain
  ell(ctx, FOUNTAIN.x, FOUNTAIN.y + 6, 196, 128, '#d9c49a');
  ell(ctx, FOUNTAIN.x, FOUNTAIN.y + 2, 182, 118, '#e6d2a8');
  ctx.strokeStyle = 'rgba(150,124,82,.5)'; ctx.lineWidth = 3;
  for (const r of [150, 112]) { ctx.beginPath(); ctx.ellipse(FOUNTAIN.x, FOUNTAIN.y + 2, r, r * 0.65, 0, 0, 6.29); ctx.stroke(); }
  for (let i = 0; i < 16; i++) {
    const a = i / 16 * 6.29;
    ell(ctx, FOUNTAIN.x + Math.cos(a) * 166, FOUNTAIN.y + 2 + Math.sin(a) * 108, 13, 8, 'rgba(168,148,112,.8)');
  }
  // ruins arena: rune ring that glows once the beacons burn
  ell(ctx, ARENA.x, ARENA.y + 10, ARENA.r + 26, (ARENA.r + 26) * 0.82, '#7d7194');
  ell(ctx, ARENA.x, ARENA.y + 4, ARENA.r, ARENA.r * 0.82, '#9488ab');
  const lit = G.beaconsLit.filter(Boolean).length;
  const ringGlow = G.bossAwake ? 0.85 : 0.25 + lit * 0.2;
  ctx.strokeStyle = 'rgba(255,140,190,' + ringGlow + ')'; ctx.lineWidth = 6;
  ctx.beginPath(); ctx.ellipse(ARENA.x, ARENA.y + 4, ARENA.r - 34, (ARENA.r - 34) * 0.82, 0, 0, 6.29); ctx.stroke();
  ctx.strokeStyle = 'rgba(207,196,255,.55)'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.ellipse(ARENA.x, ARENA.y + 4, ARENA.r - 84, (ARENA.r - 84) * 0.82, 0, 0, 6.29); ctx.stroke();
  for (let i = 0; i < 12; i++) {
    const a = i / 12 * 6.29 + t * (G.bossAwake ? 0.35 : 0.05);
    const rx2 = ARENA.x + Math.cos(a) * (ARENA.r - 59), ry2 = ARENA.y + 4 + Math.sin(a) * (ARENA.r - 59) * 0.82;
    circ(ctx, rx2, ry2, 6, 'rgba(255,180,215,' + ringGlow + ')');
  }
  // boss slam telegraph + shockwave ring (drawn on the ground, under entities)
  if (G.boss && G.boss.mode === 'windup') {
    const pulse = 0.55 + Math.sin(t * 18) * 0.25;
    ell(ctx, G.boss.tx, G.boss.ty, 158, 104, 'rgba(255,60,40,' + (pulse * 0.4) + ')');
    ctx.strokeStyle = 'rgba(255,70,50,' + pulse + ')'; ctx.lineWidth = 6;
    ctx.setLineDash([16, 11]);
    ctx.beginPath(); ctx.ellipse(G.boss.tx, G.boss.ty, 158, 104, 0, 0, 6.29); ctx.stroke();
    ctx.setLineDash([]);
    labelPill(ctx, G.boss.tx, G.boss.ty - 128, '⚠ SLAM!', 21, '#ffffff', 'rgba(170,30,20,.88)');
  }
  if (G.boss && G.boss.ring > 0) {
    ctx.strokeStyle = 'rgba(255,190,120,.9)'; ctx.lineWidth = 13;
    ctx.beginPath(); ctx.ellipse(G.boss.tx, G.boss.ty, G.boss.ring, G.boss.ring * 0.66, 0, 0, 6.29); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,240,200,.9)'; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.ellipse(G.boss.tx, G.boss.ty, G.boss.ring * 0.92, G.boss.ring * 0.61, 0, 0, 6.29); ctx.stroke();
  }
}

function drawGroundDecor(ctx, cam, t, inView) {
  for (const gtuft of DECOR.grass) {
    if (!inView(gtuft.x, gtuft.y, 24)) continue;
    const sw = Math.sin(t * 2 + gtuft.x * 0.08) * 2;
    ctx.strokeStyle = gtuft.dry ? 'rgba(190,175,120,.85)' : 'rgba(46,110,52,.8)';
    ctx.lineWidth = 2.4; ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(gtuft.x - 5, gtuft.y); ctx.quadraticCurveTo(gtuft.x - 7 + sw, gtuft.y - 11 * gtuft.s, gtuft.x - 9 + sw, gtuft.y - 15 * gtuft.s);
    ctx.moveTo(gtuft.x, gtuft.y); ctx.quadraticCurveTo(gtuft.x + sw, gtuft.y - 13 * gtuft.s, gtuft.x + 1 + sw, gtuft.y - 18 * gtuft.s);
    ctx.moveTo(gtuft.x + 5, gtuft.y); ctx.quadraticCurveTo(gtuft.x + 7 + sw, gtuft.y - 10 * gtuft.s, gtuft.x + 9 + sw, gtuft.y - 14 * gtuft.s);
    ctx.stroke();
  }
  for (const f of DECOR.flowers) {
    if (!inView(f.x, f.y, 20)) continue;
    const sw = Math.sin(t * 2.2 + f.x * 0.1) * 1.8;
    ctx.strokeStyle = 'rgba(46,110,52,.9)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(f.x, f.y); ctx.lineTo(f.x + sw, f.y - 10 * f.s); ctx.stroke();
    for (let p = 0; p < 5; p++) {
      const a = p / 5 * 6.29;
      circ(ctx, f.x + sw + Math.cos(a) * 4.4 * f.s, f.y - 12 * f.s + Math.sin(a) * 4.4 * f.s, 3.6 * f.s, f.c);
    }
    circ(ctx, f.x + sw, f.y - 12 * f.s, 2.8 * f.s, '#fff3b0');
  }
  for (const m of DECOR.mushrooms) {
    if (!inView(m.x, m.y, 24)) continue;
    const glow = 0.5 + Math.sin(t * 3 + m.x) * 0.3;
    const mg = ctx.createRadialGradient(m.x, m.y - 8, 2, m.x, m.y - 8, 24);
    mg.addColorStop(0, m.c === '#6be8ff' ? 'rgba(107,232,255,' + glow * 0.6 + ')' : 'rgba(255,140,140,' + glow * 0.45 + ')');
    mg.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = mg; ctx.beginPath(); ctx.arc(m.x, m.y - 8, 24, 0, 6.29); ctx.fill();
    px(ctx, m.x - 3 * m.s, m.y - 10 * m.s, 6 * m.s, 10 * m.s, '#f2e4ce');
    ell(ctx, m.x, m.y - 11 * m.s, 10 * m.s, 6.5 * m.s, m.c);
    circ(ctx, m.x - 4 * m.s, m.y - 14 * m.s, 2, '#ffffff');
    circ(ctx, m.x + 4 * m.s, m.y - 12 * m.s, 1.6, '#ffffff');
  }
  for (const r of DECOR.reeds) {
    if (!inView(r.x, r.y, 30)) continue;
    const sw = Math.sin(t * 1.9 + r.x * 0.06) * 3.4;
    ctx.strokeStyle = '#3a7d44'; ctx.lineWidth = 3.4; ctx.lineCap = 'round';
    for (let i = -1; i <= 1; i++) {
      ctx.beginPath(); ctx.moveTo(r.x + i * 6, r.y + 6);
      ctx.quadraticCurveTo(r.x + i * 7 + sw * 0.5, r.y - 22 * r.s, r.x + i * 8 + sw, r.y - 42 * r.s);
      ctx.stroke();
      ell(ctx, r.x + i * 8 + sw, r.y - 44 * r.s, 3.6, 8, '#8a6238');   // cattail
    }
  }
}

/* ================= pickups & quest trail ================= */
function drawPickups(ctx, G, t, inView) {
  for (const p of G.pickups) {
    if (p.taken || !inView(p.x, p.y, 60)) continue;
    const bobY = Math.sin(t * 3.1 + p.bob) * 5;
    const glowC = p.kind === 'coin' ? '255,209,102' : p.kind === 'crystal' ? '255,120,180' : '255,150,190';
    const gg = ctx.createRadialGradient(p.x, p.y - 22 + bobY, 3, p.x, p.y - 22 + bobY, p.kind === 'crystal' ? 58 : 34);
    gg.addColorStop(0, 'rgba(' + glowC + ',.55)'); gg.addColorStop(1, 'rgba(' + glowC + ',0)');
    ctx.fillStyle = gg; ctx.beginPath(); ctx.arc(p.x, p.y - 22 + bobY, p.kind === 'crystal' ? 58 : 34, 0, 6.29); ctx.fill();
    shadow(ctx, p.x, p.y + 4, 15, 4.5, 0.28);
    if (p.kind === 'coin') {
      const sq = Math.abs(Math.cos(t * 3.4 + p.bob)) * 0.78 + 0.22;
      ell(ctx, p.x, p.y - 22 + bobY, 13 * sq, 15, '#ffd166');
      ell(ctx, p.x, p.y - 22 + bobY, 9 * sq, 11, '#ffe9a8');
      ctx.font = 'bold 15px Georgia'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillStyle = '#a8741a'; if (sq > 0.45) ctx.fillText('¢', p.x, p.y - 21 + bobY);
    } else if (p.kind === 'crystal') {
      const cy = p.y - 44 + bobY;
      ctx.fillStyle = '#ff6eaa'; ctx.beginPath();                 // big star crystal
      ctx.moveTo(p.x, cy - 40); ctx.lineTo(p.x + 17, cy - 8); ctx.lineTo(p.x + 34, cy);
      ctx.lineTo(p.x + 15, cy + 12); ctx.lineTo(p.x + 20, cy + 38); ctx.lineTo(p.x, cy + 20);
      ctx.lineTo(p.x - 20, cy + 38); ctx.lineTo(p.x - 15, cy + 12); ctx.lineTo(p.x - 34, cy);
      ctx.lineTo(p.x - 17, cy - 8); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = '#a83a68'; ctx.lineWidth = 3; ctx.stroke();
      ctx.fillStyle = '#ffc4dd'; ctx.beginPath();
      ctx.moveTo(p.x, cy - 40); ctx.lineTo(p.x + 14, cy - 6); ctx.lineTo(p.x, cy + 4);
      ctx.lineTo(p.x - 14, cy - 6); ctx.closePath(); ctx.fill();
      circ(ctx, p.x, cy - 4, 6, '#ffffff');
      if (G.questStep === 1) questMark(ctx, p.x, cy - 78, t, '★');
    } else if (p.kind === 'potion') {
      circ(ctx, p.x, p.y - 18 + bobY, 13, '#ff5e8a');
      ell(ctx, p.x - 4, p.y - 24 + bobY, 5, 4, 'rgba(255,255,255,.8)');
      px(ctx, p.x - 4, p.y - 38 + bobY, 8, 10, '#cfe8f2');
      px(ctx, p.x - 5, p.y - 43 + bobY, 10, 6, '#a87444');
    } else if (p.kind === 'heart') {
      ctx.fillStyle = '#ff4a5e'; ctx.beginPath();
      const hy = p.y - 26 + bobY;
      ctx.moveTo(p.x, hy + 15);
      ctx.bezierCurveTo(p.x - 24, hy - 2, p.x - 13, hy - 20, p.x, hy - 8);
      ctx.bezierCurveTo(p.x + 13, hy - 20, p.x + 24, hy - 2, p.x, hy + 15);
      ctx.fill();
      ell(ctx, p.x - 7, hy - 8, 5, 3.4, 'rgba(255,255,255,.75)');
    }
  }
}

/** Golden dotted route trail from hero to objective + light pillar on target. */
function drawQuestTrail(ctx, G, t) {
  if (G.screen !== 'play' || G.scene !== 'world' || G.boss) return;  // boss bar + golem are the marker
  const obj = currentObjective(G);
  if (!obj.target) return;
  const { x: tx, y: ty } = obj.target;
  const d = dist(G.px, G.py, tx, ty);
  if (d > 130) {
    const steps = Math.floor(d / 52);
    for (let i = 1; i < steps; i++) {
      const tt = i / steps;
      const x = G.px + (tx - G.px) * tt, y = G.py - 8 + (ty - G.py) * tt;
      const pulse = 0.45 + 0.55 * Math.abs(Math.sin(t * 4 - i * 0.65));
      circ(ctx, x, y, 6.5 * pulse + 2.5, 'rgba(255,209,102,' + (0.35 + pulse * 0.55) + ')');
      circ(ctx, x, y, 2.6, 'rgba(255,250,220,' + pulse + ')');
    }
  }
  // beacon of light on the objective itself
  const lg = ctx.createLinearGradient(tx, ty - 230, tx, ty);
  lg.addColorStop(0, 'rgba(255,217,106,0)');
  lg.addColorStop(1, 'rgba(255,217,106,.34)');
  ctx.fillStyle = lg;
  ctx.beginPath();
  ctx.moveTo(tx - 15, ty); ctx.lineTo(tx - 6, ty - 230); ctx.lineTo(tx + 6, ty - 230); ctx.lineTo(tx + 15, ty);
  ctx.closePath(); ctx.fill();
  ell(ctx, tx, ty, 34 + Math.sin(t * 4) * 6, 13, 'rgba(255,217,106,.4)');
  questMark(ctx, tx, ty - 148, t, '!');
}

/* ================= depth-sorted entities ================= */
function drawEntities(ctx, G, t, inView) {
  const ents = [];
  const add = (y, fn) => ents.push({ y, fn });

  /* Occlusion fade: tall decor whose base is south of the hero / horse /
     boss is depth-drawn in front of them; when its canopy actually overlaps
     that sprite, ghost it so the subject is never swallowed by foliage
     (or a foreground pillar/gate). Decor behind the subject never fades. */
  const foci = [{ x: G.px, y: G.py, hw: G.mounted ? 135 : 46, top: G.mounted ? 235 : 145 }];
  if (!G.mounted) foci.push({ x: G.horse.x, y: G.horse.y, hw: 135, top: 175 });
  if (G.boss) foci.push({ x: G.boss.x, y: G.boss.y, hw: 165, top: 295 });
  const occlAlpha = (x, y, hw, top) => {
    for (const f of foci) {
      if (y <= f.y - 10) continue;                       // behind the subject
      const overlapX = Math.min(x + hw, f.x + f.hw) - Math.max(x - hw, f.x - f.hw);
      const overlapY = Math.min(y, f.y) - Math.max(y - top, f.y - f.top);
      if (overlapX > 24 && overlapY > 36) return 0.32;
    }
    return 1;
  };
  const addFaded = (y, alpha, fn) => add(y, alpha < 1
    ? () => { ctx.save(); ctx.globalAlpha = alpha; fn(); ctx.restore(); }
    : fn);

  for (const tr of DECOR.pines) if (inView(tr.x, tr.y, 130))
    addFaded(tr.y, occlAlpha(tr.x, tr.y, 46 * tr.s, 205 * tr.s), () => drawPine(ctx, tr, t));
  for (const tr of DECOR.trees) if (inView(tr.x, tr.y, 150))
    addFaded(tr.y, occlAlpha(tr.x, tr.y, 80 * tr.s, 170 * tr.s), () => drawTree(ctx, tr, t));
  for (const b of DECOR.bushes) if (inView(b.x, b.y, 70))
    addFaded(b.y, occlAlpha(b.x, b.y, 34 * b.s, 52 * b.s), () => drawBush(ctx, b, t));
  for (const r of DECOR.rocks) if (inView(r.x, r.y, 60)) add(r.y, () => drawRock(ctx, r));
  for (const c of DECOR.cacti) if (inView(c.x, c.y, 80))
    addFaded(c.y, occlAlpha(c.x, c.y, 40 * c.s, 118 * c.s), () => drawCactus(ctx, c, t));
  for (const p of DECOR.palms) if (inView(p.x, p.y, 150))
    addFaded(p.y, occlAlpha(p.x, p.y, 92 * p.s, 235 * p.s), () => drawPalm(ctx, p, t));
  for (const l of DECOR.lamps) if (inView(l.x, l.y, 90)) add(l.y, () => drawLamp(ctx, l, t));
  for (const f of DECOR.fences) if (inView(f.x, f.y, 70)) add(f.y, () => drawFence(ctx, f));
  for (const s of SIGNPOSTS) if (inView(s.x, s.y, 130)) add(s.y, () => drawSignpost(ctx, s));
  for (const b of BUILDINGS) if (inView(b.x + b.w / 2, b.y + b.h / 2, 340)) add(b.y + b.h, () => drawBuilding(ctx, b, t, G));
  if (inView(FOUNTAIN.x, FOUNTAIN.y, 240)) add(FOUNTAIN.y + 40, () => drawFountain(ctx, t));
  if (inView(ANCIENT_TREE.x, ANCIENT_TREE.y, 380))
    addFaded(ANCIENT_TREE.y + 30, occlAlpha(ANCIENT_TREE.x, ANCIENT_TREE.y + 30, 215, 460),
             () => drawAncientTree(ctx, t));
  if (inView(LIGHTHOUSE.x, LIGHTHOUSE.y, 380)) add(LIGHTHOUSE.y + 60, () => drawLighthouse(ctx, t));
  for (const p of PILLARS) if (inView(p.x, p.y, 220))
    addFaded(p.y, occlAlpha(p.x, p.y, 30, p.h + 18), () => drawPillar(ctx, p));
  for (const b of BEACONS) if (inView(b.x, b.y, 200)) add(b.y, () => drawBeacon(ctx, b, G.beaconsLit[b.id], t));
  if (inView(RUIN_GATE.x, RUIN_GATE.y, 340))
    addFaded(RUIN_GATE.y, occlAlpha(RUIN_GATE.x, RUIN_GATE.y, 150, 315), () => drawRuinGate(ctx, t));
  // market stalls + dunes tents (set dressing with big readable shapes)
  add(1760, () => drawStall(ctx, 348, 1760, '#e84a3c', t));
  add(884, () => drawStall(ctx, 1780, 884, '#3f9fd8', t));
  if (inView(2260, 1760, 240)) add(1760, () => drawTent(ctx, 2260, 1760, '#c96a2e'));
  if (inView(2660, 2080, 240)) add(2080, () => drawTent(ctx, 2660, 2080, '#8a5a9e'));

  for (const e of G.enemies) if (e.alive && inView(e.x, e.y, 90))
    add(e.y, () => drawSlime(ctx, e, t, G.px, G.py));

  // dormant golem statue, or the living boss
  if (!G.bossDefeated && inView(ARENA.x, ARENA.y, 420)) {
    // No in-world name tag: the HUD boss bar names the living golem, and a
    // tag above its crown would sit behind the quest tracker / boss bar.
    if (G.boss) add(G.boss.y + 20, () => drawBoss(ctx, G.boss.x, G.boss.y, G.boss, t));
    else add(ARENA.y - 10, () => drawBoss(ctx, ARENA.x, ARENA.y - 30, null, t));
  }

  for (const npc of NPCS) {
    if (npc.scene !== 'world' || !inView(npc.x, npc.y, 130)) continue;
    add(npc.y, () => {
      drawPerson(ctx, npc.x, npc.y, npc.look, { dir: npc.dir, t, small: npc.small });
      nameTag(ctx, npc.x, npc.y - 140, npc.name, npc.title);
      const obj = currentObjective(G);
      if (obj.target && Math.abs(obj.target.x - npc.x) < 4 && Math.abs(obj.target.y - npc.y) < 4)
        questMark(ctx, npc.x + 52, npc.y - 132, t, '!');
    });
  }

  // horse + hero (rider drawn seated on the saddle when mounted)
  if (inView(G.horse.x, G.horse.y, 220)) add(G.horse.y + (G.mounted ? 1 : 0), () => {
    drawHorse(ctx, G.horse.x, G.horse.y, G.horse, t);
    if (!G.mounted) nameTag(ctx, G.horse.x, G.horse.y - 168, '🐴 Ember', 'Press E to ride');
  });
  add(G.py + (G.mounted ? 2 : 0), () => {
    if (G.invulnT > 0 && Math.floor(t * 14) % 2 === 0 && G.screen === 'play') ctx.globalAlpha = 0.45;
    if (G.mounted) {
      drawPerson(ctx, G.px - 2, G.py - 84, HERO_LOOK,
        { dir: G.horse.dir, walk: G.horse.phase, moving: true, riding: true, swing: G.swingT, t });
    } else {
      drawPerson(ctx, G.px, G.py, HERO_LOOK,
        { dir: G.dir, walk: G.walkPhase, moving: G.moving, swing: G.swingT, t });
    }
    ctx.globalAlpha = 1;
    labelPill(ctx, G.px, G.py - (G.mounted ? 228 : 142), '⭐ YOU', 14.5, '#ffffff', 'rgba(30,90,70,.85)');
  });

  ents.sort((a, b) => a.y - b.y);
  for (const e of ents) e.fn();

  // particles (world space)
  for (const p of G.particles) {
    ctx.globalAlpha = clamp(p.life / p.maxLife, 0, 1);
    circ(ctx, p.x, p.y, p.size, p.color);
  }
  ctx.globalAlpha = 1;
  ctx.font = 'bold 21px Georgia, serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  for (const f of G.floaters) {
    ctx.globalAlpha = clamp(f.life, 0, 1);
    ctx.lineWidth = 4.5; ctx.strokeStyle = 'rgba(24,18,8,.85)';
    ctx.strokeText(f.text, f.x, f.y);
    ctx.fillStyle = f.color; ctx.fillText(f.text, f.x, f.y);
  }
  ctx.globalAlpha = 1;
}

/* ================= nature ================= */
function drawPine(ctx, tr, t) {
  const s = tr.s, sway = Math.sin(t * 1.15 + tr.x * 0.05 + tr.y * 0.03) * 2.4 * s;
  shadow(ctx, tr.x + 10 * s, tr.y + 5, 36 * s, 9 * s, 0.3);
  px(ctx, tr.x - 6 * s, tr.y - 34 * s, 12 * s, 36 * s, '#5e4023');
  px(ctx, tr.x - 6 * s, tr.y - 34 * s, 4.5 * s, 36 * s, '#7a5636');
  const greens = ['#1d5c30', '#256b38', '#2e7d42', '#37934c'];
  for (let layer = 0; layer < 4; layer++) {
    const w = (86 - layer * 17) * s, topY = tr.y - (52 + layer * 38) * s, botY = tr.y - (18 + layer * 38) * s;
    const cx = tr.x + sway * (layer * 0.5 + 0.4);
    ctx.fillStyle = greens[layer]; ctx.beginPath();
    ctx.moveTo(cx, topY);
    ctx.quadraticCurveTo(cx + w * 0.32, (topY + botY) / 2, cx + w / 2, botY);
    ctx.quadraticCurveTo(cx + w * 0.24, botY - 9 * s, cx, botY - 4 * s);
    ctx.quadraticCurveTo(cx - w * 0.24, botY - 9 * s, cx - w / 2, botY);
    ctx.quadraticCurveTo(cx - w * 0.32, (topY + botY) / 2, cx, topY);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(255,240,180,.16)'; ctx.beginPath();
    ctx.moveTo(cx, topY); ctx.quadraticCurveTo(cx - w * 0.3, (topY + botY) / 2, cx - w / 2, botY);
    ctx.quadraticCurveTo(cx - w * 0.2, botY - 8 * s, cx, botY - 5 * s);
    ctx.quadraticCurveTo(cx - w * 0.12, (topY + botY) / 2, cx, topY);
    ctx.closePath(); ctx.fill();
  }
  circ(ctx, tr.x + sway * 2, tr.y - 196 * s, 5 * s, '#ffd166');
}

function drawTree(ctx, tr, t) {
  const s = tr.s, sway = Math.sin(t * 1.1 + tr.x * 0.05 + tr.y * 0.03) * 2.6 * s;
  shadow(ctx, tr.x + 9 * s, tr.y + 5, 38 * s, 9 * s, 0.28);
  ctx.fillStyle = '#6b4a2a'; ctx.beginPath();
  ctx.moveTo(tr.x - 9 * s, tr.y); ctx.quadraticCurveTo(tr.x - 6 * s, tr.y - 46 * s, tr.x - 3 * s, tr.y - 64 * s);
  ctx.lineTo(tr.x + 5 * s, tr.y - 64 * s); ctx.quadraticCurveTo(tr.x + 7 * s, tr.y - 40 * s, tr.x + 10 * s, tr.y);
  ctx.closePath(); ctx.fill();
  px(ctx, tr.x - 7 * s, tr.y - 58 * s, 4 * s, 56 * s, '#8a6238');
  ell(ctx, tr.x - 12 * s, tr.y - 2, 11 * s, 5 * s, '#5e4023');
  ell(ctx, tr.x + 13 * s, tr.y - 2, 11 * s, 5 * s, '#5e4023');
  const greens = tr.blossom
    ? ['#c96a9e', '#dd84b2', '#ef9cc4', '#f7b8d4']
    : ['#256b33', '#2e7d3a', '#37963f', '#4cae4e'];
  const blobs = [[0, -118, 46], [-40, -94, 36], [40, -94, 36], [-20, -72, 38], [22, -70, 38], [0, -88, 50]];
  blobs.forEach(([bx, by, br], i) => {
    const cx = tr.x + bx * s + sway * (i % 3 ? 1 : 1.6), cy = tr.y + by * s;
    const g = ctx.createRadialGradient(cx - br * s * 0.35, cy - br * s * 0.42, 5, cx, cy, br * s);
    g.addColorStop(0, greens[3]); g.addColorStop(0.55, greens[i % 3]); g.addColorStop(1, greens[0]);
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(cx, cy, br * s, 0, 6.29); ctx.fill();
  });
  for (let i = 0; i < 7; i++) {                       // fruit / blossom sparkle dots
    const a = i * 1.13 + tr.hue * 6;
    circ(ctx, tr.x + Math.cos(a) * 42 * s + sway, tr.y - 92 * s + Math.sin(a) * 34 * s,
         4.2 * s, tr.blossom ? '#ffffff' : '#ff8f6b');
  }
}

function drawBush(ctx, b, t) {
  const s = b.s, sway = Math.sin(t * 1.5 + b.x) * 1.8;
  shadow(ctx, b.x + 4, b.y + 3, 26 * s, 7 * s, 0.26);
  for (const [bx, by, br] of [[-18, -14, 19], [16, -16, 21], [0, -26, 24]]) {
    const g = ctx.createRadialGradient(b.x + bx * s - 6, b.y + by * s - 8, 3, b.x + bx * s, b.y + by * s, br * s);
    g.addColorStop(0, '#57b84e'); g.addColorStop(1, '#256b33');
    ctx.fillStyle = g; ctx.beginPath();
    ctx.arc(b.x + bx * s + sway, b.y + by * s, br * s, 0, 6.29); ctx.fill();
  }
  for (let i = 0; i < 5; i++)
    circ(ctx, b.x + (i - 2) * 13 * s + sway, b.y - (18 + (i % 3) * 8) * s, 3.4, i % 2 ? '#ff8fb2' : '#ffd166');
}

function drawRock(ctx, r) {
  const s = r.s;
  shadow(ctx, r.x + 4, r.y + 3, 24 * s, 7 * s, 0.28);
  const base = r.ruin ? '#8d84a0' : r.sand ? '#c9a86a' : '#9aa3ad';
  const dark = r.ruin ? '#655c7a' : r.sand ? '#a8843f' : '#6e7885';
  const light = r.ruin ? '#b3a9c6' : r.sand ? '#e6c98c' : '#c3ccd6';
  ctx.fillStyle = base; ctx.beginPath();
  ctx.moveTo(r.x - 24 * s, r.y); ctx.lineTo(r.x - 16 * s, r.y - 24 * s);
  ctx.lineTo(r.x + 2 * s, r.y - 34 * s); ctx.lineTo(r.x + 20 * s, r.y - 18 * s);
  ctx.lineTo(r.x + 24 * s, r.y); ctx.closePath(); ctx.fill();
  ctx.fillStyle = light; ctx.beginPath();
  ctx.moveTo(r.x - 16 * s, r.y - 24 * s); ctx.lineTo(r.x + 2 * s, r.y - 34 * s);
  ctx.lineTo(r.x + 6 * s, r.y - 12 * s); ctx.lineTo(r.x - 8 * s, r.y - 10 * s);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = dark; ctx.beginPath();
  ctx.moveTo(r.x + 6 * s, r.y - 12 * s); ctx.lineTo(r.x + 20 * s, r.y - 18 * s);
  ctx.lineTo(r.x + 24 * s, r.y); ctx.lineTo(r.x + 8 * s, r.y); ctx.closePath(); ctx.fill();
  if (!r.sand) ell(ctx, r.x - 8 * s, r.y - 26 * s, 10 * s, 4.5 * s, 'rgba(87,184,78,.8)');  // moss
}

function drawCactus(ctx, c, t) {
  const s = c.s;
  shadow(ctx, c.x + 6, c.y + 4, 22 * s, 7 * s, 0.3);
  const body = (x, y, w, h) => {
    rr(ctx, x - w / 2, y - h, w, h, w / 2, '#2e8a5e');
    px(ctx, x - w / 2 + 3, y - h + 6, 4.5, h - 14, 'rgba(255,255,255,.3)');
    ctx.strokeStyle = 'rgba(20,80,50,.5)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(x + w * 0.18, y - h + 8); ctx.lineTo(x + w * 0.18, y - 8); ctx.stroke();
  };
  if (c.arms >= 1) { body(c.x - 26 * s, c.y - 34 * s, 17 * s, 44 * s); px(ctx, c.x - 26 * s, c.y - 44 * s, 26 * s, 13 * s, '#2e8a5e'); }
  if (c.arms >= 2) { body(c.x + 27 * s, c.y - 48 * s, 17 * s, 52 * s); px(ctx, c.x, c.y - 58 * s, 27 * s, 13 * s, '#2e8a5e'); }
  body(c.x, c.y, 30 * s, 104 * s);
  circ(ctx, c.x, c.y - 108 * s, 8 * s, '#ff8fb2');               // desert flower
  circ(ctx, c.x, c.y - 108 * s, 3.6 * s, '#ffd166');
}

function drawPalm(ctx, p, t) {
  const s = p.s, sway = Math.sin(t * 1.3 + p.x * 0.04) * 5;
  shadow(ctx, p.x + 14 * s, p.y + 5, 34 * s, 9 * s, 0.3);
  ctx.strokeStyle = '#8a6238'; ctx.lineWidth = 13 * s; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(p.x, p.y);
  ctx.quadraticCurveTo(p.x + p.lean * 34 * s, p.y - 78 * s, p.x + p.lean * 62 * s + sway * 0.4, p.y - 138 * s);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(90,58,30,.6)'; ctx.lineWidth = 3;
  for (let i = 1; i < 5; i++) {
    const tt = i / 5;
    ctx.beginPath();
    ctx.moveTo(p.x + p.lean * 62 * s * tt - 7, p.y - 138 * s * tt);
    ctx.lineTo(p.x + p.lean * 62 * s * tt + 7, p.y - 138 * s * tt - 4);
    ctx.stroke();
  }
  const tx = p.x + p.lean * 62 * s + sway * 0.4, ty = p.y - 140 * s;
  for (let i = 0; i < 7; i++) {
    const a = -2.7 + i * 0.62 + Math.sin(t * 1.6 + i) * 0.05;
    ctx.strokeStyle = i % 2 ? '#2e9e4f' : '#37963f'; ctx.lineWidth = 8 * s;
    ctx.beginPath(); ctx.moveTo(tx, ty);
    ctx.quadraticCurveTo(tx + Math.cos(a) * 52 * s, ty + Math.sin(a) * 40 * s - 18 * s,
                         tx + Math.cos(a) * 88 * s, ty + Math.sin(a) * 58 * s + 22 * s);
    ctx.stroke();
  }
  circ(ctx, tx - 9 * s, ty + 8 * s, 8 * s, '#6b4a2a');           // coconuts
  circ(ctx, tx + 9 * s, ty + 9 * s, 8 * s, '#7a5636');
}

function drawLamp(ctx, l, t) {
  shadow(ctx, l.x + 3, l.y + 3, 13, 4.5, 0.3);
  px(ctx, l.x - 3.5, l.y - 84, 7, 84, '#3a3630');
  px(ctx, l.x - 9, l.y - 6, 18, 7, '#2b2822');
  const fl = 0.85 + Math.sin(t * 7 + l.x) * 0.15;
  const g = ctx.createRadialGradient(l.x, l.y - 96, 3, l.x, l.y - 96, 58 * fl);
  g.addColorStop(0, 'rgba(255,214,130,.75)'); g.addColorStop(1, 'rgba(255,214,130,0)');
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(l.x, l.y - 96, 58 * fl, 0, 6.29); ctx.fill();
  rr(ctx, l.x - 12, l.y - 110, 24, 28, 5, '#2b2822');
  rr(ctx, l.x - 8, l.y - 106, 16, 20, 4, '#ffd97a');
  ell(ctx, l.x, l.y - 96, 5, 8, '#fff3c4');
  ctx.fillStyle = '#2b2822'; ctx.beginPath();
  ctx.moveTo(l.x - 16, l.y - 110); ctx.lineTo(l.x, l.y - 126); ctx.lineTo(l.x + 16, l.y - 110);
  ctx.closePath(); ctx.fill();
}

function drawFence(ctx, f) {
  px(ctx, f.x - 4, f.y - 40, 8, 42, '#8a6238');
  px(ctx, f.x - 5, f.y - 44, 10, 7, '#a87c4c');
  px(ctx, f.x - 21, f.y - 34, 42, 7, '#a87c4c');
  px(ctx, f.x - 21, f.y - 17, 42, 7, '#96703f');
}

function drawSignpost(ctx, s) {
  shadow(ctx, s.x + 3, s.y + 3, 14, 5, 0.3);
  px(ctx, s.x - 4.5, s.y - 86, 9, 88, '#6b4a2a');
  px(ctx, s.x - 4.5, s.y - 86, 3.5, 88, '#8a6238');
  circ(ctx, s.x, s.y - 90, 7, '#8a6238');
  s.lines.forEach((line, i) => {
    ctx.font = 'bold 16.5px Georgia, serif';
    const w = ctx.measureText(line).width + 30;
    const bx = s.x + (i % 2 ? 14 : -14), by = s.y - 78 + i * 34;
    rr(ctx, bx - w / 2, by - 15, w, 30, 7, '#8a6238');
    rr(ctx, bx - w / 2 + 3, by - 12, w - 6, 24, 5, '#a87c4c');
    ctx.fillStyle = '#fff3d0'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(line, bx, by + 1);
  });
}

function drawStall(ctx, x, y, awning, t) {
  shadow(ctx, x, y + 6, 86, 16, 0.3);
  px(ctx, x - 78, y - 58, 156, 58, '#a87c4c');                   // counter
  px(ctx, x - 78, y - 58, 156, 10, '#c49a66');
  for (let i = 0; i < 6; i++) {                                  // produce
    circ(ctx, x - 58 + i * 23, y - 66, 10, ['#e84a3c', '#f2a03c', '#7ed957', '#ffd166', '#b07fe8', '#ff8fb2'][i]);
    circ(ctx, x - 61 + i * 23, y - 70, 3.4, 'rgba(255,255,255,.7)');
  }
  px(ctx, x - 82, y - 138, 9, 140, '#6b4a2a');
  px(ctx, x + 73, y - 138, 9, 140, '#6b4a2a');
  for (let i = 0; i < 7; i++) {                                  // striped awning
    ctx.fillStyle = i % 2 ? '#fff3d0' : awning;
    ctx.beginPath();
    ctx.moveTo(x - 92 + i * 27, y - 118); ctx.lineTo(x - 78 + i * 27, y - 152);
    ctx.lineTo(x - 51 + i * 27, y - 152); ctx.lineTo(x - 65 + i * 27, y - 118);
    ctx.closePath(); ctx.fill();
    circ(ctx, x - 78 + i * 27, y - 116, 8, i % 2 ? '#fff3d0' : awning);
  }
  rr(ctx, x - 66, y - 34, 34, 34, 4, '#8a6238');                  // crates
  rr(ctx, x + 34, y - 30, 30, 30, 4, '#96703f');
  circ(ctx, x - 49, y - 40, 9, '#e84a3c'); circ(ctx, x + 49, y - 36, 8, '#f2a03c');
}

function drawTent(ctx, x, y, color) {
  shadow(ctx, x + 8, y + 6, 92, 18, 0.32);
  ctx.fillStyle = color; ctx.beginPath();
  ctx.moveTo(x - 96, y); ctx.lineTo(x, y - 118); ctx.lineTo(x + 96, y);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,.22)'; ctx.beginPath();
  ctx.moveTo(x - 96, y); ctx.lineTo(x, y - 118); ctx.lineTo(x - 20, y);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#3a2415'; ctx.beginPath();                    // doorway
  ctx.moveTo(x - 26, y); ctx.lineTo(x, y - 66); ctx.lineTo(x + 26, y);
  ctx.closePath(); ctx.fill();
  px(ctx, x - 3, y - 140, 6, 26, '#6b4a2a');
  ctx.fillStyle = '#ffd166'; ctx.beginPath();                    // pennant
  ctx.moveTo(x + 3, y - 140); ctx.lineTo(x + 34, y - 132); ctx.lineTo(x + 3, y - 124);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(90,58,30,.7)'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(x - 96, y); ctx.lineTo(x - 122, y + 14);
  ctx.moveTo(x + 96, y); ctx.lineTo(x + 122, y + 14); ctx.stroke();
}

/* ================= buildings & landmarks ================= */
function drawBuilding(ctx, b, t, G) {
  const { x, y, w, h } = b;
  shadow(ctx, x + w / 2 + 16, y + h + 12, w * 0.56, 26, 0.34);
  ell(ctx, x + w / 2, y + h + 16, w * 0.52, 22, 'rgba(217,184,120,.55)');   // worn earth
  if (b.stable) return drawStable(ctx, b, t);

  // walls with warm gradient + stone foundation + timber framing
  const wg = ctx.createLinearGradient(x, y + 60, x + w, y + h);
  wg.addColorStop(0, b.wall); wg.addColorStop(1, b.wallD);
  ctx.fillStyle = wg; ctx.fillRect(x, y + 58, w, h - 58);
  px(ctx, x - 4, y + h - 26, w + 8, 26, '#9a8d7a');
  for (let i = 0; i < w / 34; i++) px(ctx, x + 8 + i * 34, y + h - 20 + (i % 2) * 9, 26, 8, '#b3a48c');
  ctx.fillStyle = '#6b4a2a';
  px(ctx, x, y + 58, 13, h - 58, '#6b4a2a'); px(ctx, x + w - 13, y + 58, 13, h - 58, '#6b4a2a');
  px(ctx, x, y + 58, w, 11, '#6b4a2a'); px(ctx, x, y + h - 34, w, 9, '#6b4a2a');
  px(ctx, x + w / 2 - 6, y + 58, 12, h - 58, '#7a5636');
  ctx.save(); ctx.translate(x + 40, y + 118); ctx.rotate(0.62); px(ctx, -6, -52, 12, 104, '#7a5636'); ctx.restore();
  ctx.save(); ctx.translate(x + w - 40, y + 118); ctx.rotate(-0.62); px(ctx, -6, -52, 12, 104, '#7a5636'); ctx.restore();

  // shingled roof with ridge, eaves and chimney smoke
  const peakY = y - 46, eaveY = y + 66;
  const rg = ctx.createLinearGradient(x, peakY, x + w, eaveY);
  rg.addColorStop(0, b.roof); rg.addColorStop(1, b.roofD);
  ctx.fillStyle = rg; ctx.beginPath();
  ctx.moveTo(x - 26, eaveY); ctx.lineTo(x + w * 0.16, peakY);
  ctx.lineTo(x + w * 0.84, peakY); ctx.lineTo(x + w + 26, eaveY);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,.22)'; ctx.lineWidth = 3; ctx.stroke();
  ctx.save(); ctx.beginPath();
  ctx.moveTo(x - 26, eaveY); ctx.lineTo(x + w * 0.16, peakY);
  ctx.lineTo(x + w * 0.84, peakY); ctx.lineTo(x + w + 26, eaveY);
  ctx.closePath(); ctx.clip();
  ctx.strokeStyle = 'rgba(0,0,0,.20)'; ctx.lineWidth = 4;
  for (let row = 0; row < 5; row++) {
    const ry = peakY + 16 + row * 22;
    ctx.beginPath(); ctx.moveTo(x - 30, ry); ctx.lineTo(x + w + 30, ry); ctx.stroke();
    for (let sx = x - 10 + (row % 2) * 24; sx < x + w + 20; sx += 48) {
      ctx.beginPath(); ctx.moveTo(sx, ry); ctx.lineTo(sx - 7, ry + 22); ctx.stroke();
    }
  }
  const sheen = ctx.createLinearGradient(x, peakY, x + w * 0.6, eaveY);
  sheen.addColorStop(0, 'rgba(255,240,200,.30)'); sheen.addColorStop(0.6, 'rgba(255,240,200,0)');
  ctx.fillStyle = sheen; ctx.fillRect(x - 26, peakY, w + 52, eaveY - peakY);
  ctx.restore();
  px(ctx, x + w * 0.16 - 8, peakY - 7, w * 0.68 + 16, 13, b.roofD);          // ridge beam
  px(ctx, x - 30, eaveY - 4, w + 60, 11, '#5e4023');                          // eaves
  // chimney + animated smoke puffs
  const chX = x + w * 0.74;
  px(ctx, chX, peakY - 34, 34, 52, '#8d7a68');
  px(ctx, chX - 4, peakY - 42, 42, 12, '#6e5c4c');
  for (let i = 0; i < 5; i++) {
    const ph = (t * 0.22 + i * 0.2) % 1;
    ell(ctx, chX + 17 + ph * 44 + Math.sin(t * 2 + i * 2) * 6, peakY - 52 - ph * 86,
        11 + ph * 21, 8 + ph * 14, 'rgba(255,252,246,' + (0.62 * (1 - ph)) + ')');
  }
  // dormer window in the roof
  const dmX = x + w * 0.36;
  rr(ctx, dmX - 24, peakY + 30, 48, 46, 6, b.wall);
  ctx.fillStyle = b.roofD; ctx.beginPath();
  ctx.moveTo(dmX - 30, peakY + 34); ctx.lineTo(dmX, peakY + 8); ctx.lineTo(dmX + 30, peakY + 34);
  ctx.closePath(); ctx.fill();
  rr(ctx, dmX - 14, peakY + 40, 28, 30, 12, '#ffd97a');
  px(ctx, dmX - 2, peakY + 40, 4, 30, '#6b4a2a');

  // glowing curtained windows with flower boxes
  const win = (wx, wy) => {
    const glow = ctx.createRadialGradient(wx + 24, wy + 26, 4, wx + 24, wy + 26, 62);
    glow.addColorStop(0, 'rgba(255,205,110,.5)'); glow.addColorStop(1, 'rgba(255,205,110,0)');
    ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(wx + 24, wy + 26, 62, 0, 6.29); ctx.fill();
    rr(ctx, wx - 4, wy - 4, 56, 60, 8, '#6b4a2a');
    const wgrad = ctx.createLinearGradient(wx, wy, wx, wy + 52);
    wgrad.addColorStop(0, '#ffe9a8'); wgrad.addColorStop(1, '#f2a94e');
    rr(ctx, wx, wy, 48, 52, 6, '#f2a94e');
    ctx.fillStyle = wgrad; ctx.beginPath(); ctx.roundRect(wx, wy, 48, 52, 6); ctx.fill();
    ctx.fillStyle = 'rgba(184,67,47,.85)';                                    // curtains
    ctx.beginPath(); ctx.moveTo(wx, wy); ctx.lineTo(wx + 15, wy);
    ctx.quadraticCurveTo(wx + 8, wy + 28, wx, wy + 40); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(wx + 48, wy); ctx.lineTo(wx + 33, wy);
    ctx.quadraticCurveTo(wx + 40, wy + 28, wx + 48, wy + 40); ctx.closePath(); ctx.fill();
    px(ctx, wx + 22, wy, 4.5, 52, '#6b4a2a'); px(ctx, wx, wy + 24, 48, 4.5, '#6b4a2a');
    rr(ctx, wx - 6, wy + 54, 60, 15, 5, '#7a5636');                            // flower box
    for (let i = 0; i < 5; i++) {
      circ(ctx, wx + 2 + i * 12, wy + 54, 6.5, ['#ff8fb2', '#e84a3c', '#ffd166', '#c39bff', '#ff8fb2'][i]);
      circ(ctx, wx + 5 + i * 12, wy + 58, 4.5, '#37963f');
    }
  };
  win(x + 42, y + 96); win(x + w - 90, y + 96);

  // arched door with lantern, step and hanging sign
  const dx = b.doorX, dy = b.doorY;
  ell(ctx, dx, dy + 12, 62, 15, 'rgba(160,140,105,.8)');
  rr(ctx, dx - 36, dy - 108, 72, 112, 30, '#5e4023');
  const dg = ctx.createLinearGradient(dx - 30, dy - 104, dx + 30, dy);
  dg.addColorStop(0, '#96683c'); dg.addColorStop(1, '#6e4a26');
  ctx.fillStyle = dg; ctx.beginPath(); ctx.roundRect(dx - 30, dy - 104, 60, 108, 26); ctx.fill();
  ctx.strokeStyle = 'rgba(50,32,14,.55)'; ctx.lineWidth = 3;
  for (const off of [-15, 0, 15]) { ctx.beginPath(); ctx.moveTo(dx + off, dy - 96); ctx.lineTo(dx + off, dy); ctx.stroke(); }
  circ(ctx, dx + 19, dy - 48, 6, '#ffd166'); circ(ctx, dx + 19, dy - 48, 2.6, '#a8741a');
  rr(ctx, dx - 24, dy - 88, 48, 30, 8, '#ffd97a');                             // door window
  px(ctx, dx - 2, dy - 88, 4, 30, '#6b4a2a');
  const fl = 0.85 + Math.sin(t * 8 + dx) * 0.15;
  const lg = ctx.createRadialGradient(dx + 52, dy - 84, 3, dx + 52, dy - 84, 48 * fl);
  lg.addColorStop(0, 'rgba(255,214,130,.8)'); lg.addColorStop(1, 'rgba(255,214,130,0)');
  ctx.fillStyle = lg; ctx.beginPath(); ctx.arc(dx + 52, dy - 84, 48 * fl, 0, 6.29); ctx.fill();
  px(ctx, dx + 34, dy - 104, 20, 5, '#3a3630');
  rr(ctx, dx + 43, dy - 99, 18, 24, 4, '#2b2822');
  rr(ctx, dx + 46, dy - 96, 12, 18, 3, '#ffd97a');
  if (b.sign) {
    const sway = Math.sin(t * 1.8 + x) * 2;
    px(ctx, dx - 96, dy - 128, 58, 6, '#3a3630');
    ctx.save(); ctx.translate(dx - 74 + sway, dy - 122); ctx.rotate(Math.sin(t * 1.8 + x) * 0.045);
    labelPill(ctx, 0, 22, b.sign, 19, '#ffe9b0', 'rgba(74,47,24,.94)');
    ctx.restore();
  }
  // barrels & crates by the wall
  const barrel = (bx, by) => {
    ell(ctx, bx, by, 17, 6, 'rgba(30,40,26,.3)');
    rr(ctx, bx - 15, by - 40, 30, 40, 9, '#8a6238');
    px(ctx, bx - 15, by - 32, 30, 5, '#5e4023'); px(ctx, bx - 15, by - 13, 30, 5, '#5e4023');
    ell(ctx, bx, by - 40, 15, 6, '#a87c4c');
  };
  barrel(x + 26, y + h + 2); barrel(x + w - 24, y + h + 2);
  rr(ctx, x + w - 72, y + h - 36, 38, 38, 4, '#96703f');
  ctx.strokeStyle = '#6b4a2a'; ctx.lineWidth = 3;
  ctx.strokeRect(x + w - 72, y + h - 36, 38, 38);
  ctx.beginPath(); ctx.moveTo(x + w - 72, y + h - 36); ctx.lineTo(x + w - 34, y + h + 2); ctx.stroke();
  if (b.id === 'smith') {                                                      // anvil + glowing forge vent
    ell(ctx, x + w + 34, y + h + 4, 26, 8, 'rgba(30,40,26,.3)');
    px(ctx, x + w + 20, y + h - 26, 30, 26, '#5e4023');
    ctx.fillStyle = '#4a4f5e'; ctx.beginPath();
    ctx.moveTo(x + w + 8, y + h - 44); ctx.lineTo(x + w + 58, y + h - 44);
    ctx.lineTo(x + w + 46, y + h - 30); ctx.lineTo(x + w + 22, y + h - 30);
    ctx.closePath(); ctx.fill();
    px(ctx, x + w + 8, y + h - 48, 50, 7, '#8d97a8');
    const fg = ctx.createRadialGradient(x + w - 52, y + 118, 3, x + w - 52, y + 118, 44);
    fg.addColorStop(0, 'rgba(255,140,50,.65)'); fg.addColorStop(1, 'rgba(255,140,50,0)');
    ctx.fillStyle = fg; ctx.beginPath(); ctx.arc(x + w - 52, y + 118, 44, 0, 6.29); ctx.fill();
  }
  if (b.enterable) labelPill(ctx, x + w / 2, y - 78, b.name, 19);
}

function drawStable(ctx, b, t) {
  const { x, y, w, h } = b;
  // open-front shelter: dark interior, hay bales, posts, big shingled roof
  ctx.fillStyle = '#4a3420'; ctx.fillRect(x + 14, y + 62, w - 28, h - 62);
  const ig = ctx.createLinearGradient(x, y + 62, x, y + h);
  ig.addColorStop(0, 'rgba(0,0,0,.55)'); ig.addColorStop(1, 'rgba(120,80,40,.25)');
  ctx.fillStyle = ig; ctx.fillRect(x + 14, y + 62, w - 28, h - 62);
  for (const hx of [x + 56, x + w - 76]) {                                     // hay bales
    ell(ctx, hx, y + h - 22, 36, 24, '#e8c268');
    ell(ctx, hx - 8, y + h - 34, 24, 16, '#f2d488');
    ctx.strokeStyle = 'rgba(170,130,50,.7)'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.ellipse(hx, y + h - 22, 26, 16, 0, 0, 6.29); ctx.stroke();
  }
  rr(ctx, x + w / 2 - 40, y + h - 46, 80, 30, 6, '#7a5636');                   // trough
  ell(ctx, x + w / 2, y + h - 44, 36, 9, '#6fc4e8');
  for (const postX of [x + 8, x + w / 2 - 7, x + w - 22]) {
    px(ctx, postX, y + 56, 14, h - 56, '#6b4a2a');
    px(ctx, postX, y + 56, 5, h - 56, '#8a6238');
  }
  px(ctx, x, y + 52, w, 14, '#5e4023');
  const peakY = y - 40, eaveY = y + 60;
  const rg = ctx.createLinearGradient(x, peakY, x + w, eaveY);
  rg.addColorStop(0, b.roof); rg.addColorStop(1, b.roofD);
  ctx.fillStyle = rg; ctx.beginPath();
  ctx.moveTo(x - 24, eaveY); ctx.lineTo(x + w * 0.18, peakY);
  ctx.lineTo(x + w * 0.82, peakY); ctx.lineTo(x + w + 24, eaveY);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,.22)'; ctx.lineWidth = 3; ctx.stroke();
  ctx.save(); ctx.beginPath();
  ctx.moveTo(x - 24, eaveY); ctx.lineTo(x + w * 0.18, peakY);
  ctx.lineTo(x + w * 0.82, peakY); ctx.lineTo(x + w + 24, eaveY);
  ctx.closePath(); ctx.clip();
  ctx.strokeStyle = 'rgba(0,0,0,.2)'; ctx.lineWidth = 4;
  for (let row = 0; row < 5; row++) {
    const ry = peakY + 14 + row * 20;
    ctx.beginPath(); ctx.moveTo(x - 28, ry); ctx.lineTo(x + w + 28, ry); ctx.stroke();
  }
  ctx.restore();
  px(ctx, x - 28, eaveY - 4, w + 56, 11, '#5e4023');
  labelPill(ctx, x + w / 2, y - 66, '🐴 Village Stable', 19);
  // paddock ground
  ell(ctx, 1565, 1778, 196, 128, 'rgba(222,196,138,.4)');
}

function drawFountain(ctx, t) {
  const { x, y, r } = FOUNTAIN;
  shadow(ctx, x + 8, y + 26, r + 14, 26, 0.3);
  ell(ctx, x, y + 18, r + 12, (r + 12) * 0.42, '#8d97a8');                     // stone basin
  ell(ctx, x, y + 8, r + 12, (r + 12) * 0.42, '#b9c4d2');
  const wg = ctx.createRadialGradient(x - 24, y - 6, 10, x, y + 6, r);
  wg.addColorStop(0, '#aee6f7'); wg.addColorStop(1, '#2e8fc4');
  ctx.fillStyle = wg; ctx.beginPath(); ctx.ellipse(x, y + 6, r - 4, (r - 4) * 0.42, 0, 0, 6.29); ctx.fill();
  for (let i = 0; i < 12; i++) {                                               // rim stones
    const a = i / 12 * 6.29;
    ell(ctx, x + Math.cos(a) * (r + 6), y + 8 + Math.sin(a) * (r + 6) * 0.42, 13, 8, i % 2 ? '#a8b4c4' : '#c3ccd6');
  }
  for (let i = 0; i < 3; i++) {                                                // ripples
    const ph = (t * 0.5 + i / 3) % 1;
    ctx.strokeStyle = 'rgba(255,255,255,' + (0.55 * (1 - ph)) + ')'; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.ellipse(x, y + 6, 18 + ph * (r - 24), (18 + ph * (r - 24)) * 0.42, 0, 0, 6.29); ctx.stroke();
  }
  px(ctx, x - 11, y - 66, 22, 68, '#9aa8ba');                                  // center pillar
  px(ctx, x - 11, y - 66, 7, 68, '#c3ccd6');
  ell(ctx, x, y - 66, 34, 13, '#b9c4d2');
  ell(ctx, x, y - 70, 28, 10, '#7fd0f2');
  circ(ctx, x, y - 96, 13, '#ff6eaa');                                         // crystal finial
  ctx.fillStyle = '#ff9ecb'; ctx.beginPath();
  ctx.moveTo(x, y - 122); ctx.lineTo(x + 10, y - 96); ctx.lineTo(x, y - 82); ctx.lineTo(x - 10, y - 96);
  ctx.closePath(); ctx.fill();
  const cg = ctx.createRadialGradient(x, y - 100, 3, x, y - 100, 46);
  cg.addColorStop(0, 'rgba(255,150,200,.6)'); cg.addColorStop(1, 'rgba(255,150,200,0)');
  ctx.fillStyle = cg; ctx.beginPath(); ctx.arc(x, y - 100, 46, 0, 6.29); ctx.fill();
  ctx.strokeStyle = 'rgba(190,235,255,.85)'; ctx.lineWidth = 4; ctx.lineCap = 'round';
  for (let i = 0; i < 6; i++) {                                                // water jets
    const a = i / 6 * 6.29 + t * 0.7;
    const jx = x + Math.cos(a) * (r - 16), jy = y + 4 + Math.sin(a) * (r - 16) * 0.42;
    ctx.beginPath(); ctx.moveTo(x, y - 84);
    ctx.quadraticCurveTo(x + Math.cos(a) * r * 0.55, y - 118, jx, jy);
    ctx.stroke();
    circ(ctx, jx, jy - 3, 3.6, 'rgba(220,245,255,.95)');
  }
  labelPill(ctx, x, y + 84, '⛲ Embervale Fountain', 16.5);
}

function drawAncientTree(ctx, t) {
  const { x, y } = ANCIENT_TREE;
  shadow(ctx, x + 22, y + 12, 120, 26, 0.36);
  ell(ctx, x, y + 16, 150, 44, 'rgba(46,110,52,.5)');                          // mossy clearing
  ctx.fillStyle = '#5e4023'; ctx.beginPath();                                 // gnarled trunk
  ctx.moveTo(x - 42, y + 8); ctx.quadraticCurveTo(x - 30, y - 110, x - 18, y - 190);
  ctx.lineTo(x + 20, y - 190); ctx.quadraticCurveTo(x + 34, y - 100, x + 46, y + 8);
  ctx.quadraticCurveTo(x, y - 16, x - 42, y + 8); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(40,24,10,.55)'; ctx.lineWidth = 5; ctx.lineCap = 'round';
  for (const off of [-24, -6, 14, 30]) {
    ctx.beginPath(); ctx.moveTo(x + off, y);
    ctx.quadraticCurveTo(x + off * 0.7 + Math.sin(t + off) * 2, y - 90, x + off * 0.45, y - 178);
    ctx.stroke();
  }
  ell(ctx, x - 52, y + 4, 30, 11, '#4c341c'); ell(ctx, x + 56, y + 4, 32, 11, '#4c341c');
  // glowing runes carved in the bark
  ctx.font = 'bold 21px Georgia'; ctx.textAlign = 'center';
  const runeGlow = 0.55 + Math.sin(t * 2.6) * 0.35;
  ctx.fillStyle = 'rgba(140,255,200,' + runeGlow + ')';
  ctx.fillText('✦', x - 12, y - 66); ctx.fillText('☾', x + 14, y - 104); ctx.fillText('✿', x - 4, y - 140);
  // vast canopy
  const sway = Math.sin(t * 0.9) * 4;
  const blobs = [[0, -300, 118], [-104, -238, 88], [104, -238, 88], [-58, -196, 82], [60, -192, 82], [0, -238, 104]];
  const greens = ['#1d5c30', '#256b38', '#2e7d42', '#43a047'];
  blobs.forEach(([bx, by, br], i) => {
    const cx = x + bx + sway * (i % 3 ? 1 : 1.5), cy = y + by;
    const g = ctx.createRadialGradient(cx - br * 0.36, cy - br * 0.42, 8, cx, cy, br);
    g.addColorStop(0, greens[3]); g.addColorStop(0.55, greens[i % 3]); g.addColorStop(1, greens[0]);
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(cx, cy, br, 0, 6.29); ctx.fill();
  });
  for (let i = 0; i < 16; i++) {                                               // golden fruit
    const a = i * 2.4;
    circ(ctx, x + Math.cos(a) * 118 + sway, y - 246 + Math.sin(a) * 76, 6, '#ffd166');
    circ(ctx, x + Math.cos(a) * 118 + sway - 2, y - 249 + Math.sin(a) * 76, 2.2, '#ffffff');
  }
  for (let i = 0; i < 5; i++) {                                                // hanging lanterns
    const lx = x - 110 + i * 55, ly = y - 168 + Math.sin(t * 1.7 + i * 1.9) * 5 + (i % 2) * 22;
    ctx.strokeStyle = 'rgba(60,40,20,.8)'; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.moveTo(lx, ly - 34); ctx.lineTo(lx, ly); ctx.stroke();
    const lg = ctx.createRadialGradient(lx, ly + 10, 2, lx, ly + 10, 34);
    lg.addColorStop(0, 'rgba(255,214,130,.8)'); lg.addColorStop(1, 'rgba(255,214,130,0)');
    ctx.fillStyle = lg; ctx.beginPath(); ctx.arc(lx, ly + 10, 34, 0, 6.29); ctx.fill();
    rr(ctx, lx - 9, ly, 18, 22, 6, '#ffb35c');
    ell(ctx, lx, ly + 11, 5, 8, '#fff3c4');
  }
  labelPill(ctx, x, y + 62, '🌳 The Ancient Tree', 19);
}

function drawLighthouse(ctx, t) {
  const { x, y } = LIGHTHOUSE;
  shadow(ctx, x + 18, y + 16, 86, 20, 0.34);
  ell(ctx, x, y + 18, 104, 34, '#d9c184');                                     // rocky point
  for (const [rx, ry, rs] of [[-76, 22, 1.1], [70, 28, 0.9], [-40, 38, 0.7], [44, 42, 0.8]])
    drawRock(ctx, { x: x + rx, y: y + ry, s: rs });
  // rotating light beam
  const beamA = t * 0.45;
  ctx.save(); ctx.translate(x, y - 252); ctx.rotate(Math.sin(beamA) * 0.5 - 0.12);
  const bg = ctx.createLinearGradient(0, 0, 460, 0);
  bg.addColorStop(0, 'rgba(255,240,180,.5)'); bg.addColorStop(1, 'rgba(255,240,180,0)');
  ctx.fillStyle = bg; ctx.beginPath();
  ctx.moveTo(0, 0); ctx.lineTo(460, -58); ctx.lineTo(460, 58); ctx.closePath(); ctx.fill();
  ctx.restore();
  // striped tapered tower
  for (let i = 0; i < 6; i++) {
    const ty = y - i * 38, tw = 76 - i * 5;
    ctx.fillStyle = i % 2 ? '#e84a3c' : '#fff6dd';
    ctx.beginPath();
    ctx.moveTo(x - tw / 2, ty); ctx.lineTo(x - (tw - 5) / 2, ty - 38);
    ctx.lineTo(x + (tw - 5) / 2, ty - 38); ctx.lineTo(x + tw / 2, ty);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(120,60,30,.18)';
    ctx.fillRect(x + tw * 0.16, ty - 38, tw * 0.34, 38);
  }
  px(ctx, x - 42, y - 6, 84, 12, '#8d7a68');                                   // base
  rr(ctx, x - 15, y - 58, 30, 54, 13, '#5e4023');                              // door
  circ(ctx, x + 8, y - 30, 4, '#ffd166');
  rr(ctx, x - 10, y - 140, 20, 28, 9, '#ffd97a');                              // windows
  rr(ctx, x - 9, y - 196, 18, 25, 8, '#ffd97a');
  px(ctx, x - 44, y - 240, 88, 13, '#3a4a5e');                                 // gallery
  for (let i = 0; i < 7; i++) px(ctx, x - 42 + i * 14, y - 258, 4, 19, '#3a4a5e');
  const lampGlow = ctx.createRadialGradient(x, y - 252, 4, x, y - 252, 74);
  lampGlow.addColorStop(0, 'rgba(255,240,180,.95)'); lampGlow.addColorStop(1, 'rgba(255,240,180,0)');
  ctx.fillStyle = lampGlow; ctx.beginPath(); ctx.arc(x, y - 252, 74, 0, 6.29); ctx.fill();
  rr(ctx, x - 24, y - 276, 48, 42, 7, '#ffe9a8');
  ctx.strokeStyle = '#3a4a5e'; ctx.lineWidth = 4; ctx.strokeRect(x - 24, y - 276, 48, 42);
  circ(ctx, x, y - 255, 13, '#fffbe8');
  ctx.fillStyle = '#b8432f'; ctx.beginPath();                                 // cap
  ctx.moveTo(x - 34, y - 276); ctx.lineTo(x, y - 316); ctx.lineTo(x + 34, y - 276);
  ctx.closePath(); ctx.fill();
  circ(ctx, x, y - 320, 7, '#ffd166');
  labelPill(ctx, x, y + 76, '🗼 Mirror Lake Lighthouse', 18);
}

function drawPillar(ctx, p) {
  shadow(ctx, p.x + 8, p.y + 6, 40, 11, 0.34);
  ell(ctx, p.x, p.y + 4, 40, 13, '#7d7194');
  px(ctx, p.x - 27, p.y - 16, 54, 18, '#8d84a0');
  const pg = ctx.createLinearGradient(p.x - 22, 0, p.x + 22, 0);
  pg.addColorStop(0, '#b3a9c6'); pg.addColorStop(0.55, '#9488ab'); pg.addColorStop(1, '#655c7a');
  ctx.fillStyle = pg;
  ctx.beginPath();
  ctx.moveTo(p.x - 22, p.y - 14); ctx.lineTo(p.x - 19, p.y - p.h);
  if (p.broken) { ctx.lineTo(p.x - 4, p.y - p.h - 16); ctx.lineTo(p.x + 9, p.y - p.h + 6); }
  ctx.lineTo(p.x + 19, p.y - p.h); ctx.lineTo(p.x + 22, p.y - 14);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(50,42,70,.45)'; ctx.lineWidth = 2.5;
  for (const off of [-11, 0, 11]) {
    ctx.beginPath(); ctx.moveTo(p.x + off, p.y - 18); ctx.lineTo(p.x + off * 0.85, p.y - p.h + 8); ctx.stroke();
  }
  if (!p.broken) { px(ctx, p.x - 28, p.y - p.h - 16, 56, 17, '#8d84a0'); px(ctx, p.x - 28, p.y - p.h - 16, 56, 6, '#b3a9c6'); }
  ell(ctx, p.x - 12, p.y - p.h * 0.55, 13, 20, 'rgba(85,133,76,.75)');         // moss & vines
  ell(ctx, p.x + 14, p.y - 26, 11, 15, 'rgba(85,133,76,.65)');
  ctx.font = 'bold 17px Georgia'; ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(207,196,255,.8)';
  ctx.fillText('✦', p.x, p.y - p.h * 0.78);
}

function drawBeacon(ctx, b, lit, t) {
  shadow(ctx, b.x + 6, b.y + 6, 44, 12, 0.36);
  ell(ctx, b.x, b.y + 4, 46, 15, '#7d7194');
  px(ctx, b.x - 15, b.y - 58, 30, 60, '#655c7a');                              // pedestal
  px(ctx, b.x - 15, b.y - 58, 9, 60, '#9488ab');
  ctx.fillStyle = '#4a4258'; ctx.beginPath();                                 // brazier bowl
  ctx.moveTo(b.x - 40, b.y - 88); ctx.quadraticCurveTo(b.x, b.y - 52, b.x + 40, b.y - 88);
  ctx.lineTo(b.x + 32, b.y - 96); ctx.lineTo(b.x - 32, b.y - 96);
  ctx.closePath(); ctx.fill();
  ell(ctx, b.x, b.y - 94, 34, 10, lit ? '#ff9a3c' : '#3a3448');
  if (lit) {
    const fg = ctx.createRadialGradient(b.x, b.y - 118, 4, b.x, b.y - 118, 92);
    fg.addColorStop(0, 'rgba(255,170,70,.8)'); fg.addColorStop(1, 'rgba(255,120,40,0)');
    ctx.fillStyle = fg; ctx.beginPath(); ctx.arc(b.x, b.y - 118, 92, 0, 6.29); ctx.fill();
    for (let i = 0; i < 5; i++) {                                              // layered flames
      const fx = b.x - 22 + i * 11, fh = 52 + Math.sin(t * 11 + i * 2.3) * 15 + (i === 2 ? 22 : 0);
      ctx.fillStyle = ['#e85a2e', '#f2782e', '#ff9a3c', '#ffb35c', '#ffd166'][i];
      ctx.beginPath();
      ctx.moveTo(fx - 11, b.y - 92);
      ctx.quadraticCurveTo(fx - 6, b.y - 92 - fh * 0.6, fx + Math.sin(t * 9 + i) * 5, b.y - 92 - fh);
      ctx.quadraticCurveTo(fx + 8, b.y - 92 - fh * 0.55, fx + 11, b.y - 92);
      ctx.closePath(); ctx.fill();
    }
    for (let i = 0; i < 6; i++) {                                              // rising embers
      const ph = (t * 0.7 + i / 6) % 1;
      circ(ctx, b.x + Math.sin(i * 4 + t * 3) * 20, b.y - 100 - ph * 92, 3.2 * (1 - ph) + 1,
           'rgba(255,190,90,' + (1 - ph) + ')');
    }
    labelPill(ctx, b.x, b.y + 40, '🔥 Beacon lit', 15.5, '#ffd9a8', 'rgba(90,40,14,.85)');
  } else {
    labelPill(ctx, b.x, b.y + 40, '🕯 Cold beacon', 15.5, '#cfc4ff', 'rgba(40,34,60,.85)');
  }
}

function drawRuinGate(ctx, t) {
  const { x, y } = RUIN_GATE;
  shadow(ctx, x + 10, y + 10, 150, 24, 0.36);
  for (const sideSign of [-1, 1]) {                                            // twin towers
    const tx = x + sideSign * 104;
    const tg = ctx.createLinearGradient(tx - 34, 0, tx + 34, 0);
    tg.addColorStop(0, '#b3a9c6'); tg.addColorStop(0.55, '#9488ab'); tg.addColorStop(1, '#655c7a');
    ctx.fillStyle = tg; ctx.fillRect(tx - 34, y - 236, 68, 238);
    ctx.strokeStyle = 'rgba(50,42,70,.4)'; ctx.lineWidth = 2.5;
    for (let row = 0; row < 6; row++) {
      ctx.beginPath(); ctx.moveTo(tx - 34, y - 200 + row * 38); ctx.lineTo(tx + 34, y - 200 + row * 38); ctx.stroke();
    }
    px(ctx, tx - 42, y - 254, 84, 20, '#7d7194');
    ell(ctx, tx - 14, y - 120, 15, 26, 'rgba(85,133,76,.7)');
    ctx.font = 'bold 22px Georgia'; ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(207,196,255,.85)';
    ctx.fillText(sideSign < 0 ? '☾' : '✦', tx, y - 168);
    circ(ctx, tx, y - 272, 12, '#ff9a3c');                                      // brazier flame
    const fg = ctx.createRadialGradient(tx, y - 272, 3, tx, y - 272, 46);
    fg.addColorStop(0, 'rgba(255,170,70,.75)'); fg.addColorStop(1, 'rgba(255,120,40,0)');
    ctx.fillStyle = fg; ctx.beginPath(); ctx.arc(tx, y - 272, 46, 0, 6.29); ctx.fill();
  }
  px(ctx, x - 140, y - 248, 280, 34, '#8d84a0');                               // lintel
  px(ctx, x - 140, y - 248, 280, 10, '#b3a9c6');
  ctx.strokeStyle = 'rgba(50,42,70,.45)'; ctx.lineWidth = 3;
  ctx.strokeRect(x - 140, y - 248, 280, 34);
  const cg = ctx.createRadialGradient(x, y - 231, 3, x, y - 231, 58);          // gate crystal
  cg.addColorStop(0, 'rgba(255,150,200,.75)'); cg.addColorStop(1, 'rgba(255,110,170,0)');
  ctx.fillStyle = cg; ctx.beginPath(); ctx.arc(x, y - 231, 58, 0, 6.29); ctx.fill();
  ctx.fillStyle = '#ff6eaa'; ctx.beginPath();
  ctx.moveTo(x, y - 262); ctx.lineTo(x + 19, y - 231); ctx.lineTo(x, y - 200); ctx.lineTo(x - 19, y - 231);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = '#a83a68'; ctx.lineWidth = 2.5; ctx.stroke();
  circ(ctx, x - 5, y - 240, 4.5, '#ffffff');
  labelPill(ctx, x, y - 300, '🏛 Sunken Ruins', 23);
}

/* ================= ambient life ================= */
function drawAmbient(ctx, cam, t) {
  // drifting petals / leaves across the whole world
  for (let i = 0; i < 30; i++) {
    const sp = 15 + (i % 5) * 6;
    const lx = cam.x + (((i * 173 + t * sp) % (VIEW_W + 170)) - 85);
    const ly = cam.y + (((i * 211 + t * (10 + (i % 4) * 4)) % (VIEW_H + 130)) - 65) + Math.sin(t * 1.7 + i * 2.1) * 14;
    ctx.save(); ctx.translate(lx, ly); ctx.rotate(t * 1.4 + i);
    ell(ctx, 0, 0, 6.5, 3.6, i % 3 ? 'rgba(255,190,215,.8)' : 'rgba(190,230,150,.8)');
    ctx.restore();
  }
  // fireflies over the pinewood + lake shore
  for (let i = 0; i < 26; i++) {
    const fx = 120 + ((i * 149) % 900) + Math.sin(t * 0.9 + i * 2.7) * 26;
    const fy = 140 + ((i * 197) % 900) + Math.cos(t * 1.1 + i * 1.9) * 20;
    if (fx < cam.x - 30 || fx > cam.x + VIEW_W + 30 || fy < cam.y - 30 || fy > cam.y + VIEW_H + 30) continue;
    const glow = 0.35 + 0.65 * Math.abs(Math.sin(t * 2.4 + i * 1.7));
    const fg = ctx.createRadialGradient(fx, fy, 1, fx, fy, 17);
    fg.addColorStop(0, 'rgba(220,255,160,' + glow + ')'); fg.addColorStop(1, 'rgba(220,255,160,0)');
    ctx.fillStyle = fg; ctx.beginPath(); ctx.arc(fx, fy, 17, 0, 6.29); ctx.fill();
    circ(ctx, fx, fy, 2.6, 'rgba(245,255,200,' + glow + ')');
  }
  // birds circling high over the lake
  for (let i = 0; i < 5; i++) {
    const a = t * 0.16 + i * 1.26;
    const bx = LAKE.x + Math.cos(a) * (300 + i * 46), by = LAKE.y - 190 + Math.sin(a) * 90;
    if (bx < cam.x - 40 || bx > cam.x + VIEW_W + 40 || by < cam.y - 40 || by > cam.y + VIEW_H + 40) continue;
    const flap = Math.sin(t * 9 + i * 2) * 6;
    ctx.strokeStyle = 'rgba(40,50,70,.8)'; ctx.lineWidth = 3; ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(bx - 13, by + flap); ctx.quadraticCurveTo(bx - 4, by - 5, bx, by);
    ctx.quadraticCurveTo(bx + 4, by - 5, bx + 13, by + flap);
    ctx.stroke();
  }
}
