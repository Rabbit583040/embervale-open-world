// state.js — the single game-state object and its lifecycle (new game,
// save/load to localStorage, particles, floating text, toast messages).
// Logic modules receive this object as `G`; rendering only reads it.

import { HORSE_HOME } from './world-map.js';

export const SAVE_KEY = 'embervale-openworld-save-v2';

export function freshState() {
  return {
    screen: 'title',            // title | play | win | over
    scene: 'world',             // world | inn | smith
    px: 890, py: 1830, dir: 'up', walkPhase: 0, moving: false,
    hp: 100, maxHp: 100, coins: 12, potions: 2, crystals: 0,
    kills: 0, questKills: 0,
    questStep: 0,               // 0..5 chain, 6 = complete (see quests.js)
    swordTier: 1,               // 1 = traveler's sword, 2 = Ember Sword
    beaconsLit: [false, false, false],
    bossAwake: false, bossDefeated: false,
    enemies: [], pickups: [], particles: [], floaters: [],
    boss: null,
    horse: { x: HORSE_HOME.x, y: HORSE_HOME.y, dir: 'left', phase: 0, moving: false },
    mounted: false,
    dialog: null,               // { npcId, name, look, lines, idx }
    msg: '', msgT: 0,
    mapOpen: false,
    moveTarget: null,           // click-to-move destination {x,y}
    swingT: 0, swingDir: 'down', hurtT: 0, invulnT: 0,
    elapsedMs: 0, startedAt: 0,
    flags: { bramPotion: false, wrenHint: false, rowanHint: false },
    time: 0,                    // ambient animation clock (seconds)
    shot: null,                 // screenshot staging mode (?shot=...), else null
    camOverride: null,          // {x,y} camera center for staged shots
    shake: 0,
  };
}

export function showMsg(G, text, seconds) {
  G.msg = text; G.msgT = seconds || 3.6;
}

export function toggleWorldMap(G) {
  if (G.screen !== 'play' || G.scene !== 'world') return G.mapOpen;
  G.mapOpen = !G.mapOpen;
  return G.mapOpen;
}

/** Particle burst (hits, pickups, beacon flames, confetti…). */
export function burst(G, x, y, color, n, speed, gravity) {
  for (let i = 0; i < (n || 14); i++) {
    const a = Math.random() * Math.PI * 2, sp = (speed || 130) * (0.35 + Math.random() * 0.85);
    G.particles.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 70,
                       life: 0.55 + Math.random() * 0.5, maxLife: 1.05,
                       color, size: 2.5 + Math.random() * 3.5, grav: gravity == null ? 260 : gravity });
  }
  if (G.particles.length > 700) G.particles.splice(0, G.particles.length - 700);
}

export function floater(G, x, y, text, color) {
  G.floaters.push({ x, y, text, color: color || '#ffe9b0', life: 1.15 });
}

export function updateFx(G, dt) {
  for (const p of G.particles) {
    p.life -= dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += p.grav * dt;
  }
  G.particles = G.particles.filter(p => p.life > 0);
  for (const f of G.floaters) { f.life -= dt; f.y -= 42 * dt; }
  G.floaters = G.floaters.filter(f => f.life > 0);
  if (G.msgT > 0) G.msgT -= dt;
  if (G.shake > 0) G.shake = Math.max(0, G.shake - dt * 26);
}

/* ---------------- save / load (localStorage, guarded) ---------------- */
export function saveGame(G) {
  try {
    const data = {
      scene: G.scene, px: G.px, py: G.py, dir: G.dir, hp: G.hp, maxHp: G.maxHp,
      coins: G.coins, potions: G.potions, crystals: G.crystals, kills: G.kills,
      questKills: G.questKills, questStep: G.questStep, swordTier: G.swordTier,
      beaconsLit: G.beaconsLit, bossDefeated: G.bossDefeated,
      horse: G.horse, mounted: G.mounted, elapsedMs: G.elapsedMs, flags: G.flags,
      enemies: G.enemies.map(e => ({ x: e.x, y: e.y, hp: e.hp, alive: e.alive })),
      pickupsTaken: G.pickups.map(p => p.taken),
    };
    localStorage.setItem(SAVE_KEY, JSON.stringify(data));
    showMsg(G, '💾 Game saved.');
    return true;
  } catch (e) { showMsg(G, 'Save unavailable in this browser.'); return false; }
}

export function loadGame(G, respawnWorld) {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) { showMsg(G, 'No saved game found.'); return false; }
    const d = JSON.parse(raw);
    respawnWorld(G);                       // rebuild enemies/pickups, then overlay save
    Object.assign(G, {
      scene: d.scene, px: d.px, py: d.py, dir: d.dir, hp: d.hp, maxHp: d.maxHp,
      coins: d.coins, potions: d.potions, crystals: d.crystals, kills: d.kills,
      questKills: d.questKills, questStep: d.questStep, swordTier: d.swordTier,
      beaconsLit: d.beaconsLit, bossDefeated: d.bossDefeated, horse: d.horse,
      mounted: d.mounted, elapsedMs: d.elapsedMs, flags: d.flags,
      screen: 'play', dialog: null, mapOpen: false, boss: null, bossAwake: false,
    });
    (d.enemies || []).forEach((e, i) => { if (G.enemies[i]) Object.assign(G.enemies[i], e); });
    (d.pickupsTaken || []).forEach((t, i) => { if (G.pickups[i]) G.pickups[i].taken = t; });
    showMsg(G, '📂 Game loaded.');
    return true;
  } catch (e) { showMsg(G, 'Load failed — save data unreadable.'); return false; }
}
