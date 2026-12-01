const db = require('../db');
async function creditPayment({ reference, providerPayload }) {
  const client = await db.connect();
  try {
    await client.query('BEGIN');
    const p = await client.query('SELECT * FROM payments WHERE provider_reference=$1 FOR UPDATE', [reference]);
    if (!p.rowCount) throw new Error('Payment reference not found');
    const payment = p.rows[0];
    if (payment.status === 'successful' && payment.credited_at) { await client.query('COMMIT'); return { alreadyCredited: true }; }
    const wallet = await client.query('INSERT INTO btg_wallets(user_id,balance) VALUES($1,0) ON CONFLICT(user_id) DO NOTHING', [payment.user_id]);
    const w = await client.query('SELECT balance FROM btg_wallets WHERE user_id=$1 FOR UPDATE', [payment.user_id]);
    const before = BigInt(w.rows[0].balance); const amount = BigInt(payment.btg_amount); const after = before + amount;
    await client.query('UPDATE btg_wallets SET balance=$2,updated_at=now() WHERE user_id=$1', [payment.user_id, after.toString()]);
    await client.query(`INSERT INTO wallet_transactions(user_id,kind,amount,balance_before,balance_after,reference,description)
      VALUES($1,'deposit',$2,$3,$4,$5,$6)`, [payment.user_id, amount.toString(), before.toString(), after.toString(), `payment:${reference}`, `Verified NGN payment ${reference}`]);
    await client.query("UPDATE payments SET status='successful',credited_at=now(),provider_payload=$2,updated_at=now() WHERE provider_reference=$1", [reference, providerPayload]);
    await client.query('COMMIT'); return { credited: amount.toString() };
  } catch (e) { await client.query('ROLLBACK'); throw e; } finally { client.release(); }
}
module.exports = { creditPayment };
