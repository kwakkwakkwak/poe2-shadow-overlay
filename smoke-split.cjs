const fs=require('node:fs'), t=require('node:assert/strict');
const endpoint=process.env.POE2_TEST_CDP||'http://127.0.0.1:9326';
async function connect(tab){
 const w=new WebSocket(tab.webSocketDebuggerUrl);await new Promise((r,j)=>{w.onopen=r;w.onerror=j;});
 let i=0;const handlers=new Map();w.onmessage=e=>{const msg=JSON.parse(e.data),h=handlers.get(msg.id);if(!h)return;handlers.delete(msg.id);if(msg.error)h.j(msg.error);else h.r(msg.result);};
 const cmd=(method,params={})=>new Promise((r,j)=>{const id=++i;handlers.set(id,{r,j});w.send(JSON.stringify({id,method,params}));});
 const val=async(expression)=>{const r=await cmd('Runtime.evaluate',{expression,returnByValue:true});if(r.exceptionDetails)throw Error(JSON.stringify(r.exceptionDetails));return r.result.value;};
 const wait=async(e)=>{for(let n=0;n<40;n++){if(await val(e))return;await new Promise(r=>setTimeout(r,65));}t.fail(tab.title+': '+e);};
 return {cmd,val,wait,w};
}
(async()=>{
 const [work]=process.argv.slice(2);
 const path=require('node:path'), folder=path.join(work,'docs','My Games','Path of Exile 2','BuildPlanner'), target=path.join(folder,'Nyanghyun.build');
 const tabs=async()=>await(await fetch(endpoint+'/json/list')).json();
 const initial=await tabs();
 const route=await connect(initial.find(t=>t.url.endsWith('index.html'))), settings=await connect(initial.find(t=>t.url.endsWith('settings.html')));
 const click=sel=>'document.querySelector('+JSON.stringify(sel)+').click()';
 const change=(sel,v)=>'(()=>{let e=document.querySelector('+JSON.stringify(sel)+');e.value='+JSON.stringify(v)+';e.dispatchEvent(new Event("change",{bubbles:true}));})()';
 await route.wait("document.querySelector('h1')?.textContent.includes('데샤르')");
 await route.val(click('#layout'));
 await route.wait("document.querySelector('#layout').getAttribute('aria-pressed')==='true'");
 t.equal((await tabs()).filter(t=>t.url.endsWith('index.html')).length,1);
 fs.copyFileSync(path.join(__dirname,'Nyanghyun-Shadow-Trap-1.0-preview.build'),target);
 let second;
 for(let i=0;i<45&&!second;i++){second=(await tabs()).find(t=>t.url.endsWith('index.html')&&t.id!==initial.find(t=>t.url.endsWith('index.html')).id);if(!second)await new Promise(r=>setTimeout(r,100));}
 t.ok(second);
 const build=await connect(second);
 await build.wait("document.querySelector('main')?.classList.contains('build-panel') && document.querySelector('.build h2')?.textContent.includes('쉐도우')");
 t.ok(await route.val("!document.querySelector('.build')"));
 const left=await route.val("[screenX,screenY,innerWidth,innerHeight]"),right=await build.val("[screenX,screenY,innerWidth,innerHeight]");
 t.notDeepEqual(left.slice(0,2),right.slice(0,2));
 await settings.val(click('[data-page=buildPage]'));
 await settings.val(change('#manualLevel','5'));
 await build.wait("document.querySelector('.build-lvl').textContent.includes('LV. 5')");
 await settings.val(change('#buildName','꺼내는자'));
 fs.appendFileSync(path.join(work,'Client.txt'),'[INFO Client 123] : 꺼내는자 (Shadow) is now level 16\nGenerating level 10 area "g1_2" with seed 22222\n');
 await build.wait("document.querySelector('.build-lvl').textContent.includes('LV. 16 · 로그')");
 await route.wait("document.querySelector('h1')?.textContent.includes('클리어펠')");
 await build.val(click('#density'));
 await route.wait("document.querySelector('main').className==='detail'");
 await build.wait("document.querySelector('main')?.classList.contains('detail') && document.querySelector('.build li')");
 for(const [w,n] of [[route,'act'],[build,'build']]){
  const img=await w.cmd('Page.captureScreenshot',{format:'png'});
  fs.writeFileSync(path.join(work,n+'.png'),Buffer.from(img.data,'base64'));
 }
 await settings.val(click('#locked'));
 await build.wait("document.querySelector('#tag').textContent==='투과 잠금'");await route.wait("document.querySelector('#tag').textContent==='투과 잠금'");
 await settings.val(click('#locked'));
 fs.unlinkSync(target);
 await build.wait("!document.querySelector('.build')");
 await route.wait("Boolean(document.querySelector('h1'))");
 fs.copyFileSync(path.join(__dirname,'Nyanghyun-Shadow-Trap-1.0-preview.build'),target);
 await build.wait("Boolean(document.querySelector('.build'))");
 await build.val(click('[data-key=close]'));
 await route.wait("document.querySelector('#layout').getAttribute('aria-pressed')==='false' && Boolean(document.querySelector('.build'))");
 console.log(JSON.stringify({left,right,splitWithoutBuildNoBlankWindow:true,level16AndZoneLog:true,lockStateBoth:true,invalidBuildNoStaleCard:true,rejoin:true}));
 await settings.cmd('Browser.close').catch(()=>{});for(const p of [route,build,settings])p.w.close();
})().catch(e=>{console.error(e);process.exit(1);});
