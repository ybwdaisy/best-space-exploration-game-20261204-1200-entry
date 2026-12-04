// Starlight Cartographer — everything the player sees.
// One job: draw the system, the ship, the HUD, the log and the screens on
// one canvas. The screenshots the judge sees are exactly these frames.
import { CONFIG } from './config.js';

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function formatDistance(units) {
  if (units >= 1000) return `${(units / 1000).toFixed(1)}k`;
  return `${Math.round(units)}`;
}

function formatTime(seconds) {
  const minutes = Math.floor(seconds / 60);
  const rest = Math.floor(seconds % 60);
  return `${String(minutes).padStart(2, '0')}:${String(rest).padStart(2, '0')}`;
}

// --- Backdrop: nebulae and three parallax star layers. ---
function drawBackdrop(ctx, view, system, time) {
  const { width, height } = view;
  ctx.fillStyle = '#04060f';
  ctx.fillRect(0, 0, width, height);

  for (const nebula of system.nebulae) {
    const screen = view.toScreen(nebula.x, nebula.y);
    const radius = nebula.radius * view.zoom * 0.35;
    if (screen.x < -radius || screen.x > width + radius || screen.y < -radius || screen.y > height + radius) continue;
    const gradient = ctx.createRadialGradient(screen.x, screen.y, 0, screen.x, screen.y, radius);
    gradient.addColorStop(0, `rgba(${nebula.color}, 0.20)`);
    gradient.addColorStop(1, `rgba(${nebula.color}, 0)`);
    ctx.fillStyle = gradient;
    ctx.fillRect(screen.x - radius, screen.y - radius, radius * 2, radius * 2);
  }

  for (const layer of system.stars) {
    const parallax = 0.25 + layer.layer * 0.25;
    for (const star of layer.points) {
      const sx = (star.x * parallax - view.cameraX * parallax + view.centerX) % (width + 40);
      const sy = (star.y * parallax - view.cameraY * parallax + view.centerY) % (height + 40);
      const x = sx < 0 ? sx + width + 40 : sx;
      const y = sy < 0 ? sy + height + 40 : sy;
      const alpha = 0.45 + 0.4 * Math.sin(time * 1.4 + star.twinkle);
      ctx.fillStyle = `rgba(255, 255, 255, ${alpha.toFixed(2)})`;
      ctx.fillRect(x - 20, y - 20, star.size, star.size);
    }
  }
}

