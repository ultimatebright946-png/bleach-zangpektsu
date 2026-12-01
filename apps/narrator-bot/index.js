// Always run under the supervisor (auto-restart + Neon login/database backup).
// The supervisor starts this file again as a child.
if (!process.env.MALFOY_CHILD && !process.env.MALFOY_NO_SUPERVISOR) {
  require('./start');
  return;
}

require('dotenv').config();

const fs = require('fs');
const pino = require('pino');
const QR = require('qrcode');
const B = require('@whiskeysockets/baileys');

const makeWASocket = B.default || B.makeWASocket;

const {
  useMultiFileAuthState,
  DisconnectReason,
  fetchLatestBaileysVersion,
  downloadContentFromMessage,
  normalizeMessageContent
} = B;

const db = require('./lib/db');

// BYROXIA OTP WORKER
// Looks for the real worker in the usual places. If it is not found the bot
// still starts (WhatsApp, RPG, music, AI all keep working) and logs a warning;
// website OTP delivery stays off until the file is present in the image.
let startByroxiaOTPWorker = () => {};
let stopByroxiaOTPWorker = () => {};
let OTP_WORKER_LOADED = false;

(function loadOtpWorker() {
  const candidates = [
    './lib/byroxia-otp-worker',
    './byroxia-otp-worker',
    './lib/byroxia/otp-worker',
    '../lib/byroxia-otp-worker',
    '../../lib/byroxia-otp-worker'
  ];

  for (const c of candidates) {
    let resolved;

    try {
      resolved = require.resolve(c);
    } catch (e) {
      continue;
    }

    try {
      const w = require(resolved);

      if (
        w &&
        typeof w.startByroxiaOTPWorker === 'function' &&
        typeof w.stopByroxiaOTPWorker === 'function'
      ) {
        startByroxiaOTPWorker = w.startByroxiaOTPWorker;
        stopByroxiaOTPWorker = w.stopByroxiaOTPWorker;
        OTP_WORKER_LOADED = true;
        console.log('[BYROXIA OTP] Worker loaded from ' + c);
        return;
      }

      console.log(
        '[BYROXIA OTP] ' + c +
        ' does not export startByroxiaOTPWorker/stopByroxiaOTPWorker'
      );
    } catch (e) {
      console.log('[BYROXIA OTP] Failed to load ' + c + ': ' + e.message);
    }
  }

  console.log(
    '[BYROXIA OTP] WARNING: byroxia-otp-worker.js not found in the image. ' +
    'Website OTP delivery is DISABLED until it is added.'
  );
})();

const ROLES = require('./lib/roles');
const G = require('./lib/groups');
const M = require('./lib/media');
const R = require('./lib/rpg');
const reg = require('./lib/registry');

const { num, rnd, between } = require('./lib/util');

[
  'general',
  'media',
  'social',
  'admin',
  'economy',
  'btg',
  'quest',
  'web',
  'guide',
  'meters',
  'play',
  'guild',
  'roles',
  'owner',
  'staff'
].forEach(f => require('./commands/' + f));

require('./lib/legacy').apply();

[
  'hunter',
  'monarch',
  'dungeon',
  'extra',
  'powers',
  'music',
  'bleach'
].forEach(f => require('./commands/' + f));

const PREFIX = process.env.PREFIX || '.';
const PORT = process.env.PORT || 3000;

const DATA_DIR = db.store.paths.DATA_DIR;
const AUTH_DIR = DATA_DIR + '/auth';

const OWNERS = (process.env.OWNER_NUMBER || '')
  .split(',')
  .map(s => s.replace(/[^0-9]/g, ''))
  .filter(Boolean);

fs.mkdirSync(AUTH_DIR, { recursive: true });

// ---------------- web server ----------------

const STATE = {
  qr: null,
  connected: false,
  sock: null
};

require('./lib/server').start({
  routes: app => {
    app.get('/qr', async (q, r) => {
      if (!process.env.QR_KEY || q.query.key !== process.env.QR_KEY) {
        return r.status(403).send('Forbidden');
      }

      if (STATE.connected) return r.send('Connected');

      if (!STATE.qr) {
        return r.send('<meta http-equiv="refresh" content="3">Waiting for QR...');
      }

      const img = await QR.toDataURL(STATE.qr);

      r.send(
        '<meta http-equiv="refresh" content="20">' +
        '<body style="background:#111;color:#fff;text-align:center;font-family:sans-serif">' +
        '<h3>WhatsApp &gt; Linked devices &gt; Link a device</h3>' +
        '<img src="' + img + '" width="320">'
      );
    });
  }
});

