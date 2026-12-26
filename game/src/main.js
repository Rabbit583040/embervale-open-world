// main.js — game boot, input (keyboard + mouse), the update loop, movement &
// collision, save/load wiring, and ?shot= screenshot staging. All rules live
// in quests.js / combat.js / horse.js; all painting in render-*.js / hud.js.

import { clamp, dist, dirFromVector } from './util.js';
import { VIEW_W, VIEW_H, WORLD_W, WORLD_H, worldBlocked, interiorBlocked, FOUNTAIN } from './world-map.js';
import { freshState, showMsg, toggleWorldMap, burst, updateFx, saveGame, loadGame } from './state.js';
import { spawnEnemies, swingSword, updateEnemies, updateBoss, spawnBoss } from './combat.js';
import { spawnPickups, updatePickups, checkQuestProgress, interact, drinkPotion, startDialog } from './quests.js';
import { syncHorse, RIDE_SPEED, GALLOP_SPEED } from './horse.js';
import { npcById } from './character.js';
import { drawWorld, cameraFor } from './render-world.js';
import { drawInterior } from './render-interiors.js';
import { drawHUD, drawTitle, drawWin, drawGameOver,
         TITLE_START, WIN_AGAIN, WIN_ROAM, OVER_RESPAWN } from './hud.js';
import { sfx, setSoundOn, isSoundOn } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
ctx.imageSmoothingEnabled = true;

let G = freshState();
const keys = {};

function populateWorld(state) {
  state.enemies = spawnEnemies();
  state.pickups = spawnPickups();
}
function newGame(toTitle) {
  G = freshState();
  populateWorld(G);
  G.screen = toTitle ? 'title' : 'play';
  if (toTitle) { G.camOverride = { x: 890, y: 1560 }; G.dir = 'up'; }
  else showMsg(G, '🏡 Welcome to Embervale! Talk to Elder Maren by the fountain.', 4.2);
  return G;
}
function respawnAtFountain() {
  G.screen = 'play'; G.scene = 'world';
  G.hp = G.maxHp; G.px = FOUNTAIN.x; G.py = FOUNTAIN.y + 150; G.dir = 'up';
  G.mounted = false; G.dialog = null; G.mapOpen = false; G.moveTarget = null;
  if (G.boss) { G.boss.hp = G.boss.maxHp; G.boss.mode = 'chase'; G.boss.t = 2; }
  showMsg(G, '⛲ You wake at the fountain, HP restored. The quest goes on!', 4);
}

/* ================= movement ================= */
function tryMove(dx, dy) {
  const blocked = G.scene === 'world' ? worldBlocked : interiorBlocked;
  if (!blocked(G.px + dx, G.py)) G.px += dx;
  if (!blocked(G.px, G.py + dy)) G.py += dy;
  G.px = clamp(G.px, 30, G.scene === 'world' ? WORLD_W - 30 : VIEW_W - 30);
  G.py = clamp(G.py, 40, G.scene === 'world' ? WORLD_H - 16 : VIEW_H - 30);
}

function updatePlayer(dt) {
  let dx = 0, dy = 0;
  if (keys.KeyA || keys.ArrowLeft) dx -= 1;
  if (keys.KeyD || keys.ArrowRight) dx += 1;
  if (keys.KeyW || keys.ArrowUp) dy -= 1;
  if (keys.KeyS || keys.ArrowDown) dy += 1;
  if (dx || dy) G.moveTarget = null;
  else if (G.moveTarget) {
    const d = dist(G.px, G.py, G.moveTarget.x, G.moveTarget.y);
    if (d < 14) G.moveTarget = null;
    else { dx = (G.moveTarget.x - G.px) / d; dy = (G.moveTarget.y - G.py) / d; }
  }
  G.moving = !!(dx || dy) && !G.dialog && !G.mapOpen;
  G.galloping = false;
  if (!G.moving) return;
  const len = Math.hypot(dx, dy); dx /= len; dy /= len;
  G.dir = dirFromVector(dx, dy, G.dir);
  const running = keys.ShiftLeft || keys.ShiftRight;
  const speed = G.mounted ? (running ? GALLOP_SPEED : RIDE_SPEED) : (running ? 318 : 228);
  G.galloping = G.mounted && running;
  tryMove(dx * speed * dt, dy * speed * dt);
  G.walkPhase += dt * (G.mounted ? 10 : running ? 13 : 10.5);
  if (G.mounted && Math.random() < dt * (G.galloping ? 7 : 4.5)) sfx.gallop();
  // click-to-move target marker ripple
  if (G.moveTarget && Math.random() < 0.3)
    G.particles.push({ x: G.moveTarget.x, y: G.moveTarget.y - 4, vx: 0, vy: -34,
                       life: 0.45, maxLife: 0.45, color: 'rgba(255,217,106,.9)', size: 3.4, grav: 0 });
}

