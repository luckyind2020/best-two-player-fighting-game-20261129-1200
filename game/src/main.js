// Boot and the one loop: input is read every frame, the match advances in fixed 1/60 s
// steps (several in a slow frame, none in a fast one), and the renderer paints what is
// there. The game moves between four screens: title, fight, paused and help.
//
// ?seed=N fixes the random stream. ?shot=start|fight|ko|special (with &seed=N) stages
// that scene instead of running the loop, paints it twice and sets window.__shotReady
// for a screenshot. The title also runs with no input at all: the fighters idle on
// the rooftop under the menu until someone presses a key or clicks a button.

import { STEP } from './config.js';
import { createRandom } from './random.js';
import { PHASE_FIGHT, PHASE_MATCH_END, createMatch, resetMatch, updateMatch } from './match.js';
import {
  ACTION_BACK, ACTION_CONFIRM, ACTION_PAUSE, ACTION_TOGGLE_CPU, ACTION_TOGGLE_SOUND, createInput,
} from './input.js';
import {
  SCREEN_FIGHT, SCREEN_HELP, SCREEN_PAUSE, SCREEN_TITLE, createRenderer,
} from './render.js';
import { createCpuBrain, emptyControl } from './ai.js';
import { isMuted, playEvent, setMuted, unlockAudio } from './audio.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped. */
const MAX_FRAME = 0.25;
/** The fixed time the screenshot scenes paint at, so their flames never flicker. */
const SHOT_TIME = 1.234;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const match = createMatch(createRandom(seed));
const renderer = createRenderer(canvas);

function runShot(name) {
  const scene = stageShot(name, match);
  let painted = 0;
  function paint() {
    renderer.draw(match, { screen: scene.screen, time: SHOT_TIME, cpu: false, mouse: { x: -1, y: -1 } });
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let cpu = false;
  let brains = null;
  let accumulator = 0;
  let last = performance.now();
  const startTime = last;

  function announce(message) {
    status.textContent = message;
  }

  function freshBrains() {
    brains = [createCpuBrain(match.random, 0.7), createCpuBrain(match.random, 0.7)];
  }

  function startFight(vsCpu) {
    cpu = vsCpu;
    resetMatch(match);
    freshBrains();
    screen = SCREEN_FIGHT;
    announce(`Fight. ${cpu ? 'You are Reka against the CPU.' : 'Two players.'}`);
  }

  function backToTitle() {
    screen = SCREEN_TITLE;
    announce('Neon Fist Clash. Press Enter for two players, C for versus CPU, H for how to play.');
  }

  function controlsFromInput(index) {
    const held = input.heldFor(index);
    const pressed = input.pressedFor(index);
    const f = match.fighters[index];
    const screenToward = (held.right ? 1 : 0) - (held.left ? 1 : 0);
    return {
      toward: screenToward * f.facing,
      down: held.down,
      jump: pressed.jump,
      jab: pressed.jab,
      heavy: pressed.heavy,
      special: pressed.special,
      taunt: pressed.taunt,
    };
  }

  function titleButtons(mouse) {
    if (!mouse.clicked) return;
    const inRect = (x, y, w, h) => mouse.x >= x && mouse.x <= x + w && mouse.y >= y && mouse.y <= y + h;
    if (inRect(290, 350, 340, 84)) startFight(false);
    else if (inRect(650, 350, 340, 84)) startFight(true);
    else if (inRect(440, 452, 400, 64)) screen = SCREEN_HELP;
  }

  function handleTitle(actions, mouse) {
    if (actions & ACTION_CONFIRM) startFight(cpu);
    else if (actions & ACTION_TOGGLE_CPU) {
      cpu = !cpu;
      announce(cpu ? 'Versus CPU on.' : 'Versus CPU off. Two players.');
    }
    titleButtons(mouse);
  }

  function handleFight(actions) {
    if (actions & ACTION_PAUSE) {
      if (match.phase === PHASE_MATCH_END) backToTitle();
      else screen = SCREEN_PAUSE;
    } else if (actions & ACTION_CONFIRM && match.phase === PHASE_MATCH_END) {
      startFight(cpu);
    }
  }

  function handleActions(actions, mouse) {
    if (actions & ACTION_TOGGLE_SOUND) {
      setMuted(!isMuted());
      announce(isMuted() ? 'Sound off.' : 'Sound on.');
    }
    if (screen === SCREEN_TITLE) handleTitle(actions, mouse);
    else if (screen === SCREEN_FIGHT) handleFight(actions);
    else if (screen === SCREEN_PAUSE) {
      if (actions & (ACTION_PAUSE | ACTION_CONFIRM)) screen = SCREEN_FIGHT;
    } else if (screen === SCREEN_HELP) {
      if (actions & (ACTION_PAUSE | ACTION_CONFIRM | ACTION_BACK)) backToTitle();
    }
  }

  function step() {
    if (screen !== SCREEN_FIGHT) return;
    const c0 = controlsFromInput(0);
    const c1 = cpu && brains ? brains[1].decide(match.fighters[1], match.fighters[0], STEP) : controlsFromInput(1);
    const events = updateMatch(match, [c0, c1], STEP);
    for (const event of events) {
      if (event === 'ko') announce(`${match.fighters[match.roundWinner].def.name} takes the round.`);
      else if (event === 'win') announce(`${match.fighters[match.winner].def.name} wins the match.`);
      playEvent(event.startsWith('attack:') ? 'swing' : event);
    }
  }

  function frame(now) {
    requestAnimationFrame(frame);
    const time = (now - startTime) / 1000;
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    const actions = input.takeActions();
    const mouse = input.takeMouse();
    if (actions || mouse.clicked) unlockAudio();
    handleActions(actions, mouse);
    while (accumulator >= STEP && screen === SCREEN_FIGHT) {
      step();
      accumulator -= STEP;
    }
    if (screen !== SCREEN_FIGHT) accumulator = 0;
    renderer.draw(match, { screen, time, cpu, mouse });
    input.endFrame();
  }

  // Leaving the tab pauses a running fight rather than letting the timer run unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_FIGHT && match.phase === PHASE_FIGHT) screen = SCREEN_PAUSE;
  });

  backToTitle();
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
