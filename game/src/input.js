// Keyboard and mouse input. Held keys give a movement vector; one-shot presses
// (gather, eat, craft, attack, restart) are queued as flags and taken once by the loop,
// so a press between two frames is never lost and never counted twice. The mouse aims
// the axe: clicking swings toward the cursor, and the player faces the cursor while the
// pointer is over the canvas.

export const ACTION_RESTART = 1;
export const ACTION_MUTE = 2;
export const ACTION_PAUSE = 4;

const MOVE_KEYS = {
  KeyW: [0, -1], ArrowUp: [0, -1],
  KeyS: [0, 1], ArrowDown: [0, 1],
  KeyA: [-1, 0], ArrowLeft: [-1, 0],
  KeyD: [1, 0], ArrowRight: [1, 0],
};

export function createInput(canvas, onFirstGesture) {
  const held = new Set();
  let gather = false;
  let eat = false;
  let attack = false;
  let craftKind = null;
  let actions = 0;
  let mouseX = 0;
  let mouseY = 0;
  let mouseIn = false;
  let gestured = false;

  function gesture() {
    if (gestured) return;
    gestured = true;
    if (onFirstGesture) onFirstGesture();
  }

  window.addEventListener('keydown', (event) => {
    gesture();
    if (MOVE_KEYS[event.code]) {
      held.add(event.code);
      event.preventDefault();
      return;
    }
    if (event.repeat) return;
    if (event.code === 'KeyE') gather = true;
    else if (event.code === 'KeyQ') eat = true;
    else if (event.code === 'Space') attack = true;
    else if (event.code === 'Digit1') craftKind = 'campfire';
    else if (event.code === 'Digit2') craftKind = 'shelter';
    else if (event.code === 'Digit3') craftKind = 'torch';
    else if (event.code === 'Digit4') craftKind = 'stew';
    else if (event.code === 'KeyR') actions |= ACTION_RESTART;
    else if (event.code === 'KeyM') actions |= ACTION_MUTE;
    else if (event.code === 'KeyP' || event.code === 'Escape') actions |= ACTION_PAUSE;
    else return;
    event.preventDefault();
  });
  window.addEventListener('keyup', (event) => {
    held.delete(event.code);
  });
  window.addEventListener('blur', () => held.clear());

  canvas.addEventListener('pointerdown', (event) => {
    gesture();
    const rect = canvas.getBoundingClientRect();
    mouseX = event.clientX - rect.left;
    mouseY = event.clientY - rect.top;
    mouseIn = true;
    attack = true;
  });
  canvas.addEventListener('pointermove', (event) => {
    const rect = canvas.getBoundingClientRect();
    mouseX = event.clientX - rect.left;
    mouseY = event.clientY - rect.top;
    mouseIn = true;
  });
  canvas.addEventListener('pointerleave', () => {
    mouseIn = false;
  });

  return {
    /** Movement vector for this frame, from the held keys. */
    moveVector() {
      let x = 0;
      let y = 0;
      for (const code of held) {
        const vector = MOVE_KEYS[code];
        if (vector) {
          x += vector[0];
          y += vector[1];
        }
      }
      return { x, y };
    },
    /** Mouse position in canvas pixels, and whether the pointer is over the canvas. */
    mouse() {
      return { x: mouseX, y: mouseY, inside: mouseIn };
    },
    /** The one-shot presses since the last call. */
    takePresses() {
      const taken = {
        gather, eat, attack, craft: craftKind, actions,
      };
      gather = false;
      eat = false;
      attack = false;
      craftKind = null;
      actions = 0;
      return taken;
    },
  };
}
