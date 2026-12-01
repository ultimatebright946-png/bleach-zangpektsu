'use strict';
// THE NARRATOR: Bleach commands (phase 1). Loaded last; replaces the old commands of the same name.
const reg = require('../lib/registry'), db = require('../lib/db'), Bl = require('../lib/bleach');
const { num } = require('../lib/util');
const NAMES = ['awaken', 'profile', 'soul', 'rank', 'reiatsu', 'stats', 'zanpakuto', 'spirit', 'faction', 'factions', 'factioninfo', 'leaderboard', 'top', 'shikai', 'release', 'bankai', 'train', 'mastery', 'rp',
  'daily', 'shop', 'buy', 'use', 'heal', 'duel', 'accept', 'reject', 'attack', 'defend', 'skill', 'battle', 'forfeit', 'hogyoku', 'fragment', 'collection', 'give', 'givefragment', 'unlockbankai', 'setfaction'];
reg.remove(NAMES);
const T = (t, lines) => '『 ' + t + ' 』\n\n' + lines.join('\n');
const say = s => '\n\nTHE NARRATOR:\n"' + s + '"';
const need = c => { const b = Bl.p(c.u); if (!b) { c.reply('Your soul has not awakened. Use .awaken'); return null; } Bl.regen(b); return b; };
const fnum = Bl.fmt;
const tag = id => '@' + num(id);
const targetOf = c => { const t = c.target && c.target(); return t ? (db.resolve ? db.resolve(t) : t) : null; };

reg.add('awaken', 'BLEACH', c => {
  const r = Bl.awaken(c.u, c.args[0]); if (!r.ok) return c.reply(r.msg);
  const m = Bl.maxes(r.b);
  return c.reply(T('SOUL AWAKENING', ['A new soul has entered this world.', '', 'Name: ' + c.u.name, 'Faction: ' + r.f.name, 'Soul Rank: ' + Bl.rankOf(r.b), 'Reiatsu: ' + fnum(m.rei), 'Zanpakuto: ' + r.b.zan.name, 'Shikai: Locked', 'Bankai: Sealed', 'Passive: ' + r.f.passive, 'Weakness: ' + r.f.weakness]) + say('Your spiritual pressure is weak... for now.'));
}, 'Awaken your soul (random faction, or .awaken <faction>)', { usage: 'awaken [faction]' });

const profile = c => { const u0 = c.cmd === 'profile' && targetOf(c); const u = u0 ? db.data.users[u0] : c.u, b = Bl.p(u); if (!b) return c.reply('That soul has not awakened.'); Bl.regen(b); const m = Bl.maxes(b), f = Bl.byId(b.faction);
  return c.reply(T('SOUL PROFILE', ['Name: ' + u.name, 'Faction: ' + f.name, 'Soul Rank: ' + Bl.rankOf(b), 'Level: ' + Bl.levelOf(b), 'HP: ' + b.hp + '/' + m.hp, 'Reiatsu: ' + fnum(b.rei) + '/' + fnum(m.rei), 'Reiatsu Points: ' + fnum(b.rp), '', 'Zanpakuto: ' + b.zan.name, 'Shikai: ' + (b.zan.shikai ? 'Awakened' : 'Locked'), 'Bankai: ' + b.zan.bankai, '', 'Wins: ' + b.wins + '   Losses: ' + b.losses, 'Hogyoku Fragments: ' + b.fragments]) + say(b.zan.bankai === 'sealed' ? 'Your soul has grown stronger. But your true power remains sealed.' : 'Your Bankai answers you. The Soul Society takes notice.')); };
