// quests.js — the six-step quest chain that pulls the player across the whole
// open world, plus NPC dialogue, pickups/inventory effects and E-key interaction.
//
//   1 Talk to Elder Maren (village)      4 Ride to the ruins, light 3 beacons
//   2 Fell 5 slimes + recover 3 crystals 5 Shatter the Stone Golem (boss)
//   3 Deliver crystals to Sella -> Ember Sword   6 Return home: celebration!

import { dist } from './util.js';
import { BUILDINGS, BEACONS, ARENA, FOUNTAIN, VIEW_W, VIEW_H } from './world-map.js';
import { NPCS, npcById } from './character.js';
import { burst, floater, showMsg } from './state.js';
import { spawnBoss } from './combat.js';
import { toggleMount, nearHorse, HORSE_NAME } from './horse.js';
import { sfx } from './audio.js';

export const QUEST_STEPS = [
  { title: 'Speak with Elder Maren',        place: 'Embervale Village' },
  { title: 'Recover the Star Crystals',     place: 'Pinewood · Lake · Dunes' },
  { title: 'Deliver crystals to Sella',     place: 'Ember & Anvil Smithy' },
  { title: 'Ride to the Sunken Ruins',      place: 'Light the 3 beacons' },
  { title: 'Shatter the Stone Golem!',      place: 'Ruins arena' },
  { title: 'Return to Elder Maren',         place: 'Embervale Village' },
];

/** Current objective for the HUD tracker + route marker: text and world target. */
export function currentObjective(G) {
  const elder = npcById('elder'), sella = npcById('sella');
  switch (G.questStep) {
    case 0: return { ...QUEST_STEPS[0], detail: 'Find her by the village fountain',
                     target: { x: elder.x, y: elder.y, label: 'Elder Maren' } };
    case 1: {
      const needKills = Math.max(0, 5 - G.questKills), needCrystals = Math.max(0, 3 - G.crystals);
      let target = null;
      if (needCrystals > 0) {
        const left = G.pickups.filter(p => p.kind === 'crystal' && !p.taken);
        left.sort((a, b) => dist(G.px, G.py, a.x, a.y) - dist(G.px, G.py, b.x, b.y));
        if (left[0]) target = { x: left[0].x, y: left[0].y, label: '⭐ Star Crystal' };
      }
      if (!target && needKills > 0) {
        const alive = G.enemies.filter(e => e.alive);
        alive.sort((a, b) => dist(G.px, G.py, a.x, a.y) - dist(G.px, G.py, b.x, b.y));
        if (alive[0]) target = { x: alive[0].x, y: alive[0].y, label: 'Slime' };
      }
      return { ...QUEST_STEPS[1],
               detail: 'Slimes felled ' + Math.min(5, G.questKills) + '/5 · Crystals ' + G.crystals + '/3',
               target: target || { x: elder.x, y: elder.y, label: 'Elder Maren' } };
    }
    case 2: return { ...QUEST_STEPS[2], detail: 'She will forge the Ember Sword',
                     target: { x: sella.x, y: sella.y, label: 'Sella the Smith' } };
    case 3: {
      const lit = G.beaconsLit.filter(Boolean).length;
      const next = BEACONS.find(b => !G.beaconsLit[b.id]);
      return { ...QUEST_STEPS[3],
               detail: (G.mounted ? 'Riding ' + HORSE_NAME : 'Mount ' + HORSE_NAME + ' (E)') +
                       ' · Beacons lit ' + lit + '/3',
               target: next ? { x: next.x, y: next.y, label: '🔥 Beacon ' + (lit + 1) + '/3' }
                            : { x: ARENA.x, y: ARENA.y, label: 'Ruins Arena' } };
    }
    case 4: return { ...QUEST_STEPS[4], detail: 'Dodge the red slam circle — strike when it kneels!',
                     target: { x: G.boss ? G.boss.x : ARENA.x, y: G.boss ? G.boss.y : ARENA.y, label: 'Stone Golem' } };
    case 5: return { ...QUEST_STEPS[5], detail: 'The village awaits its hero',
                     target: { x: elder.x, y: elder.y, label: 'Elder Maren' } };
    default: return { title: 'Embervale is safe!', place: '', detail: 'Free-roam the open world', target: null };
  }
}

