'use strict';
// 存档码仅用于离线迁移。校验和检测复制错误，导入时仍须逐项检查数据。
(() => {
  const {fresh,key,pets,crops,furniture,meals,Save}=StarSave;
  const {items,names}=StarBattle;
  const fields=['gear','ranks','xp','gold','solo','sound','selected','hard','normal','eclipse',
    'pet','petXP','bag','plots','decor','owned','claimed','harvests','feeds','upgrades',
    'outfits','readMail','kills','sky','pats','meal','trialBest','nightBest','badges','autoAttack','legacyFan','visits','encounter','bottles','voucher','quickSeed'];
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
    for(const field of ['xp','gold','harvests','feeds','upgrades'])check(natural(d[field]));
    for(const field of ['solo','hard','sound','autoAttack','legacyFan'])check(typeof d[field]==='boolean');
    for(const records of [d.normal,d.eclipse]){
      check(Array.isArray(records)&&records.length<=12);
      for(const [i,r] of records.entries()){
        if(records===d.eclipse&&i<6&&r===null&&records.length>6)continue;
        check(r&&natural(r.stars,3)&&r.stars>=1&&Number.isFinite(r.best)&&r.best>0);
        dictionary(r,k=>k==='stars'||k==='best');
      }
    }
    const done=d.normal.length;
    check((!d.hard&&!d.eclipse.length)||done>=6);
    check(d.eclipse.length<=6||done===12);
    for(const page of [0,6]){
      const part=d.eclipse.slice(page,page+6);
      check(part.every((r,i)=>!!r||!part.slice(i+1).some(Boolean)));
    }
    check(natural(d.selected,11)&&(!d.hard?d.selected<=done:
      (d.selected<6||done===12)&&(d.selected%6===0||!!d.eclipse[d.selected-1])));
    check(natural(d.visits)&&[null,'ship','bottle'].includes(d.encounter)&&unique(d.bottles,n=>natural(n,2)));
    check(typeof d.voucher==='boolean'&&typeof d.quickSeed==='boolean');
    const item=k=>known(items,k)&&items[k].slot!=null&&(k==='fan'&&d.legacyFan&&done===1||StarBattle.itemOpen(k,done,d.eclipse.slice(0,6).filter(Boolean).length));
    check(list(d.gear,2)&&d.gear.every(kit=>list(kit,3)&&kit.every((id,i)=>item(id)&&items[id].slot===i)));
    dictionary(d.ranks,(k,v)=>item(k)&&natural(v,3));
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
    dictionary(d.trialBest,(k,v)=>/^(normal|eclipse)(Solo|Duo)(dawn|both)?$/.test(k)&&Number.isFinite(v)&&v>0&&done>=(/dawn|both/.test(k)?12:6));
    dictionary(d.nightBest,(k,v)=>{
      dictionary(v,id=>['waves','ms','seed'].includes(id));
      return /^(normal|eclipse)(Solo|Duo)$/.test(k)&&done>=6&&natural(v.waves)&&v.waves>0&&natural(v.ms)&&v.ms>0&&natural(v.seed,9999)&&v.seed>=1000;
    });
    check(StarBadges.valid(d.badges));
    const preview=Object.create(Save.prototype);preview.d=d;
    check(list(d.outfits,2)&&d.outfits.every(n=>n===null||natural(n,11)&&StarBook.unlocked(preview,n)));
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
      if(k==='autoAttack'||JSON.stringify(d[k])!==JSON.stringify(base[k]))entries.push([i,d[k]]);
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
    // V2.1 之前的导出码尚无辅助开关，过第一关即开放折扇。
    if(!seen.has(fields.indexOf('autoAttack'))&&d.normal?.length===1)d.legacyFan=true;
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
