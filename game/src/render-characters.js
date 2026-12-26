// render-characters.js — every living thing, drawn with layered canvas shapes
// (no image assets): the hero + NPCs with walk/ride/sword animation, the horse
// with a gallop cycle, glossy slimes, and the Stone Golem boss. Also exports
// the shared drawing primitives used by the other render modules.

import { clamp } from './util.js';

export function px(ctx, x, y, w, h, c) { ctx.fillStyle = c; ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); }
export function rr(ctx, x, y, w, h, r, c) {
  ctx.fillStyle = c; ctx.beginPath(); ctx.roundRect(x, y, w, h, r); ctx.fill();
}
export function ell(ctx, x, y, rx, ry, c) {
  ctx.fillStyle = c; ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, 0, 6.29); ctx.fill();
}
export function circ(ctx, x, y, r, c) {
  ctx.fillStyle = c; ctx.beginPath(); ctx.arc(x, y, r, 0, 6.29); ctx.fill();
}
export function shadow(ctx, x, y, rx, ry, a) { ell(ctx, x, y, rx, ry, 'rgba(22,40,24,' + (a || 0.3) + ')'); }
export function panel(ctx, x, y, w, h, fill) {
  rr(ctx, x, y, w, h, 14, fill || 'rgba(26,21,14,.9)');
  ctx.strokeStyle = 'rgba(255,217,122,.9)'; ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.roundRect(x + 1, y + 1, w - 2, h - 2, 13); ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,.09)'; ctx.lineWidth = 1;
  ctx.beginPath(); ctx.roundRect(x + 5, y + 5, w - 10, h - 10, 10); ctx.stroke();
}
/** Readable label pill (names, signs, landmarks) — legible even shrunk. */
export function labelPill(ctx, x, y, text, fontPx, fg, bg) {
  ctx.font = 'bold ' + (fontPx || 17) + 'px Georgia, serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  const w = ctx.measureText(text).width + 26;
  rr(ctx, x - w / 2, y - (fontPx || 17) * 0.82, w, (fontPx || 17) * 1.64, 10, bg || 'rgba(24,20,12,.82)');
  ctx.strokeStyle = 'rgba(255,217,122,.75)'; ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.roundRect(x - w / 2, y - (fontPx || 17) * 0.82, w, (fontPx || 17) * 1.64, 10); ctx.stroke();
  ctx.fillStyle = fg || '#ffe9b0';
  ctx.fillText(text, x, y + 1);
  return w;
}
export function nameTag(ctx, x, y, name, sub) {
  labelPill(ctx, x, y, name, 16, '#fff6dd');
  if (sub) labelPill(ctx, x, y + 27, sub, 12.5, '#ffd97a', 'rgba(24,20,12,.62)');
}
/** Bouncing golden quest marker above an objective. */
export function questMark(ctx, x, y, t, glyph) {
  const bob = Math.sin(t * 4.2) * 6;
  const g = ctx.createRadialGradient(x, y + bob, 2, x, y + bob, 40);
  g.addColorStop(0, 'rgba(255,217,106,.75)'); g.addColorStop(1, 'rgba(255,217,106,0)');
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y + bob, 40, 0, 6.29); ctx.fill();
  circ(ctx, x, y + bob, 17, '#ffd166');
  ctx.strokeStyle = '#8a5a10'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(x, y + bob, 17, 0, 6.29); ctx.stroke();
  ctx.font = 'bold 24px Georgia, serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillStyle = '#6b4208'; ctx.fillText(glyph || '!', x, y + bob + 1);
}

/* ================= people ================= */
/** Detailed person, feet at (x,y), ~116px tall at scale 1.
 *  opts: dir, walk (phase), moving, swing (0..0.28), t, scale, riding, small */
