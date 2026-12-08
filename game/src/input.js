// Emberfield Cup — keyboard + mouse input, one job: turn raw events into
// a clean per-frame intent the game loop can read. No game logic lives here.

export function createInput(canvas) {
  const keys = new Set();
  const state = {
    moveX: 0,
    moveY: 0,
    shootPressed: false,
    passPressed: false,
    sprint: false,
    mouseX: 0,
    mouseY: 0,
    mouseShoot: false, // set on click, consumed by the game loop
    anyInputYet: false, // the game auto-plays until the player touches a control
  };

  const KEYMAP = {
    ArrowUp: 'up', KeyW: 'up',
    ArrowDown: 'down', KeyS: 'down',
    ArrowLeft: 'left', KeyA: 'left',
    ArrowRight: 'right', KeyD: 'right',
    Space: 'shoot', KeyJ: 'shoot',
    KeyK: 'pass', KeyX: 'pass',
    ShiftLeft: 'sprint', ShiftRight: 'sprint',
  };

  function markUsed() { state.anyInputYet = true; }

  window.addEventListener('keydown', (event) => {
    const action = KEYMAP[event.code];
    if (!action) return;
    event.preventDefault();
    markUsed();
    if (action === 'shoot' && !keys.has('shoot')) state.shootPressed = true;
    if (action === 'pass' && !keys.has('pass')) state.passPressed = true;
    keys.add(action);
  });
  window.addEventListener('keyup', (event) => {
    const action = KEYMAP[event.code];
    if (action) keys.delete(action);
  });
  window.addEventListener('blur', () => keys.clear());

  canvas.addEventListener('mousemove', (event) => {
    const rect = canvas.getBoundingClientRect();
    state.mouseX = ((event.clientX - rect.left) / rect.width) * canvas.width;
    state.mouseY = ((event.clientY - rect.top) / rect.height) * canvas.height;
  });
  canvas.addEventListener('mousedown', (event) => {
    if (event.button !== 0) return;
    const rect = canvas.getBoundingClientRect();
    state.mouseX = ((event.clientX - rect.left) / rect.width) * canvas.width;
    state.mouseY = ((event.clientY - rect.top) / rect.height) * canvas.height;
    state.mouseShoot = true;
    markUsed();
  });

  // Read once per frame: movement vector, edge-triggered actions, sprint.
  state.poll = () => {
    state.moveX = (keys.has('right') ? 1 : 0) - (keys.has('left') ? 1 : 0);
    state.moveY = (keys.has('down') ? 1 : 0) - (keys.has('up') ? 1 : 0);
    const len = Math.hypot(state.moveX, state.moveY);
    if (len > 0) { state.moveX /= len; state.moveY /= len; }
    state.sprint = keys.has('sprint');
    const out = {
      moveX: state.moveX, moveY: state.moveY,
      shoot: state.shootPressed, pass: state.passPressed,
      sprint: state.sprint, mouseShoot: state.mouseShoot,
      mouseX: state.mouseX, mouseY: state.mouseY,
    };
    state.shootPressed = false;
    state.passPressed = false;
    state.mouseShoot = false;
    return out;
  };

  return state;
}
