// Starlight Cartographer — keyboard and mouse.
// One job: turn raw DOM events into one small state object the game loop
// reads every frame, so the rest of the game never touches the DOM.
export function createInput(canvas) {
  const input = {
    thrust: false,
    left: false,
    right: false,
    brake: false,
    scan: false,
    pause: false,
    mute: false,
    restart: false,
    start: false,
    // Mouse: holding the button thrusts toward the pointer.
    mouseDown: false,
    mouseX: 0,
    mouseY: 0,
    mouseMoved: false,
    // Edge-triggered presses, consumed by the loop once each.
    pressedScan: false,
    pressedPause: false,
    pressedStart: false,
  };

  const keyMap = {
    ArrowUp: 'thrust',
    KeyW: 'thrust',
    ArrowLeft: 'left',
    KeyA: 'left',
    ArrowRight: 'right',
    KeyD: 'right',
    ArrowDown: 'brake',
    KeyS: 'brake',
  };

  function onKeyDown(event) {
    const field = keyMap[event.code];
    if (field) {
      input[field] = true;
      event.preventDefault();
      return;
    }
    if (event.code === 'Space') {
      input.scan = true;
      input.pressedScan = true;
      event.preventDefault();
    } else if (event.code === 'KeyP') {
      input.pressedPause = true;
    } else if (event.code === 'KeyM') {
      input.mute = !input.mute;
    } else if (event.code === 'KeyR') {
      input.restart = true;
    } else if (event.code === 'Enter') {
      input.pressedStart = true;
      event.preventDefault();
    }
  }

  function onKeyUp(event) {
    const field = keyMap[event.code];
    if (field) input[field] = false;
    if (event.code === 'Space') input.scan = false;
    if (event.code === 'KeyR') input.restart = false;
  }

  function onMouseMove(event) {
    const rect = canvas.getBoundingClientRect();
    input.mouseX = event.clientX - rect.left;
    input.mouseY = event.clientY - rect.top;
    input.mouseMoved = true;
  }

  function onMouseDown(event) {
    onMouseMove(event);
    input.mouseDown = true;
    input.pressedStart = true;
  }

  function onMouseUp() {
    input.mouseDown = false;
  }

  function onBlur() {
    input.thrust = false;
    input.left = false;
    input.right = false;
    input.brake = false;
    input.mouseDown = false;
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  canvas.addEventListener('mousemove', onMouseMove);
  canvas.addEventListener('mousedown', onMouseDown);
  window.addEventListener('mouseup', onMouseUp);
  window.addEventListener('blur', onBlur);

  // The loop calls this after reading the edge presses, so each press
  // fires exactly once.
  input.consumeEdges = () => {
    const edges = {
      scan: input.pressedScan,
      pause: input.pressedPause,
      start: input.pressedStart,
    };
    input.pressedScan = false;
    input.pressedPause = false;
    input.pressedStart = false;
    return edges;
  };

  return input;
}
