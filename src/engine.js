import {
  BASE_SPEED,
  BUILDINGS,
  BOSSES,
  CENTER,
  MAP_SIZE,
  SIDE_COLORS,
  UNITS
} from './data.js';
import {
  addExp,
  applyDamage,
  canPlaceBuilding,
  centerBeaconControl,
  createInitialState,
  crystalCenter,
  distance,
  getDef,
  getWinner,
  nearestEnemy,
  placeBuilding,
  queueUnit,
  radiusOf,
  spawnUnit,
  updateProduction
} from './logic.js';

const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
const otherSide = (side) => side === 'blue' ? 'red' : 'blue';

export class Engine {
  constructor() {
    this.reset();
  }

  reset() {
    this.state = createInitialState();
    this.state.delayed = [];
    this.effectId = 1;
    this.attackTimer = 20;
  }

  addEffect(type, x, y, options = {}) {
    const effect = { id: this.effectId++, type, x, y, life: options.life ?? 0.5, maxLife: options.life ?? 0.5, ...options };
    this.state.effects.push(effect);
    return effect;
  }

  entityById(id) {
    return this.state.entities.find((entity) => entity.id === id && entity.hp > 0) ?? null;
  }

  sideBuff(side, name) {
    return (this.state.sides[side]?.buffs?.[name] ?? 0) > this.state.time;
  }

  speedFactor(entity) {
    if ((entity.statuses?.stunUntil ?? 0) > this.state.time) return 0;
    let factor = 1;
    if ((entity.statuses?.slowUntil ?? 0) > this.state.time) factor *= 1 - (entity.statuses.slowAmount ?? 0);
    if (entity.type === 'miner' && entity.burrowed) factor *= 0.8 / 0.95;
    if (entity.type === 'titan' && entity.age < 4) factor *= 0.5;
    if (entity.type === 'cornerGuard' && entity.enraged) factor *= 1.4;
    if (entity.side !== 'neutral' && this.sideBuff(entity.side, 'overloadUntil')) factor *= 1.2;
    if (entity.side !== 'neutral' && this.sideBuff(entity.side, 'flameUntil') && (entity.statuses?.slowUntil ?? 0) > this.state.time) factor = 1;
    const radarSlow = this.auraSlow(entity);
    factor *= 1 - radarSlow;
    return Math.max(0.1, factor);
  }

  auraSlow(entity) {
    if (entity.side === 'neutral') return 0;
    let slow = 0;
    for (const other of this.state.entities) {
      if (other.hp <= 0 || other.side === entity.side || other.kind === 'unit' && other.type === 'iceBarrier') continue;
      const def = getDef(other);
      if (!def?.slowAura || distance(other, entity) > def.slowAura) continue;
      if (other.type === 'polarCore' && !['iron', 'mechanical'].includes(getDef(entity).armorType)) continue;
      slow = Math.max(slow, other.type === 'radarTower' ? 0.15 : 0.15);
    }
    return slow;
  }

  applySlow(target, amount, duration, sourceType = 'ice') {
    const def = getDef(target);
    if (def?.immune?.includes('slow') || def?.immuneSlow || (target.statuses?.immuneUntil ?? 0) > this.state.time) return;
    if (target.type === 'titan' && (sourceType === 'poison' || sourceType === 'ice')) amount *= 1.5;
    target.statuses ??= {};
    target.statuses.slowAmount = Math.max(target.statuses.slowAmount ?? 0, Math.min(0.85, amount));
    target.statuses.slowUntil = Math.max(target.statuses.slowUntil ?? 0, this.state.time + duration);
  }

  applyStun(target, duration) {
    const def = getDef(target);
    if (def?.immune?.includes('stun') || (target.statuses?.immuneUntil ?? 0) > this.state.time) return;
    target.statuses ??= {};
    target.statuses.stunUntil = Math.max(target.statuses.stunUntil ?? 0, this.state.time + duration);
  }

  damage(source, target, amount, type = 'melee', options = {}) {
    if (!target || target.hp <= 0 || amount <= 0) return { dealt: 0, killed: false };
    let finalAmount = amount;
    const sourceDef = source ? getDef(source) : null;
    if (target.kind === 'building') {
      finalAmount *= options.buildingMultiplier ?? sourceDef?.buildingMultiplier ?? 1;
      if (target.type.startsWith('generator')) finalAmount *= options.generatorMultiplier ?? sourceDef?.generatorMultiplier ?? 1;
    }
    if (type === 'explosive' && target.kind === 'unit') {
      const protectedBy = this.state.entities.some((other) =>
        other.hp > 0 && other.id !== target.id && other.side === target.side && other.type === 'heavyArmor' && distance(other, target) <= 3.5
      );
      if (protectedBy) finalAmount *= 0.75;
    }
    if (target.side !== 'neutral' && this.sideBuff(target.side, 'frostUntil')) finalAmount *= 0.9;
    const result = applyDamage(this.state, source, target, finalAmount, type, options);
    if (target.type === 'darkMatter' && target.hp > 0 && target.hp <= target.maxHp / 2 && !target.halfSummoned) {
      target.halfSummoned = true;
      spawnUnit(this.state, target.side, 'lightSoldier', target.x, target.y, true);
    }
    if (result.killed) this.kill(target, source, type);
    return result;
  }

  areaDamage(source, x, y, radius, amount, type = 'explosive', options = {}) {
    for (const target of [...this.state.entities]) {
      if (target.hp <= 0) continue;
      if (source && source.side !== 'neutral' && target.side === source.side) continue;
      if ((!source || source.side === 'neutral') && target.side === 'neutral') continue;
      if (distance({ x, y }, target) <= radius + radiusOf(target)) {
        this.damage(source, target, amount, type, options);
      }
    }
    this.addEffect('explosion', x, y, { radius, color: type === 'spell' ? '#a5d8ff' : '#ffd166', life: 0.45 });
  }

