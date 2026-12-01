const express=require('express'); const crypto=require('crypto'); const db=require('../db'); const {requireUser}=require('../middleware/auth');
const router=express.Router();
router.get('/products',async(_req,res)=>{try{const r=await db.query('SELECT id,slug,name,description,price_btg,stock FROM marketplace_products WHERE active=true ORDER BY name');res.json(r.rows);}catch(e){res.status(500).json({error:'Could not load products'});}});
router.post('/purchase',requireUser,async(req,res)=>{
 const {productId,quantity=1}=req.body; if(!productId||!Number.isInteger(quantity)||quantity<1||quantity>20)return res.status(400).json({error:'Valid productId and quantity (1-20) required'});
 const client=await db.connect(); try{
  await client.query('BEGIN'); const pr=await client.query('SELECT * FROM marketplace_products WHERE id=$1 AND active=true FOR UPDATE',[productId]); if(!pr.rowCount)throw Object.assign(new Error('Product unavailable'),{status:404});
  const product=pr.rows[0]; if(product.stock!==null&&product.stock<quantity)throw Object.assign(new Error('Insufficient stock'),{status:409});
  const total=BigInt(product.price_btg)*BigInt(quantity); await client.query('INSERT INTO btg_wallets(user_id,balance) VALUES($1,0) ON CONFLICT(user_id) DO NOTHING',[req.user.id]);
  const wr=await client.query('SELECT balance FROM btg_wallets WHERE user_id=$1 FOR UPDATE',[req.user.id]); const before=BigInt(wr.rows[0].balance); if(before<total)throw Object.assign(new Error('Insufficient BTG balance'),{status:402}); const after=before-total;
  const ref=`market:${crypto.randomUUID()}`; await client.query('UPDATE btg_wallets SET balance=$2,updated_at=now() WHERE user_id=$1',[req.user.id,after.toString()]);
  await client.query("INSERT INTO wallet_transactions(user_id,kind,amount,balance_before,balance_after,reference,description) VALUES($1,'purchase',$2,$3,$4,$5,$6)",[req.user.id,(-total).toString(),before.toString(),after.toString(),ref,`Marketplace: ${product.name}`]);
  const order=await client.query('INSERT INTO marketplace_orders(user_id,product_id,quantity,total_btg,wallet_reference) VALUES($1,$2,$3,$4,$5) RETURNING id,status',[req.user.id,productId,quantity,total.toString(),ref]);
  if(product.stock!==null)await client.query('UPDATE marketplace_products SET stock=stock-$2 WHERE id=$1',[productId,quantity]);
  await client.query('COMMIT');res.status(201).json({order:order.rows[0],chargedBTG:total.toString(),balanceBTG:after.toString()});
 }catch(e){await client.query('ROLLBACK');res.status(e.status||500).json({error:e.status?e.message:'Purchase failed'});}finally{client.release();}
});
module.exports=router;