/** Advance the chain when its conditions are met (called every frame + in tests). */
export function checkQuestProgress(G) {
  if (G.questStep === 1 && G.questKills >= 5 && G.crystals >= 3) {
    G.questStep = 2;
    showMsg(G, '⭐ All 3 Star Crystals recovered! Take them to Sella the Smith.', 4.5);
    sfx.quest();
  }
  if (G.questStep === 4 && G.bossDefeated) {
    G.questStep = 5;
    sfx.quest();
  }
  return G.questStep;
}

/* ---------------- pickups & inventory ---------------- */
export function spawnPickups() {
  const p = [];
  // The three Star Crystals: one per far district, so the quest crosses the map.
  p.push({ kind: 'crystal', x: 430, y: 548, taken: false, bob: 0, place: 'Pinewood' });
  p.push({ kind: 'crystal', x: 2245, y: 552, taken: false, bob: 2, place: 'Lighthouse' });
  p.push({ kind: 'crystal', x: 2450, y: 1748, taken: false, bob: 4, place: 'Oasis' });
  [[890, 1550], [720, 1280], [1120, 1320], [1560, 880], [1900, 800], [580, 980],
   [1420, 1950], [1880, 1950], [2620, 1520], [445, 700], [2620, 980], [1020, 470]]
    .forEach(([x, y], i) => p.push({ kind: 'coin', x, y, taken: false, bob: i * 0.9, value: 5 }));
  p.push({ kind: 'potion', x: 1668, y: 760, taken: false, bob: 1 });
  p.push({ kind: 'potion', x: 2620, y: 1140, taken: false, bob: 3 });
  p.push({ kind: 'heart', x: 760, y: 450, taken: false, bob: 2 });
  p.push({ kind: 'heart', x: 2240, y: 1910, taken: false, bob: 5 });
  return p;
}

export function updatePickups(G) {
  if (G.scene !== 'world') return;
  const radius = G.mounted ? 62 : 48;
  for (const p of G.pickups) {
    if (p.taken || dist(G.px, G.py, p.x, p.y) > radius) continue;
    p.taken = true;
    if (p.kind === 'coin') {
      G.coins += p.value || 5;
      floater(G, p.x, p.y - 44, '+' + (p.value || 5) + ' coins', '#ffd166');
      burst(G, p.x, p.y - 18, '#ffd166', 10, 130); sfx.coin();
    } else if (p.kind === 'crystal') {
      G.crystals++;
      floater(G, p.x, p.y - 64, '⭐ STAR CRYSTAL ' + G.crystals + '/3', '#ff9ecb');
      burst(G, p.x, p.y - 30, '#ff8fb2', 30, 230);
      burst(G, p.x, p.y - 30, '#ffffff', 14, 170);
      showMsg(G, '⭐ Star Crystal recovered (' + G.crystals + '/3) — ' + p.place + ' glows again!', 3.6);
      sfx.crystal();
    } else if (p.kind === 'potion') {
      G.potions++;
      floater(G, p.x, p.y - 44, '+1 potion (Q)', '#ff9ecb');
      burst(G, p.x, p.y - 18, '#ff8fb2', 12, 130); sfx.potion();
    } else if (p.kind === 'heart') {
      G.hp = Math.min(G.maxHp, G.hp + 40);
      floater(G, p.x, p.y - 44, '+40 HP', '#ff9a9a');
      burst(G, p.x, p.y - 18, '#ff7a8a', 14, 140); sfx.potion();
    }
  }
  checkQuestProgress(G);
}

