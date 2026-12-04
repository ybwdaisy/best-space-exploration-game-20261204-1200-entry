// Starlight Cartographer — the game loop and state machine.
// One job: own the run (title → playing → paused / over / won), run the
// simulation and the render each frame, and keep the score, log and
// mission clock. Everything it draws comes from render.js; everything
// it simulates comes from physics.js.
import { CONFIG } from './config.js';
import { createAudio } from './audio.js';
import { createInput } from './input.js';
import { createShip, fireScan, stepShip } from './physics.js';
import { drawFrame, formatTime } from './render.js';
import { applyShot } from './shots.js';
import { createSystem, missionComplete, missionProgress } from './world.js';

const params = new URLSearchParams(window.location.search);
const seed = Number(params.get('seed')) || 7;
const shotName = params.get('shot') || '';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusLine = document.getElementById('status');
const audio = createAudio();
const input = createInput(canvas);

const game = {
  state: 'title',
  system: createSystem(seed),
  ship: null,
  time: 0,
  elapsed: 0,
  speed: 0,
  scanCooldown: 0,
  scanPulse: null,
  log: [],
  progress: null,
  endReason: null,
  finalStats: null,
  timeText: '00:00',
};

game.ship = createShip(game.system);
game.progress = missionProgress(game.system);

function logLine(text) {
  game.log.push(text);
  if (game.log.length > 5) game.log.shift();
  if (statusLine) statusLine.textContent = text;
}

function resetRun() {
  game.system = createSystem(seed);
  game.ship = createShip(game.system);
  game.time = 0;
  game.elapsed = 0;
  game.speed = 0;
  game.scanCooldown = 0;
  game.scanPulse = null;
  game.log = [];
  game.progress = missionProgress(game.system);
  game.endReason = null;
  game.finalStats = null;
  game.state = 'playing';
  logLine('Launched from Meridian Gate. Six worlds uncharted.');
  logLine('Scan planets in range — SPACE — and bring home 10 caches.');
}

game.computeFinalStats = () => {
  const progress = missionProgress(game.system);
  const chartScore = progress.charted * CONFIG.chartScore;
  const cargoScore = progress.cargo * CONFIG.nodeScore;
  const signalScore = progress.signals * CONFIG.anomalyScore;
  const timeBonus = Math.max(0, Math.round(CONFIG.timeBonusStart - game.elapsed));
  const score = chartScore + cargoScore + signalScore + timeBonus;
  return {
    score,
    chartScore,
    cargoScore,
    signalScore,
    timeBonus,
    timeText: formatTime(game.elapsed),
    distance: Math.round(game.ship.distance),
    hull: game.ship.hull,
  };
};

function handleEvents(events) {
  for (const event of events) {
    if (event.type === 'chart') {
      logLine(`Charted ${event.planet.name} — ${event.planet.discovery.split('—')[1]?.trim() || event.planet.discovery} +${CONFIG.chartScore}`);
      audio.discovery();
    } else if (event.type === 'collect') {
      logLine(`Collected ${event.label} cache. +${CONFIG.nodeScore}`);
      audio.pickup();
    } else if (event.type === 'anomaly') {
      logLine(`Deep-space ${event.name} decoded — an old beacon, still singing. +${CONFIG.anomalyScore}`);
      audio.discovery();
    } else if (event.type === 'scan-empty') {
      logLine('Scan: nothing new in range. Fly closer to a world or a signal.');
    } else if (event.type === 'dock') {
      logLine(`Docked at ${event.name} — tanks filling, hull patching.`);
      audio.dock();
    } else if (event.type === 'refuel') {
      logLine('Tanks full. Fly safe, Cartographer.');
    } else if (event.type === 'repaired') {
      logLine('Hull patched at the station.');
    } else if (event.type === 'damage') {
      logLine(`Hull hit — ${event.cause}. Hull ${Math.max(0, event.hull)}/${CONFIG.hullMax}.`);
      audio.thud();
    } else if (event.type === 'lost' && game.state === 'playing') {
      game.state = 'over';
      game.endReason = 'lost';
      logLine('Drifted beyond the charted system. The run ends here.');
      audio.stopThrust();
    } else if (event.type === 'stranded' && game.state === 'playing') {
      game.state = 'over';
      game.endReason = 'stranded';
      logLine('Out of fuel, adrift. The run ends here.');
      audio.stopThrust();
    } else if (event.type === 'destroyed' && game.state === 'playing') {
      game.state = 'over';
      game.endReason = 'destroyed';
      logLine('Hull lost. The Cartographer is gone.');
      audio.stopThrust();
    } else if (event.type === 'win' && game.state === 'playing') {
      game.state = 'won';
      game.finalStats = game.computeFinalStats();
      game.ship.score = game.finalStats.score;
      logLine('SYSTEM CHARTED — all six worlds mapped. Mission complete.');
      audio.fanfare();
      audio.stopThrust();
    }
  }
}

