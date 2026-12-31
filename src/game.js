import { Engine } from './engine.js';
import { BUILDABLE, BUILDINGS, CRYSTAL_TYPES, MAP_SIZE, TILE, UNITS } from './data.js';
import { canPlaceBuilding, crystalCenter, distance, getDef } from './logic.js';

const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

export class Game {
  constructor(canvas, { onUpdate = () => {} } = {}) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.ctx.imageSmoothingEnabled = false;
    this.onUpdate = onUpdate;
    this.engine = new Engine();
    this.keys = new Set();
    this.running = false;
    this.bindInput();
    this.reset(false);
  }

  reset(notify = true) {
    this.engine.reset();
    this.selected = new Set();
    this.drag = null;
    this.cameraDrag = null;
    this.buildType = null;
    this.notice = '';
    const base = this.engine.state.entities.find((entity) => entity.type === 'mainBase' && entity.side === 'blue');
    this.camera = { x: base.x - this.viewWidth() / 2, y: base.y - this.viewHeight() / 2 };
    this.clampCamera();
    this.selected.add(base.id);
    if (notify) this.onUpdate(this.snapshot());
  }

  viewWidth() {
    return this.canvas.width / TILE;
  }

  viewHeight() {
    return this.canvas.height / TILE;
  }

  clampCamera() {
    this.camera.x = clamp(this.camera.x, 0, MAP_SIZE - this.viewWidth());
    this.camera.y = clamp(this.camera.y, 0, MAP_SIZE - this.viewHeight());
  }

  start() {
    if (this.running) return;
    this.running = true;
    this.lastTime = performance.now();
    this.uiTimer = 0;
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

  update(dt) {
    let dx = 0;
    let dy = 0;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) dx -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) dx += 1;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) dy -= 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) dy += 1;
    if (dx || dy) {
      this.camera.x += dx * 20 * dt;
      this.camera.y += dy * 20 * dt;
      this.clampCamera();
    }
    this.engine.update(dt);
  }

  snapshot() {
    const selected = [...this.selected]
      .map((id) => this.engine.entityById(id))
      .filter(Boolean)
      .map((entity) => ({
        id: entity.id,
        type: entity.type,
        name: getDef(entity).name,
        kind: entity.kind,
        hp: Math.ceil(entity.hp),
        maxHp: entity.maxHp,
        queue: entity.queue?.map((item) => ({ type: item.type, remaining: item.remaining })) ?? []
      }));
    const building = selected.find((entity) => entity.kind === 'building');
    return {
      ...this.engine.snapshot(),
      selected,
      selectedBuilding: building ?? null,
      buildType: this.buildType,
      notice: this.notice
    };
  }

  bindInput() {
    this.canvas.addEventListener('mousedown', (event) => {
      const point = this.screenToWorld(event);
      if (event.button === 1) {
        event.preventDefault();
        this.cameraDrag = { x: event.clientX, y: event.clientY, cameraX: this.camera.x, cameraY: this.camera.y };
        return;
      }
      if (this.handleMinimapClick(event)) return;
      if (event.button === 0) {
        if (this.buildType) {
          this.placeAt(point);
          return;
        }
        this.drag = { start: point, current: point, additive: event.shiftKey };
      }
      if (event.button === 2) {
        event.preventDefault();
        this.buildType = null;
        const target = this.entityAt(point) ?? this.crystalAt(point);
        this.engine.command([...this.selected], point, target);
        this.onUpdate(this.snapshot());
      }
    });
    this.canvas.addEventListener('mousemove', (event) => {
      if (this.cameraDrag) {
        const rect = this.canvas.getBoundingClientRect();
        const scaleX = this.canvas.width / rect.width / TILE;
        const scaleY = this.canvas.height / rect.height / TILE;
        this.camera.x = this.cameraDrag.cameraX - (event.clientX - this.cameraDrag.x) * scaleX;
        this.camera.y = this.cameraDrag.cameraY - (event.clientY - this.cameraDrag.y) * scaleY;
        this.clampCamera();
      }
      if (this.drag) this.drag.current = this.screenToWorld(event);
      this.mouseWorld = this.screenToWorld(event);
    });
    window.addEventListener('mouseup', (event) => {
      if (event.button === 1) this.cameraDrag = null;
      if (event.button !== 0 || !this.drag) return;
      const { start, current, additive } = this.drag;
      this.drag = null;
      if (distance(start, current) < 0.3) this.selectAt(start, additive);
      else this.selectBox(start, current, additive);
    });
    this.canvas.addEventListener('contextmenu', (event) => event.preventDefault());
    window.addEventListener('keydown', (event) => {
      if (['SELECT', 'INPUT', 'TEXTAREA'].includes(event.target.tagName)) return;
      this.keys.add(event.code);
      if (event.code === 'Escape') {
        this.buildType = null;
        this.selected.clear();
        this.onUpdate(this.snapshot());
      }
      if (event.code === 'KeyB') this.toggleSelectedAbility('burrow');
      if (event.code === 'KeyF') this.toggleSelectedAbility('artillery');
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(event.code)) event.preventDefault();
    });
    window.addEventListener('keyup', (event) => this.keys.delete(event.code));
  }

  screenToWorld(event) {
    const rect = this.canvas.getBoundingClientRect();
    return {
      x: this.camera.x + ((event.clientX - rect.left) / rect.width) * this.viewWidth(),
      y: this.camera.y + ((event.clientY - rect.top) / rect.height) * this.viewHeight()
    };
  }

  entityAt(point) {
    return [...this.engine.state.entities].reverse().find((entity) =>
      entity.hp > 0 && distance(point, entity) <= Math.max(0.6, getDef(entity).radius ?? entity.radius ?? 0.5)
    ) ?? null;
  }

  crystalAt(point) {
    return this.engine.state.crystals.find((crystal) =>
      crystal.amount > 0 && point.x >= crystal.x && point.x <= crystal.x + crystal.w && point.y >= crystal.y && point.y <= crystal.y + crystal.h
    ) ?? null;
  }

  selectAt(point, additive) {
    if (!additive) this.selected.clear();
    const entity = this.entityAt(point);
    if (entity?.side === 'blue') this.selected.add(entity.id);
    this.onUpdate(this.snapshot());
  }

  selectBox(start, end, additive) {
    if (!additive) this.selected.clear();
    const minX = Math.min(start.x, end.x);
    const maxX = Math.max(start.x, end.x);
    const minY = Math.min(start.y, end.y);
    const maxY = Math.max(start.y, end.y);
    for (const entity of this.engine.state.entities) {
      if (entity.side === 'blue' && entity.kind === 'unit' && entity.hp > 0 && entity.x >= minX && entity.x <= maxX && entity.y >= minY && entity.y <= maxY) {
        this.selected.add(entity.id);
      }
    }
    this.onUpdate(this.snapshot());
  }

  setBuildType(type) {
    this.buildType = this.buildType === type ? null : type;
    this.notice = '';
    this.onUpdate(this.snapshot());
  }

  placeAt(point) {
    if (!this.buildType) return;
    const result = this.engine.place(this.buildType, point.x, point.y);
    this.notice = result.ok ? '' : result.reason;
    if (result.ok) this.buildType = null;
    this.onUpdate(this.snapshot());
  }

  trainSelected(type) {
    const building = [...this.selected].map((id) => this.engine.entityById(id)).find((entity) => entity?.kind === 'building');
    if (!building) {
      this.notice = 'select-building';
      this.onUpdate(this.snapshot());
      return;
    }
    const result = this.engine.train(building.id, type);
    this.notice = result.ok ? '' : result.reason;
    this.onUpdate(this.snapshot());
  }

  toggleSelectedAbility(type) {
    for (const id of this.selected) {
      const entity = this.engine.entityById(id);
      if (!entity) continue;
      if (type === 'burrow') this.engine.toggleBurrow(entity);
      if (type === 'artillery') this.engine.toggleArtillery(entity);
    }
    this.onUpdate(this.snapshot());
  }

  minimapRect() {
    const size = 144;
    return { x: this.canvas.width - size - 8, y: this.canvas.height - size - 8, size };
  }

  handleMinimapClick(event) {
    const rect = this.canvas.getBoundingClientRect();
    const x = ((event.clientX - rect.left) / rect.width) * this.canvas.width;
    const y = ((event.clientY - rect.top) / rect.height) * this.canvas.height;
    const map = this.minimapRect();
    if (x < map.x || y < map.y || x > map.x + map.size || y > map.y + map.size) return false;
    const worldX = ((x - map.x) / map.size) * MAP_SIZE;
    const worldY = ((y - map.y) / map.size) * MAP_SIZE;
    this.camera.x = worldX - this.viewWidth() / 2;
    this.camera.y = worldY - this.viewHeight() / 2;
    this.clampCamera();
    return true;
  }

  worldRect(x, y, w, h, color) {
    this.ctx.fillStyle = color;
    this.ctx.fillRect(Math.round((x - this.camera.x) * TILE), Math.round((y - this.camera.y) * TILE), Math.ceil(w * TILE), Math.ceil(h * TILE));
  }

  drawGrass() {
    const startX = Math.floor(this.camera.x);
    const startY = Math.floor(this.camera.y);
    const endX = Math.ceil(this.camera.x + this.viewWidth());
    const endY = Math.ceil(this.camera.y + this.viewHeight());
    for (let y = startY; y < endY; y += 1) {
      for (let x = startX; x < endX; x += 1) {
        const variant = (x * 13 + y * 7) % 5;
        const color = ['#4c7a45', '#527f49', '#477343', '#568450', '#4a7845'][variant];
        this.worldRect(x, y, 1, 1, color);
        if ((x * 3 + y * 5) % 7 === 0) this.worldRect(x + 0.25, y + 0.65, 0.12, 0.25, '#6b9b58');
      }
    }
  }

  drawCrystals() {
    for (const crystal of this.engine.state.crystals) {
      if (crystal.amount <= 0) continue;
      if (crystal.x + crystal.w < this.camera.x || crystal.x > this.camera.x + this.viewWidth() || crystal.y + crystal.h < this.camera.y || crystal.y > this.camera.y + this.viewHeight()) continue;
      const def = CRYSTAL_TYPES[crystal.type];
      this.worldRect(crystal.x - 0.08, crystal.y - 0.08, crystal.w + 0.16, crystal.h + 0.16, def.dark);
      this.worldRect(crystal.x, crystal.y, crystal.w, crystal.h, def.color);
      this.worldRect(crystal.x + 0.25, crystal.y + 0.2, Math.max(0.25, crystal.w - 0.5), 0.25, def.light);
      if (crystal.type === 'gold') this.worldRect(crystal.x + crystal.w * 0.45, crystal.y, 0.25, crystal.h, def.light);
    }
  }

  drawHealthBar(entity) {
    const def = getDef(entity);
    const width = Math.max(0.8, (def.size ?? def.radius * 2 ?? 1));
    const x = entity.x - width / 2;
    const y = entity.y - (def.size ? def.size / 2 : def.radius ?? 0.5) - 0.45;
    this.worldRect(x - 0.05, y - 0.05, width + 0.1, 0.18, '#0b0e14');
    this.worldRect(x, y, width * (entity.hp / entity.maxHp), 0.1, entity.side === 'red' ? '#ff6b6b' : entity.side === 'blue' ? '#4dabf7' : '#ffd166');
    if (entity.armor > 0) this.worldRect(x, y - 0.18, width * (entity.armor / Math.max(1, entity.maxArmor)), 0.08, '#b197fc');
  }

  drawBuilding(entity) {
    const def = getDef(entity);
    const colors = entity.side === 'blue' ? { main: '#4dabf7', dark: '#1864ab', light: '#a5d8ff' } : entity.side === 'red' ? { main: '#ff6b6b', dark: '#c92a2a', light: '#ffc9c9' } : { main: '#ffd166', dark: '#9c6644', light: '#fff3bf' };
    const half = def.size / 2;
    this.worldRect(entity.x - half - 0.12, entity.y - half - 0.12, def.size + 0.24, def.size + 0.24, '#0b0e14');
    this.worldRect(entity.x - half, entity.y - half, def.size, def.size, colors.dark);
    this.worldRect(entity.x - half + 0.35, entity.y - half + 0.35, def.size - 0.7, def.size - 0.7, colors.main);
    if (entity.type === 'mainBase') {
      this.worldRect(entity.x - 1.5, entity.y - 1.5, 3, 3, colors.light);
      this.worldRect(entity.x - 0.6, entity.y - 0.6, 1.2, 1.2, colors.dark);
      for (let i = -2; i <= 2; i += 1) {
        this.worldRect(entity.x + i - 0.2, entity.y - half - 0.45, 0.4, 0.45, colors.light);
      }
    } else if (def.category === 'generator') {
      this.worldRect(entity.x - 0.45, entity.y - 0.45, 0.9, 0.9, '#fff3bf');
      this.worldRect(entity.x - 0.2, entity.y - 0.2, 0.4, 0.4, '#ffd166');
    } else if (def.category === 'tower' || entity.type === 'outpost') {
      this.worldRect(entity.x - 0.25, entity.y - 0.25, 0.5, 0.5, colors.light);
      this.worldRect(entity.x - 0.1, entity.y - half - 0.6, 0.2, 0.6, colors.dark);
    } else {
      this.worldRect(entity.x - 0.7, entity.y - 0.7, 1.4, 1.4, colors.light);
      this.worldRect(entity.x - 0.35, entity.y - 0.35, 0.7, 0.7, colors.dark);
    }
    if (entity.queue?.length) {
      this.worldRect(entity.x - half, entity.y + half + 0.2, def.size * (1 - entity.queue[0].remaining / entity.queue[0].total), 0.18, '#ffd166');
    }
    this.drawHealthBar(entity);
  }

  drawUnit(entity) {
    const def = getDef(entity);
    const isBoss = entity.kind === 'boss';
    const color = entity.type === 'warMech'
      ? entity.phase === 1 ? '#adb5bd' : entity.phase === 2 ? '#ff6b6b' : '#69db7c'
      : entity.side === 'blue' ? '#4dabf7' : entity.side === 'red' ? '#ff6b6b' : entity.type === 'frostling' ? '#a5d8ff' : '#ffd166';
    const dark = entity.side === 'blue' ? '#1864ab' : entity.side === 'red' ? '#c92a2a' : '#9c6644';
    const r = Math.max(0.22, def.radius ?? 0.35);
    const alpha = entity.burrowed && !entity.revealed ? 0.35 : 1;
    this.ctx.globalAlpha = alpha;
    if (entity.type.startsWith('harvester')) {
      this.worldRect(entity.x - r - 0.15, entity.y - r, r * 2 + 0.3, r * 2, '#0b0e14');
      this.worldRect(entity.x - r, entity.y - r + 0.1, r * 2, r * 2 - 0.2, color);
      this.worldRect(entity.x - r * 0.6, entity.y - r * 0.6, r * 1.2, r * 0.7, entity.cargo > 0 ? '#ffd166' : dark);
    } else if (def.structure) {
      this.worldRect(entity.x - r, entity.y - r, r * 2, r * 2, '#a5d8ff');
      this.worldRect(entity.x - r * 0.5, entity.y - r, r, r * 2, '#e7f5ff');
    } else {
      this.worldRect(entity.x - r - 0.08, entity.y - r - 0.08, r * 2 + 0.16, r * 2 + 0.16, '#0b0e14');
      this.worldRect(entity.x - r, entity.y - r, r * 2, r * 2, dark);
      this.worldRect(entity.x - r * 0.65, entity.y - r * 0.65, r * 1.3, r * 1.3, color);
      if (entity.type === 'combatAngel') {
        this.worldRect(entity.x - r * 1.8, entity.y - r * 0.4, r * 0.8, r * 0.8, '#fff3bf');
        this.worldRect(entity.x + r, entity.y - r * 0.4, r * 0.8, r * 0.8, '#fff3bf');
      }
      if (isBoss) {
        this.worldRect(entity.x - r * 0.8, entity.y - r * 1.5, r * 0.45, r * 0.6, color);
        this.worldRect(entity.x + r * 0.35, entity.y - r * 1.5, r * 0.45, r * 0.6, color);
      }
    }
    this.ctx.globalAlpha = 1;
    if (this.selected.has(entity.id)) {
      this.ctx.strokeStyle = '#fff';
      this.ctx.lineWidth = 1;
      const size = (r + 0.25) * TILE;
      this.ctx.strokeRect(Math.round((entity.x - this.camera.x) * TILE - size / 2), Math.round((entity.y - this.camera.y) * TILE - size / 2), Math.round(size), Math.round(size));
    }
    if (entity.hp < entity.maxHp || this.selected.has(entity.id) || isBoss) this.drawHealthBar(entity);
  }

  drawEffects() {
    for (const projectile of this.engine.state.projectiles) {
      this.worldRect(projectile.x - 0.12, projectile.y - 0.12, 0.24, 0.24, projectile.type === 'spore' ? '#94d82d' : projectile.type === 'explosive' ? '#ff922b' : '#fff3bf');
    }
    for (const effect of this.engine.state.effects) {
      const alpha = Math.max(0, effect.life / effect.maxLife);
      this.ctx.globalAlpha = alpha;
      if (effect.type === 'explosion' || effect.type === 'pulse' || effect.type === 'telegraph') {
        this.ctx.strokeStyle = effect.color ?? '#ffd166';
        this.ctx.lineWidth = 2;
        const radius = (effect.radius ?? 1) * TILE * (effect.type === 'explosion' ? 1.2 - alpha * 0.2 : 1);
        this.ctx.beginPath();
        this.ctx.arc(
          (effect.x - this.camera.x) * TILE,
          (effect.y - this.camera.y) * TILE,
          radius,
          0,
          Math.PI * 2
        );
        this.ctx.stroke();
      } else if (effect.type === 'text') {
        this.ctx.fillStyle = effect.color ?? '#fff';
        this.ctx.font = '10px monospace';
        this.ctx.fillText(effect.text ?? '', (effect.x - this.camera.x) * TILE, (effect.y - this.camera.y) * TILE);
      } else {
        this.worldRect(effect.x - 0.15, effect.y - 0.15, 0.3, 0.3, effect.color ?? '#fff');
      }
      this.ctx.globalAlpha = 1;
    }
  }

  drawPlacement() {
    if (!this.buildType || !this.mouseWorld) return;
    const def = BUILDINGS[this.buildType];
    const check = canPlaceBuilding(this.engine.state, 'blue', this.buildType, this.mouseWorld.x, this.mouseWorld.y);
    this.ctx.globalAlpha = 0.45;
    this.worldRect(this.mouseWorld.x - def.size / 2, this.mouseWorld.y - def.size / 2, def.size, def.size, check.ok ? '#69db7c' : '#ff6b6b');
    this.ctx.globalAlpha = 1;
  }

  drawMinimap() {
    const map = this.minimapRect();
    const ctx = this.ctx;
    ctx.fillStyle = '#0b0e14';
    ctx.fillRect(map.x - 2, map.y - 2, map.size + 4, map.size + 4);
    ctx.fillStyle = '#4c7a45';
    ctx.fillRect(map.x, map.y, map.size, map.size);
    const scale = map.size / MAP_SIZE;
    for (const crystal of this.engine.state.crystals) {
      if (crystal.amount <= 0) continue;
      ctx.fillStyle = CRYSTAL_TYPES[crystal.type].color;
      ctx.fillRect(map.x + crystal.x * scale, map.y + crystal.y * scale, Math.max(1, crystal.w * scale), Math.max(1, crystal.h * scale));
    }
    for (const entity of this.engine.state.entities) {
      if (entity.hp <= 0) continue;
      ctx.fillStyle = entity.side === 'blue' ? '#4dabf7' : entity.side === 'red' ? '#ff6b6b' : '#ffd166';
      const size = entity.kind === 'building' || entity.kind === 'boss' ? 3 : 2;
      ctx.fillRect(map.x + entity.x * scale - size / 2, map.y + entity.y * scale - size / 2, size, size);
    }
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = 1;
    ctx.strokeRect(map.x + this.camera.x * scale, map.y + this.camera.y * scale, this.viewWidth() * scale, this.viewHeight() * scale);
  }

  render() {
    this.drawGrass();
    this.drawCrystals();
    for (const entity of this.engine.state.entities) {
      if (entity.kind === 'building') this.drawBuilding(entity);
      else this.drawUnit(entity);
    }
    this.drawEffects();
    this.drawPlacement();
    this.drawMinimap();
  }
}