export function drinkPotion(G) {
  if (G.screen !== 'play' || G.dialog) return false;
  if (G.potions <= 0) { showMsg(G, 'No potions left! Bram at the inn may help.'); return false; }
  if (G.hp >= G.maxHp) { showMsg(G, 'HP already full.'); return false; }
  G.potions--; G.hp = Math.min(G.maxHp, G.hp + 50);
  burst(G, G.px, G.py - 56, '#ff9ecb', 18, 150);
  floater(G, G.px, G.py - 118, '+50 HP', '#ffb7d5');
  sfx.potion();
  return true;
}

/* ---------------- dialogue ---------------- */
function npcLines(G, npc) {
  const step = G.questStep;
  switch (npc.id) {
    case 'elder':
      if (step === 0) return [
        "Ah, a traveler with a sword — and kind eyes. I'm Elder Maren.",
        "Slimes stole our three Star Crystals and scattered them across the land:",
        "one in Pinewood Forest 🌲, one by the Mirror Lake lighthouse 🗼, one at the Dunes oasis 🏜.",
        "Fell 5 slimes, recover the crystals, then take them to Sella the smith.",
        "Follow the golden trail and press M for the world map. And take Ember, our horse — she waits by the stable! 🐴"];
      if (step === 1) return [
        "The golden trail leads to the nearest crystal. Press M to see the whole world.",
        "You hold " + G.crystals + " of 3 crystals, and have felled " + Math.min(5, G.questKills) + " of 5 slimes.",
        "Ride Ember between districts — Shift to gallop. Q drinks a potion."];
      if (step === 2) return ["Three crystals, glowing bright! Sella waits by her smithy — she'll forge you a blade worthy of them."];
      if (step === 3) return ["The Ember Sword hums... Now ride east, past the lake, to the Sunken Ruins. Light its three beacons — but be ready for what wakes."];
      if (step === 4) return ["The ground trembles even here. Dodge the golem's slam, strike when it kneels. Come home safe, hero."];
      if (step === 5) return [
        "That silence... the golem is shattered, and the crystals sing again!",
        "Embervale, Pinewood, the Lake and the Dunes — the whole valley is safe because of you.",
        "Tonight we feast at the Sleepy Fox, and Ember gets the finest oats in the land. Thank you, hero! 🎉"];
      return ["Embervale glows again. The roads are yours — ride wherever the wind calls."];
    case 'sella':
      if (step === 2) return [
        "Well now — three Star Crystals, still warm. Hand them over, hero.",
        "Crystal, ember-steel, a little smith's luck... *CLANG!* *CLANG!*",
        "Behold the EMBER SWORD! 🔥 Twice the bite. The ruins golem won't know what hit it.",
        "Ride Ember east past the lighthouse to the Sunken Ruins. Light the 3 beacons. And take a potion — on me."];
      if (step < 2) return [
        "Steel sings if you swing it right — SPACE, short and sharp.",
        "Bring me Elder Maren's three Star Crystals and I'll forge you a legend.",
        "Pip's inside minding the forge, if you want to warm your hands."];
      return ["That Ember Sword still singing? Good. Mind the golem's slam — red circle means RUN."];
    case 'bram':
      return G.flags.bramPotion
        ? ["Back again! The cat still owns the place. Mind the rug — she naps there.",
           "Rumor: violet slimes in the ruins drop the most coins. If you dare."]
        : ["Welcome to the Sleepy Fox! 🦊 I'm Bram. Mind the cat — she owns the place.",
           "A hero on Maren's errand? Then a potion on the house. (Q to drink it.)",
           "The lake road east leads to the lighthouse, then the old ruins. Spooky, that place."];
    case 'pip':
      return ["Hi hi! I'm Pip! Sella lets me pump the bellows if I don't sing.",
              "The forge fire never goes out — ember-steel, see? That's the secret.",
              "If you light the ruin beacons, something BIG wakes up. Sella said so."];
    case 'wren':
      return G.flags.wrenHint
        ? ["Fish are biting by the dock today. The lighthouse crystal still sparkles, eh?"]
        : ["Name's Wren. I fish Mirror Lake and watch that lighthouse.",
           "Saw a pink crystal glittering at its base — slimes guard the shore road, mind.",
           "Here's 10 coins for bait... er, for the road. Go on, hero."];
    case 'rowan':
      return G.flags.rowanHint
        ? ["The Ancient Tree hums a happier tune since you came. Safe roads, hero."]
        : ["Hush — Pinewood listens. I'm Rowan, ranger of this forest. 🌲",
           "A Star Crystal rests beneath the Ancient Tree, just west of me.",
           "Take this potion. The slimes here hop fast when they're hungry."];
    default: return ['...'];
  }
}

