'use strict';
// Dungeons, minerals, weapons and the System status window (.stats).
const reg = require('../lib/registry'), db = require('../lib/db'), H = require('../lib/hunter'), D = require('../lib/dungeons'), C = require('../lib/combat');
const box = (icon, title, lines) => '╭━━〔 ' + icon + ' ' + title + ' 〕━━┈⊷\n' + lines.map(l => '┃ ' + l).join('\n') + '\n╰━━━━━━━━━━━━┈⊷';
const left = ms => { const m = Math.max(0, Math.ceil(ms / 60000)); return m >= 60 ? Math.floor(m / 60) + 'h ' + (m % 60) + 'm' : m + 'm'; };
const fmt = n => Number(n).toLocaleString('en-US');

reg.add(['dungeons', 'dungeon', 'gates'], 'Hollow RealmS', c => {
  const list = D.active().filter(d => !d.owner || d.owner === c.u.id);
  const market = D.RANKS.map(r => r.id + ': ' + fmt(D.priceOf(r)) + ' Soul Coins (Lv ' + r.req + '+)');
  return c.reply(box('🌀', 'dungeons', (list.length ? list.map(d => { const r = D.BY[d.rank.toLowerCase()]; return '[' + d.id + '] ' + r.name + ' · ' + r.env + ' · ' + d.where + ' · ⏳ ' + left(d.expires - Date.now()) + (d.owner ? ' · 🔒 private' : ''); }) : ['No Hollow Realm is open right now. A new one breaks out about every ' + (process.env.DUNGEON_HOURS || 7) + ' hours.']).concat(['', 'Enter: .enter <id>', 'Buy a private one: .buydungeon <rank>', 'Market: ' + market.join(' · ')])));
}, 'Open Hollow Realms and the Hollow Realm market');
reg.add(['enter', 'raid'], 'Hollow RealmS', c => {
  const id = (c.args[0] || '').toLowerCase(), all = D.active(); const d = id ? all.find(x => x.id === id) : all.filter(x => !x.owner || x.owner === c.u.id)[0];
  if (!d) return c.reply('No such Hollow Realm. See .dungeons');
  const why = D.mayEnter(c.u, d); if (why) return c.reply('🚫 ' + why);
  return c.reply(C.startDungeon(c.u, d).text);
}, 'Enter an open Hollow Realm (real turn-based combat)', { usage: 'enter [id]' });
reg.add(['buydungeon'], 'Hollow RealmS', c => {
  const r = D.find(c.args[0]); if (!r) return c.reply('Buy which rank? ' + D.RANKS.map(x => x.id).join(', ') + '\nPrice by rank: ' + D.RANKS.map(x => x.id + ' ' + fmt(D.priceOf(x))).join(' · '));
  if (H.mon(c.u)) { const d = D.spawn(r, { jid: c.jid, name: c.isGroup ? 'this group' : 'a private pocket' }, c.u.name, c.u.id); return c.reply('🌀 The Soul Interface opened a private *' + r.name + '* for you. ID: ' + d.id + '. Enter with .enter ' + d.id); }
  const price = D.priceOf(r); if ((c.u.level || 1) < r.req) return c.reply('🚫 You need level ' + r.req + ' to buy a ' + r.name + ' Hollow Realm.'); if (c.u.coins < price) return c.reply('💸 It costs ' + fmt(price) + ' Soul Coins. You have ' + fmt(c.u.coins) + '.');
  db.money(c.u, -price, 'dungeon-market', 'Bought ' + r.name); const d = D.spawn(r, { jid: c.jid, name: 'your private Senkaimon' }, c.u.name, c.u.id); return c.reply('🌀 Bought a private *' + r.name + '* (' + r.env + ') for ' + fmt(price) + ' Soul Coins.\nID: ' + d.id + ' · Enter with *.enter ' + d.id + '*');
}, 'Buy a private Hollow Realm for yourself', { usage: 'buyHollow Realm <rank>' });
reg.add(['minerals', 'ores', 'materials'], 'Hollow RealmS', c => { const h = H.of(c.u), m = h.minerals || {}; return c.reply(box('⛏️', 'minerals', Object.keys(D.MINERALS).map(k => D.MINERALS[k].icon + ' ' + D.MINERALS[k].name + ': ' + (m[k] || 0) + ' (' + D.MINERALS[k].price + ' Soul Coins each)').concat(['💠 Reishi Crystals: ' + (h.cur.stones || 0) + ' (' + D.STONE_PRICE + ' Soul Coins each)', '', 'Sell: .sell <mineral|stones|all> [amount]', 'Forge a weapon: .forge <name> (see .weapons)']))); }, 'Your minerals and Reishi Crystals');
reg.add(['sell'], 'Hollow RealmS', c => { const r = D.sell(c.u, c.args[0], c.args[1]); return c.reply((r.ok ? '' : '❌ ') + r.msg); }, 'Sell minerals or Reishi Crystals for Soul Coins', { usage: 'sell <mineral|stones|all> [amount]' });
reg.add(['forge', 'craft'], 'Hollow RealmS', c => { const r = D.forge(c.u, c.full); return c.reply((r.ok ? '' : '❌ ') + r.msg); }, 'The Soul Interface forges a weapon from minerals and Reishi Crystals', { usage: 'forge <weapon>' });
reg.add(['weapons', 'armory'], 'Hollow RealmS', c => { const h = H.of(c.u), own = h.weapons || []; return c.reply(box('🗡️', 'weapons', D.WEAPONS.map(w => (own.some(o => o.id === w.id) ? '✅ ' : '▫️ ') + w.name + ' [' + w.rarity + '] +' + w.atk + ' atk' + (h.weapon === w.id ? ' (equipped)' : '') + (w.cost ? ' — ' + Object.keys(w.cost).map(k => w.cost[k] + ' ' + (k === 'stones' ? 'stones' : D.MINERALS[k].name)).join(', ') : ' — Soul Society grant')).concat(['', 'Forge: .forge <name> · Equip: .equipweapon <name>']))); }, 'Weapons you can forge or own');
reg.add(['equipweapon', 'wield'], 'Hollow RealmS', c => { const r = D.equip(c.u, c.full); return c.reply((r.ok ? '' : '❌ ') + r.msg); }, 'Equip a weapon you own', { usage: 'equipweapon <name>' });

