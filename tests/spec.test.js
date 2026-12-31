import test from 'node:test';
import assert from 'node:assert/strict';
import { Engine } from '../src/engine.js';
import { BUILDINGS } from '../src/data.js';
import { spawnUnit, updateProduction } from '../src/logic.js';

function isolatedEngine() {
  const engine = new Engine();
  engine.state.entities = [];
  engine.state.crystals = [];
  engine.state.projectiles = [];
  engine.state.effects = [];
  engine.state.delayed = [];
  engine.updateAI = () => {};
  return engine;
}

function addBuilding(engine, side, type, x, y) {
  const def = BUILDINGS[type];
  const entity = {
    id: engine.state.nextId++, kind: 'building', type, side, x, y, w: def.size, h: def.size,
    hp: def.hp, maxHp: def.hp, armor: 0, maxArmor: 0, radius: def.size / 2,
    cooldown: 0, queue: [], rally: null, statuses: {}, age: 0
  };
  engine.state.entities.push(entity);
  return entity;
}

test('slow immunity matches freeze, stun, and interrupt exceptions', () => {
  const engine = isolatedEngine();
  const titan = spawnUnit(engine.state, 'blue', 'titan', 10, 10);
  engine.applySlow(titan, 0.4, 2, 'poison');
  assert.ok(Math.abs(titan.statuses.slowAmount - 0.6) < 0.0001);
  const mech = engine.spawnBoss('warMech', 20, 20, 'mech-slow');
  engine.applySlow(mech, 0.4, 2, 'ice');
  assert.equal(mech.statuses.slowAmount, 0.4);
  const giant = engine.spawnBoss('frostGiant', 30, 30, 'giant-slow');
  engine.applySlow(giant, 0.4, 2, 'ice');
  assert.equal(giant.statuses.slowAmount, 0.4);
  const flame = engine.spawnBoss('flameCore', 40, 40, 'flame-slow');
  engine.applySlow(flame, 0.4, 2, 'ice');
  assert.equal(flame.statuses.slowAmount ?? 0, 0);
});

test('training and paid-unit kill EXP retain exact percentages', () => {
  const engine = isolatedEngine();
  const barracks = addBuilding(engine, 'blue', 'barracks', 10, 10);
  const beforeTraining = engine.state.sides.blue.totalExp;
  assert.equal(engine.train(barracks.id, 'gunner').ok, true);
  assert.equal(engine.state.sides.blue.totalExp - beforeTraining, 25);
  const killer = spawnUnit(engine.state, 'blue', 'normalSoldier', 20, 20);
  const target = spawnUnit(engine.state, 'red', 'gunner', 21, 20);
  const beforeKill = engine.state.sides.blue.totalExp;
  engine.damage(killer, target, 10000, 'melee');
  assert.equal(engine.state.sides.blue.totalExp - beforeKill, 37.5);
});

test('rally points move newly produced units from the building', () => {
  const engine = isolatedEngine();
  const barracks = addBuilding(engine, 'blue', 'barracks', 10, 10);
  barracks.rally = { x: 30, y: 30 };
  assert.equal(engine.train(barracks.id, 'normalSoldier').ok, true);
  updateProduction(engine.state, 3);
  const unit = engine.state.entities.find((entity) => entity.type === 'normalSoldier');
  assert.ok(unit.x < 20);
  assert.deepEqual(unit.order, { type: 'move', x: 30, y: 30 });
});

test('artillery movement resets the consecutive-fire ramp', () => {
  const engine = isolatedEngine();
  const artillery = spawnUnit(engine.state, 'blue', 'artillery', 10, 10);
  artillery.shots = 6;
  engine.moveToward(artillery, 12, 10, 0.05);
  assert.equal(artillery.shots, 0);
});

test('frost shield also applies to units created during its duration', () => {
  const engine = isolatedEngine();
  const boss = engine.spawnBoss('frostGiant', 20, 20, 'frost-shield');
  const killer = spawnUnit(engine.state, 'red', 'normalSoldier', 40, 40);
  engine.kill(boss, killer, 'melee');
  const later = spawnUnit(engine.state, 'red', 'gunner', 41, 40);
  engine.applyFrostShields();
  assert.equal(later.statuses.shield, 200);
  assert.equal(later.statuses.shieldUntil, engine.state.sides.red.buffs.frostUntil);
});

test('overload increases generator output and unit movement speed', () => {
  const engine = isolatedEngine();
  addBuilding(engine, 'blue', 'generator1', 10, 10);
  const soldier = spawnUnit(engine.state, 'blue', 'normalSoldier', 20, 20);
  engine.state.sides.blue.buffs.overloadUntil = 10;
  const energy = engine.state.sides.blue.energy;
  engine.updateEconomy(1);
  assert.ok(Math.abs(engine.state.sides.blue.energy - energy - 19.5) < 0.001);
  assert.equal(engine.speedFactor(soldier), 1.2);
});
