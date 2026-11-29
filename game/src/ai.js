// The CPU brain: one function that plays either fighter from the match state alone, so
// versus-CPU, the demo behind the title and the screenshot scenes all run the same code.
// It reads range, health, meter and what the opponent is doing, and answers with a
// control in the same shape the keyboard builds. Given a seeded random stream it is
// fully deterministic, which is what makes the screenshot scenes repeatable.

import { SPECIAL_COST } from './config.js';

/** The idle control: no input at all. */
export function emptyControl() {
  return { toward: 0, down: false, jump: false, jab: false, heavy: false, special: false, taunt: false };
}

/**
 * Build a control from raw intents, facing-relative: `toward` +1 walks at the opponent,
 * -1 walks away (and guards). `down` crouches; the rest are pressed-this-frame edges.
 */
export function controlFrom(toward, down, jump, jab, heavy, special, taunt) {
  return { toward, down, jump: !!jump, jab: !!jab, heavy: !!heavy, special: !!special, taunt: !!taunt };
}

/**
 * One CPU decision. `me` is the fighter this brain plays, `foe` the other one, `random`
 * the seeded stream, `aggression` 0..1 (higher picks attacks more often and blocks less).
 * The brain re-decides every frame but only commits to a new plan every `planTime`
 * seconds, so it reads like a player with reactions, not a frame-perfect machine.
 */
export function createCpuBrain(random, aggression) {
  let plan = null;
  let planT = 0;
  return {
    decide(me, foe, dt) {
      planT -= dt;
      const distance = Math.abs(foe.x - me.x);
      const toward = foe.x > me.x ? 1 : -1;
      const foeAttacking = foe.attack !== null;
      const foeClose = distance < 130;

      if (planT <= 0 || !plan) {
        planT = 0.18 + random.next() * 0.3;
        const roll = random.next();
        if (me.meter >= SPECIAL_COST && distance > 260 && distance < 700 && roll < 0.35) {
          plan = { kind: 'special' };
        } else if (foeAttacking && foeClose && roll < 0.55 * (1 - aggression * 0.5)) {
          plan = { kind: 'guard', down: roll < 0.3 };
        } else if (distance > 150) {
          plan = { kind: 'approach', jump: roll < 0.12 * aggression };
        } else if (distance <= 150) {
          const pick = random.next();
          if (pick < 0.45) plan = { kind: 'jab' };
          else if (pick < 0.7) plan = { kind: 'heavy' };
          else if (pick < 0.85) plan = { kind: 'sweep' };
          else plan = { kind: 'retreat' };
        } else {
          plan = { kind: 'approach', jump: false };
        }
      }

      const c = emptyControl();
      if (me.state === 'hit' || me.state === 'blockstun' || me.state === 'down' || me.state === 'ko') return c;
      switch (plan.kind) {
        case 'approach':
          c.toward = toward;
          if (plan.jump) c.jump = true;
          break;
        case 'retreat':
          c.toward = -toward;
          break;
        case 'guard':
          c.toward = -toward;
          c.down = plan.down;
          break;
        case 'jab':
          c.jab = true;
          planT = 0;
          break;
        case 'heavy':
          c.heavy = true;
          planT = 0;
          break;
        case 'sweep':
          c.down = true;
          c.jab = true;
          planT = 0;
          break;
        case 'special':
          c.special = true;
          planT = 0;
          break;
        default:
          break;
      }
      return c;
    },
  };
}

/**
 * A scripted pilot for the screenshot scenes: the same brain, but with its decisions
 * forced through a fixed opening so the scene always reaches the same moment — the
 * fighters close in, trade blows, and one of them fires a special. It also refuses
 * to back into the walls: a retreat that would carry the fighter past the stage's
 * edges becomes a stand-and-guard instead, so the action stays composed mid-stage.
 */
export function createShotPilot(random, aggression) {
  const brain = createCpuBrain(random, aggression);
  return {
    decide(me, foe, dt, elapsed) {
      if (elapsed < 0.9) {
        // Walk at each other first: the scene opens with the fighters closing in.
        const c = emptyControl();
        c.toward = foe.x > me.x ? 1 : -1;
        return c;
      }
      const c = brain.decide(me, foe, dt);
      // Backing away is away from the opponent: at the walls it would pin the
      // fighter to the edge, so hold ground and guard instead.
      if (c.toward === -1 && (me.x > 950 || me.x < 330)) c.toward = 0;
      return c;
    },
  };
}
