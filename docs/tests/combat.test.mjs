import assert from 'node:assert/strict';
import test from 'node:test';
import { createMatch, enemyAttack, hitChance, playerAttack } from '../js/combat.mjs';

const minimum = () => 0;
const maximum = () => 0.99999;
const forRoll = (roll) => () => (roll - 0.5) / 100;
const loadout = { robot: 'assault', weapon: 'laser', armour: 'light' };

function sequence(...values) {
  return () => {
    assert.ok(values.length > 0, 'Unexpected random draw');
    return values.shift();
  };
}

function stats(fighter) {
  return [fighter.health, fighter.strength, fighter.dexterity];
}

function setUpStrike(weapon, armour = 'titanium') {
  const match = createMatch({ ...loadout, weapon }, minimum);
  match.player = { ...match.player, strength: 103, dexterity: 59 };
  match.enemy = { ...match.enemy, robot: 'tank', armour, health: 324, maxHealth: 324 };
  return match;
}

test('all robot stat ranges include their exact Java minimums and maximums', () => {
  const bounds = [
    ['assault', [100, 75, 50], [149, 104, 69]],
    ['tank', [250, 175, 20], [324, 244, 39]],
    ['speed', [150, 75, 150], [199, 104, 199]],
  ];
  for (const [robot, low, high] of bounds) {
    const playerLoadout = { ...loadout, robot };
    assert.deepEqual(stats(createMatch(playerLoadout, minimum).player), low);
    assert.deepEqual(stats(createMatch(playerLoadout, maximum).player), high);
  }
});

test('setup rolls stats separately, randomizes the opponent and starts on the player turn', () => {
  const match = createMatch(loadout, sequence(0, 0.5, 0.99, 0.4, 0.99, 0, 0.5, 0.8, 0.4));
  assert.deepEqual(stats(match.player), [100, 90, 69]);
  assert.deepEqual(stats(match.enemy), [324, 175, 30]);
  assert.deepEqual([match.enemy.robot, match.enemy.weapon, match.enemy.armour], ['tank', 'pulse', 'energy']);
  assert.equal(match.turn, 'player');
  assert.equal(match.winner, null);
});

test('incomplete or invalid loadouts are rejected before any dice roll', () => {
  for (const invalid of [null, {}, { ...loadout, weapon: 'hammer' }, { ...loadout, robot: 'constructor' }]) {
    assert.equal(createMatch(invalid, sequence()), null);
  }
});

test('hit rolls are inclusive at each weapon threshold and use the correct damage divisor', () => {
  const expected = [['laser', 49, 53], ['plasma', 54, 75], ['pulse', 59, 117]];
  for (const [weapon, threshold, damage] of expected) {
    const match = setUpStrike(weapon);
    const miss = playerAttack(match, 'basic', forRoll(threshold - 1));
    const hit = playerAttack(match, 'basic', forRoll(threshold));
    assert.equal(miss.lastAttack.damage, 0);
    assert.equal(miss.enemy.health, 324);
    assert.equal(miss.turn, 'enemy');
    assert.equal(hit.lastAttack.damage, damage);
    assert.equal(hit.enemy.health, 324 - damage);
    assert.equal(hitChance(match.player, 'basic'), 101 - threshold);
  }
});

test('Power and Ultimate raise the threshold by two and four with no damage multiplier', () => {
  const match = setUpStrike('laser');
  assert.deepEqual(['basic', 'power', 'ultimate'].map((attack) => hitChance(match.player, attack)), [52, 50, 48]);
  assert.equal(playerAttack(match, 'power', forRoll(50)).lastAttack.damage, 0);
  assert.equal(playerAttack(match, 'power', forRoll(51)).lastAttack.damage, 53);
  assert.equal(playerAttack(match, 'ultimate', forRoll(52)).lastAttack.damage, 0);
  assert.equal(playerAttack(match, 'ultimate', forRoll(53)).lastAttack.damage, 53);
});

