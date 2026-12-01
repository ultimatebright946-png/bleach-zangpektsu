const reg = require('../lib/registry');
const cfg = require('../../../packages/config/btg.json');
const PREFIX = process.env.PREFIX || '.';
const rate = cfg.rate.ngn / cfg.rate.btg;
const naira = n => '₦' + Number(n).toLocaleString('en-NG', { maximumFractionDigits: 2 });

reg.add(['btg', 'btgaccount', 'btgprice'], 'ECONOMY', c => {
  const raw = (c.args[0] || '').replace(/[,_]/g, '');
  if (raw && /^\d+(\.\d+)?$/.test(raw)) {
    const amount = Number(raw);
    if (!Number.isFinite(amount) || amount <= 0 || amount > 1e15) return c.reply('Enter a valid BTG amount.');
    return c.reply(`◈ *BTG CONVERSION*\n\n${amount.toLocaleString('en-NG')} BTG = *${naira(amount * rate)}*\n\nRate: 10,000 BTG = ₦4,000`);
  }
  return c.reply(`◈ *BYROXIA BTG TOP-UP*\n\nToken: *${cfg.tokenName} (${cfg.symbol})*\nRate: *10,000 BTG = ₦4,000*\n\n🏦 *BANK TRANSFER*\nAccount number: *${cfg.bankTransfer.accountNumber}*\nAccount name: *${cfg.bankTransfer.accountName}*\nCurrency: ${cfg.bankTransfer.currency}\n\nAfter payment, send your receipt and your Byroxia username/player ID to official support or an authorised moderator for verification. Include the exact BTG amount requested.\n\n⚠️ Bank transfers are reviewed manually. *Do not assume your wallet has been credited until the transaction appears in your BTG history.* Never send your PIN, OTP, or password.\n\nCalculate: *${PREFIX}btg 25000*`);
}, 'Show BTG rate, bank transfer details, or calculate BTG value', { usage: 'btg [amount]' });