export function drawPerson(ctx, x, y, look, opts) {
  const o = opts || {};
  const dir = o.dir || 'down', t = o.t || 0;
  const scale = (o.scale || 1) * (o.small ? 0.78 : 1);
  const moving = !!o.moving, riding = !!o.riding;
  const side = dir === 'left' || dir === 'right';
  const flip = dir === 'left' ? -1 : 1;
  const bob = riding ? Math.abs(Math.sin(o.walk || 0)) * 5
             : moving ? Math.abs(Math.sin(o.walk || 0)) * 4.5
             : Math.sin(t * 2.1 + x * 0.02) * 1.2;
  const legSwing = moving && !riding ? Math.sin(o.walk || 0) * 11 : 0;
  const armSwing = moving ? Math.sin(o.walk || 0) * 8 : Math.sin(t * 2.1 + x * 0.02) * 1.8;

  ctx.save(); ctx.translate(x, y); ctx.scale(scale * flip, scale);
  if (!riding) shadow(ctx, 3, 4, 23, 7, 0.32);
  ctx.translate(0, -bob);

  const skin = look.skin, top = look.top, topD = look.topD || look.top;

  // ---- legs / robe / riding legs ----
  if (riding) {
    // bent leg gripping the horse's flank + boot in stirrup
    ctx.strokeStyle = look.bottom; ctx.lineWidth = 13; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(2, -34); ctx.lineTo(17, -16); ctx.lineTo(15, 8); ctx.stroke();
    px(ctx, 7, 4, 19, 9, '#4a2f1a');                       // boot
    px(ctx, 7, 4, 19, 3, '#6b4a2a');
  } else if (look.robe) {
    const sway = moving ? Math.sin(o.walk || 0) * 3 : 0;
    const g = ctx.createLinearGradient(0, -78, 0, 0);
    g.addColorStop(0, top); g.addColorStop(1, look.bottom);
    ctx.fillStyle = g; ctx.beginPath();
    ctx.moveTo(-17, -76); ctx.lineTo(17, -76);
    ctx.quadraticCurveTo(26 + sway, -30, 28 + sway, 0);
    ctx.lineTo(-28 + sway, 0); ctx.quadraticCurveTo(-26 + sway, -30, -17, -76);
    ctx.closePath(); ctx.fill();
    px(ctx, -28 + sway, -8, 56, 5, look.trim);             // hem trim
    px(ctx, -3, -76, 6, 68, 'rgba(255,217,122,.5)');       // center sash
  } else {
    const leg = (off, lift, front) => {
      ctx.strokeStyle = front ? look.bottom : (look.bottomD || look.bottom);
      ctx.lineWidth = 12.5; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(off * 0.45, -34);
      ctx.lineTo(off, -4 - lift); ctx.stroke();
      px(ctx, off - 7, -7 - lift, 17, 8, front ? '#5a3d22' : '#46301a');   // boot
      px(ctx, off - 7, -7 - lift, 17, 3, '#7a5636');
    };
    if (side) { leg(-legSwing, Math.max(0, -legSwing) * 0.5, false); leg(legSwing, Math.max(0, legSwing) * 0.5, true); }
    else { leg(-10, Math.max(0, legSwing) * 0.45, false); leg(10, Math.max(0, -legSwing) * 0.45, true); }
  }

  // ---- backpack (behind torso) ----
  if (look.backpack && !riding) {
    rr(ctx, side ? -27 : -24, -80, 20, 34, 7, '#8a5a33');
    rr(ctx, side ? -27 : -24, -80, 20, 12, 7, '#a87444');
    px(ctx, side ? -22 : -19, -62, 10, 4, '#ffd97a');
  }
  if (look.bow) {                                          // ranger's bow on the back
    ctx.strokeStyle = '#6b4a2a'; ctx.lineWidth = 4; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.arc(-20, -62, 30, -1.15, 1.15); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,.65)'; ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.moveTo(-20 + Math.cos(-1.15) * 30, -62 + Math.sin(-1.15) * 30);
    ctx.lineTo(-20 + Math.cos(1.15) * 30, -62 + Math.sin(1.15) * 30); ctx.stroke();
  }

  // ---- back arm ----
  const arm = (ax, ay, front) => {
    ctx.strokeStyle = front ? top : topD; ctx.lineWidth = 11; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(ax * 0.55, -72); ctx.lineTo(ax, ay); ctx.stroke();
    circ(ctx, ax, ay + 3, 6.5, skin);                      // hand
  };
  if (!look.sword || side) arm(side ? -armSwing - 4 : -22, -42 + (side ? 0 : armSwing * 0.4), false);

  // ---- torso: tunic, shading, belt, trim, apron, strap ----
  const tg = ctx.createLinearGradient(-20, -84, 20, -34);
  tg.addColorStop(0, top); tg.addColorStop(1, topD);
  ctx.fillStyle = tg; ctx.beginPath();
  ctx.moveTo(-19, -82); ctx.quadraticCurveTo(0, -90, 19, -82);
  ctx.lineTo(16, -36); ctx.quadraticCurveTo(0, -30, -16, -36);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,.18)'; ctx.lineWidth = 2; ctx.stroke();
  px(ctx, -16, -84, 32, 5, look.trim);                     // collar trim
  px(ctx, -17, -44, 34, 8, '#4a2f1a');                     // belt
  px(ctx, -5, -43, 10, 6, '#ffd166');                      // buckle
  if (look.apron) {
    rr(ctx, -14, -72, 28, 38, 5, '#e8dcc4');
    px(ctx, -14, -72, 28, 6, '#c9b48c');
    px(ctx, -8, -52, 16, 12, '#d8c8a8');                   // pocket
  }
  if (look.strap) {
    ctx.strokeStyle = '#6b4a2a'; ctx.lineWidth = 6;
    ctx.beginPath(); ctx.moveTo(-15, -80); ctx.lineTo(15, -46); ctx.stroke();
    circ(ctx, 0, -63, 4.5, '#ffd166');
  }
  if (look.scarf) {                                        // hero's flowing red scarf
    const flow = (moving || riding ? 16 : 6) + Math.sin(t * 6 + x * 0.05) * 4;
    ctx.fillStyle = look.scarf; ctx.beginPath();
    ctx.moveTo(-8, -84); ctx.quadraticCurveTo(-24 - flow, -78, -30 - flow, -58 + Math.sin(t * 7) * 4);
    ctx.quadraticCurveTo(-16, -64, -4, -72); ctx.closePath(); ctx.fill();
    rr(ctx, -13, -90, 27, 11, 5, look.scarf);
    px(ctx, -13, -90, 27, 4, 'rgba(255,255,255,.28)');
  }

  // ---- front arm / sword swing / staff ----
  if (look.staff) {
    ctx.strokeStyle = '#6b4a2a'; ctx.lineWidth = 5; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(24, -108); ctx.lineTo(27, 0); ctx.stroke();
    const glow = ctx.createRadialGradient(24, -112, 2, 24, -112, 26);
    glow.addColorStop(0, 'rgba(160,230,255,.95)'); glow.addColorStop(1, 'rgba(160,230,255,0)');
    ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(24, -112, 26, 0, 6.29); ctx.fill();
    circ(ctx, 24, -112, 8, '#aee9ff'); circ(ctx, 21, -115, 3, '#ffffff');
    arm(22, -58, true);
  } else if (look.sword && o.swing > 0) {
    const p = 1 - o.swing / 0.28, ang = -2.4 + p * 3.0;
    // motion-trail arc
    ctx.strokeStyle = 'rgba(255,240,190,.55)'; ctx.lineWidth = 15; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.arc(8, -58, 66, ang - 0.85, ang); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,.8)'; ctx.lineWidth = 6;
    ctx.beginPath(); ctx.arc(8, -58, 70, ang - 0.6, ang); ctx.stroke();
    const hx = 8 + Math.cos(ang) * 34, hy = -58 + Math.sin(ang) * 34;
    arm(hx, hy, true);
    ctx.save(); ctx.translate(hx, hy); ctx.rotate(ang + Math.PI / 2);
    const bg = ctx.createLinearGradient(0, -72, 0, 0);
    bg.addColorStop(0, '#ffffff'); bg.addColorStop(1, '#aebfd2');
    ctx.fillStyle = bg; ctx.beginPath();
    ctx.moveTo(-4.5, 0); ctx.lineTo(0, -76); ctx.lineTo(4.5, 0); ctx.closePath(); ctx.fill();
    px(ctx, -11, -3, 22, 5, '#c9962e'); px(ctx, -3, 2, 6, 11, '#5a3d22');
    circ(ctx, 0, 15, 4, '#ffd166');
    ctx.restore();
    for (let i = 0; i < 4; i++) {
      const a = ang + 0.15 + i * 0.22;
      circ(ctx, 8 + Math.cos(a) * 80, -58 + Math.sin(a) * 80, 2.6, 'rgba(255,240,180,.95)');
    }
  } else if (look.sword) {
    arm(side ? armSwing + 6 : 22, -44 - armSwing * 0.4, true);
    // sheathed sword at the hip
    ctx.save(); ctx.translate(15, -42); ctx.rotate(0.65);
    px(ctx, -3, 0, 6, 34, '#8a6238'); px(ctx, -8, -3, 16, 5, '#c9962e'); px(ctx, -2.5, -13, 5, 10, '#5a3d22');
    ctx.restore();
  } else {
    arm(side ? armSwing + 6 : 22, -44 - armSwing * 0.4, true);
  }

  // ---- head & face ----
  const hy = -102;
  ell(ctx, 0, hy, 19, 20, skin);
  ell(ctx, side ? 9 : 0, hy + 13, 12, 7, 'rgba(190,110,60,.22)');   // jaw shade
  if (dir !== 'up') {
    const blink = (t + x * 0.013) % 3.9 < 0.11;
    const eyes = side ? [9] : [-8, 8];
    for (const ex of eyes) {
      if (blink) px(ctx, ex - 3.5, hy - 1, 7, 2.2, '#2a1c12');
      else {
        ell(ctx, ex, hy - 1, 3.6, 5, '#2a1c12');
        circ(ctx, ex + 1.2, hy - 3, 1.5, '#ffffff');
      }
      px(ctx, ex - 4, hy - 9, 8, 2.4, 'rgba(60,36,20,.75)');        // brow
    }
    ell(ctx, side ? 15 : -14, hy + 7, 4.6, 3, 'rgba(255,140,140,.55)');  // blush
    if (!side) ell(ctx, 14, hy + 7, 4.6, 3, 'rgba(255,140,140,.55)');
    ctx.strokeStyle = '#8a4a2e'; ctx.lineWidth = 2.2; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.arc(side ? 10 : 0, hy + 6, 5, 0.35, 2.6); ctx.stroke();  // smile
    if (side) ell(ctx, 18, hy + 3, 3, 4.4, skin);                   // nose
  }

  // ---- hair / hats (layered, highlighted) ----
  const H = look.hair, HL = look.hairL || 'rgba(255,230,180,.4)';
  ctx.fillStyle = H;
  if (look.hairStyle === 'spiky') {
    ctx.beginPath();
    ctx.moveTo(-20, hy - 4);
    [[-19, -24], [-11, -14], [-7, -30], [-1, -16], [5, -31], [9, -15], [16, -26], [20, -10], [20, -2]]
      .forEach(([dx, dy]) => ctx.lineTo(dx, hy + dy));
    ctx.quadraticCurveTo(0, hy - 12, -20, hy - 4);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = HL; ctx.beginPath();
    ctx.moveTo(-12, hy - 16); ctx.lineTo(-6, hy - 27); ctx.lineTo(-2, hy - 15); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(4, hy - 17); ctx.lineTo(9, hy - 27); ctx.lineTo(13, hy - 14); ctx.closePath(); ctx.fill();
  } else if (look.hairStyle === 'bun') {
    ctx.beginPath(); ctx.arc(0, hy - 7, 20, Math.PI, 0); ctx.quadraticCurveTo(0, hy - 16, -20, hy - 7); ctx.fill();
    circ(ctx, 0, hy - 27, 10, H); circ(ctx, -3, hy - 30, 4, HL);
    px(ctx, -20, hy - 8, 5, 20, H); px(ctx, 15, hy - 8, 5, 20, H);
    circ(ctx, 0, hy - 18, 4, '#ffd166');                            // hairpin gem
  } else if (look.hairStyle === 'ponytail') {
    ctx.beginPath(); ctx.arc(0, hy - 6, 20, Math.PI, 0); ctx.quadraticCurveTo(0, hy - 15, -20, hy - 6); ctx.fill();
    const sway = Math.sin(t * 4 + x * 0.04) * 3 + (moving ? -5 : 0);
    ctx.beginPath();
    ctx.moveTo(-14, hy - 20); ctx.quadraticCurveTo(-30 + sway, hy + 6, -24 + sway, hy + 34);
    ctx.quadraticCurveTo(-13, hy + 16, -8, hy - 12); ctx.closePath(); ctx.fill();
    circ(ctx, -13, hy - 19, 5, '#ff9a3c');                          // hair tie
    px(ctx, -20, hy - 7, 5, 16, H);
  } else if (look.hairStyle === 'beard') {
    ctx.beginPath(); ctx.arc(0, hy - 8, 20, Math.PI, 0); ctx.quadraticCurveTo(0, hy - 17, -20, hy - 8); ctx.fill();
    ctx.beginPath();                                                // big friendly beard
    ctx.moveTo(-17, hy + 2); ctx.quadraticCurveTo(-15, hy + 30, 0, hy + 34);
    ctx.quadraticCurveTo(15, hy + 30, 17, hy + 2); ctx.quadraticCurveTo(0, hy + 12, -17, hy + 2);
    ctx.fill();
    ctx.fillStyle = HL; ell(ctx, -6, hy + 16, 5, 11, HL);
  } else if (look.hairStyle === 'hat') {
    px(ctx, -17, hy - 6, 6, 18, H); px(ctx, 11, hy - 6, 6, 18, H);
    ell(ctx, 0, hy - 13, 27, 7, '#e8b83c');                         // wide fisher hat
    ctx.fillStyle = '#f2cd63'; ctx.beginPath(); ctx.arc(0, hy - 13, 16, Math.PI, 0); ctx.fill();
    px(ctx, -16, hy - 16, 32, 5, '#b8432f');
  } else if (look.hairStyle === 'hood') {
    ctx.fillStyle = look.topD; ctx.beginPath();
    ctx.moveTo(-23, hy + 16); ctx.quadraticCurveTo(-25, hy - 28, 0, hy - 30);
    ctx.quadraticCurveTo(25, hy - 28, 23, hy + 16); ctx.quadraticCurveTo(12, hy + 4, 12, hy - 8);
    ctx.quadraticCurveTo(0, hy - 18, -12, hy - 8); ctx.quadraticCurveTo(-12, hy + 4, -23, hy + 16);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = look.trim; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(0, hy - 6, 17, Math.PI * 1.05, Math.PI * 1.95); ctx.stroke();
    circ(ctx, 19, hy - 22, 4, '#7ed957');                           // leaf pin
  } else {                                                          // cap (Pip)
    ctx.beginPath(); ctx.arc(0, hy - 6, 20, Math.PI, 0); ctx.quadraticCurveTo(0, hy - 15, -20, hy - 6); ctx.fill();
    ell(ctx, 0, hy - 15, 21, 8, '#b8432f');
    px(ctx, side ? 8 : -21, hy - 17, 24, 5, '#8f3122');
    circ(ctx, 0, hy - 24, 4.5, '#ffd166');
  }
  ctx.restore();
}

