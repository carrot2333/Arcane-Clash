import test from 'node:test';
import assert from 'node:assert/strict';
import { Game } from '../src/game.js';
import { spawnUnit } from '../src/logic.js';

function eventTarget(extra = {}) {
  const handlers = new Map();
  return {
    ...extra,
    handlers,
    addEventListener(type, handler) {
      handlers.set(type, handler);
    },
    emit(type, event) {
      handlers.get(type)?.(event);
    }
  };
}

function mouseEvent(button, clientX, clientY, shiftKey = false) {
  return { button, clientX, clientY, shiftKey, preventDefault() {} };
}

function makeGame() {
  const context = new Proxy({ imageSmoothingEnabled: true }, {
    get(target, property) {
      if (property in target) return target[property];
      return () => {};
    },
    set(target, property, value) {
      target[property] = value;
      return true;
    }
  });
  const canvas = eventTarget({
    width: 640,
    height: 360,
    classList: { add() {}, remove() {} },
    getContext: () => context,
    getBoundingClientRect: () => ({ left: 0, top: 0, width: 640, height: 360 })
  });
  const windowTarget = eventTarget();
  globalThis.window = windowTarget;
  const game = new Game(canvas);
  return { game, canvas, window: windowTarget };
}

test('left mouse drag moves the camera without starting a selection box', () => {
  const { game, canvas, window } = makeGame();
  game.camera = { x: 20, y: 20 };
  canvas.emit('mousedown', mouseEvent(0, 100, 100));
  canvas.emit('mousemove', mouseEvent(0, 160, 130));
  window.emit('mouseup', mouseEvent(0, 160, 130));
  assert.ok(game.camera.x < 20);
  assert.ok(game.camera.y < 20);
  assert.equal(game.cameraDrag, null);
  assert.equal(game.drag, null);
});

test('left click still selects a unit', () => {
  const { game, canvas, window } = makeGame();
  game.camera = { x: 0, y: 36.75 };
  game.selected.clear();
  const harvester = game.engine.state.entities.find((entity) => entity.type === 'harvester1' && entity.side === 'blue');
  const x = (harvester.x - game.camera.x) * 16;
  const y = (harvester.y - game.camera.y) * 16;
  canvas.emit('mousedown', mouseEvent(0, x, y));
  window.emit('mouseup', mouseEvent(0, x, y));
  assert.equal(game.selected.has(harvester.id), true);
});

test('shift left drag keeps box selection and does not move the camera', () => {
  const { game, canvas, window } = makeGame();
  game.camera = { x: 0, y: 36.75 };
  game.selected.clear();
  const unit = spawnUnit(game.engine.state, 'blue', 'normalSoldier', 20, 45);
  const start = mouseEvent(0, 18 * 16, (42 - game.camera.y) * 16, true);
  const end = mouseEvent(0, 24 * 16, (50 - game.camera.y) * 16, true);
  canvas.emit('mousedown', start);
  canvas.emit('mousemove', end);
  window.emit('mouseup', end);
  assert.deepEqual(game.camera, { x: 0, y: 36.75 });
  assert.equal(game.selected.has(unit.id), true);
  assert.equal(game.drag, null);
});

test('building hit testing uses the footprint and selects production buildings', () => {
  const { game, canvas, window } = makeGame();
  const base = game.engine.state.entities.find((entity) => entity.type === 'mainBase' && entity.side === 'blue');
  assert.equal(game.entityAt({ x: base.x + 3, y: base.y }), null);
  assert.equal(game.entityAt({ x: base.x + 2, y: base.y })?.id, base.id);
  const barracks = game.engine.state.entities.find((entity) => entity.type === 'barracks' && entity.side === 'blue');
  const corner = { x: barracks.x - 1.4, y: barracks.y - 1.4 };
  assert.equal(game.entityAt(corner)?.id, barracks.id);
  game.selected.clear();
  const x = (corner.x - game.camera.x) * 16;
  const y = (corner.y - game.camera.y) * 16;
  canvas.emit('mousedown', mouseEvent(0, x, y));
  window.emit('mouseup', mouseEvent(0, x, y));
  assert.equal(game.selected.has(barracks.id), true);
  assert.equal(game.snapshot().selectedBuilding?.type, 'barracks');
});

test('typing !dev toggles infinite blue resources without triggering camera keys', () => {
  const { game, window } = makeGame();
  const press = (key, code) => window.emit('keydown', {
    key, code, target: { tagName: 'CANVAS' }, preventDefault() {}
  });
  const sequence = [['!', 'Digit1'], ['d', 'KeyD'], ['e', 'KeyE'], ['v', 'KeyV']];
  for (const [key, code] of sequence) press(key, code);
  assert.equal(game.engine.developerMode, true);
  assert.equal(game.engine.state.sides.blue.crystals, Infinity);
  assert.equal(game.engine.state.sides.blue.energy, Infinity);
  assert.equal(game.engine.state.sides.red.crystals, 1000);
  assert.equal(game.engine.snapshot().crystals, '∞');
  assert.equal(game.engine.snapshot().energy, '∞');
  assert.equal(game.keys.has('KeyD'), false);
  const barracks = game.engine.state.entities.find((entity) => entity.type === 'barracks' && entity.side === 'blue');
  assert.equal(game.engine.train(barracks.id, 'normalSoldier').ok, true);
  assert.equal(game.engine.state.sides.blue.energy, Infinity);
  game.engine.reset();
  assert.equal(game.engine.state.sides.blue.crystals, Infinity);
  for (const [key, code] of sequence) press(key, code);
  assert.equal(game.engine.developerMode, false);
  assert.equal(game.engine.state.sides.blue.crystals, 1000);
  assert.equal(game.engine.state.sides.blue.energy, 500);
});
