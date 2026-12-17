const fs=require('fs'),p=require('path');const S=p.join(__dirname,'src'),D=p.join(__dirname,'dist');fs.mkdirSync(D,{recursive:true});
const eng=fs.readFileSync(p.join(S,'engine.js'),'utf8').replace("if (typeof module !== 'undefined') module.exports = ENG;",'');
const wat=fs.readFileSync(p.join(S,'watten.js'),'utf8').replace("if (typeof module !== 'undefined') module.exports = WAT;",'');
const html=fs.readFileSync(p.join(S,'app.html'),'utf8').replace('/*ENGINE*/',()=>eng+'\n'+wat);
fs.writeFileSync(p.join(D,'index.html'),html);
fs.writeFileSync(p.join(D,'server.js'),fs.readFileSync(p.join(S,'server.js'),'utf8').replace('/*WATTEN*/',()=>wat));
fs.writeFileSync(p.join(D,'worker.js'),fs.readFileSync(p.join(S,'worker.tpl.js'),'utf8').replace('__HTML__',()=>JSON.stringify(html)).replace('__WATTEN__',()=>wat));
fs.writeFileSync(p.join(D,'start.bat'),'@echo off\r\ncd /d "%~dp0"\r\nnode server.js\r\npause\r\n');
console.log('ok',html.length);
