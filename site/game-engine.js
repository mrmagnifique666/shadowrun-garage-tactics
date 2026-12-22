export const GRID = { cols: 16, rows: 9 };

export const WEAPONS = Object.freeze({
  'pulse-carbine': { id: 'pulse-carbine', name: 'Pulse Carbine', damage: 14, range: 6, accuracy: 0.78, mag: 7, kind: 'Rifle', icon: '⌖' },
  scattergun: { id: 'scattergun', name: 'Scattergun', damage: 22, range: 3, accuracy: 0.76, mag: 5, kind: 'Shotgun', icon: '▰' },
  'smart-pistol': { id: 'smart-pistol', name: 'Smart Pistol', damage: 12, range: 5, accuracy: 0.9, mag: 10, kind: 'Sidearm', icon: '◉' },
  'longshot-rifle': { id: 'longshot-rifle', name: 'Longshot Rifle', damage: 24, range: 8, accuracy: 0.68, mag: 4, kind: 'Precision', icon: '╱' },
  katana: { id: 'katana', name: 'Mono-Katana', damage: 26, range: 1, accuracy: 0.92, mag: 99, kind: 'Melee', icon: '⚔' }
});

export const UPGRADES = Object.freeze({
  subdermal: { id: 'subdermal', name: 'Subdermal Plating', cost: 350, description: '+4 armor', effect: { armor: 4 } },
  smartlink: { id: 'smartlink', name: 'Smartlink Optics', cost: 300, description: '+12% hit chance', effect: { accuracyBonus: 0.12 } },
  overclock: { id: 'overclock', name: 'Overclocked Reflexes', cost: 450, description: '+1 AP on your next turn', effect: { apBonus: 1 } },
  dronecore: { id: 'dronecore', name: 'Roto-Drone Core', cost: 400, description: '+5 weapon damage', effect: { damageBonus: 5 } }
});

export const MISSIONS = Object.freeze([
  { id: 'garage-breach', title: '01 / Garage Breach', location: 'THE SAFEHOUSE', brief: 'Hold the workshop. Corporate retrieval team is at the roller door.', reward: 180, xp: 60 },
  { id: 'relay-yard', title: '02 / Dead Relay', location: 'SOUTH DOCKS', brief: 'Recover the encrypted relay before the security sweep closes in.', reward: 260, xp: 80 },
  { id: 'skyhook', title: '03 / Skyhook', location: 'ROOFTOP EXTRACTION', brief: 'Keep the uplink alive until the rotorcraft can lift the crew out.', reward: 400, xp: 120 }
]);

const BLOCKED = new Set([
  '2,4','2,5','2,6','3,4','3,5','3,6','4,4','4,5','4,6', // vehicle + lift
  '5,1','6,1','7,1','8,1','6,2','7,2', // workbench
  '12,3','13,3','14,3','12,4','13,4','14,4','12,6','13,6','14,6','12,7','13,7','14,7' // rotorcraft bay
]);

const clone = value => structuredClone(value);
const dist = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
const alive = unit => unit.hp > 0;
const getWeapon = id => WEAPONS[id] || WEAPONS['pulse-carbine'];

function crewUnit(id, name, role, x, y, weaponId, accent, ability, motto) {
  const weapon = getWeapon(weaponId);
  return { id, name, role, x, y, hp: 100, maxHp: 100, ap: 2, level: 1, xp: 0, skillPoints: 0,
    armor: 0, accuracyBonus: 0, damageBonus: 0, apBonus: 0, weaponId, weapon: clone(weapon), ammo: weapon.mag,
    ability, motto, appearance: { accent, visor: 'teal', hair: 'close-crop', jacket: 'field' }, upgrades: [] };
}

