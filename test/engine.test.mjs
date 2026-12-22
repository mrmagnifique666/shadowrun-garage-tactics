import test from 'node:test';
import assert from 'node:assert/strict';
import { createGame, reduceGame, saveGame, loadGame } from '../site/game-engine.js';

test('new game creates a three-operative squad and a hostile turn', () => {
  const s = createGame();
  assert.equal(s.crew.length, 3);
  assert.equal(s.phase, 'player');
  assert.equal(s.turn, 1);
  assert.ok(s.enemies.length >= 3);
  assert.ok(s.crew.every(u => u.ap === 2));
});

test('legal movement spends one AP and moves the operative', () => {
  const s = createGame();
  const moved = reduceGame(s, { type: 'move', actorId: 'nico', x: 8, y: 4 });
  const nico = moved.crew.find(u => u.id === 'nico');
  assert.equal(nico.x, 8);
  assert.equal(nico.y, 4);
  assert.equal(nico.ap, 1);
});

test('movement rejects blocked terrain without spending AP', () => {
  const s = createGame();
  const nico = s.crew.find(u => u.id === 'nico');
  nico.x = 3;
  nico.y = 5;
  const blocked = reduceGame(s, { type: 'move', actorId: 'nico', x: 2, y: 5 });
  const after = blocked.crew.find(u => u.id === 'nico');
  assert.equal(after.x, 3);
  assert.equal(after.y, 5);
  assert.equal(after.ap, 2);
  assert.match(blocked.message, /blocked|occupied/i);
});

test('a hit consumes ammo, earns XP, and levels up the operative', () => {
  const s = createGame();
  const nico = s.crew.find(u => u.id === 'nico');
  nico.xp = 95;
  const enemy = s.enemies[0];
  enemy.hp = 5;
  const ammo = nico.ammo;
  const after = reduceGame(s, { type: 'attack', actorId: 'nico', targetId: enemy.id, roll: 0.01 });
  const upgraded = after.crew.find(u => u.id === 'nico');
  assert.equal(after.enemies.find(e => e.id === enemy.id).hp, 0);
  assert.equal(upgraded.ammo, ammo - 1);
  assert.equal(upgraded.level, 2);
  assert.equal(upgraded.skillPoints, 1);
  assert.equal(after.missionComplete, false);
});

test('a failed attack still spends AP but does not spend ammunition', () => {
  const s = createGame();
  const nico = s.crew.find(u => u.id === 'nico');
  const ammo = nico.ammo;
  const after = reduceGame(s, { type: 'attack', actorId: 'nico', targetId: s.enemies[0].id, roll: 0.999 });
  const result = after.crew.find(u => u.id === 'nico');
  assert.equal(result.ap, 1);
  assert.equal(result.ammo, ammo);
  assert.match(after.message, /miss/i);
});

test('class ability costs two AP and damages a valid target without ammo', () => {
  const s = createGame();
  const nico = s.crew.find(u => u.id === 'nico');
  const enemy = s.enemies[0];
  const ammo = nico.ammo;
  const hp = enemy.hp;
  const after = reduceGame(s, { type: 'ability', actorId: 'nico', targetId: enemy.id });
  assert.equal(after.crew.find(u => u.id === 'nico').ap, 0);
  assert.equal(after.crew.find(u => u.id === 'nico').ammo, ammo);
  assert.ok(after.enemies.find(e => e.id === enemy.id).hp < hp);
});

test('a level-up skill point can improve operative aim', () => {
  const s = createGame();
  const nico = s.crew.find(u => u.id === 'nico');
  nico.skillPoints = 1;
  const before = nico.accuracyBonus;
  const after = reduceGame(s, { type: 'spendSkill', actorId: 'nico', skill: 'aim' });
  assert.equal(after.crew.find(u => u.id === 'nico').skillPoints, 0);
  assert.equal(after.crew.find(u => u.id === 'nico').accuracyBonus, before + 0.08);
});

test('ending a turn lets an adjacent enemy attack and restores squad AP', () => {
  const s = createGame();
  const nico = s.crew.find(u => u.id === 'nico');
  const enemy = s.enemies[0];
  enemy.x = nico.x;
  enemy.y = nico.y - 1;
  nico.ap = 0;
  const hp = nico.hp;
  const after = reduceGame(s, { type: 'endTurn', roll: 0.01 });
  assert.equal(after.turn, 2);
  assert.equal(after.phase, 'player');
  assert.equal(after.crew.find(u => u.id === 'nico').hp, hp - enemy.damage);
  assert.ok(after.crew.every(u => u.ap === 2));
});

test('equipping a weapon changes its range and damage profile', () => {
  const s = createGame();
  const after = reduceGame(s, { type: 'equipWeapon', actorId: 'nico', weaponId: 'scattergun' });
  const nico = after.crew.find(u => u.id === 'nico');
  assert.equal(nico.weaponId, 'scattergun');
  assert.equal(nico.weapon.range, 3);
  assert.ok(nico.weapon.damage > 0);
});

test('buying a cyberware upgrade consumes credits and increases armor', () => {
  const s = createGame();
  const before = s.credits;
  const armor = s.crew.find(u => u.id === 'nico').armor;
  const after = reduceGame(s, { type: 'buyUpgrade', actorId: 'nico', upgradeId: 'subdermal' });
  assert.equal(after.credits, before - 350);
  assert.equal(after.crew.find(u => u.id === 'nico').armor, armor + 4);
});

test('appearance customization persists on the operative', () => {
  const s = createGame();
  const after = reduceGame(s, { type: 'setAppearance', actorId: 'nico', patch: { accent: '#ff4da6', visor: 'amber' } });
  const nico = after.crew.find(u => u.id === 'nico');
  assert.equal(nico.appearance.accent, '#ff4da6');
  assert.equal(nico.appearance.visor, 'amber');
});

test('clearing the final enemy completes the mission and grants a reward', () => {
  const s = createGame();
  s.enemies = [s.enemies[0]];
  s.enemies[0].hp = 1;
  const before = s.credits;
  const after = reduceGame(s, { type: 'attack', actorId: 'nico', targetId: s.enemies[0].id, roll: 0.01 });
  assert.equal(after.missionComplete, true);
  assert.ok(after.credits > before);
  assert.equal(after.unlockedMissions, 2);
});

test('save/load round trip preserves the whole game state', () => {
  const s = createGame();
  s.crew[0].appearance.accent = '#ff4da6';
  const encoded = saveGame(s);
  assert.deepEqual(loadGame(encoded), s);
});
