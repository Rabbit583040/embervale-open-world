// render-interiors.js — the two enterable buildings from inside:
// The Sleepy Fox Inn (fireplace, tables, sleeping cat, Bram behind the bar)
// and Ember & Anvil Smithy (roaring forge, weapon rack, anvil, Pip at work).

import { clamp } from './util.js';
import { VIEW_W, VIEW_H } from './world-map.js';
import { NPCS, HERO_LOOK } from './character.js';
import { px, rr, ell, circ, shadow, labelPill, nameTag, drawPerson } from './render-characters.js';

export function drawInterior(ctx, G, t) {
  const inn = G.scene === 'inn';
  // back wall (warm plaster / stone) with timber beams
  const wallG = ctx.createLinearGradient(0, 0, 0, 300);
  if (inn) { wallG.addColorStop(0, '#e8cf9e'); wallG.addColorStop(1, '#cfa96e'); }
  else { wallG.addColorStop(0, '#8d8578'); wallG.addColorStop(1, '#6e665a'); }
  ctx.fillStyle = wallG; ctx.fillRect(0, 0, VIEW_W, 302);
  if (!inn) {                                        // stone block courses
    ctx.strokeStyle = 'rgba(50,44,36,.4)'; ctx.lineWidth = 3;
    for (let row = 0; row < 5; row++) {
      ctx.beginPath(); ctx.moveTo(0, 44 + row * 56); ctx.lineTo(VIEW_W, 44 + row * 56); ctx.stroke();
      for (let x = (row % 2) * 70; x < VIEW_W; x += 140) {
        ctx.beginPath(); ctx.moveTo(x, row * 56); ctx.lineTo(x, 44 + row * 56); ctx.stroke();
      }
    }
  }
  px(ctx, 0, 0, VIEW_W, 26, '#5e4023');
  for (const bx of [120, 420, 720, 1020]) px(ctx, bx, 0, 22, 302, 'rgba(94,64,35,.85)');
  px(ctx, 0, 288, VIEW_W, 16, '#5e4023');

  // plank floor with grain + warm light pools
  const floorG = ctx.createLinearGradient(0, 300, 0, VIEW_H);
  floorG.addColorStop(0, inn ? '#a87c4c' : '#7d6a52');
  floorG.addColorStop(1, inn ? '#8a6238' : '#5f5040');
  ctx.fillStyle = floorG; ctx.fillRect(0, 300, VIEW_W, VIEW_H - 300);
  for (let y = 300, row = 0; y < VIEW_H; y += 42, row++) {
    px(ctx, 0, y, VIEW_W, 3, 'rgba(60,38,18,.5)');
    for (let x = (row % 2) * 130; x < VIEW_W; x += 260) px(ctx, x, y, 3, 42, 'rgba(60,38,18,.4)');
    ctx.strokeStyle = 'rgba(255,230,180,.13)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(0, y + 14 + (row % 3) * 6);
    ctx.bezierCurveTo(300, y + 8, 800, y + 22, VIEW_W, y + 12); ctx.stroke();
  }
  // patterned rug
  rr(ctx, 380, 452, 440, 150, 16, inn ? '#a63d2a' : '#4a4f5e');
  rr(ctx, 396, 466, 408, 122, 12, inn ? '#c4523a' : '#5a6070');
  ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.roundRect(412, 480, 376, 94, 10); ctx.stroke();
  for (let i = 0; i < 7; i++) {
    ctx.save(); ctx.translate(452 + i * 50, 527); ctx.rotate(Math.PI / 4);
    px(ctx, -11, -11, 22, 22, i % 2 ? '#ffd166' : '#ffe9b0'); ctx.restore();
  }

  drawWindows(ctx, inn, t);
  if (inn) drawInnFurnishings(ctx, t); else drawSmithyFurnishings(ctx, t);
  drawHangingLanterns(ctx, t);

  // exit mat
  rr(ctx, VIEW_W / 2 - 86, VIEW_H - 92, 172, 54, 10, '#6b4a2a');
  rr(ctx, VIEW_W / 2 - 76, VIEW_H - 84, 152, 38, 8, '#8a6238');
  labelPill(ctx, VIEW_W / 2, VIEW_H - 65, '🚪 EXIT — press E', 16.5);

  // people depth-sorted with the bar counter (base y=450): in front of
  // Bram behind it, but behind a hero standing south of it — drawing the
  // counter unconditionally last used to swallow the hero's head/torso.
  const people = [];
  for (const npc of NPCS) if (npc.scene === G.scene) people.push({ npc, y: npc.y });
  people.push({ hero: true, y: G.py });
  if (inn) people.push({ counter: true, y: 450 });
  people.sort((a, b) => a.y - b.y);
  for (const p of people) {
    if (p.counter) {
      drawBarCounter(ctx, t);
    } else if (p.hero) {
      if (G.invulnT > 0 && Math.floor(t * 14) % 2 === 0) ctx.globalAlpha = 0.45;
      drawPerson(ctx, G.px, G.py, HERO_LOOK, { dir: G.dir, walk: G.walkPhase, moving: G.moving, swing: G.swingT, t });
      ctx.globalAlpha = 1;
      labelPill(ctx, G.px, G.py - 142, '⭐ YOU', 14.5, '#ffffff', 'rgba(30,90,70,.85)');
    } else {
      drawPerson(ctx, p.npc.x, p.npc.y, p.npc.look, { dir: p.npc.dir, t, small: p.npc.small });
      nameTag(ctx, p.npc.x, p.npc.y - 140, p.npc.name, p.npc.title);
    }
  }

  // top-right: the quest tracker owns top-center, the HP panel top-left
  labelPill(ctx, VIEW_W - 170, 52, inn ? '🦊 The Sleepy Fox Inn' : '⚒ Ember & Anvil Smithy', 22);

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
  const vg = ctx.createRadialGradient(VIEW_W / 2, VIEW_H / 2, VIEW_H * 0.48, VIEW_W / 2, VIEW_H / 2, VIEW_H * 1.02);
  vg.addColorStop(0, 'rgba(30,18,8,0)'); vg.addColorStop(1, 'rgba(30,18,8,.36)');
  ctx.fillStyle = vg; ctx.fillRect(0, 0, VIEW_W, VIEW_H);
}

