import { Game } from './game.js';
import { BUILDABLE, BUILDINGS, UNITS } from './data.js';
import { LANGUAGES, translate } from './i18n.js';

const canvas = document.querySelector('#game');
const timeLabel = document.querySelector('#time');
const crystalsLabel = document.querySelector('#crystals');
const energyLabel = document.querySelector('#energy');
const levelLabel = document.querySelector('#level');
const selectionLabel = document.querySelector('#selection');
const statusLabel = document.querySelector('#status');
const buildSelect = document.querySelector('#build-select');
const trainSelect = document.querySelector('#train-select');
const placeButton = document.querySelector('#place-button');
const trainButton = document.querySelector('#train-button');
const abilityButton = document.querySelector('#ability-button');
const restartButton = document.querySelector('#restart');
const languageSelect = document.querySelector('#language');

let lang;
try {
  lang = localStorage.getItem('arcane-clash-language') ?? 'en';
} catch {
  lang = 'en';
}
if (!LANGUAGES.includes(lang)) lang = 'en';
languageSelect.value = lang;

let game;
let lastBuildingId = null;

function t(key, vars) {
  return translate(lang, key, vars);
}

function formatTime(seconds) {
  const minutes = Math.floor(seconds / 60);
  const rest = Math.floor(seconds % 60);
  return `${String(minutes).padStart(2, '0')}:${String(rest).padStart(2, '0')}`;
}

function fillBuildOptions() {
  const previous = buildSelect.value;
  buildSelect.replaceChildren();
  for (const type of BUILDABLE) {
    const def = BUILDINGS[type];
    const option = document.createElement('option');
    option.value = type;
    option.textContent = `${def.name} · ${def.cost}`;
    buildSelect.append(option);
  }
  if (BUILDABLE.includes(previous)) buildSelect.value = previous;
}

function fillTrainOptions(building) {
  const previous = trainSelect.value;
  trainSelect.replaceChildren();
  const types = building ? BUILDINGS[building.type]?.train ?? [] : [];
  for (const type of types) {
    const def = UNITS[type];
    const option = document.createElement('option');
    option.value = type;
    const resource = def.resource === 'crystals' ? t('crystals') : t('energy');
    option.textContent = `${def.name} · ${def.cost}${resource}${game.engine.state.sides.blue.level < def.unlock ? ` · Lv.${def.unlock}` : ''}`;
    trainSelect.append(option);
  }
  trainSelect.disabled = types.length === 0;
  trainButton.disabled = types.length === 0;
  if (types.includes(previous)) trainSelect.value = previous;
}

function updateUI(snapshot) {
  const current = snapshot ?? game.snapshot();
  timeLabel.textContent = formatTime(current.time);
  crystalsLabel.textContent = `${t('crystals')}: ${current.crystals}`;
  energyLabel.textContent = `${t('energy')}: ${current.energy}`;
  levelLabel.textContent = `Lv.${current.level} · EXP ${current.exp}/${current.expRequired}${current.beacon ? ` · ${t('beacon')}` : ''}`;
  selectionLabel.textContent = current.selected.length
    ? current.selected.map((entity) => `${entity.name} ${entity.hp}/${entity.maxHp}`).join(' · ')
    : t('noSelection');
  statusLabel.textContent = current.winner
    ? t(current.winner === 'blue' ? 'victory' : current.winner === 'red' ? 'defeat' : 'draw')
    : current.notice
      ? t(`reason-${current.notice}`)
      : t('controls');
  const building = current.selectedBuilding;
  if (building?.id !== lastBuildingId) {
    lastBuildingId = building?.id ?? null;
    fillTrainOptions(building);
  }
  placeButton.textContent = current.buildType ? t('cancel') : t('place');
  abilityButton.disabled = !current.selected.some((entity) => entity.type === 'miner' || entity.type === 'artillery');
}

function applyLanguage() {
  document.documentElement.lang = lang;
  document.querySelectorAll('[data-i18n]').forEach((element) => {
    element.textContent = t(element.dataset.i18n);
  });
  fillBuildOptions();
  lastBuildingId = null;
  updateUI();
}

game = new Game(canvas, { onUpdate: updateUI });

placeButton.addEventListener('click', () => game.setBuildType(buildSelect.value));
trainButton.addEventListener('click', () => game.trainSelected(trainSelect.value));
abilityButton.addEventListener('click', () => {
  const selected = game.snapshot().selected;
  if (selected.some((entity) => entity.type === 'miner')) game.toggleSelectedAbility('burrow');
  else game.toggleSelectedAbility('artillery');
});
restartButton.addEventListener('click', () => {
  lastBuildingId = null;
  game.reset();
});
languageSelect.addEventListener('change', () => {
  lang = languageSelect.value;
  applyLanguage();
  try {
    localStorage.setItem('arcane-clash-language', lang);
  } catch {
    return;
  }
});

applyLanguage();
game.start();
