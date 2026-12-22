// Keyboard and mouse input. Driving keys are read as held state;
// action keys (item, pause, restart, mute, confirm) fire once per
// press through callbacks the main module supplies.

const DRIVE_KEYS = {
  ArrowUp: 'up', KeyW: 'up',
  ArrowDown: 'down', KeyS: 'down',
  ArrowLeft: 'left', KeyA: 'left',
  ArrowRight: 'right', KeyD: 'right',
  ShiftLeft: 'drift', ShiftRight: 'drift',
};

export function createInput(canvas, callbacks) {
  const held = { up: false, down: false, left: false, right: false, drift: false };
  let itemQueued = false;

  function onKeyDown(e) {
    const drive = DRIVE_KEYS[e.code];
    if (drive) {
      held[drive] = true;
      e.preventDefault();
      return;
    }
    if (e.repeat) return;
    if (e.code === 'Space') {
      itemQueued = true;
      e.preventDefault();
    } else if (e.code === 'KeyP' || e.code === 'Escape') callbacks.onPause();
    else if (e.code === 'KeyR') callbacks.onRestart();
    else if (e.code === 'KeyM') callbacks.onMute();
    else if (e.code === 'Enter') callbacks.onConfirm();
  }

  function onKeyUp(e) {
    const drive = DRIVE_KEYS[e.code];
    if (drive) held[drive] = false;
  }

  function toCanvas(e) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * canvas.width,
      y: ((e.clientY - rect.top) / rect.height) * canvas.height,
    };
  }

  function onClick(e) {
    const p = toCanvas(e);
    callbacks.onClick(p.x, p.y);
  }

  function onMove(e) {
    const p = toCanvas(e);
    callbacks.onHover(p.x, p.y);
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  canvas.addEventListener('click', onClick);
  canvas.addEventListener('mousemove', onMove);

  return {
    // The player's controls for one simulation step. The item press
    // is consumed exactly once, however many steps run this frame.
    controls() {
      const useItem = itemQueued;
      itemQueued = false;
      return {
        throttle: (held.up ? 1 : 0) - (held.down ? 1 : 0),
        steer: (held.right ? 1 : 0) - (held.left ? 1 : 0),
        drift: held.drift,
        useItem,
      };
    },
  };
}

export function insideRect(x, y, rect) {
  return x >= rect.x && x <= rect.x + rect.w && y >= rect.y && y <= rect.y + rect.h;
}