// ---------------- helpers ----------------

function textOf(m) {
  const x = m.message;
  if (!x) return '';

  return (
    x.conversation ||
    (x.extendedTextMessage && x.extendedTextMessage.text) ||
    (x.imageMessage && x.imageMessage.caption) ||
    (x.videoMessage && x.videoMessage.caption) ||
    ''
  );
}

const LINK_RE = /(https?:\/\/|chat\.whatsapp\.com\/|www\.)\S+/i;

async function readStream(st) {
  const ch = [];
  for await (const c of st) ch.push(c);
  return Buffer.concat(ch);
}

const seen = new Set();
const SENT = new Map();

const rec = (jid, r) => {
  try {
    if (r && r.key && r.key.id) {
      const l = SENT.get(jid) || [];

      l.push({
        key: r.key,
        t: Date.now()
      });

      if (l.length > 30) l.shift();

      SENT.set(jid, l);
    }
  } catch (e) {}

  return r;
};

const sentLog = (jid, id) => {
  const l = (SENT.get(jid) || []).filter(
    x => Date.now() - x.t < 14 * 60000
  );

  if (id) {
    const h = l.find(x => x.key.id === id);
    return h ? h.key : null;
  }

  return l.length ? l[l.length - 1].key : null;
};

const ARCH = require('./lib/architect');
const HUN = require('./lib/hunter');

let CONV = null;

function getConv() {
  if (CONV) return CONV;

  const sleep = ms => new Promise(r => setTimeout(r, ms));

  CONV = require('./lib/conversation').create({
    info: ev => (ev && ev.who) || '',

    isOn: jid => ARCH.cfg(jid).on,

    locked: () => !!(db.data.world && db.data.world.locked),

    fallback: ev => ARCH.respond({
      text: ev.text,
      jid: ev.chatId,
      isGroup: ev.kind === 'group',
      isOwner: ev.isOwner,
      u: ev.u,
      addressed: true
    }),

    send: {
      async say(jid, text, quoted, more) {
        const sock = STATE.sock;
        if (!sock) return;

        try {
          await sock.sendPresenceUpdate('composing', jid);
        } catch (e) {}

        await sleep(
          Math.min(3500, 500 + text.length * 35) +
          (more ? 400 : 0)
        );

        try {
          await sock.sendPresenceUpdate('paused', jid);
        } catch (e) {}

        const r = await sock.sendMessage(
          jid,
          { text },
          quoted ? { quoted } : {}
        ).catch(e => {
          console.log('ARCHITECT SEND FAIL', e.message);
          return null;
        });

        rec(jid, r);
      },

      async react(jid, emoji, msg) {
        try {
          await STATE.sock.sendMessage(jid, {
            react: {
              text: emoji,
              key: msg.key
            }
          });

          return true;
        } catch (e) {
          return false;
        }
      }
    }
  });

  return CONV;
}

const AFK_SEEN = new Map();

