// Starlight Cartographer — tuning constants and the fiction's fixed facts.
// One job: every number the game balances on lives here, named for what it means.
export const CONFIG = {
  worldRadius: 3200,
  // Ship flight model: thrust is the only thing that burns fuel; coasting is free,
  // so a good route is a short burn and a long drift.
  shipThrust: 260,
  shipTurn: 3.4,
  shipMaxSpeed: 560,
  shipRadius: 16,
  shipFuelMax: 120,
  fuelBurnPerSecond: 5,
  fuelScanCost: 2,
  hullMax: 3,
  // Scanning and charting.
  scanRange: 560,
  scanCooldownSeconds: 1.2,
  chartScore: 150,
  nodeScore: 50,
  anomalyScore: 100,
  refuelScoreCost: 0,
  dockSpeedMax: 70,
  dockRange: 110,
  // Mission: chart every planet and bring home this many resource caches.
  cargoGoal: 10,
  // Win bonus: faster cartography pays more.
  timeBonusStart: 600,
  // Asteroid belts: two rings of drifting rock between the inner and outer planets.
  beltRadii: [1150, 2050],
  beltCounts: [12, 16],
  // Camera and view.
  cameraZoom: 1,
  minimapSize: 168,
};

// The six worlds of the Meridian system. Each has one clear job in the fiction:
// a colour you can spot across the map, a resource it is known for, and a
// discovery line the log prints when you chart it.
export const PLANETS = [
  {
    id: 'thessa',
    name: 'THESSA',
    kind: 'ice',
    orbitRadius: 620,
    orbitAngle: 4.4,
    radius: 74,
    color: '#bfe8ff',
    deepColor: '#5f9fd0',
    detail: 'craters',
    resource: 'cryo-ice',
    resourceLabel: 'Cryo-ice',
    discovery: 'Cryo-vents on Thessa — water ice under a cracked shell.',
  },
  {
    id: 'varkesh',
    name: 'VARKESH',
    kind: 'volcanic',
    orbitRadius: 950,
    orbitAngle: 2.4,
    radius: 58,
    color: '#ffb347',
    deepColor: '#c33d12',
    detail: 'lava',
    resource: 'magma-ore',
    resourceLabel: 'Magma ore',
    discovery: 'Varkesh runs hot — magma ore glows in the rift valleys.',
  },
  {
    id: 'ilyra',
    name: 'ILYRA',
    kind: 'garden',
    orbitRadius: 1280,
    orbitAngle: 4.1,
    radius: 92,
    color: '#8fe388',
    deepColor: '#2e7d4f',
    detail: 'continents',
    resource: 'spore-flora',
    resourceLabel: 'Spore flora',
    discovery: 'Ilyra breathes — spore flora drifts over green seas.',
  },
  {
    id: 'kethra',
    name: 'KETHRA',
    kind: 'ringed',
    orbitRadius: 1650,
    orbitAngle: 5.5,
    radius: 104,
    color: '#f2d492',
    deepColor: '#a87c3f',
    detail: 'rings',
    resource: 'ring-ice',
    resourceLabel: 'Ring ice',
    discovery: 'Kethra wears its rings like a halo — ring ice, pure and old.',
  },
  {
    id: 'omber',
    name: 'OMBER',
    kind: 'gas',
    orbitRadius: 2150,
    orbitAngle: 1.3,
    radius: 138,
    color: '#d9a0e8',
    deepColor: '#7a3fa0',
    detail: 'bands',
    resource: 'storm-gas',
    resourceLabel: 'Storm gas',
    discovery: 'Omber storms never stop — storm gas siphons from the bands.',
  },
  {
    id: 'nyx',
    name: 'NYX',
    kind: 'dark',
    orbitRadius: 2620,
    orbitAngle: 3.6,
    radius: 66,
    color: '#9fb4d8',
    deepColor: '#2c3a5e',
    detail: 'craters',
    resource: 'void-crystal',
    resourceLabel: 'Void crystal',
    discovery: 'Nyx is quiet and far — void crystals hum in the dark.',
  },
];

// The two stations. One sits near home, one far out: the far one is the
// lifeline that makes the outer planets reachable at all.
export const STATIONS = [
  { id: 'meridian-gate', name: 'MERIDIAN GATE', orbitRadius: 420, orbitAngle: 3.9, radius: 34 },
  { id: 'farlight', name: 'FARLIGHT', orbitRadius: 2380, orbitAngle: 0.15, radius: 34 },
];

// Three deep-space signals, far from any planet: scanning one is a bonus
// discovery that changes the route, because the detour is worth +100.
export const ANOMALIES = [
  { id: 'signal-a', name: 'SIGNAL A', x: -1500, y: -900 },
  { id: 'signal-b', name: 'SIGNAL B', x: 1900, y: 1300 },
  { id: 'signal-c', name: 'SIGNAL C', x: -400, y: 2400 },
];

export const RESOURCE_COLORS = {
  'cryo-ice': '#bfe8ff',
  'magma-ore': '#ffb347',
  'spore-flora': '#8fe388',
  'ring-ice': '#f2d492',
  'storm-gas': '#d9a0e8',
  'void-crystal': '#9fb4d8',
};
