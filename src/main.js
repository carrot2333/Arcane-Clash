import { Game } from './game.js';
import { LANGUAGES, translate } from './i18n.js';
import { SUPPLY_CAP } from './logic.js';

const canvas = document.querySelector('#game');
const status = document.querySelector('#status');
const resources = document.querySelector('#resources');
const selection = document.querySelector('#selection');
const trainInfantry = document.querySelector('#train-infantry');
const trainTank = document.querySelector('#train-tank');
const restart = document.querySelector('#restart');
const language = document.querySelector('#language');

let lang;
try {
  lang = localStorage.getItem('arcane-clash-language') ?? 'en';
} catch {
  lang = 'en';
}
if (!LANGUAGES.includes(lang)) lang = 'en';
language.value = lang;

let game;

function t(key, vars) {
  return translate(lang, key, vars);
}

function updateUI(snapshot) {
  const current = snapshot ?? game.snapshot();
  status.textContent = current.winner
    ? t(current.winner === 'blue' ? 'victory' : current.winner === 'red' ? 'defeat' : 'draw')
    : t('controls');
  resources.textContent = `${t('resources')}: ${current.resources} · ${t('units')}: ${current.units}/${SUPPLY_CAP}`;
  selection.textContent = current.selected > 0
    ? t('selected', { count: current.selected })
    : t('noSelection');
  trainInfantry.disabled = !current.canInfantry;
  trainTank.disabled = !current.canTank;
}

function applyLanguage() {
  document.documentElement.lang = lang;
  document.querySelectorAll('[data-i18n]').forEach((element) => {
    element.textContent = t(element.dataset.i18n);
  });
  updateUI();
}

game = new Game(canvas, { onUpdate: updateUI });

trainInfantry.addEventListener('click', () => game.train('blue', 'infantry'));
trainTank.addEventListener('click', () => game.train('blue', 'tank'));
restart.addEventListener('click', () => game.restart());
language.addEventListener('change', () => {
  lang = language.value;
  applyLanguage();
  try {
    localStorage.setItem('arcane-clash-language', lang);
  } catch {
    return;
  }
});

applyLanguage();
game.start();