function resize() {
  const ratio = window.devicePixelRatio || 1;
  canvas.width = Math.floor(window.innerWidth * ratio);
  canvas.height = Math.floor(window.innerHeight * ratio);
  canvas.style.width = `${window.innerWidth}px`;
  canvas.style.height = `${window.innerHeight}px`;
  ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
}
window.addEventListener('resize', resize);
resize();

// The camera follows the ship, clamped to the system, zoomed so a planet
// and its caches fit in frame with room to read the map.
function buildView() {
  const width = window.innerWidth;
  const height = window.innerHeight;
  const zoom = Math.min(width / 1500, height / 950) * CONFIG.cameraZoom;
  const cameraX = Math.max(-CONFIG.worldRadius, Math.min(CONFIG.worldRadius, game.ship.x));
  const cameraY = Math.max(-CONFIG.worldRadius, Math.min(CONFIG.worldRadius, game.ship.y));
  return {
    width,
    height,
    zoom,
    cameraX,
    cameraY,
    centerX: width / 2,
    centerY: height / 2,
    scanPulse: game.scanPulse && game.time - game.scanPulse.startedAt < 1 ? game.scanPulse : null,
    toScreen(wx, wy) {
      return {
        x: (wx - cameraX) * zoom + width / 2,
        y: (wy - cameraY) * zoom + height / 2,
      };
    },
    toWorld(sx, sy) {
      return {
        x: (sx - width / 2) / zoom + cameraX,
        y: (sy - height / 2) / zoom + cameraY,
      };
    },
  };
}

let lastTimestamp = 0;
function frame(timestamp) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, lastTimestamp ? (timestamp - lastTimestamp) / 1000 : 0.016);
  lastTimestamp = timestamp;
  game.time += dt;
  const edges = input.consumeEdges();

  if (input.mute !== game.muted) {
    game.muted = input.mute;
    audio.setMuted(input.mute);
  }

  if (edges.pause && (game.state === 'playing' || game.state === 'paused')) {
    game.state = game.state === 'playing' ? 'paused' : 'playing';
    audio.stopThrust();
  }
  if (input.restart && game.state !== 'title') resetRun();

  if (game.state === 'title') {
    if (edges.start) {
      audio.unlock();
      resetRun();
    }
  } else if (game.state === 'playing') {
    game.elapsed += dt;
    game.timeText = formatTime(game.elapsed);
    if (game.scanCooldown > 0) game.scanCooldown -= dt;

    // Mouse world position, for hold-to-fly toward the pointer.
    const view = buildView();
    const mouseWorld = input.mouseDown ? view.toWorld(input.mouseX, input.mouseY) : null;
    const stepInput = {
      thrust: input.thrust,
      left: input.left,
      right: input.right,
      brake: input.brake,
      mouseDown: input.mouseDown,
      mouseWorld,
    };
    const events = [];
    const result = stepShip(game.ship, game.system, stepInput, dt, game.time, events);
    game.speed = result.speed;
    game.progress = missionProgress(game.system);

    if (edges.scan && game.scanCooldown <= 0) {
      game.scanCooldown = CONFIG.scanCooldownSeconds;
      game.scanPulse = { startedAt: game.time };
      audio.scanPing();
      fireScan(game.ship, game.system, events);
      game.progress = missionProgress(game.system);
    }
    if (game.ship.thrusting) audio.startThrust();
    else audio.stopThrust();

    handleEvents(events);
  }

  const view = buildView();
  drawFrame(ctx, view, game);
}

// Screenshot scenes: a fixed, readable state, rendered by the real loop.
if (shotName) {
  game.log = [];
  applyShot(game, shotName);
  game.time = 2.4;
  resize();
  drawFrame(ctx, buildView(), game);
  if (statusLine) statusLine.textContent = game.log[game.log.length - 1] || '';
} else {
  game.log = ['Cartographer ready. Meridian system, six worlds uncharted.'];
  requestAnimationFrame(frame);
}
