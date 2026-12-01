const express = require('express'); const crypto = require('crypto');
const db = require('../db'); const paystack = require('../services/paystack'); const wallet = require('../services/wallet'); const { requireUser } = require('../middleware/auth');
const router = express.Router();
router.get('/packages', async (_req,res) => { try { const r=await db.query('SELECT id,name,amount_ngn,btg_amount FROM payment_packages WHERE active=true ORDER BY amount_ngn'); res.json(r.rows); } catch(e){res.status(500).json({error:'Could not load packages'});} });
router.post('/initialize', requireUser, async (req,res) => {
  const { packageId }=req.body; if(!packageId) return res.status(400).json({error:'packageId required'});
  try {
    const q=await db.query('SELECT * FROM payment_packages WHERE id=$1 AND active=true',[packageId]); if(!q.rowCount) return res.status(404).json({error:'Package unavailable'});
    const pkg=q.rows[0]; const reference=`bx_${crypto.randomUUID()}`;
    const email=req.user.email; if(!email) return res.status(400).json({error:'Verified account email required for checkout'});
    await db.query(`INSERT INTO payments(user_id,package_id,provider,provider_reference,amount_ngn,btg_amount) VALUES($1,$2,'paystack',$3,$4,$5)`,[req.user.id,pkg.id,reference,pkg.amount_ngn,pkg.btg_amount]);
    const checkout=await paystack.initialize({email,amountNaira:Number(pkg.amount_ngn),reference,metadata:{byroxiaUserId:req.user.id,paymentReference:reference}});
    res.json({reference,authorization_url:checkout.authorization_url,access_code:checkout.access_code});
  } catch(e){res.status(502).json({error:'Checkout could not be initialized',detail:process.env.NODE_ENV==='development'?e.message:undefined});}
});
router.get('/history', requireUser, async(req,res)=>{try{const r=await db.query('SELECT provider_reference,amount_ngn,btg_amount,status,created_at FROM payments WHERE user_id=$1 ORDER BY created_at DESC LIMIT 100',[req.user.id]);res.json(r.rows);}catch(e){res.status(500).json({error:'Unable to load payment history'});}});
module.exports=router;
