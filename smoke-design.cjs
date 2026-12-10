'use strict';
// Launch an isolated real Electron instance; never touches the real game or overlay preferences.
const {strict:t}=require('node:assert');
const {spawn}=require('node:child_process');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const electron=process.env.POE2_TEST_EXE?path.resolve(process.env.POE2_TEST_EXE):require('electron');
const wait=ms=>new Promise(r=>setTimeout(r,ms));
const until=async(fn,label)=>{for(let i=0;i<100;i++){const v=await fn();if(v)return v;await wait(80);}throw Error(label);};
const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'poe2-design-')),out=path.resolve(process.env.POE2_TEST_ARTIFACTS||'test-artifacts');
const log=path.join(tmp,'KakaoClient.txt'), portFile=path.join(tmp,'DevToolsActivePort'), appdata=path.join(tmp,'profile');
fs.mkdirSync(appdata);fs.writeFileSync(log,'');
const folder=path.join(tmp,'My Games','Path of Exile 2','BuildPlanner');fs.mkdirSync(folder,{recursive:true});
const fixture=path.join(folder,'UI-test.build');
const fixtureDoc={name:'회귀 테스트 · 쉐도우',skills:[
 {id:'SkillGemFreezingTrap',support_skills:[{id:'SupportGemIceBite'}]},
 {id:'SkillGemConcussiveTrap',level_interval:[6,100],support_skills:[{id:'SupportGemBrutalityTwo'}]}],
 inventory_slots:[{inventory_id:'Boots',additional_text:'이동 속도'}]};
