// One fighter: its body, its state machine and its moves. A fighter is always in exactly
// one state — idle, walk, crouch, jump, attack, block, hit, blockstun, down, ko, win or
// intro — and this file is the only place that moves it between them.
//
// A control is facing-relative: toward +1 walks at the opponent, -1 walks away (and guards),
// down crouches, and jab/heavy/special/taunt are pressed-this-frame edges. The match
// builds the control from a keyboard or from the CPU, so both players run the same code.

import { FIGHTERS, GRAVITY, MOVES, SPECIAL_COST, STAGE_LEFT, STAGE_RIGHT } from './config.js';

const DOWN_TIME = 0.7;

/** A fresh fighter standing at `x`, facing `facing` (1 = right, -1 = left). */
export function createFighter(defId, index, x, facing) {
  const def = FIGHTERS[defId];
  return {
    def,
    index,
    x,
    y: 0, // height above the ground: 0 is standing on it
    vx: 0,
    vy: 0,
    facing,
    hp: 100,
    meter: 0,
    wins: 0,
    state: 'intro',
    stateT: 0,
    attack: null,
    guard: null, // 'stand' | 'low' | null: what this fighter is blocking right now
    onGround: true,
    walkT: 0,
    flash: 0,
    tauntT: 0,
  };
}

/** Put a fighter back on its mark for a new round, keeping its round wins. */
export function resetFighterForRound(f, x, facing) {
  f.x = x;
  f.y = 0;
  f.vx = 0;
  f.vy = 0;
  f.facing = facing;
  f.hp = 100;
  f.meter = Math.min(f.meter, 100);
  f.state = 'intro';
  f.stateT = 0;
  f.attack = null;
  f.guard = null;
  f.onGround = true;
  f.flash = 0;
  f.tauntT = 0;
}

/** The body's hurtbox: what an attack must overlap to land. Crouching makes it shorter. */
export function fighterBody(f) {
  const height = f.state === 'crouch' || f.state === 'down' ? f.def.height * 0.62 : f.def.height;
  const y = f.y + (f.state === 'down' ? f.def.height * 0.1 : 0);
  return { x: f.x - f.def.halfWidth, y: -(y + height), w: f.def.halfWidth * 2, h: height };
}

/** The current attack's hitbox, or null when no attack is in its active frames. */
export function fighterAttackBox(f) {
  if (!f.attack) return null;
  if (f.attack.name === 'special') return null; // the special is a projectile, not a fist
  const move = MOVES[f.attack.name];
  const t = f.attack.t;
  if (t < move.startup || t > move.startup + move.active) return null;
  const front = f.x + f.facing * f.def.halfWidth;
  const top = f.attack.name === 'sweep' ? -46 : f.attack.name === 'jumpAttack' ? -118 : -116;
  const bottom = f.attack.name === 'sweep' ? -4 : f.attack.name === 'jumpAttack' ? -52 : -62;
  const x = f.facing === 1 ? front : front - move.reach;
  return { x, y: top, w: move.reach, h: bottom - top, height: move.height, name: f.attack.name };
}

/** Whether this fighter can take a new order right now. */
export function fighterCanAct(f) {
  return f.state === 'idle' || f.state === 'walk' || f.state === 'crouch' || f.state === 'block';
}

/** What the fighter is guarding against right now, from its stance. */
export function fighterGuard(f) {
  return f.guard;
}

/** Begin an attack; returns the move, or null when the fighter cannot attack. */
export function startAttack(f, name, fromAir) {
  if (!fighterCanAct(f) && !fromAir) return null;
  // A special is a projectile: its timing comes from the fighter's own definition, and the
  // match fires the projectile when the startup frames finish.
  if (name === 'special') {
    if (f.meter < SPECIAL_COST) return null;
    f.meter -= SPECIAL_COST;
    const move = { startup: f.def.special.startup, active: 0.05, recovery: 0.3, reach: 0, damage: f.def.special.damage, hitstun: 0.3, blockstun: 0.2, pushback: 120, height: 'mid', meter: 0 };
    f.attack = { name, t: 0, hasHit: false, fromAir: false, move };
    f.state = 'attack';
    f.stateT = 0;
    f.vx = 0;
    return move;
  }
  const move = MOVES[name];
  f.attack = { name, t: 0, hasHit: false, fromAir: !!fromAir, move };
  f.state = 'attack';
  f.stateT = 0;
  if (!fromAir) f.vx = 0;
  return move;
}

/**
 * Land a hit on this fighter. `blocked` means the guard held: chip damage and blockstun
 * instead of full damage and hitstun. A low sweep knocks the victim down.
 */
