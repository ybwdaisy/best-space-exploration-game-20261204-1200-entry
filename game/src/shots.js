// Starlight Cartographer — scripted scenes for screenshots, and the
// autopilot the Node verification run steers with.
// One job: put the game into a chosen readable state on demand, so a
// screenshot is a real render of the game's own code, not a mock-up.
import { CONFIG } from './config.js';
import { fireScan } from './physics.js';
import { missionProgress } from './world.js';

// Place the ship near a planet with its caches in view, mid-flight.
function placeNearPlanet(game, planetId, offsetAngle) {
  const planet = game.system.planets.find((p) => p.id === planetId);
  const ship = game.ship;
  ship.x = planet.x + Math.cos(offsetAngle) * (planet.radius + 260);
  ship.y = planet.y + Math.sin(offsetAngle) * (planet.radius + 260);
  ship.vx = 120;
  ship.vy = -40;
  ship.angle = Math.atan2(planet.y - ship.y, planet.x - ship.x);
  ship.fuel = 78;
  ship.thrusting = true;
  return planet;
}

// Build one named scene. Returns the log lines the scene should show.
export function applyShot(game, shotName) {
  const events = [];
  if (shotName === 'title') {
    game.state = 'title';
    game.log = ['Cartographer ready. Meridian system, six worlds uncharted.'];
    return;
  }
  if (shotName === 'play') {
    game.state = 'playing';
    const planet = placeNearPlanet(game, 'ilyra', -2.2);
    game.log = [
      'Charted THESSA — cryo-ice under a cracked shell. +150',
      'Collected cryo-ice cache. +50',
      `Approaching ${planet.name} — scan when in range.`,
    ];
    game.system.planets.find((p) => p.id === 'thessa').charted = true;
    game.system.planets.find((p) => p.id === 'thessa').nodes[0].collected = true;
    game.ship.score = 200;
    game.progress = missionProgress(game.system);
    return;
  }
  if (shotName === 'scan') {
    game.state = 'playing';
    const planet = placeNearPlanet(game, 'kethra', 2.6);
    game.ship.fuel = 64;
    // Fire a real scan: it charts Kethra and spends real fuel.
    game.scanCooldown = 0;
    fireScan(game.ship, game.system, events);
    game.scanPulse = { startedAt: game.time };
    game.log = [
      'Charted THESSA — cryo-ice under a cracked shell. +150',
      'Collected ring-ice cache. +50',
      'Charted KETHRA — ring ice, pure and old. +150',
    ];
    game.system.planets.find((p) => p.id === 'thessa').charted = true;
    game.system.planets.find((p) => p.id === 'kethra').nodes[0].collected = true;
    game.ship.score = 350;
    game.progress = missionProgress(game.system);
    return;
  }
  if (shotName === 'win') {
    game.state = 'won';
    for (const planet of game.system.planets) {
      planet.charted = true;
      for (const node of planet.nodes) node.collected = true;
    }
    game.ship.x = 0;
    game.ship.y = -700;
    game.ship.vx = 0;
    game.ship.vy = 0;
    game.ship.fuel = 41;
    game.ship.score = 1450;
    game.ship.distance = 18400;
    game.elapsed = 482;
    game.progress = missionProgress(game.system);
    game.finalStats = game.computeFinalStats();
    game.log = ['Charted NYX — void crystals hum in the dark. +150', 'SYSTEM CHARTED — all six worlds mapped.'];
    return;
  }
  // Unknown scene: fall back to plain play.
  applyShot(game, 'play');
}