/* ================= the horse ================= */
/** Ember the horse, feet at (x,y), facing left/right. Gallop cycle when moving. */
export function drawHorse(ctx, x, y, horse, t) {
  const flip = horse.dir === 'left' ? -1 : 1;
  const moving = horse.moving, ph = horse.phase;
  const gallop = moving ? Math.abs(Math.sin(ph)) : 0;
  const bodyBob = moving ? -gallop * 9 : Math.sin(t * 1.8) * 1.4;
  const graze = !moving && Math.sin(t * 0.55) > 0.45;               // idle: dips head to graze
  ctx.save(); ctx.translate(x, y); ctx.scale(flip, 1);
  shadow(ctx, 0, 5, 76, 13, 0.34);
  ctx.translate(0, bodyBob);

  const coat = '#a85f33', coatD = '#84471f', coatL = '#c97e47', mane = '#4a2c16';

  // flowing tail
  const tailWave = Math.sin(ph * 1.0 + t * 3) * (moving ? 13 : 6);
  ctx.fillStyle = mane; ctx.beginPath();
  ctx.moveTo(-64, -88);
  ctx.quadraticCurveTo(-92 - (moving ? 26 : 4), -66 + tailWave, -88 - (moving ? 34 : 2), -22 + tailWave * 1.4);
  ctx.quadraticCurveTo(-72, -40, -58, -70);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(255,205,140,.25)'; ctx.beginPath();
  ctx.moveTo(-64, -86); ctx.quadraticCurveTo(-84 - (moving ? 22 : 2), -60 + tailWave, -82 - (moving ? 28 : 0), -30 + tailWave);
  ctx.quadraticCurveTo(-70, -48, -60, -72); ctx.closePath(); ctx.fill();

  // legs (gallop: front pair / back pair in opposition)
  const leg = (lx, phase, front) => {
    const swing = moving ? Math.sin(ph + phase) * 30 : 0;
    const lift = moving ? Math.max(0, Math.cos(ph + phase)) * 17 : 0;
    ctx.strokeStyle = front ? coat : coatD; ctx.lineWidth = 13; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(lx, -56);
    ctx.quadraticCurveTo(lx + swing * 0.45, -30 - lift * 0.5, lx + swing, -6 - lift);
    ctx.stroke();
    px(ctx, lx + swing - 7, -11 - lift, 16, 9, '#3a2818');          // hoof
    px(ctx, lx + swing - 7, -11 - lift, 16, 3, '#5e4630');
    if (!front) px(ctx, lx + swing - 6, -26 - lift, 12, 15, '#f2e4ce');  // white sock
  };
  leg(-48, Math.PI, false); leg(46, 0.5, false);
  leg(-38, Math.PI + 0.55, true); leg(56, 0, true);

  // body with warm gradient + belly shade + dapple highlights
  const bg = ctx.createLinearGradient(0, -108, 0, -44);
  bg.addColorStop(0, coatL); bg.addColorStop(0.55, coat); bg.addColorStop(1, coatD);
  ctx.fillStyle = bg; ctx.beginPath();
  ctx.ellipse(0, -74, 72, 35, 0, 0, 6.29); ctx.fill();
  ctx.strokeStyle = 'rgba(60,32,12,.35)'; ctx.lineWidth = 2.5; ctx.stroke();
  ell(ctx, -6, -52, 52, 15, 'rgba(255,220,180,.28)');
  ell(ctx, -34, -90, 20, 9, 'rgba(255,230,190,.4)');
  circ(ctx, 30, -84, 7, 'rgba(255,230,190,.3)'); circ(ctx, -52, -72, 6, 'rgba(255,230,190,.25)');

  // saddle blanket + saddle + girth strap
  rr(ctx, -30, -104, 62, 40, 9, '#b8432f');
  rr(ctx, -30, -104, 62, 10, 9, '#e8b83c');
  px(ctx, -30, -72, 62, 5, '#ffd166');
  for (let i = 0; i < 6; i++) px(ctx, -26 + i * 11, -66, 4, 8, '#ffd166');   // fringe
  rr(ctx, -22, -116, 46, 17, 8, '#6b4425');
  rr(ctx, -22, -116, 46, 7, 8, '#8a5f36');
  circ(ctx, 20, -112, 6, '#c9962e');                                // pommel
  px(ctx, -4, -100, 9, 52, '#4a2f1a');                              // girth

  // neck + head (dips when grazing)
  const headDrop = graze ? 44 : 0, headFwd = graze ? 16 : 0;
  ctx.fillStyle = coat; ctx.beginPath();
  ctx.moveTo(38, -98); ctx.quadraticCurveTo(66, -122 + headDrop * 0.4, 82 + headFwd, -104 + headDrop);
  ctx.lineTo(66 + headFwd, -70 + headDrop); ctx.quadraticCurveTo(52, -66, 44, -58);
  ctx.closePath(); ctx.fill();
  // mane along the neck, streaming when galloping
  ctx.fillStyle = mane; ctx.beginPath();
  const stream = moving ? 22 : 4;
  ctx.moveTo(34, -106);
  ctx.quadraticCurveTo(52 - stream, -96 + headDrop * 0.3, 40 - stream, -62 + headDrop * 0.5);
  ctx.quadraticCurveTo(56, -84 + headDrop * 0.4, 66, -112 + headDrop * 0.5);
  ctx.quadraticCurveTo(50, -122, 34, -106);
  ctx.closePath(); ctx.fill();

  ctx.save(); ctx.translate(84 + headFwd, -102 + headDrop); ctx.rotate(graze ? 0.55 : 0.12);
  const hg = ctx.createLinearGradient(0, -24, 0, 26);
  hg.addColorStop(0, coatL); hg.addColorStop(1, coatD);
  ctx.fillStyle = hg; ctx.beginPath();
  ctx.moveTo(-16, -22); ctx.quadraticCurveTo(14, -26, 30, -8);
  ctx.quadraticCurveTo(42, 4, 38, 16); ctx.quadraticCurveTo(20, 27, -2, 22);
  ctx.quadraticCurveTo(-18, 12, -16, -22); ctx.closePath(); ctx.fill();
  ell(ctx, 30, 12, 13, 10, '#c98a5e');                              // muzzle
  circ(ctx, 36, 10, 3.4, '#4a2c16');                                // nostril
  ell(ctx, 8, -22, 12, 7, '#f7ecd8');                               // blaze
  // ears
  ctx.fillStyle = coatD;
  ctx.beginPath(); ctx.moveTo(-14, -20); ctx.lineTo(-18, -40); ctx.lineTo(-4, -26); ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.moveTo(0, -24); ctx.lineTo(1, -44); ctx.lineTo(11, -27); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#e8a8a0';
  ctx.beginPath(); ctx.moveTo(-13, -23); ctx.lineTo(-15, -35); ctx.lineTo(-7, -26); ctx.closePath(); ctx.fill();
  // eye with lashes + bridle
  ell(ctx, 6, -8, 5, 6.5, '#2a1a0e'); circ(ctx, 8, -11, 2, '#ffffff');
  ctx.strokeStyle = '#2a1a0e'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(1, -14); ctx.lineTo(-3, -18); ctx.moveTo(6, -15); ctx.lineTo(4, -20); ctx.stroke();
  ctx.strokeStyle = '#7a2e22'; ctx.lineWidth = 5;
  ctx.beginPath(); ctx.moveTo(-12, -16); ctx.quadraticCurveTo(16, -2, 34, 6); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(20, -14); ctx.lineTo(24, 16); ctx.stroke();
  circ(ctx, 22, 2, 4.5, '#ffd166');
  ctx.restore();
  ctx.restore();
}

