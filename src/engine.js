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
  expRequired,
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
const isTeam = (side) => side === 'blue' || side === 'red';

function segmentDistance(point, start, end) {
  const dx = end.x - start.x;
  const dy = end.y - start.y;
  const lengthSquared = dx * dx + dy * dy;
  if (lengthSquared === 0) return distance(point, start);
  const t = clamp(((point.x - start.x) * dx + (point.y - start.y) * dy) / lengthSquared, 0, 1);
  return distance(point, { x: start.x + dx * t, y: start.y + dy * t });
}

export class Engine {
  constructor() {
    this.developerMode = false;
    this.developerResources = null;
    this.reset();
  }

  reset() {
    this.state = createInitialState();
    this.developerResources = null;
    if (this.developerMode) {
      this.state.sides.blue.crystals = Infinity;
      this.state.sides.blue.energy = Infinity;
    }
    this.effectId = 1;
    this.attackTimer = 20;
    this.aiTimer = 0;
  }

  setDeveloperMode(enabled) {
    const next = Boolean(enabled);
    if (next === this.developerMode) return this.developerMode;
    const blue = this.state.sides.blue;
    if (next) {
      this.developerResources = { crystals: blue.crystals, energy: blue.energy };
      blue.crystals = Infinity;
      blue.energy = Infinity;
    } else {
      blue.crystals = this.developerResources?.crystals ?? 1000;
      blue.energy = this.developerResources?.energy ?? 500;
      this.developerResources = null;
    }
    this.developerMode = next;
    return this.developerMode;
  }

  toggleDeveloperMode() {
    return this.setDeveloperMode(!this.developerMode);
  }

  normalize(entity) {
    entity.statuses ??= {};
    entity.age ??= 0;
    entity.cooldown ??= 0;
    const def = getDef(entity);
    entity.abilityTimer ??= def?.charge?.cooldown ?? def?.taunt?.cooldown ?? def?.pulse?.cooldown ?? def?.cooldown ?? 0;
    if (entity.type === 'artillery') {
      entity.mode ??= 'move';
      entity.modeSwitch ??= 0;
      entity.modePending ??= null;
      entity.shots ??= 0;
    }
    if (entity.type === 'miner') {
      entity.burrowed ??= false;
      entity.revealed ??= !entity.burrowed;
      entity.burrowCooldownUntil ??= 0;
    }
    return entity;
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
    return isTeam(side) && (this.state.sides[side]?.buffs?.[name] ?? 0) > this.state.time;
  }

  speedFactor(entity) {
    const statuses = entity.statuses ?? {};
    if ((statuses.stunUntil ?? 0) > this.state.time) return 0;
    let factor = 1;
    if ((statuses.slowUntil ?? 0) > this.state.time && !this.sideBuff(entity.side, 'flameUntil')) factor *= 1 - (statuses.slowAmount ?? 0);
    if (entity.type === 'miner' && entity.burrowed) factor *= 0.8 / 0.95;
    if (entity.type === 'titan' && entity.age < (getDef(entity)?.warmup ?? 4)) factor *= 0.5;
    if (entity.type === 'cornerGuard' && entity.enraged) factor *= 1.4;
    if (isTeam(entity.side) && this.sideBuff(entity.side, 'overloadUntil')) factor *= 1.2;
    factor *= 1 - this.auraSlow(entity);
    return Math.max(0, factor);
  }

  attackFactor(entity) {
    if ((entity.statuses?.interruptUntil ?? 0) > this.state.time) return 0;
    return this.speedFactor(entity);
  }

  auraSlow(entity) {
    if (entity.kind !== 'unit' || entity.side === 'neutral') return 0;
    const entityDef = getDef(entity);
    let slow = 0;
    for (const other of this.state.entities) {
      if (other.hp <= 0 || other.side === entity.side || other.kind === 'unit' && other.type === 'iceBarrier') continue;
      const def = getDef(other);
      if (!def?.slowAura || distance(other, entity) > def.slowAura) continue;
      if (other.type === 'polarCore' && !['iron', 'mechanical'].includes(entityDef?.armorType)) continue;
      slow = Math.max(slow, 0.15);
    }
    return slow;
  }

  applySlow(target, amount, duration, sourceType = 'ice') {
    if (!target || target.hp <= 0 || amount <= 0 || duration <= 0 || target.burrowed && !target.revealed) return;
    const def = getDef(target);
    if (def?.immune?.includes('slow') || def?.immuneSlow) return;
    if (this.sideBuff(target.side, 'flameUntil') || (target.statuses?.immuneUntil ?? 0) > this.state.time) return;
    if (target.type === 'titan' && (sourceType === 'poison' || sourceType === 'ice')) amount *= 1.5;
    target.statuses ??= {};
    target.statuses.slowAmount = Math.max(target.statuses.slowAmount ?? 0, Math.min(0.9, amount));
    target.statuses.slowUntil = Math.max(target.statuses.slowUntil ?? 0, this.state.time + duration);
  }

  applyStun(target, duration) {
    const def = getDef(target);
    if (!target || target.hp <= 0 || target.burrowed && !target.revealed || def?.immune?.includes('stun') || (target.statuses?.immuneUntil ?? 0) > this.state.time) return;
    target.statuses ??= {};
    target.statuses.stunUntil = Math.max(target.statuses.stunUntil ?? 0, this.state.time + duration);
  }

  applyInterrupt(target, duration) {
    const def = getDef(target);
    if (!target || target.hp <= 0 || target.burrowed && !target.revealed || def?.immune?.includes('interrupt') || (target.statuses?.immuneUntil ?? 0) > this.state.time) return;
    target.statuses ??= {};
    target.statuses.interruptUntil = Math.max(target.statuses.interruptUntil ?? 0, this.state.time + duration);
    if (target.type === 'artillery') {
      target.modePending = null;
      target.modeSwitch = 0;
      target.shots = 0;
    }
  }

  applyArmorBreak(target, duration) {
    if (!target || target.hp <= 0 || (target.statuses?.immuneUntil ?? 0) > this.state.time) return;
    target.statuses ??= {};
    target.statuses.armorBreakUntil = Math.max(target.statuses.armorBreakUntil ?? 0, this.state.time + duration);
  }

  applyPoison(target, poison, side) {
    if (!target || target.hp <= 0 || target.burrowed && !target.revealed || (target.statuses?.immuneUntil ?? 0) > this.state.time) return;
    target.statuses ??= {};
    target.statuses.poisonStacks = Math.min(poison.stacks, (target.statuses.poisonStacks ?? 0) + 1);
    target.statuses.poisonUntil = this.state.time + poison.duration;
    target.statuses.poisonSource = side;
  }