  kill(target, source, damageType = 'melee') {
    if (target.deathHandled) return;
    target.deathHandled = true;
    target.hp = 0;
    const killerSide = source && (source.side === 'blue' || source.side === 'red') ? source.side : null;
    const def = getDef(target);
    if (target.kind === 'unit') {
      if (killerSide && killerSide !== target.side && !target.summoned) {
        const bounty = def?.bounty ?? (def?.resource === 'crystals' ? 0 : Math.floor((def?.cost ?? 0) * 0.15));
        addExp(this.state, killerSide, bounty);
      }
      if (target.type === 'darkMatter') spawnUnit(this.state, target.side, 'lightSoldier', target.x, target.y, true);
      if (target.type === 'charger') {
        for (const enemy of this.state.entities) {
          if (enemy.hp > 0 && enemy.side !== target.side && distance(enemy, target) <= 2.5) this.applySlow(enemy, 0.55, 3, 'charge');
        }
      }
      if (target.type === 'iceBarrier' || target.type === 'iceWall') {
        const owner = this.entityById(target.ownerId);
        if (owner) {
          owner.barriersDestroyed = (owner.barriersDestroyed ?? 0) + 1;
        }
      }
      if (target.type === 'titan') {
        if (damageType === 'explosive') {
          this.state.delayed.push({ at: this.state.time + 0.8, kind: 'titanBlast', x: target.x, y: target.y, sourceSide: killerSide });
        } else if (damageType !== 'spore' && damageType !== 'poison' && damageType !== 'melee') {
          spawnUnit(this.state, target.side, 'heavySoldier', target.x - 0.5, target.y, true);
          spawnUnit(this.state, target.side, 'heavySoldier', target.x + 0.5, target.y, true);
        }
      }
    } else if (target.kind === 'building') {
      if (killerSide && killerSide !== target.side) addExp(this.state, killerSide, def.destroyExp ?? 0);
    } else if (target.kind === 'boss') {
      this.handleBossKill(target, source, killerSide);
    }
  }

  handleBossKill(boss, source, killerSide) {
    const def = BOSSES[boss.type];
    if (boss.type === 'frostGiant') {
      for (let i = 0; i < 5; i += 1) {
        const angle = (Math.PI * 2 * i) / 5;
        const x = clamp(boss.x + Math.cos(angle) * 3, 1, MAP_SIZE - 1);
        const y = clamp(boss.y + Math.sin(angle) * 3, 1, MAP_SIZE - 1);
        this.areaDamage(null, x, y, 2, 80, 'explosive');
        for (const entity of this.state.entities) {
          if (entity.hp > 0 && entity.side !== 'neutral' && distance(entity, { x, y }) <= 2) this.applySlow(entity, 0.4, 2.5, 'ice');
        }
      }
    }
    if (boss.type === 'warMech') {
      this.state.delayed.push({ at: this.state.time + 1, kind: 'mechBlast', x: boss.x, y: boss.y, sourceSide: killerSide });
    }
    if (!killerSide) return;
    addExp(this.state, killerSide, def.bountyExp ?? 0);
    this.state.sides[killerSide].crystals += def.crystals ?? 0;
    this.state.sides[killerSide].energy += def.energy ?? 0;
    if (boss.type === 'flameCore') {
      this.state.sides[killerSide].buffs.flameUntil = this.state.time + 30;
    }
    if (boss.type === 'cornerGuard') {
      const exists = this.state.entities.some((entity) => entity.kind === 'building' && entity.type === 'outpost' && entity.side === killerSide && distance(entity, boss) < 3);
      if (!exists) {
        const outpostDef = BUILDINGS.outpost;
        this.state.entities.push({
          id: this.state.nextId++, kind: 'building', type: 'outpost', side: killerSide,
          x: boss.x, y: boss.y, w: 2, h: 2, hp: outpostDef.hp, maxHp: outpostDef.hp,
          armor: 0, maxArmor: 0, radius: 1, cooldown: 0, queue: [], rally: null
        });
      }
    }
    if (boss.type === 'frostGiant') {
      this.state.sides[killerSide].buffs.frostUntil = this.state.time + 35;
      for (const entity of this.state.entities) {
        if (entity.side === killerSide && entity.hp > 0) {
          entity.statuses ??= {};
          entity.statuses.shield = (entity.statuses.shield ?? 0) + 200;
          entity.statuses.shieldUntil = this.state.time + 35;
        }
      }
    }
    if (boss.type === 'warMech') this.state.sides[killerSide].buffs.overloadUntil = this.state.time + 45;
    const respawnDelay = boss.type === 'cornerGuard' ? 240 : boss.type === 'frostGiant' ? 240 : boss.type === 'warMech' ? 300 : 0;
    if (respawnDelay > 0) {
      this.state.bossRespawns.push({ at: this.state.time + respawnDelay, type: boss.type, x: boss.x, y: boss.y });
    }
  }

  fire(source, target, options = {}) {
    const def = getDef(source);
    this.state.projectiles.push({
      id: this.effectId++, x: source.x, y: source.y, targetId: target.id,
      side: source.side, sourceId: source.id, damage: options.damage ?? def.damage ?? 0,
      type: options.type ?? def.attackType ?? 'bullet', speed: options.speed ?? 14,
      splash: options.splash ?? 0, splashRadius: options.splashRadius ?? 0,
      slow: options.slow ?? null, poison: options.poison ?? null, life: 3,
      generatorMultiplier: options.generatorMultiplier ?? def.generatorMultiplier ?? 1,
      buildingMultiplier: options.buildingMultiplier ?? def.buildingMultiplier ?? 1
    });
  }

