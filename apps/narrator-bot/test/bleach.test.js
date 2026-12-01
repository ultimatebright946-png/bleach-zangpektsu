'use strict';
const test = require('node:test'), assert = require('node:assert');
const { tmpDir, runIn } = require('./helpers');
test('awaken persists, hogyoku capped at 20, duel runs to a result, bankai Senkaimond', () => {
  const d = tmpDir('bl');
  const code = `
const db=require('./lib/db'),B=require('./lib/bleach');
const mk=(id,n)=>{const u=db.getUser(id,n);return u;};
const a=mk('1@s.whatsapp.net','A'),b=mk('2@s.whatsapp.net','B');
const r1=B.awaken(a,'kuchiki'),r2=B.awaken(a,'zaraki'),r3=B.awaken(b,'zaraki');
const out={again:r2.ok,faction:a.bleach.faction,blade:a.bleach.zan.name};
out.bankaiEarly=B.unlockBankai(a.bleach).ok;
let n=0;for(let i=0;i<30;i++){if(B.awardFragment('1@s.whatsapp.net','t').ok)n++;}
out.frags=n;out.global=B.hog().found.length;
out.buyBad=B.buy(a.bleach,'nope',1).ok;out.buyBroke=(a.bleach.rp=0,B.buy(a.bleach,'potion',1).ok);
const c=B.challenge('1@s.whatsapp.net','2@s.whatsapp.net','g');out.ch=c.ok;
out.dup=B.challenge('1@s.whatsapp.net','2@s.whatsapp.net','g').ok;
B.start(c.bt);let g=0,over=false;
while(!over&&g++<200){const id=c.bt.turn;const r=B.act(id,'attack');if(!r.ok)throw new Error(r.msg);over=r.over;}
out.over=over;out.winsTotal=a.bleach.wins+b.bleach.wins;out.outside=B.act('1@s.whatsapp.net','attack').ok;
db.flush&&db.flush();console.log(JSON.stringify(out));`;
  const r = runIn(d, code);
  assert.equal(r.code, 0, r.err);
  const o = JSON.parse(r.out.split('\n').pop());
  assert.equal(o.again, false); assert.equal(o.faction, 'kuchiki'); assert.equal(o.blade, 'Senbonzakura');
  assert.equal(o.bankaiEarly, false); assert.equal(o.frags, 20); assert.equal(o.global, 20);
  assert.equal(o.buyBad, false); assert.equal(o.buyBroke, false); assert.equal(o.ch, true); assert.equal(o.dup, false);
  assert.equal(o.over, true); assert.equal(o.winsTotal, 1); assert.equal(o.outside, false);
  const r2 = runIn(d, "const db=require('./lib/db');console.log(db.getUser('1@s.whatsapp.net').bleach.faction)");
  assert.equal(r2.out.split('\n').pop(), 'kuchiki');
});
test('commands load without errors and old names are replaced', () => {
  const r = runIn(tmpDir('bl2'), "process.env.MALFOY_CHILD='1';const reg=require('./lib/registry');['general','media','social','admin','economy','quest','web','guide','meters','play','guild','roles','owner','staff'].forEach(f=>require('./commands/'+f));require('./lib/legacy').apply();['Soul Reaper','Captain','Hollow Realm','extra','powers','music','bleach'].forEach(f=>require('./commands/'+f));console.log(['awaken','duel','bankai','hogyoku','givefragment'].map(n=>!!reg.get(n)).join(','),reg.get('duel').cat)");
  assert.equal(r.code, 0, r.err); assert.match(r.out.split('\n').pop(), /true,true,true,true,true BLEACH/);
});
