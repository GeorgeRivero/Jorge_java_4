import { armours, attacks, robots, weapons } from './catalog.mjs';

function rollInteger(min, max, random) {
  return min + Math.floor(random() * (max - min + 1));
}

function chooseKey(options, random) {
  const keys = Object.keys(options);
  return keys[rollInteger(0, keys.length - 1, random)];
}

export function isValidLoadout(loadout) {
  return Object.hasOwn(robots, loadout?.robot)
    && Object.hasOwn(weapons, loadout?.weapon)
    && Object.hasOwn(armours, loadout?.armour);
}

function rollRobot(robot, random) {
  const { health, strength, dexterity } = robots[robot];
  const maxHealth = rollInteger(...health, random);
  return {
    robot,
    health: maxHealth,
    maxHealth,
    strength: rollInteger(...strength, random),
    dexterity: rollInteger(...dexterity, random),
  };
}

export function createMatch(loadout, random = Math.random) {
  if (!isValidLoadout(loadout)) return null;

  const player = {
    ...rollRobot(loadout.robot, random),
    weapon: loadout.weapon,
    armour: loadout.armour,
  };
  const enemy = {
    ...rollRobot(chooseKey(robots, random), random),
    weapon: chooseKey(weapons, random),
    armour: chooseKey(armours, random),
  };
  return { player, enemy, turn: 'player', winner: null, lastAttack: null };
}

function hitThreshold(attacker, attack) {
  const { baseThreshold, dexterityCost, accuracyDivisor } = weapons[attacker.weapon];
  return baseThreshold + Math.trunc(dexterityCost / accuracyDivisor)
    + attacks[attack].choice * 2 - Math.trunc(attacker.dexterity / accuracyDivisor);
}

export function hitChance(attacker, attack) {
  return Math.max(0, Math.min(100, 101 - hitThreshold(attacker, attack)));
}

export function armourMitigation(armour) {
  // Java's wear methods change fields hidden from the protection getter.
  return Math.trunc(armours[armour].protection / 10);
}

function resolveAttack(match, attack, random) {
  const attacker = match.turn;
  const defender = attacker === 'player' ? 'enemy' : 'player';
  const weapon = weapons[match[attacker].weapon];
  const roll = rollInteger(1, 100, random);
  let damage = 0;

  if (roll >= hitThreshold(match[attacker], attack)) {
    const bonus = weapon.bonus && roll >= weapon.bonus.minimumRoll ? weapon.bonus.damage : 0;
    const rawDamage = weapon.damage + Math.trunc(match[attacker].strength / weapon.strengthDivisor) + bonus;
    damage = Math.max(0, rawDamage - armourMitigation(match[defender].armour));
  }

  const health = Math.max(0, match[defender].health - damage);
  const winner = health === 0 ? attacker : null;
  return {
    ...match,
    [defender]: { ...match[defender], health },
    turn: winner ? 'finished' : defender,
    winner,
    lastAttack: { attacker, attack, damage, health },
  };
}

export function playerAttack(match, attack, random = Math.random) {
  if (match?.turn !== 'player' || !Object.hasOwn(attacks, attack)) return match;
  return resolveAttack(match, attack, random);
}

export function enemyAttack(match, random = Math.random) {
  if (match?.turn !== 'enemy') return match;
  return resolveAttack(match, chooseKey(attacks, random), random);
}