test('PlasmaCannon adds ten from roll 90 through 100 and PulseHammer never adds its bonus', () => {
  const plasma = setUpStrike('plasma');
  const hammer = setUpStrike('pulse');
  assert.equal(playerAttack(plasma, 'basic', forRoll(89)).lastAttack.damage, 75);
  assert.equal(playerAttack(plasma, 'basic', forRoll(90)).lastAttack.damage, 85);
  assert.equal(playerAttack(plasma, 'ultimate', forRoll(100)).lastAttack.damage, 85);
  assert.equal(playerAttack(hammer, 'ultimate', forRoll(100)).lastAttack.damage, 117);
});

test('all three armour types retain their mitigation after heavy hits', () => {
  for (const [armour, damage] of [['light', 121], ['energy', 119], ['titanium', 117]]) {
    const match = setUpStrike('pulse', armour);
    const first = playerAttack(match, 'basic', maximum);
    const enemyMiss = enemyAttack(first, sequence(0, 0));
    const second = playerAttack(enemyMiss, 'basic', maximum);
    assert.equal(first.lastAttack.damage, damage);
    assert.equal(second.lastAttack.damage, damage);
    assert.equal(second.enemy.health, 324 - damage * 2);
  }
});

test('the opponent randomly chooses from all three attacks and can return control to the player', () => {
  const enemyTurn = playerAttack(createMatch(loadout, minimum), 'basic', minimum);
  for (const [sample, attack] of [[0, 'basic'], [0.5, 'power'], [0.999, 'ultimate']]) {
    const next = enemyAttack(enemyTurn, sequence(sample, 0));
    assert.equal(next.turn, 'player');
    assert.deepEqual(next.lastAttack, { attacker: 'enemy', attack, damage: 0, health: 100 });
  }
});

test('wrong-turn, duplicate and invalid actions do not mutate state or roll dice', () => {
  const match = createMatch(loadout, minimum);
  assert.equal(enemyAttack(match, sequence()), match);
  assert.equal(playerAttack(match, 'invalid', sequence()), match);
  const next = playerAttack(match, 'basic', maximum);
  assert.equal(match.enemy.health, 100);
  assert.equal(next.enemy.health, 46);
  assert.equal(playerAttack(next, 'basic', sequence()), next);
  const afterEnemy = enemyAttack(next, sequence(0, 0));
  assert.equal(enemyAttack(afterEnemy, sequence()), afterEnemy);
});

test('exact or overkill damage ends the match with zero HP and prevents another turn', () => {
  const match = setUpStrike('laser');
  match.enemy.health = 53;
  const victory = playerAttack(match, 'basic', maximum);
  assert.equal(victory.winner, 'player');
  assert.equal(victory.turn, 'finished');
  assert.equal(victory.enemy.health, 0);
  assert.equal(enemyAttack(victory, sequence()), victory);

  const vulnerable = { ...match, player: { ...match.player, health: 1 } };
  const playerMiss = playerAttack(vulnerable, 'basic', minimum);
  const defeat = enemyAttack(playerMiss, sequence(0, 0.99));
  assert.equal(defeat.winner, 'enemy');
  assert.equal(defeat.turn, 'finished');
  assert.equal(defeat.player.health, 0);
  assert.equal(playerAttack(defeat, 'basic', sequence()), defeat);
});

test('a fresh match clears the outcome and rerolls both fighters', () => {
  const first = createMatch({ ...loadout, weapon: 'pulse' }, minimum);
  const ended = playerAttack(first, 'basic', maximum);
  assert.equal(ended.winner, 'player');

  const replay = createMatch({ robot: 'speed', weapon: 'plasma', armour: 'energy' }, maximum);
  assert.deepEqual(stats(replay.player), [199, 104, 199]);
  assert.deepEqual([replay.player.weapon, replay.player.armour], ['plasma', 'energy']);
  assert.equal(replay.enemy.health, replay.enemy.maxHealth);
  assert.equal(replay.winner, null);
  assert.equal(replay.lastAttack, null);
  assert.equal(replay.turn, 'player');
});
