const crypto = require('crypto');

const OTP_EXPIRY_MINUTES = 5;

function generateOTP() {
  return crypto.randomInt(100000, 1000000).toString();
}

function hashOTP(number, code) {
  const pepper = process.env.OTP_HASH_SECRET;

  if (!pepper) {
    throw new Error('OTP_HASH_SECRET is missing');
  }

  return crypto
    .createHash('sha256')
    .update(`${number}:${code}:${pepper}`)
    .digest('hex');
}

function encryptOTP(code) {
  const secret = process.env.OTP_ENCRYPTION_KEY;

  if (!secret) {
    throw new Error('OTP_ENCRYPTION_KEY is missing');
  }

  const key = crypto
    .createHash('sha256')
    .update(secret)
    .digest();

  const iv = crypto.randomBytes(12);

  const cipher = crypto.createCipheriv(
    'aes-256-gcm',
    key,
    iv
  );

  const encrypted = Buffer.concat([
    cipher.update(code, 'utf8'),
    cipher.final()
  ]);

  const tag = cipher.getAuthTag();

  return [
    iv.toString('hex'),
    tag.toString('hex'),
    encrypted.toString('hex')
  ].join(':');
}

function decryptOTP(payload) {
  const secret = process.env.OTP_ENCRYPTION_KEY;

  if (!secret) {
    throw new Error('OTP_ENCRYPTION_KEY is missing');
  }

  const [ivHex, tagHex, encryptedHex] = payload.split(':');

  const key = crypto
    .createHash('sha256')
    .update(secret)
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

function normalizeWhatsAppNumber(number) {
  if (typeof number !== 'string') {
    throw new Error('WhatsApp number must be a string');
  }

  const normalized = number.replace(/[\s()-]/g, '');

  if (!/^\+[1-9]\d{7,14}$/.test(normalized)) {
    throw new Error(
      'Enter a valid international WhatsApp number, including country code'
    );
  }

  return normalized;
}

module.exports = {
  generateOTP,
  hashOTP,
  encryptOTP,
  decryptOTP,
  normalizeWhatsAppNumber,
  OTP_EXPIRY_MINUTES
};