async function handle(sock, msg) {
  if (!msg || !msg.message || !msg.key || !msg.key.remoteJid) return;

  if (msg.key.fromMe && process.env.ALLOW_SELF !== 'true') return;

  const jid = msg.key.remoteJid;

  if (
    jid === 'status@broadcast' ||
    jid.endsWith('@newsletter') ||
    jid.endsWith('@broadcast')
  ) return;

  if (msg.key.id) {
    if (seen.has(msg.key.id)) return;

    seen.add(msg.key.id);

    if (seen.size > 800) {
      seen.delete(seen.values().next().value);
    }
  }

  try {
    msg.message = normalizeMessageContent(msg.message) || msg.message;
  } catch (e) {}

  const isGroup = jid.endsWith('@g.us');

  try {
    if (msg.key.participant && msg.key.participantAlt) {
      db.link(msg.key.participant, msg.key.participantAlt);
    }

    if (msg.key.participant && msg.key.participantPn) {
      db.link(msg.key.participant, msg.key.participantPn);
    }

    if (!isGroup && msg.key.remoteJidAlt) {
      db.link(jid, msg.key.remoteJidAlt);
    }
  } catch (e) {}

  const sids = [
    msg.key.participant,
    msg.key.participantAlt,
    msg.key.participantPn
  ].filter(Boolean);

  let sender = msg.key.fromMe
    ? sock.user.id.split(':')[0] + '@s.whatsapp.net'
    : (
        isGroup
          ? (
              msg.key.participantAlt ||
              msg.key.participantPn ||
              msg.key.participant
            )
          : (
              jid.endsWith('@lid') && msg.key.remoteJidAlt
                ? msg.key.remoteJidAlt
                : jid
            )
      );

  if (!sender) return;

  const text = textOf(msg).trim();

  const isOwner =
    !!msg.key.fromMe ||
    OWNERS.indexOf(num(sender)) > -1;

  const u = db.getUser(sender, msg.pushName);

  if (u.banned && !isOwner) return;

  if (ROLES.isExiled(u) && !isOwner) {
    if (text.indexOf(PREFIX) === 0) {
      sock.sendMessage(jid, {
        text: '⛓️ You have been Exiled from The Narrator. Your access is suspended.'
      }, {
        quoted: msg
      }).catch(() => {});
    }

    return;
  }

  const ci =
    (msg.message.extendedTextMessage &&
      msg.message.extendedTextMessage.contextInfo) ||
    (msg.message.imageMessage &&
      msg.message.imageMessage.contextInfo) ||
    (msg.message.videoMessage &&
      msg.message.videoMessage.contextInfo) ||
    null;

  // --- moderation (groups) ---

  if (isGroup) {
    const mutedIds = db.muted(jid);

    if (
      mutedIds.length &&
      !isOwner &&
      [sender].concat(sids).some(
        i =>
          mutedIds.indexOf(i) > -1 ||
          mutedIds.indexOf(db.resolve(i)) > -1
      )
    ) {
      sock.sendMessage(jid, {
        delete: msg.key
      }).catch(() => {});

      return;
    }

    const cfg = db.groupCfg(jid);

    if (cfg.antilink && text && LINK_RE.test(text) && !isOwner) {
      const gi = await G.check({
        sock,
        jid,
        isGroup,
        sender,
        sids,
        isOwner
      }, false).catch(() => null);

      if (gi && gi.botAdmin && !gi.senderAdmin) {
        sock.sendMessage(jid, {
          delete: msg.key
        }).catch(() => {});

        sock.sendMessage(jid, {
          text: '🔗 @' + num(sender) + ' links are not allowed here.',
          mentions: [sender]
        }).catch(() => {});

        return;
      }
    }
  }

  // --- chat XP ---

  const now = Date.now();

  if (isGroup && now - u.lastMsgXp > 120000) {
    u.lastMsgXp = now;

    const r = R.gainXp(u, between(2, 4));

    db.save();

    if (r.ups) {
      sock.sendMessage(jid, {
        text: '🎉 *LEVEL UP!* @' + num(sender) +
          ' is now level *' + u.level + '*',
        mentions: [sender]
      }).catch(() => {});
    }
  }

  // --- card spawns ---

  if (isGroup && text && text.indexOf(PREFIX) !== 0) {
    try {
      const sp = require('./lib/cards').maybeSpawn(jid);

      if (sp) {
        sock.sendMessage(jid, {
          text: require('./lib/menu').spawnText(sp, 'whatsapp')
        }).catch(() => {});
      }
    } catch (e) {
      console.log('SPAWN ERROR', e.message);
    }
  }

  // --- AFK ---

  if (text && u.afk && text.toLowerCase().indexOf(PREFIX + 'afk') !== 0) {
    const mins = Math.max(
      1,
      Math.round((Date.now() - u.afk.t) / 60000)
    );

    delete u.afk;
    db.save();

    sock.sendMessage(jid, {
      text: '👋 Welcome back @' + num(sender) +
        '! You were AFK for *' +
        (
          mins >= 60
            ? Math.floor(mins / 60) + 'h ' + (mins % 60) + 'm'
            : mins + ' min'
        ) +
        '*.',
      mentions: [sender]
    }, {
      quoted: msg
    }).catch(() => {});
  }

  if (isGroup && ci) {
    const tagged = new Set(
      [].concat(
        ci.mentionedJid || [],
        ci.participant ? [ci.participant] : []
      )
    );

    tagged.forEach(t => {
      const tu = db.data.users[db.resolve(t)];

      if (!tu || !tu.afk || tu.id === u.id) return;

      const k = jid + '|' + tu.id;
      const nowT = Date.now();

      if (nowT - (AFK_SEEN.get(k) || 0) < 60000) return;

      AFK_SEEN.set(k, nowT);

      sock.sendMessage(jid, {
        text: '😴 @' + num(tu.id) +
          ' is AFK' +
          (tu.afk.r ? ': ' + tu.afk.r : '') +
          '\n_since ' +
          Math.max(1, Math.round((nowT - tu.afk.t) / 60000)) +
          ' min ago_',
        mentions: [tu.id]
      }, {
        quoted: msg
      }).catch(() => {});
    });
  }

  try {
    HUN.of(u);
  } catch (e) {}

  const ownEcho = !!(
    msg.key &&
    msg.key.fromMe &&
    sentLog(jid, msg.key.id)
  );

  const ownChat =
    jid.split('@')[0].split(':')[0] ===
    String(sock.user && sock.user.id || '')
      .split(':')[0]
      .split('@')[0];

  if (
    text &&
    text.indexOf(PREFIX) !== 0 &&
    !ownEcho &&
    !(msg.key.fromMe && !isGroup && !ownChat)
  ) {
    try {
      const meIds = [
        sock.user && sock.user.id,
        sock.user && sock.user.lid
      ].filter(Boolean).map(
        x => x.split(':')[0].split('@')[0]
      );

      const isMe = j =>
        meIds.indexOf(
          String(j).split(':')[0].split('@')[0]
        ) > -1;

      const mentionedAll = (ci && ci.mentionedJid) || [];

      const addressed = !!(
        mentionedAll.some(isMe) ||
        (ci && ci.participant && isMe(ci.participant))
      );

      if (isGroup) {
        ARCH.state.active.set(jid, Date.now());
      }

      const cf = isGroup
        ? ARCH.cfg(jid)
        : { mood: 'savage' };

      const BL = require('./lib/bleach');
      const soul = BL.p(u);

      const who = isOwner
        ? 'The speaker is THE CREATOR, the one who summoned you. Recognize their authority.'
        : (
            'The speaker is a Soul Reaper named ' + u.name +
            (
              soul
                ? ', of the ' +
                  BL.byId(soul.faction).name +
                  ', wielding ' +
                  soul.zan.name +
                  ', Soul Rank ' +
                  BL.rankOf(soul)
                : ', awaiting soul awakening'
            ) +
            '. Current mood: ' +
            cf.mood +
            '.'
          );

      getConv().onMessage({
        chatId: jid,
        kind: isGroup ? 'group' : 'dm',
        person: u.id,
        name: u.name,
        text,
        id: msg.key && msg.key.id,
        key: msg,
        ts: (
          (msg.messageTimestamp && Number(msg.messageTimestamp)) || 0
        ) * 1000 || Date.now(),
        addressed,
        mentionedOthers:
          mentionedAll.length > 0 &&
          !mentionedAll.some(isMe),
        quotedOther:
          !!(ci && ci.participant && !isMe(ci.participant)),
        isOwner,
        who,
        u
      });
    } catch (e) {
      console.log('THE NARRATOR ERROR', e.message);
    }
  }

  if (!text || text.indexOf(PREFIX) !== 0) return;

  if (db.data.world && db.data.world.locked && !isOwner) return;

  const body = text.slice(PREFIX.length).trim();

  if (!body) return;

  const parts = body.split(/\s+/);
  const cmd = parts.shift().toLowerCase();

  const entry = reg.get(cmd);

  if (!entry) return;

  const mentioned = (ci && ci.mentionedJid) || [];
  const quotedSender = ci && ci.participant || null;
  const quoted = ci && ci.quotedMessage || null;

  const c = {
    platform: 'whatsapp',
    sock,
    msg,
    jid,
    sender,
    sids,
    isGroup,
    isOwner,
    u,
    cmd,
    args: parts,
    full: parts.join(' '),
    quoted,
    mentioned,
    quotedSender,

    target: () =>
      mentioned[0] ||
      quotedSender ||
      (
        (/@(\d{8,15})\b/.exec(text) || [])[1]
          ? RegExp.$1 + '@s.whatsapp.net'
          : null
      ),

    reply: (t, m) =>
      sock.sendMessage(jid, {
        text: t,
        mentions: m || []
      }, {
        quoted: msg
      }).then(r => rec(jid, r))
        .catch(e => console.log('REPLY FAIL', e.message)),

    sentLog,
    quotedId: ci && ci.stanzaId,
    rec: r => rec(jid, r),

    download: async (node, type) =>
      readStream(await downloadContentFromMessage(node, type))
  };

  try {
    await require('./lib/loading').run(
      c,
      entry,
      () => entry.fn(c)
    );
  } catch (e) {
    console.log('CMD ERROR', cmd, e && e.stack || e);
    c.reply('⚠️ Something went wrong. Try again.');
  }
}