function drawWindows(ctx, inn, t) {
  for (const wx of [196, 906]) {
    const glow = ctx.createRadialGradient(wx + 50, 128, 8, wx + 50, 128, 130);
    glow.addColorStop(0, 'rgba(190,230,255,.5)'); glow.addColorStop(1, 'rgba(190,230,255,0)');
    ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(wx + 50, 128, 130, 0, 6.29); ctx.fill();
    rr(ctx, wx - 6, 48, 112, 160, 46, '#5e4023');
    const sky = ctx.createLinearGradient(wx, 54, wx, 202);
    sky.addColorStop(0, '#aee6f7'); sky.addColorStop(0.7, '#d8f2e2'); sky.addColorStop(1, '#8fce6a');
    ctx.fillStyle = sky; ctx.beginPath(); ctx.roundRect(wx, 54, 100, 148, 42); ctx.fill();
    circ(ctx, wx + 72, 92, 17, '#fff3b0');                        // sun
    ell(ctx, wx + 30, 96, 24, 10, 'rgba(255,255,255,.9)');        // cloud
    ell(ctx, wx + 48, 88, 18, 9, 'rgba(255,255,255,.9)');
    ell(ctx, wx + 18, 196, 44, 22, '#57a047');                    // hills
    ell(ctx, wx + 82, 200, 40, 20, '#6db85a');
    px(ctx, wx + 47, 54, 6, 148, '#5e4023');
    px(ctx, wx, 124, 100, 6, '#5e4023');
    ctx.fillStyle = inn ? 'rgba(184,67,47,.9)' : 'rgba(74,79,94,.9)';   // curtains
    ctx.beginPath(); ctx.moveTo(wx, 54); ctx.lineTo(wx + 26, 54);
    ctx.quadraticCurveTo(wx + 14, 130, wx, 168); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(wx + 100, 54); ctx.lineTo(wx + 74, 54);
    ctx.quadraticCurveTo(wx + 86, 130, wx + 100, 168); ctx.closePath(); ctx.fill();
  }
}