  updateProjectiles(dt) {
    for (const projectile of [...this.state.projectiles]) {
      projectile.life -= dt;
      const target = this.entityById(projectile.targetId);
      if (projectile.life <= 0 || !target) {
        this.state.projectiles = this.state.projectiles.filter((item) => item.id !== projectile.id);
        continue;
      }
      const d = distance(projectile, target);
      const step = projectile.speed * dt;
      if (d <= step + 0.25) {
        let hit = target;
        for (const blocker of this.state.entities) {
          if (blocker.hp <= 0 || blocker.side === projectile.side || !getDef(blocker)?.blocksProjectiles) continue;
          if (distance(projectile, blocker) <= radiusOf(blocker) + 0.25) {
            hit = blocker;
            break;
          }
        }
        const source = this.entityById(projectile.sourceId) ?? { side: projectile.side, type: 'projectile' };
        if (projectile.splashRadius > 0) {
          this.areaDamage(source, hit.x, hit.y, projectile.splashRadius, projectile.splash, projectile.type);
        }
        this.damage(source, hit, projectile.damage, projectile.type, {
          generatorMultiplier: projectile.generatorMultiplier,
          buildingMultiplier: projectile.buildingMultiplier
        });
        if (projectile.slow) this.applySlow(hit, projectile.slow.amount, projectile.slow.duration, projectile.type);
        if (projectile.poison) this.applyPoison(hit, projectile.poison, projectile.side);
        this.addEffect('hit', hit.x, hit.y, { color: projectile.type === 'spore' ? '#94d82d' : '#ffd166', life: 0.2 });
        this.state.projectiles = this.state.projectiles.filter((item) => item.id !== projectile.id);
      } else {
        projectile.x += ((target.x - projectile.x) / d) * step;
        projectile.y += ((target.y - projectile.y) / d) * step;
      }
    }
  }

  applyPoison(target, poison, side) {
    target.statuses ??= {};
    target.statuses.poisonStacks = Math.min(poison.stacks, (target.statuses.poisonStacks ?? 0) + 1);
    target.statuses.poisonUntil = this.state.time + poison.duration;
    target.statuses.poisonSource = side;
  }

  moveToward(entity, x, y, dt, stopDistance = 0) {
    const def = getDef(entity);
    const dx = x - entity.x;
    const dy = y - entity.y;
    const d = Math.hypot(dx, dy);
    if (d <= stopDistance || d === 0) return true;
    const speed = BASE_SPEED * (def.speed ?? 1) * this.speedFactor(entity);
    const step = Math.min(d - stopDistance, speed * dt);
    entity.x = clamp(entity.x + (dx / d) * step, 0, MAP_SIZE);
    entity.y = clamp(entity.y + (dy / d) * step, 0, MAP_SIZE);
    return d - step <= stopDistance + 0.001;
  }

  effectiveRange(entity) {
    const def = getDef(entity);
    if (entity.type === 'artillery') return entity.mode === 'siege' ? def.siegeRange : def.range;
    return def.range ?? 0;
  }

  attack(source, target) {
    const def = getDef(source);
    if (!def || source.cooldown > 0 || target.hp <= 0) return;
    const range = this.effectiveRange(source);
    const d = distance(source, target);
    const minRange = source.type === 'artillery' && source.mode === 'siege' ? def.minRange : def.defense?.minRange ?? 0;
    if (d > range + radiusOf(target) || d < minRange) return;
    source.cooldown = def.cooldown ?? def.defense?.cooldown ?? 1;
    if (source.type === 'artillery') {
      source.shots = (source.shots ?? 0) + 1;
      source.cooldown *= Math.max(0.5, 1 - Math.floor(source.shots / 3) * 0.1);
    }
    if (def.attackType === 'melee' || def.defense?.type === 'melee') {
      this.damage(source, target, def.damage ?? def.defense.damage, 'melee');
      this.addEffect('slash', target.x, target.y, { life: 0.2 });
      return;
    }
    if (def.attackType === 'explosive' || def.defense?.type === 'explosive') {
      const defense = def.defense;
      const damage = defense?.damage ?? def.damage;
      const splash = defense?.splash ?? def.splash ?? 0;
      const splashRadius = defense?.splashRadius ?? def.splashRadius ?? 0;
      if (source.type === 'artillery' && Math.random() < def.burstChance) {
        this.areaDamage(source, target.x, target.y, def.splashRadius, def.burstSplash, 'explosive');
        this.damage(source, target, def.burstDamage, 'explosive', { generatorMultiplier: def.generatorMultiplier });
      } else {
        if (splashRadius > 0) this.areaDamage(source, target.x, target.y, splashRadius, splash, 'explosive');
        this.damage(source, target, damage, 'explosive', { generatorMultiplier: def.generatorMultiplier ?? 1 });
      }
      return;
    }
    const slow = def.slow ? { ...def.slow } : null;
    this.fire(source, target, { slow, poison: def.poison });
    if (def.bigShot) {
      source.shots = (source.shots ?? 0) + 1;
      if (source.shots % def.bigShot.every === 0) {
        this.areaDamage(source, target.x, target.y, def.bigShot.radius, def.bigShot.splash, 'bullet');
        this.damage(source, target, def.bigShot.damage, 'bullet');
        this.applySlow(target, def.bigShot.slow, def.bigShot.duration, 'ice');
      }
    }
  }

  updateStatuses(entity, dt) {
    entity.age = (entity.age ?? 0) + dt;
    entity.cooldown = Math.max(0, entity.cooldown - dt * this.speedFactor(entity));
    entity.abilityTimer = Math.max(0, (entity.abilityTimer ?? 0) - dt * this.speedFactor(entity));
    const statuses = entity.statuses ?? {};
    if (statuses.shieldUntil && statuses.shieldUntil <= this.state.time) statuses.shield = 0;
    if (statuses.poisonUntil > this.state.time && statuses.poisonStacks > 0) {
      let dot = statuses.poisonStacks * 2 * dt;
      if (statuses.poisonStacks >= 12) dot += entity.maxHp * 0.03 * dt;
      const source = { side: statuses.poisonSource ?? otherSide(entity.side), type: 'poison' };
      this.damage(source, entity, dot, 'true');
      this.applySlow(entity, Math.min(0.48, statuses.poisonStacks * 0.04), 0.2, 'poison');
    }
    if (entity.def?.lifetime || getDef(entity)?.lifetime) {
      if (entity.age >= getDef(entity).lifetime) this.kill(entity, null, 'expire');
    }
  }

