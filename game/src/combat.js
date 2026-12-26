// combat.js — sword fighting: hopping slimes across every district and the
// Stone Golem boss finale in the Sunken Ruins (telegraphed slam shockwaves,
// minion summons at HP thresholds, big HP bar drawn by hud.js).

import { clamp, dist } from './util.js';
import { ARENA } from './world-map.js';
import { burst, floater, showMsg } from './state.js';
import { sfx } from './audio.js';

const SLIME_SPOTS = [
  // [x, y, kind]  kind: meadow | sand | violet (tougher, district-flavoured)
  [330, 760, 'meadow'], [620, 300, 'meadow'], [260, 1080, 'meadow'], [700, 900, 'meadow'],
  [1150, 620, 'meadow'], [1900, 900, 'meadow'], [1300, 1150, 'meadow'],
  [2250, 1700, 'sand'], [2700, 2100, 'sand'], [2900, 1750, 'sand'],
  [2350, 950, 'violet'], [2950, 1000, 'violet'], [2450, 300, 'violet'],
  [420, 2100, 'meadow'], [1750, 1500, 'meadow'],
];
const SLIME_STATS = {
  meadow: { hp: 30, speed: 92,  dmg: 9,  body: '#5fd657', dark: '#2f8f36', light: '#a8f29a' },
  sand:   { hp: 42, speed: 118, dmg: 12, body: '#f2c14e', dark: '#c98f26', light: '#ffe3a1' },
  violet: { hp: 58, speed: 104, dmg: 15, body: '#b07fe8', dark: '#7a4fb8', light: '#ddc4ff' },
};

export function spawnEnemies() {
  return SLIME_SPOTS.map(([x, y, kind], i) => {
    const st = SLIME_STATS[kind];
    return { id: i, kind, x, y, homeX: x, homeY: y, hp: st.hp, maxHp: st.hp,
             speed: st.speed, dmg: st.dmg, body: st.body, dark: st.dark, light: st.light,
             vx: 0, vy: 0, hop: i * 1.37, flash: 0, alive: true, touchCd: 0 };
  });
}

export function swordDamage(G) { return G.swordTier >= 2 ? 34 : 17; }

/** Swing the sword: arc hit-test in the facing direction. */
export function swingSword(G) {
  if (G.screen !== 'play' || G.dialog || G.mapOpen || G.swingT > 0) return false;
  G.swingT = 0.28; G.swingDir = G.dir;
  sfx.swing();
  const reach = 92;
  const fx = G.dir === 'right' ? 1 : G.dir === 'left' ? -1 : 0;
  const fy = G.dir === 'down' ? 1 : G.dir === 'up' ? -1 : 0;
  const hx = G.px + fx * reach * 0.62, hy = G.py - 34 + fy * reach * 0.62;
  let hitAny = false;
  for (const e of G.enemies) {
    if (!e.alive) continue;
    if (dist(hx, hy, e.x, e.y - 20) < 78) { damageEnemy(G, e, swordDamage(G)); hitAny = true; }
  }
  if (G.boss && dist(hx, hy, G.boss.x, G.boss.y - 60) < 150) {
    damageBoss(G, swordDamage(G) * (G.boss.mode === 'recover' ? 1.6 : 1));
    hitAny = true;
  }
  return hitAny;
}

export function damageEnemy(G, e, dmg) {
  if (!e.alive) return;
  e.hp -= dmg; e.flash = 0.14;
  const a = Math.atan2(e.y - G.py, e.x - G.px);
  e.vx += Math.cos(a) * 260; e.vy += Math.sin(a) * 260;
  burst(G, e.x, e.y - 26, e.light, 8, 150);
  floater(G, e.x, e.y - 74, '-' + Math.round(dmg), '#ffffff');
  sfx.hit();
  if (e.hp <= 0) killEnemy(G, e);
}

function killEnemy(G, e) {
  e.alive = false;
  G.kills++; G.questKills++;
  burst(G, e.x, e.y - 24, e.body, 26, 210);
  burst(G, e.x, e.y - 24, '#ffffff', 10, 150);
  const coins = e.kind === 'violet' ? 8 : e.kind === 'sand' ? 6 : 4;
  G.pickups.push({ kind: 'coin', x: e.x, y: e.y, taken: false, bob: Math.random() * 6, value: coins });
  floater(G, e.x, e.y - 92, 'Slime felled! (' + G.kills + ')', '#b6ffb0');
}

export function damagePlayer(G, dmg, fromX, fromY) {
  if (G.invulnT > 0 || G.screen !== 'play') return false;
  G.hp -= dmg; G.hurtT = 0.35; G.invulnT = 0.85;
  const a = Math.atan2(G.py - fromY, G.px - fromX);
  G.px += Math.cos(a) * 34; G.py += Math.sin(a) * 34;
  burst(G, G.px, G.py - 50, '#ff8f8f', 10, 160);
  floater(G, G.px, G.py - 118, '-' + dmg + ' HP', '#ff9a9a');
  sfx.hurt();
  if (G.hp <= 0) { G.hp = 0; G.screen = 'over'; }
  return true;
}

