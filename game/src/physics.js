// Starlight Cartographer — flight, scanning, collecting, docking.
// One job: the pure simulation step. It takes the ship, the system, the
// input and a time step, and returns the events the frame produced —
// no DOM, no canvas, so Node can run it headless to verify the game
// is winnable.
import { CONFIG } from './config.js';
import { missionComplete, missionProgress } from './world.js';

export function createShip(system) {
  const gate = system.stations[0];
  return {
    // Parked just off Meridian Gate, nose toward the first planet.
    x: gate.x + 90,
    y: gate.y + 60,
    vx: 0,
    vy: 0,
    angle: -0.6,
    fuel: CONFIG.shipFuelMax,
    hull: CONFIG.hullMax,
    score: 0,
    distance: 0,
    invulnerableUntil: 0,
    noDockUntil: 0,
    docked: null,
    dockTimer: 0,
    thrusting: false,
  };
}

function distance(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

// One simulation step. `events` collects what happened, in order:
// scan, chart, collect, anomaly, dock, refuel, damage, stranded, win.
export function stepShip(ship, system, input, dt, now, events) {
  const speed = Math.hypot(ship.vx, ship.vy);
  const dockedStation = ship.docked
    ? system.stations.find((s) => s.id === ship.docked)
    : null;

  // --- Steering and thrust. Mouse hold thrusts toward the pointer's
  // world position; keys rotate and thrust along the nose.
  let thrusting = false;
  if (input.mouseDown && input.mouseWorld) {
    const targetAngle = Math.atan2(
      input.mouseWorld.y - ship.y,
      input.mouseWorld.x - ship.x,
    );
    let diff = targetAngle - ship.angle;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    ship.angle += Math.max(-CONFIG.shipTurn * dt, Math.min(CONFIG.shipTurn * dt, diff));
    if (Math.abs(diff) < 0.6) thrusting = true;
  } else {
    if (input.left) ship.angle -= CONFIG.shipTurn * dt;
    if (input.right) ship.angle += CONFIG.shipTurn * dt;
    if (input.thrust) thrusting = true;
  }

  if (dockedStation) {
    // Docked: the ship is held still while the tanks fill.
    ship.vx = 0;
    ship.vy = 0;
    ship.dockTimer += dt;
    if (ship.fuel < CONFIG.shipFuelMax) {
      ship.fuel = Math.min(CONFIG.shipFuelMax, ship.fuel + 34 * dt);
      if (ship.fuel >= CONFIG.shipFuelMax) events.push({ type: 'refuel' });
    }
    if (ship.hull < CONFIG.hullMax && ship.dockTimer > 2) {
      ship.hull = CONFIG.hullMax;
      events.push({ type: 'repaired' });
    }
    // Leaving: thrust undocks, and the latch stays open for 2 seconds so
    // the ship can actually pull away instead of re-docking at once.
    if (thrusting && ship.fuel > 0) {
      ship.docked = null;
      ship.dockTimer = 0;
      ship.noDockUntil = now + 2;
      events.push({ type: 'undock' });
    }
    ship.thrusting = false;
    return { speed: 0 };
  }

  if (thrusting && ship.fuel > 0) {
    ship.vx += Math.cos(ship.angle) * CONFIG.shipThrust * dt;
    ship.vy += Math.sin(ship.angle) * CONFIG.shipThrust * dt;
    ship.fuel = Math.max(0, ship.fuel - CONFIG.fuelBurnPerSecond * dt);
    ship.thrusting = true;
  } else {
    ship.thrusting = false;
  }

  // Brake: a short retro burn, at the same fuel price as thrust.
  if (input.brake && ship.fuel > 0 && speed > 1) {
    const factor = Math.max(0, 1 - (CONFIG.shipThrust * dt) / speed);
    ship.vx *= factor;
    ship.vy *= factor;
    ship.fuel = Math.max(0, ship.fuel - CONFIG.fuelBurnPerSecond * dt * 0.6);
  }

  // Cap speed, then drift: space has no drag, so a coast costs nothing.
  const newSpeed = Math.hypot(ship.vx, ship.vy);
  if (newSpeed > CONFIG.shipMaxSpeed) {
    ship.vx = (ship.vx / newSpeed) * CONFIG.shipMaxSpeed;
    ship.vy = (ship.vy / newSpeed) * CONFIG.shipMaxSpeed;
  }
  ship.x += ship.vx * dt;
  ship.y += ship.vy * dt;
  ship.distance += Math.hypot(ship.vx, ship.vy) * dt;

  // Beyond the charted system there is nothing to come back to: a ship
  // that drifts this far out is lost, however much fuel it has left.
  // This also closes the soft-lock of drifting forever at high speed
  // with an empty tank.
  if (Math.hypot(ship.x, ship.y) > CONFIG.worldRadius + 1200) {
    events.push({ type: 'lost' });
  }

  // The sun is a wall of fire: touching it costs a hull and throws the
  // ship clear. It is a hazard, not an instant ending.
  const sunDist = distance(ship.x, ship.y, system.star.x, system.star.y);
  if (sunDist < system.star.radius + CONFIG.shipRadius) {
    if (now >= ship.invulnerableUntil) {
      ship.hull -= 1;
      // A longer grace after a sun graze: the bounce needs time to
      // carry the ship clear before anything can hit it again.
      ship.invulnerableUntil = now + 2.5;
      const push = Math.atan2(ship.y - system.star.y, ship.x - system.star.x);
      ship.vx = Math.cos(push) * 320;
      ship.vy = Math.sin(push) * 320;
      events.push({ type: 'damage', cause: 'grazed the sun', hull: ship.hull });
    }
  }

  // Planets: a hard bump costs hull and bounces the ship away.
  for (const planet of system.planets) {
    const d = distance(ship.x, ship.y, planet.x, planet.y);
    if (d < planet.radius + CONFIG.shipRadius) {
      if (now >= ship.invulnerableUntil) {
        ship.hull -= 1;
        ship.invulnerableUntil = now + 1.5;
        const push = Math.atan2(ship.y - planet.y, ship.x - planet.x);
        ship.vx = Math.cos(push) * 280;
        ship.vy = Math.sin(push) * 280;
        events.push({ type: 'damage', cause: `struck ${planet.name}`, hull: ship.hull });
      }
    }
  }

  // Asteroids: same treatment, smaller bounce.
  for (const rock of system.asteroids) {
    const d = distance(ship.x, ship.y, rock.x, rock.y);
    if (d < rock.radius + CONFIG.shipRadius - 4) {
      if (now >= ship.invulnerableUntil) {
        ship.hull -= 1;
        ship.invulnerableUntil = now + 1.5;
        const push = Math.atan2(ship.y - rock.y, ship.x - rock.x);
        ship.vx = Math.cos(push) * 180;
        ship.vy = Math.sin(push) * 180;
        events.push({ type: 'damage', cause: 'hit an asteroid', hull: ship.hull });
      }
    }
  }

  // Resource caches: fly through one to take it aboard.
  for (const planet of system.planets) {
    for (const node of planet.nodes) {
      if (node.collected) continue;
      if (distance(ship.x, ship.y, node.x, node.y) < node.radius + CONFIG.shipRadius + 6) {
        node.collected = true;
        ship.score += CONFIG.nodeScore;
        events.push({ type: 'collect', label: node.label, score: ship.score });
      }
    }
  }

  // Docking: slow and close to a station latches on — not while the
  // undock grace is still running.
  for (const station of system.stations) {
    const d = distance(ship.x, ship.y, station.x, station.y);
    if (now >= ship.noDockUntil && d < CONFIG.dockRange && Math.hypot(ship.vx, ship.vy) < CONFIG.dockSpeedMax) {
      ship.docked = station.id;
      ship.dockTimer = 0;
      events.push({ type: 'dock', name: station.name });
      break;
    }
  }

  // Out of fuel and barely moving, far from a station: stranded.
  const nearStation = system.stations.some(
    (s) => distance(ship.x, ship.y, s.x, s.y) < CONFIG.dockRange + 200,
  );
  if (ship.fuel <= 0 && Math.hypot(ship.vx, ship.vy) < 8 && !nearStation) {
    events.push({ type: 'stranded' });
  }

  if (ship.hull <= 0) events.push({ type: 'destroyed' });
  if (missionComplete(system)) events.push({ type: 'win' });

  return { speed: Math.hypot(ship.vx, ship.vy) };
}

// A scan pulse: charts the nearest uncharted planet in range, finds the
// nearest unfound signal in range, and always costs a little fuel.
// Returns what the scan found, or null when nothing was in range.
export function fireScan(ship, system, events) {
  if (ship.fuel < CONFIG.fuelScanCost) return null;
  ship.fuel = Math.max(0, ship.fuel - CONFIG.fuelScanCost);
  let found = null;

  let nearestPlanet = null;
  let nearestPlanetDist = Infinity;
  for (const planet of system.planets) {
    if (planet.charted) continue;
    const d = distance(ship.x, ship.y, planet.x, planet.y);
    if (d < CONFIG.scanRange + planet.radius && d < nearestPlanetDist) {
      nearestPlanet = planet;
      nearestPlanetDist = d;
    }
  }
  if (nearestPlanet) {
    nearestPlanet.charted = true;
    ship.score += CONFIG.chartScore;
    found = { type: 'chart', planet: nearestPlanet };
    events.push({ type: 'chart', planet: nearestPlanet, score: ship.score });
  }

  for (const anomaly of system.anomalies) {
    if (anomaly.found) continue;
    if (distance(ship.x, ship.y, anomaly.x, anomaly.y) < CONFIG.scanRange) {
      anomaly.found = true;
      ship.score += CONFIG.anomalyScore;
      events.push({ type: 'anomaly', name: anomaly.name, score: ship.score });
      if (!found) found = { type: 'anomaly', anomaly };
    }
  }

  if (!found) events.push({ type: 'scan-empty' });
  return found;
}

export { missionProgress };