  damage(source, target, amount, type = 'melee', options = {}) {
    if (!target || target.hp <= 0 || amount <= 0) return { dealt: 0, killed: false, armorBroken: false };
    const category = options.category ?? type;
    const sourceDef = source ? getDef(source) : null;
    let finalAmount = amount;
    if (target.kind === 'building') {
      finalAmount *= options.buildingMultiplier ?? sourceDef?.buildingMultiplier ?? 1;
      if (target.type.startsWith('generator')) finalAmount *= options.generatorMultiplier ?? sourceDef?.generatorMultiplier ?? 1;
    }
    if (category === 'explosive' && options.area === true && target.kind === 'unit' && target.type !== 'heavyArmor') {
      const protectedBy = this.state.entities.some((other) =>
        other.hp > 0 && other.id !== target.id && other.side === target.side && other.type === 'heavyArmor' && distance(other, target) <= 3.5
      );
      if (protectedBy) finalAmount *= 0.75;
    }
    if (isTeam(target.side) && category !== 'true' && this.sideBuff(target.side, 'frostUntil')) finalAmount *= 0.9;
    if (isTeam(source?.side) && options.basic === true && this.sideBuff(source.side, 'flameUntil')) finalAmount *= 1.15;
    const result = applyDamage(this.state, source, target, finalAmount, type, { ...options, category });
    if ((target.type === 'iceBarrier' || target.type === 'iceWall') && category === 'melee' && source?.kind === 'unit' && source.hp > 0) {
      const wall = target.type === 'iceWall';
      const duration = wall ? 2.5 : 2;
      this.applySlow(source, wall ? 0.45 : 0.3, duration, 'ice');
      source.statuses ??= {};
      source.statuses.thornsSourceId = source.id;
      source.statuses.thornsBarrierId = target.id;
      source.statuses.thornsUntil = this.state.time + duration;
      source.statuses.thornsTimer = 1;
    }
    if (target.type === 'darkMatter' && target.hp > 0 && target.hp <= target.maxHp / 2 && !target.halfSummoned) {
      target.halfSummoned = true;
      spawnUnit(this.state, target.side, 'lightSoldier', target.x, target.y, true);
    }
    if (result.armorBroken && target.type === 'charger') {
      target.statuses ??= {};
      target.statuses.damageReduction = 0.55;
      target.statuses.damageReductionUntil = this.state.time + 3.5;
    }
    if (result.killed) this.kill(target, source, category, options);
    return result;
  }

  areaDamage(source, x, y, radius, amount, type = 'explosive', options = {}) {
    const excluded = new Set(options.excludeIds ?? []);
    if (options.excludeId != null) excluded.add(options.excludeId);
    for (const target of [...this.state.entities]) {
      if (target.hp <= 0 || excluded.has(target.id)) continue;
      if (source && isTeam(source.side) && target.side === source.side) continue;
      if ((!source || source.side === 'neutral') && target.side === 'neutral') continue;
      if (distance({ x, y }, target) <= radius + radiusOf(target)) {
        this.damage(source, target, amount, type, { ...options, area: true });
      }
    }
    this.addEffect('explosion', x, y, { radius, color: type === 'spell' || type === 'ice' ? '#a5d8ff' : '#ffd166', life: 0.45 });
  }

  kill(target, source, damageType = 'melee') {
    if (target.deathHandled) return;
    target.deathHandled = true;
    target.hp = 0;
    const killerSide = isTeam(source?.side) ? source.side : null;
    const def = getDef(target);
    if (target.kind === 'unit') {
      if (killerSide && killerSide !== target.side && !target.summoned && def?.bounty !== 0) {
        addExp(this.state, killerSide, (def?.cost ?? 0) * 0.15);
      }
      if (target.type === 'darkMatter') spawnUnit(this.state, target.side, 'lightSoldier', target.x, target.y, true);
      if (target.type === 'charger') {
        for (const enemy of this.state.entities) {
          if (enemy.hp > 0 && enemy.side !== target.side && distance(enemy, target) <= 2.5) this.applySlow(enemy, 0.55, 3, 'charge');
        }
      }
      if (target.type === 'iceBarrier' || target.type === 'iceWall') {
        const owner = this.entityById(target.ownerId);
        if (owner && source && source.side !== target.side) owner.barriersDestroyed = (owner.barriersDestroyed ?? 0) + 1;
      }
      if (target.type === 'titan') {
        if (damageType === 'explosive') {
          this.state.delayed.push({ at: this.state.time + 0.8, kind: 'titanBlast', x: target.x, y: target.y, sourceSide: target.side });
        } else if (damageType === 'bullet') {
          spawnUnit(this.state, target.side, 'heavySoldier', target.x - 0.5, target.y, true);
          spawnUnit(this.state, target.side, 'heavySoldier', target.x + 0.5, target.y, true);
        }
      }
    } else if (target.kind === 'building') {
      if (killerSide && killerSide !== target.side) addExp(this.state, killerSide, def?.destroyExp ?? 0);
    } else if (target.kind === 'boss') {
      this.handleBossKill(target, source, killerSide);
    }
    this.addEffect('death', target.x, target.y, { color: target.side === 'blue' ? '#4dabf7' : target.side === 'red' ? '#ff6b6b' : '#ffd166', life: 0.35 });
  }

  applyFrostShields() {
    for (const side of ['blue', 'red']) {
      const until = this.state.sides[side]?.buffs?.frostUntil ?? 0;
      if (until <= this.state.time) continue;
      for (const entity of this.state.entities) {
        if (entity.side !== side || entity.hp <= 0 || entity.frostShieldBuffUntil === until) continue;
        entity.statuses ??= {};
        entity.statuses.shield = (entity.statuses.shield ?? 0) + 200;
        entity.statuses.shieldUntil = until;
        entity.frostShieldBuffUntil = until;
      }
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
      this.state.delayed.push({ at: this.state.time + 1, kind: 'mechBlast', x: boss.x, y: boss.y });
    }
    const respawnDelay = boss.type === 'cornerGuard' ? 240 : boss.type === 'frostGiant' ? 240 : boss.type === 'warMech' ? 300 : 0;
    if (respawnDelay > 0) this.state.bossRespawns.push({ at: this.state.time + respawnDelay, type: boss.type, x: boss.x, y: boss.y });
    if (!killerSide) return;
    addExp(this.state, killerSide, def.bountyExp ?? 0);
    this.state.sides[killerSide].crystals += def.crystals ?? 0;
    this.state.sides[killerSide].energy += def.energy ?? 0;
    if (boss.type === 'flameCore') {
      this.state.sides[killerSide].buffs.flameUntil = this.state.time + 30;
      for (const entity of this.state.entities) {
        if (entity.side === killerSide && entity.hp > 0 && entity.statuses) entity.statuses.slowUntil = 0;
      }
    }
    if (boss.type === 'cornerGuard') {
      const exists = this.state.entities.some((entity) => entity.kind === 'building' && entity.type === 'outpost' && entity.side === killerSide && distance(entity, boss) < 3);
      if (!exists) {
        const outpostDef = BUILDINGS.outpost;
        this.state.entities.push({
          id: this.state.nextId++, kind: 'building', type: 'outpost', side: killerSide,
          x: boss.x, y: boss.y, w: 2, h: 2, hp: outpostDef.hp, maxHp: outpostDef.hp,
          armor: 0, maxArmor: 0, radius: 1, cooldown: 0, queue: [], rally: null, statuses: {}, age: 0
        });
      }
    }
    if (boss.type === 'frostGiant') {
      this.state.sides[killerSide].buffs.frostUntil = this.state.time + 35;
      this.applyFrostShields();
    }
    if (boss.type === 'warMech') this.state.sides[killerSide].buffs.overloadUntil = this.state.time + 45;
  }

