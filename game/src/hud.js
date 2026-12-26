// hud.js — everything drawn over the world: HP/inventory/quest-tracker panels,
// minimap, full world-map overlay (M), dialogue with portraits, toast messages,
// boss HP bar, off-screen objective arrow, and title / win / game-over screens.

import { clamp, dist, fmtTime } from './util.js';
import { VIEW_W, VIEW_H, WORLD_W, WORLD_H, DISTRICTS, ROADS, LAKE, OASIS,
         BUILDINGS, BEACONS, ARENA, LIGHTHOUSE, ANCIENT_TREE, FOUNTAIN } from './world-map.js';
import { currentObjective, interactHint, QUEST_STEPS } from './quests.js';
import { cameraFor } from './render-world.js';
import { px, rr, ell, circ, panel, labelPill, drawPerson } from './render-characters.js';

export const TITLE_START = { x: VIEW_W / 2 - 150, y: 486, w: 300, h: 62 };
export const WIN_AGAIN = { x: VIEW_W / 2 - 268, y: 500, w: 252, h: 56 };
export const WIN_ROAM = { x: VIEW_W / 2 + 16, y: 500, w: 252, h: 56 };
export const OVER_RESPAWN = { x: VIEW_W / 2 - 150, y: 470, w: 300, h: 60 };

function text(ctx, str, x, y, font, color, align) {
  ctx.font = font; ctx.fillStyle = color;
  ctx.textAlign = align || 'left'; ctx.textBaseline = 'middle';
  ctx.fillText(str, x, y);
}
function outlinedText(ctx, str, x, y, font, color, align) {
  ctx.font = font; ctx.textAlign = align || 'center'; ctx.textBaseline = 'middle';
  ctx.lineWidth = 6; ctx.strokeStyle = 'rgba(24,16,6,.88)';
  ctx.strokeText(str, x, y);
  ctx.fillStyle = color; ctx.fillText(str, x, y);
}
function wrapText(ctx, str, x, y, maxW, lineH, font, color) {
  ctx.font = font; ctx.fillStyle = color; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  const words = str.split(' '); let line = '', ly = y;
  for (const word of words) {
    const test = line ? line + ' ' + word : word;
    if (ctx.measureText(test).width > maxW && line) { ctx.fillText(line, x, ly); line = word; ly += lineH; }
    else line = test;
  }
  if (line) ctx.fillText(line, x, ly);
  return ly;
}
function button(ctx, rect, label, t, primary) {
  const pulse = primary ? 1 + Math.sin(t * 4) * 0.02 : 1;
  ctx.save(); ctx.translate(rect.x + rect.w / 2, rect.y + rect.h / 2); ctx.scale(pulse, pulse);
  const g = ctx.createLinearGradient(0, -rect.h / 2, 0, rect.h / 2);
  if (primary) { g.addColorStop(0, '#57a047'); g.addColorStop(1, '#2e6b3a'); }
  else { g.addColorStop(0, '#5a4a30'); g.addColorStop(1, '#3d3020'); }
  rr(ctx, -rect.w / 2, -rect.h / 2 + 4, rect.w, rect.h, 14, 'rgba(0,0,0,.4)');
  ctx.fillStyle = g; ctx.beginPath(); ctx.roundRect(-rect.w / 2, -rect.h / 2, rect.w, rect.h, 14); ctx.fill();
  ctx.strokeStyle = '#ffd97a'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.roundRect(-rect.w / 2, -rect.h / 2, rect.w, rect.h, 14); ctx.stroke();
  text(ctx, label, 0, 2, 'bold 24px Georgia, serif', '#ffe9b0', 'center');
  ctx.restore();
}