export function startDialog(G, npc) {
  G.dialog = { npcId: npc.id, name: npc.name, title: npc.title, look: npc.look,
               lines: npcLines(G, npc), idx: 0 };
  G.moveTarget = null;
  sfx.talk();
}

/** Advance dialogue; on the last line, apply that NPC's quest effect. */
export function advanceDialog(G) {
  const d = G.dialog;
  if (!d) return false;
  d.idx++; sfx.talk();
  if (d.idx < d.lines.length) return true;
  G.dialog = null;
  const step = G.questStep;
  if (d.npcId === 'elder' && step === 0) {
    G.questStep = 1; G.questKills = 0;
    showMsg(G, '📜 Quest: fell 5 slimes + recover 3 Star Crystals. Follow the golden trail!', 4.5);
    sfx.quest();
  } else if (d.npcId === 'elder' && step === 5) {
    G.questStep = 6; G.screen = 'win';
    for (let i = 0; i < 5; i++)
      burst(G, G.px + (i - 2) * 90, G.py - 190, ['#ffd166', '#ff8fb2', '#7ed957', '#6be8ff', '#c39bff'][i], 34, 300, 300);
    sfx.win();
  } else if (d.npcId === 'sella' && step === 2) {
    G.crystals = 0; G.swordTier = 2; G.potions++; G.questStep = 3;
    burst(G, G.px, G.py - 70, '#ff9a3c', 36, 260);
    showMsg(G, '🔥 EMBER SWORD forged! Mount Ember (E by the stable) and ride to the Sunken Ruins!', 5);
    sfx.crystal();
  } else if (d.npcId === 'bram' && !G.flags.bramPotion) {
    G.flags.bramPotion = true; G.potions++;
    floater(G, G.px, G.py - 118, '+1 potion', '#ff9ecb');
  } else if (d.npcId === 'wren' && !G.flags.wrenHint) {
    G.flags.wrenHint = true; G.coins += 10;
    floater(G, G.px, G.py - 118, '+10 coins', '#ffd166'); sfx.coin();
  } else if (d.npcId === 'rowan' && !G.flags.rowanHint) {
    G.flags.rowanHint = true; G.potions++;
    floater(G, G.px, G.py - 118, '+1 potion', '#ff9ecb');
  }
  return true;
}

/* ---------------- E-key interaction ---------------- */
/** What would E do right now? (drives the on-screen prompt in hud.js) */
export function interactHint(G) {
  if (G.screen !== 'play' || G.mapOpen) return null;
  if (G.dialog) return 'E ▸ continue';
  if (G.scene !== 'world') {
    const npc = NPCS.find(n => n.scene === G.scene && dist(G.px, G.py, n.x, n.y) < 104);
    if (npc) return 'E ▸ talk to ' + npc.name;
    if (dist(G.px, G.py, VIEW_W / 2, VIEW_H - 66) < 92) return 'E ▸ leave';
    return null;
  }
  const npc = NPCS.find(n => n.scene === 'world' && dist(G.px, G.py, n.x, n.y) < 104);
  if (npc && !G.mounted) return 'E ▸ talk to ' + npc.name;
  const beacon = BEACONS.find(b => dist(G.px, G.py, b.x, b.y) < 104);
  if (beacon && !G.beaconsLit[beacon.id]) return 'E ▸ light the beacon 🔥';
  const door = BUILDINGS.find(b => b.enterable && dist(G.px, G.py, b.doorX, b.doorY) < 96);
  if (door) return 'E ▸ enter ' + door.name;
  if (G.mounted) return 'E ▸ dismount ' + HORSE_NAME;
  if (nearHorse(G)) return 'E ▸ mount ' + HORSE_NAME + ' 🐴';
  if (dist(G.px, G.py, FOUNTAIN.x, FOUNTAIN.y) < FOUNTAIN.r + 56) return 'E ▸ drink from the fountain 💧';
  return null;
}

