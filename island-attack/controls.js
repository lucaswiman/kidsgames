/** Arrow keys (or WASD) and, on touch screens, a joystick that appears wherever you put a finger. */
const KEY_DIRECTIONS = {
  ArrowLeft: { x: -1, y: 0 },
  ArrowRight: { x: 1, y: 0 },
  ArrowUp: { x: 0, y: -1 },
  ArrowDown: { x: 0, y: 1 },
  KeyA: { x: -1, y: 0 },
  KeyD: { x: 1, y: 0 },
  KeyW: { x: 0, y: -1 },
  KeyS: { x: 0, y: 1 },
};
export const STICK_RADIUS = 18; // Game pixels.
const STICK_DEAD_ZONE = 3; // Ignore tiny wobbles of a resting finger.

/**
 * toGame turns a pointer event into a {x, y} spot on the game screen.
 * onPress is called with {code} for a key press and {point} for a tap or click.
 */
export function createControls({ toGame, onPress }) {
  const heldKeys = new Set();
  let stick = null; // {id, origin, tip} while a finger is down.

  window.addEventListener('keydown', event => {
    if (event.metaKey || event.ctrlKey || event.altKey) {
      return;
    }
    if (KEY_DIRECTIONS[event.code] || event.code === 'Space') {
      event.preventDefault(); // Don't scroll the page.
    }
    if (!event.repeat) {
      heldKeys.add(event.code);
      onPress({ code: event.code });
    }
  });
  window.addEventListener('keyup', event => heldKeys.delete(event.code));

  window.addEventListener('pointerdown', event => {
    const point = toGame(event);
    if (!stick) {
      stick = { id: event.pointerId, origin: point, tip: point };
    }
    onPress({ point });
  });
  window.addEventListener('pointermove', event => {
    if (!stick || event.pointerId !== stick.id) {
      return;
    }
    const tip = toGame(event);
    const dx = tip.x - stick.origin.x;
    const dy = tip.y - stick.origin.y;
    const distance = Math.hypot(dx, dy);
    if (distance > STICK_RADIUS) {
      // The joystick follows a finger that slides too far, so turning around is always quick.
      const extra = 1 - STICK_RADIUS / distance;
      stick.origin = { x: stick.origin.x + dx * extra, y: stick.origin.y + dy * extra };
    }
    stick.tip = tip;
  });
  const releaseStick = event => {
    if (stick && event.pointerId === stick.id) {
      stick = null;
    }
  };
  window.addEventListener('pointerup', releaseStick);
  window.addEventListener('pointercancel', releaseStick);

  // Key and finger releases aren't reported while the game is in the background.
  window.addEventListener('blur', () => {
    heldKeys.clear();
    stick = null;
  });

  return {
    getStick: () => stick,
    getMove() {
      if (stick) {
        const move = { x: stick.tip.x - stick.origin.x, y: stick.tip.y - stick.origin.y };
        if (Math.hypot(move.x, move.y) > STICK_DEAD_ZONE) {
          return move;
        }
      }
      const move = { x: 0, y: 0 };
      for (const [code, direction] of Object.entries(KEY_DIRECTIONS)) {
        if (heldKeys.has(code)) {
          move.x += direction.x;
          move.y += direction.y;
        }
      }
      return move;
    },
  };
}
