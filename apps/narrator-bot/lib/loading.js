'use strict';
// "Soul Society loading" for EVERY WhatsApp command: one message is sent at once, edited in place a few times
// (progress bar), and the command's first reply becomes the final edit. So every command ends as ONE message.
// If WhatsApp refuses an edit, the loading message is deleted and the answer is sent normally.
// ANIM_ALL=false turns it off. ANIM_STEP_MS (default 450) sets the speed, ANIM_MIN_MS (default 1300) the shortest show time.
const AN = require('./anim');
const OWN = new Set(['menu', 'help', 'play', 'song', 'music', 'pvp', 'accept', 'decline', 'fight', 'gate', 'survival', 'fightstatus', 'punch', 'kick', 'slash', 'parry', 'dodge', 'jump', 'block', 'counter', 'charge', 'skill', 'ultimate', 'retreat', 'finish']);   // turn-based combat must stay instant   // these already run their own animation
const sleep = AN.sleep;
async function run(c, entry, exec) {
  if (!AN.canEdit(c) || process.env.ANIM_ALL === 'false' || OWN.has(entry.main) || c.__loading) return exec();
  c.__loading = true;
  const MS = Number(process.env.ANIM_STEP_MS || 450), MIN = Number(process.env.ANIM_MIN_MS || 1300), t0 = Date.now();
  const frames = AN.progress('Executing .' + (c.cmd || entry.main), 5, '🖥️');
  const origReply = c.reply, sock = c.sock, jid = c.jid;
  let key = null, replied = false, stopped = false;
  const firstP = sock.sendMessage(jid, { text: frames[0] }, c.msg ? { quoted: c.msg } : {}).then(r => { key = r && r.key; if (r && c.rec) c.rec(r); return r; }).catch(() => null);
  const loop = (async () => {
    for (let i = 1; i < frames.length && !stopped; i++) {
      await sleep(MS); if (stopped) break; await firstP; if (!key) break;
      try { await sock.sendMessage(jid, { text: frames[i], edit: key }); } catch (e) { break; }
    }
  })();
  const settle = async () => { await firstP; const wait = MIN - (Date.now() - t0); if (wait > 0) await sleep(wait); stopped = true; await loop; };
  c.reply = async (t, m) => {
    if (replied) return origReply(t, m);
    replied = true; await settle();
    if (!key) return origReply(t, m);
    try { return await sock.sendMessage(jid, { text: t, edit: key, mentions: m || [] }); }
    catch (e) { try { await sock.sendMessage(jid, { delete: key }); } catch (e2) {} return origReply(t, m); }
  };
  try { return await exec(); }
  catch (e) {
    if (!replied) { replied = true; stopped = true; await firstP; await loop; try { if (key) await sock.sendMessage(jid, { text: '⚠️ The System could not complete .' + (c.cmd || entry.main), edit: key }); } catch (e2) {} }
    throw e;
  } finally {
    c.reply = origReply;
    if (!replied) { stopped = true; await firstP; await loop; try { if (key) await sock.sendMessage(jid, { text: '✅ .' + (c.cmd || entry.main) + ' complete.', edit: key }); } catch (e2) {} }
  }
}
module.exports = { run, OWN };