export function interact(G) {
  if (G.screen !== 'play' || G.mapOpen) return false;
  if (G.dialog) return advanceDialog(G);

  if (G.scene !== 'world') {                                   // inside inn / smithy
    const npc = NPCS.find(n => n.scene === G.scene && dist(G.px, G.py, n.x, n.y) < 104);
    if (npc) { startDialog(G, npc); return true; }
    if (dist(G.px, G.py, VIEW_W / 2, VIEW_H - 66) < 104) { exitInterior(G); return true; }
    return false;
  }

  if (!G.mounted) {
    const npc = NPCS.find(n => n.scene === 'world' && dist(G.px, G.py, n.x, n.y) < 104);
    if (npc) { G.dir = G.px < npc.x ? 'right' : 'left'; startDialog(G, npc); return true; }
  }
  const beacon = BEACONS.find(b => dist(G.px, G.py, b.x, b.y) < 112);
  if (beacon) return lightBeacon(G, beacon);

  const door = BUILDINGS.find(b => dist(G.px, G.py, b.doorX, b.doorY) < 100);
  if (door) {
    if (door.enterable) { enterInterior(G, door.id); return true; }
    showMsg(G, door.stable ? '🐴 The stable — Ember waits in the paddock. Press E beside her to ride!'
                           : 'Locked. A note reads: "Gone to the lake. — Wren"');
    return true;
  }
  if (dist(G.px, G.py, FOUNTAIN.x, FOUNTAIN.y) < FOUNTAIN.r + 62) {
    G.hp = G.maxHp;
    burst(G, G.px, G.py - 60, '#6be8ff', 20, 170);
    showMsg(G, '💧 Fountain water! HP fully restored.');
    sfx.potion();
    return true;
  }
  if (toggleMount(G)) return true;                             // mount / dismount horse
  return false;
}

export function lightBeacon(G, beacon) {
  if (G.beaconsLit[beacon.id]) { showMsg(G, 'This beacon already burns bright. 🔥'); return true; }
  if (G.questStep < 3) {
    showMsg(G, 'A cold stone brazier. Elder Maren said not to wake what sleeps here... yet.');
    return true;
  }
  G.beaconsLit[beacon.id] = true;
  const lit = G.beaconsLit.filter(Boolean).length;
  burst(G, beacon.x, beacon.y - 92, '#ff9a3c', 44, 280);
  burst(G, beacon.x, beacon.y - 92, '#ffd166', 26, 210);
  floater(G, beacon.x, beacon.y - 168, '🔥 BEACON ' + lit + '/3', '#ffb35c');
  sfx.beacon();
  if (lit >= 3 && G.questStep === 3) {
    G.questStep = 4;
    spawnBoss(G);
  } else {
    showMsg(G, '🔥 Beacon lit (' + lit + '/3)! ' + (3 - lit) + ' to go — follow the golden trail.', 3.6);
  }
  return true;
}

export function enterInterior(G, id) {
  if (G.mounted) toggleMount(G);
  G.scene = id; G.px = VIEW_W / 2; G.py = VIEW_H - 120; G.dir = 'up'; G.moveTarget = null;
  sfx.door();
  showMsg(G, id === 'inn' ? '🦊 The Sleepy Fox Inn — warm fire, warmer welcome.'
                          : '⚒ Ember & Anvil Smithy — the forge never sleeps.', 2.8);
}

export function exitInterior(G) {
  const b = BUILDINGS.find(x => x.id === G.scene);
  G.scene = 'world';
  if (b) { G.px = b.doorX; G.py = b.doorY + 58; }
  G.dir = 'down'; G.moveTarget = null;
  sfx.door();
}