/** Slime AI: hop toward the hero when close, drift home otherwise, bump to hurt. */
export function updateEnemies(G, dt) {
  if (G.scene !== 'world') return;
  for (const e of G.enemies) {
    if (!e.alive) continue;
    if (e.flash > 0) e.flash -= dt;
    if (e.touchCd > 0) e.touchCd -= dt;
    const d = dist(e.x, e.y, G.px, G.py);
    let ax = 0, ay = 0;
    if (d < 340 && G.screen === 'play') { ax = (G.px - e.x) / (d || 1) * e.speed; ay = (G.py - e.y) / (d || 1) * e.speed; }
    else {
      const hd = dist(e.x, e.y, e.homeX, e.homeY);
      if (hd > 70) { ax = (e.homeX - e.x) / hd * 42; ay = (e.homeY - e.y) / hd * 42; }
    }
    const hopBoost = 0.45 + Math.abs(Math.sin(e.hop)) * 0.85;   // move in hops
    e.x += (ax * hopBoost + e.vx) * dt;
    e.y += (ay * hopBoost + e.vy) * dt;
    e.vx *= Math.pow(0.0018, dt); e.vy *= Math.pow(0.0018, dt);  // knockback decay
    e.hop += dt * (d < 340 ? 7.5 : 4.2);
    if (d < 52 && e.touchCd <= 0 && damagePlayer(G, e.dmg, e.x, e.y)) e.touchCd = 0.9;
  }
}

/* ---------------- the Stone Golem boss ---------------- */
export function spawnBoss(G) {
  G.boss = { x: ARENA.x, y: ARENA.y - 30, hp: 340, maxHp: 340, mode: 'chase', t: 1.6,
             tx: 0, ty: 0, ring: -1, flash: 0, summoned66: false, summoned33: false, stepPhase: 0 };
  G.bossAwake = true;
  G.shake = 10;
  burst(G, ARENA.x, ARENA.y - 80, '#cfc4ff', 46, 300);
  burst(G, ARENA.x, ARENA.y - 40, '#9a8fb0', 34, 240);
  showMsg(G, '⚠ THE STONE GOLEM AWAKENS! Dodge the red slam circle!', 4.5);
  sfx.roar();
  return G.boss;
}

export function damageBoss(G, dmg) {
  const b = G.boss;
  if (!b) return;
  b.hp -= dmg; b.flash = 0.13;
  burst(G, b.x + (Math.random() - 0.5) * 90, b.y - 90 - Math.random() * 60, '#ffe9a8', 10, 190);
  floater(G, b.x, b.y - 238, '-' + Math.round(dmg), '#ffd97a');
  sfx.hit();
  const frac = b.hp / b.maxHp;
  if (frac < 0.66 && !b.summoned66) { b.summoned66 = true; summonMinions(G, 2); }
  if (frac < 0.33 && !b.summoned33) { b.summoned33 = true; summonMinions(G, 3); }
  if (b.hp <= 0) killBoss(G);
}

function summonMinions(G, n) {
  showMsg(G, 'The golem calls violet slimes to its aid!', 2.8);
  for (let i = 0; i < n; i++) {
    const a = i / n * Math.PI * 2 + 0.7, st = SLIME_STATS.violet;
    G.enemies.push({ id: 100 + G.enemies.length, kind: 'violet',
      x: G.boss.x + Math.cos(a) * 190, y: G.boss.y + Math.sin(a) * 150,
      homeX: G.boss.x, homeY: G.boss.y, hp: st.hp, maxHp: st.hp, speed: st.speed, dmg: st.dmg,
      body: st.body, dark: st.dark, light: st.light, vx: 0, vy: 0, hop: i * 2.1, flash: 0, alive: true, touchCd: 0 });
    burst(G, G.boss.x + Math.cos(a) * 190, G.boss.y + Math.sin(a) * 150 - 20, '#b07fe8', 16, 180);
  }
}

function killBoss(G) {
  const b = G.boss;
  burst(G, b.x, b.y - 110, '#cfc4ff', 70, 360);
  burst(G, b.x, b.y - 80, '#ffd97a', 50, 300);
  burst(G, b.x, b.y - 50, '#9a8fb0', 44, 260);
  G.coins += 60;
  G.boss = null; G.bossAwake = false; G.bossDefeated = true;
  G.shake = 14;
  showMsg(G, '🏆 GOLEM SHATTERED! +60 coins — return to Elder Maren!', 5);
  sfx.win();
}

/** Boss state machine: chase -> telegraphed windup -> slam shockwave -> recover. */
export function updateBoss(G, dt) {
  const b = G.boss;
  if (!b || G.scene !== 'world') return;
  if (b.flash > 0) b.flash -= dt;
  b.t -= dt;
  const d = dist(b.x, b.y, G.px, G.py);
  if (b.mode === 'chase') {
    if (d > 130) {
      const sp = b.hp < b.maxHp * 0.33 ? 122 : 96;      // enrages when wounded
      b.x += (G.px - b.x) / d * sp * dt;
      b.y += (G.py - b.y) / d * sp * dt;
      b.stepPhase += dt * 5.2;
    }
    if (b.t <= 0 && d < 460) {                          // lock the slam target
      b.mode = 'windup'; b.t = 0.95; b.tx = G.px; b.ty = G.py;
      sfx.roar();
    } else if (b.t <= 0) b.t = 0.4;
  } else if (b.mode === 'windup') {
    if (b.t <= 0) {
      b.mode = 'slam'; b.t = 0.5; b.ring = 0;
      G.shake = 12; sfx.slam();
      burst(G, b.tx, b.ty - 8, '#d8cbb0', 34, 300, 420);
      if (dist(b.tx, b.ty, G.px, G.py) < 158)
        damagePlayer(G, 24, b.tx, b.ty - 60);
    }
  } else if (b.mode === 'slam') {
    b.ring = clamp(1 - b.t / 0.5, 0, 1) * 205;         // expanding shockwave ring
    if (b.t <= 0) { b.mode = 'recover'; b.t = 1.25; b.ring = -1; }
  } else if (b.mode === 'recover') {                    // kneeling: bonus damage window
    if (b.t <= 0) { b.mode = 'chase'; b.t = 2.1; }
  }
  if (d < 96 && b.mode === 'chase') damagePlayer(G, 14, b.x, b.y - 40);
}