function update(dt) {
  if (G.shot) return;                       // staged screenshot: frozen, deterministic
  G.time += dt;
  if (G.screen === 'play') G.elapsedMs += dt * 1000;
  if (G.swingT > 0) G.swingT -= dt;
  if (G.hurtT > 0) G.hurtT -= dt;
  if (G.invulnT > 0) G.invulnT -= dt;
  updateFx(G, dt);
  if (G.screen !== 'play') return;
  if (!G.dialog && !G.mapOpen) {
    updatePlayer(dt);
    updateEnemies(G, dt);
    updateBoss(G, dt);
    updatePickups(G);
    checkQuestProgress(G);
  } else {
    G.moving = false;
  }
  syncHorse(G, dt);
}

function render() {
  if (G.scene === 'world' || G.screen === 'title') drawWorld(ctx, G, G.time);
  else drawInterior(ctx, G, G.time);
  if (G.screen === 'title') drawTitle(ctx, G, G.time);
  else if (G.screen === 'win') drawWin(ctx, G, G.time);
  else if (G.screen === 'over') drawGameOver(ctx, G, G.time);
  else drawHUD(ctx, G, G.time);
}

let lastTs = 0;
function frame(ts) {
  const dt = Math.min(0.033, lastTs ? (ts - lastTs) / 1000 : 0.016);
  lastTs = ts;
  update(dt);
  render();
  requestAnimationFrame(frame);
}

/* ================= input ================= */
function primaryAction() {                  // Enter / click on screens
  if (G.screen === 'title') { newGame(false); sfx.quest(); }
  else if (G.screen === 'over') respawnAtFountain();
  else if (G.screen === 'win') newGame(false);
}

addEventListener('keydown', e => {
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'F5', 'F9'].includes(e.code))
    e.preventDefault();
  if (e.repeat) { keys[e.code] = true; return; }
  keys[e.code] = true;
  if (e.code === 'Enter') { primaryAction(); return; }
  if (G.screen !== 'play') return;
  if (e.code === 'KeyM') { toggleWorldMap(G); sfx.talk(); }
  else if (e.code === 'Escape') { G.mapOpen = false; }
  else if (e.code === 'KeyE') interact(G);
  else if (e.code === 'Space' || e.code === 'KeyJ') {
    if (G.dialog) interact(G); else swingSword(G);
  }
  else if (e.code === 'KeyQ') drinkPotion(G);
  else if (e.code === 'F5') { saveGame(G); sfx.quest(); }
  else if (e.code === 'F9') loadGame(G, populateWorld);
});
addEventListener('keyup', e => { keys[e.code] = false; });

