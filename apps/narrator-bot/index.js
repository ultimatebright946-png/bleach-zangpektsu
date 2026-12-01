// ============================================================
// THE NARRATOR — BLEACH RPG WHATSAPP BOT
// Main entry point
// ============================================================

// Always run under the supervisor.
if (!process.env.MALFOY_CHILD && !process.env.MALFOY_NO_SUPERVISOR) {
  require('./start');
  return;
}

require('dotenv').config();

const fs = require('fs');
const path = require('path');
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

const PREFIX = process.env.PREFIX || '.';
const PORT = Number(process.env.PORT || 3000);

const DATA_DIR = db.store.paths.DATA_DIR;
const AUTH_DIR = path.join(DATA_DIR, 'auth');

const OWNERS = (process.env.OWNER_NUMBER || '')
  .split(',')
  .map(s => s.replace(/[^0-9]/g, ''))
  .filter(Boolean);

fs.mkdirSync(AUTH_DIR, { recursive: true });

// ============================================================
// BYROXIA WHATSAPP OTP WORKER
// ============================================================

let startByroxiaOTPWorker = null;
let stopByroxiaOTPWorker = null;
let OTP_WORKER_LOADED = false;

let otpWorkerStarted = false;

function loadOtpWorker() {
  const candidates = [
    path.join(__dirname, 'lib', 'byroxia-otp-worker.js'),
    path.join(__dirname, 'byroxia-otp-worker.js'),
    path.join(__dirname, 'lib', 'byroxia', 'otp-worker.js'),
    path.resolve(__dirname, '../lib/byroxia-otp-worker.js'),
    path.resolve(__dirname, '../../lib/byroxia-otp-worker.js'),
    path.resolve(__dirname, '../../../lib/byroxia-otp-worker.js')
  ];

  for (const file of candidates) {
    if (!fs.existsSync(file)) continue;

    try {
      const worker = require(file);

      if (
        !worker ||
        typeof worker.startByroxiaOTPWorker !== 'function' ||
        typeof worker.stopByroxiaOTPWorker !== 'function'
      ) {
        console.log(
          '[BYROXIA OTP] Invalid worker exports:',
          file
        );
        continue;
      }

      startByroxiaOTPWorker = worker.startByroxiaOTPWorker;
      stopByroxiaOTPWorker = worker.stopByroxiaOTPWorker;

      OTP_WORKER_LOADED = true;

      console.log('[BYROXIA OTP] Worker loaded:', file);

      return true;
    } catch (e) {
      console.error(
        '[BYROXIA OTP] Worker loading failed:',
        e.message
      );
    }
  }

  console.warn(
    '[BYROXIA OTP] Worker not found. Website OTP delivery is disabled.'
  );

  return false;
}

loadOtpWorker();

async function startOTPWorker(sock) {
  if (!OTP_WORKER_LOADED || !startByroxiaOTPWorker) {
    return false;
  }

  if (otpWorkerStarted) {
    return true;
  }

  try {
    await startByroxiaOTPWorker(sock);
    otpWorkerStarted = true;

    console.log('[BYROXIA OTP] Delivery worker started');

    return true;
  } catch (e) {
    console.error(
      '[BYROXIA OTP] Startup failed:',
      e && e.stack || e
    );

    return false;
  }
}

async function stopOTPWorker() {
  if (!OTP_WORKER_LOADED || !stopByroxiaOTPWorker) {
    return;
  }

  if (!otpWorkerStarted) return;

  try {
    await stopByroxiaOTPWorker();
  } catch (e) {
    console.error('[BYROXIA OTP] Stop failed:', e.message);
  }

  otpWorkerStarted = false;
}

// ============================================================
// CORE MODULES
// ============================================================

const ROLES = require('./lib/roles');
const G = require('./lib/groups');
const M = require('./lib/media');
const R = require('./lib/rpg');
const reg = require('./lib/registry');

const { num, rnd, between } = require('./lib/util');

// ============================================================
// COMMAND LOADER
// ============================================================

function loadCommand(name) {
  try {
    require('./commands/' + name);

    console.log('[COMMAND] Loaded:', name);

    return true;
  } catch (e) {
    console.error(
      '[COMMAND] FAILED:',
      name,
      e && e.stack || e
    );

    return false;
  }
}

