const {chromium}=require('playwright-core');
const path=require('path'),{pathToFileURL}=require('url');
const root=path.resolve(__dirname,'..');
const url=pathToFileURL(path.join(root,'index.html')).href;
const openBrowser=()=>chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true});
const portable=pathToFileURL(path.join(root,'星愿守护战.html')).href;
module.exports={root,url,openBrowser,portable};
