// The match: two fighters, a timer, rounds and a winner. It owns the clock (intro,
// fight, KO slow-mo, round end, match end), the projectiles, the hit resolution and
// the particles and screen shake the renderer draws. It never reads the keyboard: the
// caller hands it one control per fighter per step, from a human or from the CPU.

import {
  CHIP_FRACTION, FIELD, HIT_STOP, KO_SLOWMO, KO_TIME_SCALE, MAX_HEALTH, MAX_METER,
  METER, ROUNDS_TO_WIN, ROUND_TIME, STAGE_LEFT, STAGE_RIGHT, STEP,
} from './config.js';
import {
  applyHit, applyKnockout, applyWin, createFighter, fighterAttackBox, fighterBody,
  fighterCanAct, resetFighterForRound, updateFighter,
} from './fighters.js';

export const PHASE_INTRO = 'intro';
export const PHASE_FIGHT = 'fight';
export const PHASE_KO = 'ko';
export const PHASE_ROUND_END = 'roundEnd';
export const PHASE_MATCH_END = 'matchEnd';

const INTRO_TIME = 1.7;
const ROUND_END_TIME = 1.9;
const FIGHTER_START_X = [430, 850];

/** A fresh match: Reka on the left, Doru on the right, round 1 about to begin. */
export function createMatch(random) {
  const fighters = [createFighter('reka', 0, FIGHTER_START_X[0], 1), createFighter('doru', 1, FIGHTER_START_X[1], -1)];
  return {
    random,
    fighters,
    phase: PHASE_INTRO,
    phaseT: 0,
    round: 1,
    timer: ROUND_TIME,
    timeScale: 1,
    hitStop: 0,
    shake: 0,
    winner: null,
    roundWinner: null,
    draw: false,
    banner: 'ROUND 1',
    projectiles: [],
    particles: [],
    events: [],
  };
}

/** Back to round 1 with fresh health; round wins are kept by the caller when rematching. */
export function resetMatch(match) {
  match.fighters[0].wins = 0;
  match.fighters[1].wins = 0;
  match.round = 1;
  match.winner = null;
  match.roundWinner = null;
  match.draw = false;
  match.projectiles = [];
  match.particles = [];
  startRound(match);
}

function startRound(match) {
  const [a, b] = match.fighters;
  resetFighterForRound(a, FIGHTER_START_X[0], 1);
  resetFighterForRound(b, FIGHTER_START_X[1], -1);
  match.phase = PHASE_INTRO;
  match.phaseT = 0;
  match.timer = ROUND_TIME;
  match.timeScale = 1;
  match.hitStop = 0;
  match.shake = 0;
  match.banner = `ROUND ${match.round}`;
  match.projectiles = [];
}