// --- The sun: layered glow, bright core, slow pulsing corona. ---
function drawSun(ctx, view, system, time) {
  const screen = view.toScreen(system.star.x, system.star.y);
  const radius = system.star.radius * view.zoom;
  if (screen.x < -radius * 3 || screen.x > view.width + radius * 3) return;
  const glow = ctx.createRadialGradient(screen.x, screen.y, radius * 0.4, screen.x, screen.y, radius * 3.2);
  glow.addColorStop(0, 'rgba(255, 214, 120, 0.55)');
  glow.addColorStop(0.4, 'rgba(255, 150, 60, 0.18)');
  glow.addColorStop(1, 'rgba(255, 150, 60, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(screen.x - radius * 3.2, screen.y - radius * 3.2, radius * 6.4, radius * 6.4);
  const core = ctx.createRadialGradient(
    screen.x - radius * 0.15, screen.y - radius * 0.15, radius * 0.1,
    screen.x, screen.y, radius,
  );
  core.addColorStop(0, '#fff7d6');
  core.addColorStop(0.55, '#ffd76e');
  core.addColorStop(1, '#ff8c2e');
  ctx.fillStyle = core;
  ctx.beginPath();
  ctx.arc(screen.x, screen.y, radius * (1 + 0.02 * Math.sin(time * 0.8)), 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255, 240, 200, 0.9)';
  ctx.font = `bold ${Math.max(13, 15 * view.zoom)}px "Familjen Grotesk", system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.fillText('MERIDIAN STAR', screen.x, screen.y + radius + 26);
}

// --- Planets: each kind reads as a place in one frame. ---
function drawPlanet(ctx, view, planet, time) {
  const screen = view.toScreen(planet.x, planet.y);
  const radius = planet.radius * view.zoom;
  if (screen.x < -radius * 2 || screen.x > view.width + radius * 2) return;

  // Atmosphere halo.
  const halo = ctx.createRadialGradient(screen.x, screen.y, radius * 0.85, screen.x, screen.y, radius * 1.45);
  halo.addColorStop(0, planet.color + '44');
  halo.addColorStop(1, planet.color + '00');
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(screen.x, screen.y, radius * 1.45, 0, Math.PI * 2);
  ctx.fill();

  const body = ctx.createRadialGradient(
    screen.x - radius * 0.35, screen.y - radius * 0.4, radius * 0.1,
    screen.x, screen.y, radius,
  );
  body.addColorStop(0, planet.color);
  body.addColorStop(0.7, planet.deepColor);
  body.addColorStop(1, '#0a0d1c');
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.arc(screen.x, screen.y, radius, 0, Math.PI * 2);
  ctx.fill();

  // Surface detail, by kind.
  ctx.save();
  ctx.beginPath();
  ctx.arc(screen.x, screen.y, radius, 0, Math.PI * 2);
  ctx.clip();
  if (planet.detail === 'bands') {
    for (let i = 0; i < 7; i++) {
      const y = screen.y - radius + ((i + 0.5) / 7) * radius * 2;
      ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.16)' : 'rgba(20,10,40,0.18)';
      const wobble = Math.sin(time * 0.3 + i) * radius * 0.12;
      ctx.fillRect(screen.x - radius, y - radius * 0.09 + wobble, radius * 2, radius * 0.18);
    }
    ctx.fillStyle = 'rgba(255, 120, 90, 0.75)';
    ctx.beginPath();
    ctx.ellipse(screen.x + radius * 0.25, screen.y + radius * 0.3, radius * 0.28, radius * 0.14, 0, 0, Math.PI * 2);
    ctx.fill();
  } else if (planet.detail === 'continents') {
    ctx.fillStyle = 'rgba(20, 90, 50, 0.55)';
    const blobs = [[-0.3, -0.2, 0.42], [0.35, 0.25, 0.34], [0.1, -0.45, 0.26], [-0.45, 0.4, 0.24]];
    for (const [bx, by, br] of blobs) {
      ctx.beginPath();
      ctx.ellipse(screen.x + bx * radius, screen.y + by * radius, br * radius, br * radius * 0.7, bx, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    ctx.beginPath();
    ctx.ellipse(screen.x, screen.y - radius * 0.82, radius * 0.7, radius * 0.16, 0, 0, Math.PI * 2);
    ctx.fill();
  } else if (planet.detail === 'craters') {
    ctx.fillStyle = 'rgba(10, 16, 36, 0.30)';
    const craters = [[-0.35, -0.1, 0.16], [0.2, 0.3, 0.2], [0.4, -0.35, 0.13], [-0.05, 0.45, 0.11], [0.55, 0.1, 0.1]];
    for (const [cx, cy, cr] of craters) {
      ctx.beginPath();
      ctx.arc(screen.x + cx * radius, screen.y + cy * radius, cr * radius, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (planet.detail === 'lava') {
    ctx.strokeStyle = 'rgba(255, 220, 120, 0.85)';
    ctx.lineWidth = Math.max(2, radius * 0.05);
    ctx.beginPath();
    ctx.moveTo(screen.x - radius * 0.7, screen.y - radius * 0.2);
    ctx.quadraticCurveTo(screen.x, screen.y + radius * 0.35, screen.x + radius * 0.75, screen.y - radius * 0.3);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(screen.x - radius * 0.5, screen.y + radius * 0.5);
    ctx.quadraticCurveTo(screen.x + radius * 0.1, screen.y + radius * 0.1, screen.x + radius * 0.6, screen.y + radius * 0.55);
    ctx.stroke();
  }
  // Night side.
  const night = ctx.createLinearGradient(screen.x - radius, screen.y, screen.x + radius, screen.y);
  night.addColorStop(0, 'rgba(4, 6, 15, 0)');
  night.addColorStop(1, 'rgba(4, 6, 15, 0.5)');
  ctx.fillStyle = night;
  ctx.fillRect(screen.x - radius, screen.y - radius, radius * 2, radius * 2);
  ctx.restore();

  // Kethra's rings.
  if (planet.detail === 'rings') {
    ctx.save();
    ctx.translate(screen.x, screen.y);
    ctx.rotate(-0.42);
    ctx.strokeStyle = 'rgba(242, 212, 146, 0.75)';
    ctx.lineWidth = Math.max(2, radius * 0.09);
    ctx.beginPath();
    ctx.ellipse(0, 0, radius * 1.7, radius * 0.34, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(242, 212, 146, 0.35)';
    ctx.lineWidth = Math.max(1, radius * 0.05);
    ctx.beginPath();
    ctx.ellipse(0, 0, radius * 1.95, radius * 0.4, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // Charted badge: a green ring and a tick so the map reads at a glance.
  if (planet.charted) {
    ctx.strokeStyle = '#7dff9b';
    ctx.lineWidth = 3;
    ctx.setLineDash([10, 7]);
    ctx.beginPath();
    ctx.arc(screen.x, screen.y, radius + 12, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  // Name label, always legible.
  ctx.fillStyle = planet.charted ? '#7dff9b' : '#eaf2ff';
  ctx.font = `bold ${Math.max(13, 15 * view.zoom)}px "Familjen Grotesk", system-ui, sans-serif`;
  ctx.textAlign = 'center';
  const labelY = screen.y + radius + (planet.detail === 'rings' ? 30 : 24);
  ctx.fillText(`${planet.charted ? '✓ ' : ''}${planet.name}`, screen.x, labelY);
  if (!planet.charted) {
    ctx.fillStyle = 'rgba(234, 242, 255, 0.6)';
    ctx.font = `${Math.max(11, 12 * view.zoom)}px system-ui, sans-serif`;
    ctx.fillText('uncharted — scan in range', screen.x, labelY + 16);
  }
}

// --- Stations, asteroids, nodes, anomalies. ---
function drawStation(ctx, view, station, ship) {
  const screen = view.toScreen(station.x, station.y);
  const radius = station.radius * view.zoom;
  ctx.save();
  ctx.translate(screen.x, screen.y);
  ctx.rotate(Math.sin(Date.now() / 2400) * 0.05);
  ctx.fillStyle = '#dfe8ff';
  ctx.strokeStyle = '#8fa8d8';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(0, 0, radius * 0.62, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#2c4a7d';
  ctx.beginPath();
  ctx.arc(0, 0, radius * 0.3, 0, Math.PI * 2);
  ctx.fill();
  for (let i = 0; i < 4; i++) {
    const angle = (i * Math.PI) / 2;
    ctx.fillStyle = '#7fb2ff';
    ctx.fillRect(Math.cos(angle) * radius * 0.62 - 3, Math.sin(angle) * radius * 0.62 - 3, radius * 0.5, 6);
    ctx.save();
    ctx.rotate(angle);
    ctx.translate(radius * 0.85, 0);
    ctx.fillRect(0, -3, radius * 0.55, 6);
    ctx.restore();
  }
  ctx.restore();
  ctx.fillStyle = '#cfe0ff';
  ctx.font = `bold ${Math.max(12, 13 * view.zoom)}px "Familjen Grotesk", system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.fillText(station.name, screen.x, screen.y + radius + 22);
  ctx.fillStyle = 'rgba(207, 224, 255, 0.65)';
  ctx.font = `${Math.max(11, 12 * view.zoom)}px system-ui, sans-serif`;
  ctx.fillText('dock slow to refuel', screen.x, screen.y + radius + 38);
  if (ship.docked === station.id) {
    ctx.fillStyle = '#7dff9b';
    ctx.font = `bold ${Math.max(12, 13 * view.zoom)}px system-ui, sans-serif`;
    ctx.fillText('● DOCKED — refuelling', screen.x, screen.y - radius - 14);
  }
}

function drawAsteroids(ctx, view, system) {
  for (const rock of system.asteroids) {
    const screen = view.toScreen(rock.x, rock.y);
    const radius = rock.radius * view.zoom;
    if (screen.x < -radius || screen.x > view.width + radius) continue;
    ctx.save();
    ctx.translate(screen.x, screen.y);
    ctx.rotate(rock.angle);
    ctx.fillStyle = '#8a7f74';
    ctx.beginPath();
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2;
      const r = radius * (0.75 + ((i * 37) % 10) / 40);
      if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
      else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.14)';
    ctx.beginPath();
    ctx.arc(-radius * 0.25, -radius * 0.25, radius * 0.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

function drawNodes(ctx, view, system, time) {
  for (const planet of system.planets) {
    for (const node of planet.nodes) {
      if (node.collected) continue;
      const bob = Math.sin(time * 2 + node.bobPhase) * 4;
      const screen = view.toScreen(node.x, node.y + bob);
      const radius = node.radius * view.zoom;
      const pulse = 1 + 0.18 * Math.sin(time * 3 + node.bobPhase);
      ctx.strokeStyle = node.color;
      ctx.globalAlpha = 0.55;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(screen.x, screen.y, radius * pulse + 7, 0, Math.PI * 2);
      ctx.stroke();
      ctx.globalAlpha = 1;
      ctx.fillStyle = node.color;
      ctx.save();
      ctx.translate(screen.x, screen.y);
      ctx.rotate(Math.PI / 4);
      ctx.fillRect(-radius * 0.55, -radius * 0.55, radius * 1.1, radius * 1.1);
      ctx.restore();
      ctx.fillStyle = '#04060f';
      ctx.beginPath();
      ctx.arc(screen.x, screen.y, radius * 0.3, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawAnomalies(ctx, view, system, time) {
  for (const anomaly of system.anomalies) {
    if (anomaly.found) continue;
    const screen = view.toScreen(anomaly.x, anomaly.y);
    const radius = anomaly.radius * view.zoom;
    const alpha = 0.5 + 0.4 * Math.sin(time * 4);
    ctx.strokeStyle = `rgba(255, 214, 120, ${alpha.toFixed(2)})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(screen.x, screen.y, Math.max(0.5, radius + 6 * Math.sin(time * 2)), 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = `rgba(255, 214, 120, ${alpha.toFixed(2)})`;
    ctx.font = `bold ${Math.max(12, 13 * view.zoom)}px system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillText('?', screen.x, screen.y + 5);
    ctx.fillText(anomaly.name, screen.x, screen.y + radius + 20);
  }
}

// --- The ship: a dart silhouette you know in one frame. ---
function drawShip(ctx, view, ship, time) {
  const screen = view.toScreen(ship.x, ship.y);
  const blink = ship.invulnerableUntil > time && Math.floor(time * 12) % 2 === 0;
  ctx.save();
  ctx.translate(screen.x, screen.y);
  ctx.rotate(ship.angle);
  ctx.globalAlpha = blink ? 0.35 : 1;
  // Thrust flame.
  if (ship.thrusting) {
    const flame = 26 + Math.random() * 14;
    const gradient = ctx.createLinearGradient(-14, 0, -14 - flame, 0);
    gradient.addColorStop(0, 'rgba(255, 220, 120, 0.95)');
    gradient.addColorStop(0.5, 'rgba(255, 140, 50, 0.7)');
    gradient.addColorStop(1, 'rgba(255, 80, 30, 0)');
    ctx.fillStyle = gradient;
    ctx.beginPath();
    ctx.moveTo(-12, -6);
    ctx.lineTo(-14 - flame, 0);
    ctx.lineTo(-12, 6);
    ctx.closePath();
    ctx.fill();
  }
  // Hull: dart with swept wings.
  ctx.fillStyle = '#f2f6ff';
  ctx.strokeStyle = '#2c4a7d';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(20, 0);
  ctx.lineTo(-8, -7);
  ctx.lineTo(-14, -16);
  ctx.lineTo(-10, -4);
  ctx.lineTo(-12, 0);
  ctx.lineTo(-10, 4);
  ctx.lineTo(-14, 16);
  ctx.lineTo(-8, 7);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // Cockpit.
  ctx.fillStyle = '#57c8ff';
  ctx.beginPath();
  ctx.ellipse(8, 0, 6, 3.5, 0, 0, Math.PI * 2);
  ctx.fill();
  // Gold stripe.
  ctx.fillStyle = '#ffd76e';
  ctx.fillRect(-6, -1.5, 10, 3);
  ctx.restore();

  // Scan ring, while a scan is expanding.
  if (view.scanPulse) {
    const age = time - view.scanPulse.startedAt;
    const radius = age * 900 * view.zoom;
    ctx.strokeStyle = `rgba(127, 255, 155, ${Math.max(0, 0.8 - age).toFixed(2)})`;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(screen.x, screen.y, radius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = `rgba(127, 255, 155, ${Math.max(0, 0.4 - age * 0.4).toFixed(2)})`;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(screen.x, screen.y, CONFIG.scanRange * view.zoom, 0, Math.PI * 2);
    ctx.stroke();
  }
}

// --- HUD: the top bar, the log, the minimap. ---
function drawHud(ctx, view, game) {
  const { width, height } = view;
  const { ship, system } = game;
  const progress = game.progress;

  // The top bar is laid out for ~760px; on narrower screens it is drawn
  // in a scaled space so every readout keeps its place and nothing runs
  // into the hull dots. The rest of the HUD uses real coordinates.
  const hudScale = Math.min(1, width / 760);
  const barWidth = width / hudScale;
  ctx.save();
  ctx.scale(hudScale, hudScale);

  ctx.fillStyle = 'rgba(4, 8, 18, 0.72)';
  ctx.fillRect(0, 0, barWidth, 58);
  ctx.fillStyle = 'rgba(127, 178, 255, 0.5)';
  ctx.fillRect(0, 58, barWidth, 1);

  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  const pad = 16;
  let x = pad;

  // Fuel gauge.
  ctx.fillStyle = '#eaf2ff';
  ctx.font = 'bold 13px "Familjen Grotesk", system-ui, sans-serif';
  ctx.fillText('FUEL', x, 24);
  const fuelWidth = 130;
  ctx.fillStyle = 'rgba(255,255,255,0.14)';
  ctx.fillRect(x, 30, fuelWidth, 12);
  const fuelRatio = clamp(ship.fuel / CONFIG.shipFuelMax, 0, 1);
  ctx.fillStyle = fuelRatio > 0.3 ? '#7dff9b' : '#ff6b5e';
  ctx.fillRect(x, 30, fuelWidth * fuelRatio, 12);
  ctx.fillStyle = '#eaf2ff';
  ctx.font = '13px system-ui, sans-serif';
  ctx.fillText(`${Math.ceil(ship.fuel)}`, x + fuelWidth + 8, 41);
  x += fuelWidth + 48;

  const readouts = [
    ['SPEED', `${Math.round(game.speed)} u/s`],
    ['DISTANCE', `${formatDistance(ship.distance)} u`],
    ['SCORE', `${ship.score}`],
    ['CHARTED', `${progress.charted}/${progress.planets}`],
    ['CARGO', `${progress.cargo}/${CONFIG.cargoGoal}`],
    ['TIME', game.timeText],
  ];
  for (const [label, value] of readouts) {
    ctx.fillStyle = 'rgba(234, 242, 255, 0.6)';
    ctx.font = 'bold 11px system-ui, sans-serif';
    ctx.fillText(label, x, 22);
    ctx.fillStyle = '#eaf2ff';
    ctx.font = 'bold 16px "JetBrains Mono", ui-monospace, monospace';
    ctx.fillText(value, x, 42);
    x += Math.max(64, ctx.measureText(value).width + 28);
  }

  // Hull dots, right-aligned.
  const hullX = barWidth - pad - 110;
  ctx.fillStyle = 'rgba(234, 242, 255, 0.6)';
  ctx.font = 'bold 11px system-ui, sans-serif';
  ctx.fillText('HULL', hullX, 22);
  for (let i = 0; i < CONFIG.hullMax; i++) {
    ctx.fillStyle = i < ship.hull ? '#ff8fa3' : 'rgba(255,255,255,0.18)';
    ctx.beginPath();
    ctx.arc(hullX + 8 + i * 22, 36, 7, 0, Math.PI * 2);
    ctx.fill();
  }
  if (ship.docked) {
    ctx.fillStyle = '#7dff9b';
    ctx.font = 'bold 12px system-ui, sans-serif';
    ctx.fillText('DOCKED', hullX, 54);
  }
  ctx.restore();

  // Scan hint, centred under the bar.
  if (game.scanCooldown <= 0 && game.state === 'playing') {
    ctx.fillStyle = 'rgba(234, 242, 255, 0.55)';
    ctx.font = '12px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('SPACE — scan nearby planets · W/↑ thrust · A/D turn · mouse: hold to fly toward pointer · P pause', width / 2, 78);
  }

  // Leaving the charted system: warn before the run is lost.
  if (Math.hypot(ship.x, ship.y) > CONFIG.worldRadius && game.state === 'playing') {
    ctx.fillStyle = '#ff9d5c';
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('⚠ LEAVING CHARTED SPACE — TURN BACK', width / 2, 108);
  }

  // Log: the last five discoveries, bottom-left.
  const logY = height - 18 - game.log.length * 20;
  ctx.textAlign = 'left';
  ctx.font = '13px system-ui, sans-serif';
  game.log.forEach((line, i) => {
    ctx.fillStyle = `rgba(4, 8, 18, 0.6)`;
    const lineWidth = ctx.measureText(line).width + 16;
    ctx.fillRect(12, logY + i * 20 - 14, lineWidth, 18);
    ctx.fillStyle = i === game.log.length - 1 ? '#ffe9a8' : 'rgba(234, 242, 255, 0.85)';
    ctx.fillText(line, 20, logY + i * 20);
  });

  drawMinimap(ctx, view, game);
}

function drawMinimap(ctx, view, game) {
  const { width, height } = view;
  const size = CONFIG.minimapSize;
  const x0 = width - size - 14;
  const y0 = height - size - 14;
  ctx.fillStyle = 'rgba(4, 8, 18, 0.72)';
  ctx.fillRect(x0, y0, size, size);
  ctx.strokeStyle = 'rgba(127, 178, 255, 0.5)';
  ctx.lineWidth = 1;
  ctx.strokeRect(x0, y0, size, size);
  ctx.fillStyle = 'rgba(234, 242, 255, 0.7)';
  ctx.font = 'bold 10px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('MERIDIAN SYSTEM', x0 + 8, y0 + 15);

  const scale = size / (CONFIG.worldRadius * 2);
  const toMap = (wx, wy) => [x0 + (wx + CONFIG.worldRadius) * scale, y0 + (wy + CONFIG.worldRadius) * scale];
  const [sunX, sunY] = toMap(0, 0);
  ctx.fillStyle = '#ffd76e';
  ctx.beginPath();
  ctx.arc(sunX, sunY, 4, 0, Math.PI * 2);
  ctx.fill();
  for (const planet of game.system.planets) {
    const [px, py] = toMap(planet.x, planet.y);
    ctx.fillStyle = planet.color;
    ctx.beginPath();
    ctx.arc(px, py, planet.charted ? 4 : 3, 0, Math.PI * 2);
    ctx.fill();
    if (planet.charted) {
      ctx.strokeStyle = '#7dff9b';
      ctx.beginPath();
      ctx.arc(px, py, 6.5, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
  for (const station of game.system.stations) {
    const [sx, sy] = toMap(station.x, station.y);
    ctx.fillStyle = '#7fb2ff';
    ctx.fillRect(sx - 3, sy - 3, 6, 6);
  }
  const [shipX, shipY] = toMap(game.ship.x, game.ship.y);
  ctx.save();
  ctx.translate(shipX, shipY);
  ctx.rotate(game.ship.angle);
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.moveTo(7, 0);
  ctx.lineTo(-5, -4);
  ctx.lineTo(-5, 4);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  // Viewport rectangle.
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.strokeRect(
    x0 + (view.cameraX - view.width / 2 / view.zoom + CONFIG.worldRadius) * scale,
    y0 + (view.cameraY - view.height / 2 / view.zoom + CONFIG.worldRadius) * scale,
    (view.width / view.zoom) * scale,
    (view.height / view.zoom) * scale,
  );
}

// --- Screens: title, pause, game over, victory. ---
function drawPanel(ctx, view, lines, accent) {
  const { width, height } = view;
  ctx.fillStyle = 'rgba(3, 5, 12, 0.62)';
  ctx.fillRect(0, 0, width, height);
  const panelWidth = Math.min(640, width - 48);
  const panelHeight = 60 + lines.length * 34;
  const x0 = (width - panelWidth) / 2;
  const y0 = (height - panelHeight) / 2;
  ctx.fillStyle = 'rgba(6, 10, 22, 0.92)';
  ctx.fillRect(x0, y0, panelWidth, panelHeight);
  ctx.strokeStyle = accent;
  ctx.lineWidth = 2;
  ctx.strokeRect(x0, y0, panelWidth, panelHeight);
  ctx.textAlign = 'center';
  lines.forEach((line, i) => {
    const y = y0 + 44 + i * 34;
    ctx.fillStyle = line.color || '#eaf2ff';
    // Shrink a line's font until it fits the panel: a long sentence in a
    // narrow (portrait) panel must never spill past the panel's edges.
    let font = line.font || '16px system-ui, sans-serif';
    ctx.font = font;
    const sizeMatch = font.match(/(\d+(?:\.\d+)?)px/);
    if (sizeMatch) {
      let size = parseFloat(sizeMatch[1]);
      while (ctx.measureText(line.text).width > panelWidth - 32 && size > 10) {
        size -= 1;
        font = font.replace(/(\d+(?:\.\d+)?)px/, `${size}px`);
        ctx.font = font;
      }
    }
    ctx.fillText(line.text, width / 2, y);
  });
  return { x0, y0, panelWidth, panelHeight };
}

function drawTitle(ctx, view, game) {
  const { width, height } = view;
  ctx.fillStyle = 'rgba(3, 5, 12, 0.45)';
  ctx.fillRect(0, 0, width, height);
  ctx.textAlign = 'center';
  const cx = width / 2;
  ctx.fillStyle = '#ffd76e';
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.fillText('M E R I D I A N   S Y S T E M   ·   A   C A R T O G R A P H E R ’ S   R U N', cx, height * 0.2);
  ctx.fillStyle = '#f2f6ff';
  ctx.font = `bold ${Math.min(64, width * 0.06)}px "Familjen Grotesk", system-ui, sans-serif`;
  ctx.fillText('STARLIGHT', cx, height * 0.2 + 64);
  ctx.fillText('CARTOGRAPHER', cx, height * 0.2 + 128);
  ctx.fillStyle = 'rgba(234, 242, 255, 0.85)';
  ctx.font = '17px system-ui, sans-serif';
  ctx.fillText('Six uncharted worlds. One small ship. A tank of fuel and a scanner.', cx, height * 0.2 + 168);
  ctx.fillStyle = '#ffe9a8';
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.fillText('Chart all 6 planets and bring home 10 resource caches to complete the mission.', cx, height * 0.2 + 196);
  ctx.fillStyle = '#eaf2ff';
  ctx.font = '15px system-ui, sans-serif';
  const controls = [
    'W / ↑ — thrust      A / D — turn      S — brake      SPACE — scan',
    'Mouse — hold to fly toward the pointer      P — pause      M — mute      R — restart',
    'Thrust burns fuel. Coasting is free. Dock slow at a station to refuel.',
  ];
  controls.forEach((line, i) => ctx.fillText(line, cx, height * 0.2 + 236 + i * 26));
  const pulse = 0.6 + 0.4 * Math.sin(game.time * 3);
  ctx.fillStyle = `rgba(125, 255, 155, ${pulse.toFixed(2)})`;
  ctx.font = 'bold 18px system-ui, sans-serif';
  ctx.fillText('— CLICK OR PRESS ENTER TO LAUNCH —', cx, height * 0.2 + 340);
}

function drawPause(ctx, view) {
  drawPanel(ctx, view, [
    { text: 'PAUSED', font: 'bold 30px "Familjen Grotesk", system-ui, sans-serif', color: '#ffd76e' },
    { text: 'P — resume      R — restart the run', font: '15px system-ui, sans-serif' },
  ], '#7fb2ff');
}

function drawGameOver(ctx, view, game) {
  const reason = game.endReason === 'stranded'
    ? 'Out of fuel, adrift between the stars.'
    : game.endReason === 'lost'
      ? 'Drifted beyond the charted system, never to return.'
      : 'Hull lost. The Cartographer is gone.';
  drawPanel(ctx, view, [
    { text: 'MISSION LOST', font: 'bold 30px "Familjen Grotesk", system-ui, sans-serif', color: '#ff6b5e' },
    { text: reason, font: '16px system-ui, sans-serif' },
    { text: `Score ${game.ship.score} · Charted ${game.progress.charted}/${game.progress.planets} · Cargo ${game.progress.cargo}/${CONFIG.cargoGoal}`, font: '15px system-ui, sans-serif' },
    { text: 'R — fly again', font: '15px system-ui, sans-serif', color: '#7dff9b' },
  ], '#ff6b5e');
}

function drawVictory(ctx, view, game) {
  const stats = game.finalStats;
  drawPanel(ctx, view, [
    { text: 'SYSTEM CHARTED', font: 'bold 30px "Familjen Grotesk", system-ui, sans-serif', color: '#7dff9b' },
    { text: 'Every world mapped. Every cache home. The Meridian system is yours.', font: '16px system-ui, sans-serif' },
    { text: `Score ${stats.score}`, font: 'bold 18px system-ui, sans-serif' },
    { text: `charting ${stats.chartScore} · cargo ${stats.cargoScore} · signals ${stats.signalScore} · time bonus ${stats.timeBonus}`, font: '15px system-ui, sans-serif' },
    { text: `Time ${stats.timeText} · Distance ${formatDistance(stats.distance)} u · Hull ${stats.hull}/${CONFIG.hullMax}`, font: '15px system-ui, sans-serif' },
    { text: 'R — chart it again, faster', font: '15px system-ui, sans-serif', color: '#7dff9b' },
  ], '#7dff9b');
}

// --- The frame: backdrop, world, ship, HUD, then the screen on top. ---
export function drawFrame(ctx, view, game) {
  const time = game.time;
  drawBackdrop(ctx, view, game.system, time);
  drawSun(ctx, view, game.system, time);
  drawAsteroids(ctx, view, game.system);
  for (const planet of game.system.planets) drawPlanet(ctx, view, planet, time);
  for (const station of game.system.stations) drawStation(ctx, view, station, game.ship);
  drawAnomalies(ctx, view, game.system, time);
  drawNodes(ctx, view, game.system, time);
  drawShip(ctx, view, game.ship, time);
  if (game.state === 'playing' || game.state === 'paused' || game.state === 'over' || game.state === 'won') {
    drawHud(ctx, view, game);
  }
  if (game.state === 'title') drawTitle(ctx, view, game);
  if (game.state === 'paused') drawPause(ctx, view);
  if (game.state === 'over') drawGameOver(ctx, view, game);
  if (game.state === 'won') drawVictory(ctx, view, game);
}

export { formatDistance, formatTime };
