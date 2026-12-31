import { Game } from './game.js';
import { BUILDABLE, BUILDINGS, UNITS } from './data.js';
import { LANGUAGES, translate } from './i18n.js';
import { localizedName } from './names.js';

const canvas = document.querySelector('#game');
const timeLabel = document.querySelector('#time');
const crystalsLabel = document.querySelector('#crystals');
const energyLabel = document.querySelector('#energy');
const levelLabel = document.querySelector('#level');
const devModeLabel = document.querySelector('#dev-mode');
const selectionLabel = document.querySelector('#selection');
const statusLabel = document.querySelector('#status');
const buildSelect = document.querySelector('#build-select');
const trainSelect = document.querySelector('#train-select');
const placeButton = document.querySelector('#place-button');
const trainButton = document.querySelector('#train-button');
const abilityButton = document.querySelector('#ability-button');
const restartButton = document.querySelector('#restart');
const languageSelect = document.querySelector('#language');
const gameOver = document.querySelector('#game-over');
const gameOverTitle = document.querySelector('#game-over-title');
const gameOverRestart = document.querySelector('#game-over-restart');

let lang;
try {
  lang = localStorage.getItem('arcane-clash-language') ?? 'en';
} catch {
  lang = 'en';
}
if (!LANGUAGES.includes(lang)) lang = 'en';
languageSelect.value = lang;

let game;
let lastBuildSignature = '';
let lastTrainSignature = '';

function t(key, vars) {
  return translate(lang, key, vars);
}

function formatTime(seconds) {
  const minutes = Math.floor(seconds / 60);
  const rest = Math.floor(seconds % 60);
  return `${String(minutes).padStart(2, '0')}:${String(rest).padStart(2, '0')}`;
}

function resourceIcon(resource) {
  const icon = document.createElement('span');
  icon.className = `resource-icon ${resource === 'crystals' ? 'crystal-icon' : 'energy-icon'}`;
  if (icon.setAttribute) icon.setAttribute('aria-hidden', 'true');
  return icon;
}

function unitIconKind(type, def) {
  if (def.harvester) return 'harvester-icon';
  if (type === 'siegeCar' || type === 'artillery') return 'vehicle-icon';
  return 'unit-icon';
}

function makeOptionCard(type, def, resource, kind, onClick) {
  const card = document.createElement('button');
  card.type = 'button';
  card.className = 'option-card';
  card.dataset.type = type;
  const icon = document.createElement('span');
  icon.className = `card-icon ${kind} ${type}-icon`;
  const displayName = localizedName(type, lang, def.name);
  const name = document.createElement('span');
  name.className = 'option-name';
  name.textContent = displayName;
  const cost = document.createElement('span');
  cost.className = 'option-cost';
  const amount = document.createElement('span');
  amount.textContent = String(def.cost);
  cost.append(resourceIcon(resource), amount);
  card.append(icon, name, cost);
  const blue = game.engine.state.sides.blue;
  const locked = blue.level < (def.unlock ?? 1);
  if (locked) {
    card.disabled = true;
    card.className += ' locked';
    const lock = document.createElement('span');
    lock.className = 'lock-label';
    lock.textContent = `Lv.${def.unlock}`;
    card.append(lock);
    card.title = t('reason-level');
  } else {
    if ((blue[resource] ?? 0) < def.cost) {
      card.className += ' unaffordable';
      amount.className = 'insufficient';
    }
    card.title = `${displayName} · ${def.cost}`;
  }
  card.addEventListener('click', () => onClick(type));
  return card;
}

function fillBuildOptions() {
  const blue = game.engine.state.sides.blue;
  const signature = [lang, blue.level, blue.crystals, game.buildType].join('|');
  if (signature === lastBuildSignature) return;
  lastBuildSignature = signature;
  const previous = buildSelect.value;
  buildSelect.replaceChildren();
  for (const type of BUILDABLE) {
    const def = BUILDINGS[type];
    const kind = def.category === 'tower' ? 'tower-icon' : 'building-icon';
    const card = makeOptionCard(type, def, 'crystals', kind, (selected) => {
      buildSelect.value = selected;
      game.setBuildType(selected);
    });
    if (game.buildType === type) card.className += ' active';
    buildSelect.append(card);
  }
  if (game.buildType && BUILDABLE.includes(game.buildType)) buildSelect.value = game.buildType;
  else if (BUILDABLE.includes(previous)) buildSelect.value = previous;
  else buildSelect.value = BUILDABLE[0];
}

