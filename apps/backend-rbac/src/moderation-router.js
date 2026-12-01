import express from 'express';
import {requireAuth,requirePermission,isCreator} from './rbac.js';

export const moderationRouter = express.Router();
moderationRouter.use(requireAuth);

moderationRouter.get('/permissions', (req,res)=>{
  // Frontend display helper only; API authorization must still run per endpoint.
  res.json({role:req.user.role,scope:req.user.scope || null});
});

moderationRouter.get('/overview', requirePermission('audit:read'), async (req,res)=>{
  // Replace with real database queries in your integrated backend.
  res.json({connected:false,notice:'Connect this endpoint to your audit/report/ticket services.'});
});

moderationRouter.post('/actions', requirePermission('reports:resolve'), async (req,res)=>{
  const {targetUserId,action,reason} = req.body || {};
  if(!targetUserId || !action || !String(reason||'').trim())
    return res.status(400).json({error:'targetUserId, action and reason are required'});
  if(String(targetUserId) === String(req.user.id))
    return res.status(400).json({error:'Moderators cannot apply this action to themselves'});
  // Integrate action allow-list, scoped target checks, persistence and immutable audit here.
  res.status(501).json({error:'Action handler must be connected to the application user/moderation service.'});
});

moderationRouter.get('/creator/check', requirePermission('*'), (req,res)=>{
  if(!isCreator(req)) return res.status(403).json({error:'Creator only'});
  res.json({creator:true});
});
