'use strict';
// THE NARRATOR: Bleach engine (phase 1). Everything persists in db.data (users[].bleach, hogyoku, bleachBattles).
const db = require('./db');
const rnd = n => Math.floor(Math.random() * n);
const pick = a => a[rnd(a.length)];
const HOGYOKU_MAX = 20;

// name, spec, weapon, rarity, type, base atk, shikai ability, ultimate (name, kind), passive, weakness, bonuses {atk,def,hp,rei,crit}
const F = [
  ['kuchiki', 'Kuchiki Clan', 'Kido Mastery, nobility, precision', 'Senbonzakura', 'Legendary', 'Blade swarm', 'Senbonzakura Kageyoshi', 'bankai', 'Noble Pressure', 'Low raw HP', { atk: 0, def: 2, hp: -10, rei: 12, crit: 3 }],
  ['shihouin', 'Shihouin Clan', 'Flash Step, assassination, speed', 'Speed-Type Blade', 'Rare', 'Shunpo', 'Flash Goddess Form', 'bankai', 'Shunpo Mastery', 'Fragile defense', { atk: 2, def: -2, hp: -10, rei: 0, crit: 8 }],
  ['shiba', 'Shiba Clan', 'Explosive Kido, raw power', 'Zangetsu-Style Blade', 'Rare', 'Explosion', 'Explosive Wave Bankai', 'bankai', 'Explosion Release', 'Reiatsu hungry', { atk: 5, def: -1, hp: 0, rei: -8, crit: 2 }],
  ['kurosaki', 'Kurosaki Clan', 'Hybrid Soul Reaper, Hollow, Quincy', 'Zangetsu', 'Legendary', 'Getsuga', 'Tensa Zangetsu', 'bankai', 'Hybrid Soul', 'Unstable spirit', { atk: 3, def: 0, hp: 10, rei: 5, crit: 4 }],
  ['urahara', 'Urahara Clan', 'Invention, strategy, tactics', 'Benihime', 'Legendary', 'Blood-red reversal', 'Kannonbiraki Benihime Aratame', 'bankai', 'Tactical Analysis', 'Weak melee', { atk: -1, def: 1, hp: 0, rei: 10, crit: 6 }],
  ['zaraki', 'Zaraki Division (Squad 11)', 'Pure strength, brutal combat', 'Nozarashi', 'Epic', 'Berserker', 'Nozarashi Demon Form', 'bankai', 'Berserker State', 'No Kido', { atk: 7, def: 1, hp: 20, rei: -12, crit: 2 }],
  ['hitsugaya', 'Hitsugaya Division (Squad 10)', 'Ice, defense, elemental control', 'Hyorinmaru', 'Legendary', 'Ice Prison', 'Daiguren Hyorinmaru', 'bankai', 'Frozen Battlefield', 'Slow start', { atk: 1, def: 4, hp: 10, rei: 5, crit: 1 }],
  ['kyoraku', 'Kyoraku Division (Squad 8)', 'Games, dual blades, trickery', 'Katen Kyokotsu', 'Legendary', 'Game Rules', 'Katen Kyokotsu: Karamatsu Shinju', 'bankai', 'Fate Manipulation', 'Unreliable luck', { atk: 1, def: 1, hp: 5, rei: 5, crit: 5 }],
  ['espada', 'Espada / Hollow Faction', 'Cero, regeneration, Resurreccion', 'Hollow Mask', 'Epic', 'Cero Blast', 'Resurreccion Release', 'resurreccion', 'Hollow Regeneration', 'Soul Reaper Soul Reapers', { atk: 4, def: 1, hp: 15, rei: 5, crit: 3 }],
  ['quincy', 'Quincy Clan', 'Reishi arrows, ranged weaponry', 'Spirit Bow', 'Epic', 'Spirit Arrow', 'Vollstandig Soul Awakening', 'vollstandig', 'Blut Defense', 'Low HP', { atk: 3, def: 2, hp: -5, rei: 8, crit: 5 }],
  ['visored', 'Visored Faction', 'Hollow mask and Soul Reaper hybrid', null, 'Epic', 'Mask Activation', 'Hollow Mask + Bankai', 'bankai', 'Hybrid Soul Awakening', 'Instability', { atk: 4, def: 0, hp: 5, rei: 4, crit: 5 }],
  ['ukitake', 'Ukitake Division (Squad 13)', 'Dual blades, absorption, reflection', 'Sogyo no Kotowari', 'Legendary', 'Energy Absorption', 'Mimihagi Blessing', 'bankai', 'Spiritual Reflection', 'Frail body', { atk: 0, def: 3, hp: -10, rei: 10, crit: 2 }],
].map(r => ({ id: r[0], name: r[1], spec: r[2], weapon: r[3], rarity: r[4], ability: r[5], ultimate: r[6], kind: r[7], passive: r[8], weakness: r[9], b: r[10] }));
const RANDOM_BLADES = ['Tobiume', 'Suzumushi', 'Shinso', 'Haineko', 'Ryujin Jakka', 'Tenken', 'Gonryomaru', 'Hozukimaru'];
const RANKS = [[1, 'Unseated'], [10, 'Seated Officer'], [25, 'Lieutenant Candidate'], [45, 'Lieutenant'], [70, 'Captain Candidate'], [100, 'Captain']];
const byId = id => F.find(f => f.id === id);
const fmt = n => Math.floor(n).toLocaleString('en-US');