function drawFire(ctx, cx, baseY, scale, t, hue) {
  const glow = ctx.createRadialGradient(cx, baseY - 40 * scale, 6, cx, baseY - 40 * scale, 190 * scale);
  glow.addColorStop(0, 'rgba(255,150,60,.55)'); glow.addColorStop(1, 'rgba(255,120,40,0)');
  ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(cx, baseY - 40 * scale, 190 * scale, 0, 6.29); ctx.fill();
  for (let i = 0; i < 6; i++) {
    const fx = cx - 44 * scale + i * 17 * scale;
    const fh = (58 + Math.sin(t * 10 + i * 2.1) * 16 + Math.sin(t * 23 + i) * 7) * scale;
    ctx.fillStyle = ['#e85a2e', '#f2782e', '#ff9a3c', '#ffb35c', '#ffd166', '#fff0b0'][i];
    ctx.beginPath();
    ctx.moveTo(fx - 13 * scale, baseY);
    ctx.quadraticCurveTo(fx - 7 * scale, baseY - fh * 0.6, fx + Math.sin(t * 8 + i) * 6 * scale, baseY - fh);
    ctx.quadraticCurveTo(fx + 9 * scale, baseY - fh * 0.55, fx + 13 * scale, baseY);
    ctx.closePath(); ctx.fill();
  }
  for (let i = 0; i < 8; i++) {                                  // embers
    const ph = (t * 0.55 + i / 8) % 1;
    circ(ctx, cx + Math.sin(i * 3.7 + t * 2.4) * 40 * scale, baseY - 16 - ph * 130 * scale,
         3 * (1 - ph) + 1, 'rgba(255,190,90,' + (1 - ph) + ')');
  }
}