  fire(source, target, options = {}) {
    const def = getDef(source);
    const destination = options.destination === true || target.id == null;
    const projectile = {
      id: this.effectId++, x: source.x, y: source.y,
      targetId: destination ? null : target.id,
      targetX: target.x, targetY: target.y, destination,
      side: source.side, sourceId: source.id ?? null,
      damage: options.damage ?? def?.damage ?? 0,
      buildingDamage: options.buildingDamage ?? null,
      type: options.type ?? def?.attackType ?? 'bullet', speed: options.speed ?? 14,
      splash: options.splash ?? 0, splashRadius: options.splashRadius ?? 0,
      slow: options.slow ?? null, poison: options.poison ?? null,
      pierce: options.pierce ?? false, range: options.range ?? null,
      travelled: 0, hitIds: [], life: options.life ?? 4,
      generatorMultiplier: options.generatorMultiplier ?? def?.generatorMultiplier ?? 1,
      buildingMultiplier: options.buildingMultiplier ?? def?.buildingMultiplier ?? 1,
      basic: options.basic ?? true
    };
    if (projectile.pierce && !projectile.destination && target.id != null) {
      const dx = target.x - source.x;
      const dy = target.y - source.y;
      const d = Math.hypot(dx, dy) || 1;
      const range = options.range ?? def?.range ?? 10;
      projectile.targetId = null;
      projectile.destination = true;
      projectile.targetX = source.x + (dx / d) * range;
      projectile.targetY = source.y + (dy / d) * range;
    }
    this.state.projectiles.push(projectile);
    return projectile;
  }

  fireAt(source, x, y, options = {}) {
    return this.fire(source, { x, y }, { ...options, destination: true });
  }

  projectileSource(projectile) {
    return this.entityById(projectile.sourceId) ?? { side: projectile.side, type: 'projectile' };
  }

  hitProjectile(projectile, target) {
    const source = this.projectileSource(projectile);
    const damage = target.kind === 'building' && projectile.buildingDamage != null ? projectile.buildingDamage : projectile.damage;
    const options = {
      generatorMultiplier: projectile.generatorMultiplier,
      buildingMultiplier: projectile.buildingMultiplier,
      basic: projectile.basic
    };
    const result = this.damage(source, target, damage, projectile.type, options);
    if (projectile.splashRadius > 0) {
      this.areaDamage(source, target.x, target.y, projectile.splashRadius, projectile.splash, projectile.type, { ...options, excludeId: target.id });
      for (const entity of this.state.entities) {
        if (entity.hp <= 0 || entity.id === target.id || entity.side === projectile.side || distance(entity, target) > projectile.splashRadius + radiusOf(entity)) continue;
        if (projectile.slow) this.applySlow(entity, projectile.slow.amount, projectile.slow.duration, projectile.type);
        if (projectile.poison) this.applyPoison(entity, projectile.poison, projectile.side);
      }
    }
    if (result.dealt > 0 && projectile.slow) this.applySlow(target, projectile.slow.amount, projectile.slow.duration, projectile.type);
    if (result.dealt > 0 && projectile.poison) this.applyPoison(target, projectile.poison, projectile.side);
    this.addEffect('hit', target.x, target.y, { color: projectile.type === 'spore' ? '#94d82d' : '#ffd166', life: 0.2 });
    return result;
  }

  updateProjectiles(dt) {
    const remaining = [];
    for (const projectile of this.state.projectiles) {
      projectile.life -= dt;
      if (projectile.life <= 0) continue;
      const target = projectile.targetId == null ? null : this.entityById(projectile.targetId);
      if (projectile.targetId != null && !target) continue;
      const destination = target ?? { x: projectile.targetX, y: projectile.targetY };
      const previous = { x: projectile.x, y: projectile.y };
      const dx = destination.x - projectile.x;
      const dy = destination.y - projectile.y;
      const d = Math.hypot(dx, dy);
      const step = projectile.speed * dt;
      const arrival = d <= step + 0.2;
      if (d > 0.001) {
        const movement = Math.min(step, d);
        projectile.x += (dx / d) * movement;
        projectile.y += (dy / d) * movement;
        projectile.travelled += movement;
      }
      if (projectile.pierce) {
        const candidates = this.state.entities
          .filter((entity) => entity.hp > 0 && entity.id !== projectile.sourceId && entity.side !== projectile.side && !projectile.hitIds.includes(entity.id))
          .filter((entity) => !(entity.side === 'neutral' && projectile.side === 'neutral'))
          .filter((entity) => !(entity.burrowed && !entity.revealed && projectile.type !== 'explosive'))
          .filter((entity) => segmentDistance(entity, previous, projectile) <= radiusOf(entity) + 0.3)
          .sort((a, b) => segmentDistance(a, previous, projectile) - segmentDistance(b, previous, projectile));
        let blocked = false;
        for (const candidate of candidates) {
          projectile.hitIds.push(candidate.id);
          this.hitProjectile(projectile, candidate);
          if (getDef(candidate)?.blocksProjectiles || candidate.type === 'bulwark' || candidate.type === 'iceWall') {
            blocked = true;
            break;
          }
        }
        if (blocked || arrival || projectile.range != null && projectile.travelled >= projectile.range) continue;
        remaining.push(projectile);
        continue;
      }
      if (!arrival) {
        remaining.push(projectile);
        continue;
      }
      if (projectile.destination) {
        const source = this.projectileSource(projectile);
        const radius = projectile.splashRadius || 0.8;
        this.areaDamage(source, projectile.x, projectile.y, radius, projectile.damage, projectile.type, {
          generatorMultiplier: projectile.generatorMultiplier,
          buildingMultiplier: projectile.buildingMultiplier,
          basic: projectile.basic
        });
        for (const entity of this.state.entities) {
          if (entity.hp <= 0 || entity.side === projectile.side || distance(entity, projectile) > radius + radiusOf(entity)) continue;
          if (projectile.slow) this.applySlow(entity, projectile.slow.amount, projectile.slow.duration, projectile.type);
          if (projectile.poison) this.applyPoison(entity, projectile.poison, projectile.side);
        }
      } else {
        let hit = target;
        for (const blocker of this.state.entities) {
          if (blocker.hp <= 0 || blocker.side === projectile.side || !getDef(blocker)?.blocksProjectiles) continue;
          if (distance(projectile, blocker) <= radiusOf(blocker) + 0.3) {
            hit = blocker;
            break;
          }
        }
        if (hit) this.hitProjectile(projectile, hit);
      }
    }
    this.state.projectiles = remaining;
  }