function spawnEnemies(missionIndex) {
  const extra = missionIndex > 0 ? missionIndex : 0;
  const base = [
    { id: 'corp-1', name: 'Contract Guard', kind: 'guard', x: 11, y: 3, hp: 34 + extra * 4, maxHp: 34 + extra * 4, damage: 8 + extra, range: 5, accuracy: 0.62, armor: 1 },
    { id: 'corp-2', name: 'Breach Specialist', kind: 'guard', x: 11, y: 5, hp: 31 + extra * 4, maxHp: 31 + extra * 4, damage: 9 + extra, range: 4, accuracy: 0.67, armor: 0 },
    { id: 'drone-1', name: 'Watchdog Drone', kind: 'drone', x: 14, y: 5, hp: 26 + extra * 3, maxHp: 26 + extra * 3, damage: 7 + extra, range: 6, accuracy: 0.7, armor: 2 }
  ];
  if (missionIndex > 0) base.push({ id: `heavy-${missionIndex}`, name: 'Armoured Enforcer', kind: 'heavy', x: 14, y: 1, hp: 48 + extra * 4, maxHp: 48 + extra * 4, damage: 12 + extra, range: 4, accuracy: 0.58, armor: 3 });
  if (missionIndex > 1) base.push({ id: 'drone-2', name: 'Hunter Drone', kind: 'drone', x: 10, y: 2, hp: 32, maxHp: 32, damage: 10, range: 6, accuracy: 0.72, armor: 2 });
  return base;
}

export function createGame() {
  return {
    version: 1, missionIndex: 0, unlockedMissions: 1, missionComplete: false, phase: 'player', turn: 1,
    selectedId: 'nico', credits: 650, log: ['GARAGE 09 // perimeter breached. Crew, move.'],
    crew: [
      crewUnit('nico', 'Nico', 'RIGGER', 7, 4, 'pulse-carbine', '#50e5dc', 'DRONE PULSE', 'The machine is only as smart as its pilot.'),
      crewUnit('mara', 'Mara', 'STREET SAMURAI', 7, 6, 'scattergun', '#f0b25c', 'BREACH SHOT', 'Make the first move count.'),
      crewUnit('byte', 'Byte', 'DECKER', 9, 6, 'smart-pistol', '#c487ff', 'JAM SIGNAL', 'If it has a signal, it has a weakness.')
    ],
    enemies: spawnEnemies(0)
  };
}

function unitById(state, id) { return state.crew.find(u => u.id === id); }
function enemyById(state, id) { return state.enemies.find(e => e.id === id); }
function message(state, text) { state.message = text; state.log = [text, ...(state.log || [])].slice(0, 8); }
function gainXp(unit, amount) {
  unit.xp += amount;
  const next = 100 * unit.level;
  if (unit.xp >= next) { unit.level += 1; unit.skillPoints += 1; unit.maxHp += 10; unit.hp = Math.min(unit.maxHp, unit.hp + 10); }
}
function objectiveClear(state) {
  if (state.enemies.some(alive)) return;
  if (!state.missionComplete) {
    state.missionComplete = true;
    const mission = MISSIONS[Math.min(state.missionIndex, MISSIONS.length - 1)];
    state.credits += mission.reward;
    for (const unit of state.crew) gainXp(unit, mission.xp);
    state.unlockedMissions = Math.max(state.unlockedMissions, Math.min(MISSIONS.length, state.missionIndex + 2));
    message(state, `${mission.title} complete. +${mission.reward} ¥ and ${mission.xp} crew XP.`);
  }
}

function move(state, action) {
  const unit = unitById(state, action.actorId);
  if (!unit || !alive(unit) || unit.ap < 1) return message(state, 'No action point available.');
  const x = Number(action.x), y = Number(action.y);
  if (!Number.isInteger(x) || !Number.isInteger(y) || x < 0 || x >= GRID.cols || y < 0 || y >= GRID.rows) return message(state, 'Outside the tactical grid.');
  const target = { x, y };
  const occupied = [...state.crew, ...state.enemies].some(u => u.id !== unit.id && alive(u) && u.x === x && u.y === y);
  if (BLOCKED.has(`${x},${y}`) || occupied) return message(state, 'Tile blocked or occupied.');
  if (dist(unit, target) < 1 || dist(unit, target) > 3) return message(state, 'Move range: up to 3 tiles.');
  unit.x = x; unit.y = y; unit.ap -= 1; state.selectedId = unit.id;
  message(state, `${unit.name} moved. 1 AP spent.`);
}

