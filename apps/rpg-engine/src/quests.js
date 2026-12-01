export function validateQuestReward(quest,completion){
  if(!quest||!completion) throw new Error('Quest and completion required');
  if(completion.userId!==quest.assignedUserId) throw new Error('Quest is not assigned to this player');
  if(quest.status!=='active') throw new Error('Quest is not active');
  const xp=Math.max(0,Math.min(quest.rewardXp||0,50000));
  return {status:'completed',rewardXp:xp,completedAt:new Date().toISOString()};
}