// ---------------- connection ----------------

async function startBot() {
  const auth = await useMultiFileAuthState(AUTH_DIR);

  let version;

  try {
    version = (await fetchLatestBaileysVersion()).version;
  } catch (e) {}

  const sock = makeWASocket({
    auth: auth.state,
    version,
    logger: pino({ level: 'silent' }),
    printQRInTerminal: false,

    browser: B.Browsers
      ? B.Browsers.ubuntu('Chrome')
      : undefined,

    syncFullHistory: false,
    markOnlineOnConnect: false,
    generateHighQualityLinkPreview: false,

    fireInitQueries: false,
    shouldSyncHistoryMessage: () => false,
    emitOwnEvents: false,
    retryRequestDelayMs: 150,
    maxMsgRetryCount: 2,
    keepAliveIntervalMs: 25000
  });

  STATE.sock = sock;

  sock.ev.on('creds.update', auth.saveCreds);

  require('./lib/auth').hooks.onWhatsApp = async n => {
    if (!STATE.connected) return true;

    const r = await sock.onWhatsApp(n + '@s.whatsapp.net');

    return !!(r && r[0] && r[0].exists);
  };

  require('./lib/auth').hooks.sendDM = async (jid, text) => {
    if (!STATE.connected) throw new Error('offline');

    await sock.sendMessage(jid, { text });
  };

  require('./lib/duel').hooks.notify = (jid, text, mentions) =>
    sock.sendMessage(jid, {
      text,
      mentions
    }).catch(() => {});

  let pairAsked = false;

  sock.ev.on('connection.update', async u => {
    if (u.qr) {
      STATE.qr = u.qr;
      STATE.connected = false;

      const pn = (process.env.PAIRING_NUMBER || '')
        .replace(/[^0-9]/g, '');

      if (pn && !sock.authState.creds.registered) {
        if (!pairAsked) {
          pairAsked = true;

          try {
            console.log(
              'PAIRING CODE: ' +
              await sock.requestPairingCode(pn) +
              ' (WhatsApp > Linked devices > Link with phone number)'
            );
          } catch (e) {
            console.log('Pairing code failed:', e.message);
            pairAsked = false;
          }
        }
      } else if (!pn) {
        try {
          require('qrcode-terminal').generate(u.qr, {
            small: true
          });
        } catch (e) {}
      }
    }

    if (u.connection === 'open') {
      STATE.connected = true;
      STATE.qr = null;

      console.log('THE NARRATOR CONNECTED');

      M.warm();

      try {
        if (OTP_WORKER_LOADED) {
          try { stopByroxiaOTPWorker(); } catch (e) {}
          startByroxiaOTPWorker(sock);
          console.log('[BYROXIA OTP] Delivery worker started');
        }
      } catch (e) {
        console.log(
          '[BYROXIA OTP] Worker error:',
          e && e.stack || e
        );
      }
    }

    if (u.connection === 'close') {
      STATE.connected = false;

      try {
        if (OTP_WORKER_LOADED) stopByroxiaOTPWorker();
      } catch (e) {
        console.log('[BYROXIA OTP] Stop error:', e.message);
      }

      const code =
        u.lastDisconnect &&
        u.lastDisconnect.error &&
        u.lastDisconnect.error.output
          ? u.lastDisconnect.error.output.statusCode
          : 0;

      try {
        sock.ev.removeAllListeners();
        sock.end && sock.end(undefined);
      } catch (e) {}

      if (code === DisconnectReason.loggedOut) {
        console.log(
          'Logged out. Moving the old session aside (not deleted); a new login code/QR will be created.'
        );

        try {
          const keep = AUTH_DIR + '.loggedout';

          fs.rmSync(keep, {
            recursive: true,
            force: true
          });

          fs.renameSync(AUTH_DIR, keep);

          fs.mkdirSync(AUTH_DIR, {
            recursive: true
          });
        } catch (e) {
          console.log('Could not move session aside: ' + e.message);
        }
      }

      STATE.replaced =
        code === DisconnectReason.connectionReplaced
          ? (STATE.replaced || 0) + 1
          : 0;

      console.log(
        '[CONN] closed, code ' +
        code +
        (
          code === DisconnectReason.connectionReplaced
            ? ' = SAME WHATSAPP LOGIN IS RUNNING ON ANOTHER HOST/PC. Stop the other one (Render, Vercel, PC) so only ONE copy runs.'
            : ''
        )
      );

      setTimeout(
        () => startBot().catch(e =>
          console.log('RESTART FAIL', e.message)
        ),
        code === DisconnectReason.connectionReplaced
          ? Math.min(300000, 30000 * STATE.replaced)
          : 2500
      );
    }
  });

  sock.ev.on('messages.upsert', ev => {
    if (ev.type && ev.type !== 'notify') return;

    for (const m of ev.messages) {
      handle(sock, m).catch(e =>
        console.log('HANDLE ERROR', e && e.message)
      );
    }
  });

  async function registerGroup(sock, jid, force) {
    try {
      const m = await G.meta(sock, jid, true);
      const cfg = db.groupCfg(jid);

      if (force) cfg.registered = {};

      cfg.registered = cfg.registered || {};

      const MAX = Number(process.env.REG_ANNOUNCE_MAX || 40);
      let sent = 0;

      for (const p of m.participants) {
        const id = p.phoneNumber || p.jid || p.id;

        if (!id || cfg.registered[id]) continue;

        if (p.id && p.id.endsWith('@lid') && p.phoneNumber) {
          db.link(p.id, p.phoneNumber);
        }

        const u = db.getUser(id, p.notify || p.name);
        HUN.of(u);

        const BL = require('./lib/bleach');

        let b = BL.p(u);

        if (!b) {
          const aw = BL.awaken(u);
          b = aw.ok ? aw.b : BL.p(u);
        }

        cfg.registered[id] = 1;

        if (sent < MAX && b) {
          sent++;

          const f = BL.byId(b.faction);
          const mx = BL.maxes(b);

          await sock.sendMessage(jid, {
            text:
              '「SOUL AWAKENING · REGISTRATION」\n\n' +
              '@' + num(id) + '\n\n' +
              'Faction: ' + f.name + '\n' +
              'Soul Rank: ' + BL.rankOf(b) +
              ' · Level ' + BL.levelOf(b) + '\n' +
              'Zanpakuto: ' + b.zan.name + '\n' +
              'Shikai: ' +
              (b.zan.shikai ? 'Awakened' : 'Sealed') + '\n' +
              'Bankai: ' + b.zan.bankai + '\n\n' +
              'HP: ' + b.hp + '/' + mx.hp + '\n' +
              'Reiatsu: ' + b.rei + '/' + mx.rei + '\n' +
              'Reiatsu Points: ' + b.rp + '\n\n' +
              'Faction ability: ' + f.ability + '\n' +
              'Specialty: ' + f.spec + '\n' +
              'Advantage: ' + f.passive + '\n' +
              'Weakness: ' + f.weakness + '\n\n' +
              'The Narrator acknowledges your soul. Welcome to Soul Society.',
            mentions: [id]
          }).then(r => rec(jid, r)).catch(() => {});

          await new Promise(r => setTimeout(r, 1100));
        }
      }

      db.save();
    } catch (e) {
      console.log('REGISTER GROUP', e.message);
    }
  }

  global.__registerGroup = registerGroup;

  sock.ev.on('groups.upsert', gs =>
    gs.forEach(g => registerGroup(sock, g.id))
  );

  sock.ev.on('groups.update', us =>
    us.forEach(g => G.invalidate(g.id))
  );

  sock.ev.on('group-participants.update', async ev => {
    G.invalidate(ev.id);

    const botNum = sock.user && sock.user.id.split(':')[0];

    if (
      ev.action === 'add' &&
      ev.participants.some(
        p =>
          String(typeof p === 'string' ? p : p.id)
            .split('@')[0] === botNum
      )
    ) {
      registerGroup(sock, ev.id);
    } else if (ev.action === 'add') {
      try {
        await registerGroup(sock, ev.id);
      } catch (e) {}
    }

    if (
      ev.action !== 'add' ||
      !db.groupCfg(ev.id).welcome
    ) return;

    try {
      const m = await G.meta(sock, ev.id, true);

      for (const p of ev.participants) {
        const id = typeof p === 'string' ? p : p.id;
        const pic = await M.pfp(sock, id);

        await M.image(
          sock,
          ev.id,
          [pic, () => M.waifu('waifu')],
          '👋 Welcome @' + num(id) +
          ' to *' + m.subject + '*!\n' +
          'Type *' + PREFIX + 'menu* to see what I can do. ⚔️',
          [id]
        );
      }
    } catch (e) {}
  });
}

