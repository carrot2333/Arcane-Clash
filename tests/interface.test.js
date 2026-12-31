import test from 'node:test';
import assert from 'node:assert/strict';

function element(id = '') {
  return {
    id,
    value: '',
    textContent: '',
    disabled: false,
    dataset: {},
    children: [],
    className: '',
    handlers: {},
    addEventListener(type, handler) {
      this.handlers[type] = handler;
    },
    emit(type) {
      this.handlers[type]?.({ preventDefault() {} });
    },
    replaceChildren() {
      this.children = [];
    },
    append(...children) {
      this.children.push(...children);
    },
    setAttribute() {}
  };
}

test('resource readouts use icons and locked cards show level labels', async () => {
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
  const canvas = Object.assign(element('game'), {
    width: 640,
    height: 360,
    classList: { add() {}, remove() {} },
    getContext: () => context,
    getBoundingClientRect: () => ({ left: 0, top: 0, width: 640, height: 360 })
  });
  const elements = new Map([['game', canvas]]);
  globalThis.document = {
    documentElement: {},
    querySelector(selector) {
      const id = selector.slice(1);
      if (!elements.has(id)) elements.set(id, element(id));
      return elements.get(id);
    },
    querySelectorAll() {
      return [];
    },
    createElement() {
      return element();
    }
  };
  globalThis.window = { addEventListener() {} };
  globalThis.requestAnimationFrame = () => 1;
  globalThis.localStorage = { getItem: () => null, setItem() {} };
  const { game } = await import('../src/main.js');
  const crystals = elements.get('crystals');
  const energy = elements.get('energy');
  assert.equal(crystals.textContent, '1000');
  assert.equal(energy.textContent, '500');
  assert.doesNotMatch(`${crystals.textContent}${energy.textContent}`, /crystal:|energy:/i);
  const devMode = elements.get('dev-mode');
  assert.equal(devMode.hidden, true);
  game.engine.setDeveloperMode(true);
  game.onUpdate(game.snapshot());
  assert.equal(crystals.textContent, '∞');
  assert.equal(energy.textContent, '∞');
  assert.equal(devMode.hidden, false);
  game.engine.setDeveloperMode(false);
  game.onUpdate(game.snapshot());
  assert.equal(crystals.textContent, '1000');
  assert.equal(energy.textContent, '500');
  assert.equal(devMode.hidden, true);
  const buildCards = elements.get('build-select').children.filter((child) => child.className.includes('option-card'));
  assert.equal(buildCards.length, 10);
  const lockedBuilding = buildCards.find((card) => card.dataset.type === 'generator2');
  assert.equal(lockedBuilding.disabled, true);
  assert.match(lockedBuilding.className, /locked/);
  assert.ok(lockedBuilding.children.some((child) => child.className === 'lock-label' && child.textContent === 'Lv.8'));
  const trainCards = elements.get('train-select').children.filter((child) => child.className.includes('option-card'));
  assert.equal(trainCards.length, 3);
  const lockedHarvester = trainCards.find((card) => card.dataset.type === 'harvester2');
  assert.equal(lockedHarvester.disabled, true);
  assert.ok(lockedHarvester.children.some((child) => child.className === 'lock-label' && child.textContent === 'Lv.6'));
  const barracks = game.engine.state.entities.find((entity) => entity.type === 'barracks' && entity.side === 'blue');
  game.selected = new Set([barracks.id]);
  game.onUpdate(game.snapshot());
  const soldierCard = elements.get('train-select').children.find((child) => child.dataset.type === 'normalSoldier');
  assert.equal(soldierCard.children.find((child) => child.className === 'option-name').textContent, 'Normal Soldier');
  soldierCard.emit('click');
  assert.equal(barracks.queue.length, 0);
  assert.match(soldierCard.className, /active/);
  elements.get('train-button').emit('click');
  assert.equal(barracks.queue.length, 1);
  const redBase = game.engine.state.entities.find((entity) => entity.type === 'mainBase' && entity.side === 'red');
  redBase.hp = 0;
  game.update(0.05);
  game.onUpdate(game.snapshot());
  assert.equal(elements.get('game-over').hidden, false);
  assert.ok(elements.get('game-over-title').textContent.length > 0);
  elements.get('game-over-restart').emit('click');
  assert.equal(game.engine.state.winner, null);
  assert.equal(elements.get('game-over').hidden, true);
  assert.ok(game.engine.state.entities.find((entity) => entity.type === 'mainBase' && entity.side === 'red').hp > 0);
});