function updateTrainCardSelection() {
  for (const card of trainSelect.children) {
    if (!card.className.includes('option-card')) continue;
    const selected = card.dataset.type === trainSelect.value;
    card.className = `${card.className.replace(/ active/g, '')}${selected ? ' active' : ''}`;
  }
}

function fillTrainOptions(building) {
  const types = building ? BUILDINGS[building.type]?.train ?? [] : [];
  const blue = game.engine.state.sides.blue;
  const signature = [lang, building?.id ?? null, building?.type ?? null, blue.level, blue.crystals, blue.energy, types.join(',')].join('|');
  if (signature === lastTrainSignature) return;
  lastTrainSignature = signature;
  const previous = trainSelect.value;
  trainSelect.replaceChildren();
  trainSelect.disabled = types.length === 0;
  trainButton.disabled = types.length === 0;
  if (types.length === 0) {
    trainSelect.value = '';
    const empty = document.createElement('span');
    empty.className = 'empty-options';
    empty.textContent = t('reason-select-building');
    trainSelect.append(empty);
    return;
  }
  for (const type of types) {
    const def = UNITS[type];
    const card = makeOptionCard(type, def, def.resource ?? 'energy', unitIconKind(type, def), (selected) => {
      trainSelect.value = selected;
      updateTrainCardSelection();
    });
    trainSelect.append(card);
  }
  const previousUnlocked = types.includes(previous) && blue.level >= (UNITS[previous]?.unlock ?? 1);
  const firstUnlocked = types.find((type) => blue.level >= (UNITS[type].unlock ?? 1));
  trainSelect.value = previousUnlocked ? previous : firstUnlocked ?? types[0];
  updateTrainCardSelection();
}

function updateUI(snapshot) {
  const current = snapshot ?? game.snapshot();
  timeLabel.textContent = formatTime(current.time);
  crystalsLabel.textContent = String(current.crystals);
  energyLabel.textContent = String(current.energy);
  crystalsLabel.title = t('crystals');
  energyLabel.title = t('energy');
  levelLabel.textContent = `Lv.${current.level} · EXP ${current.exp}/${current.expRequired}${current.beacon ? ` · ${t('beacon')}` : ''}`;
  devModeLabel.hidden = !current.developerMode;
  selectionLabel.textContent = current.selected.length
    ? current.selected.map((entity) => `${entity.name} ${entity.hp}/${entity.maxHp}`).join(' · ')
    : t('noSelection');
  statusLabel.textContent = current.winner
    ? t(current.winner === 'blue' ? 'victory' : current.winner === 'red' ? 'defeat' : 'draw')
    : current.notice
      ? t(`reason-${current.notice}`)
      : t('controls');
  const hasWinner = Boolean(current.winner);
  gameOver.hidden = !hasWinner;
  if (hasWinner) gameOverTitle.textContent = t(current.winner === 'blue' ? 'victory' : current.winner === 'red' ? 'defeat' : 'draw');
  gameOverRestart.textContent = t('restart');
  fillBuildOptions();
  fillTrainOptions(current.selectedBuilding);
  updateTrainCardSelection();
  placeButton.textContent = current.buildType ? t('cancel') : t('place');
  abilityButton.disabled = !current.selected.some((entity) => entity.type === 'miner' || entity.type === 'artillery');
}

function applyLanguage() {
  document.documentElement.lang = lang;
  game.setLanguage(lang);
  document.querySelectorAll('[data-i18n]').forEach((element) => {
    element.textContent = t(element.dataset.i18n);
  });
  lastBuildSignature = '';
  lastTrainSignature = '';
  updateUI();
}

game = new Game(canvas, { onUpdate: updateUI });

placeButton.addEventListener('click', () => {
  if (game.buildType) game.setBuildType(game.buildType);
  else if (buildSelect.value) game.setBuildType(buildSelect.value);
});
trainButton.addEventListener('click', () => {
  if (trainSelect.value) game.trainSelected(trainSelect.value);
});
abilityButton.addEventListener('click', () => {
  const selected = game.snapshot().selected;
  if (selected.some((entity) => entity.type === 'miner')) game.toggleSelectedAbility('burrow');
  else game.toggleSelectedAbility('artillery');
});
function restartGame() {
  lastBuildSignature = '';
  lastTrainSignature = '';
  game.reset();
}

restartButton.addEventListener('click', restartGame);
gameOverRestart.addEventListener('click', restartGame);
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

export { game };