  updateHarvester(harvester, dt) {
    const def = getDef(harvester);
    if (harvester.order?.type === 'move') {
      if (this.moveToward(harvester, harvester.order.x, harvester.order.y, dt)) harvester.order = null;
      return;
    }
    if (harvester.cargo >= def.capacity) harvester.state = 'return';
    let crystal = this.state.crystals.find((item) => item.id === harvester.targetCluster && item.amount > 0);
    if (!crystal && harvester.state !== 'return' && harvester.cargo <= 0) {
      crystal = this.state.crystals
        .filter((item) => item.amount > 0)
        .sort((a, b) => distance(harvester, crystalCenter(a)) - distance(harvester, crystalCenter(b)))[0];
      harvester.targetCluster = crystal?.id ?? null;
    }
    if (harvester.state === 'return' || (harvester.cargo > 0 && !crystal)) {
      const dropoff = this.state.entities
        .filter((entity) => entity.kind === 'building' && entity.side === harvester.side && entity.hp > 0 && getDef(entity).dropoff)
        .sort((a, b) => distance(a, harvester) - distance(b, harvester))[0];
      if (!dropoff) return;
      if (this.moveToward(harvester, dropoff.x, dropoff.y, dt, 2.5)) {
        if (harvester.cargo > 0) {
          this.state.sides[harvester.side].crystals += harvester.cargo;
          addExp(this.state, harvester.side, Math.floor(harvester.cargo * 0.1));
          this.addEffect('text', dropoff.x, dropoff.y - 2, { text: `+${Math.floor(harvester.cargo)}`, color: '#4dabf7', life: 1 });
          harvester.cargo = 0;
        }
        harvester.state = 'mine';
        harvester.targetCluster = null;
      }
      return;
    }
    if (!crystal) {
      harvester.state = 'return';
      return;
    }
    harvester.state = 'mine';
    const center = crystalCenter(crystal);
    if (this.moveToward(harvester, center.x, center.y, dt, 1.1)) {
      const amount = Math.min(30 * dt, crystal.amount, def.capacity - harvester.cargo);
      crystal.amount -= amount;
      harvester.cargo += amount;
      if (crystal.amount <= 0 || harvester.cargo >= def.capacity) harvester.state = 'return';
    }
  }

  updateIceBuilder(builder, dt) {
    if (builder.abilityTimer > 0) return;
    const enemy = nearestEnemy(this.state, builder, 7, false);
    if (!enemy) return;
    builder.abilityTimer = getDef(builder).cooldown;
    const owned = this.state.entities.filter((entity) => entity.ownerId === builder.id && entity.hp > 0 && (entity.type === 'iceBarrier' || entity.type === 'iceWall'));
    if (owned.length >= 2) return;
    const type = (builder.barriersDestroyed ?? 0) >= 4 ? 'iceWall' : 'iceBarrier';
    if (type === 'iceWall') builder.barriersDestroyed = 0;
    const barrier = spawnUnit(this.state, builder.side, type, enemy.x, enemy.y, true);
    barrier.ownerId = builder.id;
    barrier.lifetime = UNITS[type].lifetime;
  }

  updatePolarCore(core) {
    if (core.abilityTimer > 0) return;
    const def = getDef(core);
    const target = this.state.entities
      .filter((entity) => entity.hp > 0 && entity.side !== core.side && entity.side !== 'neutral' && ['iron', 'mechanical'].includes(getDef(entity).armorType) && distance(core, entity) <= def.pulse.range)
      .sort((a, b) => distance(core, a) - distance(core, b))[0];
    const friendly = this.state.entities
      .filter((entity) => entity.hp > 0 && entity.side === core.side && distance(core, entity) <= def.pulse.range)
      .sort((a, b) => distance(core, a) - distance(core, b))[0];
    if (!target && !friendly) return;
    core.abilityTimer = def.cooldown;
    if (target) {
      target.statuses ??= {};
      target.statuses.armorBreakUntil = this.state.time + def.pulse.duration;
      if (target.type === 'miner' && target.burrowed) this.unburrow(target, true);
    }
    if (friendly) {
      friendly.statuses ??= {};
      friendly.statuses.shield = (friendly.statuses.shield ?? 0) + def.pulse.shield;
      friendly.statuses.shieldUntil = this.state.time + 6;
    }
    this.addEffect('pulse', core.x, core.y, { radius: def.pulse.range, color: '#b197fc', life: 0.6 });
  }

