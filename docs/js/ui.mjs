import { armours, attacks, robots, weapons } from './catalog.mjs';
import { armourMitigation, hitChance } from './combat.mjs';

const byId = (id) => document.getElementById(id);
const range = ([min, max]) => `${min}–${max}`;
const sides = { player: 'You', enemy: 'Opponent' };
const screens = { hangar: 'Hangar', arena: 'Arena', results: 'Results' };
const svgNamespace = 'http://www.w3.org/2000/svg';
let matchStats;

function setRobotArt(image, robot) {
  const source = new URL(`../assets/robots/${robot}.svg`, import.meta.url).href;
  if (image.src !== source) image.src = source;
}

function populateChoices(group, options, describe) {
  const container = byId(`${group}-choices`);
  for (const [key, item] of Object.entries(options)) {
    const choice = byId('choice-template').content.cloneNode(true);
    const radio = choice.querySelector('input');
    radio.name = group;
    radio.value = key;
    choice.querySelector('.choice-name').textContent = item.name;
    const art = choice.querySelector('.choice-art');
    art.dataset.item = key;

    if (group === 'robot') {
      const image = document.createElement('img');
      image.alt = '';
      image.width = 360;
      image.height = 390;
      setRobotArt(image, key);
      art.append(image);
      const role = choice.querySelector('.choice-role');
      role.textContent = item.role;
      role.hidden = false;
    } else {
      const image = document.createElementNS(svgNamespace, 'svg');
      image.setAttribute('viewBox', '0 0 120 80');
      const symbol = document.createElementNS(svgNamespace, 'use');
      symbol.setAttribute('href', new URL(`../assets/gear/equipment.svg#${key}`, import.meta.url).href);
      image.append(symbol);
      art.append(image);
    }

    const stats = choice.querySelector('.choice-stats');
    for (const [label, value] of describe(item, key)) {
      const row = document.createElement('span');
      const name = document.createElement('span');
      const number = document.createElement('strong');
      name.textContent = label;
      number.textContent = value;
      row.append(name, number);
      stats.append(row);
    }
    container.append(choice);
  }
}

export function initializeUi() {
  populateChoices('robot', robots, (robot) => [
    ['Health', range(robot.health)],
    ['Strength', range(robot.strength)],
    ['Dexterity', range(robot.dexterity)],
  ]);
  populateChoices('weapon', weapons, (weapon) => [
    ['Base damage', weapon.damage],
    ['Dexterity cost', weapon.dexterityCost],
  ]);
  populateChoices('armour', armours, (_, key) => [
    ['Damage blocked', armourMitigation(key)],
  ]);

  for (const [key, attack] of Object.entries(attacks)) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'attack-button';
    button.dataset.attack = key;
    const title = document.createElement('strong');
    title.textContent = attack.name;
    const chance = document.createElement('span');
    button.append(title, chance);
    byId('attack-options').append(button);
  }
}

export function showScreen(active) {
  for (const screen of Object.keys(screens)) {
    byId(screen).hidden = screen !== active;
  }
  byId('screen-label').textContent = screens[active];
  window.scrollTo(0, 0);
  byId(`${active}-title`).focus({ preventScroll: true });
}

export function renderLoadout(loadout, isReady) {
  byId('selected-robot').textContent = robots[loadout.robot]?.name ?? 'Choose a robot';
  byId('selected-weapon').textContent = weapons[loadout.weapon]?.name ?? 'Choose a weapon';
  byId('selected-armour').textContent = armours[loadout.armour]?.name ?? 'Choose armour';
  byId('deploy').disabled = !isReady;
  byId('deploy-hint').textContent = isReady ? 'You attack first.' : 'Select all three to enter.';
  setRobotArt(byId('hero-robot'), Object.hasOwn(robots, loadout.robot) ? loadout.robot : 'assault');
}

function mountFighter(side, fighter) {
  const container = byId(`${side}-fighter`);
  const card = byId('fighter-template').content.cloneNode(true);
  const robot = robots[fighter.robot];
  card.querySelector('.fighter').dataset.side = side;
  card.querySelector('.fighter-side').textContent = sides[side];
  card.querySelector('.fighter-name').textContent = robot.name;
  setRobotArt(card.querySelector('.fighter-art'), fighter.robot);
  card.querySelector('[data-stat="strength"]').textContent = fighter.strength;
  card.querySelector('[data-stat="dexterity"]').textContent = fighter.dexterity;
  card.querySelector('[data-stat="weapon"]').textContent = weapons[fighter.weapon].name;
  card.querySelector('[data-stat="armour"]').textContent = `${armours[fighter.armour].name} (−${armourMitigation(fighter.armour)})`;
  const meter = card.querySelector('meter');
  meter.max = fighter.maxHealth;
  meter.setAttribute('aria-label', `${sides[side]} health`);
  container.replaceChildren(card);
}

