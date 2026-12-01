require('dotenv').config();
const express=require('express'); const app=express();
app.get('/health',(_req,res)=>res.json({ok:true,service:'byroxia-phase3-payments-marketplace'}));
app.use('/webhooks',require('./routes/webhook'));
app.use(express.json({limit:'32kb'}));
app.use('/payments',require('./routes/payments'));
app.use('/marketplace',require('./routes/marketplace'));
app.use((err,_req,res,_next)=>{console.error(err);res.status(500).json({error:'Internal server error'});});
const port=Number(process.env.PORT||3000);app.listen(port,()=>console.log(`Byroxia Phase 3 API listening on ${port}`));