const PRIMARY_COMMANDS = [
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
];

PRIMARY_COMMANDS.forEach(loadCommand);

try {
  require('./lib/legacy').apply();

  console.log('[LEGACY] Compatibility layer loaded');
} catch (e) {
  console.error('[LEGACY] Failed:', e.message);
}

const BLEACH_COMMANDS = [
  'hunter',
  'monarch',
  'dungeon',
  'extra',
  'powers',
  'music',
  'bleach'
];

BLEACH_COMMANDS.forEach(loadCommand);

// ============================================================
// GLOBAL STATE
// ============================================================

const STATE = {
  qr: null,
  connected: false,
  sock: null,
  upAt: Date.now(),
  replaced: 0,
  reconnecting: false
};

// ============================================================
// WEB SERVER
// ============================================================

require('./lib/server').start({
  routes: app => {
    app.get('/qr', async (req, res) => {
      if (
        !process.env.QR_KEY ||
        req.query.key !== process.env.QR_KEY
      ) {
        return res.status(403).send('Forbidden');
      }

      if (STATE.connected) {
        return res.send('Connected');
      }

      if (!STATE.qr) {
        return res.send(
          '<meta http-equiv="refresh" content="3">' +
          'Waiting for WhatsApp QR code...'
        );
      }

      try {
        const img = await QR.toDataURL(STATE.qr);

        return res.send(
          '<meta http-equiv="refresh" content="20">' +
          '<body style="background:#111;color:#fff;text-align:center;font-family:sans-serif">' +
          '<h3>WhatsApp &gt; Linked devices &gt; Link a device</h3>' +
          '<img src="' + img + '" width="320">'
        );
      } catch (e) {
        console.error('[QR] Generation failed:', e.message);

        return res.status(500).send('QR generation failed');
      }
    });

    app.get('/health', (req, res) => {
      res.json({
        ok: true,
        service: 'the-narrator',
        connected: STATE.connected,
        otpWorkerLoaded: OTP_WORKER_LOADED,
        otpWorkerStarted,
        uptime: process.uptime()
      });
    });
  }
});

// ============================================================
// MESSAGE HELPERS
// ============================================================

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

async function readStream(stream) {
  const chunks = [];

  for await (const chunk of stream) {
    chunks.push(chunk);
  }

  return Buffer.concat(chunks);
}

const seen = new Set();
const SENT = new Map();

function rec(jid, result) {
  try {
    if (result && result.key && result.key.id) {
      const list = SENT.get(jid) || [];

      list.push({
        key: result.key,
        t: Date.now()
      });

      if (list.length > 30) {
        list.shift();
      }

      SENT.set(jid, list);
    }
  } catch (e) {}

  return result;
}

function sentLog(jid, id) {
  const list = (SENT.get(jid) || []).filter(
    x => Date.now() - x.t < 14 * 60000
  );

  if (id) {
    const found = list.find(x => x.key.id === id);

    return found ? found.key : null;
  }

  return list.length
    ? list[list.length - 1].key
    : null;
}

// ============================================================
// THE NARRATOR AI
// ============================================================

const ARCH = require('./lib/architect');
const HUN = require('./lib/hunter');

let CONV = null;