// --- Autopilot: steer toward the nearest unfinished objective, scan
// when close, dock when fuel runs low. Used only by the headless
// verification run; the browser game never calls it.
export function autopilotInput(game) {
  const ship = game.ship;
  const input = { thrust: false, left: false, right: false, brake: false, mouseDown: false, mouseWorld: null };
  const progress = missionProgress(game.system);

  // Escape first: too close to a planet's surface, the only correct move
  // is straight away from it until clear. No target, no dodge and no
  // braking matters until the ship is out of the danger zone.
  const closePlanet = game.system.planets.find(
    (p) => Math.hypot(p.x - ship.x, p.y - ship.y) < p.radius + 60,
  );
  if (closePlanet && !ship.docked) {
    const away = Math.atan2(ship.y - closePlanet.y, ship.x - closePlanet.x);
    let diff = away - ship.angle;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    if (diff > 0.15) input.right = true;
    else if (diff < -0.15) input.left = true;
    else input.thrust = true;
    return input;
  }

  // Escape from a rock the same way: a bounce can throw the ship into
  // a cluster, and the only correct move is straight away from the
  // nearest rock until clear.
  const closeRock = game.system.asteroids.find(
    (r) => Math.hypot(r.x - ship.x, r.y - ship.y) < r.radius + 50,
  );
  if (closeRock && !ship.docked) {
    const away = Math.atan2(ship.y - closeRock.y, ship.x - closeRock.x);
    let diff = away - ship.angle;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    if (diff > 0.15) input.right = true;
    else if (diff < -0.15) input.left = true;
    else input.thrust = true;
    return input;
  }

  // Low fuel: head for the nearest station early — reaching it still
  // costs fuel, so 45 is the margin, not 22.
  if (ship.fuel < 45 && !ship.docked) {
    return steerTo(game, nearestStation(game), input, 60);
  }

  // Next objective: nearest uncharted planet, else nearest uncollected node.
  let target = null;
  let best = Infinity;
  for (const planet of game.system.planets) {
    if (!planet.charted) {
      const d = Math.hypot(planet.x - ship.x, planet.y - ship.y);
      if (d < best) {
        best = d;
        target = { x: planet.x, y: planet.y, radius: planet.radius, scan: true, planetId: planet.id };
      }
    }
  }
  if (!target) {
    for (const planet of game.system.planets) {
      for (const node of planet.nodes) {
        if (node.collected) continue;
        const d = Math.hypot(node.x - ship.x, node.y - ship.y);
        if (d < best) {
          best = d;
          target = { x: node.x, y: node.y, radius: node.radius, scan: false };
        }
      }
    }
  }
  if (!target) return input;
  // The sun is a wall of fire: never plot a straight leg through it.
  // If the direct line passes within the danger zone, detour to a
  // waypoint on a wide circle around the sun, on the target's side.
  const sunClearance = segmentPointDistance(ship.x, ship.y, target.x, target.y, 0, 0);
  if (sunClearance < 380) {
    const shipAngle = Math.atan2(ship.y, ship.x);
    const targetAngle = Math.atan2(target.y, target.x);
    let diff = targetAngle - shipAngle;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    const waypointAngle = shipAngle + Math.sign(diff || 1) * 0.9;
    target = {
      x: Math.cos(waypointAngle) * 430,
      y: Math.sin(waypointAngle) * 430,
      radius: 20,
      scan: false,
    };
  }
  // Obstacle dodge: a waypoint beside anything sitting on the plotted
  // leg, held until the ship passes it — a heading nudge weaves back
  // into the rock, a waypoint does not. The dodge state lives on the
  // game object, so the caller must pass the same object every step.
  if (game.dodge) {
    const d = Math.hypot(game.dodge.x - ship.x, game.dodge.y - ship.y);
    // Past the threat when the ship is beyond it along the leg: the dot
    // product is positive past it, negative while still approaching —
    // the sign was backwards here once, which cleared every dodge on
    // the next frame and had the ship chase a waypoint that kept moving.
    const passed = (ship.x - game.dodge.ox) * game.dodge.px + (ship.y - game.dodge.oy) * game.dodge.py > 60;
    if (d < 80 || passed) game.dodge = null;
    else return steerTo(game, { x: game.dodge.x, y: game.dodge.y, radius: 20 }, input, 0);
  }
  const dodge = findDodgeWaypoint(game, target);
  if (dodge) {
    game.dodge = dodge;
    return steerTo(game, { x: dodge.x, y: dodge.y, radius: 20 }, input, 0);
  }
  return steerTo(game, target, input, target.scan ? CONFIG.scanRange * 0.55 : 0);
}