/* ================= in-game HUD ================= */
export function drawHUD(ctx, G, t) {
  if (G.screen !== 'play') return;
  drawHpPanel(ctx, G);
  drawQuestTracker(ctx, G, t);
  if (G.scene === 'world') drawMinimap(ctx, G, t);
  drawInventory(ctx, G);
  drawStatusCorner(ctx, G);
  if (G.boss) drawBossBar(ctx, G, t);
  if (G.scene === 'world' && !G.mapOpen) drawObjectiveArrow(ctx, G, t);

  if (G.msgT > 0 && G.msg) {
    ctx.globalAlpha = clamp(G.msgT, 0, 1);
    const fontPx = G.msg.length > 64 ? 17.5 : 20;
    labelPill(ctx, VIEW_W / 2, G.boss ? 196 : 128, G.msg, fontPx, '#fff6dd', 'rgba(38,28,14,.92)');
    ctx.globalAlpha = 1;
  }
  const hint = interactHint(G);
  if (hint && !G.dialog) {
    const bob = Math.sin(t * 5) * 3;
    labelPill(ctx, VIEW_W / 2, VIEW_H - 108 + bob, hint, 20, '#ffffff', 'rgba(30,90,70,.92)');
  }
  if (G.dialog) drawDialog(ctx, G, t);
  if (G.mapOpen) drawWorldMap(ctx, G, t);
}

function drawHpPanel(ctx, G) {
  panel(ctx, 16, 14, 292, 82);
  text(ctx, '❤ HP', 32, 38, 'bold 19px Georgia, serif', '#ffb7b7');
  rr(ctx, 92, 26, 196, 24, 12, 'rgba(0,0,0,.55)');
  const frac = clamp(G.hp / G.maxHp, 0, 1);
  const hg = ctx.createLinearGradient(92, 0, 288, 0);
  hg.addColorStop(0, frac > 0.3 ? '#7ed957' : '#ff7a5e');
  hg.addColorStop(1, frac > 0.3 ? '#3f9e4d' : '#e84a3c');
  if (frac > 0) { ctx.fillStyle = hg; ctx.beginPath(); ctx.roundRect(95, 29, 190 * frac, 18, 9); ctx.fill(); }
  px(ctx, 95, 29, 190 * frac, 6, 'rgba(255,255,255,.35)');
  text(ctx, Math.ceil(G.hp) + ' / ' + G.maxHp, 190, 39, 'bold 16px Georgia, serif', '#ffffff', 'center');
  text(ctx, G.swordTier >= 2 ? '🔥 Ember Sword' : '🗡 Traveler Sword', 32, 72,
       'bold 17px Georgia, serif', G.swordTier >= 2 ? '#ffb35c' : '#d8e2ee');
  text(ctx, G.mounted ? '🐴 Riding Ember' : '🚶 On foot', 292, 72, 'bold 16px Georgia, serif', '#ffe9b0', 'right');
}

function drawQuestTracker(ctx, G, t) {
  const obj = currentObjective(G);
  panel(ctx, 330, 14, 540, 92, 'rgba(30,24,44,.92)');
  const stepLabel = G.questStep >= 6 ? 'QUEST COMPLETE' : 'QUEST ' + (G.questStep + 1) + ' / 6 · ' + obj.place;
  text(ctx, '📜 ' + stepLabel, 600, 36, 'bold 15.5px Georgia, serif', '#c39bff', 'center');
  text(ctx, obj.title, 600, 62, 'bold 25px Georgia, serif', '#ffe9b0', 'center');
  let detail = obj.detail;
  if (obj.target && G.scene === 'world')
    detail += '   ·   ' + Math.round(dist(G.px, G.py, obj.target.x, obj.target.y) / 10) + 'm ' + arrowGlyph(G, obj.target);
  text(ctx, detail, 600, 89, '17px Georgia, serif', '#f2e8d0', 'center');
  // step pips
  for (let i = 0; i < 6; i++) {
    const pxX = 600 - 62 + i * 25;
    circ(ctx, pxX, 100, 6, i < G.questStep ? '#7ed957' : i === G.questStep ? '#ffd166' : 'rgba(255,255,255,.25)');
  }
}
function arrowGlyph(G, target) {
  const a = Math.atan2(target.y - G.py, target.x - G.px);
  const dirs = ['→', '↘', '↓', '↙', '←', '↖', '↑', '↗'];
  return dirs[Math.round(((a + Math.PI * 2) % (Math.PI * 2)) / (Math.PI / 4)) % 8];
}

