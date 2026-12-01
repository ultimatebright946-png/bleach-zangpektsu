'use strict';
const test = require('node:test'), assert = require('node:assert/strict');
process.env.ANIM_STEP_MS = '5'; process.env.ANIM_MIN_MS = '20';
const L = require('../lib/loading');
function mk() {
  const sent = []; let n = 0;
  const sock = { sendMessage: async (jid, content, opts) => { sent.push({ content, opts }); return { key: { id: 'K' + (++n), remoteJid: jid } }; } };
  const c = { platform: 'whatsapp', sock, jid: 'g@g.us', cmd: 'stats', msg: {}, reply: async (t) => sock.sendMessage('g@g.us', { text: t }) };
  return { c, sent };
}
test('loading: the first reply becomes the final edit, so the command is one message', async () => {
  const { c, sent } = mk();
  await L.run(c, { main: 'stats' }, async () => { await c.reply('FINAL'); });
  const news = sent.filter(x => !x.content.edit), edits = sent.filter(x => x.content.edit);
  assert.equal(news.length, 1); assert.ok(news[0].content.text.includes('Executing .stats'));
  assert.equal(edits[edits.length - 1].content.text, 'FINAL'); assert.ok(edits.length >= 2);
});
test('loading: a second reply is a normal new message', async () => {
  const { c, sent } = mk();
  await L.run(c, { main: 'x' }, async () => { await c.reply('ONE'); await c.reply('TWO'); });
  assert.equal(sent.filter(x => !x.content.edit).length, 2); assert.equal(sent[sent.length - 1].content.text, 'TWO');
});
test('loading: a command that never replies ends as "complete", and an edit failure falls back to a plain reply', async () => {
  let r = mk(); await L.run(r.c, { main: 'silent' }, async () => {}); assert.ok(r.sent[r.sent.length - 1].content.text.includes('complete'));
  r = mk(); const orig = r.c.sock.sendMessage; r.c.sock.sendMessage = async (j, ct, o) => { if (ct.edit && /FINAL/.test(ct.text)) throw new Error('refused'); return orig(j, ct, o); };
  await L.run(r.c, { main: 'x' }, async () => { await r.c.reply('FINAL'); }); const last = r.sent[r.sent.length - 1]; assert.ok(last.content.delete || last.content.text === 'FINAL');
});
test('loading: menu keeps its own animation and non-WhatsApp is untouched', async () => {
  const { c, sent } = mk(); await L.run(c, { main: 'menu' }, async () => { await c.reply('M'); }); assert.equal(sent.length, 1);
  const d = mk(); d.c.platform = 'discord'; await L.run(d.c, { main: 'stats' }, async () => { await d.c.reply('D'); }); assert.equal(d.sent.length, 1);
});
