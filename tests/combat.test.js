import test from 'node:test';
import assert from 'node:assert/strict';
import { Engine } from '../src/engine.js';
import { UNITS } from '../src/data.js';
import { spawnUnit } from '../src/logic.js';

function combatEngine(type) {
  const engine = new Engine();
  engine.state.entities = [];
  engine.state.crystals = [];
  engine.updateAI = () => {};
  const unit = spawnUnit(engine.state, 'blue', type, 10, 10);
  const target = spawnUnit(engine.state, 'red', 'normalSoldier', 16, 10);
  target.hp = target.maxHp = 100000;
  return { engine, unit, target };
}

test('all combat units, including summon templates, engage nearby enemies', () => {
  for (const [type, def] of Object.entries(UNITS)) {
    if (!(def.damage > 0 || def.kamikaze) || def.harvester || def.structure) continue;
    const { engine, unit, target } = combatEngine(type);
    for (let i = 0; i < 200; i += 1) {
      engine.updateUnit(unit, 0.05);
      engine.updateProjectiles(0.05);
    }
    assert.ok(target.hp < target.maxHp || unit.deathHandled, `${type} did not engage`);
  }
});

test('summoned light and heavy soldiers use basic melee attacks', () => {
  for (const type of ['lightSoldier', 'heavySoldier']) {
    const { engine, unit, target } = combatEngine(type);
    for (let i = 0; i < 40; i += 1) engine.updateUnit(unit, 0.05);
    assert.ok(target.hp < target.maxHp, type);
  }
});