function rectsOverlap(a, b) {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

function burst(match, x, y, color, count, speed) {
  // A bright core that flares through the hit-stop, then the flying streaks.
  match.particles.push({
    x, y, vx: 0, vy: 0, life: 0.16, maxLife: 0.16, color: '#fff3b0',
    size: 34, core: true,
  });
  for (let i = 0; i < count; i += 1) {
    const angle = match.random.next() * Math.PI * 2;
    const v = speed * (0.4 + match.random.next() * 0.8);
    match.particles.push({
      x, y, vx: Math.cos(angle) * v, vy: Math.sin(angle) * v - 60,
      life: 0.3 + match.random.next() * 0.25, maxLife: 0.55, color,
      size: 3 + match.random.next() * 4, streak: true,
    });
  }
}

function dust(match, x) {
  for (let i = 0; i < 6; i += 1) {
    match.particles.push({
      x: x + (match.random.next() - 0.5) * 30, y: -4,
      vx: (match.random.next() - 0.5) * 120, vy: -30 - match.random.next() * 60,
      life: 0.4, maxLife: 0.4, color: '#c9a37e', size: 2 + match.random.next() * 2,
    });
  }
}

/** Fire one fighter's special as a projectile the moment its startup frames finish. */
function fireSpecial(match, f) {
  const spec = f.def.special;
  const x = f.x + f.facing * (f.def.halfWidth + spec.radius + 6);
  match.projectiles.push({
    owner: f.index, x, y: -(f.def.height * 0.62), vx: f.facing * spec.speed,
    radius: spec.radius, damage: spec.damage, color: spec.color, life: 2.5,
  });
  match.events.push('special');
}

/**
 * Resolve one attack's hitbox against its victim: guard, chip, hitstun, knockdown,
 * meter, hit-stop, shake and sparks all land here, in one place.
 */
function resolveHit(match, attacker, victim, box) {
  const move = attacker.attack.move;
  const guard = victim.guard;
  const blocked = guard === 'low' || (guard === 'stand' && box.height !== 'low');
  if (blocked) {
    const chip = Math.max(1, Math.floor(move.damage * CHIP_FRACTION));
    victim.hp = Math.max(1, victim.hp - chip);
    victim.meter = Math.min(MAX_METER, victim.meter + METER.onBlock);
    attacker.meter = Math.min(MAX_METER, attacker.meter + METER.onHitDealt * 0.5);
    applyHit(victim, move, true);
    victim.x = Math.max(STAGE_LEFT, Math.min(STAGE_RIGHT, victim.x + attacker.facing * move.pushback * 0.4));
    burst(match, victim.x - attacker.facing * victim.def.halfWidth, -(victim.def.height * 0.7), '#9fd8ff', 8, 260);
    match.events.push('block');
  } else {
    victim.hp = Math.max(0, victim.hp - move.damage);
    victim.meter = Math.min(MAX_METER, victim.meter + METER.onHitTaken);
    attacker.meter = Math.min(MAX_METER, attacker.meter + METER.onHitDealt);
    applyHit(victim, move, false);
    victim.x = Math.max(STAGE_LEFT, Math.min(STAGE_RIGHT, victim.x + attacker.facing * move.pushback));
    const hy = -(victim.def.height * 0.72);
    burst(match, victim.x - attacker.facing * victim.def.halfWidth, hy, '#ffe066', move.damage >= 11 ? 18 : 12, 420);
    match.shake = Math.max(match.shake, move.damage >= 11 ? 9 : 5);
    match.hitStop = Math.max(match.hitStop, HIT_STOP[box.name] ?? 0.07);
    match.events.push('hit');
    if (victim.hp <= 0) endRound(match, attacker, victim);
  }
  attacker.attack.hasHit = true;
}

function endRound(match, winner, loser) {
  if (match.phase !== PHASE_FIGHT) return;
  match.phase = PHASE_KO;
  match.phaseT = 0;
  match.timeScale = KO_TIME_SCALE;
  match.roundWinner = winner.index;
  winner.wins += 1;
  applyKnockout(loser);
  burst(match, loser.x, -(loser.def.height * 0.6), '#ff5a3c', 26, 520);
  match.shake = 14;
  match.events.push('ko');
}

function endRoundOnTime(match) {
  const [a, b] = match.fighters;
  match.phase = PHASE_KO;
  match.phaseT = 0;
  match.timeScale = KO_TIME_SCALE;
  if (a.hp === b.hp) {
    match.draw = true;
    match.roundWinner = null;
  } else {
    const winner = a.hp > b.hp ? a : b;
    const loser = a.hp > b.hp ? b : a;
    match.roundWinner = winner.index;
    winner.wins += 1;
    applyKnockout(loser);
  }
  match.events.push('ko');
}

function updateProjectiles(match, dt) {
  const [a, b] = match.fighters;
  for (let i = match.projectiles.length - 1; i >= 0; i -= 1) {
    const p = match.projectiles[i];
    p.x += p.vx * dt;
    p.life -= dt;
    const victim = p.owner === 0 ? b : a;
    const body = fighterBody(victim);
    const hit = p.x + p.radius > body.x && p.x - p.radius < body.x + body.w
      && p.y + p.radius > body.y && p.y - p.radius < body.y + body.h;
    if (hit && victim.state !== 'ko') {
      const guard = victim.guard;
      if (guard) {
        victim.hp = Math.max(1, victim.hp - Math.max(1, Math.floor(p.damage * CHIP_FRACTION)));
        victim.meter = Math.min(MAX_METER, victim.meter + METER.onBlock);
        applyHit(victim, { blockstun: 0.2, hitstun: 0.3, damage: p.damage, knockdown: false }, true);
        burst(match, p.x, p.y, '#9fd8ff', 10, 300);
        match.events.push('block');
      } else {
        victim.hp = Math.max(0, victim.hp - p.damage);
        applyHit(victim, { blockstun: 0.2, hitstun: 0.32, damage: p.damage, knockdown: false }, false);
        burst(match, p.x, p.y, p.color, 16, 460);
        match.shake = Math.max(match.shake, 8);
        match.hitStop = Math.max(match.hitStop, HIT_STOP.special);
        match.events.push('hit');
        if (victim.hp <= 0) endRound(match, p.owner === 0 ? a : b, victim);
      }
      match.projectiles.splice(i, 1);
      continue;
    }
    // Two specials meeting head-on cancel each other in a clash of sparks.
    let clashed = false;
    for (let j = 0; j < match.projectiles.length; j += 1) {
      const q = match.projectiles[j];
      if (q !== p && q.owner !== p.owner && Math.abs(q.x - p.x) < q.radius + p.radius) {
        burst(match, (p.x + q.x) / 2, p.y, '#ffffff', 20, 500);
        match.shake = Math.max(match.shake, 7);
        match.events.push('clash');
        match.projectiles.splice(Math.max(i, j), 1);
        match.projectiles.splice(Math.min(i, j), 1);
        clashed = true;
        break;
      }
    }
    if (clashed) continue;
    if (p.life <= 0 || p.x < STAGE_LEFT - 80 || p.x > STAGE_RIGHT + 80) match.projectiles.splice(i, 1);
  }
}

function updateParticles(match, dt) {
  for (let i = match.particles.length - 1; i >= 0; i -= 1) {
    const p = match.particles[i];
    p.life -= dt;
    if (p.life <= 0) {
      match.particles.splice(i, 1);
      continue;
    }
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vy += 500 * dt;
  }
  if (match.shake > 0) match.shake = Math.max(0, match.shake - dt * 26);
}

/**
 * Advance the match one fixed step. `controls` is one control per fighter, built by the
 * caller from the keyboard or the CPU. Returns the events of this step (the caller turns
 * them into sounds); match.events is drained here, so read the return value.
 */
export function updateMatch(match, controls, dt) {
  const events = [];
  match.events = events;

  // Hit-stop freezes the fighters, not the clock: sparks hang in the air for a beat.
  if (match.hitStop > 0) {
    match.hitStop -= dt;
    updateParticles(match, dt);
    return events;
  }
  const scaled = dt * match.timeScale;

  if (match.phase === PHASE_INTRO) {
    match.phaseT += dt;
    if (match.phaseT >= INTRO_TIME) {
      match.phase = PHASE_FIGHT;
      match.phaseT = 0;
      match.banner = 'FIGHT!';
      match.fighters[0].state = 'idle';
      match.fighters[1].state = 'idle';
      events.push('fight');
    }
    updateParticles(match, dt);
    return events;
  }

  if (match.phase === PHASE_KO) {
    match.phaseT += dt;
    updateParticles(match, scaled);
    if (match.phaseT >= KO_SLOWMO) {
      match.timeScale = 1;
      if (match.draw) {
        match.round += 1;
        match.draw = false;
        startRound(match);
        return events;
      }
      const winner = match.fighters[match.roundWinner];
      if (winner.wins >= ROUNDS_TO_WIN) {
        match.phase = PHASE_MATCH_END;
        match.phaseT = 0;
        match.winner = winner.index;
        applyWin(winner);
        match.banner = `${winner.def.name} WINS!`;
        events.push('win');
      } else {
        match.phase = PHASE_ROUND_END;
        match.phaseT = 0;
        match.banner = match.roundWinner === 0 ? 'REKA TAKES THE ROUND' : 'DORU TAKES THE ROUND';
      }
    }
    return events;
  }

  if (match.phase === PHASE_ROUND_END) {
    match.phaseT += dt;
    updateParticles(match, dt);
    if (match.phaseT >= ROUND_END_TIME) {
      match.round += 1;
      startRound(match);
    }
    return events;
  }

  if (match.phase === PHASE_MATCH_END) {
    match.phaseT += dt;
    updateParticles(match, dt);
    return events;
  }

  // PHASE_FIGHT: the timer runs, fighters move, hits resolve.
  match.phaseT += dt;
  match.timer -= dt;
  if (match.timer <= 0) {
    match.timer = 0;
    endRoundOnTime(match);
    updateParticles(match, dt);
    return events;
  }

  const [a, b] = match.fighters;
  // Face each other whenever both are grounded and free to turn.
  if (a.onGround && b.onGround && fighterCanAct(a) && fighterCanAct(b)) {
    a.facing = a.x < b.x ? 1 : -1;
    b.facing = b.x < a.x ? 1 : -1;
  }

  const evA = updateFighter(a, controls[0], scaled);
  const evB = updateFighter(b, controls[1], scaled);
  events.push(...evA, ...evB);
  if (evA.includes('land')) dust(match, a.x);
  if (evB.includes('land')) dust(match, b.x);

  // A special fires its projectile the moment its startup frames finish.
  for (const f of [a, b]) {
    if (f.attack && f.attack.name === 'special' && !f.attack.hasHit && f.attack.t >= f.attack.move.startup) {
      f.attack.hasHit = true;
      fireSpecial(match, f);
    }
  }

  // Melee hits: each attack lands once, on its active frames.
  for (const [attacker, victim] of [[a, b], [b, a]]) {
    if (!attacker.attack || attacker.attack.hasHit || attacker.attack.name === 'special') continue;
    const box = fighterAttackBox(attacker);
    if (!box) continue;
    const body = fighterBody(victim);
    const boxAbs = { x: box.x, y: FIELD.groundY + box.y, w: box.w, h: box.h };
    const bodyAbs = { x: body.x, y: FIELD.groundY + body.y, w: body.w, h: body.h };
    if (rectsOverlap(boxAbs, bodyAbs)) resolveHit(match, attacker, victim, box);
  }

  // Bodies cannot pass through each other: push them apart.
  const bodyA = fighterBody(a);
  const bodyB = fighterBody(b);
  const overlap = Math.min(bodyA.x + bodyA.w, bodyB.x + bodyB.w) - Math.max(bodyA.x, bodyB.x);
  if (overlap > 0 && a.onGround && b.onGround) {
    const push = overlap / 2 + 0.5;
    const dir = a.x < b.x ? -1 : 1;
    a.x = Math.max(STAGE_LEFT, a.x + dir * push);
    b.x = Math.min(STAGE_RIGHT, b.x - dir * push);
  }

  updateProjectiles(match, scaled);
  updateParticles(match, scaled);
  return events;
}