function p(u) { return u && u.bleach && u.bleach.v ? u.bleach : null; }
function levelOf(b) { return Math.min(150, 1 + Math.floor(Math.sqrt(b.xp / 20))); }
function rankOf(b) { let r = RANKS[0][1]; RANKS.forEach(x => { if (levelOf(b) >= x[0]) r = x[1]; }); return r; }
function maxes(b) { const f = byId(b.faction), L = levelOf(b); return { hp: 100 + L * 12 + f.b.hp, rei: 500 + L * 60 + f.b.rei * 20 - (b.contract === 'frail' ? 150 : 0) }; }

function awaken(u, factionId) {
  if (p(u)) return { ok: false, msg: 'Your soul is already awakened. Faction and Zanpakuto are permanent.' };
  const f = factionId ? byId(String(factionId).toLowerCase()) : pick(F);
  if (!f) return { ok: false, msg: 'Unknown faction. See .factions' };
  const blade = f.weapon || pick(RANDOM_BLADES);
  const b = u.bleach = { v: 1, faction: f.id, xp: 0, rp: 500, hp: 0, rei: 0, wins: 0, losses: 0, kills: 0, fragments: 0, squad: null, at: Date.now(),
    zan: { name: blade, rarity: f.rarity, level: 1, mastery: 0, shikai: false, bankai: 'sealed', bankaiAt: 0 }, cd: {}, claimed: {}, missions: {}, inv: {}, history: [] };
  const m = maxes(b); b.hp = m.hp; b.rei = m.rei; db.save();
  return { ok: true, f, b };
}
function regen(b) { const m = maxes(b), now = Date.now(); const dt = Math.max(0, now - (b.regenAt || now)); b.rei = Math.min(m.rei, b.rei + Math.floor(dt / 1000 / 6) * (1 + Math.floor(levelOf(b) / 20))); b.regenAt = now; return b.rei; }
function gainXp(b, n) { const before = levelOf(b); b.xp += n; const after = levelOf(b); if (after > before) { const m = maxes(b); b.hp = m.hp; } return after > before ? after : 0; }
function cdLeft(b, k) { return Math.max(0, ((b.cd[k] || 0) - Date.now())); }
const mins = ms => Math.ceil(ms / 60000) + ' min';

