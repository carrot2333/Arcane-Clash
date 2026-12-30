import test from 'node:test';
import assert from 'node:assert/strict';
import { Engine } from '../src/engine.js';

test('boss schedule rotates center bosses and reaches the war mech', () => {
  const engine = new Engine();
  engine.updateAI = () => {};
  for (const time of [120, 180, 240, 360, 480, 720]) {
    engine.state.time = time;
    engine.updateBossSpawns();
  }
  for (const flag of ['flame1', 'flame2', 'flame3', 'corners', 'frost', 'mech']) {
    assert.equal(engine.state.bossFlags[flag], true, flag);
  }
  const bosses = engine.state.entities.filter((entity) => entity.kind === 'boss' && entity.hp > 0);
  assert.equal(bosses.filter((entity) => entity.type === 'flameCore').length, 0);
  assert.equal(bosses.filter((entity) => entity.type === 'frostGiant').length, 1);
  assert.equal(bosses.filter((entity) => entity.type === 'warMech').length, 1);
  assert.equal(bosses.filter((entity) => entity.type === 'cornerGuard').length, 4);
});

test('corner guard respawns after its delay', () => {
  const engine = new Engine();
  const boss = engine.spawnBoss('cornerGuard', 6, 6, 'corner-respawn-test');
  engine.kill(boss, { side: 'blue', type: 'normalSoldier' }, 'melee');
  assert.equal(engine.state.bossRespawns.length, 1);
  const respawn = engine.state.bossRespawns[0];
  engine.state.time = respawn.at;
  engine.updateBossSpawns();
  assert.ok(engine.state.entities.some((entity) => entity.kind === 'boss' && entity.type === 'cornerGuard' && entity.hp > 0 && entity.x === 6 && entity.y === 6));
});
