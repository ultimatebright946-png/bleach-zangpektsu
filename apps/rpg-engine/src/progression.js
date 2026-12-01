import {LEVEL_CAP,RANKS,XP_BASE,ORIGINS} from './constants.js';

export function xpToNext(level){
  const l=Math.max(1,Math.min(LEVEL_CAP,Math.floor(Number(level)||1)));
  return Math.floor(XP_BASE * l * (1 + l/18));
}
export function rankForLevel(level){
  const l=Math.max(1,Math.min(LEVEL_CAP,Math.floor(Number(level)||1)));
  return [...RANKS].reverse().find(r=>l>=r.minLevel)?.name ?? RANKS[0].name;
}
export function createCharacter({userId,name,origin}){
  if(!userId) throw new Error('userId required');
  if(!ORIGINS[origin]) throw new Error('Invalid origin');
  const base=ORIGINS[origin].stats;
  return {
    userId:String(userId),name:String(name||'Soul').trim().slice(0,32),
    origin,level:1,xp:0,rank:rankForLevel(1),
    stats:{...base},currentHealth:base.health,currentReiatsu:base.reiatsu,
    skillPoints:0,createdAt:new Date().toISOString()
  };
}
export function awardXp(character,amount){
  const n=Number(amount);
  if(!Number.isFinite(n)||n<=0||n>100000) throw new Error('Invalid XP amount');
  let xp=character.xp+n, level=character.level, gained=0;
  while(level<LEVEL_CAP && xp>=xpToNext(level)){xp-=xpToNext(level);level++;gained++;}
  return {...character,xp,level,rank:rankForLevel(level),skillPoints:(character.skillPoints||0)+gained*3};
}
