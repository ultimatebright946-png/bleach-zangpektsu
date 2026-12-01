const crypto = require('crypto');

const API_URL = process.env.BYROXIA_API_URL;
const BOT_SECRET = process.env.BOT_OTP_SECRET;
const ENCRYPTION_SECRET = process.env.OTP_ENCRYPTION_KEY;

let timer = null;
let busy = false;
let activeSocket = null;

function decryptOTP(payload) {
  if (!ENCRYPTION_SECRET) {
    throw new Error('OTP_ENCRYPTION_KEY is missing');
  }

  const [ivHex, tagHex, encryptedHex] = payload.split(':');

  const key = crypto
    .createHash('sha256')
    .update(ENCRYPTION_SECRET)
    .digest();

  const decipher = crypto.createDecipheriv(
    'aes-256-gcm',
    key,
    Buffer.from(ivHex, 'hex')
  );

  decipher.setAuthTag(Buffer.from(tagHex, 'hex'));

  return Buffer.concat([
    decipher.update(Buffer.from(encryptedHex, 'hex')),
    decipher.final()
  ]).toString('utf8');
}

function getJid(number) {
  const digits = String(number).replace(/\D/g, '');

  return `${digits}@s.whatsapp.net`;
}

async function acknowledge(id, success) {
  const response = await fetch(
    `${API_URL}/auth/whatsapp/bot/ack`,
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-bot-secret': BOT_SECRET
      },
      body: JSON.stringify({ id, success })
    }
  );

  if (!response.ok) {
    throw new Error(`OTP acknowledgement failed: ${response.status}`);
  }
}

async function processQueue(sock) {
  if (busy || !sock || !API_URL || !BOT_SECRET) {
    return;
  }

  busy = true;

  try {
    const response = await fetch(
      `${API_URL}/auth/whatsapp/bot/queue`,
      {
        headers: {
          'x-bot-secret': BOT_SECRET
        }
      }
    );

    if (!response.ok) {
      throw new Error(`OTP queue returned ${response.status}`);
    }

    const data = await response.json();

    for (const job of data.jobs || []) {
      try {
        const code = decryptOTP(job.encrypted_code);
        const jid = getJid(job.whatsapp_number);

        const message =
          `🔐 *BYROXIA SECURITY SYSTEM*\n\n` +
          `Your verification code is:\n\n` +
          `*${code}*\n\n` +
          `This code expires in 5 minutes.\n` +
          `Do not share it with anyone.`;

        await sock.sendMessage(jid, {
          text: message
        });

        await acknowledge(job.id, true);

      } catch (error) {
        console.error('[BYROXIA OTP] Delivery failed:', error.message);

        try {
          await acknowledge(job.id, false);
        } catch (ackError) {
          console.error('[BYROXIA OTP] ACK failed:', ackError.message);
        }
      }
    }

  } catch (error) {
    console.error('[BYROXIA OTP] Worker error:', error.message);

  } finally {
    busy = false;
  }
}

function startByroxiaOTPWorker(sock) {
  if (!sock) {
    throw new Error('WhatsApp socket is required');
  }

  activeSocket = sock;

  if (timer) {
    clearInterval(timer);
  }

  console.log('[BYROXIA OTP] Delivery worker started');

  processQueue(activeSocket);

  timer = setInterval(() => {
    processQueue(activeSocket);
  }, 5000);
}

function stopByroxiaOTPWorker() {
  if (timer) {
    clearInterval(timer);
    timer = null;
  }

  activeSocket = null;
  console.log('[BYROXIA OTP] Delivery worker stopped');
}

module.exports = {
  startByroxiaOTPWorker,
  stopByroxiaOTPWorker
};
