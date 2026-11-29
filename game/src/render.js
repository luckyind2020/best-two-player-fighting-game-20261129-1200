// The renderer: everything the eye sees, drawn on one canvas. The stage (a neon dojo
// rooftop at dusk), the two fighters (procedural vector figures with distinct bodies
// and poses, never sprites), the HUD (health, timer, round pips, meter), the particles,
// the projectiles and the banners. It never touches game state: it reads the match
// and paints it, so a screenshot is exactly what a player sees.

import { FIELD, FONT, FONT_DISPLAY, MAX_HEALTH, MAX_METER, PALETTE, SPECIAL_COST } from './config.js';
import { PHASE_FIGHT, PHASE_INTRO, PHASE_KO, PHASE_MATCH_END, PHASE_ROUND_END } from './match.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_FIGHT = 'fight';
export const SCREEN_PAUSE = 'pause';
export const SCREEN_HELP = 'help';

const W = FIELD.width;
const H = FIELD.height;
const GROUND = FIELD.groundY;

/** Round a rectangle path. */
function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function text(ctx, str, x, y, size, color, font, align, outline) {
  ctx.font = `${size}px ${font}`;
  ctx.textAlign = align || 'center';
  ctx.textBaseline = 'middle';
  if (outline) {
    ctx.lineWidth = Math.max(3, size / 8);
    ctx.strokeStyle = outline;
    ctx.lineJoin = 'round';
    ctx.strokeText(str, x, y);
  }
  ctx.fillStyle = color;
  ctx.fillText(str, x, y);
}

