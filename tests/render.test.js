import test from 'node:test';
import assert from 'node:assert/strict';
import { Game } from '../src/game.js';
import { BUILDINGS, BOSSES, UNITS } from '../src/data.js';
import { spawnUnit } from '../src/logic.js';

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
  const canvas = {
    width: 640,
    height: 360,
    classList: { add() {}, remove() {} },
    getContext: () => context,
    addEventListener() {},
    getBoundingClientRect: () => ({ left: 0, top: 0, width: 640, height: 360 })
  };
  globalThis.window = { addEventListener() {} };
  return new Game(canvas);
}

test('all unit, building, and boss sprites render without errors', () => {
  const game = makeGame();
  let index = 0;
  for (const type of Object.keys(UNITS)) {
    spawnUnit(game.engine.state, index % 2 ? 'red' : 'blue', type, 20 + (index % 8) * 3, 20 + Math.floor(index / 8) * 3, true);
    index += 1;
  }
  for (const [index, type] of Object.keys(BOSSES).entries()) game.engine.spawnBoss(type, 45 + index * 3, 48, `render-${type}`);
  for (const [index, type] of Object.keys(BUILDINGS).entries()) {
    if (type === 'mainBase') continue;
    const def = BUILDINGS[type];
    game.engine.state.entities.push({
      id: game.engine.state.nextId++, kind: 'building', type, side: 'blue', x: 15 + (index % 5) * 5, y: 65 + Math.floor(index / 5) * 5,
      w: def.size, h: def.size, hp: def.hp, maxHp: def.hp, armor: 0, maxArmor: 0, radius: def.size / 2,
      cooldown: 0, queue: [], rally: null, statuses: {}, age: 0
    });
  }
  assert.doesNotThrow(() => game.render());
});

test('crystal clusters are drawn as faceted polygons', () => {
  const game = makeGame();
  let polygons = 0;
  const original = game.worldPolygon.bind(game);
  game.worldPolygon = (...args) => {
    polygons += 1;
    original(...args);
  };
  game.drawCrystals();
  assert.ok(polygons > 0);
});

test('selected entity names follow the active language', () => {
  const game = makeGame();
  const base = game.engine.state.entities.find((entity) => entity.type === 'mainBase' && entity.side === 'blue');
  game.selected = new Set([base.id]);
  game.setLanguage('en');
  assert.equal(game.snapshot().selected[0].name, 'Main Base');
  game.setLanguage('zh-TW');
  assert.equal(game.snapshot().selected[0].name, '主基地');
});

test('selected production buildings draw a visible selection frame', () => {
  const game = makeGame();
  const barracks = game.engine.state.entities.find((entity) => entity.type === 'barracks' && entity.side === 'blue');
  game.selected = new Set([barracks.id]);
  let frames = 0;
  game.ctx.strokeRect = () => { frames += 1; };
  game.drawBuilding(barracks);
  assert.equal(frames, 1);
});
