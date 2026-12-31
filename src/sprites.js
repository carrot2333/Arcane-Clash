const TEAMS = {
  blue: { main: '#4dabf7', dark: '#1864ab', light: '#a5d8ff', accent: '#74c0fc' },
  red: { main: '#ff6b6b', dark: '#c92a2a', light: '#ffc9c9', accent: '#ffa8a8' },
  neutral: { main: '#ffd166', dark: '#9c6644', light: '#fff3bf', accent: '#ffe8a3' }
};

function team(side) {
  return TEAMS[side] ?? TEAMS.neutral;
}

function rect(game, entity, dx, dy, w, h, color) {
  game.worldRect(entity.x + dx, entity.y + dy, w, h, color);
}

function poly(game, entity, points, color) {
  game.worldPolygon(points.map(([x, y]) => [entity.x + x, entity.y + y]), color);
}

function circle(game, entity, dx, dy, radius, color) {
  game.worldCircle(entity.x + dx, entity.y + dy, radius, color);
}

function line(game, entity, x1, y1, x2, y2, color, width = 0.07) {
  game.worldLine(entity.x + x1, entity.y + y1, entity.x + x2, entity.y + y2, color, width);
}

function brush(game, entity, scale = 1) {
  return {
    rect: (dx, dy, w, h, color) => rect(game, entity, dx * scale, dy * scale, w * scale, h * scale, color),
    poly: (points, color) => poly(game, entity, points.map(([x, y]) => [x * scale, y * scale]), color),
    circle: (dx, dy, radius, color) => circle(game, entity, dx * scale, dy * scale, radius * scale, color),
    line: (x1, y1, x2, y2, color, width = 0.07) => line(game, entity, x1 * scale, y1 * scale, x2 * scale, y2 * scale, color, width * scale)
  };
}

function shadow(b, width = 0.9) {
  b.rect(-width / 2, 0.35, width, 0.16, '#26352b');
}

function humanoid(b, p, accent, options = {}) {
  const scale = options.scale ?? 1;
  b.rect(-0.22 * scale, 0.12 * scale, 0.16 * scale, 0.34 * scale, p.dark);
  b.rect(0.06 * scale, 0.12 * scale, 0.16 * scale, 0.34 * scale, p.dark);
  b.rect(-0.27 * scale, -0.28 * scale, 0.54 * scale, 0.46 * scale, p.dark);
  b.rect(-0.22 * scale, -0.25 * scale, 0.44 * scale, 0.34 * scale, p.main);
  b.rect(-0.24 * scale, 0.02 * scale, 0.48 * scale, 0.08 * scale, accent);
  b.circle(0, -0.43 * scale, 0.16 * scale, p.light);
  b.rect(-0.1 * scale, -0.47 * scale, 0.2 * scale, 0.07 * scale, p.dark);
  if (options.shield) {
    b.poly([[-0.42, -0.28], [-0.12, -0.35], [-0.08, 0.25], [-0.35, 0.38], [-0.52, 0.12]], p.light);
    b.poly([[-0.36, -0.18], [-0.18, -0.22], [-0.16, 0.18], [-0.34, 0.25]], accent);
  }
  if (options.weapon === 'sword') {
    b.line(0.2, -0.08, 0.58, 0.16, '#e9ecef', 0.07);
    b.rect(0.14, -0.13, 0.18, 0.08, accent);
  } else if (options.weapon === 'gun') {
    b.line(0.12, -0.12, 0.72, -0.25, p.light, 0.08);
    b.rect(0.18, -0.17, 0.25, 0.12, p.dark);
    b.circle(0.7, -0.25, 0.055, accent);
  } else if (options.weapon === 'staff') {
    b.line(0.22, 0.25, 0.35, -0.55, '#d0bfff', 0.06);
    b.poly([[0.35, -0.72], [0.48, -0.55], [0.35, -0.38], [0.22, -0.55]], accent);
  } else if (options.weapon === 'hammer') {
    b.line(0.18, 0.2, 0.48, -0.42, '#adb5bd', 0.09);
    b.rect(0.32, -0.55, 0.35, 0.22, p.dark);
    b.rect(0.36, -0.51, 0.27, 0.1, accent);
  }
}