reg.add(['profile', 'soul', 'stats'], 'BLEACH', profile, 'View a Soul Profile');
reg.add('rank', 'BLEACH', c => { const b = need(c); if (b) c.reply('Soul Rank: ' + Bl.rankOf(b) + ' (level ' + Bl.levelOf(b) + ')'); }, 'View your Soul Rank');
reg.add('reiatsu', 'BLEACH', c => { const b = need(c); if (!b) return; const m = Bl.maxes(b); c.reply(T('REIATSU', ['Current: ' + fnum(b.rei) + ' / ' + fnum(m.rei), 'Recovery: slow and constant while you rest', 'Used by: Shikai 300, Bankai 1,200, skills 250, training 100, Soul Healing 200']) + say(b.rei < m.rei * 0.2 ? 'Your Reiatsu is unstable. Continue fighting at this level, and your soul may collapse before your opponent does.' : 'Your spiritual pressure is steady.')); }, 'View Reiatsu');
reg.add(['zanpakuto', 'spirit', 'mastery'], 'BLEACH', c => { const b = need(c); if (!b) return; const z = b.zan, f = Bl.byId(b.faction); c.reply(T('ZANPAKUTO', ['Name: ' + z.name, 'Rarity: ' + z.rarity, 'Level: ' + z.level + '   Mastery: ' + z.mastery + '/100', 'Ability: ' + f.ability, 'Shikai: ' + (z.shikai ? 'Awakened' : 'Locked (level 5, mastery 10)'), 'Bankai: ' + z.bankai + (z.bankai === 'sealed' ? ' (level 30, mastery 60, 2,500 max Reiatsu)' : '') + ' [' + f.ultimate + ']']) + say(z.shikai ? z.name + ' listens. It waits for your command.' : z.name + ' is silent. Train until it speaks.')); }, 'View your Zanpakuto and its mastery');
reg.add(['factions'], 'BLEACH', c => c.reply(T('THE 12 FACTIONS', Bl.F.map((f, i) => (i + 1) + '. ' + f.name + ': ' + f.spec)) + '\n\nUse .factioninfo <name> for details'), 'List the 12 factions');
reg.add(['faction', 'factioninfo'], 'BLEACH', c => { let f = c.full ? Bl.F.find(x => (x.id + ' ' + x.name).toLowerCase().indexOf(c.full.toLowerCase()) > -1) : (Bl.p(c.u) && Bl.byId(c.u.bleach.faction)); if (!f) return c.reply('Faction not found. See .factions'); const b = f.b;
  c.reply(T(f.name.toUpperCase(), ['Specialty: ' + f.spec, 'Starting power: ' + (f.weapon || 'Random Zanpakuto'), 'Release: ' + f.ultimate, 'Passive: ' + f.passive, 'Weakness: ' + f.weakness, 'Bonuses: ATK ' + b.atk + ', DEF ' + b.def + ', HP ' + b.hp + ', Reiatsu ' + b.rei + ', Crit ' + b.crit])); }, 'Faction details', { usage: 'factioninfo <name>' });
reg.add(['leaderboard', 'top'], 'BLEACH', c => { const l = Bl.leaderboard(10); c.reply(T('SOUL RANKING', l.length ? l.map((u, i) => (i + 1) + '. ' + u.name + ' | ' + Bl.byId(u.bleach.faction).name + ' | ' + u.bleach.wins + ' wins | Lv ' + Bl.levelOf(u.bleach)) : ['No awakened souls yet.'])); }, 'Top souls by wins');

reg.add(['shikai', 'release'], 'BLEACH', c => { const b = need(c); if (!b) return; if (Bl.findBattle(c.u.id, ['active'])) return battleAct(c, 'shikai'); const r = Bl.shikai(b); c.reply(r.ok ? T('SHIKAI AWAKENED', [b.zan.name + ' has answered your call.']) + say('A Zanpakuto spirit does not obey. It chooses.') : r.msg); }, 'Awaken your Shikai (in a duel it is released with .shikai)');
reg.add('bankai', 'BLEACH', c => { const b = need(c); if (!b) return; if (Bl.findBattle(c.u.id, ['active'])) return battleAct(c, 'bankai'); const r = Bl.unlockBankai(b); c.reply(r.ok ? T('BANKAI UNLOCKED', [Bl.byId(b.faction).ultimate + ' is now yours.', 'Use .bankai inside a Bankai Battle (costs 1,200 Reiatsu).']) + say('Bankai... the final expression of a Zanpakuto\'s soul.') : r.msg); }, 'Unlock Bankai, or release it in battle');
reg.add('train', 'BLEACH', c => { const b = need(c); if (!b) return; const r = Bl.train(b); c.reply(r.ok ? T('TRAINING', ['Mastery +' + r.dm, 'RP +' + r.rp, r.lv ? 'LEVEL UP: ' + r.lv : 'Progress recorded.']) : r.msg); }, 'Train your Zanpakuto (10 min cooldown)');

