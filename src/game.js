import { Engine } from './engine.js';
import { BUILDABLE, BUILDINGS, CRYSTAL_TYPES, MAP_SIZE, TILE, UNITS } from './data.js';
import { canPlaceBuilding, crystalCenter, distance, getDef } from './logic.js';
import { drawBuildingSprite, drawCrystalSprite, drawUnitSprite } from './sprites.js';
import { localizedName } from './names.js';

const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

export class Game {
  constructor(canvas, { onUpdate = () => {} } = {}) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.ctx.imageSmoothingEnabled = false;
    this.onUpdate = onUpdate;
    this.engine = new Engine();
    this.language = 'en';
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
    this.canvas.classList?.remove('dragging');
    this.mouseWorld = null;
    this.buildType = null;
    this.notice = '';
    this.commandBuffer = '';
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

  setLanguage(language) {
    this.language = language;
  }

  snapshot() {
    const selected = [...this.selected]
      .map((id) => this.engine.entityById(id))
      .filter(Boolean)
      .map((entity) => ({
        id: entity.id,
        type: entity.type,
        name: localizedName(entity.type, this.language, getDef(entity).name),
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
        this.cameraDrag = {
          x: event.clientX, y: event.clientY, cameraX: this.camera.x, cameraY: this.camera.y,
          start: point, additive: false, moved: false, selectBox: false
        };
        this.canvas.classList?.add('dragging');
        return;
      }
      if (this.handleMinimapClick(event)) return;
      if (event.button === 0) {
        if (this.buildType) {
          this.placeAt(point);
          return;
        }
        event.preventDefault();
        this.cameraDrag = {
          x: event.clientX, y: event.clientY, cameraX: this.camera.x, cameraY: this.camera.y,
          start: point, additive: event.shiftKey, moved: false, selectBox: event.shiftKey
        };
        this.canvas.classList?.add('dragging');
        if (event.shiftKey) this.drag = { start: point, current: point, additive: true };
        return;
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
      const drag = this.cameraDrag;
      if (drag) {
        if (Math.hypot(event.clientX - drag.x, event.clientY - drag.y) > 3) drag.moved = true;
        if (drag.selectBox) {
          if (this.drag) this.drag.current = this.screenToWorld(event);
        } else if (drag.moved) {
          const rect = this.canvas.getBoundingClientRect();
          const scaleX = this.canvas.width / rect.width / TILE;
          const scaleY = this.canvas.height / rect.height / TILE;
          this.camera.x = drag.cameraX - (event.clientX - drag.x) * scaleX;
          this.camera.y = drag.cameraY - (event.clientY - drag.y) * scaleY;
          this.clampCamera();
        }
      } else if (this.drag) {
        this.drag.current = this.screenToWorld(event);
      }
      this.mouseWorld = this.screenToWorld(event);
    });
    window.addEventListener('mouseup', (event) => {
      if (event.button !== 0 && event.button !== 1) return;
      const drag = this.cameraDrag;
      this.cameraDrag = null;
      this.canvas.classList?.remove('dragging');
      if (event.button === 1 || !drag) return;
      if (drag.selectBox && this.drag) {
        const selection = this.drag;
        this.drag = null;
        const current = this.screenToWorld(event);
        if (distance(selection.start, current) < 0.3) this.selectAt(selection.start, true);
        else this.selectBox(selection.start, current, true);
      } else if (!drag.moved) {
        this.selectAt(drag.start, drag.additive);
      }
    });
    this.canvas.addEventListener('contextmenu', (event) => event.preventDefault());
    window.addEventListener('keydown', (event) => {
      if (['SELECT', 'INPUT', 'TEXTAREA', 'BUTTON'].includes(event.target.tagName)) return;
      const key = typeof event.key === 'string' && event.key.length === 1 ? event.key.toLowerCase() : event.key;
      if (this.commandBuffer) {
        this.commandBuffer += key;
        if (this.commandBuffer === '!dev') {
          this.commandBuffer = '';
          this.engine.toggleDeveloperMode();
          this.onUpdate(this.snapshot());
        } else if (!'!dev'.startsWith(this.commandBuffer)) {
          this.commandBuffer = '';
        }
        event.preventDefault();
        return;
      }
      if (key === '!') {
        this.commandBuffer = '!';
        event.preventDefault();
        return;
      }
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
    return [...this.engine.state.entities].reverse().find((entity) => {
      if (entity.hp <= 0) return false;
      const def = getDef(entity);
      if (entity.kind === 'building') {
        const halfW = (entity.w ?? def.size ?? 1) / 2;
        const halfH = (entity.h ?? def.size ?? 1) / 2;
        return point.x >= entity.x - halfW && point.x <= entity.x + halfW &&
          point.y >= entity.y - halfH && point.y <= entity.y + halfH;
      }
      return distance(point, entity) <= Math.max(0.6, entity.radius ?? def?.radius ?? 0.5);
    }) ?? null;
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

  worldPolygon(points, color) {
    if (!points.length) return;
    if (typeof this.ctx.beginPath !== 'function' || typeof this.ctx.moveTo !== 'function' || typeof this.ctx.lineTo !== 'function' || typeof this.ctx.closePath !== 'function' || typeof this.ctx.fill !== 'function') {
      const xs = points.map((point) => point[0]);
      const ys = points.map((point) => point[1]);
      const left = Math.min(...xs);
      const top = Math.min(...ys);
      this.worldRect(left, top, Math.max(...xs) - left, Math.max(...ys) - top, color);
      return;
    }
    this.ctx.fillStyle = color;
    this.ctx.beginPath();
    this.ctx.moveTo((points[0][0] - this.camera.x) * TILE, (points[0][1] - this.camera.y) * TILE);
    for (const point of points.slice(1)) this.ctx.lineTo((point[0] - this.camera.x) * TILE, (point[1] - this.camera.y) * TILE);
    this.ctx.closePath();
    this.ctx.fill();
  }

  worldCircle(x, y, radius, color) {
    if (typeof this.ctx.beginPath !== 'function' || typeof this.ctx.arc !== 'function' || typeof this.ctx.fill !== 'function') {
      this.worldRect(x - radius, y - radius, radius * 2, radius * 2, color);
      return;
    }
    this.ctx.fillStyle = color;
    this.ctx.beginPath();
    this.ctx.arc((x - this.camera.x) * TILE, (y - this.camera.y) * TILE, radius * TILE, 0, Math.PI * 2);
    this.ctx.fill();
  }

  worldLine(x1, y1, x2, y2, color, width = 0.07) {
    if (typeof this.ctx.beginPath !== 'function' || typeof this.ctx.moveTo !== 'function' || typeof this.ctx.lineTo !== 'function' || typeof this.ctx.stroke !== 'function') {
      this.worldRect(Math.min(x1, x2), Math.min(y1, y2), Math.max(0.05, Math.abs(x2 - x1)), Math.max(0.05, Math.abs(y2 - y1)), color);
      return;
    }
    this.ctx.strokeStyle = color;
    this.ctx.lineWidth = Math.max(1, width * TILE);
    this.ctx.beginPath();
    this.ctx.moveTo((x1 - this.camera.x) * TILE, (y1 - this.camera.y) * TILE);
    this.ctx.lineTo((x2 - this.camera.x) * TILE, (y2 - this.camera.y) * TILE);
    this.ctx.stroke();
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
      drawCrystalSprite(this, crystal, CRYSTAL_TYPES[crystal.type]);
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
    drawBuildingSprite(this, entity, def);
    if (this.selected.has(entity.id)) {
      this.ctx.strokeStyle = '#ffd166';
      this.ctx.lineWidth = 2;
      const size = (def.size + 0.24) * TILE;
      this.ctx.strokeRect(
        Math.round((entity.x - this.camera.x) * TILE - size / 2),
        Math.round((entity.y - this.camera.y) * TILE - size / 2),
        Math.round(size),
        Math.round(size)
      );
    }
    const half = def.size / 2;
    if (entity.queue?.length) {
      this.worldRect(entity.x - half, entity.y + half + 0.2, def.size * (1 - entity.queue[0].remaining / entity.queue[0].total), 0.18, '#ffd166');
    }
    this.drawHealthBar(entity);
  }

  drawUnit(entity) {
    const def = getDef(entity);
    const isBoss = entity.kind === 'boss';
    drawUnitSprite(this, entity, def);
    const r = Math.max(0.22, def.radius ?? 0.35);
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
      const x = map.x + crystal.x * scale;
      const y = map.y + crystal.y * scale;
      const w = Math.max(2, crystal.w * scale);
      const h = Math.max(2, crystal.h * scale);
      ctx.fillStyle = CRYSTAL_TYPES[crystal.type].color;
      if (typeof ctx.beginPath === 'function' && typeof ctx.moveTo === 'function' && typeof ctx.lineTo === 'function' && typeof ctx.closePath === 'function' && typeof ctx.fill === 'function') {
        ctx.beginPath();
        ctx.moveTo(x + w / 2, y);
        ctx.lineTo(x + w, y + h / 2);
        ctx.lineTo(x + w / 2, y + h);
        ctx.lineTo(x, y + h / 2);
        ctx.closePath();
        ctx.fill();
      } else {
        ctx.fillRect(x, y, w, h);
      }
    }
    for (const entity of this.engine.state.entities) {
      if (entity.hp <= 0) continue;
      ctx.fillStyle = entity.side === 'blue' ? '#4dabf7' : entity.side === 'red' ? '#ff6b6b' : '#ffd166';
      const size = entity.kind === 'building' || entity.kind === 'boss' ? 3 : 2;
      const x = map.x + entity.x * scale;
      const y = map.y + entity.y * scale;
      if (entity.kind !== 'building' && typeof ctx.arc === 'function' && typeof ctx.fill === 'function') {
        ctx.beginPath();
        ctx.arc(x, y, size / 2, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillRect(x - size / 2, y - size / 2, size, size);
      }
    }
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = 1;
    ctx.strokeRect(map.x + this.camera.x * scale, map.y + this.camera.y * scale, this.viewWidth() * scale, this.viewHeight() * scale);
  }

  render() {
    this.drawGrass();
    this.drawCrystals();
    const buildings = this.engine.state.entities.filter((entity) => entity.kind === 'building');
    const units = this.engine.state.entities.filter((entity) => entity.kind !== 'building').sort((a, b) => a.y - b.y);
    for (const entity of buildings) this.drawBuilding(entity);
    for (const entity of units) this.drawUnit(entity);
    this.drawEffects();
    this.drawPlacement();
    this.drawMinimap();
  }
}
