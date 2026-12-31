import test from 'node:test';
import assert from 'node:assert/strict';
import { Engine } from '../src/engine.js';
import {
  addExp,
  applyDamage,
  canPlaceBuilding,
  createInitialState,
  expRequired,
  getWinner,
  placeBuilding,
  queueUnit,
  spawnUnit,
  updateProduction
} from '../src/logic.js';
import { MAP_SIZE, UNITS, BOSSES } from '../src/data.js';

test('map and crystal field use the 96x96 specification', () => {
  const state = createInitialState();
  assert.equal(state.mapSize, MAP_SIZE);
  assert.equal(MAP_SIZE, 96);
  assert.equal(state.crystals.filter((crystal) => crystal.type === 'gold').length, 4);
  assert.equal(state.crystals.filter((crystal) => crystal.type === 'purple').length, 8);
  assert.equal(state.crystals.reduce((sum, crystal) => sum + crystal.maxAmount, 0), 188000);
});

test('each side starts with base, generator, barracks and two harvesters', () => {
  const state = createInitialState();
  for (const side of ['blue', 'red']) {
    const entities = state.entities.filter((entity) => entity.side === side);
    assert.equal(entities.filter((entity) => entity.type === 'mainBase').length, 1);
    assert.equal(entities.filter((entity) => entity.type === 'generator1').length, 1);
    assert.equal(entities.filter((entity) => entity.type === 'barracks').length, 1);
    assert.equal(entities.filter((entity) => entity.type === 'harvester1').length, 2);
  }
});

test('EXP levels use the specified formula', () => {
  assert.equal(expRequired(1), 350);
  assert.equal(expRequired(2), 600);
  assert.equal(expRequired(3), 850);
  const state = createInitialState();
  addExp(state, 'blue', 350);
  assert.equal(state.sides.blue.level, 2);
  assert.equal(state.sides.blue.exp, 0);
  addExp(state, 'blue', 600);
  assert.equal(state.sides.blue.level, 3);
  assert.equal(state.sides.blue.exp, 0);
});

test('building placement checks cost, overlap and construction radius', () => {
  const state = createInitialState();
  const base = state.entities.find((entity) => entity.type === 'mainBase' && entity.side === 'blue');
  assert.equal(canPlaceBuilding(state, 'blue', 'generator1', base.x + 5, base.y).ok, true);
  assert.equal(canPlaceBuilding(state, 'blue', 'generator1', 48, 48).reason, 'radius');
  state.sides.blue.crystals = 0;
  assert.equal(canPlaceBuilding(state, 'blue', 'generator1', base.x + 5, base.y).reason, 'crystals');
});

test('placing a building spends crystals and grants construction EXP', () => {
  const state = createInitialState();
  const before = state.sides.blue.totalExp;
  const result = placeBuilding(state, 'blue', 'gunTower', 20, 48);
  assert.equal(result.ok, true);
  assert.equal(state.sides.blue.crystals, 700);
  assert.equal(state.sides.blue.totalExp, before + 100);
});

test('production queue spends energy and spawns the unit', () => {
  const state = createInitialState();
  const barracks = state.entities.find((entity) => entity.type === 'barracks' && entity.side === 'blue');
  const result = queueUnit(state, barracks, 'normalSoldier');
  assert.equal(result.ok, true);
  assert.equal(state.sides.blue.energy, 380);
  updateProduction(state, 3);
  assert.equal(state.entities.filter((entity) => entity.type === 'normalSoldier').length, 1);
});

test('damage respects armor and true damage bypasses it', () => {
  const state = createInitialState();
  const unit = spawnUnit(state, 'blue', 'bulwark', 10, 10);
  const source = spawnUnit(state, 'red', 'normalSoldier', 11, 10);
  applyDamage(state, source, unit, 100, 'melee');
  assert.equal(unit.armor, 800);
  applyDamage(state, source, unit, 100, 'true');
  assert.equal(unit.armor, 800);
  assert.equal(unit.hp, 300);
});

test('destroying a main base ends the game', () => {
  const state = createInitialState();
  const base = state.entities.find((entity) => entity.type === 'mainBase' && entity.side === 'red');
  base.hp = 0;
  assert.equal(getWinner(state), 'blue');
});

test('harvester mines and delivers crystals', () => {
  const engine = new Engine();
  const harvester = engine.state.entities.find((entity) => entity.type === 'harvester1' && entity.side === 'blue');
  for (let i = 0; i < 1200; i += 1) engine.update(0.05);
  assert.ok(harvester.cargo >= 0);
  assert.ok(engine.state.sides.blue.totalExp > 0);
  assert.ok(engine.state.crystals.some((crystal) => crystal.amount < crystal.maxAmount));
});

test('engine runs through boss spawn times without throwing', () => {
  const engine = new Engine();
  for (let i = 0; i < 1500; i += 1) engine.update(0.05);
  assert.ok(engine.state.time >= 70);
  assert.ok(engine.state.entities.length > 0);
});

test('all unit and boss definitions can be instantiated and updated', () => {
  const engine = new Engine();
  for (const type of Object.keys(UNITS)) {
    const unit = spawnUnit(engine.state, 'blue', type, 40, 40, true);
    assert.ok(unit, type);
  }
  for (const type of Object.keys(BOSSES)) {
    engine.spawnBoss(type, 48, 48, `test-${type}`);
  }
  for (let i = 0; i < 200; i += 1) engine.update(0.05);
  assert.ok(engine.state.time >= 10);
});