const inRect = (x, y, r) => x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h;
canvas.addEventListener('pointerdown', e => {
  const rect = canvas.getBoundingClientRect();
  const sx = (e.clientX - rect.left) / rect.width * VIEW_W;
  const sy = (e.clientY - rect.top) / rect.height * VIEW_H;
  if (G.screen === 'title') { if (inRect(sx, sy, TITLE_START)) primaryAction(); return; }
  if (G.screen === 'over') { if (inRect(sx, sy, OVER_RESPAWN)) respawnAtFountain(); return; }
  if (G.screen === 'win') {
    if (inRect(sx, sy, WIN_AGAIN)) newGame(false);
    else if (inRect(sx, sy, WIN_ROAM)) { G.screen = 'play'; showMsg(G, '🐴 Free-roam! The whole open world is yours.'); }
    return;
  }
  if (G.mapOpen) { G.mapOpen = false; return; }
  if (G.dialog) { interact(G); return; }
  if (G.scene === 'world' && sx > VIEW_W - 252 && sy < 240) { toggleWorldMap(G); return; }  // minimap click
  const cam = G.scene === 'world' ? cameraFor(G) : { x: 0, y: 0 };
  const wx = sx + cam.x, wy = sy + cam.y;
  // click a nearby enemy (or the boss) to swing at it
  const foe = G.enemies.find(en => en.alive && dist(wx, wy, en.x, en.y - 20) < 62 &&
                                   dist(G.px, G.py, en.x, en.y) < 150);
  const bossClicked = G.boss && dist(wx, wy, G.boss.x, G.boss.y - 110) < 130 &&
                      dist(G.px, G.py, G.boss.x, G.boss.y) < 210;
  if (foe || bossClicked) {
    const tx = foe ? foe.x : G.boss.x, ty = foe ? foe.y : G.boss.y;
    G.dir = dirFromVector(tx - G.px, ty - G.py, G.dir);
    swingSword(G);
    return;
  }
  G.moveTarget = { x: wx, y: wy };
});

document.getElementById('btnMap').addEventListener('click', () => {
  if (G.screen === 'play') { if (G.scene !== 'world') showMsg(G, 'The world map works outdoors — step outside first.'); else toggleWorldMap(G); }
});
document.getElementById('btnSave').addEventListener('click', () => { if (G.screen === 'play') saveGame(G); });
document.getElementById('btnLoad').addEventListener('click', () => loadGame(G, populateWorld));
document.getElementById('btnNew').addEventListener('click', () => newGame(false));
const soundBtn = document.getElementById('btnSound');
soundBtn.addEventListener('click', () => {
  setSoundOn(!isSoundOn());
  soundBtn.textContent = isSoundOn() ? '🔊 Sound: On' : '🔇 Sound: Off';
});

/* ================= ?shot= screenshot staging =================
   Deterministic staged scenes of the real game for screenshots:
   ?shot=village|horse|ruins|boss|map|inn (ambient clock frozen). */
