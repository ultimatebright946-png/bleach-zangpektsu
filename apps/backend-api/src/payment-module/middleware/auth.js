const jwt = require('jsonwebtoken');
const db = require('../db');
async function requireUser(req,res,next){
 try {
  const h=req.headers.authorization||'';
  const token=h.startsWith('Bearer ')?h.slice(7):'';
  if(!token||!process.env.JWT_SECRET)return res.status(401).json({error:'Authentication required'});
  const claims=jwt.verify(token,process.env.JWT_SECRET,{issuer:'byroxia-api',audience:'byroxia-apps'});
  const u=await db.query('SELECT id,byroxia_id,username,display_name,email,status,role FROM users WHERE id=$1',[claims.sub]);
  if(!u.rowCount||u.rows[0].status!=='active')return res.status(401).json({error:'Account unavailable'});
  req.user=u.rows[0];next();
 } catch(e){return res.status(401).json({error:'Invalid or expired session'});}
}
function requireCreator(req,res,next){
 if(!req.user||req.user.id!==process.env.CREATOR_USER_ID)return res.status(403).json({error:'Creator permission required'});
 next();
}
module.exports={requireUser,requireCreator};