  moveToward(entity, x, y, dt, stopDistance = 0) {
    const def = getDef(entity);
    const dx = x - entity.x;
    const dy = y - entity.y;
    const d = Math.hypot(dx, dy);
    if (d <= stopDistance || d === 0 || !def?.speed) return d <= stopDistance;
    const speed = BASE_SPEED * def.speed * this.speedFactor(entity);
    if (speed <= 0) return false;
    const step = Math.min(d - stopDistance, speed * dt);
    if (entity.type === 'artillery' && step > 0) entity.shots = 0;
    const nextX = clamp(entity.x + (dx / d) * step, 0, MAP_SIZE);
    const nextY = clamp(entity.y + (dy / d) * step, 0, MAP_SIZE);
    const blocked = this.state.entities.some((other) => {
      if (other.hp <= 0 || other.side === entity.side || !['iceBarrier', 'iceWall'].includes(other.type)) return false;
      return distance({ x: nextX, y: nextY }, other) <= radiusOf(other) + 0.25;
    });
    if (blocked) return false;
    entity.x = nextX;
    entity.y = nextY;
    return d - step <= stopDistance + 0.001;
  }

  effectiveRange(entity) {
    const def = getDef(entity);
    if (entity.type === 'artillery') return entity.mode === 'siege' ? def.siegeRange : def.range;
    return def?.range ?? 0;
  }

  attack(source, target) {
    const def = getDef(source);
    if (!def || source.cooldown > 0 || !target || target.hp <= 0) return;
    const range = this.effectiveRange(source);
    const d = distance(source, target);
    const minRange = source.type === 'artillery' && source.mode === 'siege' ? def.minRange : def.defense?.minRange ?? 0;
    if (d > range + radiusOf(target) || d < minRange) return;
    const baseCooldown = def.cooldown ?? def.defense?.cooldown ?? 1;
    if (source.type === 'artillery') {
      source.shots = (source.shots ?? 0) + 1;
      const ramp = Math.min(0.5, Math.floor(source.shots / 3) * 0.1);
      source.cooldown = baseCooldown * (1 - ramp);
    } else {
      source.cooldown = baseCooldown;
    }
    if (source.type === 'artillery' || def.attackType === 'explosive' || def.defense?.type === 'explosive') {
      const defense = def.defense;
      const burst = source.type === 'artillery' && Math.random() < def.burstChance;
      const damage = burst ? def.burstDamage : defense?.damage ?? def.damage;
      const splash = burst ? def.burstSplash : defense?.splash ?? def.splash ?? 0;
      const splashRadius = burst ? def.splashRadius : defense?.splashRadius ?? def.splashRadius ?? 0;
      if (splashRadius > 0) this.areaDamage(source, target.x, target.y, splashRadius, splash, 'explosive', {
        generatorMultiplier: def.generatorMultiplier ?? 1,
        basic: true,
        excludeId: target.id
      });
      this.damage(source, target, damage, 'explosive', { generatorMultiplier: def.generatorMultiplier ?? 1, basic: true });
      return;
    }
    if (def.attackType === 'melee' || def.defense?.type === 'melee') {
      this.damage(source, target, def.damage ?? def.defense.damage, 'melee', { basic: true });
      if (source.type === 'titan') this.areaDamage(source, target.x, target.y, 2, 100, 'melee', { basic: true, excludeId: target.id });
      this.addEffect('slash', target.x, target.y, { life: 0.2 });
      return;
    }
    if (def.bigShot) {
      source.shots = (source.shots ?? 0) + 1;
      if (source.shots % def.bigShot.every === 0) {
        this.fire(source, target, {
          damage: def.bigShot.damage,
          splash: def.bigShot.splash,
          splashRadius: def.bigShot.radius,
          slow: { amount: def.bigShot.slow, duration: def.bigShot.duration },
          type: 'bullet',
          basic: true
        });
        return;
      }
    }
    this.fire(source, target, {
      slow: def.slow ? { ...def.slow } : null,
      poison: def.poison ?? null,
      pierce: source.type === 'poisonStinger',
      range: source.type === 'poisonStinger' ? def.range : null,
      speed: source.type === 'poisonStinger' ? 16 : 14,
      basic: true
    });
  }