export function applyHit(f, move, blocked) {
  if (f.state === 'ko') return;
  if (blocked) {
    f.state = 'blockstun';
    f.stateT = 0;
    f.stateDur = move.blockstun;
    f.flash = 0.08;
    return;
  }
  f.state = move.knockdown ? 'down' : 'hit';
  f.stateT = 0;
  f.stateDur = move.knockdown ? DOWN_TIME : move.hitstun;
  f.attack = null;
  f.flash = 0.12;
  f.vx = 0;
}

/** Knock the fighter out: the round is over for them. */
export function applyKnockout(f) {
  f.state = 'ko';
  f.stateT = 0;
  f.attack = null;
  f.hp = 0;
  f.vx = 0;
}

/** The winner's celebration pose. */
export function applyWin(f) {
  if (f.state === 'ko') return;
  f.state = 'win';
  f.stateT = 0;
  f.attack = null;
}

/**
 * Advance one fighter one fixed step from its control. Returns events the match turns
 * into sound and particles: 'jump', 'land', 'attack:<name>', 'taunt', 'special'.
 */
export function updateFighter(f, control, dt) {
  const events = [];
  f.stateT += dt;
  if (f.flash > 0) f.flash -= dt;

  // Frozen states: the timer runs, nothing else does.
  if (f.state === 'ko' || f.state === 'win' || f.state === 'intro') {
    f.vx = 0;
    return events;
  }
  if (f.state === 'hit' || f.state === 'blockstun' || f.state === 'down') {
    if (f.stateT >= (f.stateDur ?? 0.2)) {
      f.state = 'idle';
      f.stateT = 0;
    }
    return events;
  }

  // An attack in progress: advance it, and end it when its frames run out.
  if (f.attack) {
    f.attack.t += dt;
    const move = f.attack.move;
    const total = move.startup + move.active + move.recovery;
    if (f.attack.t >= total) {
      f.attack = null;
      f.state = f.onGround ? 'idle' : 'jump';
      f.stateT = 0;
    }
    if (!f.onGround) {
      f.vy += GRAVITY * dt;
      f.y += f.vy * dt;
      if (f.y <= 0) {
        f.y = 0;
        f.vy = 0;
        f.onGround = true;
        events.push('land');
      }
    }
    return events;
  }

  // Airborne: gravity, and a jump attack on demand.
  if (!f.onGround) {
    f.vy += GRAVITY * dt;
    f.y += f.vy * dt;
    f.x += f.vx * dt;
    if (control.jab || control.heavy) {
      const move = startAttack(f, 'jumpAttack', true);
      if (move) events.push('attack:jumpAttack');
    }
    if (f.y <= 0) {
      f.y = 0;
      f.vy = 0;
      f.onGround = true;
      f.state = 'idle';
      f.stateT = 0;
      events.push('land');
    }
    return events;
  }

  // Grounded and free: jump, attack, taunt, crouch, guard or walk.
  f.guard = null;
  if (control.jump) {
    f.vy = -f.def.jumpSpeed;
    f.onGround = false;
    f.state = 'jump';
    f.stateT = 0;
    events.push('jump');
    return events;
  }
  if (control.taunt) {
    f.tauntT = 0.9;
    events.push('taunt');
    return events;
  }
  if (control.special) {
    const move = startAttack(f, 'special', false);
    if (move) events.push('special');
    return events;
  }
  if (control.jab) {
    const move = startAttack(f, f.state === 'crouch' ? 'sweep' : 'jab', false);
    if (move) events.push(`attack:${f.attack.name}`);
    return events;
  }
  if (control.heavy) {
    const move = startAttack(f, f.state === 'crouch' ? 'sweep' : 'heavy', false);
    if (move) events.push(`attack:${f.attack.name}`);
    return events;
  }
  if (control.down) {
    f.state = 'crouch';
    f.vx = 0;
    if (control.toward === -1) f.guard = 'low';
    return events;
  }
  if (control.toward === -1) {
    f.state = 'block';
    f.guard = 'stand';
    f.vx = -f.facing * f.def.walkSpeed * 0.55;
    f.x += f.vx * dt;
  } else if (control.toward === 1) {
    f.state = 'walk';
    f.walkT += dt;
    f.vx = f.facing * f.def.walkSpeed;
    f.x += f.vx * dt;
  } else {
    f.state = 'idle';
    f.vx = 0;
  }

  f.x = Math.max(STAGE_LEFT, Math.min(STAGE_RIGHT, f.x));
  return events;
}