// Anything sitting on the leg ship→target — or on the ship's current
// velocity line, which is where it is actually going while it turns —
// close enough to matter: return a waypoint beside it, on the side the
// target already favours.
function findDodgeWaypoint(game, target) {
  const ship = game.ship;
  // Only the plotted leg is checked: the velocity line points where the
  // ship is going while it turns, which is usually not where the target
  // is, and dodging rocks on it pulled the ship sideways into the belts
  // it was trying to cross.
  const segments = [{ ax: ship.x, ay: ship.y, bx: target.x, by: target.y }];
  let threat = null;
  let threatMargin = Infinity;
  let threatDirX = 0;
  let threatDirY = 0;
  for (const segment of segments) {
    const pathX = segment.bx - segment.ax;
    const pathY = segment.by - segment.ay;
    const pathLen = Math.hypot(pathX, pathY) || 1;
    const dirX = pathX / pathLen;
    const dirY = pathY / pathLen;
    const consider = (ox, oy, radius, margin, skipNear) => {
      const toX = ox - ship.x;
      const toY = oy - ship.y;
      const along = toX * dirX + toY * dirY;
      if (along < 0 || along > 1600) return;
      // Already beside a planet: the ship is leaving it, not flying into
      // it. Treating it as a threat here plants dodge waypoints on its
      // surface and pins the ship against it, hit after hit. Rocks get
      // no such pass: a rock beside the ship is still a rock to dodge.
      if (skipNear && Math.hypot(toX, toY) < radius + 130) return;
      const clearance = segmentPointDistance(segment.ax, segment.ay, segment.bx, segment.by, ox, oy) - radius;
      if (clearance < CONFIG.shipRadius + margin && clearance < threatMargin) {
        threatMargin = clearance;
        threat = { x: ox, y: oy, radius, isPlanet: skipNear };
        threatDirX = dirX;
        threatDirY = dirY;
      }
    };
    for (const rock of game.system.asteroids) consider(rock.x, rock.y, rock.radius, 70, false);
    for (const planet of game.system.planets) {
      if (target.planetId === planet.id) continue;
      consider(planet.x, planet.y, planet.radius, 110, true);
    }
  }
  if (!threat) return null;
  const toX = threat.x - ship.x;
  const toY = threat.y - ship.y;
  const cross = threatDirX * toY - threatDirY * toX;
  const preferredSide = cross >= 0 ? 1 : -1;
  // A waypoint beside the threat is only good if the waypoint itself is
  // clear and the leg to it is clear: a point 146 from one rock can sit
  // 150 from the next rock, and the ship then flies into that one.
  // Try both sides and two offsets; take the first fully clear point.
  const baseOffset = threat.isPlanet ? threat.radius + 220 : threat.radius + 130;
  const forward = threat.isPlanet ? baseOffset * 0.6 : 0;
  for (const side of [preferredSide, -preferredSide]) {
    for (const offset of [baseOffset, baseOffset * 2]) {
      const perpX = -threatDirY * side;
      const perpY = threatDirX * side;
      const wx = threat.x + perpX * offset + threatDirX * forward;
      const wy = threat.y + perpY * offset + threatDirY * forward;
      if (waypointClear(game, ship, wx, wy)) {
        return { x: wx, y: wy, ox: threat.x, oy: threat.y, px: threatDirX, py: threatDirY };
      }
    }
  }
  return null;
}

