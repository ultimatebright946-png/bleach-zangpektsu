const clamp=(n,min,max)=>Math.max(min,Math.min(max,n));
export function resolveTurn({attacker,defender,skill,seededRoll=Math.random()}){
  if(!attacker||!defender||!skill) throw new Error('Combat participants and skill required');
  const cost=clamp(Number(skill.reiatsuCost)||0,0,100000);
  const power=clamp(Number(skill.power)||0,0,100000);
  if(attacker.currentReiatsu<cost) throw new Error('Insufficient Reiatsu');
  const defense=clamp(Number(defender.stats?.defense)||0,0,100000);
  const critChance=clamp(Number(skill.critChance)||0,0,0.5);
  const critical=seededRoll<critChance;
  const raw=Math.max(1,power+(Number(attacker.stats?.attack)||0)-Math.floor(defense*.45));
  const damage=Math.max(1,Math.floor(raw*(critical?1.5:1)));
  return {
    attacker:{...attacker,currentReiatsu:attacker.currentReiatsu-cost},
    defender:{...defender,currentHealth:Math.max(0,defender.currentHealth-damage)},
    event:{type:'skill',skillId:String(skill.id||'basic').slice(0,40),damage,critical,
      defeated:Math.max(0,defender.currentHealth-damage)===0}
  };
}
