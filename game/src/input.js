// Keyboard + mouse input. Keys are tracked as a held set; each frame the
// game reads a fresh snapshot, and one-shot actions (pass, tackle, click
// shoot, pause) are consumed exactly once via takeActions().
export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_RESTART = 4;
export const ACTION_MUTE = 8;
export const ACTION_PASS = 16;
export const ACTION_TACKLE = 32;
export const ACTION_DIFF_STREET = 64;
export const ACTION_DIFF_PRO = 128;

const KEYMAP = {
  Enter: ACTION_CONFIRM,
  Space: ACTION_CONFIRM,
  KeyP: ACTION_PAUSE,
  Escape: ACTION_PAUSE,
  KeyR: ACTION_RESTART,
  KeyM: ACTION_MUTE,
  KeyX: ACTION_PASS,
  KeyK: ACTION_PASS,
  KeyC: ACTION_TACKLE,
  KeyL: ACTION_TACKLE,
  Digit1: ACTION_DIFF_STREET,
  Digit2: ACTION_DIFF_PRO,
};

export function createInput(canvas) {
  const held = new Set();
  let queued = 0;
  let mouse = { x: 640, y: 360, used: false, click: null };
  let chargeHeld = false;
  let chargeTime = 0;

  function onKeyDown(e) {
    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault();
    if (e.repeat) return;
    held.add(e.code);
    if (e.code === 'Space') chargeHeld = true;
    const action = KEYMAP[e.code];
    if (action) queued |= action;
  }
  function onKeyUp(e) {
    held.delete(e.code);
    if (e.code === 'Space') chargeHeld = false;
  }
  function onMouseMove(e) {
    const rect = canvas.getBoundingClientRect();
    mouse.x = ((e.clientX - rect.left) / rect.width) * 1280;
    mouse.y = ((e.clientY - rect.top) / rect.height) * 720;
    mouse.used = true;
  }
  function onMouseDown(e) {
    onMouseMove(e);
    mouse.click = { x: mouse.x, y: mouse.y };
  }
  function onBlur() {
    held.clear();
    chargeHeld = false;
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('blur', onBlur);
  canvas.addEventListener('mousemove', onMouseMove);
  canvas.addEventListener('mousedown', onMouseDown);

  return {
    // Movement vector from WASD / arrows, normalised.
    direction() {
      let x = 0;
      let y = 0;
      if (held.has('KeyA') || held.has('ArrowLeft')) x -= 1;
      if (held.has('KeyD') || held.has('ArrowRight')) x += 1;
      if (held.has('KeyW') || held.has('ArrowUp')) y -= 1;
      if (held.has('KeyS') || held.has('ArrowDown')) y += 1;
      if (x !== 0 && y !== 0) {
        const inv = 1 / Math.hypot(x, y);
        x *= inv;
        y *= inv;
      }
      return { x, y };
    },
    get sprint() {
      return held.has('ShiftLeft') || held.has('ShiftRight');
    },
    get charging() { return chargeHeld; },
    get chargeTime() { return chargeTime; },
    addChargeTime(dt) { if (chargeHeld) chargeTime = Math.min(1.1, chargeTime + dt); },
    resetCharge() { chargeTime = 0; },
    mouse() { return mouse; },
    takeClick() {
      const c = mouse.click;
      mouse.click = null;
      return c;
    },
    takeActions() {
      const a = queued;
      queued = 0;
      return a;
    },
  };
}