/** The neon dojo rooftop: dusk sky, moon, mountains, pagoda roofs, torches, floor. */
export function drawStage(ctx, time) {
  const sky = ctx.createLinearGradient(0, 0, 0, GROUND);
  sky.addColorStop(0, PALETTE.skyTop);
  sky.addColorStop(0.55, PALETTE.skyMid);
  sky.addColorStop(1, PALETTE.skyLow);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, GROUND + 4);

  // Moon with a halo, low over the rooftops and clear of the HUD.
  ctx.save();
  ctx.globalAlpha = 0.25;
  ctx.fillStyle = PALETTE.moon;
  ctx.beginPath();
  ctx.arc(1062, 212, 78, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;
  ctx.beginPath();
  ctx.arc(1062, 212, 52, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = PALETTE.skyMid;
  ctx.beginPath();
  ctx.arc(1046, 200, 9, 0, Math.PI * 2);
  ctx.arc(1078, 224, 12, 0, Math.PI * 2);
  ctx.arc(1070, 192, 6, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Far mountains, then nearer ones, then the pagoda roofline.
  ctx.fillStyle = PALETTE.mountainFar;
  ctx.beginPath();
  ctx.moveTo(0, 470);
  ctx.lineTo(180, 330);
  ctx.lineTo(360, 470);
  ctx.lineTo(560, 350);
  ctx.lineTo(760, 470);
  ctx.lineTo(960, 360);
  ctx.lineTo(1180, 470);
  ctx.lineTo(1280, 420);
  ctx.lineTo(1280, GROUND);
  ctx.lineTo(0, GROUND);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = PALETTE.mountainNear;
  ctx.beginPath();
  ctx.moveTo(0, 520);
  ctx.lineTo(240, 420);
  ctx.lineTo(480, 520);
  ctx.lineTo(720, 430);
  ctx.lineTo(980, 520);
  ctx.lineTo(1280, 440);
  ctx.lineTo(1280, GROUND);
  ctx.lineTo(0, GROUND);
  ctx.closePath();
  ctx.fill();

  // Pagoda roofs left and right, dark against the dusk.
  drawRoof(ctx, 60, 500, 300);
  drawRoof(ctx, 920, 500, 300);

  // Torches on posts at both ends, flames flickering with the time.
  drawTorch(ctx, 150, GROUND, time, 0);
  drawTorch(ctx, 1130, GROUND, time, 1.7);

  // Wooden floor with plank lines and a warm glow strip along the front edge.
  ctx.fillStyle = PALETTE.floor;
  ctx.fillRect(0, GROUND, W, H - GROUND);
  ctx.strokeStyle = PALETTE.floorLine;
  ctx.lineWidth = 2;
  for (let x = 0; x < W; x += 86) {
    ctx.beginPath();
    ctx.moveTo(x, GROUND);
    ctx.lineTo(x - 24, H);
    ctx.stroke();
  }
  ctx.strokeStyle = PALETTE.floorGlow;
  ctx.globalAlpha = 0.55;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(0, GROUND + 2);
  ctx.lineTo(W, GROUND + 2);
  ctx.stroke();
  ctx.globalAlpha = 1;
}

function drawRoof(ctx, x, y, w) {
  ctx.fillStyle = PALETTE.dojoRoof;
  ctx.beginPath();
  ctx.moveTo(x - 14, y);
  ctx.quadraticCurveTo(x + w / 2, y - 46, x + w + 14, y);
  ctx.lineTo(x + w - 8, y + 10);
  ctx.lineTo(x + 8, y + 10);
  ctx.closePath();
  ctx.fill();
  ctx.fillRect(x + 18, y + 10, w - 36, 26);
  ctx.beginPath();
  ctx.moveTo(x + w / 2 - 52, y - 40);
  ctx.lineTo(x + w / 2, y - 78);
  ctx.lineTo(x + w / 2 + 52, y - 40);
  ctx.closePath();
  ctx.fill();
}

function drawTorch(ctx, x, ground, time, phase) {
  ctx.strokeStyle = '#2a1a10';
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.moveTo(x, ground);
  ctx.lineTo(x, ground - 92);
  ctx.stroke();
  const flick = Math.sin(time * 9 + phase) * 3 + Math.sin(time * 23 + phase * 2) * 1.5;
  const flame = ctx.createRadialGradient(x, ground - 108, 2, x, ground - 108, 26);
  flame.addColorStop(0, '#fff3b0');
  flame.addColorStop(0.5, PALETTE.torch);
  flame.addColorStop(1, 'rgba(255,90,40,0)');
  ctx.fillStyle = flame;
  ctx.beginPath();
  ctx.ellipse(x + flick, ground - 108, 13, 22, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,179,71,0.18)';
  ctx.beginPath();
  ctx.ellipse(x, ground + 2, 70, 10, 0, 0, Math.PI * 2);
  ctx.fill();
}

/** The sparks, dust and trails the match leaves behind. Sparks draw as streaks along
 * their flight, so a hit reads at a glance; dust stays soft dots. */
export function drawParticles(ctx, particles) {
  for (const p of particles) {
    const a = Math.max(0, p.life / p.maxLife);
    ctx.globalAlpha = a;
    if (p.core) {
      const g = ctx.createRadialGradient(p.x, GROUND + p.y, 1, p.x, GROUND + p.y, p.size);
      g.addColorStop(0, '#ffffff');
      g.addColorStop(0.5, p.color);
      g.addColorStop(1, 'rgba(255,224,102,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(p.x, GROUND + p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
    } else if (p.streak) {
      ctx.strokeStyle = p.color;
      ctx.lineWidth = p.size * 0.8;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(p.x, GROUND + p.y);
      ctx.lineTo(p.x - p.vx * 0.035, GROUND + p.y - p.vy * 0.035);
      ctx.stroke();
    } else {
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, GROUND + p.y, p.size * (0.5 + a * 0.5), 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.globalAlpha = 1;
}

/** Energy projectiles: a glowing orb with a short trail. */
export function drawProjectiles(ctx, projectiles, time) {
  for (const p of projectiles) {
    const y = GROUND + p.y;
    ctx.save();
    ctx.globalAlpha = 0.3;
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x - p.vx * 0.03, y, p.radius * 1.7, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
    const g = ctx.createRadialGradient(p.x, y, 1, p.x, y, p.radius);
    g.addColorStop(0, '#ffffff');
    g.addColorStop(0.45, p.color);
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(p.x, y, p.radius * (1 + Math.sin(time * 18) * 0.08), 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

/* ---- fighters: procedural poses, one body, two silhouettes ---- */

function limb(ctx, x1, y1, x2, y2, w, color) {
  ctx.strokeStyle = color;
  ctx.lineWidth = w;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
}

/**
 * Joint positions for a fighter, in local space: +x is the direction the fighter
 * faces, +y is down, (0,0) is the feet. Returns hip, shoulder, head, both hands and
 * both feet, plus the torso lean. Every state poses the same joints differently, so
 * Reka and Doru share the skeleton and keep their own bodies.
 */
export function poseFor(f, time) {
  const H = f.def.height;
  const bulky = f.def.id === 'doru';
  const bob = Math.sin(time * 2.4 + f.index * 2.1) * 2.5;
  const pose = {
    hip: { x: 0, y: -H * 0.52 + bob * 0.4 },
    shoulder: { x: 0, y: -H * 0.84 + bob * 0.4 },
    head: { x: 5, y: -H * 0.94 + bob * 0.4 },
    handF: { x: 26, y: -H * 0.68 },
    handB: { x: -14, y: -H * 0.62 },
    footF: { x: 16, y: 0 },
    footB: { x: -16, y: 0 },
    lean: 0,
  };

  if (f.state === 'walk') {
    const s = Math.sin(f.walkT * 11);
    pose.footF = { x: 14 + s * 16, y: -Math.max(0, s) * 8 };
    pose.footB = { x: -14 - s * 16, y: -Math.max(0, -s) * 8 };
    pose.handF = { x: 24, y: -H * 0.66 - s * 4 };
    pose.handB = { x: -12, y: -H * 0.6 + s * 4 };
    pose.lean = 4;
  } else if (f.state === 'crouch') {
    pose.hip = { x: -2, y: -H * 0.34 };
    pose.shoulder = { x: 4, y: -H * 0.6 };
    pose.head = { x: 10, y: -H * 0.7 };
    pose.footF = { x: 22, y: 0 };
    pose.footB = { x: -20, y: 0 };
    pose.handF = { x: 24, y: -H * 0.44 };
    pose.handB = { x: -10, y: -H * 0.4 };
    pose.lean = 8;
  } else if (f.state === 'jump') {
    pose.hip = { x: 0, y: -H * 0.5 };
    pose.shoulder = { x: -2, y: -H * 0.82 };
    pose.head = { x: 2, y: -H * 0.92 };
    pose.footF = { x: 18, y: -H * 0.2 };
    pose.footB = { x: -14, y: -H * 0.26 };
    pose.handF = { x: 26, y: -H * 0.78 };
    pose.handB = { x: -18, y: -H * 0.72 };
  } else if (f.state === 'block' || f.state === 'blockstun') {
    pose.handF = { x: 30, y: -H * 0.72 };
    pose.handB = { x: 28, y: -H * 0.58 };
    pose.lean = -3;
  } else if (f.state === 'hit') {
    pose.lean = -14;
    pose.head = { x: -8, y: -H * 0.96 };
    pose.handF = { x: 8, y: -H * 0.72 };
    pose.handB = { x: -24, y: -H * 0.66 };
  } else if (f.state === 'down' || f.state === 'ko') {
    pose.hip = { x: -H * 0.2, y: -H * 0.12 };
    pose.shoulder = { x: -H * 0.42, y: -H * 0.16 };
    pose.head = { x: -H * 0.52, y: -H * 0.2 };
    pose.handF = { x: -H * 0.3, y: -H * 0.28 };
    pose.handB = { x: -H * 0.36, y: -H * 0.06 };
    pose.footF = { x: H * 0.28, y: -H * 0.08 };
    pose.footB = { x: H * 0.2, y: -H * 0.02 };
    pose.lean = 0;
  } else if (f.state === 'win') {
    const wave = Math.sin(time * 5) * 8;
    pose.handF = { x: 14, y: -H * 1.08 + wave };
    pose.handB = { x: -16, y: -H * 0.6 };
    pose.head = { x: 6, y: -H * 0.96 };
    pose.lean = 3;
  }

  // An attack in progress re-poses one limb along its frames: extend on startup,
  // hold through the active frames, pull back in recovery.
  if (f.attack) {
    const move = f.attack.move;
    const total = move.startup + move.active + move.recovery;
    const p = Math.min(1, f.attack.t / total);
    const ext = p < move.startup / total
      ? p / (move.startup / total)
      : p < (move.startup + move.active) / total
        ? 1
        : 1 - (p - (move.startup + move.active) / total) / (move.recovery / total);
    if (f.attack.name === 'jab') {
      pose.handF = { x: 26 + ext * 52, y: -H * 0.72 };
      pose.handB = { x: -14, y: -H * 0.6 };
      pose.lean = 3 + ext * 5;
    } else if (f.attack.name === 'heavy') {
      pose.handB = { x: -20 + ext * 96, y: -H * 0.74 - ext * 6 };
      pose.handF = { x: 22, y: -H * 0.6 };
      pose.lean = 2 + ext * 10;
    } else if (f.attack.name === 'sweep') {
      pose.hip = { x: -2, y: -H * 0.34 };
      pose.shoulder = { x: 6, y: -H * 0.6 };
      pose.head = { x: 12, y: -H * 0.7 };
      pose.footF = { x: 20 + ext * 62, y: -H * 0.06 };
      pose.footB = { x: -20, y: 0 };
      pose.handF = { x: 20, y: -H * 0.42 };
      pose.lean = 10;
    } else if (f.attack.name === 'jumpAttack') {
      pose.footF = { x: 18 + ext * 44, y: -H * 0.2 - ext * 8 };
      pose.handF = { x: 26, y: -H * 0.8 };
      pose.handB = { x: -20, y: -H * 0.7 };
    } else if (f.attack.name === 'special') {
      pose.handF = { x: 20 + ext * 34, y: -H * 0.68 };
      pose.handB = { x: 18 + ext * 34, y: -H * 0.6 };
      pose.lean = 2 + ext * 7;
    }
  }

  // A taunt waves the front hand; a win waves it too.
  if (f.tauntT > 0) {
    pose.handF = { x: 20, y: -H * 0.95 + Math.sin(time * 10) * 10 };
  }
  return { ...pose, bulky };
}

/** One fighter, drawn from its pose: shadow, limbs, torso, head, and its colours. */
export function drawFighter(ctx, f, time) {
  const H = f.def.height;
  const baseX = f.x;
  const baseY = GROUND - f.y;
  const fx = f.facing;
  const pose = poseFor(f, time);
  const flash = f.flash > 0;

  // Soft shadow on the floor, shrinking as the fighter rises.
  ctx.save();
  ctx.globalAlpha = Math.max(0.12, 0.35 - f.y / 600);
  ctx.fillStyle = '#000000';
  ctx.beginPath();
  ctx.ellipse(baseX, GROUND + 6, 46 - Math.min(20, f.y / 20), 8, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  ctx.save();
  ctx.translate(baseX, baseY);
  ctx.scale(fx, 1);
  const main = flash ? '#ffffff' : f.def.color;
  const dark = flash ? '#ffffff' : f.def.dark;
  const accent = flash ? '#ffffff' : f.def.accent;
  const skin = flash ? '#ffffff' : '#e8b98a';

  // Legs: back leg darker, front leg in the fighter's colour.
  limb(ctx, pose.hip.x, pose.hip.y, pose.footB.x, pose.footB.y, pose.bulky ? 15 : 11, dark);
  limb(ctx, pose.hip.x, pose.hip.y, pose.footF.x, pose.footF.y, pose.bulky ? 16 : 12, main);
  // Torso: a tapered gi, wide for Doru, slim for Reka, with a sash.
  ctx.strokeStyle = main;
  ctx.lineWidth = pose.bulky ? 34 : 24;
  ctx.beginPath();
  ctx.moveTo(pose.hip.x, pose.hip.y);
  ctx.lineTo(pose.shoulder.x + pose.lean * 0.4, pose.shoulder.y);
  ctx.stroke();
  ctx.strokeStyle = accent;
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(pose.hip.x - (pose.bulky ? 15 : 10), pose.hip.y - 4);
  ctx.lineTo(pose.hip.x + (pose.bulky ? 15 : 10), pose.hip.y - 4);
  ctx.stroke();
  // Arms: back arm darker, front arm bright, fists as circles.
  limb(ctx, pose.shoulder.x, pose.shoulder.y, pose.handB.x, pose.handB.y, 10, dark);
  limb(ctx, pose.shoulder.x, pose.shoulder.y, pose.handF.x, pose.handF.y, 11, main);
  ctx.fillStyle = skin;
  ctx.beginPath();
  ctx.arc(pose.handF.x, pose.handF.y, 8, 0, Math.PI * 2);
  ctx.arc(pose.handB.x, pose.handB.y, 7, 0, Math.PI * 2);
  ctx.fill();
  // Head: Reka wears a knotted headband with trailing tails; Doru a topknot and a
  // broad jaw. Both get a simple determined eye.
  ctx.fillStyle = skin;
  ctx.beginPath();
  ctx.arc(pose.head.x, pose.head.y, pose.bulky ? 15 : 13, 0, Math.PI * 2);
  ctx.fill();
  if (f.def.id === 'reka') {
    ctx.fillStyle = accent;
    ctx.fillRect(pose.head.x - 13, pose.head.y - 9, 27, 5);
    const wave = Math.sin(time * 6 + f.index) * 4;
    ctx.strokeStyle = accent;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(pose.head.x - 12, pose.head.y - 6);
    ctx.quadraticCurveTo(pose.head.x - 26, pose.head.y + 2 + wave, pose.head.x - 32, pose.head.y + 10 + wave);
    ctx.stroke();
    ctx.fillStyle = '#2a1608';
    ctx.beginPath();
    ctx.arc(pose.head.x - 9, pose.head.y - 12, 12, Math.PI, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.fillStyle = '#1d2733';
    ctx.beginPath();
    ctx.arc(pose.head.x, pose.head.y - 6, 13, Math.PI, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(pose.head.x - 2, pose.head.y - 20, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = accent;
    ctx.fillRect(pose.head.x - 15, pose.head.y + 8, 30, 4);
  }
  ctx.fillStyle = '#1a1026';
  if (f.state === 'ko' || f.state === 'down') {
    ctx.font = 'bold 11px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('x', pose.head.x + 4, pose.head.y - 1);
  } else {
    ctx.beginPath();
    ctx.arc(pose.head.x + 6, pose.head.y - 2, 2.2, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // A full meter glows under the fighter: their special is ready.
  if (f.meter >= SPECIAL_COST && f.state !== 'ko') {
    const pulse = 0.5 + Math.sin(time * 6) * 0.3;
    ctx.save();
    ctx.globalAlpha = pulse;
    ctx.strokeStyle = f.def.accent;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(baseX, GROUND + 14, 40, 7, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
}

/* ---- HUD: health, timer, pips, meter ---- */

function healthBar(ctx, x, y, w, h, frac, flip, color) {
  ctx.save();
  ctx.fillStyle = PALETTE.healthBack;
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.lineWidth = 3;
  rr(ctx, x, y, w, h, 6);
  ctx.fill();
  ctx.stroke();
  const fw = Math.max(0, Math.min(1, frac)) * (w - 6);
  const grad = ctx.createLinearGradient(x, y, x + w, y);
  grad.addColorStop(0, '#ffd23c');
  grad.addColorStop(0.6, '#ff9a3c');
  grad.addColorStop(1, '#ff4d4d');
  ctx.fillStyle = frac < 0.25 ? PALETTE.healthLow : grad;
  if (fw > 0) {
    rr(ctx, flip ? x + w - 3 - fw : x + 3, y + 3, fw, h - 6, 4);
    ctx.fill();
  }
  ctx.restore();
}

function meterBar(ctx, x, y, w, h, frac, flip, ready, time) {
  ctx.save();
  ctx.fillStyle = PALETTE.meterBack;
  rr(ctx, x, y, w, h, 4);
  ctx.fill();
  const fw = Math.max(0, Math.min(1, frac)) * (w - 4);
  if (fw > 0) {
    ctx.fillStyle = PALETTE.meter;
    if (ready) ctx.globalAlpha = 0.7 + Math.sin(time * 6) * 0.3;
    rr(ctx, flip ? x + w - 2 - fw : x + 2, y + 2, fw, h - 4, 3);
    ctx.fill();
    ctx.globalAlpha = 1;
  }
  ctx.restore();
}

function roundPips(ctx, cx, y, wins, color) {
  for (let i = 0; i < 2; i += 1) {
    ctx.beginPath();
    ctx.arc(cx + (i - 0.5) * 26, y, 8, 0, Math.PI * 2);
    ctx.fillStyle = i < wins ? color : 'rgba(255,255,255,0.18)';
    ctx.fill();
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.lineWidth = 2;
    ctx.stroke();
  }
}

export function drawHUD(ctx, match, time) {
  const [a, b] = match.fighters;
  ctx.save();
  // Health bars with names and round pips, big enough to read at a glance.
  text(ctx, a.def.name, 44, 26, 26, a.def.color, FONT_DISPLAY, 'left', '#140d24');
  text(ctx, b.def.name, W - 44, 26, 26, b.def.color, FONT_DISPLAY, 'right', '#140d24');
  healthBar(ctx, 40, 44, 500, 26, a.hp / MAX_HEALTH, false, a.def.color);
  healthBar(ctx, W - 540, 44, 500, 26, b.hp / MAX_HEALTH, true, b.def.color);
  roundPips(ctx, 290, 88, a.wins, a.def.color);
  roundPips(ctx, W - 290, 88, b.wins, b.def.color);
  // Timer in the middle.
  ctx.fillStyle = PALETTE.panel;
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(W / 2, 58, 34, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  const low = match.timer <= 10 && match.phase === PHASE_FIGHT;
  text(ctx, String(Math.ceil(match.timer)), W / 2, 60, 34, low ? '#ff5a5a' : PALETTE.timer, FONT_DISPLAY, 'center');
  // Meter bars under the health, with a READY pulse when a special is charged.
  text(ctx, 'METER', 44, 92, 12, PALETTE.muted, FONT, 'left');
  text(ctx, 'METER', W - 44, 92, 12, PALETTE.muted, FONT, 'right');
  meterBar(ctx, 40, 100, 300, 10, a.meter / MAX_METER, false, a.meter >= SPECIAL_COST, time);
  meterBar(ctx, W - 340, 100, 300, 10, b.meter / MAX_METER, true, b.meter >= SPECIAL_COST, time);
  if (a.meter >= SPECIAL_COST) text(ctx, `${a.def.special.name} READY — H`, 44, 126, 15, a.def.accent, FONT, 'left', '#140d24');
  if (b.meter >= SPECIAL_COST) text(ctx, `${b.def.special.name} READY — /`, W - 44, 126, 15, b.def.accent, FONT, 'right', '#140d24');
  ctx.restore();
}

/* ---- banners, title, help, pause ---- */

function bannerText(ctx, str, y, size, color) {
  ctx.save();
  ctx.globalAlpha = 0.92;
  ctx.fillStyle = 'rgba(20,13,36,0.55)';
  ctx.fillRect(0, y - size * 0.75, W, size * 1.5);
  ctx.restore();
  text(ctx, str, W / 2, y, size, color, FONT_DISPLAY, 'center', '#140d24');
}

function drawBanners(ctx, match, time) {
  if (match.phase === PHASE_INTRO) {
    const showFight = match.phaseT > 1.0;
    bannerText(ctx, showFight ? 'FIGHT!' : match.banner, 300, showFight ? 84 : 64, showFight ? '#ffd23c' : PALETTE.text);
  } else if (match.phase === PHASE_FIGHT && match.phaseT < 0.8 && match.banner === 'FIGHT!') {
    bannerText(ctx, 'FIGHT!', 300, 84, '#ffd23c');
  } else if (match.phase === PHASE_KO) {
    if (match.draw) bannerText(ctx, 'DRAW', 300, 80, PALETTE.text);
    else bannerText(ctx, 'K.O.!', 290, 120, PALETTE.ko);
  } else if (match.phase === PHASE_ROUND_END) {
    bannerText(ctx, match.banner, 300, 56, PALETTE.text);
  } else if (match.phase === PHASE_MATCH_END) {
    const winner = match.fighters[match.winner];
    bannerText(ctx, `${winner.def.name} WINS!`, 280, 96, winner.def.color);
    text(ctx, `${winner.def.title} takes the match ${winner.wins}–${match.fighters[1 - match.winner].wins}`, W / 2, 360, 24, PALETTE.text, FONT, 'center');
    const blink = Math.sin(time * 4) > -0.2;
    if (blink) text(ctx, 'Press ENTER for a rematch — or ESC for the title', W / 2, 420, 20, PALETTE.muted, FONT, 'center');
  }
}

function menuButton(ctx, x, y, w, h, label, sub, hovered) {
  ctx.save();
  ctx.fillStyle = hovered ? '#2c1c4e' : PALETTE.panel;
  ctx.strokeStyle = hovered ? '#ffd23c' : PALETTE.panelEdge;
  ctx.lineWidth = hovered ? 4 : 3;
  rr(ctx, x, y, w, h, 12);
  ctx.fill();
  ctx.stroke();
  text(ctx, label, x + w / 2, y + h / 2 - 12, 26, PALETTE.text, FONT_DISPLAY, 'center');
  text(ctx, sub, x + w / 2, y + h / 2 + 20, 15, PALETTE.muted, FONT, 'center');
  ctx.restore();
}

export function drawTitle(ctx, match, ui, time) {
  const [a, b] = match.fighters;
  drawStage(ctx, time);
  drawFighter(ctx, a, time);
  drawFighter(ctx, b, time);
  ctx.save();
  ctx.fillStyle = 'rgba(16,8,32,0.45)';
  ctx.fillRect(0, 0, W, H);
  ctx.restore();
  text(ctx, 'NEON FIST', W / 2, 128, 92, '#ff5a3c', FONT_DISPLAY, 'center', '#140d24');
  text(ctx, 'CLASH', W / 2, 208, 92, '#3fa7ff', FONT_DISPLAY, 'center', '#140d24');
  text(ctx, 'Two fighters. One rooftop. Best of three rounds.', W / 2, 272, 22, PALETTE.text, FONT, 'center');
  text(ctx, `${a.def.name} — ${a.def.title}  ·  ${b.def.name} — ${b.def.title}`, W / 2, 306, 19, PALETTE.muted, FONT, 'center');

  const hover = ui.mouse || { x: -1, y: -1 };
  const inRect = (x, y, w, h) => hover.x >= x && hover.x <= x + w && hover.y >= y && hover.y <= y + h;
  menuButton(ctx, 290, 350, 340, 84, '2 PLAYERS', 'Enter — same keyboard, two fighters', inRect(290, 350, 340, 84));
  menuButton(ctx, 650, 350, 340, 84, 'VS CPU', 'C — you are Reka, Doru is the machine', inRect(650, 350, 340, 84));
  menuButton(ctx, 440, 452, 400, 64, 'HOW TO PLAY', 'H — moves, blocks and specials', inRect(440, 452, 400, 64));
  text(ctx, 'P1: A/D move · W jump · S block · F jab · G heavy · H special', W / 2, 566, 18, PALETTE.text, FONT, 'center');
  text(ctx, 'P2: ←/→ move · ↑ jump · ↓ block · , jab · . heavy · / special', W / 2, 594, 18, PALETTE.text, FONT, 'center');
  text(ctx, 'Crouch + jab sweeps low — a standing block will not stop it. M toggles sound.', W / 2, 622, 16, PALETTE.muted, FONT, 'center');
  if (ui.cpu) text(ctx, 'VS CPU is ON — P2 is played by the machine', W / 2, 656, 16, '#37e0ff', FONT, 'center');
}

export function drawHelp(ctx) {
  ctx.save();
  ctx.fillStyle = 'rgba(16,8,32,0.88)';
  ctx.fillRect(0, 0, W, H);
  ctx.restore();
  text(ctx, 'HOW TO PLAY', W / 2, 84, 52, PALETTE.text, FONT_DISPLAY, 'center', '#140d24');
  const rows = [
    ['Move / jump', 'A D / W — P1 · ← → / ↑ — P2'],
    ['Block', 'Hold AWAY from your opponent (S / ↓ to block low)'],
    ['Jab', 'F / , — fast, short reach, safe'],
    ['Heavy', 'G / . — slow, long reach, big damage'],
    ['Sweep', 'Crouch (S / ↓) + jab — low, knocks down, beats a standing block'],
    ['Jump attack', 'Jump, then jab or heavy in the air'],
    ['Special', 'H / / when the meter is full — Reka fires an Ember Bolt, Doru a Boulder Orb'],
    ['Meter', 'Builds when you land hits, take hits, or block'],
    ['Rounds', 'Best of 3 — first to 2 round wins takes the match. 60 seconds a round.'],
  ];
  rows.forEach((row, i) => {
    const y = 150 + i * 48;
    text(ctx, row[0], 300, y, 22, '#ffd23c', FONT, 'left');
    text(ctx, row[1], 560, y, 20, PALETTE.text, FONT, 'left');
  });
  text(ctx, 'Press H or ESC to go back', W / 2, 640, 20, PALETTE.muted, FONT, 'center');
}

export function drawPause(ctx) {
  ctx.save();
  ctx.fillStyle = 'rgba(16,8,32,0.6)';
  ctx.fillRect(0, 0, W, H);
  ctx.restore();
  text(ctx, 'PAUSED', W / 2, 320, 72, PALETTE.text, FONT_DISPLAY, 'center', '#140d24');
  text(ctx, 'ESC or P to resume', W / 2, 400, 22, PALETTE.muted, FONT, 'center');
}

/* ---- the renderer ---- */

/** Create a renderer for `canvas`; it scales the fixed 1280x720 field to the window. */
export function createRenderer(canvas) {
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  return {
    draw(match, ui) {
      const time = ui.time;
      ctx.save();
      ctx.clearRect(0, 0, W, H);
      if (ui.screen === SCREEN_TITLE) {
        drawTitle(ctx, match, ui, time);
        ctx.restore();
        return;
      }
      if (ui.screen === SCREEN_HELP) {
        drawStage(ctx, time);
        drawFighter(ctx, match.fighters[0], time);
        drawFighter(ctx, match.fighters[1], time);
        drawHelp(ctx);
        ctx.restore();
        return;
      }
      // Fight (and pause over it): stage, fighters, projectiles, particles, HUD.
      const shakeX = match.shake > 0 ? (Math.random() - 0.5) * match.shake : 0;
      const shakeY = match.shake > 0 ? (Math.random() - 0.5) * match.shake * 0.7 : 0;
      ctx.translate(shakeX, shakeY);
      drawStage(ctx, time);
      drawProjectiles(ctx, match.projectiles, time);
      drawFighter(ctx, match.fighters[0], time);
      drawFighter(ctx, match.fighters[1], time);
      drawParticles(ctx, match.particles);
      ctx.translate(-shakeX, -shakeY);
      drawHUD(ctx, match, time);
      drawBanners(ctx, match, time);
      if (ui.screen === SCREEN_PAUSE) drawPause(ctx);
      if (match.phase === PHASE_FIGHT) {
        text(ctx, 'P1: A/D W S · F jab G heavy H special      P2: ←/→ ↑ ↓ · , jab . heavy / special', W / 2, 700, 14, 'rgba(255,243,224,0.5)', FONT, 'center');
      }
      ctx.restore();
    },
  };
}
