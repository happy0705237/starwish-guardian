'use strict';
// 存档码仅用于离线迁移。校验和检测复制错误，导入时仍须逐项检查数据。
(() => {
  const {fresh,key,pets,crops,furniture,meals,Save}=StarSave;
  const {items,names}=StarBattle;
  const fields=['gear','ranks','xp','gold','solo','sound','selected','hard','normal','eclipse',
    'pet','petXP','bag','plots','decor','owned','claimed','harvests','feeds','upgrades',
    'outfits','readMail','kills','sky','pats','meal','trialBest','nightBest','badges','autoAttack','legacyFan','visits','encounter','bottles','voucher','quickSeed',
    'cores','dust','seals','starClaimed','contracts','maxHeat','heatClaimed','runes','runeEquip',
    'nightUpgrades','nightMilestones','trialTiers','trialShop','bestiaryClaimed'];
  const check=value=>{if(!value)throw Error('存档内容不完整或不符合游戏规则')};
  const natural=(v,max=Number.MAX_SAFE_INTEGER)=>Number.isSafeInteger(v)&&v>=0&&v<=max;
  const list=(v,n)=>Array.isArray(v)&&v.length===n;
  const unique=(arr,fn)=>Array.isArray(arr)&&arr.length===new Set(arr).size&&arr.every(fn);
  const known=(obj,k)=>typeof k==='string'&&Object.hasOwn(obj,k);
  const dictionary=(d,fn)=>{
    check(d&&typeof d==='object'&&!Array.isArray(d));
    check(Object.entries(d).every(([k,v])=>fn(k,v)));
  };
  function validate(d){
    for(const field of ['xp','gold','harvests','feeds','upgrades','cores','dust','seals'])check(natural(d[field]));
    for(const field of ['solo','hard','sound','autoAttack','legacyFan'])check(typeof d[field]==='boolean');
    for(const records of [d.normal,d.eclipse]){
      check(Array.isArray(records)&&records.length<=12);
      check(!records.length||records.at(-1)!==null);
      for(const r of records){
        if(r===null)continue;
        check(r&&natural(r.stars,3)&&r.stars>=1&&Number.isFinite(r.best)&&r.best>0);
        dictionary(r,k=>k==='stars'||k==='best');
      }
    }
    // 客机可以随房主跨图。成绩独立保存，本地选关仍按地图的前置条件校验。
    const preview=Object.create(Save.prototype);preview.d=d;
    const done=preview.done;
    check(natural(d.selected,11)&&preview.unlocked(d.selected));
    check(natural(d.visits)&&[null,'ship','bottle'].includes(d.encounter)&&unique(d.bottles,n=>natural(n,2)));
    check(typeof d.voucher==='boolean'&&typeof d.quickSeed==='boolean');
    const item=k=>known(items,k)&&items[k].slot!=null&&(k==='fan'&&d.legacyFan&&done===1||StarBattle.itemOpen(k,done,d.eclipse.slice(0,6).filter(Boolean).length));
    check(list(d.gear,2)&&d.gear.every(kit=>list(kit,3)&&kit.every((id,i)=>item(id)&&items[id].slot===i)));
    dictionary(d.ranks,(k,v)=>item(k)&&natural(v,4));
    check(known(pets,d.pet)&&pets[d.pet].unlock<=done);
    dictionary(d.petXP,(k,v)=>known(pets,k)&&natural(v,28));
    dictionary(d.bag,(k,v)=>known(crops,k)&&natural(v));
    check(Object.keys(pets).every(id=>Object.hasOwn(d.petXP,id)));
    check(Object.keys(crops).every(id=>Object.hasOwn(d.bag,id)));
    dictionary(d.pats,(k,v)=>known(pets,k)&&natural(v));
    check(list(d.plots,3));
    for(const p of d.plots)if(p!==null){
      check(known(crops,p?.crop)&&natural(p.until));
      dictionary(p,(k,v)=>['crop','until'].includes(k)||k==='watered'&&typeof v==='boolean');
    }
    check(unique(d.owned,id=>known(furniture,id)));
    check(list(d.decor,3)&&unique(d.decor.filter(id=>id!==null),id=>d.owned.includes(id)));
    check(unique(d.claimed,n=>natural(n,11)));
    check(['day','dusk','night'].includes(d.sky));
    check(d.meal===null||known(meals,d.meal));
    check(unique(d.readMail,id=>typeof id==='string'&&/^(?:d(?:[0-9]|1[01])|wish|dawn|(?:cat|bunny|fox|otter)[35]|e(?:[13579]|11))$/.test(id)));
    dictionary(d.kills,(k,v)=>known(names,k)&&natural(v));
    dictionary(d.trialBest,(k,v)=>/^(normal|eclipse)(Solo|Duo)(dawn|both)?$/.test(k)&&Number.isFinite(v)&&v>0&&
      (k.includes('Duo')||done>=(/dawn|both/.test(k)?12:6)));
    dictionary(d.nightBest,(k,v)=>{
      dictionary(v,id=>['waves','ms','seed'].includes(id));
      return /^(normal|eclipse)(Solo|Duo)$/.test(k)&&(k.endsWith('Duo')||done>=6)&&natural(v.waves)&&v.waves>0&&natural(v.ms)&&v.ms>0&&natural(v.seed,9999)&&v.seed>=1000;
    });
    dictionary(d.starClaimed,(k,v)=>/^[ne](?:[0-9]|1[01])$/.test(k)&&natural(v,7)&&v>0);
    check(unique(d.contracts,id=>known(StarBattle.contracts,id))&&natural(d.maxHeat,12));
    check(unique(d.heatClaimed,n=>[2,4,6,8,10,12].includes(n)&&n<=d.maxHeat));
    check(unique(d.runes,id=>known(StarBattle.runes,id)));
    check(list(d.runeEquip,2)&&d.runeEquip.every(id=>id===null||d.runes.includes(id)));
    dictionary(d.nightUpgrades,(k,v)=>known(StarSave.talents,k)&&natural(v,3));
    check(unique(d.nightMilestones,n=>[5,10,15,20].includes(n)));
    dictionary(d.trialTiers,(k,v)=>/^(normal|eclipse)(Solo|Duo)(dawn|both)?$/.test(k)&&natural(v,4)&&v>0);
    check(unique(d.trialShop,id=>known(StarSave.shop,id)&&id!=='cores'));
    dictionary(d.bestiaryClaimed,(k,v)=>known(names,k)&&natural(v,3));
    check(StarBadges.valid(d.badges));
    check(list(d.outfits,2)&&d.outfits.every(n=>n===null||natural(n,17)&&StarBook.unlocked(preview,n)));
    return d;
  }
  function checksum(text){
    let hash=2166136261;
    for(let i=0;i<text.length;i++)hash=Math.imul(hash^text.charCodeAt(i),16777619);
    return (hash>>>0).toString(16).padStart(8,'0');
  }
  function encode(d){
    const base=fresh(),entries=[];
    fields.forEach((k,i)=>{
      if(k==='gold'||k==='autoAttack'||JSON.stringify(d[k])!==JSON.stringify(base[k]))entries.push([i,d[k]]);
    });
    // 所有合法字段只包含 ASCII，中文界面由游戏原地生成。
    const data=btoa(JSON.stringify(entries));
    return 'SW2.'+data+'.'+checksum(data);
  }
  function decode(code){
    if(!code||code.length>16384)throw Error('请粘贴完整的星愿守护战存档码');
    const parts=code.replace(/\s+/g,'').split('.'),[type,data,hash]=parts;
    if(parts.length!==3||type!=='SW2'||!data||checksum(data)!==hash)throw Error('存档码校验失败，请重新复制完整内容');
    let entries;
    try{entries=JSON.parse(atob(data))}catch{throw Error('无法识别这段存档码')}
    const d=fresh(),seen=new Set();
    check(Array.isArray(entries)&&entries.length<=fields.length);
    for(const pair of entries){
      check(list(pair,2)&&natural(pair[0],fields.length-1)&&!seen.has(pair[0]));
      seen.add(pair[0]);d[fields[pair[0]]]=pair[1];
    }
    // 旧码省略的是当时的 160，V3.1 始终显式记录金币。
    if(!seen.has(3))d.gold=160;
    // V2.1 之前的导出码尚无辅助开关，过第一关即开放折扇。
    if(!seen.has(fields.indexOf('autoAttack'))&&Array.isArray(d.normal)&&d.normal.filter(Boolean).length===1)d.legacyFan=true;
    // 缺旧版必填键仍按损坏处理，允许缺失后续追加的键。
    check(['carrot','tomato','pumpkin'].every(k=>d.bag&&Object.hasOwn(d.bag,k)));
    check(['cat','bunny','fox'].every(k=>d.petXP&&Object.hasOwn(d.petXP,k)));
    return validate(StarSave.merge(d));
  }
  function restore(save,candidate){
    const d=validate(candidate);
    // 存储空间不足时原进度和运行中的对象都保持不变。
    try{localStorage.setItem(key,JSON.stringify(d))}catch{throw Error('浏览器无法写入存档，当前进度已保留')}
    Object.assign(save.d,d);save.canSave=true;
  }
  window.StarTransfer={encode,decode,restore};
})();
