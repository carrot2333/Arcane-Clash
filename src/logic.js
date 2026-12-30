export const WIDTH = 480;
export const HEIGHT = 270;
export const SUPPLY_CAP = 30;

export const UNIT_TYPES = {
  infantry: {
    cost: 50,
    hp: 60,
    speed: 30,
    damage: 6,
    range: 20,
    cooldown: 0.8,
    radius: 3
  },
  tank: {
    cost: 150,
    hp: 180,
    speed: 20,
    damage: 18,
    range: 34,
    cooldown: 1.4,
    radius: 5
  }
};

export function createInitialState() {
  return {
    sides: {
      blue: {
        resources: 500,
        base: {
          id: 'base-blue',
          side: 'blue',
          kind: 'base',
          x: 48,
          y: 135,
          hp: 1000,
          maxHp: 1000,
          radius: 16
        }
      },
      red: {
        resources: 500,
        base: {
          id: 'base-red',
          side: 'red',
          kind: 'base',
          x: 432,
          y: 135,
          hp: 1000,
          maxHp: 1000,
          radius: 16
        }
      }
    },
    units: [],
    nextId: 1
  };
}

export function distance(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

export function applyDamage(target, amount) {
  target.hp = Math.max(0, target.hp - amount);
  return target.hp;
}

export function getWinner(state) {
  const blueDown = state.sides.blue.base.hp <= 0;
  const redDown = state.sides.red.base.hp <= 0;
  if (blueDown && redDown) return 'draw';
  if (redDown) return 'blue';
  if (blueDown) return 'red';
  return null;
}

export function unitCount(state, side) {
  return state.units.filter((unit) => unit.side === side && unit.hp > 0).length;
}

export function canTrain(state, side, type) {
  const def = UNIT_TYPES[type];
  return Boolean(
    def &&
    state.sides[side].base.hp > 0 &&
    state.sides[side].resources >= def.cost &&
    unitCount(state, side) < SUPPLY_CAP
  );
}

export function trainUnit(state, side, type) {
  if (!canTrain(state, side, type)) return null;
  const def = UNIT_TYPES[type];
  const base = state.sides[side].base;
  const count = unitCount(state, side);
  state.sides[side].resources -= def.cost;
  const unit = {
    id: state.nextId++,
    side,
    type,
    x: base.x + (side === 'blue' ? 26 : -26),
    y: base.y + ((count % 5) - 2) * 8,
    hp: def.hp,
    maxHp: def.hp,
    cooldown: 0,
    order: null
  };
  state.units.push(unit);
  return unit;
}

export function moveToward(unit, target, dt, stopDistance = 0) {
  const def = UNIT_TYPES[unit.type];
  const dx = target.x - unit.x;
  const dy = target.y - unit.y;
  const dist = Math.hypot(dx, dy);
  if (dist <= stopDistance || dist === 0) return true;
  const step = Math.min(dist - stopDistance, def.speed * dt);
  unit.x = Math.max(8, Math.min(WIDTH - 8, unit.x + (dx / dist) * step));
  unit.y = Math.max(8, Math.min(HEIGHT - 8, unit.y + (dy / dist) * step));
  return dist - step <= stopDistance + 0.001;
}

export function attackIfReady(attacker, target) {
  const def = UNIT_TYPES[attacker.type];
  const targetRadius = target.kind === 'base' ? target.radius : UNIT_TYPES[target.type].radius;
  if (attacker.cooldown > 0 || target.hp <= 0) return false;
  if (distance(attacker, target) > def.range + targetRadius) return false;
  applyDamage(target, def.damage);
  attacker.cooldown = def.cooldown;
  return true;
}
