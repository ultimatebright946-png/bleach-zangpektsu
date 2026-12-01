const express=require('express'); const db=require('../db'); const paystack=require('../services/paystack'); const wallet=require('../services/wallet');
const router=express.Router();
router.post('/paystack',express.raw({type:'application/json'}),async(req,res)=>{
 const signature=req.headers['x-paystack-signature']; if(!paystack.validSignature(req.body,signature))return res.sendStatus(401);
 let event;try{event=JSON.parse(req.body.toString('utf8'));}catch{return res.sendStatus(400);}
 const eventId=event.data&&event.data.reference?`${event.event}:${event.data.reference}`:null;if(!eventId)return res.sendStatus(200);
 try{
  const inserted=await db.query('INSERT INTO payment_webhook_events(provider_event_id,provider) VALUES($1,\'paystack\') ON CONFLICT DO NOTHING RETURNING provider_event_id',[eventId]);
  if(!inserted.rowCount)return res.sendStatus(200);
  if(event.event==='charge.success'){
   const verified=await paystack.verify(event.data.reference);
   const p=await db.query('SELECT amount_ngn,status FROM payments WHERE provider_reference=$1',[verified.reference]);
   if(!p.rowCount||verified.status!=='success'||verified.currency!=='NGN'||Number(verified.amount)!==Number(p.rows[0].amount_ngn)*100)throw new Error('Verified payment does not match expected record');
   await wallet.creditPayment({reference:verified.reference,providerPayload:verified});
  } else if(event.data&&event.data.reference){await db.query("UPDATE payments SET status='failed',updated_at=now() WHERE provider_reference=$1 AND status='pending'",[event.data.reference]);}
  await db.query('UPDATE payment_webhook_events SET processed_at=now(),result=$2 WHERE provider_event_id=$1',[eventId,'processed']);
  res.sendStatus(200);
 }catch(e){await db.query('UPDATE payment_webhook_events SET result=$2 WHERE provider_event_id=$1',[eventId,`error: ${e.message}`]).catch(()=>{});res.sendStatus(500);}
});
module.exports=router;