function vehicle(b, p, accent, options = {}) {
  b.rect(-0.58, -0.28, 1.16, 0.66, '#0b0e14');
  b.rect(-0.52, -0.22, 1.04, 0.48, p.dark);
  b.rect(-0.42, -0.18, 0.84, 0.3, p.main);
  b.rect(-0.28, -0.42, 0.5, 0.28, p.light);
  b.rect(-0.2, -0.36, 0.34, 0.16, p.dark);
  b.circle(-0.36, 0.28, 0.15, '#151a22');
  b.circle(0.36, 0.28, 0.15, '#151a22');
  b.circle(-0.36, 0.28, 0.07, accent);
  b.circle(0.36, 0.28, 0.07, accent);
  if (options.drill) {
    b.poly([[0.48, -0.12], [0.85, 0], [0.48, 0.14]], '#adb5bd');
    b.line(0.52, 0, 0.78, 0, p.light, 0.04);
  }
  if (options.cannon) {
    b.line(0.25, -0.32, options.long ? 1.05 : 0.72, -0.52, p.light, 0.11);
    b.circle(0.28, -0.32, 0.13, p.dark);
  }
  if (options.cargo) b.poly([[-0.12, -0.62], [0.02, -0.48], [-0.12, -0.34], [-0.26, -0.48]], '#ffd166');
}

function gem(game, x, y, rx, ry, def) {
  const outer = [[x, y - ry - 0.06], [x + rx + 0.06, y - ry * 0.25], [x + rx * 0.65 + 0.06, y + ry + 0.06], [x - rx * 0.65 - 0.06, y + ry + 0.06], [x - rx - 0.06, y - ry * 0.25]];
  game.worldPolygon(outer, def.dark);
  game.worldPolygon([[x, y - ry], [x + rx, y - ry * 0.25], [x + rx * 0.65, y + ry], [x - rx * 0.65, y + ry], [x - rx, y - ry * 0.25]], def.color);
  game.worldPolygon([[x, y - ry], [x - rx * 0.78, y - ry * 0.2], [x - rx * 0.12, y + ry * 0.55]], def.light);
  game.worldPolygon([[x, y - ry], [x + rx * 0.78, y - ry * 0.2], [x + rx * 0.12, y + ry * 0.55]], def.dark);
  game.worldRect(x - rx * 0.12, y - ry * 0.72, Math.max(0.05, rx * 0.24), Math.max(0.08, ry * 0.28), '#ffffff');
}

export function drawCrystalSprite(game, crystal, def) {
  const cx = crystal.x + crystal.w / 2;
  const cy = crystal.y + crystal.h / 2;
  const scale = 0.7 + 0.3 * Math.max(0, crystal.amount / crystal.maxAmount);
  game.worldRect(crystal.x + 0.12, crystal.y + crystal.h * 0.7, Math.max(0.2, crystal.w - 0.24), 0.16, '#2c4a32');
  const layouts = {
    blue: [[-0.42, 0.18, 0.34, 0.62], [0.38, 0.15, 0.38, 0.72], [0, -0.35, 0.3, 0.52]],
    purple: [[-0.68, 0.2, 0.42, 0.78], [0.58, 0.22, 0.46, 0.84], [0, -0.48, 0.4, 0.68], [0.08, 0.62, 0.32, 0.5]],
    gold: [[-0.62, 0, 0.34, 0.52], [0.55, 0, 0.38, 0.62]]
  };
  for (const [dx, dy, rx, ry] of layouts[crystal.type] ?? layouts.blue) {
    gem(game, cx + dx * scale, cy + dy * scale, rx * scale, ry * scale, def);
  }
}

