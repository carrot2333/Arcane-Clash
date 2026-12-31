import {
  BUILDABLE,
  BUILDINGS,
  BOSSES,
  CENTER,
  MAP_SIZE,
  UNITS,
  createCrystalField,
  createStartingEntities
} from './data.js';

export function expRequired(level) {
  return 350 + 250 * (level - 1);
}

export function addExp(state, side, amount) {
  const target = state.sides[side];
  if (!target || !Number.isFinite(amount) || amount <= 0) return;
  target.totalExp += amount;
  target.exp += amount;
  while (target.exp >= expRequired(target.level)) {
    target.exp -= expRequired(target.level);
    target.level += 1;
  }
}

export function createInitialState() {
  const starting = createStartingEntities();
  return {
    time: 0,
    mapSize: MAP_SIZE,
    crystals: createCrystalField(),
    entities: starting.entities,
    nextId: starting.nextId,
    sides: {
      blue: { crystals: 1000, energy: 500, level: 1, exp: 0, totalExp: 0, beacon: false, buffs: {} },
      red: { crystals: 1000, energy: 500, level: 1, exp: 0, totalExp: 0, beacon: false, buffs: {} }
    },
    effects: [],
    projectiles: [],
    bossRespawns: [],
    delayed: [],
    winner: null,
    bossFlags: {},
    aiTimer: 0
  };
}

export function getDef(entity) {
  if (!entity) return undefined;
  if (entity.kind === 'building') return BUILDINGS[entity.type];
  if (entity.kind === 'boss') return BOSSES[entity.type];
  return UNITS[entity.type];
}

export function isAlive(entity) {
  return entity && entity.hp > 0;
}

