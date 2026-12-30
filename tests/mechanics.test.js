import test from 'node:test';
import assert from 'node:assert/strict';
import { Engine } from '../src/engine.js';
import { BUILDINGS, UNITS } from '../src/data.js';
import { applyDamage, nearestEnemy, spawnUnit } from '../src/logic.js';

function isolatedEngine() {
  const engine = new Engine();
  engine.state.entities = [];
  engine.state.crystals = [];
  engine.state.projectiles = [];
  engine.state.effects = [];
  engine.state.delayed = [];
  engine.state.bossRespawns = [];
  engine.state.bossFlags = {};
  engine.state.winner = null;
  engine.updateAI = () => {};
  return engine;
}

function addUnit(engine, side, type, x, y, summoned = false) {
  return spawnUnit(engine.state, side, type, x, y, summoned);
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

test('multi-layer armor does not overflow and second-class armor only stops bullets', () => {
  const engine = isolatedEngine();
  const heavy = addUnit(engine, 'blue', 'heavyArmor', 10, 10);
  const source = addUnit(engine, 'red', 'normalSoldier', 11, 10);
  const result = applyDamage(engine.state, source, heavy, 1300, 'bullet');
  assert.equal(result.armorBroken, true);
  assert.equal(heavy.armorLayers, 1);
  assert.equal(heavy.armor, 1300);
  assert.equal(heavy.hp, 600);
  applyDamage(engine.state, source, heavy, 100, 'bullet');
  assert.equal(heavy.armor, 1200);
  const previous = UNITS.bulwark.armorClass;
  UNITS.bulwark.armorClass = 'two';
  try {
    const bulwark = addUnit(engine, 'blue', 'bulwark', 20, 20);
    applyDamage(engine.state, source, bulwark, 100, 'bullet');
    assert.equal(bulwark.armor, 800);
    applyDamage(engine.state, source, bulwark, 100, 'melee');
    assert.equal(bulwark.armor, 800);
    assert.equal(bulwark.hp, 300);
  } finally {
    if (previous == null) delete UNITS.bulwark.armorClass;
    else UNITS.bulwark.armorClass = previous;
  }
});

test('harvester delivery grants floor of ten percent EXP', () => {
  const engine = isolatedEngine();
  addBuilding(engine, 'blue', 'mainBase', 10, 10);
  const harvester = addUnit(engine, 'blue', 'harvester1', 10, 10);
  harvester.cargo = 125;
  harvester.state = 'return';
  const before = engine.state.sides.blue.totalExp;
  engine.updateHarvester(harvester, 0.05);
  assert.equal(engine.state.sides.blue.crystals, 1125);
  assert.equal(engine.state.sides.blue.totalExp - before, 12);
  assert.equal(harvester.cargo, 0);
});

test('frost gunner replaces every fifth shot with the big ice shell', () => {
  const engine = isolatedEngine();
  const gunner = addUnit(engine, 'blue', 'frostGunner', 10, 10);
  const target = addUnit(engine, 'red', 'normalSoldier', 15, 10);
  target.hp = target.maxHp = 10000;
  for (let i = 0; i < 5; i += 1) {
    gunner.cooldown = 0;
    engine.attack(gunner, target);
  }
  assert.equal(engine.state.projectiles.length, 5);
  const big = engine.state.projectiles.at(-1);
  assert.equal(big.damage, 60);
  assert.equal(big.splash, 20);
  assert.equal(big.splashRadius, 2);
  assert.equal(big.slow.amount, 0.4);
});

test('charger charge interrupts casting and armor break grants damage reduction', () => {
  const engine = isolatedEngine();
  const charger = addUnit(engine, 'blue', 'charger', 10, 10);
  const target = addUnit(engine, 'red', 'normalSoldier', 14, 10);
  charger.abilityTimer = 0;
  engine.updateCharger(charger);
  assert.equal(target.hp, 70);
  assert.ok(target.statuses.interruptUntil > engine.state.time);
  assert.equal(charger.abilityTimer, 11);
  const armored = addUnit(engine, 'blue', 'charger', 20, 20);
  const source = addUnit(engine, 'red', 'normalSoldier', 21, 20);
  const result = engine.damage(source, armored, 650, 'melee');
  assert.equal(result.armorBroken, true);
  assert.equal(armored.statuses.damageReduction, 0.55);
  assert.ok(armored.statuses.damageReductionUntil > engine.state.time);
  const hp = armored.hp;
  engine.damage(source, armored, 100, 'true', { category: 'poison' });
  assert.equal(armored.hp, hp - 45);
});

test('siege car deals the full generator kamikaze damage', () => {
  const engine = isolatedEngine();
  const car = addUnit(engine, 'blue', 'siegeCar', 10, 10);
  const generator = addBuilding(engine, 'red', 'generator1', 10.5, 10);
  assert.equal(engine.updateSiegeCar(car), true);
  assert.equal(generator.hp, 40);
  assert.equal(car.deathHandled, true);
});

test('ice barriers apply thorns and four destroyed barriers upgrade the next wall', () => {
  const engine = isolatedEngine();
  const builder = addUnit(engine, 'blue', 'iceBuilder', 10, 10);
  const enemy = addUnit(engine, 'red', 'normalSoldier', 13, 10);
  builder.abilityTimer = 0;
  engine.updateIceBuilder(builder);
  const barrier = engine.state.entities.find((entity) => entity.type === 'iceBarrier');
  assert.equal(barrier.hp, 450);
  assert.equal(barrier.ownerId, builder.id);
  const attacker = addUnit(engine, 'red', 'normalSoldier', barrier.x + 0.5, barrier.y);
  engine.damage(attacker, barrier, 10, 'melee');
  assert.equal(attacker.statuses.slowAmount, 0.3);
  assert.ok(attacker.statuses.thornsUntil > engine.state.time);
  const hp = attacker.hp;
  engine.updateStatuses(attacker, 1);
  assert.equal(attacker.hp, hp - 10);
  builder.barriersDestroyed = 4;
  builder.abilityTimer = 0;
  barrier.hp = 0;
  barrier.deathHandled = true;
  engine.updateIceBuilder(builder);
  const wall = engine.state.entities.find((entity) => entity.type === 'iceWall' && entity.hp > 0);
  assert.equal(wall.hp, 1300);
  assert.equal(enemy.hp, 180);
});

test('heavy armor protects nearby friendly units from explosive damage and taunts', () => {
  const engine = isolatedEngine();
  const heavy = addUnit(engine, 'blue', 'heavyArmor', 10, 10);
  const ally = addUnit(engine, 'blue', 'normalSoldier', 11, 10);
  const enemy = addUnit(engine, 'red', 'normalSoldier', 12, 10);
  engine.damage(enemy, ally, 100, 'explosive');
  assert.equal(ally.hp, 80);
  ally.hp = 180;
  engine.areaDamage(enemy, ally.x, ally.y, 0.1, 100, 'explosive');
  assert.equal(ally.hp, 105);
  heavy.abilityTimer = 0;
  engine.updateHeavyArmor(heavy);
  assert.equal(enemy.tauntTargetId, heavy.id);
  assert.ok(enemy.tauntUntil > engine.state.time);
});

test('artillery completes mode switches, respects minimum range, and uses heavy shells', () => {
  const engine = isolatedEngine();
  const artillery = addUnit(engine, 'blue', 'artillery', 10, 10);
  const target = addUnit(engine, 'red', 'normalSoldier', 15, 10);
  target.hp = target.maxHp = 10000;
  assert.equal(engine.toggleArtillery(artillery), true);
  assert.equal(artillery.mode, 'move');
  engine.state.time += 1.5;
  engine.updateStatuses(artillery, 0);
  assert.equal(artillery.mode, 'siege');
  const previousRandom = Math.random;
  Math.random = () => 0.99;
  try {
    artillery.cooldown = 0;
    engine.attack(artillery, target);
  } finally {
    Math.random = previousRandom;
  }
  assert.equal(target.hp, 9860);
  const close = addUnit(engine, 'red', 'normalSoldier', 12, 10);
  artillery.cooldown = 0;
  engine.attack(artillery, close);
  assert.equal(close.hp, 180);
  assert.equal(artillery.cooldown, 0);
  const moving = addUnit(engine, 'blue', 'artillery', 30, 30);
  moving.mode = 'siege';
  engine.command([moving.id], { x: 40, y: 30 });
  assert.equal(moving.mode, 'siege');
  assert.equal(moving.modePending, 'move');
  const startX = moving.x;
  engine.updateUnit(moving, 0.05);
  assert.equal(moving.x, startX);
  engine.state.time += 1.5;
  engine.updateStatuses(moving, 0);
  engine.updateUnit(moving, 0.05);
  assert.equal(moving.mode, 'move');
  assert.ok(moving.x > startX);
});

test('titan warmup and damage-type resistances are applied', () => {
  const engine = isolatedEngine();
  const titan = addUnit(engine, 'blue', 'titan', 10, 10);
  const source = addUnit(engine, 'red', 'normalSoldier', 11, 10);
  assert.equal(engine.speedFactor(titan), 0.5);
  titan.age = 4;
  assert.equal(engine.speedFactor(titan), 1);
  const cases = [
    ['bullet', 3555],
    ['melee', 3535],
    ['explosive', 3530],
    ['spore', 3560]
  ];
  for (const [type, expected] of cases) {
    titan.hp = 3600;
    engine.damage(source, titan, 100, type);
    assert.equal(titan.hp, expected, type);
  }
  titan.hp = 3600;
  engine.damage(source, titan, 100, 'true', { category: 'poison' });
  assert.equal(titan.hp, 3500);
});

test('titan bullet death drops two heavy soldiers while poison death does not', () => {
  const bulletEngine = isolatedEngine();
  const bulletTitan = addUnit(bulletEngine, 'blue', 'titan', 10, 10);
  const bulletSource = addUnit(bulletEngine, 'red', 'normalSoldier', 11, 10);
  bulletEngine.damage(bulletSource, bulletTitan, 10000, 'bullet');
  assert.equal(bulletEngine.state.entities.filter((entity) => entity.type === 'heavySoldier' && entity.side === 'blue').length, 2);
  const poisonEngine = isolatedEngine();
  const poisonTitan = addUnit(poisonEngine, 'blue', 'titan', 10, 10);
  poisonEngine.damage({ side: 'red', type: 'poison' }, poisonTitan, 10000, 'true', { category: 'poison' });
  assert.equal(poisonEngine.state.entities.filter((entity) => entity.type === 'heavySoldier').length, 0);
  assert.equal(poisonEngine.state.delayed.length, 0);
});

test('titan explosive death schedules its delayed blast', () => {
  const engine = isolatedEngine();
  const titan = addUnit(engine, 'blue', 'titan', 10, 10);
  const source = addUnit(engine, 'red', 'normalSoldier', 11, 10);
  engine.damage(source, titan, 10000, 'explosive');
  assert.equal(engine.state.delayed.length, 1);
  assert.equal(engine.state.delayed[0].kind, 'titanBlast');
  assert.equal(engine.state.delayed[0].sourceSide, 'blue');
});

test('titan multi-fire uses three targets and its big fireball pierces', () => {
  const engine = isolatedEngine();
  const titan = addUnit(engine, 'blue', 'titan', 20, 20);
  titan.age = 4;
  titan.cooldown = 999;
  titan.multiTimer = 0;
  titan.fireTimer = 999;
  for (let i = 0; i < 4; i += 1) addUnit(engine, 'red', 'normalSoldier', 22 + i, 20);
  engine.updateUnit(titan, 0.05);
  assert.equal(engine.state.projectiles.filter((projectile) => projectile.sourceId === titan.id).length, 3);
  const bigEngine = isolatedEngine();
  const bigTitan = addUnit(bigEngine, 'blue', 'titan', 20, 20);
  bigTitan.age = 4;
  bigTitan.cooldown = 999;
  bigTitan.multiTimer = 999;
  bigTitan.fireTimer = 0;
  addUnit(bigEngine, 'red', 'normalSoldier', 25, 20);
  bigEngine.updateUnit(bigTitan, 0.05);
  const big = bigEngine.state.projectiles.find((projectile) => projectile.sourceId === bigTitan.id);
  assert.equal(big.pierce, true);
  assert.equal(big.range, 12);
  assert.equal(big.buildingDamage, 180);
});

test('burrowed miner ignores single-target and non-explosive damage until revealed', () => {
  const engine = isolatedEngine();
  const miner = addUnit(engine, 'blue', 'miner', 10, 10);
  const enemy = addUnit(engine, 'red', 'normalSoldier', 20, 10);
  assert.equal(engine.toggleBurrow(miner), true);
  assert.equal(miner.burrowed, true);
  assert.ok(Math.abs(engine.speedFactor(miner) - 0.8 / 0.95) < 0.0001);
  assert.equal(nearestEnemy(engine.state, enemy, 30, false), null);
  assert.equal(engine.damage(enemy, miner, 100, 'bullet').dealt, 0);
  engine.damage(enemy, miner, 100, 'explosive');
  assert.equal(miner.armor, 95);
  addBuilding(engine, 'red', 'radarTower', 12, 10);
  engine.updateDetection();
  assert.equal(miner.revealed, true);
});

test('unburrow burst bonus applies to harvesters and starts the re-burrow cooldown', () => {
  const engine = isolatedEngine();
  const miner = addUnit(engine, 'blue', 'miner', 10, 10);
  miner.burrowed = true;
  miner.revealed = false;
  const harvester = addUnit(engine, 'red', 'harvester1', 10.5, 10);
  engine.unburrow(miner);
  assert.equal(harvester.deathHandled, true);
  assert.equal(miner.burrowCooldownUntil, 8);
  assert.equal(engine.toggleBurrow(miner), false);
});

test('polar core breaks armor, shields friends, and applies its nonstacking aura', () => {
  const engine = isolatedEngine();
  const core = addUnit(engine, 'blue', 'polarCore', 10, 10);
  const iron = addUnit(engine, 'red', 'bulwark', 12, 10);
  const light = addUnit(engine, 'red', 'normalSoldier', 11, 10);
  core.abilityTimer = 0;
  engine.updatePolarCore(core);
  assert.ok(iron.statuses.armorBreakUntil > engine.state.time);
  assert.equal(core.statuses.shield, 220);
  assert.equal(engine.auraSlow(iron), 0.15);
  assert.equal(engine.auraSlow(light), 0);
});

test('polar pulse forces a burrowed miner out and stuns it', () => {
  const engine = isolatedEngine();
  const core = addUnit(engine, 'blue', 'polarCore', 10, 10);
  const miner = addUnit(engine, 'red', 'miner', 12, 10);
  miner.burrowed = true;
  miner.revealed = false;
  core.abilityTimer = 0;
  engine.updatePolarCore(core);
  assert.equal(miner.burrowed, false);
  assert.ok(miner.statuses.stunUntil > engine.state.time);
  assert.ok(miner.statuses.armorBreakUntil > engine.state.time);
});

test('dark matter summons at half health and again on death', () => {
  const engine = isolatedEngine();
  const dark = addUnit(engine, 'blue', 'darkMatter', 10, 10);
  const source = addUnit(engine, 'red', 'normalSoldier', 11, 10);
  engine.damage(source, dark, 600, 'melee');
  assert.equal(dark.hp, 600);
  assert.equal(engine.state.entities.filter((entity) => entity.type === 'lightSoldier').length, 1);
  engine.damage(source, dark, 600, 'melee');
  assert.equal(dark.deathHandled, true);
  assert.equal(engine.state.entities.filter((entity) => entity.type === 'lightSoldier').length, 2);
});

test('combat angel heals the lowest friend, cannot heal itself, and cleanses', () => {
  const engine = isolatedEngine();
  const angel = addUnit(engine, 'blue', 'combatAngel', 10, 10);
  const ally = addUnit(engine, 'blue', 'darkMatter', 12, 10);
  angel.hp = 500;
  ally.hp = 100;
  ally.statuses.poisonStacks = 4;
  ally.statuses.poisonUntil = 10;
  ally.statuses.slowUntil = 10;
  ally.statuses.armorBreakUntil = 10;
  angel.abilityTimer = 0;
  engine.updateAngel(angel, 1);
  assert.equal(ally.hp, 195);
  assert.equal(angel.hp, 500);
  assert.equal(ally.statuses.poisonStacks, 0);
  assert.equal(ally.statuses.slowUntil, 0);
  assert.equal(ally.statuses.armorBreakUntil, 0);
  assert.ok(ally.statuses.immuneUntil > engine.state.time);
});

test('poison stinger fires piercing spores and twelve stacks deal true damage', () => {
  const engine = isolatedEngine();
  const stinger = addUnit(engine, 'blue', 'poisonStinger', 10, 10);
  const target = addUnit(engine, 'red', 'darkMatter', 15, 10);
  stinger.cooldown = 0;
  engine.attack(stinger, target);
  const projectile = engine.state.projectiles.at(-1);
  assert.equal(projectile.pierce, true);
  assert.equal(projectile.range, 7);
  assert.equal(projectile.poison.stacks, 12);
  for (let i = 0; i < 12; i += 1) engine.applyPoison(target, UNITS.poisonStinger.poison, 'blue');
  const hp = target.hp;
  engine.updateStatuses(target, 1);
  assert.ok(Math.abs(target.hp - (hp - 60)) < 0.001);
  assert.equal(target.statuses.slowAmount, 0.48);
});

test('main base fires and mortar tower cannot hit inside its blind zone', () => {
  const engine = isolatedEngine();
  const base = addBuilding(engine, 'blue', 'mainBase', 10, 10);
  addUnit(engine, 'red', 'normalSoldier', 15, 10);
  base.cooldown = 0;
  engine.updateBuilding(base, 0.05);
  assert.equal(engine.state.projectiles.at(-1).damage, 35);
  const mortar = addBuilding(engine, 'blue', 'mortarTower', 20, 20);
  const close = addUnit(engine, 'red', 'normalSoldier', 22, 20);
  mortar.cooldown = 0;
  const count = engine.state.projectiles.length;
  engine.updateBuilding(mortar, 0.05);
  assert.equal(close.hp, 180);
  assert.equal(engine.state.projectiles.length, count);
});

test('flame core aura and three-fire fan are active', () => {
  const engine = isolatedEngine();
  const boss = engine.spawnBoss('flameCore', 20, 20, 'flame-test');
  const target = addUnit(engine, 'blue', 'normalSoldier', 21, 20);
  boss.abilityTimer = 0;
  engine.updateBoss(boss, 0.05);
  assert.ok(target.hp < 180);
  assert.equal(engine.state.projectiles.length, 3);
});

test('corner guard charges, enrages, and grants an outpost on kill', () => {
  const engine = isolatedEngine();
  const boss = engine.spawnBoss('cornerGuard', 20, 20, 'corner-test');
  const target = addUnit(engine, 'blue', 'normalSoldier', 22, 20);
  boss.abilityTimer = 0;
  engine.updateBoss(boss, 0.05);
  assert.equal(target.hp, 60);
  boss.armor = 0;
  engine.updateBoss(boss, 0.05);
  assert.equal(boss.enraged, true);
  const killer = addUnit(engine, 'red', 'normalSoldier', 30, 30);
  engine.kill(boss, killer, 'melee');
  assert.equal(engine.state.sides.red.crystals, 1800);
  assert.ok(engine.state.entities.some((entity) => entity.type === 'outpost' && entity.side === 'red'));
  assert.equal(engine.state.bossRespawns.length, 1);
});

test('frost giant caps frostlings and grants the frost shield reward', () => {
  const engine = isolatedEngine();
  const boss = engine.spawnBoss('frostGiant', 20, 20, 'frost-test');
  for (let i = 0; i < 4; i += 1) addUnit(engine, 'neutral', 'frostling', 25 + i, 20, true);
  boss.abilityTimer = 0;
  engine.updateBoss(boss, 0.05);
  assert.equal(engine.state.entities.filter((entity) => entity.type === 'frostling' && entity.hp > 0).length, 4);
  const killer = addUnit(engine, 'red', 'normalSoldier', 40, 40);
  engine.kill(boss, killer, 'melee');
  assert.equal(engine.state.sides.red.crystals, 1650);
  assert.equal(engine.state.sides.red.energy, 1100);
  assert.ok(engine.state.sides.red.buffs.frostUntil > engine.state.time);
  assert.equal(killer.statuses.shield, 200);
});

test('war mech has three telegraphed phase-two shells and a stationary phase three', () => {
  const engine = isolatedEngine();
  const boss = engine.spawnBoss('warMech', 20, 20, 'war-test');
  addUnit(engine, 'blue', 'normalSoldier', 25, 20);
  boss.hp = boss.maxHp * 0.4;
  boss.abilityTimer = 0;
  boss.secondaryTimer = 999;
  engine.updateBoss(boss, 0.05);
  assert.equal(engine.state.delayed.filter((item) => item.kind === 'bossShell').length, 3);
  assert.equal(engine.state.effects.filter((effect) => effect.type === 'telegraph').length, 3);
  boss.hp = boss.maxHp * 0.2;
  boss.abilityTimer = 0;
  const x = boss.x;
  engine.updateBoss(boss, 0.05);
  assert.equal(boss.x, x);
  assert.ok(engine.state.projectiles.length >= 5);
  const killer = addUnit(engine, 'red', 'normalSoldier', 40, 40);
  engine.kill(boss, killer, 'melee');
  assert.ok(engine.state.delayed.some((item) => item.kind === 'mechBlast'));
  assert.ok(engine.state.sides.red.buffs.overloadUntil > engine.state.time);
});