export function drawBuildingSprite(game, entity, def) {
  const p = team(entity.side);
  const b = brush(game, entity);
  const half = def.size / 2;
  b.rect(-half - 0.12, -half + 0.18, def.size + 0.24, def.size * 0.9, '#17251d');
  b.rect(-half, -half, def.size, def.size, '#0b0e14');
  b.rect(-half + 0.14, -half + 0.14, def.size - 0.28, def.size - 0.28, p.dark);
  b.rect(-half + 0.3, -half + 0.3, def.size - 0.6, def.size - 0.6, p.main);
  b.poly([[-half + 0.35, -half + 0.35], [0, -half - 0.18], [half - 0.35, -half + 0.35]], p.light);
  if (entity.type === 'mainBase') {
    b.rect(-1.65, -1.25, 3.3, 2.5, p.dark);
    b.rect(-1.35, -1.05, 2.7, 2.1, p.main);
    b.rect(-0.72, -0.72, 1.44, 1.44, p.light);
    b.rect(-0.38, -0.38, 0.76, 0.76, p.dark);
    for (const x of [-1.8, 1.35]) {
      b.rect(x, -1.65, 0.45, 0.65, p.light);
      b.circle(x + 0.22, -1.35, 0.13, '#ffd166');
    }
    b.line(0, -1.1, 0, -2.15, '#e9ecef', 0.07);
    b.poly([[0, -2.15], [0.65, -1.95], [0, -1.75]], p.accent);
  } else if (entity.type === 'receiving') {
    b.rect(-1.15, -0.75, 2.3, 1.5, p.dark);
    b.rect(-0.85, -0.5, 1.7, 1, p.light);
    b.poly([[-0.45, -0.25], [0, -0.65], [0.45, -0.25], [0, 0.15]], '#4dabf7');
    b.line(-1.25, 0.65, 1.25, 0.65, p.accent, 0.12);
  } else if (def.category === 'generator') {
    const level = entity.type === 'generator3' ? 3 : entity.type === 'generator2' ? 2 : 1;
    b.circle(0, 0, 0.48 + level * 0.08, p.dark);
    b.circle(0, 0, 0.32 + level * 0.06, '#ffd166');
    b.circle(0, 0, 0.16 + level * 0.03, '#fff3bf');
    for (const angle of [0, Math.PI / 2, Math.PI, Math.PI * 1.5]) {
      b.circle(Math.cos(angle) * 0.72, Math.sin(angle) * 0.72, 0.1, p.light);
    }
  } else if (entity.type === 'barracks') {
    b.rect(-1.1, -0.65, 2.2, 1.3, p.dark);
    b.poly([[-1.25, -0.65], [0, -1.35], [1.25, -0.65]], p.light);
    b.rect(-0.28, 0.05, 0.56, 0.65, '#0b0e14');
    b.line(0.85, -0.8, 0.85, -1.65, '#e9ecef', 0.06);
    b.poly([[0.85, -1.65], [1.35, -1.45], [0.85, -1.25]], p.accent);
  } else if (entity.type === 'lab') {
    b.circle(0, 0, 0.85, p.dark);
    b.circle(0, 0, 0.62, '#b197fc');
    b.circle(-0.35, -0.1, 0.2, '#a5d8ff');
    b.circle(0.35, 0.15, 0.2, '#94d82d');
    b.line(0.65, -0.55, 0.95, -1.25, '#e9ecef', 0.05);
    b.circle(0.95, -1.25, 0.1, '#ff6b6b');
  } else if (entity.type === 'factory') {
    b.rect(-1.55, -0.85, 3.1, 1.7, p.dark);
    b.rect(-1.25, -0.55, 2.5, 1.1, p.main);
    b.rect(0.65, -1.55, 0.42, 0.85, p.dark);
    b.rect(0.72, -1.65, 0.28, 0.18, '#adb5bd');
    b.circle(-0.45, 0, 0.35, p.light);
    b.circle(-0.45, 0, 0.18, p.dark);
  } else if (def.category === 'tower' || entity.type === 'outpost') {
    b.rect(-0.65, -0.45, 1.3, 1.1, p.dark);
    b.circle(0, -0.35, 0.42, p.main);
    if (entity.type === 'radarTower' || entity.type === 'outpost') {
      b.line(0, -0.55, 0, -1.55, '#e9ecef', 0.06);
      b.poly([[-0.5, -1.25], [0, -1.65], [0.5, -1.25]], p.light);
      b.circle(0, -1.25, 0.12, '#ff6b6b');
    } else if (entity.type === 'mortarTower') {
      b.line(0, -0.45, 0.65, -1.25, p.light, 0.16);
      b.circle(0.65, -1.25, 0.13, '#ff922b');
    } else {
      b.line(0, -0.45, 0.85, -0.65, p.light, 0.11);
      b.circle(0.85, -0.65, 0.09, '#ffd166');
    }
  }
}