function drawInnFurnishings(ctx, t) {
  // stone fireplace, left wall
  px(ctx, 84, 96, 196, 210, '#8d8578');
  ctx.strokeStyle = 'rgba(60,52,42,.45)'; ctx.lineWidth = 3;
  for (let row = 0; row < 5; row++) { ctx.beginPath(); ctx.moveTo(84, 138 + row * 42); ctx.lineTo(280, 138 + row * 42); ctx.stroke(); }
  px(ctx, 70, 82, 224, 20, '#6b4a2a');                           // mantel
  circ(ctx, 116, 68, 11, '#ffd166'); px(ctx, 112, 68, 8, 14, '#a8741a');   // candle + trophy
  rr(ctx, 226, 52, 26, 30, 5, '#c9962e'); circ(ctx, 239, 60, 8, '#ffe9a8');
  ctx.fillStyle = '#2e1c10'; ctx.beginPath();                   // firebox arch
  ctx.moveTo(118, 306); ctx.lineTo(118, 196); ctx.quadraticCurveTo(182, 146, 246, 196);
  ctx.lineTo(246, 306); ctx.closePath(); ctx.fill();
  px(ctx, 140, 282, 84, 13, '#4a2c16');                          // logs
  px(ctx, 152, 268, 66, 12, '#5e3a1e');
  drawFire(ctx, 182, 292, 1.05, t);
  ell(ctx, 182, 312, 92, 15, '#6e665a');                         // hearth
  // sleeping cat on the hearth rug
  const br = Math.sin(t * 1.9) * 1.8;
  ell(ctx, 330, 344, 52, 15, 'rgba(163,61,42,.65)');
  ell(ctx, 330, 336 + br * 0.3, 38, 17 + br, '#e8913c');
  circ(ctx, 362, 328 + br * 0.3, 16, '#f2a54e');
  ctx.fillStyle = '#e8913c';
  ctx.beginPath(); ctx.moveTo(350, 318); ctx.lineTo(348, 302); ctx.lineTo(360, 312); ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.moveTo(366, 314); ctx.lineTo(372, 300); ctx.lineTo(378, 314); ctx.closePath(); ctx.fill();
  px(ctx, 356, 328, 8, 2.6, '#7a4a1e'); px(ctx, 368, 328, 8, 2.6, '#7a4a1e');  // closed eyes
  circ(ctx, 366, 336, 3, '#c96a7a');
  ctx.strokeStyle = '#d97e2e'; ctx.lineWidth = 8; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(296, 340);
  ctx.quadraticCurveTo(268, 330 + Math.sin(t * 2.2) * 5, 272, 312 + Math.sin(t * 2.2) * 7); ctx.stroke();
  ctx.font = 'bold 19px Georgia'; ctx.fillStyle = 'rgba(255,243,208,.9)'; ctx.textAlign = 'center';
  ctx.fillText('z', 392, 306 + Math.sin(t * 2) * 4);
  ctx.font = 'bold 25px Georgia';
  ctx.fillText('Z', 408, 282 + Math.sin(t * 2 + 1) * 5);
  // shelves with bottles, right wall
  for (const sy of [120, 176]) {
    px(ctx, 852, sy + 44, 260, 11, '#6b4a2a');
    for (let i = 0; i < 7; i++) {
      const bx = 868 + i * 36, bh = 34 + (i % 3) * 7;
      rr(ctx, bx, sy + 44 - bh, 21, bh, 6, ['#3a8a5e', '#b8432f', '#3f7fb8', '#c9962e', '#7a4fb8', '#2e9e8a', '#d97e2e'][i]);
      px(ctx, bx + 7, sy + 36 - bh, 7, 10, '#8a6238');
      ell(ctx, bx + 6, sy + 44 - bh * 0.62, 3.6, 8, 'rgba(255,255,255,.55)');
    }
  }
  // round tables with mugs, stools, a stew pot
  const table = (tx, ty) => {
    shadow(ctx, tx, ty + 44, 78, 15, 0.3);
    px(ctx, tx - 9, ty, 18, 46, '#5e4023');
    ell(ctx, tx, ty, 84, 27, '#8a6238');
    ell(ctx, tx, ty - 5, 84, 27, '#a87c4c');
    ell(ctx, tx, ty - 5, 66, 20, '#c49a66');
    for (const [mx, my, mc] of [[-36, -12, '#b8432f'], [30, -6, '#3f7fb8'], [2, -18, '#c9962e']]) {
      rr(ctx, tx + mx - 9, ty + my - 16, 18, 17, 4, mc);
      ell(ctx, tx + mx, ty + my - 16, 9, 4, '#fff3d0');
    }
    circ(ctx, tx - 8, ty - 14, 13, '#e8dcc4');                   // bread plate
    ell(ctx, tx - 8, ty - 17, 11, 7, '#d9a85e');
    for (const sx of [tx - 104, tx + 104]) {
      ell(ctx, sx, ty + 34, 25, 9, '#6b4a2a');
      px(ctx, sx - 17, ty + 36, 8, 26, '#5e4023'); px(ctx, sx + 9, ty + 36, 8, 26, '#5e4023');
    }
  };
  table(238, 486); table(962, 486);
  // barrels in the corner
  for (const [bx, by] of [[1088, 352], [1036, 366]]) {
    ell(ctx, bx, by + 4, 30, 9, 'rgba(30,20,10,.35)');
    rr(ctx, bx - 27, by - 66, 54, 68, 15, '#8a6238');
    px(ctx, bx - 27, by - 52, 54, 7, '#5e4023'); px(ctx, bx - 27, by - 20, 54, 7, '#5e4023');
    ell(ctx, bx, by - 66, 27, 10, '#a87c4c');
  }
}

function drawBarCounter(ctx, t) {
  // long bar in front of Bram (drawn after people so he stands behind it)
  shadow(ctx, 600, 452, 250, 18, 0.32);
  px(ctx, 372, 392, 456, 58, '#7a5636');
  for (let i = 0; i < 9; i++) px(ctx, 386 + i * 50, 398, 40, 46, 'rgba(60,38,18,.35)');
  px(ctx, 358, 374, 484, 22, '#96683c');
  px(ctx, 358, 374, 484, 7, '#c49a66');
  for (let i = 0; i < 5; i++) {                                  // mugs + bottles on the bar
    const mx = 412 + i * 92;
    rr(ctx, mx, 348, 20, 26, 5, ['#b8432f', '#3f7fb8', '#3a8a5e', '#c9962e', '#7a4fb8'][i]);
    ell(ctx, mx + 10, 348, 10, 4.5, '#fff3d0');
  }
  circ(ctx, 600, 356, 17, '#4a4f5e');                            // stew pot
  ell(ctx, 600, 346, 17, 7, '#8d97a8');
  const steam = Math.sin(t * 3) * 4;
  ell(ctx, 592 + steam, 322, 7, 11, 'rgba(255,255,255,.55)');
  ell(ctx, 608 - steam, 306, 6, 10, 'rgba(255,255,255,.45)');
}