// yt-dlp and Deno are installed and verified by Docker.
// Avoid racing music
// requests with a boot-time self-update.

process.on('uncaughtException', e => {
  console.log('FATAL', e && e.stack || e);
  process.exit(1);
});

process.on('unhandledRejection', e =>
  console.log('UNHANDLED', e && e.message || e)
);

setInterval(() => {
  if (STATE.connected) {
    STATE.upAt = Date.now();
  } else if (
    Date.now() -
    (STATE.upAt || (STATE.upAt = Date.now())) >
    600000
  ) {
    console.log('WhatsApp has been offline for 10 minutes, restarting.');
    process.exit(1);
  }
}, 30000).unref();

setInterval(() => {
  try {
    if (!STATE.connected || !STATE.sock) return;

    const gs = Object.keys(db.data.groups || {})
      .filter(j =>
        j.endsWith('@g.us') &&
        db.data.groups[j].registered
      );

    const r = require('./lib/dungeons').tick(
      gs,
      j => (db.data.groups[j] && db.data.groups[j].name) || null
    );

    if (r) {
      STATE.sock.sendMessage(r.jid, {
        text: r.text
      }).then(m => rec(r.jid, m)).catch(() => {});
    }
  } catch (e) {
    console.log('DUNGEON TICK', e.message);
  }
}, 60000).unref();