export function drawUnitSprite(game, entity, def) {
  const p = team(entity.side);
  const boss = entity.kind === 'boss';
  const scale = boss ? 1.35 : def.radius >= 0.7 ? 1.15 : 1;
  const b = brush(game, entity, scale);
  const alpha = entity.burrowed && !entity.revealed ? 0.35 : 1;
  game.ctx.globalAlpha = alpha;
  shadow(b, boss ? 1.25 : 0.9);
  if (entity.type.startsWith('harvester')) {
    vehicle(b, p, entity.cargo > 0 ? '#ffd166' : p.accent, { drill: true, cargo: entity.cargo > 0 });
  } else if (entity.type === 'normalSoldier' || entity.type === 'lightSoldier') {
    humanoid(b, p, p.accent, { weapon: 'sword' });
  } else if (entity.type === 'heavySoldier') {
    humanoid(b, p, p.accent, { shield: true, scale: 1.1 });
  } else if (entity.type === 'gunner') {
    humanoid(b, p, p.accent, { weapon: 'gun' });
  } else if (entity.type === 'bulwark') {
    humanoid(b, p, p.accent, { shield: true, scale: 1.15 });
  } else if (entity.type === 'frostGunner') {
    humanoid(b, p, '#a5d8ff', { weapon: 'staff' });
  } else if (entity.type === 'charger') {
    b.rect(-0.5, -0.2, 0.9, 0.5, p.dark);
    b.rect(-0.35, -0.35, 0.65, 0.35, p.main);
    b.poly([[0.25, -0.35], [0.75, -0.15], [0.45, 0.2]], p.light);
    b.poly([[0.35, -0.35], [0.55, -0.7], [0.62, -0.25]], '#e9ecef');
    for (const x of [-0.35, 0.25]) b.rect(x, 0.2, 0.14, 0.35, p.dark);
  } else if (entity.type === 'siegeCar') {
    vehicle(b, p, '#ff922b');
    b.circle(0, -0.05, 0.22, '#ff922b');
    b.line(0.1, -0.25, 0.28, -0.48, '#ffd166', 0.05);
  } else if (entity.type === 'iceBuilder') {
    humanoid(b, p, '#a5d8ff', { weapon: 'staff' });
  } else if (entity.type === 'heavyArmor') {
    humanoid(b, p, p.accent, { shield: true, scale: 1.25 });
    b.rect(-0.42, -0.35, 0.18, 0.45, p.light);
    b.rect(0.24, -0.35, 0.18, 0.45, p.light);
  } else if (entity.type === 'artillery') {
    vehicle(b, p, p.accent, { cannon: true, long: entity.mode === 'siege' });
  } else if (entity.type === 'titan') {
    humanoid(b, p, '#ff922b', { weapon: 'hammer', scale: 1.45 });
    b.poly([[-0.35, -0.65], [-0.65, -1.05], [-0.15, -0.78]], '#e9ecef');
    b.poly([[0.35, -0.65], [0.65, -1.05], [0.15, -0.78]], '#e9ecef');
    b.circle(0.55, -0.45, 0.16, '#ff922b');
  } else if (entity.type === 'miner') {
    if (entity.burrowed) {
      b.poly([[-0.55, 0.25], [-0.25, -0.05], [0.25, -0.05], [0.55, 0.25]], '#6b5533');
      if (entity.revealed) {
        b.circle(-0.12, 0.05, 0.06, '#ffd166');
        b.circle(0.12, 0.05, 0.06, '#ffd166');
      }
    } else {
      humanoid(b, p, '#d0bfff', { weapon: 'hammer' });
      b.poly([[0.45, 0.05], [0.8, 0.25], [0.45, 0.42]], '#adb5bd');
    }
  } else if (entity.type === 'darkMatter') {
    humanoid(b, { ...p, main: '#5f3dc4', dark: '#341b6e', light: '#b197fc' }, '#b197fc');
    b.circle(0, -0.05, 0.16, '#e5dbff');
  } else if (entity.type === 'polarCore') {
    b.circle(0, -0.05, 0.35, '#6741d9');
    b.circle(0, -0.05, 0.22, '#b197fc');
    b.circle(0, -0.05, 0.1, '#fff3bf');
    b.line(-0.65, -0.05, 0.65, -0.05, '#d0bfff', 0.05);
    b.circle(-0.65, -0.05, 0.08, '#a5d8ff');
    b.circle(0.65, -0.05, 0.08, '#a5d8ff');
  } else if (entity.type === 'combatAngel') {
    humanoid(b, { ...p, main: '#fff3bf', dark: '#9c6644', light: '#ffffff' }, '#ffd166');
    b.poly([[-0.2, -0.25], [-0.85, -0.65], [-0.55, 0.05], [-0.2, 0.15]], '#e7f5ff');
    b.poly([[0.2, -0.25], [0.85, -0.65], [0.55, 0.05], [0.2, 0.15]], '#e7f5ff');
    b.rect(-0.06, -0.05, 0.12, 0.35, '#ff6b6b');
    b.rect(-0.18, 0.07, 0.36, 0.12, '#ff6b6b');
  } else if (entity.type === 'poisonStinger') {
    humanoid(b, { ...p, main: '#74b816', dark: '#2b8a3e', light: '#d8f5a5' }, '#94d82d', { weapon: 'gun' });
    b.circle(-0.25, 0.05, 0.13, '#94d82d');
    b.circle(0.25, 0.05, 0.13, '#94d82d');
  } else if (entity.type === 'frostling') {
    humanoid(b, { ...p, main: '#74c0fc', dark: '#1864ab', light: '#e7f5ff' }, '#a5d8ff', { weapon: 'staff', scale: 0.75 });
  } else if (entity.type === 'iceBarrier' || entity.type === 'iceWall') {
    const wall = entity.type === 'iceWall';
    b.poly([[-0.65, 0.35], [-0.45, -0.55], [-0.1, -0.85], [0.15, 0.35]], '#74c0fc');
    b.poly([[-0.1, 0.35], [0.25, -0.65], [0.65, -0.35], [0.55, 0.35]], '#a5d8ff');
    if (wall) b.rect(-0.75, 0.25, 1.5, 0.18, '#e7f5ff');
  } else if (entity.type === 'flameCore') {
    b.circle(0, 0, 0.65, '#c92a2a');
    b.circle(0, 0, 0.45, '#ff922b');
    b.circle(0, 0, 0.25, '#fff3bf');
    for (const angle of [0, Math.PI / 2, Math.PI, Math.PI * 1.5]) b.poly([[Math.cos(angle) * 0.45, Math.sin(angle) * 0.45], [Math.cos(angle + 0.35) * 0.95, Math.sin(angle + 0.35) * 0.95], [Math.cos(angle - 0.35) * 0.95, Math.sin(angle - 0.35) * 0.95]], '#ff6b6b');
  } else if (entity.type === 'cornerGuard') {
    humanoid(b, entity.enraged ? { ...p, main: '#ff6b6b', dark: '#c92a2a', light: '#ffc9c9' } : p, '#ffd166', { shield: true, scale: 1.35 });
    b.poly([[-0.35, -0.65], [-0.65, -1.05], [-0.1, -0.78]], '#e9ecef');
    b.poly([[0.35, -0.65], [0.65, -1.05], [0.1, -0.78]], '#e9ecef');
  } else if (entity.type === 'frostGiant') {
    humanoid(b, { ...p, main: '#74c0fc', dark: '#1864ab', light: '#e7f5ff' }, '#a5d8ff', { weapon: 'hammer', scale: 1.55 });
    b.poly([[-0.35, -0.7], [-0.75, -1.25], [-0.15, -0.85]], '#e7f5ff');
    b.poly([[0.35, -0.7], [0.75, -1.25], [0.15, -0.85]], '#e7f5ff');
  } else if (entity.type === 'warMech') {
    const phaseColor = entity.phase === 1 ? '#adb5bd' : entity.phase === 2 ? '#ff6b6b' : '#69db7c';
    b.rect(-0.65, -0.45, 1.3, 0.9, '#343a40');
    b.rect(-0.48, -0.35, 0.96, 0.65, phaseColor);
    b.rect(-0.85, -0.65, 0.35, 0.55, p.dark);
    b.rect(0.5, -0.65, 0.35, 0.55, p.dark);
    b.line(0.55, -0.55, 1.25, -0.85, phaseColor, 0.14);
    b.line(-0.55, -0.55, -1.25, -0.85, phaseColor, 0.14);
    b.rect(-0.45, 0.35, 0.25, 0.55, '#212529');
    b.rect(0.2, 0.35, 0.25, 0.55, '#212529');
    b.circle(0, -0.05, 0.16, '#fff3bf');
  } else {
    humanoid(b, p, p.accent, { weapon: 'sword' });
  }
  game.ctx.globalAlpha = 1;
}
