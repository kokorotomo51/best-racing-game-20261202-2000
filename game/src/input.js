// Keyboard and mouse state: held keys, pressed-this-frame edges and the
// mouse position in canvas pixels, so menus click and cars steer from one
// small state object.
export function createInput(canvas) {
  const input = {
    keys: new Set(),
    pressed: new Set(),
    mouseX: 0,
    mouseY: 0,
    mouseClicked: false,
    mouseDown: false,
  };
  window.addEventListener('keydown', (event) => {
    if (event.repeat) return;
    input.keys.add(event.code);
    input.pressed.add(event.code);
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(event.code)) {
      event.preventDefault();
    }
  });
  window.addEventListener('keyup', (event) => {
    input.keys.delete(event.code);
  });
  window.addEventListener('blur', () => {
    input.keys.clear();
    input.pressed.clear();
    input.mouseDown = false;
  });
  canvas.addEventListener('mousemove', (event) => {
    const rect = canvas.getBoundingClientRect();
    input.mouseX = event.clientX - rect.left;
    input.mouseY = event.clientY - rect.top;
  });
  canvas.addEventListener('mousedown', (event) => {
    const rect = canvas.getBoundingClientRect();
    input.mouseX = event.clientX - rect.left;
    input.mouseY = event.clientY - rect.top;
    input.mouseDown = true;
    input.mouseClicked = true;
  });
  window.addEventListener('mouseup', () => {
    input.mouseDown = false;
  });
  return input;
}

/** Clear the edges after a frame has consumed them. */
export function endFrameInput(input) {
  input.pressed.clear();
  input.mouseClicked = false;
}

export function keyDown(input, code) {
  return input.keys.has(code);
}

export function keyPressed(input, code) {
  return input.pressed.has(code);
}

/** Steering, throttle and brake from the held keys, one shape for everyone. */
export function readDriveInput(input) {
  const left = keyDown(input, 'ArrowLeft') || keyDown(input, 'KeyA');
  const right = keyDown(input, 'ArrowRight') || keyDown(input, 'KeyD');
  const up = keyDown(input, 'ArrowUp') || keyDown(input, 'KeyW');
  const down = keyDown(input, 'ArrowDown') || keyDown(input, 'KeyS');
  return {
    throttle: up ? 1 : 0,
    brake: down ? 1 : 0,
    steer: (left ? -1 : 0) + (right ? 1 : 0),
    drift: keyDown(input, 'Space'),
  };
}

/** Did the mouse click inside this canvas rectangle this frame? */
export function clickedIn(input, x, y, w, h) {
  return input.mouseClicked
    && input.mouseX >= x && input.mouseX <= x + w
    && input.mouseY >= y && input.mouseY <= y + h;
}

/** Is the mouse hovering this canvas rectangle? */
export function hovering(input, x, y, w, h) {
  return input.mouseX >= x && input.mouseX <= x + w
    && input.mouseY >= y && input.mouseY <= y + h;
}
