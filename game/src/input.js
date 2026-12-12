// Keyboard and mouse: WASD / arrows walk (held keys keep walking),
// Shift hurries, and clicking any corridor charts a walk to it.

const KEY_DIRS = {
  ArrowUp: { dx: 0, dy: -1 }, KeyW: { dx: 0, dy: -1 },
  ArrowRight: { dx: 1, dy: 0 }, KeyD: { dx: 1, dy: 0 },
  ArrowDown: { dx: 0, dy: 1 }, KeyS: { dx: 0, dy: 1 },
  ArrowLeft: { dx: -1, dy: 0 }, KeyA: { dx: -1, dy: 0 },
};

export function createInput({ onWalkTo, onAction }) {
  const held = [];
  let hurry = false;

  window.addEventListener('keydown', (event) => {
    if (event.code === 'ShiftLeft' || event.code === 'ShiftRight') hurry = true;
    const dir = KEY_DIRS[event.code];
    if (dir) {
      event.preventDefault();
      if (!held.some((h) => h.code === event.code)) held.push({ code: event.code, ...dir });
      onAction('manual-walk');
      return;
    }
    if (event.repeat) return;
    if (event.code === 'KeyH') onAction('hint');
    if (event.code === 'KeyR') onAction('restart');
    if (event.code === 'KeyP' || event.code === 'Escape') onAction('pause');
    if (event.code === 'KeyM') onAction('sound');
    if (event.code === 'Enter' || event.code === 'Space') onAction('confirm');
  });

  window.addEventListener('keyup', (event) => {
    if (event.code === 'ShiftLeft' || event.code === 'ShiftRight') hurry = false;
    const index = held.findIndex((h) => h.code === event.code);
    if (index >= 0) held.splice(index, 1);
  });

  return {
    heldDirection() {
      return held.length ? held[held.length - 1] : null;
    },
    isHurrying() { return hurry; },
    clickCell(cell) { onWalkTo(cell); },
  };
}
