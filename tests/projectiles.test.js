import test from 'node:test';
import assert from 'node:assert/strict';
import { Engine } from '../src/engine.js';
import { UNITS } from '../src/data.js';
import { spawnUnit } from '../src/logic.js';

function engineWithUnits() {
  const engine = new Engine();
  engine.state.entities = [];
  engine.state.crystals = [];
  engine.state.projectiles = [];
  engine.state.effects = [];
  engine.state.delayed = [];
  engine.updateAI = () => {};
  return engine;
}

test('piercing spores continue through multiple enemies', () => {
  const engine = engineWithUnits();
  const stinger = spawnUnit(engine.state, 'blue', 'poisonStinger', 10, 10);
  const first = spawnUnit(engine.state, 'red', 'normalSoldier', 13, 10);
  const second = spawnUnit(engine.state, 'red', 'normalSoldier', 16, 10);
  engine.fire(stinger, first, {
    damage: 12,
    type: 'spore',
    pierce: true,
    range: 7,
    poison: UNITS.poisonStinger.poison,
    speed: 16
  });
  for (let i = 0; i < 20; i += 1) engine.updateProjectiles(0.05);
  assert.equal(first.hp, 168);
  assert.equal(second.hp, 168);
  assert.equal(first.statuses.poisonStacks, 1);
  assert.equal(second.statuses.poisonStacks, 1);
});

test('bulwark stops a piercing spore before the target behind it', () => {
  const engine = engineWithUnits();
  const stinger = spawnUnit(engine.state, 'blue', 'poisonStinger', 10, 10);
  const bulwark = spawnUnit(engine.state, 'red', 'bulwark', 13, 10);
  const behind = spawnUnit(engine.state, 'red', 'normalSoldier', 16, 10);
  engine.fire(stinger, bulwark, {
    damage: 12,
    type: 'spore',
    pierce: true,
    range: 7,
    poison: UNITS.poisonStinger.poison,
    speed: 16
  });
  for (let i = 0; i < 20; i += 1) engine.updateProjectiles(0.05);
  assert.ok(bulwark.armor < 900);
  assert.equal(behind.hp, 180);
  assert.equal(behind.statuses.poisonStacks ?? 0, 0);
});

test('center boss rotation replaces the previous flame core', () => {
  const engine = engineWithUnits();
  const first = engine.spawnBoss('flameCore', 48, 44, 'flame-1');
  const second = engine.spawnBoss('flameCore', 48, 52, 'flame-2');
  assert.equal(first.deathHandled, true);
  assert.equal(second.deathHandled, undefined);
  assert.equal(engine.state.entities.filter((entity) => entity.kind === 'boss' && entity.hp > 0).length, 1);
});