  updateStatuses(entity, dt) {
    this.normalize(entity);
    entity.age += dt;
    entity.cooldown = Math.max(0, entity.cooldown - dt * this.attackFactor(entity));
    entity.abilityTimer = Math.max(0, entity.abilityTimer - dt * this.speedFactor(entity));
    const statuses = entity.statuses;
    if (entity.type === 'artillery' && entity.modePending && this.state.time >= entity.modeSwitch) {
      entity.mode = entity.modePending;
      entity.modePending = null;
      entity.modeSwitch = 0;
      entity.shots = 0;
    }
    if (statuses.shieldUntil && statuses.shieldUntil <= this.state.time) statuses.shield = 0;
    if (statuses.poisonUntil > this.state.time && statuses.poisonStacks > 0) {
      let dot = statuses.poisonStacks * 2 * dt;
      if (statuses.poisonStacks >= 12) dot += entity.maxHp * 0.03 * dt;
      const source = { side: statuses.poisonSource ?? otherSide(entity.side), type: 'poison' };
      const result = this.damage(source, entity, dot, 'true', { category: 'poison', basic: false });
      if (entity.hp > 0 && result.dealt > 0) this.applySlow(entity, Math.min(0.48, statuses.poisonStacks * 0.04), 0.25, 'poison');
    }
    if (statuses.poisonUntil <= this.state.time) {
      statuses.poisonStacks = 0;
      statuses.poisonUntil = 0;
    }
    if (statuses.thornsUntil > this.state.time && statuses.thornsSourceId != null) {
      const attacker = this.entityById(statuses.thornsSourceId);
      const barrier = this.entityById(statuses.thornsBarrierId);
      if (!attacker || !barrier) statuses.thornsUntil = 0;
      else {
        statuses.thornsTimer = (statuses.thornsTimer ?? 1) - dt;
        while (statuses.thornsTimer <= 0 && attacker.hp > 0) {
          statuses.thornsTimer += 1;
          this.damage({ side: barrier.side, type: barrier.type }, attacker, 10, 'true', { category: 'ice', basic: false });
        }
      }
    }
    const lifetime = getDef(entity)?.lifetime;
    if (lifetime && entity.age >= lifetime) this.kill(entity, null, 'expire');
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
    if (harvester.state === 'return' || harvester.cargo > 0 && !crystal) {
      const dropoff = this.state.entities
        .filter((entity) => entity.kind === 'building' && entity.side === harvester.side && entity.hp > 0 && getDef(entity).dropoff)
        .sort((a, b) => distance(a, harvester) - distance(b, harvester))[0];
      if (!dropoff) return;
      const stopDistance = getDef(dropoff).size / 2 + 0.8;
      if (this.moveToward(harvester, dropoff.x, dropoff.y, dt, stopDistance)) {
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
    const stopDistance = Math.max(crystal.w, crystal.h) / 2 + 0.45;
    if (this.moveToward(harvester, center.x, center.y, dt, stopDistance)) {
      const amount = Math.min(30 * dt, crystal.amount, def.capacity - harvester.cargo);
      crystal.amount -= amount;
      harvester.cargo += amount;
      if (crystal.amount <= 0 || harvester.cargo >= def.capacity) harvester.state = 'return';
    }
  }

  updateIceBuilder(builder) {
    if (builder.abilityTimer > 0) return;
    const enemy = nearestEnemy(this.state, builder, 7, true);
    if (!enemy) return;
    const owned = this.state.entities.filter((entity) => entity.ownerId === builder.id && entity.hp > 0 && (entity.type === 'iceBarrier' || entity.type === 'iceWall'));
    if (owned.length >= 2) return;
    const type = (builder.barriersDestroyed ?? 0) >= 4 ? 'iceWall' : 'iceBarrier';
    if (type === 'iceWall') builder.barriersDestroyed = 0;
    builder.abilityTimer = getDef(builder).cooldown;
    const barrier = spawnUnit(this.state, builder.side, type, enemy.x, enemy.y, true);
    barrier.ownerId = builder.id;
    this.addEffect('pulse', barrier.x, barrier.y, { radius: 1, color: '#a5d8ff', life: 0.4 });
  }

  updatePolarCore(core) {
    if (core.abilityTimer > 0) return;
    const def = getDef(core);
    const target = this.state.entities
      .filter((entity) => entity.hp > 0 && entity.side !== core.side && entity.side !== 'neutral' && ['iron', 'mechanical'].includes(getDef(entity)?.armorType) && distance(core, entity) <= def.pulse.range)
      .sort((a, b) => distance(core, a) - distance(core, b))[0];
    const friendly = this.state.entities
      .filter((entity) => entity.hp > 0 && entity.side === core.side && distance(core, entity) <= def.pulse.range)
      .sort((a, b) => distance(core, a) - distance(core, b))[0];
    if (!target && !friendly) return;
    core.abilityTimer = def.cooldown;
    if (target) {
      this.applyArmorBreak(target, def.pulse.duration);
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
          friendly.statuses.slowAmount = 0;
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
    miner.burrowCooldownUntil = this.state.time + 8;
    const source = { side: miner.side, type: 'miner' };
    for (const target of [...this.state.entities]) {
      if (target.hp <= 0 || target.side === miner.side || distance(miner, target) > 1.5) continue;
      let damage = 360;
      if (target.type.startsWith('harvester') || getDef(target)?.armorType === 'light') damage += 150;
      this.damage(source, target, damage, 'explosive', { generatorMultiplier: 1, basic: false });
    }
    if (stunned) this.applyStun(miner, 1.5);
    this.addEffect('explosion', miner.x, miner.y, { radius: 1.5, color: '#d0bfff', life: 0.4 });
  }

  toggleBurrow(unit) {
    if (unit.type !== 'miner' || (unit.statuses?.stunUntil ?? 0) > this.state.time) return false;
    if (unit.burrowed) {
      this.unburrow(unit);
    } else {
      if (unit.burrowCooldownUntil > this.state.time) return false;
      unit.burrowed = true;
      unit.revealed = false;
      unit.order = null;
    }
    return true;
  }

  toggleArtillery(unit) {
    if (unit.type !== 'artillery' || unit.modeSwitch > this.state.time || unit.modePending) return false;
    unit.modePending = unit.mode === 'siege' ? 'move' : 'siege';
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
      .filter((entity) => entity.hp > 0 && entity.side !== unit.side && distance(unit, entity) <= 2)
      .sort((a, b) => distance(unit, a) - distance(unit, b))
      .slice(0, 8);
    for (const enemy of hit) {
      this.damage(unit, enemy, def.charge.damage, 'melee', { basic: false });
      const angle = Math.atan2(enemy.y - unit.y, enemy.x - unit.x);
      enemy.x = clamp(enemy.x + Math.cos(angle) * 1.5, 0, MAP_SIZE);
      enemy.y = clamp(enemy.y + Math.sin(angle) * 1.5, 0, MAP_SIZE);
      this.applyInterrupt(enemy, 0.5);
    }
    this.addEffect('slash', unit.x, unit.y, { life: 0.3, color: '#ffd166' });
  }

  updateSiegeCar(car) {
    const target = nearestEnemy(this.state, car, 1.4, true);
    if (!target) return false;
    const def = getDef(car);
    const options = { generatorMultiplier: def.blast.generatorMultiplier, basic: false };
    this.areaDamage(car, car.x, car.y, def.blast.radius, def.blast.damage, 'explosive', { ...options, excludeId: target.id });
    this.damage(car, target, def.blast.damage + def.blast.targetDamage, 'explosive', options);
    this.kill(car, { side: otherSide(car.side), type: 'siegeCar' }, 'kamikaze');
    return true;
  }

  updateSupportMovement(unit, dt) {
    if (unit.order) return;
    const friendly = this.state.entities
      .filter((other) => other.hp > 0 && other.id !== unit.id && other.side === unit.side && other.kind === 'unit' && getDef(other)?.damage > 0 && !getDef(other)?.harvester && !getDef(other)?.structure)
      .sort((a, b) => distance(unit, a) - distance(unit, b))[0];
    if (!friendly) return;
    const desired = unit.type === 'combatAngel' ? 4.5 : 5;
    const d = distance(unit, friendly);
    if (d > desired + 1) this.moveToward(unit, friendly.x, friendly.y, dt, desired);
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
    if (unit.type === 'iceBuilder') this.updateIceBuilder(unit);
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
    if (unit.type === 'titan') {
      titanTick(this, unit, dt);
    }
    if ((unit.tauntUntil ?? 0) > this.state.time && this.entityById(unit.tauntTargetId)) {
      unit.order = { type: 'attack', targetId: unit.tauntTargetId };
    } else if ((unit.tauntUntil ?? 0) > 0 && unit.order?.targetId === unit.tauntTargetId) {
      unit.order = null;
      unit.tauntUntil = 0;
    }
    if (!def.damage && !def.kamikaze && unit.order?.type === 'attack') unit.order = null;
    let target = unit.order?.type === 'attack' ? this.entityById(unit.order.targetId) : null;
    if (unit.order?.type === 'attack' && !target) unit.order = null;
    if (!target && (def.damage > 0 || def.kamikaze)) {
      const aggro = Math.max(8, this.effectiveRange(unit) + 4);
      target = nearestEnemy(this.state, unit, aggro, true);
      if (target && !unit.order) unit.order = { type: 'attack', targetId: target.id };
    }
    if (unit.order?.type === 'move') {
      if (unit.type === 'artillery') {
        if (unit.mode === 'siege' && !unit.modePending) {
          unit.modePending = 'move';
          unit.modeSwitch = this.state.time + 1.5;
          unit.shots = 0;
        }
        if (unit.modePending || unit.modeSwitch > this.state.time) return;
      }
      if (this.moveToward(unit, unit.order.x, unit.order.y, dt)) {
        unit.order = null;
        if (unit.type === 'artillery') {
          unit.mode = 'move';
          unit.modePending = null;
          unit.modeSwitch = 0;
          unit.shots = 0;
        }
      }
      return;
    }
    if (target && (def.damage > 0 || def.kamikaze)) {
      if (def.kamikaze) {
        this.moveToward(unit, target.x, target.y, dt, 0.8);
        return;
      }
      const d = distance(unit, target);
      if (unit.type === 'artillery') {
        if (unit.modePending || unit.modeSwitch > this.state.time) return;
        if (unit.mode === 'move' && d > def.range + radiusOf(target)) {
          unit.modePending = 'siege';
          unit.modeSwitch = this.state.time + 1.5;
          unit.shots = 0;
          return;
        }
        if (unit.mode === 'siege' && (d < def.minRange || d > def.siegeRange + radiusOf(target))) {
          unit.modePending = 'move';
          unit.modeSwitch = this.state.time + 1.5;
          unit.shots = 0;
          return;
        }
      }
      const range = this.effectiveRange(unit);
      const minRange = unit.type === 'artillery' && unit.mode === 'siege' ? def.minRange : 0;
      if (d <= range + radiusOf(target) && d >= minRange) this.attack(unit, target);
      else if (unit.type !== 'artillery' || unit.mode !== 'siege') this.moveToward(unit, target.x, target.y, dt, Math.max(0, range + radiusOf(target) - 0.2));
      return;
    }
    if (!def.damage && !def.kamikaze) this.updateSupportMovement(unit, dt);
  }

  updateBuilding(building, dt) {
    if (building.hp <= 0) return;
    this.normalize(building);
    const def = getDef(building);
    building.cooldown = Math.max(0, building.cooldown - dt);
    if (!def.defense || building.cooldown > 0) return;
    const defense = def.defense;
    const target = nearestEnemy(this.state, building, defense.range + building.radius, true);
    if (!target) return;
    const d = distance(building, target);
    if (d < (defense.minRange ?? 0)) return;
    building.cooldown = defense.cooldown;
    if (defense.type === 'explosive') {
      this.areaDamage(building, target.x, target.y, defense.splashRadius, defense.splash, 'explosive', { basic: true, excludeId: target.id });
      this.damage(building, target, defense.damage, 'explosive', { basic: true });
    } else {
      this.fire(building, target, { damage: defense.damage, type: defense.type, basic: true });
    }
  }

  updateDetection() {
    for (const unit of this.state.entities) {
      if (unit.kind !== 'unit' || unit.type !== 'miner' || !unit.burrowed) continue;
      unit.revealed = this.state.entities.some((detector) => {
        if (detector.hp <= 0 || detector.side === unit.side) return false;
        const def = getDef(detector);
        return def?.detection && distance(detector, unit) <= def.detection;
      });
    }
  }

  spawnBoss(type, x, y, key) {
    if (this.state.bossFlags[key]) return null;
    const def = BOSSES[type];
    if (type === 'flameCore' || type === 'frostGiant') {
      const previous = this.state.entities
        .filter((entity) => entity.hp > 0 && entity.type === 'flameCore' && distance(entity, CENTER) <= 7)
        .sort((a, b) => distance(a, CENTER) - distance(b, CENTER))[0];
      if (previous) {
        previous.hp = 0;
        previous.deathHandled = true;
      }
    }
    const boss = {
      id: this.state.nextId++, kind: 'boss', type, side: 'neutral', x, y,
      hp: def.hp, maxHp: def.hp, armor: def.armor ?? 0, maxArmor: def.armor ?? 0,
      armorLayers: 1, radius: def.radius, cooldown: 0,
      abilityTimer: type === 'frostGiant' ? 14 : type === 'warMech' ? 1.2 : def.cooldown ?? 0,
      secondaryTimer: type === 'frostGiant' ? 4 : 0.3,
      statuses: {}, age: 0, phase: 1, enraged: false, order: null, summoned: false,
      facingAngle: 0
    };
    this.state.entities.push(boss);
    this.state.bossFlags[key] = true;
    this.addEffect('pulse', x, y, { radius: 3, color: SIDE_COLORS.neutral.main, life: 1 });
    return boss;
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
        this.spawnBoss(respawn.type, respawn.x, respawn.y, `respawn-${respawn.type}-${respawn.at}`);
        this.state.bossRespawns = this.state.bossRespawns.filter((item) => item !== respawn);
      }
    }
  }

  updateBoss(boss, dt) {
    if (boss.hp <= 0) return;
    this.updateStatuses(boss, dt);
    if (boss.hp <= 0) return;
    const def = getDef(boss);
    if (boss.type === 'warMech') {
      const ratio = boss.hp / boss.maxHp;
      boss.phase = ratio > 0.5 ? 1 : ratio > 0.25 ? 2 : 3;
    }
    if (boss.type === 'flameCore') {
      for (const entity of this.state.entities) {
        if (entity.hp > 0 && entity.side !== 'neutral' && distance(boss, entity) <= 3) this.damage(boss, entity, 18 * dt, 'true', { category: 'burn', basic: false });
      }
    }
    if (boss.type === 'cornerGuard' && boss.armor <= 0 && !boss.enraged) {
      boss.enraged = true;
      boss.statuses.slowUntil = 0;
      boss.statuses.immuneUntil = this.state.time + 3;
    }
    let target = nearestEnemy(this.state, boss, 14, true);
    if (!target) return;
    boss.facingAngle = Math.atan2(target.y - boss.y, target.x - boss.x);
    const d = distance(boss, target);
    const range = def.range + radiusOf(target);
    if (boss.type !== 'warMech' || boss.phase !== 3) {
      if (d > range) this.moveToward(boss, target.x, target.y, dt, Math.max(0, range - 0.2));
    }
    if (boss.type === 'flameCore' && boss.abilityTimer <= 0) {
      boss.abilityTimer = 5;
      for (let i = -1; i <= 1; i += 1) {
        const angle = boss.facingAngle + i * 0.25;
        const length = Math.min(8, Math.max(2, d));
        this.fireAt(boss, boss.x + Math.cos(angle) * length, boss.y + Math.sin(angle) * length, {
          damage: 45, type: 'explosive', splashRadius: 1.2, speed: 12, life: 2, basic: false
        });
      }
    }
    if (boss.type === 'cornerGuard' && boss.abilityTimer <= 0 && d <= 8) {
      boss.abilityTimer = 10;
      const backline = this.state.entities
        .filter((entity) => entity.hp > 0 && entity.kind === 'unit' && entity.side !== 'neutral' && entity.side !== boss.side && distance(boss, entity) <= 8)
        .sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp)[0] ?? target;
      this.damage(boss, backline, 120, 'melee', { basic: false });
      const angle = Math.atan2(backline.y - boss.y, backline.x - boss.x);
      backline.x = clamp(backline.x + Math.cos(angle), 0, MAP_SIZE);
      backline.y = clamp(backline.y + Math.sin(angle), 0, MAP_SIZE);
      this.addEffect('slash', backline.x, backline.y, { life: 0.3, color: '#ff6b6b' });
    }
    if (boss.type === 'frostGiant') {
      if (boss.abilityTimer <= 0) {
        boss.abilityTimer = 14;
        const existing = this.state.entities.filter((entity) => entity.type === 'frostling' && entity.hp > 0).length;
        for (let i = 0; i < Math.min(2, Math.max(0, 4 - existing)); i += 1) {
          const frostling = spawnUnit(this.state, 'neutral', 'frostling', boss.x + (i ? 1 : -1), boss.y + 1, true);
          frostling.ownerId = boss.id;
        }
      }
      boss.secondaryTimer -= dt;
      if (boss.secondaryTimer <= 0) {
        boss.secondaryTimer = 4;
        for (const entity of this.state.entities) {
          if (entity.hp <= 0 || entity.side === 'neutral' || distance(boss, entity) > 6) continue;
          const angle = Math.atan2(entity.y - boss.y, entity.x - boss.x);
          const difference = Math.abs(Math.atan2(Math.sin(angle - boss.facingAngle), Math.cos(angle - boss.facingAngle)));
          if (difference > Math.PI / 3) continue;
          const result = this.damage(boss, entity, 45, 'spell', { basic: false });
          if (result.dealt > 0) this.applySlow(entity, 0.4, 3, 'ice');
        }
        this.addEffect('pulse', boss.x, boss.y, { radius: 6, color: '#a5d8ff', life: 0.5 });
      }
    }
    if (boss.type === 'warMech') {
      boss.secondaryTimer -= dt;
      if (boss.phase === 1 && boss.secondaryTimer <= 0) {
        boss.secondaryTimer = 0.3;
        this.fire(boss, target, { damage: 20, type: 'bullet', basic: false });
      }
      if (boss.phase === 1 && boss.cooldown <= 0 && d <= range) {
        boss.cooldown = 1.2;
        const targets = this.state.entities
          .filter((entity) => entity.hp > 0 && entity.kind === 'unit' && entity.side !== 'neutral' && distance(boss, entity) <= 12)
          .sort((a, b) => distance(boss, a) - distance(boss, b))
          .slice(0, 3);
        for (const enemy of targets) this.fire(boss, enemy, { damage: 45, type: 'bullet', basic: false });
      }
      if (boss.phase === 2 && boss.abilityTimer <= 0) {
        boss.abilityTimer = 2.5;
        const highest = this.state.entities
          .filter((entity) => entity.hp > 0 && entity.kind === 'unit' && entity.side !== 'neutral')
          .sort((a, b) => b.hp - a.hp)[0];
        if (highest) {
          for (let i = -1; i <= 1; i += 1) {
            const x = clamp(highest.x + i, 0, MAP_SIZE);
            const y = highest.y;
            this.addEffect('telegraph', x, y, { radius: 2.5, life: 1, color: '#ff6b6b' });
            this.state.delayed.push({ at: this.state.time + 1, kind: 'bossShell', x, y, damage: 120, radius: 2.5 });
          }
        }
      }
      if (boss.phase === 3 && boss.abilityTimer <= 0) {
        boss.abilityTimer = 0.6;
        for (let i = -2; i <= 2; i += 1) {
          const angle = boss.facingAngle + i * 0.18;
          this.fireAt(boss, boss.x + Math.cos(angle) * 10, boss.y + Math.sin(angle) * 10, {
            damage: 38, type: 'bullet', speed: 16, life: 1.5, basic: false
          });
        }
        for (const entity of this.state.entities) {
          if (entity.hp <= 0 || entity.side === 'neutral' || distance(boss, entity) > 2) continue;
          this.damage(boss, entity, 150, 'melee', { basic: false });
          const angle = Math.atan2(entity.y - boss.y, entity.x - boss.x);
          entity.x = clamp(entity.x + Math.cos(angle) * 1.5, 0, MAP_SIZE);
          entity.y = clamp(entity.y + Math.sin(angle) * 1.5, 0, MAP_SIZE);
        }
      }
    }
  }

