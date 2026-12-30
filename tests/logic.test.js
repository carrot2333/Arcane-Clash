import test from 'node:test';
import assert from 'node:assert/strict';
import {
  SUPPLY_CAP,
  UNIT_TYPES,
  applyDamage,
  attackIfReady,
  canTrain,
  createInitialState,
  getWinner,
  trainUnit
} from '../src/logic.js';

test('training infantry spends resources and creates a unit', () => {
  const state = createInitialState();
  const unit = trainUnit(state, 'blue', 'infantry');
  assert.ok(unit);
  assert.equal(state.sides.blue.resources, 450);
  assert.equal(state.units.length, 1);
  assert.equal(unit.hp, UNIT_TYPES.infantry.hp);
});

test('training is blocked without enough resources', () => {
  const state = createInitialState();
  state.sides.blue.resources = 49;
  assert.equal(canTrain(state, 'blue', 'infantry'), false);
  assert.equal(trainUnit(state, 'blue', 'infantry'), null);
  assert.equal(state.units.length, 0);
});

test('supply cap prevents additional units', () => {
  const state = createInitialState();
  state.sides.blue.resources = 9999;
  for (let i = 0; i < SUPPLY_CAP; i += 1) {
    assert.ok(trainUnit(state, 'blue', 'infantry'));
  }
  assert.equal(canTrain(state, 'blue', 'infantry'), false);
  assert.equal(trainUnit(state, 'blue', 'infantry'), null);
});

test('damage never reduces hp below zero', () => {
  const state = createInitialState();
  const base = state.sides.red.base;
  assert.equal(applyDamage(base, 5000), 0);
  assert.equal(getWinner(state), 'blue');
});

test('attacks respect range and cooldown', () => {
  const state = createInitialState();
  const attacker = trainUnit(state, 'blue', 'infantry');
  const target = trainUnit(state, 'red', 'infantry');
  attacker.x = 100;
  attacker.y = 100;
  target.x = 110;
  target.y = 100;
  const hp = target.hp;
  assert.equal(attackIfReady(attacker, target), true);
  assert.equal(target.hp, hp - UNIT_TYPES.infantry.damage);
  assert.equal(attackIfReady(attacker, target), false);
  attacker.cooldown = 0;
  target.x = 200;
  assert.equal(attackIfReady(attacker, target), false);
});

test('destroying both bases is a draw', () => {
  const state = createInitialState();
  state.sides.blue.base.hp = 0;
  state.sides.red.base.hp = 0;
  assert.equal(getWinner(state), 'draw');
});