function seedDust(cx, cy, n, spread, size) {
  for (let i = 0; i < n; i++)
    G.particles.push({ x: cx + Math.sin(i * 2.7) * spread, y: cy + Math.cos(i * 1.9) * spread * 0.3,
                       vx: 0, vy: 0, life: 1, maxLife: 1,
                       color: 'rgba(226,204,160,.85)', size: (size || 4) + (i % 4), grav: 0 });
}
function applyShot(name) {
  newGame(false);
  G.shot = name;
  G.time = 12.34;                            // frozen ambient phase
  G.elapsedMs = 137000;
  G.msg = ''; G.msgT = 0;
  if (name === 'village') {
    G.questStep = 1; G.questKills = 2; G.crystals = 1; G.coins = 34; G.potions = 3;
    G.px = 890; G.py = 1852; G.dir = 'up';
    G.horse.x = 1346; G.horse.y = 1776; G.horse.dir = 'left';
    G.camOverride = { x: 890, y: 1568 };
  } else if (name === 'horse') {
    // Open east road across the dunes (on the road centerline, no canopy
    // south of it): signpost west, tent + oasis + palms east, gallop dust
    // trailing behind. Screen: rider/horse center (640,473), signpost
    // (420,398), tent (780,278), oasis (970,448) — clear of every HUD panel.
    G.questStep = 3; G.swordTier = 2; G.coins = 58; G.potions = 3;
    G.px = 2120; G.py = 1955; G.dir = 'right'; G.moving = true; G.galloping = true;
    G.mounted = true; G.horse.x = G.px; G.horse.y = G.py;
    G.horse.dir = 'right'; G.horse.moving = true; G.horse.phase = 2.25;
    G.walkPhase = 2.25;
    seedDust(G.px - 150, G.py - 6, 18, 72, 9);
    const sandSlime = G.enemies.find(en => en.kind === 'sand' && en.x < 2400 && en.y < 1800);
    if (sandSlime) { sandSlime.x = 1650; sandSlime.y = 2060; sandSlime.hop = 1.2; }
    G.camOverride = { x: 2080, y: 1820 };
  } else if (name === 'ruins') {
    // Inside the arena (camera x clamps at the world edge): dormant golem
    // full-height (crown screen y=121, below the quest tracker), lit
    // beacons flanking, hero west (460,578), Ember east (1050,553), ruin
    // gate framing the bottom. Nobody behind the HUD.
    G.questStep = 3; G.swordTier = 2; G.beaconsLit = [true, true, false];
    G.coins = 74; G.potions = 2;
    G.px = 2460; G.py = 785; G.dir = 'right';
    G.horse.x = 3050; G.horse.y = 760; G.horse.dir = 'left';
    const ruinSlime = G.enemies.find(en => en.kind === 'violet' && en.homeY < 400);
    if (ruinSlime) { ruinSlime.x = 2560; ruinSlime.y = 520; ruinSlime.hop = 1.2; }
    G.camOverride = { x: 2740, y: 545 };
  } else if (name === 'boss') {
    // Side-on duel inside the arena: golem east with crown at screen y=198
    // (below the boss bar), hero west swinging right at it, slam telegraph
    // under the hero's heels, violet minions flanking, gate framing the
    // bottom without covering either fighter. Ember waits off-frame south.
    G.questStep = 4; G.swordTier = 2; G.beaconsLit = [true, true, true];
    G.coins = 86; G.potions = 2; G.hp = 78;
    G.px = 2430; G.py = 715; G.dir = 'right'; G.swingT = 0.17;
    G.horse.x = 2680; G.horse.y = 1080; G.horse.dir = 'left';
    spawnBoss(G);
    G.boss.x = 2720; G.boss.y = 640;
    G.boss.hp = 205; G.boss.mode = 'windup'; G.boss.t = 0.6;
    G.boss.tx = 2400; G.boss.ty = 745;
    G.msg = ''; G.msgT = 0; G.shake = 0;
    G.particles = []; G.floaters = [];       // spawn burst is random; keep the shot deterministic
    const minions = G.enemies.filter(en => en.kind === 'violet' && en.alive);
    [[2380, 560], [2915, 720]].forEach(([mx, my], i) => {
      if (minions[i]) { minions[i].x = mx; minions[i].y = my; minions[i].hop = 1.2; }
    });
    seedDust(2540, 560, 10, 54, 7);
    G.camOverride = { x: 2680, y: 498 };
  } else if (name === 'map') {
    G.questStep = 3; G.swordTier = 2; G.beaconsLit = [true, false, false];
    G.coins = 58; G.potions = 3;
    G.px = 1900; G.py = 812; G.dir = 'right';
    G.mounted = true; G.horse.x = G.px; G.horse.y = G.py; G.horse.dir = 'right';
    G.mapOpen = true;
  } else if (name === 'inn') {
    // Hero at the bar's west end, feet just above the dialogue panel
    // (top y=467) so the whole figure shows; Bram centered behind the bar.
    G.questStep = 1; G.questKills = 2; G.crystals = 1; G.coins = 34;
    G.scene = 'inn'; G.px = 430; G.py = 462; G.dir = 'up';
    startDialog(G, npcById('bram'));
    G.dialog.idx = 1;
    G.potions = 3; G.floaters = [];          // undo Bram's gift floater for a clean frame
  } else if (name === 'title') {
    G.shot = null;
    newGame(true);
    G.shot = 'title'; G.time = 12.34;
  }
  document.body.classList.add('shot');
  return G;
}

/* ================= boot ================= */
const shotParam = new URLSearchParams(location.search).get('shot');
if (shotParam) applyShot(shotParam);
else newGame(true);

// exposed for automated testing / screenshot tooling
window.__game = {
  get state() { return G; },
  newGame, applyShot, respawnAtFountain,
  actions: { interact: () => interact(G), swing: () => swingSword(G),
             toggleMap: () => toggleWorldMap(G), drinkPotion: () => drinkPotion(G) },
};
requestAnimationFrame(frame);