/* ================= slimes ================= */
export function drawSlime(ctx, s, t, heroX, heroY) {
  const hop = Math.abs(Math.sin(s.hop));
  const squash = 1 + Math.sin(s.hop) * 0.17, w = 58 * squash, h = 46 / Math.sqrt(squash);
  const lift = hop * 15, y = s.y - lift;
  shadow(ctx, s.x, s.y + 5, w * 0.5 * (1 - hop * 0.28), 7, 0.3 - hop * 0.1);
  const body = s.flash > 0 ? '#ffffff' : s.body, dark = s.flash > 0 ? '#e8ffe2' : s.dark;
  const g = ctx.createRadialGradient(s.x - w * 0.26, y - h * 0.82, 6, s.x, y - h * 0.4, w * 0.78);
  g.addColorStop(0, s.flash > 0 ? '#ffffff' : s.light);
  g.addColorStop(0.55, body); g.addColorStop(1, dark);
  ctx.fillStyle = g; ctx.beginPath();
  ctx.ellipse(s.x, y - h / 2, w / 2, h / 2, 0, Math.PI, 0);
  ctx.quadraticCurveTo(s.x + w / 2, y + 4, s.x + w * 0.3, y + 4);
  ctx.lineTo(s.x - w * 0.3, y + 4);
  ctx.quadraticCurveTo(s.x - w / 2, y + 4, s.x - w / 2, y - h / 2);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(20,60,26,.45)'; ctx.lineWidth = 2.5; ctx.stroke();
  ell(ctx, s.x - w * 0.25, y - h * 0.78, 10, 5.5, 'rgba(255,255,255,.8)');
  circ(ctx, s.x + w * 0.2, y - h * 0.62, 3.4, 'rgba(255,255,255,.55)');
  if (s.kind === 'violet') {                                        // crystal shard crown
    ctx.fillStyle = '#e3ccff'; ctx.beginPath();
    ctx.moveTo(s.x - 9, y - h + 4); ctx.lineTo(s.x - 3, y - h - 15); ctx.lineTo(s.x + 2, y - h + 3);
    ctx.lineTo(s.x + 8, y - h - 11); ctx.lineTo(s.x + 12, y - h + 5); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(122,79,184,.6)'; ctx.lineWidth = 1.6; ctx.stroke();
  } else {                                                          // leaf sprout
    ctx.strokeStyle = '#2e7d32'; ctx.lineWidth = 3.5; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(s.x, y - h + 2);
    ctx.quadraticCurveTo(s.x + 2, y - h - 9, s.x + 8, y - h - 13); ctx.stroke();
    ell(ctx, s.x + 15, y - h - 15, 9, 5, '#7ed957');
    ell(ctx, s.x - 4, y - h - 13, 8, 4.5, '#57c94e');
  }
  const lx = clamp((heroX - s.x) / 40, -3.5, 3.5), ly = clamp((heroY - s.y) / 64, -2, 2.5);
  for (const ex of [-14, 8]) {
    ell(ctx, s.x + ex + 3, y - h * 0.52, 5.4, 7.6, '#17301a');
    circ(ctx, s.x + ex + 3 + lx * 0.5, y - h * 0.52 - 2.4 + ly, 2.1, '#ffffff');
  }
  ell(ctx, s.x - 22, y - h * 0.35, 5.5, 3.2, 'rgba(255,150,150,.65)');
  ell(ctx, s.x + 22, y - h * 0.35, 5.5, 3.2, 'rgba(255,150,150,.65)');
  if (hop > 0.55) { ell(ctx, s.x, y - h * 0.29, 5.5, 5, '#17301a'); ell(ctx, s.x, y - h * 0.25, 3.2, 2.2, '#ff8fb2'); }
  else {
    ctx.strokeStyle = '#17301a'; ctx.lineWidth = 2.6; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.arc(s.x, y - h * 0.38, 6.5, 0.25, 2.9); ctx.stroke();
  }
  if (s.hp < s.maxHp) {
    rr(ctx, s.x - 26, y - h - 34, 52, 9, 4.5, 'rgba(10,20,12,.68)');
    rr(ctx, s.x - 24, y - h - 32, 48 * clamp(s.hp / s.maxHp, 0, 1), 5, 2.5, '#7ed957');
  }
}