function getConv() {
  if (CONV) return CONV;

  const sleep = ms =>
    new Promise(resolve => setTimeout(resolve, ms));

  CONV = require('./lib/conversation').create({
    info: ev => (ev && ev.who) || '',

    isOn: jid => ARCH.cfg(jid).on,

    locked: () =>
      !!(db.data.world && db.data.world.locked),

    fallback: ev =>
      ARCH.respond({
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

        if (!sock || !STATE.connected) return;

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

        const result = await sock.sendMessage(
          jid,
          { text },
          quoted ? { quoted } : {}
        ).catch(e => {
          console.error('[NARRATOR SEND]', e.message);

          return null;
        });

        rec(jid, result);

        return result;
      },

      async react(jid, emoji, msg) {
        try {
          if (!STATE.sock || !msg || !msg.key) {
            return false;
          }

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

// ============================================================
// AFK TRACKING
// ============================================================

const AFK_SEEN = new Map();

// ============================================================
// MESSAGE HANDLER
// ============================================================

async function handle(sock, msg) {
  if (
    !msg ||
    !msg.message ||
    !msg.key ||
    !msg.key.remoteJid
  ) {
    return;
  }

  if (
    msg.key.fromMe &&
    process.env.ALLOW_SELF !== 'true'
  ) {
    return;
  }

  const jid = msg.key.remoteJid;

  if (
    jid === 'status@broadcast' ||
    jid.endsWith('@newsletter') ||
    jid.endsWith('@broadcast')
  ) {
    return;
  }

  if (msg.key.id) {
    if (seen.has(msg.key.id)) return;

    seen.add(msg.key.id);

    if (seen.size > 800) {
      seen.delete(seen.values().next().value);
    }
  }

  try {
    msg.message =
      normalizeMessageContent(msg.message) ||
      msg.message;
  } catch (e) {}

  const isGroup = jid.endsWith('@g.us');

  // ----------------------------------------------------------
  // WhatsApp ID linking
  // ----------------------------------------------------------

  try {
    if (
      msg.key.participant &&
      msg.key.participantAlt
    ) {
      db.link(
        msg.key.participant,
        msg.key.participantAlt
      );
    }

    if (
      msg.key.participant &&
      msg.key.participantPn
    ) {
      db.link(
        msg.key.participant,
        msg.key.participantPn
      );
    }

    if (
      !isGroup &&
      msg.key.remoteJidAlt
    ) {
      db.link(
        jid,
        msg.key.remoteJidAlt
      );
    }
  } catch (e) {}

  const sids = [
    msg.key.participant,
    msg.key.participantAlt,
    msg.key.participantPn
  ].filter(Boolean);

  let sender = msg.key.fromMe
    ? (
        String(sock.user && sock.user.id || '')
          .split(':')[0] + '@s.whatsapp.net'
      )
    : (
        isGroup
          ? (
              msg.key.participantAlt ||
              msg.key.participantPn ||
              msg.key.participant
            )
          : (
              jid.endsWith('@lid') &&
              msg.key.remoteJidAlt
                ? msg.key.remoteJidAlt
                : jid
            )
      );

  if (!sender) return;

  const text = textOf(msg).trim();

  const isOwner =
    !!msg.key.fromMe ||
    OWNERS.includes(num(sender));

  const u = db.getUser(sender, msg.pushName);

  if (u.banned && !isOwner) return;

  if (ROLES.isExiled(u) && !isOwner) {
    if (text.startsWith(PREFIX)) {
      sock.sendMessage(
        jid,
        {
          text:
            '⛓️ You have been Exiled from The Narrator. ' +
            'Your access is suspended.'
        },
        { quoted: msg }
      ).catch(() => {});
    }

    return;
  }

  const ci =
    (
      msg.message.extendedTextMessage &&
      msg.message.extendedTextMessage.contextInfo
    ) ||
    (
      msg.message.imageMessage &&
      msg.message.imageMessage.contextInfo
    ) ||
    (
      msg.message.videoMessage &&
      msg.message.videoMessage.contextInfo
    ) ||
    null;

  // ----------------------------------------------------------
  // GROUP MODERATION
  // ----------------------------------------------------------

  if (isGroup) {
    const mutedIds = db.muted(jid);

    if (
      mutedIds.length &&
      !isOwner &&
      [sender].concat(sids).some(
        id =>
          mutedIds.includes(id) ||
          mutedIds.includes(db.resolve(id))
      )
    ) {
      sock.sendMessage(jid, {
        delete: msg.key
      }).catch(() => {});

      return;
    }

    const cfg = db.groupCfg(jid);

    if (
      cfg.antilink &&
      text &&
      LINK_RE.test(text) &&
      !isOwner
    ) {
      const gi = await G.check({
        sock,
        jid,
        isGroup,
        sender,
        sids,
        isOwner
      }, false).catch(() => null);

      if (
        gi &&
        gi.botAdmin &&
        !gi.senderAdmin
      ) {
        sock.sendMessage(jid, {
          delete: msg.key
        }).catch(() => {});

        sock.sendMessage(jid, {
          text:
            '🔗 @' + num(sender) +
            ' links are not allowed here.',
          mentions: [sender]
        }).catch(() => {});

        return;
      }
    }
  }

  // ----------------------------------------------------------
  // CHAT XP
  // ----------------------------------------------------------

  const now = Date.now();

  if (
    isGroup &&
    now - (u.lastMsgXp || 0) > 120000
  ) {
    u.lastMsgXp = now;

    const result = R.gainXp(u, between(2, 4));

    db.save();

    if (result.ups) {
      sock.sendMessage(jid, {
        text:
          '🎉 *LEVEL UP!* @' +
          num(sender) +
          ' is now level *' +
          u.level +
          '*',
        mentions: [sender]
      }).catch(() => {});
    }
  }

  // ----------------------------------------------------------
  // CARD SPAWNS
  // ----------------------------------------------------------

  if (
    isGroup &&
    text &&
    !text.startsWith(PREFIX)
  ) {
    try {
      const spawn =
        require('./lib/cards').maybeSpawn(jid);

      if (spawn) {
        sock.sendMessage(jid, {
          text:
            require('./lib/menu').spawnText(
              spawn,
              'whatsapp'
            )
        }).catch(() => {});
      }
    } catch (e) {
      console.error('[SPAWN ERROR]', e.message);
    }
  }

  // ----------------------------------------------------------
  // AFK
  // ----------------------------------------------------------

  if (
    text &&
    u.afk &&
    !text.toLowerCase().startsWith(PREFIX + 'afk')
  ) {
    const mins = Math.max(
      1,
      Math.round((Date.now() - u.afk.t) / 60000)
    );

    delete u.afk;

    db.save();

    sock.sendMessage(
      jid,
      {
        text:
          '👋 Welcome back @' +
          num(sender) +
          '! You were AFK for *' +
          (
            mins >= 60
              ? Math.floor(mins / 60) +
                'h ' + (mins % 60) + 'm'
              : mins + ' min'
          ) +
          '*.',
        mentions: [sender]
      },
      { quoted: msg }
    ).catch(() => {});
  }

  if (isGroup && ci) {
    const tagged = new Set(
      [].concat(
        ci.mentionedJid || [],
        ci.participant ? [ci.participant] : []
      )
    );

    tagged.forEach(id => {
      const tu = db.data.users[db.resolve(id)];

      if (!tu || !tu.afk || tu.id === u.id) {
        return;
      }

      const key = jid + '|' + tu.id;
      const nowT = Date.now();

      if (
        nowT - (AFK_SEEN.get(key) || 0) < 60000
      ) {
        return;
      }

      AFK_SEEN.set(key, nowT);

      sock.sendMessage(
        jid,
        {
          text:
            '😴 @' + num(tu.id) +
            ' is AFK' +
            (tu.afk.r ? ': ' + tu.afk.r : '') +
            '\n_since ' +
            Math.max(
              1,
              Math.round((nowT - tu.afk.t) / 60000)
            ) +
            ' min ago_',
          mentions: [tu.id]
        },
        { quoted: msg }
      ).catch(() => {});
    });
  }

  // ----------------------------------------------------------
  // HUNTER DATA
  // ----------------------------------------------------------

  try {
    HUN.of(u);
  } catch (e) {}

  // ----------------------------------------------------------
  // THE NARRATOR CONVERSATION ENGINE
  // ----------------------------------------------------------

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
    !text.startsWith(PREFIX) &&
    !ownEcho &&
    !(msg.key.fromMe && !isGroup && !ownChat)
  ) {
    try {
      const meIds = [
        sock.user && sock.user.id,
        sock.user && sock.user.lid
      ].filter(Boolean).map(
        id =>
          id.split(':')[0]
            .split('@')[0]
      );

      const isMe = id =>
        meIds.includes(
          String(id)
            .split(':')[0]
            .split('@')[0]
        );

      const mentionedAll =
        (ci && ci.mentionedJid) || [];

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
        ? (
            'The speaker is THE CREATOR, the one who summoned you. ' +
            'Recognize their authority.'
          )
        : (
            'The speaker is a Soul Reaper named ' +
            u.name +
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
        id: msg.key.id,
        key: msg,
        ts:
          (
            (msg.messageTimestamp &&
              Number(msg.messageTimestamp)) ||
            0
          ) * 1000 || Date.now(),
        addressed,
        mentionedOthers:
          mentionedAll.length > 0 &&
          !mentionedAll.some(isMe),
        quotedOther:
          !!(
            ci &&
            ci.participant &&
            !isMe(ci.participant)
          ),
        isOwner,
        who,
        u
      });
    } catch (e) {
      console.error(
        '[THE NARRATOR ERROR]',
        e && e.stack || e
      );
    }
  }

  // ----------------------------------------------------------
  // COMMAND PROCESSING
  // ----------------------------------------------------------

  if (!text || !text.startsWith(PREFIX)) {
    return;
  }

  if (
    db.data.world &&
    db.data.world.locked &&
    !isOwner
  ) {
    return;
  }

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

    target: () => {
      if (mentioned[0]) return mentioned[0];

      if (quotedSender) return quotedSender;

      const match = /@(\d{8,15})\b/.exec(text);

      return match
        ? match[1] + '@s.whatsapp.net'
        : null;
    },

    reply: (message, mentions) =>
      sock.sendMessage(
        jid,
        {
          text: message,
          mentions: mentions || []
        },
        { quoted: msg }
      )
        .then(result => rec(jid, result))
        .catch(e => {
          console.error('[REPLY FAIL]', e.message);
          return null;
        }),

    sentLog,

    quotedId: ci && ci.stanzaId,

    rec: result => rec(jid, result),

    download: async (node, type) =>
      readStream(
        await downloadContentFromMessage(node, type)
      )
  };

  try {
    await require('./lib/loading').run(
      c,
      entry,
      () => entry.fn(c)
    );
  } catch (e) {
    console.error(
      '[COMMAND ERROR]',
      cmd,
      e && e.stack || e
    );

    c.reply(
      '⚠️ Something went wrong while executing this command.'
    );
  }
}

// ============================================================
// GROUP REGISTRATION
// ============================================================

async function registerGroup(sock, jid, force) {
  try {
    const meta = await G.meta(sock, jid, true);

    const cfg = db.groupCfg(jid);

    if (force) {
      cfg.registered = {};
    }

    cfg.registered = cfg.registered || {};

    const MAX = Number(
      process.env.REG_ANNOUNCE_MAX || 40
    );

    let sent = 0;

    for (const participant of meta.participants) {
      const id =
        participant.phoneNumber ||
        participant.jid ||
        participant.id;

      if (!id || cfg.registered[id]) {
        continue;
      }

      if (
        participant.id &&
        participant.id.endsWith('@lid') &&
        participant.phoneNumber
      ) {
        db.link(
          participant.id,
          participant.phoneNumber
        );
      }

      const u = db.getUser(
        id,
        participant.notify || participant.name
      );

      HUN.of(u);

      const BL = require('./lib/bleach');

      let soul = BL.p(u);

      if (!soul) {
        const awakening = BL.awaken(u);

        soul = awakening.ok
          ? awakening.b
          : BL.p(u);
      }

      cfg.registered[id] = 1;

      if (sent < MAX && soul) {
        sent++;

        const faction = BL.byId(soul.faction);
        const maxes = BL.maxes(soul);

        const message =
          '「SOUL AWAKENING · REGISTRATION」\n\n' +
          '@' + num(id) + '\n\n' +
          'Faction: ' + faction.name + '\n' +
          'Soul Rank: ' + BL.rankOf(soul) +
          ' · Level ' + BL.levelOf(soul) + '\n' +
          'Zanpakuto: ' + soul.zan.name + '\n' +
          'Shikai: ' +
          (soul.zan.shikai ? 'Awakened' : 'Sealed') +
          '\n' +
          'Bankai: ' + soul.zan.bankai + '\n\n' +
          'HP: ' + soul.hp + '/' + maxes.hp + '\n' +
          'Reiatsu: ' + soul.rei + '/' + maxes.rei + '\n' +
          'Reiatsu Points: ' + soul.rp + '\n\n' +
          'Faction ability: ' + faction.ability + '\n' +
          'Specialty: ' + faction.spec + '\n' +
          'Advantage: ' + faction.passive + '\n' +
          'Weakness: ' + faction.weakness + '\n\n' +
          'The Narrator acknowledges your soul. Welcome to Soul Society.';

        await sock.sendMessage(jid, {
          text: message,
          mentions: [id]
        }).then(result => rec(jid, result)).catch(() => {});

        await new Promise(resolve =>
          setTimeout(resolve, 1100)
        );
      }
    }

    db.save();

    console.log(
      '[GROUP REGISTRATION] Completed:',
      jid
    );
  } catch (e) {
    console.error(
      '[GROUP REGISTRATION]',
      e && e.stack || e
    );
  }
}

// ============================================================
// WHATSAPP CONNECTION
// ============================================================

async function startBot() {
  console.log('[WHATSAPP] Starting connection...');

  const auth = await useMultiFileAuthState(AUTH_DIR);

  let version;

  try {
    version = (
      await fetchLatestBaileysVersion()
    ).version;
  } catch (e) {
    console.log(
      '[WHATSAPP] Could not fetch latest version. Using Baileys default.'
    );
  }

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

  // ----------------------------------------------------------
  // AUTH HOOKS
  // ----------------------------------------------------------

  require('./lib/auth').hooks.onWhatsApp = async number => {
    if (!STATE.connected) return true;

    const result = await sock.onWhatsApp(
      number + '@s.whatsapp.net'
    );

    return !!(
      result &&
      result[0] &&
      result[0].exists
    );
  };

  require('./lib/auth').hooks.sendDM = async (jid, text) => {
    if (!STATE.connected) {
      throw new Error('WhatsApp is offline');
    }

    await sock.sendMessage(jid, { text });
  };

  require('./lib/duel').hooks.notify = (
    jid,
    text,
    mentions
  ) =>
    sock.sendMessage(jid, {
      text,
      mentions
    }).catch(() => {});

  // ----------------------------------------------------------
  // CONNECTION EVENTS
  // ----------------------------------------------------------

  let pairAsked = false;

  sock.ev.on('connection.update', async update => {
    if (update.qr) {
      STATE.qr = update.qr;
      STATE.connected = false;

      const pairingNumber = (
        process.env.PAIRING_NUMBER || ''
      ).replace(/[^0-9]/g, '');

      if (
        pairingNumber &&
        !auth.state.creds.registered
      ) {
        if (!pairAsked) {
          pairAsked = true;

          try {
            const code =
              await sock.requestPairingCode(pairingNumber);

            console.log(
              'PAIRING CODE: ' +
              code +
              ' (WhatsApp > Linked devices > Link with phone number)'
            );
          } catch (e) {
            console.error(
              '[PAIRING CODE ERROR]',
              e.message
            );

            pairAsked = false;
          }
        }
      } else if (!pairingNumber) {
        try {
          require('qrcode-terminal').generate(
            update.qr,
            { small: true }
          );
        } catch (e) {}
      }
    }

    // --------------------------------------------------------
    // CONNECTED
    // --------------------------------------------------------

    if (update.connection === 'open') {
      STATE.connected = true;
      STATE.qr = null;
      STATE.upAt = Date.now();
      STATE.reconnecting = false;

      console.log('================================');
      console.log('       THE NARRATOR ONLINE       ');
      console.log('================================');

      M.warm();

      await startOTPWorker(sock);
    }

    // --------------------------------------------------------
    // DISCONNECTED
    // --------------------------------------------------------

    if (update.connection === 'close') {
      STATE.connected = false;

      await stopOTPWorker();

      const code =
        update.lastDisconnect &&
        update.lastDisconnect.error &&
        update.lastDisconnect.error.output
          ? update.lastDisconnect.error.output.statusCode
          : 0;

      try {
        sock.ev.removeAllListeners();

        if (sock.end) {
          sock.end(undefined);
        }
      } catch (e) {}

      if (code === DisconnectReason.loggedOut) {
        console.log(
          '[WHATSAPP] Logged out. Preserving the old session.'
        );

        try {
          const keep = AUTH_DIR + '.loggedout';

          if (!fs.existsSync(keep)) {
            fs.renameSync(AUTH_DIR, keep);
          } else {
            console.log(
              '[WHATSAPP] Existing archived session found. Not overwriting it.'
            );
          }

          fs.mkdirSync(AUTH_DIR, {
            recursive: true
          });
        } catch (e) {
          console.error(
            '[WHATSAPP] Could not archive session:',
            e.message
          );
        }
      }

      STATE.replaced =
        code === DisconnectReason.connectionReplaced
          ? (STATE.replaced || 0) + 1
          : 0;

      console.log(
        '[CONNECTION] Closed. Code:',
        code
      );

      if (
        code === DisconnectReason.connectionReplaced
      ) {
        console.log(
          '[CONNECTION] Another device or host may be using this WhatsApp session. Ensure only one bot instance is active.'
        );
      }

      if (STATE.reconnecting) return;

      STATE.reconnecting = true;

      const delay =
        code === DisconnectReason.connectionReplaced
          ? Math.min(
              300000,
              30000 * STATE.replaced
            )
          : 2500;

      setTimeout(() => {
        STATE.reconnecting = false;

        startBot().catch(e => {
          console.error(
            '[RESTART FAILED]',
            e && e.stack || e
          );
        });
      }, delay);
    }
  });

  // ----------------------------------------------------------
  // INCOMING MESSAGES
  // ----------------------------------------------------------

  sock.ev.on('messages.upsert', event => {
    if (
      event.type &&
      event.type !== 'notify'
    ) {
      return;
    }

    for (const message of event.messages) {
      handle(sock, message).catch(e => {
        console.error(
          '[MESSAGE HANDLER ERROR]',
          e && e.stack || e
        );
      });
    }
  });

  // ----------------------------------------------------------
  // GROUP EVENTS
  // ----------------------------------------------------------

  global.__registerGroup = registerGroup;

  sock.ev.on('groups.upsert', groups => {
    groups.forEach(group =>
      registerGroup(sock, group.id)
    );
  });

  sock.ev.on('groups.update', updates => {
    updates.forEach(group =>
      G.invalidate(group.id)
    );
  });

  sock.ev.on(
    'group-participants.update',
    async event => {
      G.invalidate(event.id);

      const botNumber =
        sock.user &&
        sock.user.id
          .split(':')[0];

      if (
        event.action === 'add' &&
        event.participants.some(participant =>
          String(
            typeof participant === 'string'
              ? participant
              : participant.id
          ).split('@')[0] === botNumber
        )
      ) {
        await registerGroup(sock, event.id);
      } else if (event.action === 'add') {
        await registerGroup(sock, event.id);
      }

      if (
        event.action !== 'add' ||
        !db.groupCfg(event.id).welcome
      ) {
        return;
      }

      try {
        const meta = await G.meta(
          sock,
          event.id,
          true
        );

        for (const participant of event.participants) {
          const id =
            typeof participant === 'string'
              ? participant
              : participant.id;

          if (!id) continue;

          const pic = await M.pfp(sock, id);

          await M.image(
            sock,
            event.id,
            [
              pic,
              () => M.waifu('waifu')
            ],
            '👋 Welcome @' +
              num(id) +
              ' to *' +
              meta.subject +
              '*!\n' +
              'Type *' +
              PREFIX +
              'menu* to see what I can do. ⚔️',
            [id]
          );
        }
      } catch (e) {
        console.error(
          '[WELCOME ERROR]',
          e.message
        );
      }
    }
  );
}

// ============================================================
// BACKGROUND SYSTEMS
// ============================================================

// Prevent overlapping or unhandled fatal errors.
process.on('uncaughtException', error => {
  console.error(
    '[FATAL]',
    error && error.stack || error
  );

  process.exit(1);
});

process.on('unhandledRejection', error => {
  console.error(
    '[UNHANDLED REJECTION]',
    error && error.stack || error
  );
});

// Graceful shutdown: stop the OTP worker and close the WhatsApp socket.
// The supervisor (start.js) sends SIGTERM to this process and then saves a
// last copy of the login and database to Neon.
let SHUTTING_DOWN = false;

async function gracefulShutdown(signal) {
  if (SHUTTING_DOWN) return;
  SHUTTING_DOWN = true;

  console.log('[SHUTDOWN] ' + signal + ' received.');

  try {
    await stopOTPWorker();
  } catch (e) {}

  try {
    if (db && typeof db.save === 'function') db.save();
  } catch (e) {}

  try {
    if (STATE.sock && typeof STATE.sock.end === 'function') {
      STATE.sock.end(undefined);
    }
  } catch (e) {}

  setTimeout(() => process.exit(0), 500).unref();
}

['SIGTERM', 'SIGINT'].forEach(sig =>
  process.on(sig, () => gracefulShutdown(sig))
);

// ------------------------------------------------------------
// CONNECTION WATCHDOG
// ------------------------------------------------------------

setInterval(() => {
  if (STATE.connected) {
    STATE.upAt = Date.now();

    return;
  }

  if (
    Date.now() -
    (STATE.upAt || (STATE.upAt = Date.now())) >
    600000
  ) {
    console.error(
      '[WATCHDOG] WhatsApp has been offline for 10 minutes. Restarting.'
    );

    process.exit(1);
  }
}, 30000).unref();

// ------------------------------------------------------------
// DUNGEON TICK
// ------------------------------------------------------------

setInterval(() => {
  try {
    if (!STATE.connected || !STATE.sock) return;

    const groups = Object.keys(
      db.data.groups || {}
    ).filter(jid =>
      jid.endsWith('@g.us') &&
      db.data.groups[jid].registered
    );

    const result = require('./lib/dungeons').tick(
      groups,
      jid =>
        (
          db.data.groups[jid] &&
          db.data.groups[jid].name
        ) || null
    );

    if (result) {
      STATE.sock.sendMessage(result.jid, {
        text: result.text
      })
        .then(message => rec(result.jid, message))
        .catch(() => {});
    }
  } catch (e) {
    console.error('[DUNGEON TICK]', e.message);
  }
}, 60000).unref();

// ------------------------------------------------------------
// ARCHITECT EVENTS
// ------------------------------------------------------------

setInterval(() => {
  try {
    if (!STATE.connected || !STATE.sock) return;

    ARCH.initiate(
      Array.from(ARCH.state.active.keys())
        .filter(jid => jid.endsWith('@g.us'))
    ).forEach(event => {
      STATE.sock.sendMessage(event.jid, {
        text: event.text
      })
        .then(result => rec(event.jid, result))
        .catch(() => {});
    });
  } catch (e) {
    console.error('[ARCHITECT TICK]', e.message);
  }
}, 10 * 60000).unref();

// ------------------------------------------------------------
// WAT EVENTS
// ------------------------------------------------------------

setInterval(() => {
  try {
    if (!STATE.connected || !STATE.sock) return;

    const groups = Object.keys(
      db.data.groups || {}
    ).filter(jid =>
      jid.endsWith('@g.us') &&
      db.data.groups[jid].registered
    );

    const events =
      require('./lib/extra').watTick(
        groups,
        jid =>
          (
            db.data.groups[jid] &&
            db.data.groups[jid].name
          ) || null
      ) || [];

    events.forEach(event => {
      STATE.sock.sendMessage(event.jid, {
        text: event.text
      })
        .then(message => rec(event.jid, message))
        .catch(() => {});
    });
  } catch (e) {
    console.error('[WAT TICK]', e.message);
  }
}, 5 * 60000).unref();

// ============================================================
// AI SELF TEST
// ============================================================

setTimeout(() => {
  try {
    require('./lib/ai')
      .selfTest()
      .catch(e => {
        console.error('[AI SELF TEST]', e.message);
      });
  } catch (e) {
    console.error('[AI SELF TEST]', e.message);
  }
}, 4000);

// ============================================================
// START THE BOT
// ============================================================

console.log('[SYSTEM] Initializing The Narrator...');

startBot().catch(error => {
  console.error(
    '[START FAILED]',
    error && error.stack || error
  );

  process.exit(1);
});
