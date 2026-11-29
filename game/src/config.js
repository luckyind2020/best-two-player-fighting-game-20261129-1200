// NEON FIST CLASH — every tuning number, colour and fighter definition in one place.
// The playfield is a fixed 1280x720 logical area; the renderer scales it to the window,
// so no rule below depends on the screen size.

export const FIELD = { width: 1280, height: 720, groundY: 618 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** A round lasts 60 seconds; a match is best of 3 rounds (first to 2 round wins). */
export const ROUND_TIME = 60;
export const ROUNDS_TO_WIN = 2;
export const MAX_HEALTH = 100;
export const MAX_METER = 100;
export const SPECIAL_COST = 50;

/** Seconds of slow motion after a KO before the round banner shows. */
export const KO_SLOWMO = 1.4;
export const KO_TIME_SCALE = 0.22;

/** Hit-stop freezes the sim briefly on every clean hit, so blows land with weight. */
export const HIT_STOP = { jab: 0.06, heavy: 0.11, sweep: 0.09, jump: 0.08, special: 0.13 };

export const GRAVITY = 2400;
export const JUMP_SPEED = 860;
export const STAGE_LEFT = 70;
export const STAGE_RIGHT = 1210;

/**
 * One move's whole personality: how long it takes to come out (startup), how long it can
 * hit (active), how long you are stuck after it (recovery), how far it reaches, how hard
 * it hits, and how long the victim reels. Times are in seconds.
 */
export const MOVES = {
  jab: { startup: 0.07, active: 0.05, recovery: 0.13, reach: 78, damage: 5, hitstun: 0.22, blockstun: 0.14, pushback: 60, height: 'mid', meter: 7 },
  heavy: { startup: 0.17, active: 0.07, recovery: 0.27, reach: 100, damage: 11, hitstun: 0.32, blockstun: 0.2, pushback: 130, height: 'mid', meter: 11 },
  sweep: { startup: 0.13, active: 0.07, recovery: 0.3, reach: 96, damage: 8, hitstun: 0.4, blockstun: 0.18, pushback: 90, height: 'low', knockdown: true, meter: 9 },
  jumpAttack: { startup: 0.03, active: 0.3, recovery: 0.1, reach: 86, damage: 8, hitstun: 0.28, blockstun: 0.18, pushback: 100, height: 'mid', meter: 8 },
};

/** Blocked hits still chip away a little health; a low sweep beats a standing block. */
export const CHIP_FRACTION = 0.1;

/** The two fighters: same skeleton, different bodies, speeds and specials. */
export const FIGHTERS = {
  reka: {
    id: 'reka',
    name: 'REKA',
    title: 'Ember Striker',
    color: '#ff5a3c',
    dark: '#c22e18',
    accent: '#ffb347',
    glow: '#ff7a4d',
    height: 148,
    halfWidth: 26,
    walkSpeed: 265,
    jumpSpeed: 880,
    jabDamage: 5,
    heavyDamage: 11,
    special: { name: 'EMBER BOLT', color: '#ff8a3c', speed: 560, radius: 15, damage: 14, startup: 0.2 },
    blurb: 'Fast fists, faster feet. Her jab is a flicker; her bolt is a wildfire.',
  },
  doru: {
    id: 'doru',
    name: 'DORU',
    title: 'Stone Bruiser',
    color: '#3fa7ff',
    dark: '#1d5fa8',
    accent: '#9fd8ff',
    glow: '#6ec1ff',
    height: 158,
    halfWidth: 34,
    walkSpeed: 205,
    jumpSpeed: 800,
    jabDamage: 6,
    heavyDamage: 14,
    special: { name: 'BOULDER ORB', color: '#7ec8ff', speed: 330, radius: 26, damage: 17, startup: 0.28 },
    blurb: 'Slow as a mountain, hits like one. One clean heavy ends arguments.',
  },
};

/** Meter gained by the attacker on a landed hit, by the defender on being hit or blocking. */
export const METER = { onHitDealt: 8, onHitTaken: 4, onBlock: 3, onWhiff: 0 };

export const PALETTE = {
  skyTop: '#1a1033',
  skyMid: '#4b2358',
  skyLow: '#c94b4b',
  moon: '#ffe9b8',
  mountainFar: '#2c1c4e',
  mountainNear: '#1d1236',
  dojoRoof: '#2a1a4e',
  floor: '#3a2418',
  floorLine: '#5a3a24',
  floorGlow: '#ff9a3c',
  torch: '#ffb347',
  panel: '#140d24',
  panelEdge: '#6b4a8f',
  text: '#fff3e0',
  muted: '#b9a8d6',
  healthFull: '#ffd23c',
  healthLow: '#ff4d4d',
  healthBack: '#2a1638',
  meter: '#37e0ff',
  meterBack: '#12283a',
  timer: '#fff3e0',
  spark: '#ffe066',
  ko: '#ff3b30',
};

export const FONT = '"Trebuchet MS", "Segoe UI", system-ui, sans-serif';
export const FONT_DISPLAY = '"Arial Black", "Trebuchet MS", sans-serif';

/** Where the versus-CPU choice and the last winner are kept between visits (this browser only). */
export const PREF_KEY = 'neon-fist-clash.prefs';