setInterval(() => {
  try {
    if (!STATE.connected || !STATE.sock) return;

    ARCH.initiate(
      Array.from(ARCH.state.active.keys())
        .filter(j => j.endsWith('@g.us'))
    ).forEach(o =>
      STATE.sock.sendMessage(o.jid, {
        text: o.text
      }).then(r => rec(o.jid, r)).catch(() => {})
    );
  } catch (e) {}
}, 10 * 60000).unref();

setInterval(() => {
  try {
    if (!STATE.connected || !STATE.sock) return;

    const gs = Object.keys(db.data.groups || {})
      .filter(j =>
        j.endsWith('@g.us') &&
        db.data.groups[j].registered
      );

    (
      require('./lib/extra').watTick(
        gs,
        j => (db.data.groups[j] && db.data.groups[j].name) || null
      ) || []
    ).forEach(o =>
      STATE.sock.sendMessage(o.jid, {
        text: o.text
      }).then(m => rec(o.jid, m)).catch(() => {})
    );
  } catch (e) {
    console.log('WAT TICK', e.message);
  }
}, 5 * 60000).unref();

setTimeout(() =>
  require('./lib/ai').selfTest().catch(() => {}),
  4000
);

startBot().catch(e => {
  console.log('START FAIL', e.message);
  process.exit(1);
});