function drawSmithyFurnishings(ctx, t) {
  // roaring forge, left wall
  px(ctx, 76, 84, 250, 222, '#5e564c');
  ctx.strokeStyle = 'rgba(40,34,26,.5)'; ctx.lineWidth = 3;
  for (let row = 0; row < 5; row++) { ctx.beginPath(); ctx.moveTo(76, 128 + row * 44); ctx.lineTo(326, 128 + row * 44); ctx.stroke(); }
  px(ctx, 164, 18, 74, 78, '#6e665a');                           // chimney hood
  ctx.fillStyle = '#4a443c'; ctx.beginPath();
  ctx.moveTo(96, 108); ctx.lineTo(164, 62); ctx.lineTo(238, 62); ctx.lineTo(306, 108);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#241408'; ctx.beginPath();                   // forge mouth
  ctx.moveTo(112, 306); ctx.lineTo(112, 206); ctx.quadraticCurveTo(201, 150, 290, 206);
  ctx.lineTo(290, 306); ctx.closePath(); ctx.fill();
  ell(ctx, 201, 296, 76, 17, '#3a2410');                         // coals
  for (let i = 0; i < 9; i++)
    circ(ctx, 146 + i * 14, 292 - (i % 3) * 6, 8, i % 2 ? '#ff7a2e' : '#ffb35c');
  drawFire(ctx, 201, 300, 1.3, t);
  ell(ctx, 201, 316, 108, 16, '#4a443c');
  // bellows beside the forge (Pip's station)
  ctx.save(); ctx.translate(392, 330); ctx.rotate(-0.16 + Math.sin(t * 2.4) * 0.05);
  ctx.fillStyle = '#a87444'; ctx.beginPath();
  ctx.moveTo(-58, 0); ctx.quadraticCurveTo(0, -34, 62, -8); ctx.lineTo(62, 10);
  ctx.quadraticCurveTo(0, 30, -58, 12); ctx.closePath(); ctx.fill();
  px(ctx, -86, -4, 30, 9, '#6b4a2a'); px(ctx, 60, -6, 34, 8, '#4a4f5e');
  ctx.restore();
  // weapon rack: swords, axe, shield, spear
  px(ctx, 872, 96, 264, 14, '#5e4023'); px(ctx, 872, 232, 264, 12, '#5e4023');
  px(ctx, 872, 96, 13, 148, '#5e4023'); px(ctx, 1123, 96, 13, 148, '#5e4023');
  for (let i = 0; i < 4; i++) {
    const sx = 916 + i * 54;
    const bg = ctx.createLinearGradient(sx, 120, sx, 224);
    bg.addColorStop(0, '#eef4fb'); bg.addColorStop(1, '#93a5ba');
    ctx.fillStyle = bg; ctx.beginPath();
    ctx.moveTo(sx - 6, 128); ctx.lineTo(sx, 112); ctx.lineTo(sx + 6, 128);
    ctx.lineTo(sx + 4, 206); ctx.lineTo(sx - 4, 206); ctx.closePath(); ctx.fill();
    px(ctx, sx - 15, 206, 30, 7, '#c9962e');
    px(ctx, sx - 4, 213, 8, 20, '#5a3d22');
    circ(ctx, sx, 237, 5.5, i % 2 ? '#ff6eaa' : '#6be8ff');
  }
  circ(ctx, 1086, 168, 40, '#b8432f');                           // round shield
  circ(ctx, 1086, 168, 31, '#d95f43');
  ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 5;
  ctx.beginPath(); ctx.arc(1086, 168, 36, 0, 6.29); ctx.stroke();
  circ(ctx, 1086, 168, 12, '#c9962e');
  // anvil + quench barrel + workbench
  shadow(ctx, 512, 500, 64, 14, 0.32);
  px(ctx, 478, 448, 68, 50, '#5e4023');
  ctx.fillStyle = '#4a4f5e'; ctx.beginPath();
  ctx.moveTo(448, 424); ctx.lineTo(566, 424); ctx.lineTo(540, 448); ctx.lineTo(478, 448);
  ctx.closePath(); ctx.fill();
  px(ctx, 448, 416, 118, 11, '#aeb9c8');
  const spark = Math.sin(t * 13) > 0.72;
  if (spark) for (let i = 0; i < 6; i++)
    circ(ctx, 507 + Math.cos(i * 1.9) * 26, 404 - Math.abs(Math.sin(i * 2.4)) * 22, 2.8, '#ffd166');
  ell(ctx, 648, 506, 34, 11, 'rgba(30,20,10,.35)');
  rr(ctx, 618, 438, 60, 66, 15, '#7a5636');
  px(ctx, 618, 454, 60, 7, '#4a3420'); px(ctx, 618, 484, 60, 7, '#4a3420');
  ell(ctx, 648, 438, 30, 11, '#3f9fd8');
  ell(ctx, 638, 435, 13, 5, 'rgba(255,255,255,.6)');
  shadow(ctx, 952, 512, 130, 16, 0.3);                           // workbench
  px(ctx, 838, 448, 228, 20, '#96683c'); px(ctx, 838, 448, 228, 7, '#c49a66');
  px(ctx, 850, 468, 16, 44, '#6b4a2a'); px(ctx, 1038, 468, 16, 44, '#6b4a2a');
  rr(ctx, 872, 416, 52, 32, 6, '#8d97a8');                       // ingots + tools
  rr(ctx, 884, 398, 44, 24, 6, '#aeb9c8');
  ctx.save(); ctx.translate(982, 438); ctx.rotate(0.5);
  px(ctx, -4, -34, 8, 40, '#8a6238'); px(ctx, -17, -48, 34, 17, '#4a4f5e'); ctx.restore();
  circ(ctx, 1028, 434, 15, '#ff9a3c');
  ell(ctx, 1028, 434, 9, 6, '#ffd166');
  // armor stand
  px(ctx, 736, 300, 10, 150, '#5e4023');
  ell(ctx, 741, 452, 34, 10, '#4a3420');
  const ag = ctx.createLinearGradient(700, 210, 782, 330);
  ag.addColorStop(0, '#c3ccd6'); ag.addColorStop(0.5, '#8d97a8'); ag.addColorStop(1, '#6e7885');
  ctx.fillStyle = ag; ctx.beginPath();
  ctx.moveTo(706, 238); ctx.quadraticCurveTo(741, 216, 776, 238);
  ctx.lineTo(766, 326); ctx.quadraticCurveTo(741, 340, 716, 326);
  ctx.closePath(); ctx.fill();
  circ(ctx, 741, 272, 13, '#ffd166');
  ell(ctx, 741, 206, 24, 27, '#aeb9c8');                         // helmet
  px(ctx, 723, 202, 36, 7, '#4a4f5e');
  ctx.fillStyle = '#e84a3c'; ctx.beginPath();
  ctx.moveTo(741, 180); ctx.quadraticCurveTo(772, 168, 780, 196);
  ctx.quadraticCurveTo(758, 190, 744, 196); ctx.closePath(); ctx.fill();
}

