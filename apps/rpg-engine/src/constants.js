export const LEVEL_CAP = 125;
export const RANKS = [
  {name:'Academy',minLevel:1},
  {name:'Unseated',minLevel:5},
  {name:'Seated Officer',minLevel:20},
  {name:'Lieutenant',minLevel:45},
  {name:'Captain',minLevel:75},
  {name:'Special Threat',minLevel:100},
  {name:'Transcendent',minLevel:120}
];
export const ORIGINS = {
  soul_reaper:{label:'Soul Reaper',stats:{health:110,reiatsu:115,attack:10,defense:10,speed:10}},
  hollow:{label:'Hollow',stats:{health:125,reiatsu:90,attack:13,defense:8,speed:9}},
  arrancar:{label:'Arrancar',stats:{health:115,reiatsu:110,attack:12,defense:9,speed:11}},
  quincy:{label:'Quincy',stats:{health:95,reiatsu:120,attack:11,defense:8,speed:12}},
  fullbringer:{label:'Fullbringer',stats:{health:100,reiatsu:100,attack:10,defense:10,speed:12}},
  visored:{label:'Visored',stats:{health:105,reiatsu:110,attack:11,defense:10,speed:10}}
};
export const XP_BASE = 100;
