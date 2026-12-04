// Starlight Cartographer — the Meridian system.
// One job: build the whole explorable map from a seed — star, planets,
// stations, asteroid belts, resource nodes and deep-space signals — and
// keep the per-run state (charted, collected, found) beside it.
import { ANOMALIES, CONFIG, PLANETS, RESOURCE_COLORS, STATIONS } from './config.js';
import { mulberry32, range } from './random.js';

// Build a fresh system. Planet positions are fixed by their orbit (the map
// must read the same every run); only asteroid drift and node placement
// vary with the seed, so screenshots stay comparable.
export function createSystem(seed) {
  const rng = mulberry32(seed);
  const star = { x: 0, y: 0, radius: 150 };

  const planets = PLANETS.map((def) => {
    const x = Math.cos(def.orbitAngle) * def.orbitRadius;
    const y = Math.sin(def.orbitAngle) * def.orbitRadius;
    return {
      ...def,
      x,
      y,
      charted: false,
      // Two resource caches drift near each planet, placed off its orbit line
      // so collecting them means flying a real approach, not a flyby —
      // but far enough out (280–420) that the approach never has to
      // thread the planet's surface: a close pass should be a choice,
      // not a tax on every cache.
      nodes: [0, 1].map((i) => {
        const angle = def.orbitAngle + (i === 0 ? 0.55 : -0.55) + range(rng, -0.15, 0.15);
        const dist = def.radius + range(rng, 280, 420);
        return {
          id: `${def.id}-node-${i}`,
          kind: def.resource,
          label: def.resourceLabel,
          color: RESOURCE_COLORS[def.resource],
          x: x + Math.cos(angle) * dist,
          y: y + Math.sin(angle) * dist,
          radius: 13,
          collected: false,
          bobPhase: range(rng, 0, Math.PI * 2),
        };
      }),
    };
  });

  const stations = STATIONS.map((def) => ({
    ...def,
    x: Math.cos(def.orbitAngle) * def.orbitRadius,
    y: Math.sin(def.orbitAngle) * def.orbitRadius,
  }));

  const asteroids = [];
  CONFIG.beltRadii.forEach((beltRadius, beltIndex) => {
    const count = CONFIG.beltCounts[beltIndex];
    for (let i = 0; i < count; i++) {
      const angle = range(rng, 0, Math.PI * 2);
      const dist = beltRadius + range(rng, -90, 90);
      asteroids.push({
        x: Math.cos(angle) * dist,
        y: Math.sin(angle) * dist,
        radius: range(rng, 6, 13),
        spin: range(rng, -0.6, 0.6),
        angle: range(rng, 0, Math.PI * 2),
        drift: range(rng, 2, 9),
        driftAngle: angle + Math.PI / 2,
      });
    }
  });

  const anomalies = ANOMALIES.map((def) => ({ ...def, found: false, radius: 18 }));

  // Three parallax star layers, fixed per seed so the backdrop never jumps.
  const stars = [0, 1, 2].map((layer) => {
    const count = [260, 160, 90][layer];
    const points = [];
    for (let i = 0; i < count; i++) {
      points.push({
        x: range(rng, -CONFIG.worldRadius, CONFIG.worldRadius),
        y: range(rng, -CONFIG.worldRadius, CONFIG.worldRadius),
        size: range(rng, 0.6, 1.4 + layer * 0.7),
        twinkle: range(rng, 0, Math.PI * 2),
      });
    }
    return { layer, points };
  });

  const nebulae = [
    { x: -1900, y: 1200, radius: 900, color: '88, 60, 160' },
    { x: 1700, y: -1500, radius: 800, color: '30, 90, 120' },
    { x: 600, y: 2100, radius: 700, color: '120, 50, 90' },
    { x: -800, y: -2100, radius: 750, color: '40, 70, 110' },
  ];

  return { seed, star, planets, stations, asteroids, anomalies, stars, nebulae };
}

// How many planets are charted, how many caches are aboard, how many
// signals are found — the three numbers the mission is scored on.
export function missionProgress(system) {
  const charted = system.planets.filter((p) => p.charted).length;
  const cargo = system.planets.reduce(
    (sum, p) => sum + p.nodes.filter((n) => n.collected).length,
    0,
  );
  const signals = system.anomalies.filter((a) => a.found).length;
  return { charted, cargo, signals, planets: system.planets.length };
}

// The mission is complete when every planet is charted and the cargo
// goal is aboard. Signals are bonus, never required.
export function missionComplete(system) {
  const progress = missionProgress(system);
  return progress.charted === progress.planets && progress.cargo >= CONFIG.cargoGoal;
}
