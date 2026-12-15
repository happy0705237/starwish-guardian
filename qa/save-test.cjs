const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const root=require('node:path').resolve(__dirname,'..');
let now=1_000_000;
function makeStorage({fail=false}={}){const data=new Map();return {getItem:k=>data.get(k)??null,setItem(k,v){if(fail)throw Error('quota');data.set(k,v)},data};}
function load(storage){const context={window:{},localStorage:storage,Date:{now:()=>now},JSON,Math};vm.createContext(context);const battle=['battle','acts','dawn'].map(k=>fs.readFileSync(require('node:path').join(root,'star-'+k+'.js'),'utf8')).join(';\n');const save=fs.readFileSync(require('node:path').join(root,'star-save.js'),'utf8');vm.runInContext(battle+';globalThis.StarBattle=window.StarBattle;',context);vm.runInContext(save+';globalThis.StarSave=window.StarSave;',context);return context.window;}
function fresh(){const storage=makeStorage(),w=load(storage);return {s:new w.StarSave.Save(),storage,w};}
{
 const {s,storage,w}=fresh();assert.ok(storage.data.has(w.StarSave.key),'initial save');assert.equal(s.d.gold,100);assert.equal(s.rank.level,1);
 s.plant(1,'tomato');assert.ok(s.plot(1).sec>0);assert.equal(s.harvest(1),undefined);
 s.water(1);assert.equal(s.d.plots[1].watered,true);const after=s.plot(1).sec;s.water(1);assert.equal(s.plot(1).sec,after,'watering once');
 now+=100_000;assert.equal(s.plot(1).stage,2);assert.equal(s.harvest(1),'番茄 +1');assert.equal(s.d.bag.tomato,1);
 assert.equal(s.sell('tomato'),'金币 +18');assert.equal(s.d.gold,118);
 s.feed('cat','carrot');assert.equal(s.petLevel('cat'),1);assert.equal(s.d.feeds,1);
 s.d.gold+=50;s.place(0,'lamp');s.place(1,'flowers');const gold=s.d.gold;s.place(0,'flowers');assert.deepEqual(Array.from(s.d.decor),['flowers','lamp',null]);assert.equal(s.d.gold,gold,'swapping owned decor is free');s.place(2,null);assert.equal(s.cozy,2);
 s.d.harvests=1;assert.ok(s.quests[0].ready);assert.ok(s.claim(0));assert.equal(s.claim(0),undefined,'quest cannot be claimed twice');
 s.d.normal=[];s.d.gold=1;assert.equal(s.upgrade('wand'),'金币不足，收菜卖出或完成委托可以赚金币');assert.equal(s.d.gold,1);s.d.gold=1000;assert.ok(s.upgrade('wand'));assert.equal(s.d.gold,930);s.d.cores=9;for(let i=2;i<=4;i++){assert.ok(s.upgrade('wand'));assert.equal(s.d.ranks.wand,i)}assert.equal(s.d.cores,0);const g=s.d.gold;assert.equal(s.upgrade('wand'),undefined);assert.equal(s.d.gold,g);
 const game={index:0,result:'win',starsWon:2,time:15};const reward=s.reward(game);assert.equal(reward.first,true);const gold1=s.d.gold,xp1=s.d.xp;assert.equal(s.reward(game),undefined,'same result not paid twice');assert.equal(s.d.gold,gold1);
 const replay={index:0,result:'win',starsWon:3,time:12};const rr=s.reward(replay);assert.equal(rr.first,false);assert.equal(s.d.gold-gold1,32);assert.equal(s.d.xp-xp1,25);assert.equal(s.d.normal[0].stars,3);
 const battleOpts=s.options();const base=new w.StarBattle.Battle(0,{}),boost=new w.StarBattle.Battle(0,{...battleOpts,gear:s.d.gear});assert.ok(boost.team[0].power>=base.team[0].power);assert.equal(boost.team[0].max,base.team[0].max);
 const stored=JSON.parse(storage.data.get(w.StarSave.key));const restored=new w.StarSave.Save();assert.equal(restored.d.gold,stored.gold);
}
{
 const storage=makeStorage();storage.setItem=(k,v)=>{throw Error('quota')};const w=load(storage);assert.doesNotThrow(()=>new w.StarSave.Save());const s=new w.StarSave.Save();assert.equal(s.canSave,false);assert.doesNotThrow(()=>{s.plant(1,'carrot');s.feed('cat','carrot');s.reward({index:0,result:'win',starsWon:1,time:20})});assert.equal(s.d.plots[1].crop,'carrot');assert.equal(s.d.normal.length,1);
}
console.log('save-test: all assertions passed');