reg.add(['rp'], 'BLEACH', c => { const b = need(c); if (b) c.reply('Reiatsu Points: ' + fnum(b.rp)); }, 'View RP');
reg.add('daily', 'BLEACH', c => { const b = need(c); if (!b) return; const r = Bl.daily(b); c.reply(r.ok ? T('DAILY REWARD', ['+' + fnum(r.amt) + ' RP']) : r.msg); }, 'Daily RP');
reg.add('shop', 'BLEACH', c => c.reply(T('SPIRIT SHOP', Object.keys(Bl.SHOP).map(k => k + ': ' + Bl.SHOP[k].n + ' - ' + Bl.SHOP[k].price + ' RP')) + '\n\n.buy <item> [qty]   .use <item>'), 'Shop');
reg.add('buy', 'BLEACH', c => { const b = need(c); if (!b) return; const r = Bl.buy(b, c.args[0], c.args[1]); c.reply(r.ok ? 'Purchased ' + r.qty + 'x ' + r.it.n + ' for ' + r.cost + ' RP.' : r.msg); }, 'Buy an item', { usage: 'buy <item> [qty]' });
reg.add('use', 'BLEACH', c => { const b = need(c); if (!b) return; const r = Bl.use(b, (c.args[0] || '').toLowerCase()); c.reply(r.ok ? 'Used ' + r.it.n + '.' : r.msg); }, 'Use an item', { usage: 'use <item>' });
reg.add('heal', 'BLEACH', c => { const b = need(c); if (!b) return; const r = Bl.heal(b); c.reply(r.ok ? T('SOUL HEALING', ['HP +' + r.h, 'Cost: 200 Reiatsu']) : r.msg); }, 'Soul Healing (5 min cooldown)');

// ---- Bankai Battle ----
const show = (bt, extra) => { const A = db.data.users[bt.a], B = db.data.users[bt.b], id = i => db.data.users[i].name;
  return T('BANKAI BATTLE', [extra || '', id(bt.a) + ': ' + Math.max(0, bt.hp[bt.a]) + ' HP | ' + bt.rei[bt.a] + ' Reiatsu | ' + bt.mode[bt.a], id(bt.b) + ': ' + Math.max(0, bt.hp[bt.b]) + ' HP | ' + bt.rei[bt.b] + ' Reiatsu | ' + bt.mode[bt.b], '', 'Turn: ' + tag(bt.turn)].filter(x => x !== undefined)); };
reg.add('duel', 'BLEACH', c => { if (!need(c)) return; const t = targetOf(c); if (!t) return c.reply('Usage: .duel @player'); const r = Bl.challenge(c.u.id, t, c.jid); if (!r.ok) return c.reply(r.msg);
  return c.reply(T('BANKAI BATTLE', ['Challenger: ' + tag(c.u.id), 'Opponent: ' + tag(t), '', 'The spiritual pressure of both combatants has begun to rise.', 'Awaiting acceptance... (.accept / .reject)']), [c.u.id, t]); }, 'Challenge a player', { usage: 'duel @player' });
reg.add('accept', 'BLEACH', c => { const B = db.data.bleachBattles || {}; const bt = Object.values(B).find(x => x.b === c.u.id && x.state === 'pending'); if (!bt) return c.reply('No challenge is waiting for you.'); Bl.start(bt); c.reply(show(bt, 'Both spiritual pressures have collided.') + '\n\n.attack .defend .skill .shikai .bankai .forfeit', [bt.a, bt.b]); }, 'Accept a duel');
reg.add('reject', 'BLEACH', c => { const B = db.data.bleachBattles || {}; const k = Object.keys(B).find(x => B[x].b === c.u.id && B[x].state === 'pending'); if (!k) return c.reply('No challenge is waiting for you.'); delete B[k]; db.save(); c.reply('The challenge has been refused.'); }, 'Reject a duel');
function battleAct(c, a) { if (!need(c)) return; const r = Bl.act(c.u.id, a); if (!r.ok) return c.reply(r.msg); const bt = r.bt, me = db.data.users[r.uid].name;
  if (r.over) return c.reply(T('BANKAI BATTLE', [me + ' ' + r.line, '', 'Victory: ' + tag(r.uid), 'Reward: ' + bt.rp + ' RP']) + say('Your opponent\'s spiritual pressure has vanished. The battlefield belongs to ' + me + '.'), [r.uid, r.foe]);
  c.reply(show(bt, me + ' ' + r.line), [bt.a, bt.b]); }
