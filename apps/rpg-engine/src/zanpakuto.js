const RELEASES={shikai:10,bankai:60};
export function createZanpakuto({name,spirit,element='unknown'}){
  if(!name||!spirit) throw new Error('Name and spirit are required');
  return {name:String(name).slice(0,40),spirit:String(spirit).slice(0,80),
    element:String(element).slice(0,24),shikaiUnlocked:false,bankaiUnlocked:false,
    mastery:0,releaseState:'sealed'};
}
export function unlockRelease(character,zanpakuto,release){
  if(!['shikai','bankai'].includes(release)) throw new Error('Unknown release');
  if(character.level<RELEASES[release]) throw new Error(`Requires level ${RELEASES[release]}`);
  if(release==='bankai'&&!zanpakuto.shikaiUnlocked) throw new Error('Shikai required first');
  return {...zanpakuto,[`${release}Unlocked`]:true,releaseState:release};
}
export function setRelease(zanpakuto,state){
  if(!['sealed','shikai','bankai'].includes(state)) throw new Error('Invalid state');
  if(state==='shikai'&&!zanpakuto.shikaiUnlocked) throw new Error('Shikai locked');
  if(state==='bankai'&&!zanpakuto.bankaiUnlocked) throw new Error('Bankai locked');
  return {...zanpakuto,releaseState:state};
}