function attack(state, action) {
  const unit = unitById(state, action.actorId);
  const enemy = enemyById(state, action.targetId);
  if (!unit || !alive(unit) || unit.ap < 1) return message(state, 'No action point available.');
  if (!enemy || !alive(enemy)) return message(state, 'Target is already down.');
  const weapon = getWeapon(unit.weaponId);
  if (dist(unit, enemy) > weapon.range) return message(state, `${weapon.name}: target out of range (${weapon.range}).`);
  if (unit.ammo <= 0 && weapon.kind !== 'Melee') return message(state, 'Magazine dry. Reload before firing.');
  unit.ap -= 1;
  const roll = Number.isFinite(action.roll) ? action.roll : Math.random();
  if (roll > Math.min(0.98, weapon.accuracy + unit.accuracyBonus)) {
    message(state, `${unit.name} missed ${enemy.name}.`);
    return state;
  }
  if (weapon.kind !== 'Melee') unit.ammo -= 1;
  const damage = Math.max(1, weapon.damage + unit.damageBonus - enemy.armor);
  enemy.hp = Math.max(0, enemy.hp - damage);
  message(state, `${unit.name} hit ${enemy.name} for ${damage}.`);
  if (!alive(enemy)) {
    gainXp(unit, 25);
    message(state, `${enemy.name} neutralized. ${unit.name} gains 25 XP${unit.level > 1 ? ' — LEVEL UP.' : '.'}`);
  }
  objectiveClear(state);
}

function enemyPhase(state, action) {
  state.phase = 'enemy';
  for (const enemy of state.enemies.filter(alive)) {
    const targets = state.crew.filter(alive).sort((a, b) => dist(a, enemy) - dist(b, enemy));
    const target = targets[0];
    if (!target) break;
    if (dist(enemy, target) <= enemy.range) {
      const roll = Number.isFinite(action.roll) ? action.roll : Math.random();
      if (roll <= enemy.accuracy) {
        const damage = Math.max(1, enemy.damage - target.armor);
        target.hp = Math.max(0, target.hp - damage);
        message(state, `${enemy.name} hits ${target.name} for ${damage}.`);
      } else message(state, `${enemy.name} misses ${target.name}.`);
    } else {
      const options = [
        { x: enemy.x + Math.sign(target.x - enemy.x), y: enemy.y },
        { x: enemy.x, y: enemy.y + Math.sign(target.y - enemy.y) }
      ].filter(p => p.x >= 0 && p.x < GRID.cols && p.y >= 0 && p.y < GRID.rows && !BLOCKED.has(`${p.x},${p.y}`));
      const next = options.find(p => ![...state.crew, ...state.enemies].some(u => u.id !== enemy.id && alive(u) && u.x === p.x && u.y === p.y));
      if (next) { enemy.x = next.x; enemy.y = next.y; }
    }
  }
  if (state.crew.every(u => !alive(u))) { state.phase = 'defeat'; message(state, 'Crew down. Reload the last save or restart the run.'); return; }
  state.turn += 1; state.phase = 'player';
  for (const unit of state.crew) if (alive(unit)) unit.ap = Math.min(3, 2 + unit.apBonus);
}