function drawInventory(ctx, G) {
  const slots = [
    { icon: '🪙', value: G.coins, label: 'coins' },
    { icon: '🧪', value: G.potions, label: 'potions · Q' },
    { icon: '⭐', value: G.crystals + '/3', label: 'crystals' },
    { icon: '🔥', value: G.beaconsLit.filter(Boolean).length + '/3', label: 'beacons' },
    { icon: '💀', value: G.kills, label: 'slimes felled' },
  ];
  slots.forEach((s, i) => {
    const x = 16 + i * 104, y = VIEW_H - 78;
    panel(ctx, x, y, 96, 62);
    text(ctx, s.icon, x + 26, y + 26, '25px Georgia, serif', '#ffffff', 'center');
    text(ctx, String(s.value), x + 66, y + 27, 'bold 21px Georgia, serif', '#ffe9b0', 'center');
    text(ctx, s.label, x + 48, y + 50, '12.5px Georgia, serif', '#cdbf9f', 'center');
  });
}

function drawStatusCorner(ctx, G) {
  panel(ctx, VIEW_W - 236, VIEW_H - 78, 220, 62);
  text(ctx, '⏱ ' + fmtTime(G.elapsedMs), VIEW_W - 126, VIEW_H - 52,
       'bold 21px Georgia, serif', '#ffe9b0', 'center');
  text(ctx, 'M map · E interact · Space sword', VIEW_W - 126, VIEW_H - 28,
       '13px Georgia, serif', '#cdbf9f', 'center');
}

function drawBossBar(ctx, G, t) {
  const b = G.boss;
  panel(ctx, VIEW_W / 2 - 300, 116, 600, 62, 'rgba(44,20,34,.93)');
  text(ctx, '🗿 STONE GOLEM — Guardian of the Sunken Ruins', VIEW_W / 2, 136,
       'bold 19px Georgia, serif', '#ffb7d5', 'center');
  rr(ctx, VIEW_W / 2 - 278, 150, 556, 19, 9, 'rgba(0,0,0,.6)');
  const frac = clamp(b.hp / b.maxHp, 0, 1);
  const bg = ctx.createLinearGradient(VIEW_W / 2 - 278, 0, VIEW_W / 2 + 278, 0);
  bg.addColorStop(0, '#ff6eaa'); bg.addColorStop(1, '#b83a68');
  if (frac > 0) { ctx.fillStyle = bg; ctx.beginPath(); ctx.roundRect(VIEW_W / 2 - 275, 153, 550 * frac, 13, 6); ctx.fill(); }
  for (const mark of [0.66, 0.33])   // minion-summon thresholds
    px(ctx, VIEW_W / 2 - 278 + 556 * mark, 150, 3, 19, 'rgba(255,255,255,.75)');
}

function drawObjectiveArrow(ctx, G, t) {
  const obj = currentObjective(G);
  if (!obj.target) return;
  const cam = cameraFor(G);
  const sx = obj.target.x - cam.x, sy = obj.target.y - cam.y;
  if (sx > 60 && sx < VIEW_W - 60 && sy > 130 && sy < VIEW_H - 90) return;   // on screen already
  const cx = VIEW_W / 2, cy = VIEW_H / 2;
  const a = Math.atan2(sy - cy, sx - cx);
  const ex = clamp(sx, 64, VIEW_W - 64), ey = clamp(sy, 150, VIEW_H - 110);
  const bob = Math.sin(t * 5) * 5;
  ctx.save(); ctx.translate(ex + Math.cos(a) * bob, ey + Math.sin(a) * bob); ctx.rotate(a);
  ctx.fillStyle = '#ffd166'; ctx.strokeStyle = '#8a5a10'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(26, 0); ctx.lineTo(-14, -17); ctx.lineTo(-6, 0); ctx.lineTo(-14, 17);
  ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.restore();
  // keep the label clear of the minimap panel (top-right) and screen edges
  const labelX = clamp(ex, 110, ey < 230 ? VIEW_W - 360 : VIEW_W - 110);
  labelPill(ctx, labelX, ey + 38, obj.target.label + ' · ' +
            Math.round(dist(G.px, G.py, obj.target.x, obj.target.y) / 10) + 'm', 15.5);
}

