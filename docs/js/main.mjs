import { playAttackEffect } from './arena-effects.mjs';
import { finishBattleAudio, initializeAudio, playWeaponContact, playWeaponLaunch, resetBattleAudio, startBattleAudio, unlockAudio } from './audio.mjs';
import { createMatch, enemyAttack, isValidLoadout, playerAttack } from './combat.mjs';
import { initializeUi, renderArena, renderLoadout, setArenaTurn, showResults, showScreen, startArena } from './ui.mjs';

const form = document.getElementById('loadout');
const attackOptions = document.getElementById('attack-options');
const enemyTurnDelay = 260;
let match = null;
let resolvingRound = false;

function getLoadout() {
  return Object.fromEntries(new FormData(form));
}

function updateLoadout() {
  const loadout = getLoadout();
  renderLoadout(loadout, isValidLoadout(loadout));
}

async function playTurn(next) {
  match = next;
  const { attacker, damage } = next.lastAttack;
  const { weapon } = next[attacker];
  setArenaTurn(attacker, true);
  await playAttackEffect(next, {
    onLaunch: () => playWeaponLaunch(weapon, attacker),
    onContact: (animated) => {
      renderArena(next);
      playWeaponContact(weapon, attacker, damage > 0, animated);
    },
  });
}

initializeUi();
initializeAudio();
updateLoadout();
form.addEventListener('change', updateLoadout);

form.addEventListener('submit', (event) => {
  event.preventDefault();
  if (match) return;

  const next = createMatch(getLoadout());
  if (!next) return;

  match = next;
  startArena(match);
  startBattleAudio();
});

attackOptions.addEventListener('keydown', (event) => {
  if (event.repeat && (event.key === 'Enter' || event.key === ' ')) event.preventDefault();
});

attackOptions.addEventListener('click', async (event) => {
  const button = event.target.closest('button[data-attack]');
  if (!button || resolvingRound || match?.turn !== 'player') return;

  const next = playerAttack(match, button.dataset.attack);
  if (next === match) return;

  resolvingRound = true;
  unlockAudio();
  try {
    await playTurn(next);
    if (match.turn === 'enemy') {
      setArenaTurn('enemy');
      await new Promise((resolve) => window.setTimeout(resolve, enemyTurnDelay));
      await playTurn(enemyAttack(match));
    }
  } finally {
    resolvingRound = false;
  }

  if (match.winner) {
    finishBattleAudio(match.winner);
    showResults(match);
  } else {
    setArenaTurn(match.turn);
  }
});

document.getElementById('play-again').addEventListener('click', () => {
  if (!match?.winner) return;

  match = null;
  resetBattleAudio();
  form.reset();
  updateLoadout();
  showScreen('hangar');
});