  updateAngel(angel, dt) {
    const def = getDef(angel);
    const wounded = this.state.entities
      .filter((entity) => entity.hp > 0 && entity.side === angel.side && entity.id !== angel.id && entity.hp < entity.maxHp && distance(angel, entity) <= def.range)
      .sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp)[0];
    if (wounded) {
      const amount = def.heal * dt * (wounded.type === 'combatAngel' ? 0.5 : 1);
      wounded.hp = Math.min(wounded.maxHp, wounded.hp + amount);
    }
    if (angel.abilityTimer <= 0) {
      angel.abilityTimer = def.cooldown;
      for (const friendly of this.state.entities) {
        if (friendly.hp > 0 && friendly.side === angel.side && distance(angel, friendly) <= 3) {
          friendly.statuses ??= {};
          friendly.statuses.poisonStacks = 0;
          friendly.statuses.poisonUntil = 0;
          friendly.statuses.slowUntil = 0;
          friendly.statuses.armorBreakUntil = 0;
          friendly.statuses.immuneUntil = this.state.time + 2;
        }
      }
      this.addEffect('pulse', angel.x, angel.y, { radius: 3, color: '#fff3bf', life: 0.5 });
    }
  }

  updateHeavyArmor(unit) {
    const def = getDef(unit);
    if (unit.abilityTimer > 0) return;
    const enemies = this.state.entities.filter((entity) => entity.hp > 0 && entity.side !== unit.side && entity.side !== 'neutral' && distance(unit, entity) <= def.taunt.range);
    if (!enemies.length) return;
    unit.abilityTimer = def.taunt.cooldown;
    for (const enemy of enemies) {
      enemy.tauntTargetId = unit.id;
      enemy.tauntUntil = this.state.time + def.taunt.duration;
    }
  }

  unburrow(miner, stunned = false) {
    if (!miner.burrowed) return;
    miner.burrowed = false;
    miner.revealed = true;
    miner.abilityTimer = 8;
    const source = { side: miner.side, type: 'miner' };
    for (const target of this.state.entities) {
      if (target.hp <= 0 || target.side === miner.side || target.side === 'neutral' || distance(miner, target) > 1.5) continue;
      let damage = 360;
      if (target.type.startsWith('harvester') || getDef(target).armorType === 'light') damage += 150;
      this.damage(source, target, damage, 'explosive');
    }
    if (stunned) this.applyStun(miner, 1.5);
    this.addEffect('explosion', miner.x, miner.y, { radius: 1.5, color: '#d0bfff', life: 0.4 });
  }

  toggleBurrow(unit) {
    if (unit.type !== 'miner' || unit.abilityTimer > 0 && unit.burrowed) return false;
    if (unit.burrowed) {
      this.unburrow(unit);
    } else {
      unit.burrowed = true;
      unit.revealed = false;
      unit.order = null;
    }
    return true;
  }

  toggleArtillery(unit) {
    if (unit.type !== 'artillery' || unit.modeSwitch > this.state.time) return false;
    unit.mode = unit.mode === 'siege' ? 'move' : 'siege';
    unit.modeSwitch = this.state.time + 1.5;
    unit.shots = 0;
    return true;
  }

  updateCharger(unit) {
    const def = getDef(unit);
    if (unit.abilityTimer > 0) return;
    const target = nearestEnemy(this.state, unit, def.charge.range, false);
    if (!target) return;
    unit.abilityTimer = def.charge.cooldown;
    const d = Math.max(0.001, distance(unit, target));
    const step = Math.min(def.charge.range, d);
    unit.x = clamp(unit.x + ((target.x - unit.x) / d) * step, 0, MAP_SIZE);
    unit.y = clamp(unit.y + ((target.y - unit.y) / d) * step, 0, MAP_SIZE);
    const hit = this.state.entities
      .filter((entity) => entity.hp > 0 && entity.side !== unit.side && entity.side !== 'neutral' && distance(unit, entity) <= 2)
      .slice(0, 8);
    for (const enemy of hit) {
      this.damage(unit, enemy, def.charge.damage, 'melee');
      const angle = Math.atan2(enemy.y - unit.y, enemy.x - unit.x);
      enemy.x = clamp(enemy.x + Math.cos(angle) * 1.5, 0, MAP_SIZE);
      enemy.y = clamp(enemy.y + Math.sin(angle) * 1.5, 0, MAP_SIZE);
      this.applyStun(enemy, 0.5);
    }
    this.addEffect('slash', unit.x, unit.y, { life: 0.3 });
  }

  updateSiegeCar(car) {
    const target = nearestEnemy(this.state, car, 1.4, true);
    if (!target) return false;
    const def = getDef(car);
    this.areaDamage(car, car.x, car.y, def.blast.radius, def.blast.damage, 'explosive', { generatorMultiplier: def.blast.generatorMultiplier });
    this.damage(car, target, def.blast.targetDamage, 'explosive', { generatorMultiplier: def.blast.generatorMultiplier });
    this.kill(car, null, 'kamikaze');
    return true;
  }

  updateTitan(titan, dt) {
    const def = getDef(titan);
    titan.multiTimer = (titan.multiTimer ?? 1.5) - dt;
    titan.fireTimer = (titan.fireTimer ?? 12) - dt;
    if (titan.multiTimer <= 0) {
      titan.multiTimer = 1.5;
      const targets = this.state.entities
        .filter((entity) => entity.hp > 0 && entity.side !== titan.side && entity.side !== 'neutral' && distance(titan, entity) <= 6)
        .slice(0, 3);
      for (const target of targets) this.fire(titan, target, { damage: 35, type: 'bullet' });
    }
    if (titan.fireTimer <= 0) {
      titan.fireTimer = 12;
      const target = nearestEnemy(this.state, titan, 12, true);
      if (target) this.fire(titan, target, { damage: target.kind === 'building' ? 180 : 380, type: 'bullet', speed: 10 });
    }
  }

  updateUnit(unit, dt) {
    if (unit.hp <= 0) return;
    this.updateStatuses(unit, dt);
    if (unit.hp <= 0) return;
    const def = getDef(unit);
    if (def.structure) return;
    if (def.harvester) {
      this.updateHarvester(unit, dt);
      return;
    }
    if (unit.type === 'iceBuilder') this.updateIceBuilder(unit, dt);
    if (unit.type === 'polarCore') this.updatePolarCore(unit);
    if (unit.type === 'combatAngel') this.updateAngel(unit, dt);
    if (unit.type === 'heavyArmor') this.updateHeavyArmor(unit);
    if (unit.type === 'charger') this.updateCharger(unit);
    if (unit.type === 'siegeCar' && this.updateSiegeCar(unit)) return;
    if (unit.burrowed) {
      if (unit.order?.type === 'move') {
        if (this.moveToward(unit, unit.order.x, unit.order.y, dt)) unit.order = null;
      }
      return;
    }
    if (unit.type === 'titan') this.updateTitan(unit, dt);
    if ((unit.tauntUntil ?? 0) > this.state.time && this.entityById(unit.tauntTargetId)) {
      unit.order = { type: 'attack', targetId: unit.tauntTargetId };
    }
    let target = unit.order?.type === 'attack' ? this.entityById(unit.order.targetId) : null;
    if (unit.order?.type === 'attack' && !target) unit.order = null;
    if (!target && (def.damage > 0 || def.kamikaze)) {
      const aggro = Math.max(8, this.effectiveRange(unit) + 4);
      target = nearestEnemy(this.state, unit, aggro, true);
      if (target && !unit.order) unit.order = { type: 'attack', targetId: target.id };
    }
    if (unit.order?.type === 'move') {
      if (this.moveToward(unit, unit.order.x, unit.order.y, dt)) {
        unit.order = null;
        unit.mode = 'move';
        unit.shots = 0;
      }
      return;
    }
    if (target && (def.damage > 0 || def.kamikaze)) {
      if (def.kamikaze) {
        this.moveToward(unit, target.x, target.y, dt, 0.8);
        return;
      }
      const range = this.effectiveRange(unit);
      const d = distance(unit, target);
      const minRange = unit.type === 'artillery' && unit.mode === 'siege' ? def.minRange : 0;
      if (unit.type === 'artillery' && unit.mode !== 'siege' && d > def.range) unit.mode = 'siege';
      if (d <= range + radiusOf(target) && d >= minRange) {
        this.attack(unit, target);
      } else if (unit.type !== 'artillery' || unit.mode !== 'siege') {
        this.moveToward(unit, target.x, target.y, dt, Math.max(0, range + radiusOf(target) - 0.2));
      }
    }
  }

  updateBuilding(building, dt) {
    if (building.hp <= 0) return;
    const def = getDef(building);
    building.cooldown = Math.max(0, building.cooldown - dt);
    if (!def.defense) return;
    const defense = def.defense;
    if (building.cooldown > 0) return;
    const target = nearestEnemy(this.state, building, defense.range + building.radius, true);
    if (!target) return;
    const d = distance(building, target);
    if (d < (defense.minRange ?? 0)) return;
    building.cooldown = defense.cooldown;
    if (defense.type === 'explosive') {
      this.areaDamage(building, target.x, target.y, defense.splashRadius, defense.splash, 'explosive');
      this.damage(building, target, defense.damage, 'explosive');
    } else {
      this.fire(building, target, { damage: defense.damage, type: defense.type });
    }
  }

  updateDetection() {
    for (const unit of this.state.entities) {
      if (unit.kind !== 'unit' || !unit.burrowed) continue;
      unit.revealed = this.state.entities.some((detector) => {
        if (detector.hp <= 0 || detector.side === unit.side) return false;
        const def = getDef(detector);
        return def.detection && distance(detector, unit) <= def.detection;
      });
    }
  }

  spawnBoss(type, x, y, key) {
    if (this.state.bossFlags[key]) return;
    const def = BOSSES[type];
    this.state.entities.push({
      id: this.state.nextId++, kind: 'boss', type, side: 'neutral', x, y,
      hp: def.hp, maxHp: def.hp, armor: def.armor ?? 0, maxArmor: def.armor ?? 0,
      armorLayers: 1, radius: def.radius, cooldown: 0,
      abilityTimer: type === 'frostGiant' ? 14 : def.cooldown ?? 0,
      secondaryTimer: type === 'frostGiant' ? 4 : 0.3, statuses: {}, age: 0, phase: 1, enraged: false
    });
    this.state.bossFlags[key] = true;
    this.addEffect('pulse', x, y, { radius: 3, color: SIDE_COLORS.neutral.main, life: 1 });
  }

  updateBossSpawns() {
    const t = this.state.time;
    if (t >= 120 && !this.state.bossFlags.flame1) this.spawnBoss('flameCore', 48, 44, 'flame1');
    if (t >= 240 && !this.state.bossFlags.flame2) this.spawnBoss('flameCore', 48, 52, 'flame2');
    if (t >= 360 && !this.state.bossFlags.flame3) this.spawnBoss('flameCore', 44, 48, 'flame3');
    if (t >= 180 && !this.state.bossFlags.corners) {
      for (const [x, y] of [[6, 6], [90, 6], [6, 90], [90, 90]]) this.spawnBoss('cornerGuard', x, y, `corner-${x}-${y}`);
      this.state.bossFlags.corners = true;
    }
    if (t >= 480 && !this.state.bossFlags.frost) this.spawnBoss('frostGiant', 48, 48, 'frost');
    if (t >= 720 && !this.state.bossFlags.mech) this.spawnBoss('warMech', 48, 48, 'mech');
    for (const respawn of [...this.state.bossRespawns]) {
      if (t >= respawn.at) {
        this.spawnBoss(respawn.type, respawn.x, respawn.y, `respawn-${respawn.at}`);
        this.state.bossRespawns = this.state.bossRespawns.filter((item) => item !== respawn);
      }
    }
  }

  updateBoss(boss, dt) {
    if (boss.hp <= 0) return;
    this.updateStatuses(boss, dt);
    const def = getDef(boss);
    if (boss.type === 'warMech') {
      const ratio = boss.hp / boss.maxHp;
      boss.phase = ratio > 0.5 ? 1 : ratio > 0.25 ? 2 : 3;
    }
    if (boss.type === 'flameCore') {
      for (const entity of this.state.entities) {
        if (entity.hp > 0 && entity.side !== 'neutral' && distance(boss, entity) <= 3) this.damage(boss, entity, 18 * dt, 'true');
      }
    }
    if (boss.type === 'cornerGuard' && boss.armor <= 0 && !boss.enraged) {
      boss.enraged = true;
      boss.statuses.slowUntil = 0;
      boss.statuses.immuneUntil = this.state.time + 3;
    }
    let target = nearestEnemy(this.state, boss, 14, true);
    if (!target) return;
    const d = distance(boss, target);
    const range = def.range + radiusOf(target);
    if (boss.type !== 'warMech' || boss.phase !== 3) {
      if (d > range) this.moveToward(boss, target.x, target.y, dt, range - 0.2);
    }
    if (boss.type === 'flameCore' && boss.abilityTimer <= 0) {
      boss.abilityTimer = 5;
      for (let i = -1; i <= 1; i += 1) {
        const angle = Math.atan2(target.y - boss.y, target.x - boss.x) + i * 0.25;
        const fake = { id: target.id, x: boss.x + Math.cos(angle) * 2, y: boss.y + Math.sin(angle) * 2 };
        this.fire(boss, fake, { damage: 45, type: 'explosive' });
      }
    }
    if (boss.type === 'cornerGuard' && boss.abilityTimer <= 0 && d <= 8) {
      boss.abilityTimer = 10;
      this.damage(boss, target, 120, 'melee');
      const angle = Math.atan2(target.y - boss.y, target.x - boss.x);
      target.x = clamp(target.x + Math.cos(angle), 0, MAP_SIZE);
      target.y = clamp(target.y + Math.sin(angle), 0, MAP_SIZE);
    }
    if (boss.type === 'frostGiant') {
      if (boss.abilityTimer <= 0) {
        boss.abilityTimer = 14;
        const existing = this.state.entities.filter((entity) => entity.type === 'frostling' && entity.hp > 0).length;
        for (let i = 0; i < Math.min(2, Math.max(0, 4 - existing)); i += 1) {
          spawnUnit(this.state, 'neutral', 'frostling', boss.x + (i ? 1 : -1), boss.y + 1, true);
        }
      }
      boss.secondaryTimer -= dt;
      if (boss.secondaryTimer <= 0) {
        boss.secondaryTimer = 4;
        for (const entity of this.state.entities) {
          if (entity.hp > 0 && entity.side !== 'neutral' && distance(boss, entity) <= 6) {
            this.damage(boss, entity, 45, 'spell');
            this.applySlow(entity, 0.4, 3, 'ice');
          }
        }
      }
    }
    if (boss.type === 'warMech') {
      boss.secondaryTimer -= dt;
      if (boss.phase === 1 && boss.secondaryTimer <= 0) {
        boss.secondaryTimer = 0.3;
        this.fire(boss, target, { damage: 20, type: 'bullet' });
      }
      if (boss.phase === 1 && boss.cooldown <= 0 && d <= range) {
        boss.cooldown = 1.2;
        const targets = this.state.entities
          .filter((entity) => entity.hp > 0 && entity.side !== 'neutral' && distance(boss, entity) <= 12)
          .sort((a, b) => distance(boss, a) - distance(boss, b))
          .slice(0, 3);
        for (const enemy of targets) this.fire(boss, enemy, { damage: 45, type: 'bullet' });
      }
      if (boss.phase === 2 && boss.abilityTimer <= 0) {
        boss.abilityTimer = 2.5;
        const highest = this.state.entities
          .filter((entity) => entity.hp > 0 && entity.side !== 'neutral')
          .sort((a, b) => b.hp - a.hp)[0];
        if (highest) {
          this.addEffect('telegraph', highest.x, highest.y, { radius: 2.5, life: 1, color: '#ff6b6b' });
          this.state.delayed.push({ at: this.state.time + 1, kind: 'bossShell', x: highest.x, y: highest.y, sourceSide: 'neutral' });
        }
      }
      if (boss.phase === 3 && boss.abilityTimer <= 0) {
        boss.abilityTimer = 0.6;
        for (let i = -2; i <= 2; i += 1) {
          const angle = Math.atan2(target.y - boss.y, target.x - boss.x) + i * 0.18;
          this.fire(boss, { id: target.id, x: boss.x + Math.cos(angle) * 2, y: boss.y + Math.sin(angle) * 2 }, { damage: 38, type: 'bullet' });
        }
        for (const entity of this.state.entities) {
          if (entity.hp > 0 && entity.side !== 'neutral' && distance(boss, entity) <= 2) {
            this.damage(boss, entity, 150, 'melee');
            entity.x = clamp(entity.x + (entity.x - boss.x) * 0.2, 0, MAP_SIZE);
            entity.y = clamp(entity.y + (entity.y - boss.y) * 0.2, 0, MAP_SIZE);
          }
        }
      }
    }
    if (boss.cooldown <= 0 && d <= range && boss.type === 'cornerGuard' && def.damage > 0) {
      boss.cooldown = def.cooldown;
      if (def.attackType === 'explosive') this.areaDamage(boss, target.x, target.y, 2, def.damage, 'explosive');
      else this.fire(boss, target, { damage: def.damage, type: def.attackType });
    }
  }

  updateDelayed() {
    for (const item of [...this.state.delayed]) {
      if (this.state.time < item.at) continue;
      if (item.kind === 'titanBlast') {
        const source = item.sourceSide ? { side: item.sourceSide, type: 'titan' } : null;
        this.areaDamage(source, item.x, item.y, 3, 800, 'explosive');
      }
      if (item.kind === 'mechBlast') {
        const source = item.sourceSide ? { side: item.sourceSide, type: 'warMech' } : null;
        this.areaDamage(source, item.x, item.y, 5, 450, 'explosive');
      }
      if (item.kind === 'bossShell') {
        this.areaDamage(null, item.x, item.y, 2.5, 120, 'explosive');
      }
      this.state.delayed = this.state.delayed.filter((other) => other !== item);
    }
  }

  updateBeacon(dt) {
    const control = centerBeaconControl(this.state);
    this.state.sides.blue.beacon = control.blue && !control.red;
    this.state.sides.red.beacon = control.red && !control.blue;
    if (control.blue && !control.red) addExp(this.state, 'blue', 15 * dt);
    if (control.red && !control.blue) addExp(this.state, 'red', 15 * dt);
  }

  updateEconomy(dt) {
    for (const side of ['blue', 'red']) {
      const rate = this.state.time < 600 ? 10 : 20;
      addExp(this.state, side, rate * dt);
    }
    for (const building of this.state.entities) {
      if (building.hp <= 0 || building.kind !== 'building') continue;
      const def = getDef(building);
      if (!def.energy) continue;
      let multiplier = 1;
      if (def.category === 'generator' && building.side !== 'neutral' && this.sideBuff(building.side, 'overloadUntil')) multiplier = 1.3;
      this.state.sides[building.side].energy += def.energy * dt * multiplier;
    }
  }

  tryAIPlace(type, x, y) {
    const result = placeBuilding(this.state, 'red', type, x, y);
    if (result.ok) this.addEffect('pulse', x, y, { radius: 2, color: SIDE_COLORS.red.main, life: 0.5 });
    return result.ok;
  }

  updateAI(dt) {
    const red = this.state.sides.red;
    const bases = this.state.entities.filter((entity) => entity.kind === 'building' && entity.type === 'mainBase' && entity.side === 'red' && entity.hp > 0);
    if (!bases.length) return;
    const base = bases[0];
    this.aiTimer = (this.aiTimer ?? 0) - dt;
    if (this.aiTimer <= 0) {
      this.aiTimer = 3;
      const generators = this.state.entities.filter((entity) => entity.side === 'red' && entity.type.startsWith('generator') && entity.hp > 0).length;
      const barracks = this.state.entities.filter((entity) => entity.side === 'red' && entity.type === 'barracks' && entity.hp > 0).length;
      const towers = this.state.entities.filter((entity) => entity.side === 'red' && entity.type === 'gunTower' && entity.hp > 0).length;
      const tryNear = (type, radius = 7) => {
        for (let i = 0; i < 16; i += 1) {
          const angle = (Math.PI * 2 * i) / 16;
          const x = clamp(base.x + Math.cos(angle) * radius, 2, MAP_SIZE - 2);
          const y = clamp(base.y + Math.sin(angle) * radius, 2, MAP_SIZE - 2);
          if (canPlaceBuilding(this.state, 'red', type, x, y).ok) return this.tryAIPlace(type, x, y);
        }
        return false;
      };
      if (generators < 4 && red.crystals >= 500) tryNear('generator1');
      else if (barracks < 2 && red.crystals >= 400) tryNear('barracks', 6);
      else if (towers < 2 && red.crystals >= 300) tryNear('gunTower', 5);
      else if (red.level >= 8 && red.crystals >= 900) tryNear('lab', 8);
      else if (red.level >= 6 && red.crystals >= 1200) tryNear('factory', 8);
      for (const building of this.state.entities) {
        if (building.side !== 'red' || building.kind !== 'building' || building.hp <= 0 || !getDef(building).train) continue;
        if (building.queue.length >= 2) continue;
        const choices = getDef(building).train
          .map((type) => ({ type, def: UNITS[type] }))
          .filter(({ def }) => def && red.level >= def.unlock && red.energy >= def.cost && !def.harvester)
          .sort((a, b) => b.def.cost - a.def.cost);
        if (choices[0]) queueUnit(this.state, building, choices[0].type);
      }
    }
    this.attackTimer -= dt;
    if (this.attackTimer <= 0) {
      this.attackTimer = 25;
      const targets = this.state.entities.filter((entity) => entity.side === 'blue' && entity.hp > 0);
      const target = targets.sort((a, b) => distance(base, a) - distance(base, b))[0];
      if (target) {
        for (const unit of this.state.entities) {
          if (unit.side === 'red' && unit.kind === 'unit' && unit.hp > 0 && !getDef(unit).harvester && !getDef(unit).structure) {
            unit.order = { type: 'attack', targetId: target.id };
          }
        }
      }
    }
  }

  update(dt) {
    if (this.state.winner) return;
    dt = Math.min(dt, 0.05);
    this.state.time += dt;
    this.updateEconomy(dt);
    updateProduction(this.state, dt);
    this.updateBossSpawns();
    for (const entity of [...this.state.entities]) {
      if (entity.kind === 'unit') this.updateUnit(entity, dt);
      else if (entity.kind === 'building') this.updateBuilding(entity, dt);
      else if (entity.kind === 'boss') this.updateBoss(entity, dt);
    }
    this.updateDetection();
    this.updateProjectiles(dt);
    this.updateDelayed();
    this.updateBeacon(dt);
    this.updateAI(dt);
    for (const effect of this.state.effects) effect.life -= dt;
    this.state.effects = this.state.effects.filter((effect) => effect.life > 0);
    this.state.entities = this.state.entities.filter((entity) => entity.hp > 0 && !entity.deathHandled);
    this.state.winner = getWinner(this.state);
  }

  command(ids, point, target = null) {
    const selected = ids.map((id) => this.entityById(id)).filter(Boolean);
    if (selected.length === 1 && selected[0].kind === 'building' && getDef(selected[0]).train) {
      selected[0].rally = { x: point.x, y: point.y };
      return;
    }
    const units = selected.filter((entity) => entity.kind === 'unit');
    if (target?.kind === 'crystal') {
      for (const unit of units.filter((entity) => getDef(entity).harvester)) {
        unit.targetCluster = target.id;
        unit.state = 'mine';
        unit.order = null;
      }
      return;
    }
    if (target && target.side !== 'blue' && target.hp > 0) {
      for (const unit of units) {
        if (!getDef(unit).harvester && !getDef(unit).structure) unit.order = { type: 'attack', targetId: target.id };
      }
      return;
    }
    units.forEach((unit, index) => {
      if (getDef(unit).harvester) {
        unit.order = { type: 'move', x: point.x + (index % 3) * 0.8, y: point.y + Math.floor(index / 3) * 0.8 };
      } else if (!getDef(unit).structure) {
        unit.order = { type: 'move', x: clamp(point.x + ((index % 3) - 1) * 1.2, 0, MAP_SIZE), y: clamp(point.y + (Math.floor(index / 3) % 3 - 1) * 1.2, 0, MAP_SIZE) };
      }
    });
  }

  train(buildingId, type) {
    const building = this.entityById(buildingId);
    if (!building || building.side !== 'blue') return { ok: false, reason: 'invalid' };
    return queueUnit(this.state, building, type);
  }

  place(type, x, y) {
    return placeBuilding(this.state, 'blue', type, x, y);
  }

  snapshot() {
    const blue = this.state.sides.blue;
    return {
      time: this.state.time,
      winner: this.state.winner,
      crystals: Math.floor(blue.crystals),
      energy: Math.floor(blue.energy),
      level: blue.level,
      exp: Math.floor(blue.exp),
      expRequired: Math.floor(150 * 1.15 ** blue.level),
      units: this.state.entities.filter((entity) => entity.side === 'blue' && entity.kind === 'unit' && entity.hp > 0).length,
      beacon: blue.beacon
    };
  }
}
