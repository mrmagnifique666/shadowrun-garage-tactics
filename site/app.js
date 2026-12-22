import { createGame, reduceGame, saveGame, loadGame, WEAPONS, UPGRADES, MISSIONS, blockedTiles } from './game-engine.js';

const SAVE_KEY = 'garage-run-save-v1';
let state = (() => { try { const raw = localStorage.getItem(SAVE_KEY); return raw ? loadGame(raw) : createGame(); } catch { return createGame(); } })();
let tab = 'brief';
let mode = 'select';
let modalDismissed = false;
const $ = (s, root = document) => root.querySelector(s);
const $$ = (s, root = document) => [...root.querySelectorAll(s)];
const escapeHtml = value => String(value).replace(/[&<>"']/g, c => ({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;' }[c]));
const selected = () => state.crew.find(u => u.id === state.selectedId) || state.crew[0];
const alive = u => u.hp > 0;
const byId = id => state.crew.find(u => u.id === id);
const enemyById = id => state.enemies.find(u => u.id === id);
const barWidth = (hp, max) => `${Math.max(0, Math.min(100, Math.round(hp / max * 100)))}%`;

function persist() {
  try { localStorage.setItem(SAVE_KEY, saveGame(state)); $('#saveStatus').textContent = 'SYNCED'; }
  catch { $('#saveStatus').textContent = 'SAVE ERROR'; }
}
function dispatch(action) { state = reduceGame(state, action); persist(); render(); }
function selectRunner(id) { state.selectedId = id; mode = 'select'; render(); }
function tokenMarkup(u, hostile = false) {
  const accent = hostile ? '#ff736b' : (u.appearance?.accent || '#56ded4');
  const icon = hostile ? (u.kind === 'drone' ? '◈' : '×') : (u.id === 'nico' ? '⚙' : u.id === 'mara' ? '⚔' : '⌘');
  return `<button class="token ${hostile ? 'enemy' : 'player'} ${alive(u) ? '' : 'dead'} ${!hostile && state.selectedId === u.id ? 'selected' : ''}" style="--x:${u.x};--y:${u.y};--accent:${accent}" data-token="${u.id}" aria-label="${escapeHtml(u.name)} ${hostile ? `hostile ${u.hp} HP` : `${u.role}, ${u.hp} HP, ${u.ap} AP`}" title="${escapeHtml(u.name)} • ${u.hp} HP">
    ${icon}<span class="token-label">${escapeHtml(hostile ? u.name.toUpperCase() : u.name.toUpperCase())}</span><span class="token-hp"><span style="width:${barWidth(u.hp,u.maxHp)}"></span></span>
  </button>`;
}
function renderBoard() {
  const grid = $('#grid');
  const blocked = new Set(blockedTiles().map(([x,y]) => `${x},${y}`));
  grid.innerHTML = Array.from({length:9},(_,y)=>Array.from({length:16},(_,x)=>`<button class="cell ${blocked.has(`${x},${y}`)?'blocked':''} ${mode==='move'?'mode-move':''} ${mode==='attack'||mode==='ability'?'mode-attack':''}" data-x="${x}" data-y="${y}" aria-label="Grid ${x+1}, ${y+1}" title="${x+1},${y+1}"></button>`).join('')).join('');
  $('#tokens').innerHTML = [...state.crew.map(u=>tokenMarkup(u)), ...state.enemies.map(e=>tokenMarkup(e,true))].join('');
  $('#coordReadout').textContent = mode === 'move' ? 'MODE // MOVE' : mode === 'attack' ? 'MODE // FIRE' : mode === 'ability' ? 'MODE // CLASS SKILL' : 'GRID // READY';
}
function renderCrew() {
  $('#crewList').innerHTML = state.crew.map(u => `<button class="crew-card ${state.selectedId===u.id?'selected':''} ${alive(u)?'':'down'}" data-crew="${u.id}" style="--accent:${u.appearance.accent}">
    <span class="portrait">${u.id==='nico'?'⚙':u.id==='mara'?'⚔':'⌘'}</span><span><span class="crew-name">${escapeHtml(u.name)}</span><span class="crew-role">${escapeHtml(u.role)}</span><span class="hp-track"><span class="hp-fill" style="width:${barWidth(u.hp,u.maxHp)}"></span></span><span class="ap-pips">${[0,1,2].map(i=>`<i class="ap-pip ${i<u.ap?'on':''}"></i>`).join('')}</span></span><span class="crew-level">L${u.level}</span>
  </button>`).join('');
}
function renderBrief() {
  const mission = MISSIONS[state.missionIndex];
  const hostiles = state.enemies.filter(alive);
  return `<div class="mission-kicker">${escapeHtml(mission.location)} / ${state.missionIndex+1} OF ${MISSIONS.length}</div>
    <p class="mission-brief">${escapeHtml(mission.brief)}</p>
    <div class="objective-card"><strong>PRIMARY // SECURE THE GARAGE</strong><p>Neutralize the hostile response team. Use cover, split AP, and keep the crew alive.</p></div>
    <div class="section-label">HOSTILES // ${hostiles.length} ACTIVE</div>
    ${hostiles.length ? hostiles.map(e=>`<div class="enemy-row"><span>◈ ${escapeHtml(e.name)}</span><b>${e.hp} HP</b></div>`).join('') : '<div class="enemy-row"><span>Area clear</span><b>SECURE</b></div>'}
    <div class="section-label">COMMS // RECENT</div><div class="log-list">${(state.log||[]).slice(0,5).map(line=>`<div class="log-entry">${escapeHtml(line)}</div>`).join('')}</div>`;
}
function renderGear() {
  const u = selected();
  return `<div class="mission-kicker">${escapeHtml(u.name)} // ${escapeHtml(u.role)}</div>
    <div class="gear-field"><label for="weaponSelect">PRIMARY WEAPON</label><select id="weaponSelect">${Object.values(WEAPONS).map(w=>`<option value="${w.id}" ${u.weaponId===w.id?'selected':''}>${w.name} / DMG ${w.damage} / RNG ${w.range}</option>`).join('')}</select></div>
    <div class="objective-card"><strong>${escapeHtml(u.weapon.name)}</strong><p>${escapeHtml(u.weapon.kind)} • ${u.weapon.damage+u.damageBonus} damage • ${u.weapon.range} tiles • ammo ${u.ammo}/${u.weapon.mag}</p></div>
    <div class="section-label">CYBERWARE // ¥${state.credits}</div>
    ${Object.values(UPGRADES).map(up=>{const installed=u.upgrades.includes(up.id);return `<div class="gear-card"><div class="gear-card-head"><span>${escapeHtml(up.name)}</span><span>${installed?'INSTALLED':`¥${up.cost}`}</span></div><p>${escapeHtml(up.description)}</p><button data-upgrade="${up.id}" ${installed||state.credits<up.cost?'disabled':''}>${installed?'INSTALLED':state.credits<up.cost?'NEED CREDITS':'INSTALL'}</button></div>`}).join('')}
    <div class="section-label">SKILL POINTS // ${u.skillPoints}</div><div class="skill-grid">${[['aim','AIM +8%'],['armor','ARMOR +2'],['power','POWER +3'],['vitality','VITALITY +15']].map(([skill,label])=>`<button class="skill-btn" data-skill="${skill}" ${u.skillPoints<1?'disabled':''}><span>${label}</span><b>+</b></button>`).join('')}</div>`;
}
function renderLook() {
  const u = selected();
  return `<div class="mission-kicker">FIELD PROFILE // ${escapeHtml(u.name)}</div>
    <div class="objective-card"><strong>VISUAL SIGNATURE</strong><p>Cosmetic changes are local to this browser save. They do not affect combat stats.</p></div>
    <div class="look-row"><label for="accentColor">ARMOR ACCENT</label><input class="look-color" type="color" id="accentColor" value="${escapeHtml(u.appearance.accent)}"></div>
    <div class="look-row"><label for="visorSelect">VISOR TINT</label><select id="visorSelect">${['teal','amber','magenta','ice'].map(v=>`<option ${u.appearance.visor===v?'selected':''}>${v}</option>`).join('')}</select></div>
    <div class="look-row"><label for="hairSelect">HAIR / HELMET</label><select id="hairSelect">${['close-crop','undercut','long','shaved','sealed helmet'].map(v=>`<option ${u.appearance.hair===v?'selected':''}>${v}</option>`).join('')}</select></div>
    <div class="look-row"><label for="jacketSelect">FIELD JACKET</label><select id="jacketSelect">${['field','stealth','armored','street'].map(v=>`<option ${u.appearance.jacket===v?'selected':''}>${v}</option>`).join('')}</select></div>
    <div class="look-tip">Crew tokens and panels update immediately. Pick a palette that reads clearly against the garage floor.</div>`;
}
function renderIntel() {
  $$('.tab').forEach(b=>b.classList.toggle('active',b.dataset.tab===tab));
  const content = tab==='brief' ? renderBrief() : tab==='loadout' ? renderGear() : renderLook();
  $('#intelContent').innerHTML = content;
  $('#intelContent').onchange = e => {
    const u = selected();
    if (e.target.id==='weaponSelect') dispatch({type:'equipWeapon',actorId:u.id,weaponId:e.target.value});
    if (e.target.id==='accentColor') dispatch({type:'setAppearance',actorId:u.id,patch:{accent:e.target.value}});
    if (e.target.id==='visorSelect') dispatch({type:'setAppearance',actorId:u.id,patch:{visor:e.target.value}});
    if (e.target.id==='hairSelect') dispatch({type:'setAppearance',actorId:u.id,patch:{hair:e.target.value}});
    if (e.target.id==='jacketSelect') dispatch({type:'setAppearance',actorId:u.id,patch:{jacket:e.target.value}});
  };
  $('#intelContent').onclick = e => {
    const upgrade=e.target.closest('[data-upgrade]'); if(upgrade) dispatch({type:'buyUpgrade',actorId:selected().id,upgradeId:upgrade.dataset.upgrade});
    const skill=e.target.closest('[data-skill]'); if(skill) dispatch({type:'spendSkill',actorId:selected().id,skill:skill.dataset.skill});
  };
}
function renderActive() {
  const u = selected();
  $('#activeOperative').innerHTML = `<span class="portrait" style="--accent:${u.appearance.accent}">${u.id==='nico'?'⚙':u.id==='mara'?'⚔':'⌘'}</span><span class="active-copy"><strong>${escapeHtml(u.name)} / L${u.level}</strong><span>${escapeHtml(u.role)} • ${escapeHtml(u.weapon.name)}</span><span class="stat-line">HP <b>${u.hp}/${u.maxHp}</b> AP <b>${u.ap}</b> MAG <b>${u.ammo}/${u.weapon.mag}</b> XP <b>${u.xp}</b></span></span>`;
  $$('.action-btn').forEach(b=>b.classList.toggle('active',b.dataset.mode===mode));
  $$('.action-btn[data-mode]').forEach(b=>b.disabled=!alive(u)||state.missionComplete||u.ap<(b.dataset.mode==='ability'?2:1));
  $('#reloadBtn').disabled=!alive(u)||u.ap<1||state.missionComplete;
  $('#endTurnBtn').disabled=state.missionComplete||state.phase!=='player';
}
function renderModal() {
  if (!state.missionComplete || modalDismissed) { $('#modalRoot').innerHTML=''; return; }
  const final = state.missionIndex >= MISSIONS.length-1;
  $('#modalRoot').innerHTML = `<div class="modal-card"><div class="big-icon">${final?'✦':'✓'}</div><div class="mission-kicker">${final?'RUN COMPLETE':'CONTRACT SECURED'}</div><h2>${final?'THE GARAGE IS CLEAR':'GOOD WORK, CREW.'}</h2><p>${final?'Three contracts. One crew. The sprawl can wait until tomorrow.':`Contract ${state.missionIndex+1} is complete. The next job is unlocked; spend your credits and tune the crew before rolling out.`}</p><div class="modal-actions">${final?'<button class="primary" id="restartAfterRun">NEW RUN</button>':`<button class="primary" id="nextMissionBtn">NEXT CONTRACT →</button>`}<button id="closeModalBtn">STAY HERE</button></div></div>`;
  $('#nextMissionBtn')?.addEventListener('click',()=>{modalDismissed=false;dispatch({type:'nextMission',missionIndex:state.missionIndex+1});});
  $('#restartAfterRun')?.addEventListener('click',newRun);
  $('#closeModalBtn')?.addEventListener('click',()=>{modalDismissed=true;$('#modalRoot').innerHTML='';});
}
function render() {
  const mission = MISSIONS[state.missionIndex];
  $('#credits').textContent = state.credits;
  $('#contractChip').textContent = `CONTRACT ${String(state.missionIndex+1).padStart(2,'0')} / ${MISSIONS.length}`;
  $('#turnChip').textContent = `TURN ${String(state.turn).padStart(2,'0')}`;
  $('#locationLabel').textContent = mission.location;
  $('#missionTitle').textContent = mission.title;
  $('#gameMessage').textContent = state.message || (mode==='move'?'Choose a highlighted tile within 3 steps.':mode==='attack'?'Click a hostile to fire.':'Select an operative. The first guard is in range.');
  renderCrew(); renderBoard(); renderIntel(); renderActive(); renderModal();
}
function newRun() {
  if (!window.confirm('Start over? This replaces the local garage save.')) return;
  state = createGame(); mode='select'; tab='brief'; modalDismissed=false; persist(); render();
}

$('#crewList').addEventListener('click',e=>{const card=e.target.closest('[data-crew]');if(card)selectRunner(card.dataset.crew);});
$('#grid').addEventListener('click',e=>{const cell=e.target.closest('[data-x]');if(!cell)return;if(mode==='move') {dispatch({type:'move',actorId:selected().id,x:Number(cell.dataset.x),y:Number(cell.dataset.y)});mode='select';render();}});
$('#tokens').addEventListener('click',e=>{const token=e.target.closest('[data-token]');if(!token)return;const id=token.dataset.token;if(byId(id)){selectRunner(id);return;}const target=enemyById(id);if(!target||!alive(target))return;if(mode==='ability')dispatch({type:'ability',actorId:selected().id,targetId:id});else if(mode==='attack')dispatch({type:'attack',actorId:selected().id,targetId:id});else {mode='attack';state.message=`Target selected: ${target.name}. Click FIRE, then target again.`;render();}});
$$('.action-btn[data-mode]').forEach(b=>b.addEventListener('click',()=>{mode=b.dataset.mode;render();}));
$('#reloadBtn').addEventListener('click',()=>dispatch({type:'reload',actorId:selected().id}));
$('#endTurnBtn').addEventListener('click',()=>{mode='select';dispatch({type:'endTurn'});});
$$('.tab').forEach(b=>b.addEventListener('click',()=>{tab=b.dataset.tab;renderIntel();}));
$('#saveBtn').addEventListener('click',()=>{persist();state.message='Run saved to this browser.';render();});
$('#newRunBtn').addEventListener('click',newRun);
$('#board').addEventListener('mousemove',e=>{const rect=$('#board').getBoundingClientRect();const x=Math.min(16,Math.max(1,Math.ceil((e.clientX-rect.left)/rect.width*16)));const y=Math.min(9,Math.max(1,Math.ceil((e.clientY-rect.top)/rect.height*9)));$('#coordReadout').textContent=`GRID // ${String(x).padStart(2,'0')}:${String(y).padStart(2,'0')} / ${mode.toUpperCase()}`;});

render();
