'use strict';
// 逐个取出单文件里的实际脚本。在隔离的临时目录中再次执行与源码相同的模拟测试。
const fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const assert=require('node:assert/strict'),{execFileSync}=require('node:child_process');
const root=path.resolve(__dirname,'..'),read=file=>fs.readFileSync(path.join(root,file),'utf8');
const scripts=[...read('index.html').matchAll(/<script src="([^"]+)"><\/script>/g)].map(m=>m[1]);
const embedded=[...read('星愿守护战.html').matchAll(/<script>\n([\s\S]*?)\n<\/script>/g)].map(m=>m[1]);
const tests=['star-routes','action-v22','gear-v21','battle-v2','save-test','save-v2','world2-v3','phase1-balance'];
assert.equal(embedded.length,scripts.length);
const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'star-qa-'));
try{
  fs.mkdirSync(path.join(tmp,'qa'));
  scripts.forEach((file,i)=>{
    assert.equal(embedded[i]===read(file),true,'单文件和源码不同 '+file);
    fs.writeFileSync(path.join(tmp,file),embedded[i]);
  });
  for(const test of tests)fs.copyFileSync(path.join(__dirname,test+'.cjs'),path.join(tmp,'qa',test+'.cjs'));
  const results=new Map();
  for(const [mode,dir] of [['source',root],['portable',tmp]]){
    for(const test of tests){
      let out;
      try{out=execFileSync(process.execPath,['qa/'+test+'.cjs'],{cwd:dir,encoding:'utf8',stdio:['ignore','pipe','pipe']})}
      catch(e){console.error(test,e.stderr.slice(0,2400));process.exitCode=1;continue}
      if(test==='star-routes')console.log(out.trim().split('\n').at(-1));
      if(mode==='source')results.set(test,out);
      else assert.equal(out,results.get(test),test+' outputs differ');
      if(test!=='gear-v21')fs.writeFileSync(path.join(__dirname,test+'-'+mode+'.log'),out);
      console.log('PASS',mode,test);
    }
    if(process.exitCode)throw Error('simulation failed');
  }
  console.log('PASS',scripts.length,'embedded scripts identical, all simulation outputs identical');
}finally{
  fs.rmSync(tmp,{recursive:true,force:true});
}
