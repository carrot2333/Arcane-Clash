import {
  HEIGHT,
  UNIT_TYPES,
  WIDTH,
  attackIfReady,
  canTrain,
  createInitialState,
  distance,
  getWinner,
  moveToward,
  trainUnit,
  unitCount
} from './logic.js';

const SIDE_COLORS = {
  blue: { main: '#4dabf7', dark: '#1864ab', light: '#a5d8ff' },
  red: { main: '#ff6b6b', dark: '#c92a2a', light: '#ffc9c9' }
};

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function radiusOf(target) {
  return target.kind === 'base' ? target.radius : UNIT_TYPES[target.type].radius;
}

export class Game {
  constructor(canvas, { onUpdate = () => {} } = {}) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.ctx.imageSmoothingEnabled = false;
    this.onUpdate = onUpdate;
    this.running = false;
    this.lastTime = 0;
    this.bindInput();
    this.reset();
  }

  reset() {
    this.state = createInitialState();
    this.selected = new Set();
    this.drag = null;
    this.winner = null;
    this.aiTimer = 2;
    this.uiTimer = 0;
  }

  restart() {
    this.reset();
    this.onUpdate(this.snapshot());
  }

  snapshot() {
    return {
      winner: this.winner,
      resources: Math.floor(this.state.sides.blue.resources),
      units: unitCount(this.state, 'blue'),
      selected: this.selected.size,
      canInfantry: canTrain(this.state, 'blue', 'infantry'),
      canTank: canTrain(this.state, 'blue', 'tank')
    };
  }

  train(side, type) {
    const unit = trainUnit(this.state, side, type);
    if (unit) this.onUpdate(this.snapshot());
    return Boolean(unit);
  }

  start() {
    if (this.running) return;
    this.running = true;
    this.lastTime = performance.now();
    const frame = (now) => {
      const dt = Math.min((now - this.lastTime) / 1000, 0.05);
      this.lastTime = now;
      this.update(dt);
      this.render();
      this.uiTimer += dt;
      if (this.uiTimer >= 0.2) {
        this.uiTimer = 0;
        this.onUpdate(this.snapshot());
      }
      requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
  }

  bindInput() {
    const position = (event) => {
      const rect = this.canvas.getBoundingClientRect();
      return {
        x: ((event.clientX - rect.left) * this.canvas.width) / rect.width,
        y: ((event.clientY - rect.top) * this.canvas.height) / rect.height
      };
    };

    this.canvas.addEventListener('mousedown', (event) => {
      const point = position(event);
      if (event.button === 0) {
        this.drag = { start: point, current: point, additive: event.shiftKey };
      }
      if (event.button === 2) {
        event.preventDefault();
        this.command(point);
      }
    });

    this.canvas.addEventListener('mousemove', (event) => {
      if (this.drag) this.drag.current = position(event);
    });

    window.addEventListener('mouseup', (event) => {
      if (event.button !== 0 || !this.drag) return;
      const { start, current, additive } = this.drag;
      this.drag = null;
      if (distance(start, current) < 5) this.selectAt(start, additive);
      else this.selectBox(start, current, additive);
    });

    this.canvas.addEventListener('contextmenu', (event) => event.preventDefault());
  }

  unitAt(point, side) {
    let best = null;
    let bestDistance = Infinity;
    for (const unit of this.state.units) {
      if (unit.side !== side || unit.hp <= 0) continue;
      const d = distance(point, unit);
      if (d <= UNIT_TYPES[unit.type].radius + 4 && d < bestDistance) {
        best = unit;
        bestDistance = d;
      }
    }
    return best;
  }

  targetAt(point) {
    const candidates = this.state.units.filter((unit) => unit.side === 'red' && unit.hp > 0);
    candidates.push(this.state.sides.red.base);
    let best = null;
    let bestDistance = Infinity;
    for (const target of candidates) {
      if (target.hp <= 0) continue;
      const d = distance(point, target);
      if (d <= radiusOf(target) + 5 && d < bestDistance) {
        best = target;
        bestDistance = d;
      }
    }
    return best;
  }

  selectAt(point, additive) {
    if (!additive) this.selected.clear();
    const unit = this.unitAt(point, 'blue');
    if (unit) this.selected.add(unit.id);
    this.onUpdate(this.snapshot());
  }

  selectBox(start, end, additive) {
    if (!additive) this.selected.clear();
    const minX = Math.min(start.x, end.x);
    const maxX = Math.max(start.x, end.x);
    const minY = Math.min(start.y, end.y);
    const maxY = Math.max(start.y, end.y);
    for (const unit of this.state.units) {
      if (
        unit.side === 'blue' &&
        unit.hp > 0 &&
        unit.x >= minX &&
        unit.x <= maxX &&
        unit.y >= minY &&
        unit.y <= maxY
      ) {
        this.selected.add(unit.id);
      }
    }
    this.onUpdate(this.snapshot());
  }

  command(point) {
    const units = this.state.units.filter(
      (unit) => unit.side === 'blue' && unit.hp > 0 && this.selected.has(unit.id)
    );
    if (units.length === 0) return;
    const target = this.targetAt(point);
    if (target) {
      for (const unit of units) unit.order = { type: 'attack', targetId: target.id };
      return;
    }
    units.forEach((unit, index) => {
      const offsetX = ((index % 3) - 1) * 10;
      const offsetY = (Math.floor(index / 3) % 3 - 1) * 10;
      unit.order = {
        type: 'move',
        x: clamp(point.x + offsetX, 8, WIDTH - 8),
        y: clamp(point.y + offsetY, 8, HEIGHT - 8)
      };
    });
  }

  findTargetById(id) {
    for (const side of ['blue', 'red']) {
      const base = this.state.sides[side].base;
      if (base.id === id) return base;
    }
    return this.state.units.find((unit) => unit.id === id && unit.hp > 0) ?? null;
  }

  nearestEnemy(unit) {
    const enemySide = unit.side === 'blue' ? 'red' : 'blue';
    const candidates = this.state.units.filter(
      (candidate) => candidate.side === enemySide && candidate.hp > 0
    );
    candidates.push(this.state.sides[enemySide].base);
    let best = null;
    let bestDistance = Infinity;
    for (const candidate of candidates) {
      const d = distance(unit, candidate);
      if (d < bestDistance) {
        best = candidate;
        bestDistance = d;
      }
    }
    return best;
  }

  runAI() {
    const type = canTrain(this.state, 'red', 'tank') && Math.random() < 0.35 ? 'tank' : 'infantry';
    if (canTrain(this.state, 'red', type)) trainUnit(this.state, 'red', type);
    const idle = this.state.units.filter(
      (unit) => unit.side === 'red' && unit.hp > 0 && !unit.order
    );
    if (idle.length > 0 && Math.random() < 0.7) {
      for (const unit of idle) {
        const target = this.nearestEnemy(unit);
        if (target) unit.order = { type: 'attack', targetId: target.id };
      }
    }
  }

  updateUnit(unit, dt) {
    const def = UNIT_TYPES[unit.type];
    if (unit.order?.type === 'attack') {
      const target = this.findTargetById(unit.order.targetId);
      if (!target || target.hp <= 0) {
        unit.order = null;
        return;
      }
      const stopDistance = def.range + radiusOf(target);
      if (distance(unit, target) <= stopDistance) attackIfReady(unit, target);
      else moveToward(unit, target, dt, stopDistance);
      return;
    }
    if (unit.order?.type === 'move') {
      if (moveToward(unit, unit.order, dt)) unit.order = null;
      return;
    }
    const enemy = this.nearestEnemy(unit);
    if (!enemy) return;
    const d = distance(unit, enemy);
    const stopDistance = def.range + radiusOf(enemy);
    if (d <= 90) {
      if (d <= stopDistance) attackIfReady(unit, enemy);
      else moveToward(unit, enemy, dt, stopDistance);
    }
  }

  update(dt) {
    if (this.winner) return;
    for (const side of ['blue', 'red']) {
      const state = this.state.sides[side];
      state.resources = Math.min(9999, state.resources + 5 * dt);
    }
    for (const unit of this.state.units) {
      unit.cooldown = Math.max(0, unit.cooldown - dt);
    }
    this.aiTimer -= dt;
    if (this.aiTimer <= 0) {
      this.aiTimer = 2.5;
      this.runAI();
    }
    for (const unit of [...this.state.units]) {
      if (unit.hp > 0) this.updateUnit(unit, dt);
    }
    this.state.units = this.state.units.filter((unit) => unit.hp > 0);
    for (const id of [...this.selected]) {
      if (!this.state.units.some((unit) => unit.id === id)) this.selected.delete(id);
    }
    const winner = getWinner(this.state);
    if (winner) {
      this.winner = winner;
      this.selected.clear();
      this.onUpdate(this.snapshot());
    }
  }

  drawBackground() {
    const ctx = this.ctx;
    for (let y = 0; y < HEIGHT; y += 16) {
      for (let x = 0; x < WIDTH; x += 16) {
        ctx.fillStyle = (x / 16 + y / 16) % 2 === 0 ? '#2b3a42' : '#304149';
        ctx.fillRect(x, y, 16, 16);
      }
    }
    ctx.fillStyle = '#3b4a52';
    for (let i = 0; i < 40; i += 1) {
      ctx.fillRect((i * 73) % WIDTH, (i * 37) % HEIGHT, 2, 2);
    }
  }

  drawHealthBar(x, y, width, hp, maxHp, color) {
    const ctx = this.ctx;
    ctx.fillStyle = '#0b0e14';
    ctx.fillRect(x - 1, y - 1, width + 2, 6);
    ctx.fillStyle = '#ff6b6b';
    ctx.fillRect(x, y, width, 4);
    ctx.fillStyle = color;
    ctx.fillRect(x, y, Math.max(0, Math.round((width * hp) / maxHp)), 4);
  }

  drawBase(base) {
    const ctx = this.ctx;
    const colors = SIDE_COLORS[base.side];
    const x = Math.round(base.x);
    const y = Math.round(base.y);
    ctx.fillStyle = '#0b0e14';
    ctx.fillRect(x - 20, y - 16, 40, 32);
    ctx.fillStyle = colors.main;
    ctx.fillRect(x - 17, y - 13, 34, 26);
    ctx.fillStyle = colors.dark;
    ctx.fillRect(x - 12, y - 8, 24, 16);
    ctx.fillStyle = colors.light;
    ctx.fillRect(x - 3, y - 3, 6, 6);
    for (let i = -16; i <= 16; i += 8) {
      ctx.fillStyle = colors.main;
      ctx.fillRect(x + i, y - 19, 4, 5);
    }
    this.drawHealthBar(x - 18, y - 25, 36, base.hp, base.maxHp, colors.main);
  }

  drawUnit(unit) {
    const ctx = this.ctx;
    const def = UNIT_TYPES[unit.type];
    const colors = SIDE_COLORS[unit.side];
    const x = Math.round(unit.x);
    const y = Math.round(unit.y);
    if (unit.type === 'infantry') {
      ctx.fillStyle = '#0b0e14';
      ctx.fillRect(x - 4, y - 4, 8, 8);
      ctx.fillStyle = colors.main;
      ctx.fillRect(x - 3, y - 3, 6, 6);
      ctx.fillStyle = colors.light;
      ctx.fillRect(x - 1, y - 5, 2, 2);
    } else {
      ctx.fillStyle = '#0b0e14';
      ctx.fillRect(x - 7, y - 6, 14, 12);
      ctx.fillStyle = colors.dark;
      ctx.fillRect(x - 6, y - 5, 12, 10);
      ctx.fillStyle = colors.main;
      ctx.fillRect(x - 4, y - 3, 8, 6);
      ctx.fillStyle = '#0b0e14';
      ctx.fillRect(x - 6, y - 5, 12, 2);
      ctx.fillRect(x - 6, y + 3, 12, 2);
    }
    if (this.selected.has(unit.id)) {
      ctx.strokeStyle = '#fff';
      ctx.lineWidth = 1;
      const size = (def.radius + 3) * 2;
      ctx.strokeRect(x - def.radius - 3, y - def.radius - 3, size, size);
    }
    if (unit.hp < unit.maxHp) {
      this.drawHealthBar(x - 6, y - def.radius - 7, 12, unit.hp, unit.maxHp, colors.main);
    }
  }

  render() {
    this.drawBackground();
    this.drawBase(this.state.sides.blue.base);
    this.drawBase(this.state.sides.red.base);
    for (const unit of this.state.units) this.drawUnit(unit);
    if (this.drag) {
      const { start, current } = this.drag;
      this.ctx.strokeStyle = '#fff';
      this.ctx.lineWidth = 1;
      this.ctx.strokeRect(
        Math.min(start.x, current.x),
        Math.min(start.y, current.y),
        Math.abs(current.x - start.x),
        Math.abs(current.y - start.y)
      );
    }
    if (this.winner) {
      this.ctx.fillStyle = 'rgba(0, 0, 0, 0.25)';
      this.ctx.fillRect(0, 0, WIDTH, HEIGHT);
    }
  }
}