['attack', 'defend', 'skill'].forEach(a => reg.add(a, 'BLEACH', c => battleAct(c, a), a + ' in a Bankai Battle'));
reg.add('forfeit', 'BLEACH', c => { const r = Bl.forfeit(c.u.id); c.reply(r.ok ? 'You have forfeited. ' + tag(r.foe) + ' wins.' : r.msg, r.ok ? [r.foe] : []); }, 'Surrender');
reg.add('battle', 'BLEACH', c => { const bt = Bl.findBattle(c.u.id, ['active']); c.reply(bt ? show(bt) : 'You are not in an active battle.', bt ? [bt.a, bt.b] : []); }, 'View your active battle');

// ---- Hogyoku ----
reg.add(['hogyoku', 'fragment'], 'BLEACH', c => { const h = Bl.hog(); c.reply(T('HOGYOKU', ['Discovered: ' + h.found.length + ' / ' + Bl.HOGYOKU_MAX, 'Remaining: ' + (Bl.HOGYOKU_MAX - h.found.length)].concat(h.found.slice(-5).map(f => '#' + f.n + ' found by ' + ((db.data.users[f.by] || {}).name || 'unknown') + ' (' + f.src + ')')))); }, 'Global Hogyoku status');
reg.add('collection', 'BLEACH', c => { const b = need(c); if (b) c.reply('Your Hogyoku Fragments: ' + b.fragments); }, 'Your fragments');

// ---- Creator only (checked by configured owner number, never by display name) ----
const gate = c => { if (!c.isOwner) { c.reply('The Narrator answers only to the Creator.'); return false; } return true; };
reg.add('give', 'BLEACH', c => { if (!gate(c)) return; const t = targetOf(c), amt = Math.floor(Number(c.args[c.args.length - 1])); const u = t && db.data.users[t]; if (!Bl.p(u) || !Number.isFinite(amt) || amt === 0) return c.reply('Usage: .give @player <RP>'); if (u.bleach.rp + amt < 0) return c.reply('That would make the balance negative.'); u.bleach.rp += amt; db.save(); c.reply('The Creator has spoken. ' + amt + ' RP applied to ' + u.name + '.'); }, 'Creator: give or remove RP', { owner: true });
reg.add('givefragment', 'BLEACH', c => { if (!gate(c)) return; const t = targetOf(c); if (!t || !Bl.p(db.data.users[t])) return c.reply('Usage: .givefragment @player'); const r = Bl.awardFragment(t, 'creator'); c.reply(r.ok ? 'Fragment #' + r.n + ' granted.' + (r.complete ? ' ALL 20 FRAGMENTS HAVE BEEN FOUND. The Hogyoku stirs.' : '') : r.msg); }, 'Creator: give a Hogyoku Fragment (global cap 20)', { owner: true });
reg.add('unlockbankai', 'BLEACH', c => { if (!gate(c)) return; const t = targetOf(c), u = t && db.data.users[t]; if (!Bl.p(u)) return c.reply('Usage: .unlockbankai @player'); u.bleach.zan.shikai = true; u.bleach.zan.bankai = 'unlocked'; db.save(); c.reply('Bankai unlocked for ' + u.name + '.'); }, 'Creator: unlock Bankai', { owner: true });
reg.add('setfaction', 'BLEACH', c => { if (!gate(c)) return; const t = targetOf(c), u = t && db.data.users[t], f = Bl.byId(String(c.args[c.args.length - 1] || '').toLowerCase()); if (!Bl.p(u) || !f) return c.reply('Usage: .setfaction @player <faction id>'); u.bleach.faction = f.id; db.save(); c.reply(u.name + ' now belongs to ' + f.name + '.'); }, 'Creator: assign faction', { owner: true });
