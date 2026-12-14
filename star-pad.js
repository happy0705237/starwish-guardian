'use strict';
// 标准手柄。所有战斗输入走与键盘相同的模拟入口，按来源松键。
(() => {
  const A=1,B=2,X=4,Y=8,LB=16,RB=32,START=1<<9,UP=1<<12,DOWN=1<<13,LEFT=1<<14,RIGHT=1<<15;
  const directions=[LEFT,RIGHT,UP,DOWN,LB,RB];
  const bindings=[['KeyA','KeyD','KeyW','KeyS','KeyE','KeyQ'],['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Slash','ShiftRight']];
  const pads=new Map(); // 保留发现顺序，低编号的端口可能是后接入的。
  let api=null,badge=null,guide=null,marker=null,held=new Set(),layout='',mode='',waiting=false,muted=false;
  let repeat=0,deadline=0,lastScroll=0;

  function syncKeys(next){
    for(const k of held)if(!next.has(k))api.release(k,'pad');
    for(const k of next)if(!held.has(k))api.press(k,'pad');
    held=next;
  }
  function reset(){
    syncKeys(new Set());repeat=0;deadline=0;
    for(const pad of pads.values())pad.blocked=pad.raw;
  }
  // 摇杆越过 48% 才开始移动，回到 30% 内松手，避免中心漂移和边缘抖动。
  function axis(n,prior){
    if(n>.48)return 1;
    if(n<-.48)return -1;
    return prior*n>.30?prior:0;
  }
  function sample(p,s){
    s.x=axis(p.axes[0]||0,s.x);s.y=axis(p.axes[1]||0,s.y);
    s.scroll=p.axes[3]||0;
    let raw=0;
    for(let i=0;i<16;i++){
      const button=p.buttons[i];
      if(button?.pressed||button?.value>.55)raw|=1<<i;
    }
    if(!(raw&(LEFT|RIGHT)))raw|=s.x<0?LEFT:s.x>0?RIGHT:0;
    if(!(raw&(UP|DOWN)))raw|=s.y<0?UP:s.y>0?DOWN:0;
    s.blocked&=raw;
    s.edge=raw&~s.raw&~s.blocked;
    s.raw=raw;s.active=raw&~s.blocked;
  }
  function scan(){
    let list;
    try{list=navigator.getGamepads?.()}catch{return []}
    if(!list)return [];
    const supported=[];
    for(const pad of list)if(pad&&pad.connected!==false&&pad.mapping==='standard')supported.push(pad);
    return supported;
  }
  function status(ctx){
    document.querySelector('#pad-intro')?.remove();
    if(!pads.size){
      badge?.remove();guide?.remove();badge=guide=null;return;
    }
    const pair=pads.size>1;
    const players=ctx.solo?(pair?'1 媛媛 · 2 待命':'1 媛媛'):pair?'1 媛媛 · 2 dandan':'1 dandan';
    if(!badge){
      badge=document.createElement('button');badge.id='pad-state';badge.dataset.cmd='help';
      const canvas=document.createElement('canvas');canvas.width=19;canvas.height=11;
      const c=canvas.getContext('2d'),ink={k:'#110e2e',v:'#917dcc',w:'#f6edff',p:'#ff6e9f',y:'#ffcd55',a:'#63f3d2'};
      ['..kkkkk.....kkkkk..','.kwwwwwkkkkkwwwwwk.','.kwkkwwwwwwwwwpwwk.','kwwkkwwwwwwwwpppwwk',
       'kwkkkkwwkvkwwppwyyk','kwwkkwwwwwwwwwwyywk','kvwkkwwwaawwwwwwwvk','kvwwwvvkkkkkvvwwwvk',
       'kvvvvkk.....kkvvvvk','kvvvk.........kvvvk','.kkk...........kkk.'].forEach((line,y)=>[...line].forEach((ch,x)=>{
        if(ink[ch]){c.fillStyle=ink[ch];c.fillRect(x,y,1,1)}
      }));
      badge.append(canvas,document.createElement('small'));
      document.querySelector('#battle h1').append(badge);
    }
    badge.querySelector('small').textContent=players;
    badge.title='手柄已连接 · '+players+'　点击查看按键';
    badge.setAttribute('aria-label',badge.title);
    guide?.remove();guide=null;
  }
  function hints(ctx){
    if(!pads.size)return;
    const intro=document.getElementById('s-intro');
    if(ctx.scene==='fight'&&!ctx.started&&!intro.querySelector('#pad-intro')){
      const hint=document.createElement('small');
      hint.id='pad-intro';hint.textContent='手柄　← → 移动　A 跳　X 攻　B 冲　Y 技能　RB 拥抱　Start 暂停';
      intro.append(hint);
    }
    if(ctx.menu!=='help'&&ctx.menu!=='pause')return;
    if(guide?.isConnected)return;
    const dialog=document.getElementById('s-dialog');
    guide=document.createElement('p');guide.className='pad-guide';
    guide.textContent='手柄已连接　'+badge.querySelector('small').textContent+
      '\n左摇杆或十字键选项，A 确定，B 返回，LB / RB 逐项切换，右摇杆上下滚动。'+
      '\n战斗时左右移动，A 跳，X 攻击或按住蓄力，B 冲刺，Y 技能，RB 拥抱，Start 暂停或继续。'+
      (ctx.solo?'单人时 LB 让 dandan 施法。':'双人只有一只手柄时，媛媛使用键盘或触屏。');
    dialog.querySelector('h2').after(guide);
  }

  function unmark(){
    marker?.classList.remove('pad-focus');marker=null;
  }
  function focus(button){
    if(!button)return;
    unmark();marker=button;button.classList.add('pad-focus');
    button.focus({preventScroll:true});
    button.scrollIntoView({block:'nearest',inline:'nearest'});
  }
  function options(ctx){
    const scope=document.querySelector(ctx.menu?'#s-dialog':'#battle');
    return [...scope.querySelectorAll('button:not(:disabled)')].filter(b=>b.getClientRects().length);
  }
  function initial(ctx,buttons){
    const select=selector=>buttons.find(b=>b.matches(selector));
    if(ctx.menu==='confirmImport')return select('[data-cmd=transfer]'); // 禁止在未选择时直接覆盖。
    if(ctx.menu==='pause')return select('.primary');
    if(ctx.menu==='result')return select('[data-cmd^="bless:"]')||select('.primary')||buttons[0];
    if(ctx.menu)return select('.on')||buttons.find(b=>!b.classList.contains('x'))||buttons[0];
    if(ctx.scene==='map')return select('.node.focus')||select('[data-cmd=go]');
    return select('.spot.ripe')||select('[data-cmd=book]')||buttons[0];
  }
  function adjacent(btn,key,buttons){
    const index=buttons.indexOf(btn);
    if(key===LB||key===RB)return buttons[(index+buttons.length+(key===LB?-1:1))%buttons.length];
    const horizontal=key===LEFT||key===RIGHT,sign=key===LEFT||key===UP?-1:1;
    // 地图关卡沿折线排列，左右键依次走相邻关卡。
    if(horizontal&&btn.classList.contains('node')){
      const nodes=buttons.filter(b=>b.classList.contains('node'));
      const next=nodes[nodes.indexOf(btn)+sign];
      if(next)return next;
    }
    const r=btn.getBoundingClientRect();let best=Infinity,choice;
    for(const other of buttons){
      const q=other.getBoundingClientRect();
      const dx=q.x+q.width/2-r.x-r.width/2,dy=q.y+q.height/2-r.y-r.height/2;
      const along=sign*(horizontal?dx:dy),off=Math.abs(horizontal?dy:dx);
      if(along<2)continue;
      const score=along+off*1.7+Math.max(0,off-along)*1.3;
      if(score<best){best=score;choice=other}
    }
    return choice||btn;
  }
  function navigate(ctx,edge,active){
    if(edge&B||edge&START&&ctx.menu==='pause'){
      if(ctx.menu)api.command('close');
      else if(ctx.scene==='home')api.command('map');
      unmark();return;
    }
    const key=directions.find(n=>edge&n)||directions.find(n=>active&n);
    if(!key)repeat=0;
    const now=performance.now();
    if(!(edge&A)&&(!key||repeat===key&&now<deadline))return;
    if(document.activeElement instanceof HTMLTextAreaElement&&key!==LB&&key!==RB)return;
    const list=options(ctx);if(!list.length)return;
    const current=list.includes(document.activeElement)?document.activeElement:null;
    const start=current||initial(ctx,list);
    if(edge&A){
      if(!start)return;
      // 未选择时只允许直接执行选关、暂停继续、结算等确定动作。
      if(!current&&!(ctx.scene==='map'&&!ctx.menu||ctx.menu==='pause'||ctx.menu==='result'&&start.classList.contains('primary'))){
        focus(start);return;
      }
      const cmd=start.dataset.cmd;
      unmark();start.click();
      const after=api.context();
      if(ctx.scene===after.scene&&ctx.menu===after.menu&&cmd){
        const match=options(after).find(b=>b.dataset.cmd===cmd);
        if(match)focus(match);
      }
      return;
    }
    if(start)focus(adjacent(start,key,list));
    deadline=now+(repeat===key?135:380);repeat=key;
  }
  function scrollMenu(devices){
    const now=performance.now(),dt=Math.max(0,Math.min(50,now-lastScroll));lastScroll=now;
    const pad=devices.find(s=>Math.abs(s.scroll)>.35);
    if(!pad||document.activeElement instanceof HTMLTextAreaElement)return;
    const dialog=document.getElementById('s-dialog');
    const rate=(Math.abs(pad.scroll)-.35)/.65;
    dialog.scrollTop+=Math.sign(pad.scroll)*rate*dt*.6;
  }
  function play(ctx,devices,edge){
    if(ctx.finished)return;
    if(edge&START){
      reset();api.command('pause');return;
    }
    const next=new Set();
    const lan=!!window.StarLan?.isInRoom?.();
    devices.forEach((s,i)=>{
      const [left,right,jump,cast,attack,dash]=bindings[lan||ctx.solo?0:devices.length===1?1:i];
      if(s.active&LEFT)next.add(left);
      if(s.active&RIGHT)next.add(right);
      if(s.active&A)next.add(jump);
      if(s.active&X)next.add(attack);
      if(s.active&B)next.add(dash);
      if(s.active&Y)next.add(cast);
      if(s.active&RB)next.add('Space');
      if(ctx.solo&&s.active&LB)next.add('ArrowDown');
    });
    syncKeys(next);
  }
  function poll(){
    if(!api||muted||document.hidden)return;
    const detected=scan();
    if(!pads.size&&!detected.length)return;
    const ctx=api.context();
    const previous=[...pads.values()].slice(0,ctx.solo?1:2);
    let changed=false;
    for(const [i,s] of pads)if(!detected.some(p=>p.index===i&&p.id===s.id)){
      pads.delete(i);changed=true;
    }
    for(const p of detected){
      if(!pads.has(p.index)){pads.set(p.index,{id:p.id,raw:0,blocked:0,x:0,y:0});changed=true}
      sample(p,pads.get(p.index));
    }
    const lan=!!window.StarLan?.isInRoom?.();
    const devices=[...pads.values()].slice(0,lan||ctx.solo?1:2);
    const shift=previous.some((s,i)=>s!==devices[i])||previous.length&&previous.length!==devices.length;
    const view=[ctx.scene,ctx.menu,ctx.solo,ctx.finished].join('/');
    if(changed||mode!==ctx.solo){mode=ctx.solo;status(ctx)}
    if(changed&&(!previous.length||shift)||waiting){
      reset();waiting=false;
      if(shift&&ctx.scene==='fight'&&ctx.started&&!ctx.finished&&!ctx.menu)api.command('pause');
      api.toast(pads.size?badge.title.replace('　点击查看按键','　A 确定 · B 返回'):'手柄已断开，可继续使用键盘或触屏');
      unmark();layout=view;return;
    }
    if(!pads.size)return;
    if(view!==layout){
      // 进入下一场景后，原来按着的键须先松开，防止确认键变成自动跳跃。
      syncKeys(new Set());repeat=0;unmark();layout=view;
      for(const s of devices){
        s.blocked|=s.raw&~s.edge;
        s.active=s.raw&~s.blocked;
      }
    }
    hints(ctx);
    let edge=0,active=0;
    for(const s of devices){edge|=s.edge;active|=s.active}
    if(ctx.scene==='fight'&&!ctx.menu)play(ctx,devices,edge);
    else{
      if(ctx.menu)scrollMenu(devices);
      navigate(ctx,edge,active);
    }
  }
  function manualInput(){
    unmark();
    const ctx=api.context();
    if(ctx.scene==='fight'&&!ctx.menu)return;
    // 玩家改用鼠标或键盘时，等仍按住的导航键松开才接受下一次手柄移动。
    repeat=0;
    for(const s of pads.values())s.blocked|=s.raw;
  }
  function init(config){
    if(api)return;
    api=config;
    window.addEventListener('blur',()=>{muted=true;waiting=true;reset();unmark()});
    window.addEventListener('focus',()=>{muted=false});
    document.addEventListener('visibilitychange',()=>{
      if(document.hidden){waiting=true;reset();unmark()}
    });
    for(const type of ['pointerdown','keydown'])window.addEventListener(type,manualInput,true);
  }
  window.StarPad={init,poll};
})();
