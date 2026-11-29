// Keyboard and mouse input, split per player, with edge detection (pressed this frame)
// so a tap on F is one jab, not a jab every frame the key is held.
//
// P1: A/D move, W jump, S crouch/block, F jab, G heavy, H special, T taunt.
// P2: Left/Right move, Up jump, Down crouch/block, Comma jab, Period heavy, Slash special.
// Both: Enter confirms, Escape/P pauses, M toggles sound, C toggles CPU for P2 on the title.

export const ACTION_CONFIRM = 1 << 0;
export const ACTION_PAUSE = 1 << 1;
export const ACTION_TOGGLE_SOUND = 1 << 2;
export const ACTION_TOGGLE_CPU = 1 << 3;
export const ACTION_BACK = 1 << 4;

/** The held-key bindings for one player: which physical keys mean which intent. */
export const PLAYER_KEYS = [
  {
    left: ['KeyA'], right: ['KeyD'], jump: ['KeyW'], down: ['KeyS'],
    jab: ['KeyF'], heavy: ['KeyG'], special: ['KeyH'], taunt: ['KeyT'],
  },
  {
    left: ['ArrowLeft'], right: ['ArrowRight'], jump: ['ArrowUp'], down: ['ArrowDown'],
    jab: ['Comma'], heavy: ['Period'], special: ['Slash'], taunt: ['ShiftRight'],
  },
];

/** Read the live state of the two players' keys plus the menu keys and the mouse. */
export function createInput(canvas) {
  const held = new Set();
  const pressed = new Set();
  let actions = 0;
  let mouse = { x: 0, y: 0, clicked: false, inside: false };

  function codeOf(event) {
    return event.code;
  }

  window.addEventListener('keydown', (event) => {
    const gameKeys = ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space', 'Comma', 'Period', 'Slash'];
    if (gameKeys.includes(event.code)) event.preventDefault();
    if (!event.repeat) pressed.add(codeOf(event));
    held.add(codeOf(event));
    if (event.code === 'Enter' || event.code === 'Space') actions |= ACTION_CONFIRM;
    if (event.code === 'Escape' || event.code === 'KeyP') actions |= ACTION_PAUSE;
    if (event.code === 'KeyM') actions |= ACTION_TOGGLE_SOUND;
    if (event.code === 'KeyC') actions |= ACTION_TOGGLE_CPU;
    if (event.code === 'Backspace') actions |= ACTION_BACK;
  });
  window.addEventListener('keyup', (event) => {
    held.delete(codeOf(event));
  });
  window.addEventListener('blur', () => {
    held.clear();
    pressed.clear();
  });
  canvas.addEventListener('mousemove', (event) => {
    const rect = canvas.getBoundingClientRect();
    const scale = canvas.width / rect.width;
    mouse = { x: (event.clientX - rect.left) * scale, y: (event.clientY - rect.top) * scale, clicked: mouse.clicked, inside: true };
  });
  canvas.addEventListener('mouseleave', () => {
    mouse = { x: mouse.x, y: mouse.y, clicked: false, inside: false };
  });
  canvas.addEventListener('mousedown', (event) => {
    const rect = canvas.getBoundingClientRect();
    const scale = canvas.width / rect.width;
    mouse = { x: (event.clientX - rect.left) * scale, y: (event.clientY - rect.top) * scale, clicked: true, inside: true };
  });

  function anyHeld(keys) {
    for (let i = 0; i < keys.length; i += 1) if (held.has(keys[i])) return true;
    return false;
  }

  function anyPressed(keys) {
    for (let i = 0; i < keys.length; i += 1) if (pressed.has(keys[i])) return true;
    return false;
  }

  return {
    /** Held intents for player `index` (0 or 1): left/right/jump/down. */
    heldFor(index) {
      const keys = PLAYER_KEYS[index];
      return {
        left: anyHeld(keys.left),
        right: anyHeld(keys.right),
        jump: anyHeld(keys.jump),
        down: anyHeld(keys.down),
      };
    },
    /** Tapped-this-frame intents for player `index`: jab/heavy/special/taunt/jump. */
    pressedFor(index) {
      const keys = PLAYER_KEYS[index];
      return {
        jab: anyPressed(keys.jab),
        heavy: anyPressed(keys.heavy),
        special: anyPressed(keys.special),
        taunt: anyPressed(keys.taunt),
        jump: anyPressed(keys.jump),
      };
    },
    /** Menu actions tapped since the last read; reading clears them. */
    takeActions() {
      const found = actions;
      actions = 0;
      return found;
    },
    /** Mouse position in canvas CSS pixels, and whether it was clicked since the last read. */
    takeMouse() {
      const found = mouse;
      mouse = { x: found.x, y: found.y, clicked: false, inside: found.inside };
      return found;
    },
    /** End-of-frame housekeeping: a tap counts for exactly one frame. */
    endFrame() {
      pressed.clear();
    },
  };
}
