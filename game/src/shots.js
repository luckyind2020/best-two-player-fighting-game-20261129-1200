// The screenshot scenes behind ?shot=start|fight|ko|special. Each one plays the real
// rules forward from a fresh match with a seeded pilot driving both fighters, then
// freezes at the moment the scene is about: the versus stare-down, a heavy landing
// with its spark, a KO with the winner's banner, or two specials about to clash.
// The same seed always gives the same frame, because the pilot and the match share
// one seeded random stream and no wall-clock time enters the simulation.

import { PHASE_FIGHT, PHASE_KO, PHASE_MATCH_END, updateMatch } from './match.js';
import { SCREEN_FIGHT, SCREEN_TITLE } from './render.js';
import { controlFrom, createShotPilot, emptyControl } from './ai.js';
import { STEP } from './config.js';

const MAX_SECONDS = 40;

/** Step the match with both pilots until `stop` says the scene is ready (or time runs out). */
function playUntil(match, stop, seed) {
  const pilots = [createShotPilot(match.random, 0.75), createShotPilot(match.random, 0.75)];
  let elapsed = 0;
  for (let step = 0; step < MAX_SECONDS / STEP; step += 1) {
    const controls = [pilots[0].decide(match.fighters[0], match.fighters[1], STEP, elapsed),
      pilots[1].decide(match.fighters[1], match.fighters[0], STEP, elapsed)];
    updateMatch(match, controls, STEP);
    elapsed += STEP;
    if (stop(match, elapsed)) return elapsed;
  }
  return elapsed;
}

/**
 * Set `match` to the named scene (start, fight, ko or special; any other name is
 * start) and return the screen to draw over it.
 */
export function stageShot(name, match) {
  if (name === 'fight') {
    // Mid-fight: freeze a few frames into the hit-stop of a hit that just landed,
    // so the spark and the shake are in the frame — and only while the pair's
    // midpoint is near the middle of the stage, so the frame is composed, not
    // cornered. The fighters start closer together than a real match, so the first
    // clean hit lands before they have drifted across the stage. If no such hit
    // comes, the frame is whatever the fight looks like when the loop runs out.
    match.fighters[0].x = 480;
    match.fighters[1].x = 740;
    playUntil(match, (m, elapsed) => {
      const mid = (m.fighters[0].x + m.fighters[1].x) / 2;
      if (elapsed > 2.5 && mid > 420 && mid < 860 && m.hitStop > 0.04) return true;
      return elapsed > 8;
    });
    return { screen: SCREEN_FIGHT };
  }

  if (name === 'ko') {
    // A round about to end: Doru starts the scene hurt, Reka presses, and the frame
    // freezes in the KO slow-motion with the banner up.
    match.fighters[1].hp = 16;
    match.fighters[0].meter = 100;
    playUntil(match, (m) => m.phase === PHASE_KO || m.phase === PHASE_MATCH_END);
    // Let the slow-motion settle a little so the K.O. banner and the sparks read.
    for (let i = 0; i < 24; i += 1) updateMatch(match, [emptyControl(), emptyControl()], STEP);
    return { screen: SCREEN_FIGHT };
  }

  if (name === 'special') {
    // Both meters full and the fighters apart: wait for the FIGHT! bell, then make
    // both fighters fire on the same step, and freeze with both projectiles in the air.
    match.fighters[0].meter = 100;
    match.fighters[1].meter = 100;
    playUntil(match, (m) => m.phase === PHASE_FIGHT);
    const both = [controlFrom(0, false, false, false, false, true, false),
      controlFrom(0, false, false, false, false, true, false)];
    updateMatch(match, both, STEP);
    for (let i = 0; i < 26; i += 1) updateMatch(match, [emptyControl(), emptyControl()], STEP);
    return { screen: SCREEN_FIGHT };
  }

  // start: the versus stare-down — both fighters in their intro pose under ROUND 1,
  // full health bars, timer and pips all showing.
  return { screen: SCREEN_FIGHT };
}
