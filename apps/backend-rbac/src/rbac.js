const ROLE_PERMISSIONS = {
  creator: ['*'],
  global_moderator: ['reports:read','reports:resolve','users:warn','users:mute','users:suspend','chat:moderate','tickets:read','tickets:reply','audit:read'],
  rpg_moderator: ['rpg:reports:read','rpg:disputes:resolve','rpg:events:manage','rpg:activity:read'],
  website_moderator: ['content:reports:read','content:moderate','accounts:abuse:read'],
  support_moderator: ['tickets:read','tickets:reply','payments:status:read','tickets:escalate'],
  event_moderator: ['events:manage','events:participants:read','events:submissions:review']
};

export function requireAuth(req,res,next){
  if(!req.user?.id || !req.user?.role) return res.status(401).json({error:'Authentication required'});
  next();
}
export function requirePermission(permission){
  return (req,res,next)=>{
    const role = req.user?.role;
    const permissions = ROLE_PERMISSIONS[role] || [];
    if(permissions.includes('*') || permissions.includes(permission)) return next();
    return res.status(403).json({error:'Insufficient permission'});
  };
}
export function isCreator(req){
  return req.user?.role === 'creator';
}
export { ROLE_PERMISSIONS };
