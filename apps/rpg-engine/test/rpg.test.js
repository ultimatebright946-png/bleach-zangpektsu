import test from 'node:test';
import assert from 'node:assert/strict';
import {createCharacter,awardXp,rankForLevel,createZanpakuto,unlockRelease,resolveTurn} from '../src/index.js';

test('creates valid origin and capped character',()=>{
 const c=createCharacter({userId:'u1',name:'Ichigo',origin:'soul_reaper'});
 assert.equal(c.level,1); assert.equal(c.rank,'Academy');
});
test('rejects invalid origin',()=>assert.throws(()=>createCharacter({userId:'u',origin:'dragon'})));
test('rank progression follows thresholds',()=>assert.equal(rankForLevel(80),'Captain'));
test('XP levels but never exceeds cap',()=>{
 const c={level:124,xp:0,skillPoints:0,rank:'Special Threat'};
 const next=awardXp(c,100000);
 assert.equal(next.level,125);
});
test('Bankai requires level and Shikai',()=>{
 const c={level:60}; const z=createZanpakuto({name:'Z',spirit:'Spirit'});
 assert.throws(()=>unlockRelease(c,z,'bankai'));
});
test('combat consumes Reiatsu and applies bounded damage',()=>{
 const a={currentReiatsu:50,stats:{attack:10}};
 const d={currentHealth:100,stats:{defense:5}};
 const out=resolveTurn({attacker:a,defender:d,skill:{power:20,reiatsuCost:10},seededRoll:0.9});
 assert.equal(out.attacker.currentReiatsu,40); assert.ok(out.event.damage>0);
});