// ---- Shikai / Bankai ----
function shikai(b) {
  const z = b.zan; if (z.shikai) return { ok: false, msg: 'Your Zanpakuto is already awakened.' };
  if (levelOf(b) < 5 || z.mastery < 10) return { ok: false, msg: 'Shikai needs level 5 and Zanpakuto mastery 10 (now level ' + levelOf(b) + ', mastery ' + z.mastery + '). Use .train.' };
  z.shikai = true; db.save(); return { ok: true };
}
function unlockBankai(b) {
  const z = b.zan; if (z.bankai !== 'sealed') return { ok: false, msg: 'Bankai is already ' + z.bankai + '.' };
  const need = { lvl: 30, mastery: 60, rei: 2500 };
  if (!z.shikai) return { ok: false, msg: 'Master Shikai first.' };
  if (levelOf(b) < need.lvl || z.mastery < need.mastery || maxes(b).rei < need.rei) return { ok: false, msg: 'Bankai requires level ' + need.lvl + ', mastery ' + need.mastery + ' and ' + need.rei + ' max Reiatsu. You have level ' + levelOf(b) + ', mastery ' + z.mastery + ', ' + maxes(b).rei + ' Reiatsu.' };
  z.bankai = 'unlocked'; db.save(); return { ok: true };
}
function train(b) {
  const left = cdLeft(b, 'train'); if (left) return { ok: false, msg: 'Your body is still recovering. Wait ' + mins(left) + '.' };
  regen(b); const cost = 100; if (b.rei < cost) return { ok: false, msg: 'Not enough Reiatsu (need ' + cost + ').' };
  b.rei -= cost; b.cd.train = Date.now() + 10 * 60000;
  const dm = 2 + rnd(4); b.zan.mastery = Math.min(100, b.zan.mastery + dm);
  const lv = gainXp(b, 40 + rnd(30)); const rp = 20 + rnd(30); b.rp += rp; db.save();
  return { ok: true, dm, rp, lv };
}
// ---- economy ----
function daily(b) {
  const left = cdLeft(b, 'daily'); if (left) return { ok: false, msg: 'Already claimed. Return in ' + Math.ceil(left / 3600000) + ' h.' };
  const amt = 300 + levelOf(b) * 10; b.cd.daily = Date.now() + 20 * 3600000; b.rp += amt; db.save(); return { ok: true, amt };
}
const SHOP = { potion: { n: 'Soul Candy', price: 120, heal: 60 }, elixir: { n: 'Reiatsu Elixir', price: 150, rei: 300 }, whetstone: { n: 'Spirit Whetstone', price: 400, mastery: 5 } };
function buy(b, id, qty) {
  const it = SHOP[String(id || '').toLowerCase()]; qty = Math.floor(Number(qty || 1));
  if (!it) return { ok: false, msg: 'Invalid item. See .shop' };
  if (!(qty >= 1 && qty <= 20)) return { ok: false, msg: 'Quantity must be 1 to 20.' };
  const cost = it.price * qty; if (b.rp < cost) return { ok: false, msg: 'Not enough RP (need ' + cost + ', have ' + b.rp + ').' };
  b.rp -= cost; b.inv[id] = (b.inv[id] || 0) + qty; db.save(); return { ok: true, it, qty, cost };
}
function use(b, id) {
  const it = SHOP[id]; if (!it || !(b.inv[id] > 0)) return { ok: false, msg: 'You do not own that item.' };
  const m = maxes(b); b.inv[id]--; if (!b.inv[id]) delete b.inv[id];
  if (it.heal) b.hp = Math.min(m.hp, b.hp + it.heal); if (it.rei) b.rei = Math.min(m.rei, b.rei + it.rei); if (it.mastery) b.zan.mastery = Math.min(100, b.zan.mastery + it.mastery);
  db.save(); return { ok: true, it };
}
function heal(b) {
  const left = cdLeft(b, 'heal'); if (left) return { ok: false, msg: 'Soul Healing cooldown: ' + mins(left) + '.' };
  regen(b); const m = maxes(b), cost = 200; if (b.rei < cost) return { ok: false, msg: 'Soul Healing costs ' + cost + ' Reiatsu.' };
  b.rei -= cost; const h = Math.floor(m.hp * 0.35); b.hp = Math.min(m.hp, b.hp + h); b.cd.heal = Date.now() + 5 * 60000; db.save(); return { ok: true, h };
}
// ---- Hogyoku: hard global cap of 20, enforced in one place ----
function hog() { const d = db.data; if (!d.hogyoku) d.hogyoku = { found: [] }; return d.hogyoku; }
function awardFragment(uid, source) {
  const h = hog(); if (h.found.length >= HOGYOKU_MAX) return { ok: false, msg: 'All ' + HOGYOKU_MAX + ' fragments have been discovered.' };
  const n = h.found.length + 1; h.found.push({ n, by: uid, at: Date.now(), src: source || 'unknown' });
  const u = db.data.users[uid]; if (p(u)) u.bleach.fragments++;
  db.save(); return { ok: true, n, complete: h.found.length === HOGYOKU_MAX };
}
// ---- combat ----
function power(b, mode) {
  const f = byId(b.faction), L = levelOf(b), z = b.zan;
  let atk = 12 + L * 2 + z.level * 3 + z.mastery * 0.4 + f.b.atk * 2 + (b.contract === 'berserk' ? 12 : 0);
  if (mode === 'shikai') atk *= 1.3; if (mode === 'bankai') atk *= 1.8; return atk;
}
const defOf = b => 4 + levelOf(b) * 1.2 + byId(b.faction).b.def * 2 + (b.contract === 'ward' ? 8 : 0);
function newBattle(a, bId, chat) {
  const B = db.data.bleachBattles || (db.data.bleachBattles = {});
  return (B[a + '|' + bId] = { a, b: bId, chat, state: 'pending', at: Date.now(), turn: a, hp: {}, rei: {}, mode: {}, defend: {}, cd: {}, log: [] });
}
function findBattle(uid, states) {
  const B = db.data.bleachBattles || {}; const now = Date.now();
  Object.keys(B).forEach(k => { if (now - B[k].at > 15 * 60000) delete B[k]; });
  return Object.values(B).find(x => (x.a === uid || x.b === uid) && states.indexOf(x.state) > -1) || null;
}
function challenge(aId, bId, chat) {
  const A = db.data.users[aId], Bu = db.data.users[bId];
  if (!p(A)) return { ok: false, msg: 'You have not awakened. Use .awaken' };
  if (!Bu || !p(Bu)) return { ok: false, msg: 'That soul has not awakened.' };
  if (aId === bId) return { ok: false, msg: 'You cannot duel yourself.' };
  if (findBattle(aId, ['pending', 'active']) || findBattle(bId, ['pending', 'active'])) return { ok: false, msg: 'One of you is already in a battle or has a pending challenge.' };
  return { ok: true, bt: newBattle(aId, bId, chat) };
}
function start(bt) {
  [bt.a, bt.b].forEach(id => { const b = db.data.users[id].bleach, m = maxes(b); regen(b); bt.hp[id] = b.hp = Math.max(b.hp, Math.ceil(m.hp * 0.5)); bt.rei[id] = b.rei; bt.mode[id] = 'base'; bt.defend[id] = false; bt.cd[id] = 0; });
  bt.state = 'active'; bt.at = Date.now(); db.save();
}
function act(uid, action) {
  const bt = findBattle(uid, ['active']); if (!bt) return { ok: false, msg: 'You are not in an active battle.' };
  if (bt.turn !== uid) return { ok: false, msg: 'It is not your turn.' };
  const foe = bt.a === uid ? bt.b : bt.a, me = db.data.users[uid].bleach, en = db.data.users[foe].bleach;
  let line = '', mode = bt.mode[uid];
  const maxR = maxes(me).rei;
  if (action === 'defend') { bt.defend[uid] = true; bt.rei[uid] = Math.min(maxR, bt.rei[uid] + 120); line = 'braces and gathers Reiatsu (+120).'; }
  else if (action === 'shikai') {
    if (!me.zan.shikai) return { ok: false, msg: 'Your Shikai is not awakened.' }; if (mode !== 'base') return { ok: false, msg: 'You are already released.' };
    if (bt.rei[uid] < 300) return { ok: false, msg: 'Shikai costs 300 Reiatsu.' }; bt.rei[uid] -= 300; bt.mode[uid] = 'shikai'; line = 'calls out ' + me.zan.name + '. Shikai released.';
  } else if (action === 'bankai') {
    if (me.zan.bankai !== 'unlocked' && me.zan.bankai !== 'mastered') return { ok: false, msg: 'Your Bankai is sealed.' }; if (mode === 'bankai') return { ok: false, msg: 'Bankai is already active.' };
    if (bt.rei[uid] < 1200) return { ok: false, msg: 'Bankai costs 1,200 Reiatsu.' }; bt.rei[uid] -= 1200; bt.mode[uid] = 'bankai'; me.zan.bankaiAt = Date.now(); line = 'BANKAI. ' + byId(me.faction).ultimate + ' is released.';
    if (bt.mode[foe] === 'bankai') line += ' BANKAI CLASH! Both releases collide.';
  } else {
    const skill = action === 'skill';
    if (skill) { if (bt.cd[uid] > 0) return { ok: false, msg: 'Skill cooldown: ' + bt.cd[uid] + ' turn(s).' }; if (bt.rei[uid] < 250) return { ok: false, msg: 'Skills cost 250 Reiatsu.' }; bt.rei[uid] -= 250; bt.cd[uid] = 3; }
    let dmg = power(me, mode) * (skill ? 1.5 : 1) * (0.85 + Math.random() * 0.3);
    if (mode === 'bankai' && bt.mode[foe] === 'bankai') dmg *= 1 + (me.zan.mastery - en.zan.mastery) / 400;   // Bankai Clash: mastery decides
    const brk = Math.random() * 100 < 4 + me.zan.mastery / 10 + byId(me.faction).b.crit / 2;
    if (brk) dmg *= 2.2;
    let red = defOf(en); if (bt.defend[foe]) { red *= 2.5; bt.defend[foe] = false; }
    const d = Math.max(1, Math.round(dmg - red)); bt.hp[foe] -= d;
    line = (skill ? 'unleashes ' + byId(me.faction).ability : 'strikes') + ' for ' + d + ' damage.' + (brk ? ' SPIRITUAL BREAK! The defense is shattered.' : '');
  }
  if (action !== 'defend' && action !== 'attack' && action !== 'skill') { /* mode changes cost the turn */ }
  if (bt.cd[uid] > 0 && action !== 'skill') bt.cd[uid]--;
  bt.at = Date.now(); const res = { ok: true, line, bt, uid, foe, over: false };
  if (bt.hp[foe] <= 0) { res.over = true; finish(bt, uid, foe); } else bt.turn = foe;
  db.save(); return res;
}
function finish(bt, win, lose) {
  const W = db.data.users[win].bleach, L = db.data.users[lose].bleach;
  bt.state = 'done'; W.wins++; W.kills++; L.losses++; W.hp = Math.max(1, bt.hp[win]); L.hp = Math.ceil(maxes(L).hp * 0.3);
  W.rei = Math.max(0, bt.rei[win]); L.rei = Math.max(0, bt.rei[lose]); const rp = 150 + levelOf(L) * 5; W.rp += rp; gainXp(W, 80 + levelOf(L) * 4); gainXp(L, 20);
  W.zan.mastery = Math.min(100, W.zan.mastery + 1); bt.rp = rp; W.history.unshift({ vs: lose, r: 'win', t: Date.now() }); L.history.unshift({ vs: win, r: 'loss', t: Date.now() });
  W.history.length = Math.min(W.history.length, 20); L.history.length = Math.min(L.history.length, 20);
  delete db.data.bleachBattles[bt.a + '|' + bt.b];
}
function forfeit(uid) { const bt = findBattle(uid, ['active']); if (!bt) return { ok: false, msg: 'You are not in an active battle.' }; const foe = bt.a === uid ? bt.b : bt.a; bt.hp[uid] = 0; finish(bt, foe, uid); db.save(); return { ok: true, bt, foe }; }
function leaderboard(n) { return Object.values(db.data.users).filter(u => p(u)).sort((a, b) => b.bleach.wins - a.bleach.wins || b.bleach.xp - a.bleach.xp).slice(0, n || 10); }

module.exports = { F, byId, fmt, p, levelOf, rankOf, maxes, awaken, regen, shikai, unlockBankai, train, daily, SHOP, buy, use, heal, hog, awardFragment, HOGYOKU_MAX,
  challenge, findBattle, start, act, forfeit, leaderboard, power, gainXp, cdLeft, mins };
