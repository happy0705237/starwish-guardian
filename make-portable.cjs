// Node.js 18+，仅重新打包离线版时需要。游戏本身可直接打开。
const fs=require('node:fs');
const path=require('node:path');
process.chdir(__dirname);
const read=name=>fs.readFileSync(name,'utf8');
function traverse(folder){
 return fs.readdirSync(folder,{withFileTypes:true}).flatMap(e=>{
   const key=folder+'/'+e.name;return e.isDirectory()?traverse(key):[key];
 });
}
const files=traverse('assets');
const images=Object.fromEntries(files.filter(s=>/\.(?:png|jpg|woff2)$/.test(s)).map(f=>[f,fs.readFileSync(f).toString('base64')]));
const licenses=files.filter(s=>s.endsWith('.txt')).map(file=>file+'\n'+read(file)).join('\n\n');
const boot='<script id="embedded">(()=>{\nconst packed='+JSON.stringify(images)+';\n'+`
 const pool=new Map();
 window.localAsset=key=>{
   if(pool.has(key))return pool.get(key);
   const src=packed[key];
   if(!src)throw new Error('Missing '+key);
   const type=key.endsWith('.woff2')?'font/woff2':key.endsWith('.jpg')?'image/jpeg':'image/png';
   let data;
   if(Uint8Array.fromBase64)data=Uint8Array.fromBase64(src);
   else{
     const decoded=atob(src);data=new Uint8Array(decoded.length);
     for(let i=0;i<decoded.length;i++)data[i]=decoded.charCodeAt(i);
   }
   const url=URL.createObjectURL(new Blob([data],{type}));
   delete packed[key];pool.set(key,url);return url;
 };
 document.currentScript.remove();
})();</script>`;
const styles=file=>'<script>{const styleTag=document.createElement("style");styleTag.textContent='+JSON.stringify(read(file))+
  '.replace(/url\\((assets\\/[^)]+)\\)/g,(_,p)=>"url("+localAsset(p)+")");document.head.append(styleTag);}</script>';
const body=read('index.html')
 .replace('<meta charset="utf-8">',tag=>tag+'\n'+boot)
 .replace(/<link rel="stylesheet" href="([^"]+)">/g,(_,file)=>styles(file))
 .replace(/<script src="([^"]+)"><\/script>/g,(_,name)=>'<script>\n'+read(name)+'\n</script>')
 .replace('</body>',()=>'<script type="text/plain" id="font-licenses">\n'+licenses+'\n</script>\n</body>');
fs.writeFileSync(path.join(__dirname,'星愿守护战.html'),body);
console.log('Single-file edition',Object.keys(images).length,'assets,',Buffer.byteLength(body),'bytes');