  updateDelayed() {
    for (const item of [...this.state.delayed]) {
      if (this.state.time < item.at) continue;
      if (item.kind === 'titanBlast') {
        const source = item.sourceSide ? { side: item.sourceSide, type: 'titan' } : null;
        this.areaDamage(source, item.x, item.y, 3, 800, 'explosive', { basic: false });
      }
      if (item.kind === 'mechBlast') this.areaDamage(null, item.x, item.y, 5, 450, 'explosive', { basic: false });
      if (item.kind === 'bossShell') {
        this.areaDamage(null, item.x, item.y, item.radius ?? 2.5, item.damage ?? 120, 'explosive', { basic: false });
        if (item.slow) {
          for (const entity of this.state.entities) {
            if (entity.hp > 0 && entity.side !== 'neutral' && distance(entity, item) <= (item.radius ?? 2.5)) this.applySlow(entity, item.slow.amount, item.slow.duration, 'ice');
          }
        }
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
    for (const side of ['blue', 'red']) addExp(this.state, side, (this.state.time < 600 ? 10 : 20) * dt);
    for (const building of this.state.entities) {
      if (building.hp <= 0 || building.kind !== 'building') continue;
      const def = getDef(building);
      if (!def.energy || !this.state.sides[building.side]) continue;
      let multiplier = 1;
      if (def.category === 'generator' && isTeam(building.side) && this.sideBuff(building.side, 'overloadUntil')) multiplier = 1.3;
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
      const hasLab = this.state.entities.some((entity) => entity.side === 'red' && entity.type === 'lab' && entity.hp > 0);
      const hasFactory = this.state.entities.some((entity) => entity.side === 'red' && entity.type === 'factory' && entity.hp > 0);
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
      else if (red.level >= 8 && !hasLab && red.crystals >= 900) tryNear('lab', 8);
      else if (red.level >= 6 && !hasFactory && red.crystals >= 1200) tryNear('factory', 8);
      const harvesters = this.state.entities.filter((entity) => entity.side === 'red' && entity.type.startsWith('harvester') && entity.hp > 0).length;
      if (harvesters < 4 && red.crystals >= 500) {
        const mainBase = bases[0];
        if (mainBase.queue.length === 0) {
          const type = red.level >= 15 ? 'harvester3' : red.level >= 6 ? 'harvester2' : 'harvester1';
          queueUnit(this.state, mainBase, type);
        }
      }
      for (const building of this.state.entities) {
        if (building.side !== 'red' || building.kind !== 'building' || building.hp <= 0 || !getDef(building).train) continue;
        if (building.queue.length >= 2) continue;
        const choices = getDef(building).train
          .map((type) => ({ type, def: UNITS[type] }))
          .filter(({ def }) => def && red.level >= def.unlock && (red[def.resource ?? 'energy'] ?? 0) >= def.cost && !def.harvester)
          .sort((a, b) => b.def.cost - a.def.cost);
        if (choices[0] && red.energy >= choices[0].def.cost) queueUnit(this.state, building, choices[0].type);
      }
    }
    this.attackTimer -= dt;
    if (this.attackTimer <= 0) {
      this.attackTimer = 25;
      const targets = this.state.entities.filter((entity) => entity.side === 'blue' && entity.hp > 0);
      const target = targets.sort((a, b) => distance(base, a) - distance(base, b))[0];
      if (target) {
        for (const unit of this.state.entities) {
          if (unit.side !== 'red' || unit.kind !== 'unit' || unit.hp <= 0) continue;
          const unitDef = getDef(unit);
          if (!unitDef.harvester && !unitDef.structure && (unitDef.damage > 0 || unitDef.kamikaze)) unit.order = { type: 'attack', targetId: target.id };
        }
      }
    }
  }

  update(dt) {
    if (this.state.winner || dt <= 0) return;
    dt = Math.min(dt, 0.05);
    this.state.time += dt;
    this.updateEconomy(dt);
    updateProduction(this.state, dt);
    this.applyFrostShields();
    this.updateBossSpawns();
    for (const entity of [...this.state.entities]) {
      this.normalize(entity);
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
        const unitDef = getDef(unit);
        if (!unitDef.harvester && !unitDef.structure && (unitDef.damage > 0 || unitDef.kamikaze)) unit.order = { type: 'attack', targetId: target.id };
      }
      return;
    }
    units.forEach((unit, index) => {
      if (getDef(unit).harvester) {
        unit.order = { type: 'move', x: point.x + (index % 3) * 0.8, y: point.y + Math.floor(index / 3) * 0.8 };
      } else if (!getDef(unit).structure) {
        unit.order = { type: 'move', x: clamp(point.x + ((index % 3) - 1) * 1.2, 0, MAP_SIZE), y: clamp(point.y + (Math.floor(index / 3) % 3 - 1) * 1.2, 0, MAP_SIZE) };
        if (unit.type === 'artillery') {
          if (unit.mode === 'siege') {
            unit.modePending = 'move';
            unit.modeSwitch = this.state.time + 1.5;
          } else {
            unit.mode = 'move';
            unit.modePending = null;
            unit.modeSwitch = 0;
          }
          unit.shots = 0;
        }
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
      crystals: this.developerMode ? '∞' : Math.floor(blue.crystals),
      energy: this.developerMode ? '∞' : Math.floor(blue.energy),
      developerMode: this.developerMode,
      level: blue.level,
      exp: Math.floor(blue.exp),
      expRequired: Math.floor(expRequired(blue.level)),
      units: this.state.entities.filter((entity) => entity.side === 'blue' && entity.kind === 'unit' && entity.hp > 0).length,
      beacon: blue.beacon
    };
  }
}

function titanTick(engine, titan, dt) {
  const factor = engine.attackFactor(titan);
  titan.multiTimer = (titan.multiTimer ?? 1.5) - dt * factor;
  titan.fireTimer = (titan.fireTimer ?? 12) - dt * factor;
  if (titan.multiTimer <= 0) {
    titan.multiTimer = 1.5;
    const targets = engine.state.entities
      .filter((entity) => entity.hp > 0 && entity.side !== titan.side && distance(titan, entity) <= 6)
      .sort((a, b) => distance(titan, a) - distance(titan, b))
      .slice(0, 3);
    for (const target of targets) engine.fire(titan, target, { damage: 35, type: 'bullet', basic: false });
  }
  if (titan.fireTimer <= 0) {
    titan.fireTimer = 12;
    const target = nearestEnemy(engine.state, titan, 12, true);
    if (target) engine.fire(titan, target, {
      damage: 380,
      buildingDamage: 180,
      type: 'bullet',
      speed: 18,
      pierce: true,
      range: 12,
      life: 1,
      basic: false
    });
  }
}