// A waypoint is usable when no rock or planet sits on it and no rock or
// planet sits on the leg the ship will fly to reach it.
function waypointClear(game, ship, wx, wy) {
  for (const rock of game.system.asteroids) {
    if (Math.hypot(rock.x - wx, rock.y - wy) < rock.radius + 60) return false;
    if (segmentPointDistance(ship.x, ship.y, wx, wy, rock.x, rock.y) < rock.radius + 40) return false;
  }
  for (const planet of game.system.planets) {
    if (Math.hypot(planet.x - wx, planet.y - wy) < planet.radius + 90) return false;
    if (segmentPointDistance(ship.x, ship.y, wx, wy, planet.x, planet.y) < planet.radius + 80) return false;
  }
  if (Math.hypot(wx, wy) < 300) return false;
  return true;
}

// Distance from a point to the segment (ax,ay)-(bx,by).
function segmentPointDistance(ax, ay, bx, by, px, py) {
  const dx = bx - ax;
  const dy = by - ay;
  const lengthSq = dx * dx + dy * dy;
  let t = lengthSq === 0 ? 0 : ((px - ax) * dx + (py - ay) * dy) / lengthSq;
  t = Math.max(0, Math.min(1, t));
  const closestX = ax + t * dx;
  const closestY = ay + t * dy;
  return Math.hypot(px - closestX, py - closestY);
}

function nearestStation(game) {
  const ship = game.ship;
  let best = null;
  let bestDist = Infinity;
  for (const station of game.system.stations) {
    const d = Math.hypot(station.x - ship.x, station.y - ship.y);
    if (d < bestDist) {
      bestDist = d;
      best = station;
    }
  }
  return { x: best.x, y: best.y, radius: best.radius };
}

function steerTo(game, target, input, stopDistance) {
  const ship = game.ship;
  const dx = target.x - ship.x;
  const dy = target.y - ship.y;
  const dist = Math.hypot(dx, dy);
  const speed = Math.hypot(ship.vx, ship.vy);
  const desired = Math.atan2(dy, dx);

  let diff = desired - ship.angle;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;

  // Moving away from the target (an overshoot): kill the velocity first,
  // however far away the target is. Without this the ship coasts off the
  // map forever, nose on target, velocity pointing away from it.
  // Exception: pressed against a planet after a bounce, or grazing the
  // sun, the escape velocity is the way out — braking back into the
  // hazard is the trap.
  const movingAway = speed > 60 &&
    (ship.vx * dx + ship.vy * dy) / (speed * Math.max(1, dist)) < 0.3;
  const pressedAgainstPlanet = game.system.planets.some(
    (p) => Math.hypot(p.x - ship.x, p.y - ship.y) < p.radius + 100,
  ) || Math.hypot(ship.x, ship.y) < 340;
  if (movingAway && !pressedAgainstPlanet) {
    return brakeToward(game, input);
  }

  // Arriving: brake so we stop inside the objective, not past it.
  const brakingDistance = (speed * speed) / (2 * CONFIG.shipThrust * 0.6);
  if (dist < Math.max(stopDistance, brakingDistance + target.radius) && speed > 40) {
    return brakeToward(game, input);
  }

  if (diff > 0.15) input.right = true;
  else if (diff < -0.15) input.left = true;
  // Cruise at 80 for the verification run: slow enough that every
  // hazard is seen in time and every turn completes before the ship
  // arrives. A human flies faster at their own risk; the mission has
  // no time limit, only a time bonus.
  else if (speed < 80) input.thrust = true;
  return input;
}

// Point the nose retrograde and burn: the one way to shed velocity.
function brakeToward(game, input) {
  const ship = game.ship;
  const retro = Math.atan2(-ship.vy, -ship.vx);
  let rdiff = retro - ship.angle;
  while (rdiff > Math.PI) rdiff -= Math.PI * 2;
  while (rdiff < -Math.PI) rdiff += Math.PI * 2;
  if (rdiff > 0.15) input.right = true;
  else if (rdiff < -0.15) input.left = true;
  else input.thrust = true;
  return input;
}