const executableIsPackaged=Boolean(process.env.POE2_TEST_EXE);
const args=[...(executableIsPackaged?[]:[__dirname]),'--demo','--settings','--remote-debugging-port=0','--user-data-dir='+appdata,'--demo-log='+log];
const app=spawn(electron,args,{env:{...process.env,POE2_TEST_DATA:appdata,POE2_TEST_DOCUMENTS:tmp},stdio:['ignore','ignore','pipe'],windowsHide:true});
let stderr='';app.stderr.on('data',b=>{stderr=(stderr+b).slice(-3000);});app.on('error',e=>{stderr+=e.message;});
let phase='starting';const mark=s=>{phase=s;console.log('UI check:',s);};
const watchdog=setTimeout(()=>{console.error('Design check timed out at '+phase,stderr);app.kill();process.exit(1);},70000);
const portRx=/DevTools listening on ws:\/\/127\.0\.0\.1:(\d+)/;
async function connect(tab){
 const w=new WebSocket(tab.webSocketDebuggerUrl);await new Promise((r,j)=>{w.onopen=r;w.onerror=j;});
 let id=0;const h=new Map();w.onmessage=e=>{const x=JSON.parse(e.data),p=h.get(x.id);if(p){h.delete(x.id);x.error?p.no(Error(x.error.message)):p.ok(x.result);}};
 const cmd=(method,params={})=>new Promise((ok,no)=>{
  const key=++id,k=setTimeout(()=>{h.delete(key);no(Error(method+' timed out at '+phase));},9000);
  h.set(key,{ok:v=>{clearTimeout(k);ok(v);},no:e=>{clearTimeout(k);no(e);}});w.send(JSON.stringify({id:key,method,params}));});
 const val=async expression=>{const v=await cmd('Runtime.evaluate',{expression,returnByValue:true});if(v.exceptionDetails)throw Error(JSON.stringify(v.exceptionDetails));return v.result.value;};
 return {w,cmd,val,expect:(expr,label=expr)=>until(()=>val(expr),label)};
}
const click=(p,selector)=>p.val('document.querySelector('+JSON.stringify(selector)+').click()');
const action=(p,k,v)=>p.val('window.hud.do('+JSON.stringify(k)+','+JSON.stringify(v)+')');
const frame=`(() => {
 const e=document.querySelector('#shell'), r=e.getBoundingClientRect(), hdr=e.querySelector('header').getBoundingClientRect();
 return r.left>=-1 && r.right<=innerWidth+1 && hdr.height>=27 && e.scrollWidth<=e.clientWidth+1;
})()`;
const snap=async(p,name)=>{if(process.env.POE2_TEST_GEOMETRY_ONLY==='1')return;mark('capture '+name);fs.mkdirSync(out,{recursive:true});const image=await p.cmd('Page.captureScreenshot',{format:'png',fromSurface:true,captureBeyondViewport:false,optimizeForSpeed:true});fs.writeFileSync(path.join(out,name+'.png'),Buffer.from(image.data,'base64'));};
(async()=>{
 mark('discover debugger');
 const port=await until(()=>{try{return fs.readFileSync(portFile,'utf8').split(/\r?\n/)[0];}catch{return stderr.match(portRx)?.[1];}},'Electron debugger did not start');
 const tabs=async()=>await(await fetch('http://127.0.0.1:'+port+'/json/list')).json();
 const initial=await until(async()=>{const list=await tabs();return list.some(x=>x.url.endsWith('index.html'))&&list.some(x=>x.url.endsWith('settings.html'))&&list;},'Act/settings missing');
 const routeTab=initial.find(x=>x.url.endsWith('index.html'));
 mark('connect app windows');
 const r=await connect(routeTab),s=await connect(initial.find(x=>x.url.endsWith('settings.html')));
 await r.expect("document.querySelector('h1')?.textContent.includes('데샤르')");
 await r.expect(frame,'Compact HUD clipped');await r.expect('innerWidth<330 && innerHeight<=218');
 await snap(r,'01-compact');
 await click(s,'#referenceLayout');
 await r.expect(`innerWidth===650 && (()=>{const a=document.querySelector('.way-route-copy')?.getBoundingClientRect(),b=document.querySelector('.way-map-pane')?.getBoundingClientRect();return a && b && b.left>a.right && Math.abs(b.top-a.top)<3;})()`,'Detailed layout not side-by-side');
 await r.expect(frame,'Detailed HUD clipped');await snap(r,'02-act-wide');
 await click(r,'#layout');await r.expect("document.querySelector('#layout').getAttribute('aria-pressed')==='false'");
 await r.val("Array.from(document.querySelectorAll('.variants button')).find(b=>b.title==='지도를 90도 회전').click()");
 await r.expect("document.querySelector('.map g').getAttribute('transform').includes('rotate(90)')");
 await r.val("Array.from(document.querySelectorAll('.variants button')).find(b=>b.title==='지도 확대').click()");
 await r.expect("document.querySelector('.map g').getAttribute('transform').includes('scale(1.25)')");
 await r.val("Array.from(document.querySelectorAll('.way-progress button')).find(b=>b.textContent==='맵 접기').click()");
 await r.expect("!document.querySelector('.way-map-pane')");
 await r.val("Array.from(document.querySelectorAll('.way-progress button')).find(b=>b.textContent==='맵 펼치기').click()");
 await r.expect("Boolean(document.querySelector('.way-map-pane'))");
 await r.val(`(()=>{const el=document.querySelector('#opacityQuick');el.value='75';el.dispatchEvent(new Event('input',{bubbles:true}));})()`);
 await r.expect("document.documentElement.style.getPropertyValue('--background')==='0.75'");
 await click(r,'.way-primary');
 await r.expect("!document.querySelector('h1')?.textContent.includes('데샤르')");
 await action(s,'width',292);
 await r.expect(`innerWidth===292 && (()=>{const a=document.querySelector('.way-route-copy')?.getBoundingClientRect(),b=document.querySelector('.way-map-pane')?.getBoundingClientRect();return !b || b.top>=a.bottom-1;})()`);
 await r.expect(frame,'Narrow detailed HUD clipped');await snap(r,'03-act-narrow');
 mark('split and detect build');
 await action(s,'pref',{k:'auto',value:true});await action(s,'character','화면검증');await click(r,'#layout');
 t.equal((await tabs()).filter(t=>t.url.endsWith('index.html')).length,1,'Empty build should not show another window');
 fs.writeFileSync(fixture,JSON.stringify(fixtureDoc));
 const bt=await until(async()=>(await tabs()).find(x=>x.url.endsWith('index.html')&&x.id!==routeTab.id),'Build window missing');
 const b=await connect(bt);
 fs.appendFileSync(log,'[INFO Client 123] : 화면검증 (Shadow) is now level 6\nGenerating level 10 area "g1_2" with seed 22222\n');
 await r.expect("document.querySelector('h1')?.textContent.includes('클리어펠')");
 await b.expect(`document.querySelector('.character-card')?.textContent.includes('Lv. 6') && document.querySelectorAll('.gem-card').length===2 && document.querySelector('.gem-support')?.textContent.includes('얼음 쐐기')`);
 await b.expect(`getComputedStyle(document.querySelector('.gem-grid')).gridTemplateColumns.split(' ').length===2`,'Gem grid not two columns');await b.expect(frame,'Build HUD clipped');
 await snap(b,'04-build-gems');await click(b,'.build-tabs button:nth-child(2)');await b.expect("document.querySelector('.build')?.textContent.includes('이동 속도')");
 await click(b,'.build-tabs button:nth-child(3)');await b.expect("document.querySelector('.build')?.textContent.includes('게임 내 빌드 플래너')");
 await click(s,'#locked');await b.expect("document.querySelector('#tag')?.textContent==='투과 잠금'");await r.expect("document.querySelector('#tag')?.textContent==='투과 잠금'");
 await snap(s,'05-settings');
 for(const p of [r,s,b])p.w.close();
 console.log('PASS: compact, two-column and narrow layout, map rotate/zoom/collapse, opacity, forward navigation, empty build, log region/level, gems/gear/passive fallback, locked state; '+(process.env.POE2_TEST_GEOMETRY_ONLY==='1'?'Windows layout assertions':'5 screenshots'));
})().catch(e=>{console.error(e.message,stderr);process.exitCode=1;}).finally(()=>{clearTimeout(watchdog);app.kill();try{fs.rmSync(tmp,{recursive:true,force:true,maxRetries:2,retryDelay:100});}catch{}});