export function distance(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

export function crystalCenter(crystal) {
  return { x: crystal.x + crystal.w / 2, y: crystal.y + crystal.h / 2 };
}

export function radiusOf(entity) {
  const def = getDef(entity);
  return def?.radius ?? entity.radius ?? (def?.size ? def.size / 2 : 0.5);
}

export function getWinner(state) {
  const blueBase = state.entities.find((entity) => entity.kind === 'building' && entity.type === 'mainBase' && entity.side === 'blue');
  const redBase = state.entities.find((entity) => entity.kind === 'building' && entity.type === 'mainBase' && entity.side === 'red');
  const blueDown = !blueBase || blueBase.hp <= 0;
  const redDown = !redBase || redBase.hp <= 0;
  if (blueDown && redDown) return 'draw';
  if (redDown) return 'blue';
  if (blueDown) return 'red';
  return null;
}

export function canPlaceBuilding(state, side, type, x, y) {
  const def = BUILDINGS[type];
  if (!def || !BUILDABLE.includes(type)) return { ok: false, reason: 'invalid' };
  const owner = state.sides[side];
  if (!owner) return { ok: false, reason: 'invalid' };
  if (owner.level < def.unlock) return { ok: false, reason: 'level' };
  if (owner.crystals < def.cost) return { ok: false, reason: 'crystals' };
  const half = def.size / 2;
  if (x - half < 0 || y - half < 0 || x + half > MAP_SIZE || y + half > MAP_SIZE) {
    return { ok: false, reason: 'bounds' };
  }
  const rectangle = { left: x - half, right: x + half, top: y - half, bottom: y + half };
  for (const crystal of state.crystals) {
    if (crystal.amount <= 0) continue;
    if (rectangle.left < crystal.x + crystal.w && rectangle.right > crystal.x && rectangle.top < crystal.y + crystal.h && rectangle.bottom > crystal.y) {
      return { ok: false, reason: 'crystal' };
    }
  }
  for (const entity of state.entities) {
    if (entity.kind !== 'building' || entity.hp <= 0) continue;
    const other = getDef(entity);
    const otherHalf = other.size / 2;
    if (rectangle.left < entity.x + otherHalf && rectangle.right > entity.x - otherHalf && rectangle.top < entity.y + otherHalf && rectangle.bottom > entity.y - otherHalf) {
      return { ok: false, reason: 'overlap' };
    }
  }
  if (def.category === 'generator' || def.category === 'tower') {
    const anchors = state.entities.filter((entity) =>
      entity.side === side && entity.kind === 'building' && entity.hp > 0 &&
      (entity.type === 'mainBase' || entity.type === 'receiving')
    );
    if (!anchors.some((anchor) => distance(anchor, { x, y }) <= 14)) {
      return { ok: false, reason: 'radius' };
    }
  }
  return { ok: true };
}

export function placeBuilding(state, side, type, x, y) {
  const check = canPlaceBuilding(state, side, type, x, y);
  if (!check.ok) return check;
  const def = BUILDINGS[type];
  state.sides[side].crystals -= def.cost;
  const entity = {
    id: state.nextId++, kind: 'building', type, side, x, y, w: def.size, h: def.size,
    hp: def.hp, maxHp: def.hp, armor: 0, maxArmor: 0, radius: def.size / 2,
    cooldown: 0, queue: [], rally: null, statuses: {}, age: 0
  };
  state.entities.push(entity);
  addExp(state, side, def.buildExp ?? 0);
  return { ok: true, entity };
}

export function spawnUnit(state, side, type, x, y, summoned = false) {
  const def = UNITS[type];
  if (!def) return null;
  const entity = {
    id: state.nextId++, kind: 'unit', type, side, x, y, hp: def.hp, maxHp: def.hp,
    armor: def.armor ?? 0, maxArmor: (def.armor ?? 0) * (def.armorLayers ?? 1),
    armorLayers: def.armorLayers ?? 1, cooldown: 0, order: null, state: 'idle',
    cargo: 0, targetCluster: null, burrowed: false, revealed: false, statuses: {}, summoned,
    age: 0, shots: 0, mode: type === 'artillery' ? 'move' : undefined,
    modeSwitch: 0, modePending: null, burrowCooldownUntil: 0,
    abilityTimer: def.charge?.cooldown ?? def.taunt?.cooldown ?? def.pulse?.cooldown ?? def.cooldown ?? 0,
    halfSummoned: false
  };
  state.entities.push(entity);
  return entity;
}

export function queueUnit(state, building, type) {
  const unit = UNITS[type];
  const buildingDef = BUILDINGS[building.type];
  if (!unit || !buildingDef?.train?.includes(type)) return { ok: false, reason: 'invalid' };
  if (building.queue.length >= (buildingDef.queue ?? 1)) return { ok: false, reason: 'queue' };
  const owner = state.sides[building.side];
  if (owner.level < unit.unlock) return { ok: false, reason: 'level' };
  const resource = unit.resource ?? 'energy';
  if (owner[resource] < unit.cost) return { ok: false, reason: resource };
  owner[resource] -= unit.cost;
  building.queue.push({ type, remaining: unit.trainTime, total: unit.trainTime });
  if (resource === 'energy') addExp(state, building.side, unit.cost * 0.1);
  return { ok: true };
}

export function updateProduction(state, dt) {
  for (const building of state.entities) {
    if (building.kind !== 'building' || building.hp <= 0 || building.queue.length === 0) continue;
    const buildingDef = BUILDINGS[building.type];
    const offset = buildingDef.size / 2 + 0.6;
    let available = dt;
    while (building.queue.length > 0) {
      const item = building.queue[0];
      if (item.remaining > available) {
        item.remaining -= available;
        break;
      }
      available -= item.remaining;
      building.queue.shift();
      const unit = spawnUnit(state, building.side, item.type, building.x + (building.side === 'blue' ? offset : -offset), building.y);
      if (building.rally && unit) unit.order = { type: 'move', x: building.rally.x, y: building.rally.y };
      if (available <= 0) break;
    }
  }
}

export function applyDamage(state, source, target, amount, type = 'melee', options = {}) {
  if (!isAlive(target) || amount <= 0) return { dealt: 0, killed: false, armorBroken: false };
  const def = getDef(target);
  const category = options.category ?? type;
  if (target.burrowed && !target.revealed && category !== 'explosive') {
    return { dealt: 0, killed: false, armorBroken: false };
  }
  let damage = amount;
  if (target.burrowed && !target.revealed && category === 'explosive') damage *= 0.55;
  if (category !== 'true') {
    const resist = def?.resist?.[category] ?? 0;
    damage *= 1 - resist;
    if ((target.statuses?.armorBreakUntil ?? 0) > state.time) damage *= 1.3;
  }
  if ((target.statuses?.damageReductionUntil ?? 0) > state.time) {
    damage *= 1 - (target.statuses.damageReduction ?? 0);
  }
  if (target.statuses?.shield > 0) {
    const absorbed = Math.min(target.statuses.shield, damage);
    target.statuses.shield -= absorbed;
    damage -= absorbed;
  }
  let remaining = damage;
  let armorBroken = false;
  if (target.armor > 0 && category !== 'true') {
    const armorClass = def?.armorClass ?? 'one';
    const armorApplies = armorClass !== 'two' || category === 'bullet';
    if (armorApplies) {
      const layers = target.armorLayers ?? 1;
      if (remaining >= target.armor) {
        const brokenArmor = target.armor;
        target.armor = 0;
        target.armorLayers = Math.max(0, layers - 1);
        armorBroken = true;
        if (layers > 1) {
          if (target.armorLayers > 0) target.armor = def.armor;
          remaining = 0;
        } else {
          remaining -= brokenArmor;
        }
      } else {
        target.armor -= remaining;
        remaining = 0;
      }
    }
  }
  target.hp = Math.max(0, target.hp - remaining);
  return { dealt: damage, killed: target.hp <= 0, armorBroken };
}

export function nearestEnemy(state, entity, range = Infinity, includeBuildings = true, options = {}) {
  let best = null;
  let bestDistance = range;
  const attackerDef = getDef(entity);
  const canHitBurrowed = options.includeBurrowed || attackerDef?.attackType === 'explosive' || attackerDef?.defense?.type === 'explosive';
  for (const candidate of state.entities) {
    if (candidate.id === entity.id || candidate.hp <= 0 || candidate.side === entity.side) continue;
    if (entity.side === 'neutral' && candidate.side === 'neutral') continue;
    if (!includeBuildings && candidate.kind === 'building') continue;
    if (candidate.burrowed && !candidate.revealed && !canHitBurrowed) continue;
    const d = distance(entity, candidate);
    if (d < bestDistance) {
      best = candidate;
      bestDistance = d;
    }
  }
  return best;
}

export function centerBeaconControl(state) {
  const controls = { blue: false, red: false };
  for (const side of ['blue', 'red']) {
    controls[side] = state.entities.some((entity) =>
      entity.side === side && entity.hp > 0 && entity.kind !== 'building' && distance(entity, CENTER) <= 5
    );
  }
  return controls;
}
