import test from 'node:test';
import assert from 'node:assert/strict';
import { BUILDINGS, BOSSES, UNITS } from '../src/data.js';
import { localizedName } from '../src/names.js';

const languages = ['zh-CN', 'zh-TW', 'en', 'fr', 'de', 'es', 'pt', 'ja', 'ko'];

test('every building, unit, and boss has a name in every supported language', () => {
  const types = [...Object.keys(BUILDINGS), ...Object.keys(UNITS), ...Object.keys(BOSSES)];
  for (const type of types) {
    for (const language of languages) {
      assert.notEqual(localizedName(type, language, 'MISSING'), 'MISSING', `${type} ${language}`);
    }
  }
});

test('English and Chinese names are selected independently', () => {
  assert.equal(localizedName('normalSoldier', 'en'), 'Normal Soldier');
  assert.equal(localizedName('normalSoldier', 'zh-TW'), '普通士兵');
  assert.equal(localizedName('titan', 'ja'), 'ティタン');
  assert.equal(localizedName('warMech', 'ko'), '종말 전쟁 메카');
});
