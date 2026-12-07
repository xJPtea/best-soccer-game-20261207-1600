// Senja Cup — keyboard input. WASD or arrows move, X passes, Space/Z shoots,
// Shift sprints (stamina), R restarts after full time, M mutes. Any key or
// mouse press ends demo mode and hands the nearest Senja outfielder to the
// player. Clicking the pitch also passes toward the click point's side.
export function createInput(canvas) {
  const input = {
    keys: new Set(),
    pressed: new Set(), // edge-triggered keys, drained once per frame
    anyInput: false, // set on the first real gesture (ends demo mode)
    click: null, // { x, y } of the latest pitch click, drained per frame
  };

  function markGesture() {
    input.anyInput = true;
  }

  window.addEventListener('keydown', (e) => {
    const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key)) e.preventDefault();
    if (!e.repeat) {
      input.keys.add(k);
      input.pressed.add(k);
    }
    markGesture();
  });
  window.addEventListener('keyup', (e) => {
    const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
    input.keys.delete(k);
  });
  window.addEventListener('blur', () => {
    input.keys.clear();
  });
  canvas.addEventListener('mousedown', (e) => {
    const r = canvas.getBoundingClientRect();
    const x = ((e.clientX - r.left) / r.width) * canvas.width;
    const y = ((e.clientY - r.top) / r.height) * canvas.height;
    input.click = { x, y };
    markGesture();
  });

  input.moveVector = function moveVector() {
    let x = 0;
    let y = 0;
    if (input.keys.has('a') || input.keys.has('ArrowLeft')) x -= 1;
    if (input.keys.has('d') || input.keys.has('ArrowRight')) x += 1;
    if (input.keys.has('w') || input.keys.has('ArrowUp')) y -= 1;
    if (input.keys.has('s') || input.keys.has('ArrowDown')) y += 1;
    if (x !== 0 && y !== 0) { x *= Math.SQRT1_2; y *= Math.SQRT1_2; }
    return { x, y };
  };

  input.wasPressed = function wasPressed(...names) {
    for (const n of names) if (input.pressed.has(n)) return true;
    return false;
  };

  input.endFrame = function endFrame() {
    input.pressed.clear();
    input.click = null;
  };

  return input;
}