export function startArena(match) {
  matchStats = {
    player: { attacks: 0, hits: 0, damage: 0 },
    enemy: { attacks: 0, hits: 0, damage: 0 },
  };
  mountFighter('player', match.player);
  mountFighter('enemy', match.enemy);
  byId('battle-feedback').hidden = true;
  byId('combat-entries').replaceChildren();
  byId('combat-log').scrollTop = 0;
  for (const button of byId('attack-options').children) {
    button.querySelector('span').textContent = `${hitChance(match.player, button.dataset.attack)}% hit chance`;
  }
  renderArena(match);
  setArenaTurn(match.turn);
  showScreen('arena');
}

function attackMessage(attack) {
  const actor = attack.attacker === 'player' ? 'You' : 'Opponent';
  const name = attacks[attack.attack].name;
  return attack.damage > 0
    ? `${actor} · ${name} hits for ${attack.damage}. ${attack.health} HP left.`
    : `${actor} · ${name} misses.`;
}

function recordAttack(attack) {
  const stats = matchStats[attack.attacker];
  stats.attacks += 1;
  stats.hits += Number(attack.damage > 0);
  stats.damage += attack.damage;
}

export function setArenaTurn(turn, attacking = false) {
  const playerTurn = turn === 'player';
  const status = byId('turn-status');
  status.dataset.turn = turn;
  if (attacking) {
    status.textContent = playerTurn ? 'You attack' : 'Opponent attacks';
    byId('battle-feedback').hidden = true;
  } else {
    status.textContent = playerTurn ? 'Your turn' : 'Opponent’s turn';
  }

  for (const side of Object.keys(sides)) {
    byId(`${side}-fighter`).querySelector('.fighter').dataset.active = String(turn === side);
  }
  for (const button of byId('attack-options').children) {
    button.setAttribute('aria-disabled', String(attacking || !playerTurn));
  }
}

export function renderArena(match) {
  for (const side of Object.keys(sides)) {
    const container = byId(`${side}-fighter`);
    const { health, maxHealth } = match[side];
    container.querySelector('.health-number').textContent = `${health} / ${maxHealth} HP`;
    container.querySelector('meter').value = health;
  }

  const attack = match.lastAttack;
  if (!attack) return;

  recordAttack(attack);
  const outcome = attack.damage > 0 ? 'hit' : 'miss';
  const feedback = byId('battle-feedback');
  feedback.dataset.outcome = outcome;
  feedback.dataset.side = attack.attacker;
  feedback.textContent = attack.damage > 0 ? `${attack.damage} DAMAGE` : 'MISS';
  feedback.hidden = false;

  const log = byId('combat-log');
  const entry = document.createElement('li');
  entry.dataset.side = attack.attacker;
  entry.dataset.outcome = outcome;
  entry.textContent = attackMessage(attack);
  byId('combat-entries').append(entry);
  log.scrollTop = log.scrollHeight;
}

export function showResults(match) {
  byId('results').dataset.winner = match.winner;
  byId('results-title').textContent = match.winner === 'player' ? 'Victory' : 'Defeat';
  const winner = robots[match[match.winner].robot].name;
  setRobotArt(byId('result-robot'), match[match.winner].robot);
  const { attack, damage } = match.lastAttack;
  const winnerLabel = match.winner === 'player' ? 'Your' : 'The opponent’s';
  byId('finishing-blow').textContent = `${winnerLabel} ${winner} won with a ${damage}-damage ${attacks[attack].name} attack.`;
  for (const side of Object.keys(sides)) {
    const { robot, health, maxHealth } = match[side];
    const { attacks, hits, damage } = matchStats[side];
    byId(`result-${side}-name`).textContent = `${sides[side]} · ${robots[robot].name}`;
    byId(`result-${side}-hp`).textContent = `${health} / ${maxHealth} HP`;
    byId(`result-${side}-damage`).textContent = damage;
    byId(`result-${side}-hits`).textContent = `${hits} / ${attacks}`;
  }
  showScreen('results');
}