/* ================= minimap & world map ================= */
function mapTransform(rect) {
  return {
    x: wx => rect.x + wx / WORLD_W * rect.w,
    y: wy => rect.y + wy / WORLD_H * rect.h,
    sx: rect.w / WORLD_W, sy: rect.h / WORLD_H,
  };
}
function drawMapBase(ctx, rect, detailed) {
  const m = mapTransform(rect);
  const g = ctx.createLinearGradient(rect.x, rect.y, rect.x + rect.w, rect.y + rect.h);
  g.addColorStop(0, '#79b657'); g.addColorStop(1, '#5f9e46');
  rr(ctx, rect.x, rect.y, rect.w, rect.h, 10, '#5f9e46');
  ctx.save();
  ctx.beginPath(); ctx.roundRect(rect.x, rect.y, rect.w, rect.h, 10); ctx.clip();
  ctx.fillStyle = g; ctx.fillRect(rect.x, rect.y, rect.w, rect.h);
  ell(ctx, m.x(430), m.y(520), 430 * m.sx, 470 * m.sy, 'rgba(34,84,44,.75)');        // pinewood
  ell(ctx, m.x(2680), m.y(620), 430 * m.sx, 430 * m.sy, 'rgba(138,127,158,.8)');    // ruins
  ctx.fillStyle = '#e6c268';                                                        // dunes
  ctx.beginPath();
  ctx.moveTo(m.x(2050), m.y(2400)); ctx.quadraticCurveTo(m.x(2020), m.y(1850), m.x(2260), m.y(1460));
  ctx.lineTo(m.x(3200), m.y(1420)); ctx.lineTo(m.x(3200), m.y(2400)); ctx.closePath(); ctx.fill();
  ell(ctx, m.x(890), m.y(1680), 520 * m.sx, 420 * m.sy, 'rgba(255,214,130,.4)');    // village meadow
  ell(ctx, m.x(LAKE.x), m.y(LAKE.y), LAKE.rx * m.sx, LAKE.ry * m.sy, '#3f9fd8');    // lake
  ell(ctx, m.x(LAKE.x) - 30 * m.sx * 4, m.y(LAKE.y) - 40 * m.sy * 4,
      LAKE.rx * m.sx * 0.55, LAKE.ry * m.sy * 0.55, 'rgba(160,225,250,.65)');
  ell(ctx, m.x(OASIS.x), m.y(OASIS.y), OASIS.rx * m.sx, OASIS.ry * m.sy, '#2e8fb8');
  // roads
  ctx.strokeStyle = '#e6c98c'; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  ctx.lineWidth = detailed ? 7 : 3.4;
  for (const road of ROADS) {
    ctx.beginPath();
    road.forEach(([x, y], i) => i ? ctx.lineTo(m.x(x), m.y(y)) : ctx.moveTo(m.x(x), m.y(y)));
    ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(122,90,52,.8)'; ctx.lineWidth = detailed ? 2 : 1.2;
  for (const road of ROADS) {
    ctx.beginPath();
    road.forEach(([x, y], i) => i ? ctx.lineTo(m.x(x), m.y(y)) : ctx.moveTo(m.x(x), m.y(y)));
    ctx.stroke();
  }
  // village buildings as little house glyphs
  for (const b of BUILDINGS) {
    const bx = m.x(b.x + b.w / 2), by = m.y(b.y + b.h / 2), s = detailed ? 13 : 6;
    px(ctx, bx - s, by - s * 0.4, s * 2, s * 1.3, '#f0dcb2');
    ctx.fillStyle = b.roof; ctx.beginPath();
    ctx.moveTo(bx - s - 3, by - s * 0.4); ctx.lineTo(bx, by - s * 1.5); ctx.lineTo(bx + s + 3, by - s * 0.4);
    ctx.closePath(); ctx.fill();
  }
  ctx.restore();
  ctx.strokeStyle = 'rgba(255,217,122,.9)'; ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.roundRect(rect.x, rect.y, rect.w, rect.h, 10); ctx.stroke();
  return m;
}

function drawMinimap(ctx, G, t) {
  const rect = { x: VIEW_W - 244, y: 14, w: 228, h: 171 };
  panel(ctx, rect.x - 8, rect.y - 8, rect.w + 16, rect.h + 42, 'rgba(24,20,12,.88)');
  const m = drawMapBase(ctx, rect, false);
  // quest marker + player arrow
  const obj = currentObjective(G);
  if (obj.target) {
    const qx = m.x(obj.target.x), qy = m.y(obj.target.y);
    const pulse = 6 + Math.sin(t * 5) * 2;
    circ(ctx, qx, qy, pulse + 4, 'rgba(255,209,102,.45)');
    circ(ctx, qx, qy, 5, '#ffd166');
    text(ctx, '!', qx, qy + 0.5, 'bold 11px Georgia, serif', '#6b4208', 'center');
  }
  if (!G.mounted) circ(ctx, m.x(G.horse.x), m.y(G.horse.y), 4, '#c97e47');
  ctx.save(); ctx.translate(m.x(G.px), m.y(G.py));
  ctx.rotate(Math.atan2(G.dir === 'down' ? 1 : G.dir === 'up' ? -1 : 0,
                        G.dir === 'right' ? 1 : G.dir === 'left' ? -1 : 0));
  ctx.fillStyle = '#ffffff'; ctx.strokeStyle = '#1f6b4a'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(10, 0); ctx.lineTo(-7, -7); ctx.lineTo(-3, 0); ctx.lineTo(-7, 7);
  ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.restore();
  text(ctx, '🗺 EMBERVALE · M = world map', rect.x + rect.w / 2, rect.y + rect.h + 17,
       'bold 13.5px Georgia, serif', '#ffe9b0', 'center');
}

export function drawWorldMap(ctx, G, t) {
  ctx.fillStyle = 'rgba(14,18,30,.72)'; ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  panel(ctx, 40, 30, VIEW_W - 80, VIEW_H - 60, 'rgba(32,26,16,.97)');
  text(ctx, '🗺  THE OPEN WORLD OF EMBERVALE', 76, 66, 'bold 31px Georgia, serif', '#ffd97a');
  text(ctx, '3200 × 2400 · five districts · one very good horse', 78, 96, '16px Georgia, serif', '#cdbf9f');
  const rect = { x: 70, y: 116, w: 742, h: 500 };
  const m = drawMapBase(ctx, rect, true);
  // landmark icons + district labels
  const landmarks = [
    { x: ANCIENT_TREE.x, y: ANCIENT_TREE.y, icon: '🌳' },
    { x: LIGHTHOUSE.x, y: LIGHTHOUSE.y, icon: '🗼' },
    { x: FOUNTAIN.x, y: FOUNTAIN.y, icon: '⛲' },
    { x: ARENA.x, y: ARENA.y, icon: '🗿' },
    { x: OASIS.x, y: OASIS.y, icon: '🌴' },
  ];
  for (const lm of landmarks) text(ctx, lm.icon, m.x(lm.x), m.y(lm.y), '24px Georgia, serif', '#fff', 'center');
  for (const b of BEACONS)
    text(ctx, G.beaconsLit[b.id] ? '🔥' : '🕯', m.x(b.x), m.y(b.y), '19px Georgia, serif', '#fff', 'center');
  const labelAt = [
    ['🌲 Pinewood Forest', 430, 880], ['🌊 Mirror Lake', 1580, 470],
    ['🏛 Sunken Ruins', 2680, 1080], ['🏡 Embervale Village', 890, 2220],
    ['🏜 Golden Dunes', 2620, 1620],
  ];
  for (const [label, wx, wy] of labelAt)
    labelPill(ctx, m.x(wx), m.y(wy), label, 17.5, '#fff6dd', 'rgba(24,20,12,.78)');
  // horse + quest + player
  if (!G.mounted) {
    text(ctx, '🐴', m.x(G.horse.x), m.y(G.horse.y), '21px Georgia, serif', '#fff', 'center');
    labelPill(ctx, m.x(G.horse.x), m.y(G.horse.y) + 24, 'Ember', 13, '#ffe9b0', 'rgba(74,47,24,.85)');
  }
  const obj = currentObjective(G);
  if (obj.target) {
    const qx = m.x(obj.target.x), qy = m.y(obj.target.y);
    const pulse = 13 + Math.sin(t * 5) * 4;
    circ(ctx, qx, qy, pulse + 8, 'rgba(255,209,102,.4)');
    circ(ctx, qx, qy, 13, '#ffd166');
    ctx.strokeStyle = '#8a5a10'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(qx, qy, 13, 0, 6.29); ctx.stroke();
    text(ctx, '!', qx, qy + 1, 'bold 19px Georgia, serif', '#6b4208', 'center');
    labelPill(ctx, qx, qy - 34, obj.target.label, 15.5);
  }
  ctx.save(); ctx.translate(m.x(G.px), m.y(G.py));
  ctx.rotate(Math.atan2(G.dir === 'down' ? 1 : G.dir === 'up' ? -1 : 0,
                        G.dir === 'right' ? 1 : G.dir === 'left' ? -1 : 0));
  ctx.fillStyle = '#ffffff'; ctx.strokeStyle = '#1f6b4a'; ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.moveTo(15, 0); ctx.lineTo(-10, -10); ctx.lineTo(-4, 0); ctx.lineTo(-10, 10);
  ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.restore();
  labelPill(ctx, m.x(G.px), m.y(G.py) + 27, G.mounted ? '⭐ YOU (riding)' : '⭐ YOU', 14,
            '#ffffff', 'rgba(30,90,70,.9)');
  // right column: quest + legend
  const rx = 848;
  panel(ctx, rx, 116, 282, 196, 'rgba(30,24,44,.95)');
  text(ctx, '📜 CURRENT QUEST', rx + 20, 142, 'bold 15px Georgia, serif', '#c39bff');
  wrapText(ctx, (G.questStep >= 6 ? 'Complete!' : (G.questStep + 1) + '. ' + obj.title),
           rx + 20, 172, 244, 27, 'bold 20px Georgia, serif', '#ffe9b0');
  wrapText(ctx, obj.detail, rx + 20, 232, 244, 23, '16px Georgia, serif', '#f2e8d0');
  if (obj.target)
    text(ctx, '🎯 ' + obj.target.label + ' · ' +
         Math.round(dist(G.px, G.py, obj.target.x, obj.target.y) / 10) + 'm ' + arrowGlyph(G, obj.target),
         rx + 20, 288, 'bold 16px Georgia, serif', '#ffd166');
  panel(ctx, rx, 328, 282, 288, 'rgba(24,20,12,.9)');
  text(ctx, 'LEGEND', rx + 20, 354, 'bold 15px Georgia, serif', '#ffd97a');
  const legend = [
    '⭐ You (arrow = facing)', '🐴 Ember the horse — E to ride',
    '❗ Quest objective', '🔥 Lit beacon · 🕯 cold beacon',
    '🌳 Ancient Tree · 🗼 Lighthouse', '⛲ Fountain (heals) · 🗿 Golem',
    '🏠 Inn & Smithy are enterable', '— Roads connect every district',
  ];
  legend.forEach((line, i) =>
    text(ctx, line, rx + 20, 388 + i * 27, '15.5px Georgia, serif', '#f2e8d0'));
  text(ctx, 'Press M or Esc to close', rx + 141, 592, 'bold 16px Georgia, serif', '#ffe9b0', 'center');
}

/* ================= dialogue ================= */
function drawDialog(ctx, G, t) {
  const d = G.dialog;
  panel(ctx, 84, VIEW_H - 208, VIEW_W - 168, 188, 'rgba(26,21,14,.95)');
  // portrait medallion with the NPC drawn large
  const pxX = 118, pyY = VIEW_H - 184, pw = 152, ph = 140;
  const pg = ctx.createLinearGradient(pxX, pyY, pxX, pyY + ph);
  pg.addColorStop(0, '#3d5a78'); pg.addColorStop(1, '#24384e');
  rr(ctx, pxX, pyY, pw, ph, 14, '#24384e');
  ctx.fillStyle = pg; ctx.beginPath(); ctx.roundRect(pxX, pyY, pw, ph, 14); ctx.fill();
  ctx.save();
  ctx.beginPath(); ctx.roundRect(pxX, pyY, pw, ph, 14); ctx.clip();
  circ(ctx, pxX + pw - 30, pyY + 28, 15, 'rgba(255,240,180,.85)');
  ell(ctx, pxX + 34, pyY + ph - 8, 62, 24, 'rgba(87,160,71,.8)');
  ell(ctx, pxX + pw - 26, pyY + ph - 4, 52, 20, 'rgba(70,140,60,.8)');
  drawPerson(ctx, pxX + pw / 2, pyY + ph + 34, d.look, { dir: 'down', t, scale: 1.32 });
  ctx.restore();
  ctx.strokeStyle = '#ffd97a'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.roundRect(pxX, pyY, pw, ph, 14); ctx.stroke();

  text(ctx, d.name, 300, VIEW_H - 172, 'bold 27px Georgia, serif', '#ffd97a');
  text(ctx, d.title, 300 + ctx.measureText(d.name).width + 18, VIEW_H - 170,
       'italic 16.5px Georgia, serif', '#cdbf9f');
  wrapText(ctx, d.lines[d.idx], 300, VIEW_H - 128, VIEW_W - 300 - 130, 31,
           '22.5px Georgia, serif', '#fff6dd');
  // progress dots + continue prompt
  d.lines.forEach((_, i) =>
    circ(ctx, 306 + i * 19, VIEW_H - 44, 5, i === d.idx ? '#ffd166' : 'rgba(255,255,255,.3)'));
  const bob = Math.sin(t * 5) * 3;
  labelPill(ctx, VIEW_W - 196, VIEW_H - 46 + bob,
            d.idx < d.lines.length - 1 ? 'E ▸ continue' : 'E ▸ done', 17.5,
            '#ffffff', 'rgba(30,90,70,.92)');
}

/* ================= title / win / game over ================= */
export function drawTitle(ctx, G, t) {
  const g = ctx.createLinearGradient(0, 0, 0, VIEW_H);
  g.addColorStop(0, 'rgba(16,24,44,.42)');
  g.addColorStop(0.55, 'rgba(16,24,44,.18)');
  g.addColorStop(1, 'rgba(16,16,30,.62)');
  ctx.fillStyle = g; ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  outlinedText(ctx, '✦ EMBERVALE ✦', VIEW_W / 2, 104, 'bold 84px Georgia, serif', '#ffd97a');
  outlinedText(ctx, 'AN OPEN-WORLD ADVENTURE', VIEW_W / 2, 158, 'bold 25px Georgia, serif', '#fff3d0');
  panel(ctx, VIEW_W / 2 - 430, 196, 860, 252, 'rgba(24,20,14,.88)');
  const lines = [
    '🌲 Pinewood Forest   ·   🌊 Mirror Lake   ·   🏛 Sunken Ruins',
    '🏡 Embervale Village   ·   🏜 Golden Dunes',
    'Five districts, one road network, one very good horse. 🐴',
    'Recover the 3 Star Crystals, forge the Ember Sword, light the',
    'ruin beacons — and shatter the Stone Golem that wakes beneath them.',
  ];
  lines.forEach((line, i) =>
    text(ctx, line, VIEW_W / 2, 240 + i * 36, (i < 2 ? 'bold 23px' : '20px') + ' Georgia, serif',
         i < 2 ? '#ffe9b0' : '#f2e8d0', 'center'));
  text(ctx, 'WASD / click — move · Shift — run & gallop · Space — sword · E — talk / ride · M — map · Q — potion',
       VIEW_W / 2, 424, '16.5px Georgia, serif', '#cdbf9f', 'center');
  button(ctx, TITLE_START, '▶  START ADVENTURE', t, true);
  outlinedText(ctx, 'or press Enter', VIEW_W / 2, 578, '17px Georgia, serif', '#e8dcc0');
}

export function drawWin(ctx, G, t) {
  ctx.fillStyle = 'rgba(20,16,36,.55)'; ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  for (let i = 0; i < 70; i++) {                                // confetti rain
    const cx = (i * 173 + Math.sin(t * 2 + i) * 26) % VIEW_W;
    const cy = ((i * 211 + t * (66 + (i % 5) * 17)) % (VIEW_H + 40)) - 20;
    ctx.save(); ctx.translate(cx, cy); ctx.rotate(t * 3 + i);
    px(ctx, -6, -3.5, 12, 7, ['#ffd166', '#ff8fb2', '#7ed957', '#6be8ff', '#c39bff'][i % 5]);
    ctx.restore();
  }
  panel(ctx, VIEW_W / 2 - 400, 92, 800, 380, 'rgba(28,22,40,.94)');
  outlinedText(ctx, '🏆 QUEST COMPLETE! 🏆', VIEW_W / 2, 156, 'bold 52px Georgia, serif', '#ffd97a');
  text(ctx, 'The golem is shattered, the crystals sing, and Embervale feasts tonight.',
       VIEW_W / 2, 206, '20px Georgia, serif', '#f2e8d0', 'center');
  const stats = [
    ['⏱ Time', fmtTime(G.elapsedMs)], ['🪙 Coins', G.coins],
    ['💀 Slimes felled', G.kills], ['🧪 Potions left', G.potions],
    ['🔥 Beacons lit', G.beaconsLit.filter(Boolean).length + '/3'],
    ['🗡 Weapon', G.swordTier >= 2 ? 'Ember Sword' : 'Traveler Sword'],
  ];
  stats.forEach(([label, value], i) => {
    const sx = VIEW_W / 2 - 330 + (i % 3) * 226, sy = 282 + Math.floor(i / 3) * 92;
    panel(ctx, sx, sy - 36, 206, 76, 'rgba(24,20,12,.9)');
    text(ctx, label, sx + 103, sy - 14, '16px Georgia, serif', '#cdbf9f', 'center');
    text(ctx, String(value), sx + 103, sy + 16, 'bold 27px Georgia, serif', '#ffe9b0', 'center');
  });
  button(ctx, WIN_AGAIN, '↺  PLAY AGAIN', t, true);
  button(ctx, WIN_ROAM, '🐴  KEEP EXPLORING', t, false);
}

export function drawGameOver(ctx, G, t) {
  ctx.fillStyle = 'rgba(24,10,16,.66)'; ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  panel(ctx, VIEW_W / 2 - 380, 140, 760, 300, 'rgba(34,18,24,.95)');
  outlinedText(ctx, '💫 YOU FAINTED…', VIEW_W / 2, 216, 'bold 56px Georgia, serif', '#ffb7b7');
  text(ctx, 'Elder Maren drags you back to the fountain. The quest goes on!',
       VIEW_W / 2, 272, '20px Georgia, serif', '#f2e8d0', 'center');
  text(ctx, 'Quest step ' + Math.min(6, G.questStep + 1) + ' / 6 · ' + currentObjective(G).title +
       ' · ⏱ ' + fmtTime(G.elapsedMs),
       VIEW_W / 2, 316, '18px Georgia, serif', '#cdbf9f', 'center');
  text(ctx, 'Tip: drink a potion with Q, dodge the red slam circle, ride Ember to escape.',
       VIEW_W / 2, 356, '16.5px Georgia, serif', '#cdbf9f', 'center');
  button(ctx, OVER_RESPAWN, '⛲  WAKE AT THE FOUNTAIN', t, true);
  outlinedText(ctx, 'or press Enter', VIEW_W / 2, 562, '17px Georgia, serif', '#e8dcc0');
}