/* ================= the Stone Golem boss ================= */
/** Massive golem, feet at (x,y). mode: dormant | chase | windup | slam | recover */
export function drawBoss(ctx, x, y, boss, t) {
  const mode = boss ? boss.mode : 'dormant';
  const flash = boss && boss.flash > 0;
  const kneel = mode === 'recover' ? 34 : 0;
  const raise = mode === 'windup' ? 1 : mode === 'slam' ? -0.4 : 0;
  const stepBob = mode === 'chase' ? Math.abs(Math.sin(boss.stepPhase)) * 7 : 0;
  const breathe = mode === 'dormant' ? 0 : Math.sin(t * 2.2) * 2.5;
  const stone = flash ? '#ffffff' : '#8d84a0', stoneD = flash ? '#e8e2f2' : '#655c7a',
        stoneL = flash ? '#ffffff' : '#b3a9c6';
  ctx.save(); ctx.translate(x, y);
  shadow(ctx, 6, 8, 104, 20, 0.4);
  ctx.translate(0, -stepBob + kneel * 0.4);

  const rock = (cx, cy, w, h, c) => {
    ctx.fillStyle = c; ctx.beginPath();
    ctx.moveTo(cx - w / 2, cy + h / 2); ctx.lineTo(cx - w / 2 + 6, cy - h / 2 + 8);
    ctx.lineTo(cx - w * 0.18, cy - h / 2); ctx.lineTo(cx + w * 0.3, cy - h / 2 + 5);
    ctx.lineTo(cx + w / 2, cy - h * 0.1); ctx.lineTo(cx + w / 2 - 8, cy + h / 2);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(38,30,54,.55)'; ctx.lineWidth = 3; ctx.stroke();
  };

  // legs (pillar-like, mossy feet)
  rock(-42, -34 + kneel * 0.2, 52, 72 - kneel * 0.5, stoneD);
  rock(42, -34 + kneel * 0.2, 52, 72 - kneel * 0.5, stone);
  ell(ctx, -42, -4, 30, 9, '#4a7a44'); ell(ctx, 44, -4, 28, 9, '#55854c');

  // arms — huge fists; raised high during the slam windup (the telegraph!)
  const armDraw = (sideSign, phase) => {
    const sx = sideSign * 78, sy = -168 + breathe;
    const fistX = sideSign * (104 + raise * 26), fistY = -66 - raise * 148 + Math.sin(t * 2 + phase) * 4;
    ctx.strokeStyle = stoneD; ctx.lineWidth = 40; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(sx, sy);
    ctx.quadraticCurveTo(sideSign * 118, (sy + fistY) / 2, fistX, fistY); ctx.stroke();
    ctx.strokeStyle = stone; ctx.lineWidth = 30;
    ctx.beginPath(); ctx.moveTo(sx, sy - 4);
    ctx.quadraticCurveTo(sideSign * 112, (sy + fistY) / 2 - 4, fistX, fistY - 4); ctx.stroke();
    rock(fistX, fistY, 62, 56, stone);                              // fist boulder
    px(ctx, fistX - 22, fistY - 18, 13, 22, stoneL);
    px(ctx, fistX - 4, fistY - 22, 13, 26, stoneL);
    px(ctx, fistX + 14, fistY - 17, 12, 21, stoneL);
    ell(ctx, fistX - 12, fistY - 30, 16, 7, '#55854c');             // moss knuckles
  };
  armDraw(-1, 0); armDraw(1, 2.4);

  // torso: cracked stone slab with glowing crystal core
  rock(0, -128 + breathe, 148, 128, stone);
  rock(-38, -158 + breathe, 66, 54, stoneL);
  ctx.strokeStyle = 'rgba(38,30,54,.5)'; ctx.lineWidth = 2.6;
  ctx.beginPath();                                                  // cracks
  ctx.moveTo(-58, -178 + breathe); ctx.lineTo(-38, -148 + breathe); ctx.lineTo(-50, -118 + breathe);
  ctx.moveTo(56, -96 + breathe); ctx.lineTo(38, -122 + breathe); ctx.lineTo(52, -150 + breathe);
  ctx.stroke();
  ell(ctx, -52, -186 + breathe, 26, 10, '#4a7a44');                 // moss shoulder
  ell(ctx, 48, -80 + breathe, 20, 8, '#55854c');
  const corePulse = mode === 'dormant' ? 0.35 : 0.75 + Math.sin(t * 5) * 0.25 + (mode === 'recover' ? 0.35 : 0);
  const cg = ctx.createRadialGradient(0, -128 + breathe, 4, 0, -128 + breathe, 58);
  cg.addColorStop(0, 'rgba(255,150,200,' + corePulse + ')');
  cg.addColorStop(1, 'rgba(255,110,170,0)');
  ctx.fillStyle = cg; ctx.beginPath(); ctx.arc(0, -128 + breathe, 58, 0, 6.29); ctx.fill();
  ctx.fillStyle = flash ? '#ffffff' : '#ff6eaa'; ctx.beginPath();  // core crystal
  ctx.moveTo(0, -162 + breathe); ctx.lineTo(24, -128 + breathe);
  ctx.lineTo(0, -94 + breathe); ctx.lineTo(-24, -128 + breathe);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = '#a83a68'; ctx.lineWidth = 3; ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,.85)'; ctx.beginPath();
  ctx.moveTo(0, -156 + breathe); ctx.lineTo(11, -128 + breathe); ctx.lineTo(0, -128 + breathe);
  ctx.closePath(); ctx.fill();

  // head: heavy brow, glowing eyes (dark when dormant), crystal crown shard
  rock(0, -216 + breathe, 84, 62, stone);
  px(ctx, -42, -240 + breathe, 84, 15, stoneD);                     // brow slab
  const eyeGlow = mode === 'dormant' ? '#4a4258' : (mode === 'windup' ? '#ff4a3c' : '#ffb35c');
  for (const ex of [-19, 19]) {
    if (mode !== 'dormant') {
      const eg = ctx.createRadialGradient(ex, -214 + breathe, 1, ex, -214 + breathe, 17);
      eg.addColorStop(0, eyeGlow); eg.addColorStop(1, 'rgba(255,120,60,0)');
      ctx.fillStyle = eg; ctx.beginPath(); ctx.arc(ex, -214 + breathe, 17, 0, 6.29); ctx.fill();
    }
    ell(ctx, ex, -214 + breathe, 8, 6, eyeGlow);
  }
  px(ctx, -17, -192 + breathe, 34, 6, 'rgba(38,30,54,.75)');        // grim mouth
  for (let i = 0; i < 4; i++) px(ctx, -14 + i * 9, -192 + breathe, 5, 9, stoneL);  // teeth
  ctx.fillStyle = '#cf9ae8'; ctx.beginPath();                       // crown crystal
  ctx.moveTo(-8, -246 + breathe); ctx.lineTo(0, -282 + breathe); ctx.lineTo(10, -246 + breathe);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = '#7a4fb8'; ctx.lineWidth = 2; ctx.stroke();
  ell(ctx, -30, -244 + breathe, 17, 7, '#4a7a44');
  ctx.restore();
}
