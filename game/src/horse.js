// horse.js — the rideable horse waiting in the stable paddock east of the
// village. Press E beside it to mount/dismount; riding is ~2x walking speed
// (Shift gallops), kicks up dust, and makes the long road to the ruins fly by.
// Drawing lives in render-characters.js (drawHorse / drawRider).

import { dist } from './util.js';
import { worldBlocked } from './world-map.js';
import { burst, showMsg } from './state.js';
import { sfx } from './audio.js';

export const HORSE_NAME = 'Ember';
export const RIDE_SPEED = 430;        // vs 225 walk / 315 run
export const GALLOP_SPEED = 560;

export function nearHorse(G, range) {
  return G.scene === 'world' && !G.mounted &&
         dist(G.px, G.py, G.horse.x, G.horse.y) < (range || 96);
}

/** E-key mount/dismount. Returns true if it handled the interaction. */
export function toggleMount(G) {
  if (G.scene !== 'world') return false;
  if (G.mounted) {
    G.mounted = false;
    G.px = G.horse.x + (G.horse.dir === 'left' ? 52 : -52);
    G.py = G.horse.y + 26;
    if (worldBlocked(G.px, G.py)) { G.px = G.horse.x; G.py = G.horse.y + 64; }
    showMsg(G, 'You dismount ' + HORSE_NAME + '. 🐴');
    sfx.neigh();
    return true;
  }
  if (nearHorse(G)) {
    G.mounted = true;
    G.px = G.horse.x; G.py = G.horse.y;
    G.dir = G.horse.dir;
    G.moveTarget = null;
    burst(G, G.horse.x, G.horse.y - 30, '#ffe9b0', 12, 130);
    showMsg(G, '🐴 Riding ' + HORSE_NAME + '! Shift = gallop · E = dismount', 3.2);
    sfx.neigh();
    return true;
  }
  return false;
}

/** Keep horse and rider glued together; idle horse grazes (phase drifts). */
export function syncHorse(G, dt) {
  const h = G.horse;
  if (G.mounted) {
    h.x = G.px; h.y = G.py;
    if (G.dir === 'left' || G.dir === 'right') h.dir = G.dir;
    h.moving = G.moving;
    if (G.moving) {
      h.phase += dt * (G.galloping ? 13.5 : 10);
      // dust kicked up by hooves
      if (Math.random() < (G.galloping ? 0.85 : 0.45))
        G.particles.push({ x: h.x + (h.dir === 'left' ? 44 : -44) + (Math.random() - 0.5) * 26,
                           y: h.y - 4, vx: (h.dir === 'left' ? 60 : -60) + (Math.random() - 0.5) * 40,
                           vy: -26 - Math.random() * 36, life: 0.6, maxLife: 0.6,
                           color: 'rgba(226,204,160,0.85)', size: 4 + Math.random() * 5, grav: -30 });
    }
  } else {
    h.moving = false;
    h.phase += dt * 1.6;                 // tail swish / ear flick clock
  }
}