function applyAction(state, action) {
  const unit = unitById(state, action.actorId);
  if (action.type === 'move') return move(state, action);
  if (action.type === 'attack') return attack(state, action);
  if (action.type === 'ability') {
    const enemy = enemyById(state, action.targetId);
    if (!unit || !alive(unit) || unit.ap < 2) return message(state, 'Class ability costs 2 AP.');
    if (!enemy || !alive(enemy)) return message(state, 'Select a live target.');
    const spec = unit.role === 'RIGGER' ? { range: 8, damage: 20, label: 'Drone Pulse' }
      : unit.role === 'STREET SAMURAI' ? { range: 3, damage: 30, label: 'Breach Shot' }
      : { range: 7, damage: 13, label: 'Signal Jam' };
    if (dist(unit, enemy) > spec.range) return message(state, `${spec.label}: target out of range (${spec.range}).`);
    unit.ap -= 2;
    const damage = Math.max(1, spec.damage + unit.damageBonus - Math.max(0, enemy.armor - 1));
    enemy.hp = Math.max(0, enemy.hp - damage);
    if (unit.role === 'DECKER') enemy.accuracy = Math.max(0.2, enemy.accuracy - 0.15);
    message(state, `${unit.name} uses ${spec.label} for ${damage} damage.`);
    if (!alive(enemy)) { gainXp(unit, 25); message(state, `${enemy.name} neutralized by ${spec.label}.`); }
    objectiveClear(state); return state;
  }
  if (action.type === 'endTurn') {
    if (state.missionComplete) return message(state, 'Mission cleared. Choose the next contract.');
    enemyPhase(state, action); return state;
  }
  if (action.type === 'equipWeapon') {
    if (!unit || !WEAPONS[action.weaponId]) return message(state, 'Weapon unavailable.');
    unit.weaponId = action.weaponId; unit.weapon = clone(getWeapon(action.weaponId)); unit.ammo = unit.weapon.mag;
    message(state, `${unit.name} equipped ${unit.weapon.name}.`); return state;
  }
  if (action.type === 'buyUpgrade') {
    const upgrade = UPGRADES[action.upgradeId];
    if (!unit || !upgrade) return message(state, 'Upgrade unavailable.');
    if (unit.upgrades.includes(upgrade.id)) return message(state, 'Upgrade already installed.');
    if (state.credits < upgrade.cost) return message(state, 'Not enough ¥ for that upgrade.');
    state.credits -= upgrade.cost; unit.upgrades.push(upgrade.id);
    for (const [key, value] of Object.entries(upgrade.effect)) unit[key] = (unit[key] || 0) + value;
    message(state, `${upgrade.name} installed on ${unit.name}.`); return state;
  }
  if (action.type === 'spendSkill') {
    if (!unit || unit.skillPoints < 1) return message(state, 'No skill point available.');
    const gains = { aim: ['accuracyBonus', 0.08], armor: ['armor', 2], power: ['damageBonus', 3], vitality: ['maxHp', 15] };
    const gain = gains[action.skill];
    if (!gain) return message(state, 'Unknown skill.');
    unit.skillPoints -= 1; unit[gain[0]] = (unit[gain[0]] || 0) + gain[1];
    if (action.skill === 'vitality') { unit.hp += 15; }
    message(state, `${unit.name} trained ${action.skill}.`); return state;
  }
  if (action.type === 'setAppearance') {
    if (!unit || !action.patch || typeof action.patch !== 'object') return message(state, 'Appearance unavailable.');
    const allowed = ['accent', 'visor', 'hair', 'jacket'];
    for (const key of allowed) if (typeof action.patch[key] === 'string') unit.appearance[key] = action.patch[key].slice(0, 32);
    message(state, `${unit.name}'s field look updated.`); return state;
  }
  if (action.type === 'nextMission') {
    if (!state.missionComplete) return message(state, 'Finish the current contract first.');
    const nextIndex = Number.isInteger(action.missionIndex) ? action.missionIndex : state.missionIndex + 1;
    if (nextIndex < 0 || nextIndex >= state.unlockedMissions || nextIndex >= MISSIONS.length) return message(state, 'Contract locked.');
    state.missionIndex = nextIndex; state.enemies = spawnEnemies(nextIndex); state.missionComplete = false;
    state.phase = 'player'; state.turn = 1;
    for (const unit of state.crew) { unit.x = unit.id === 'nico' ? 7 : unit.id === 'mara' ? 7 : 9; unit.y = unit.id === 'nico' ? 4 : 6; unit.hp = unit.maxHp; unit.ap = Math.min(3, 2 + unit.apBonus); unit.ammo = unit.weapon.mag; }
    message(state, `${MISSIONS[nextIndex].title} // ${MISSIONS[nextIndex].brief}`); return state;
  }
  if (action.type === 'reload') {
    if (!unit) return message(state, 'Operative unavailable.');
    unit.ammo = unit.weapon.mag; unit.ap = Math.max(0, unit.ap - 1); message(state, `${unit.name} reloads ${unit.weapon.name}.`); return state;
  }
  return message(state, 'Unknown command.');
}

export function reduceGame(state, action) {
  const next = clone(state);
  if (!action || typeof action.type !== 'string') return next;
  if (next.phase !== 'player' && action.type !== 'endTurn') return message(next, 'Wait for the player phase.'), next;
  return applyAction(next, action) || next;
}

export function saveGame(state) { return JSON.stringify({ schema: 1, state }); }
export function loadGame(raw) {
  const decoded = typeof raw === 'string' ? JSON.parse(raw) : raw;
  const state = decoded?.schema === 1 ? decoded.state : decoded;
  if (!state || state.version !== 1 || !Array.isArray(state.crew) || !Array.isArray(state.enemies)) throw new Error('Invalid save data');
  return clone(state);
}

export function blockedTiles() { return [...BLOCKED].map(item => item.split(',').map(Number)); }
