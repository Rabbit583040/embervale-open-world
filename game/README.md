# Embervale — An Open-World Adventure

A complete open-world browser game in vanilla JS + Canvas. No external
resources, fonts, images or network: all art is procedural, all sound is
WebAudio-synthesized.

**Run:** serve this folder with any static server (ES modules), e.g.
`python3 -m http.server` then open the page. Fully playable offline.

## The world (3200 × 2400, five districts, one road network)

- 🏡 **Embervale Village** — fountain plaza, market stalls, stable, and two
  enterable buildings: *The Sleepy Fox Inn* and *Ember & Anvil Smithy*
- 🌲 **Pinewood Forest** — dense pines, glowing mushrooms, the Ancient Tree
- 🌊 **Mirror Lake** — dock, sailboat, striped lighthouse with rotating beam
- 🏜 **Golden Dunes** — cacti, tents, palm-ringed oasis
- 🏛 **Sunken Ruins** — broken pillars, rune arena, three beacons, a sleeping golem

Dirt roads with signposts connect every district; a golden dotted trail and
light pillar always mark your current objective. Press **M** for the full
world map (districts, roads, landmarks, horse, quest marker); a minimap
lives in the HUD.

## Quest chain (6 steps)

1. Speak with Elder Maren → 2. Fell 5 slimes + recover 3 Star Crystals
(one per far district) → 3. Deliver them to Sella, who forges the Ember
Sword → 4. Ride Ember the horse to the ruins and light 3 beacons →
5. Shatter the Stone Golem (telegraphed slam shockwaves, minion summons,
HP bar) → 6. Return home for the celebration win screen (time/coins/kills).

Six NPCs with portrait dialogue, sword combat vs three slime kinds,
inventory (coins/potions/crystals/beacons), fountain healing, and
localStorage save/load (F5/F9) round it out.

## Controls

| Input | Action |
|---|---|
| WASD / arrows / click | Move (click a foe to swing at it) |
| Shift | Run / gallop |
| Space / J | Sword swing |
| E | Talk · enter/leave · mount/dismount horse · light beacon |
| M | World map (or click the minimap) |
| Q | Drink potion |
| F5 / F9 | Save / load |

## Source layout (`src/`, ES modules)

`world-map.js` districts/roads/collision · `character.js` hero + NPCs ·
`state.js` game state + save/load · `quests.js` quest chain/dialogue/interaction ·
`combat.js` slimes + golem boss · `horse.js` riding · `audio.js` synth SFX ·
`render-world.js` terrain/buildings/landmarks · `render-characters.js`
people/horse/slimes/boss · `render-interiors.js` inn & smithy ·
`hud.js` HUD/minimap/world map/dialogue/screens · `main.js` boot/input/loop.

## Screenshot staging

`?shot=village|horse|ruins|boss|map|inn|title` loads a deterministic staged
scene (position, quest step, mounted horse, boss telegraph, map/dialogue
open, ambient clock frozen). Without the query the game plays normally.
`window.__game` exposes state + actions for automated testing.