// ---------- the System status window ----------
reg.add(['stats', 'statuswindow', 'window'], 'SOUL REAPER', c => {
  const u = c.u, v = H.view(u), s = H.stats(u), h = H.of(u), bar = (a, b) => '█'.repeat(Math.round(Math.min(1, a / Math.max(1, b)) * 10)) + '░'.repeat(10 - Math.round(Math.min(1, a / Math.max(1, b)) * 10));
  const vs = h.vessel ? '\n┃ 🩸 VESSEL of ' + h.vessel.title + ' (' + left(h.vessel.until - Date.now()) + ')' : '';
  return c.reply('╭━━〔 🜏 ꜱʏꜱᴛᴇᴍ — ꜱᴛᴀᴛᴜꜱ ᴡɪɴᴅᴏᴡ 〕━━┈⊷\n┃ NAME: ' + u.name + '\n┃ JOB: ' + v.cls + '   TITLE: ' + (v.rank) + '\n┃ RACE: ' + v.race + '   LEVEL: ' + u.level + vs + '\n┃ HP: ' + s.maxHp + '   RP: ' + (H.mon(u) ? '∞' : s.maxMp) + '\n┃ XP: ' + u.xp + '/' + u.xpNeeded + ' ' + bar(u.xp, u.xpNeeded) + '\n┃ ━━━━━━━━━━━━━━\n┃ STRENGTH: ' + s.str + '\n┃ AGILITY: ' + s.agi + '\n┃ INTELLIGENCE: ' + s.int + '\n┃ VITALITY: ' + s.vit + '\n┃ DEFENSE: ' + s.def + '\n┃ SENSE: ' + s.eva + '\n┃ ━━━━━━━━━━━━━━\n┃ AVAILABLE POINTS: ' + H.points(u) + '\n┃ ⚔️ Power: ' + v.power + '\n┃ 🌀 Affinity: ' + v.affinity + '\n╰━━━━━━━━━━━━┈⊷\n_Spend points: .allocate <str|agi|int|vit|def|sense> <amount>_');
}, 'Your Soul Society status window: stats, level, points');
reg.add(['allocate', 'addpoint', 'spend'], 'SOUL REAPER', c => { const r = H.allocate(c.u, c.args[0], c.args[1]); return c.reply((r.ok ? '✅ ' : '❌ ') + r.msg); }, 'Spend stat points (3 per level)', { usage: 'allocate <stat> <amount>' });
