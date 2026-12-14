'use strict';
// node qa/release-v3.cjs <旧版 HTML 文件夹>，依次验证每个套件的两种入口。
const {spawn,execFileSync}=require('node:child_process'),fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const root=path.resolve(__dirname,'..'),archive=path.resolve(process.argv[2]||path.join(root,'..'));
process.chdir(root);
const node=process.execPath;
execFileSync(node,['make-portable.cjs'],{stdio:'inherit'});
const digest=()=>crypto.createHash('sha256').update(fs.readFileSync('星愿守护战.html')).digest('hex');
const sha=digest(),report=['V3.0 SHA256 '+sha],failures=[];
function run(test,args,tag){
  return new Promise(resolve=>{
    const file=path.join(__dirname,tag+'.log'),log=fs.openSync(file,'w');
    const child=spawn(node,['qa/'+test+'.cjs',...args],{stdio:['ignore',log,log],windowsHide:true});
    fs.closeSync(log);
    child.on('close',status=>{
      const row=(status?'FAIL ':'PASS ')+tag;
      if(status){failures.push(tag);console.error(fs.readFileSync(file,'utf8').slice(-1300))}
      console.log(row);report.push(row);resolve();
    });
  });
}
const jobs=[()=>run('verify-bundle',[],'verify-bundle')];
for(const test of ['game-e2e','scenes-v3','expansion','gear-v21','night','gamepad','action-ui','controls','book-v2','badges']){
  jobs.push(async()=>{for(const mode of ['source','portable'])await run(test,['--'+mode],test+'-'+mode)});
}
for(const v of ['1.0','2.0','2.1','2.2']){
  jobs.push(async()=>{for(const mode of ['source','portable'])await run('upgrade',[path.join(archive,'旧版'+v+'.html'),'--'+mode],'legacy-'+v.replace('.','')+'-'+mode)});
}
async function worker(){while(jobs.length)await jobs.shift()()}
Promise.all(Array.from({length:4},worker)).then(()=>{
  if(sha!==digest())failures.push('bundle changed');
  const summary=failures.length?'FAIL '+failures.join(', '):'PASS all 29 jobs';
  console.log(summary);
  fs.writeFileSync(path.join(__dirname,'release-v3.log'),report.join('\n')+'\n'+summary+'\n');
  if(failures.length)process.exitCode=1;
});
