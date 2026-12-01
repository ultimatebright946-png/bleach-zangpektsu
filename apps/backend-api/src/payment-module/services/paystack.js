const crypto = require('crypto');
const secret = () => process.env.PAYMENT_SECRET_KEY;
async function initialize({ email, amountNaira, reference, metadata }) {
  if (!secret()) throw new Error('PAYMENT_SECRET_KEY is not configured');
  const response = await fetch('https://api.paystack.co/transaction/initialize', {
    method: 'POST', headers: { Authorization: `Bearer ${secret()}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, amount: amountNaira * 100, reference, callback_url: process.env.PAYSTACK_CALLBACK_URL, metadata })
  });
  const json = await response.json();
  if (!response.ok || !json.status) throw new Error(json.message || 'Paystack initialization failed');
  return json.data;
}
async function verify(reference) {
  const response = await fetch(`https://api.paystack.co/transaction/verify/${encodeURIComponent(reference)}`, { headers: { Authorization: `Bearer ${secret()}` } });
  const json = await response.json();
  if (!response.ok || !json.status) throw new Error(json.message || 'Paystack verification failed');
  return json.data;
}
function validSignature(rawBody, signature) {
  if (!process.env.PAYMENT_WEBHOOK_SECRET || !signature) return false;
  const expected = crypto.createHmac('sha512', process.env.PAYMENT_WEBHOOK_SECRET).update(rawBody).digest('hex');
  const a = Buffer.from(expected, 'hex'); const b = Buffer.from(signature, 'hex');
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}
module.exports = { initialize, verify, validSignature };