function drawHangingLanterns(ctx, t) {
  for (const lx of [330, 600, 870]) {
    const sway = Math.sin(t * 1.6 + lx) * 5;
    ctx.strokeStyle = 'rgba(50,36,20,.85)'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(lx, 24); ctx.lineTo(lx + sway, 88); ctx.stroke();
    const fl = 0.85 + Math.sin(t * 7.5 + lx) * 0.15;
    const g = ctx.createRadialGradient(lx + sway, 108, 3, lx + sway, 108, 66 * fl);
    g.addColorStop(0, 'rgba(255,214,130,.75)'); g.addColorStop(1, 'rgba(255,214,130,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(lx + sway, 108, 66 * fl, 0, 6.29); ctx.fill();
    rr(ctx, lx + sway - 14, 88, 28, 38, 7, '#2b2822');
    rr(ctx, lx + sway - 10, 93, 20, 28, 5, '#ffd97a');
    ell(ctx, lx + sway, 107, 6, 10, '#fff3c4');
    ctx.fillStyle = '#2b2822'; ctx.beginPath();
    ctx.moveTo(lx + sway - 18, 90); ctx.lineTo(lx + sway, 74); ctx.lineTo(lx + sway + 18, 90);
    ctx.closePath(); ctx.fill();
  }
}
