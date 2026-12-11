const fs=require('node:fs'), t=require('node:assert/strict');
const endpoint=process.env.POE2_TEST_CDP||'http://127.0.0.1:9426';
async function connect(tab){
 const w=new WebSocket(tab.webSocketDebuggerUrl);await new Promise((r,j)=>{w.onopen=r;w.onerror=j;});
 let i=0;const handlers=new Map();w.onmessage=e=>{const msg=JSON.parse(e.data),h=handlers.get(msg.id);if(!h)return;handlers.delete(msg.id);if(msg.error)h.j(msg.error);else h.r(msg.result);};
 const cmd=(method,params={})=>new Promise((r,j)=>{const id=++i;handlers.set(id,{r,j});w.send(JSON.stringify({id,method,params}));});
 const val=async(expression)=>{const r=await cmd('Runtime.evaluate',{expression,returnByValue:true});if(r.exceptionDetails)throw Error(JSON.stringify(r.exceptionDetails));return r.result.value;};
 const wait=async(e)=>{for(let n=0;n<40;n++){if(await val(e))return;await new Promise(r=>setTimeout(r,65));}t.fail(tab.title+': '+e);};
 return {cmd,val,wait,w};
}
(async()=>{
 const dir=process.argv[2],path=require('node:path');
 const tabs=async()=>await(await fetch(endpoint+'/json/list')).json(),initial=await tabs();
 const main=initial.find(t=>t.url.endsWith('index.html'));
 const route=await connect(main),s=await connect(initial.find(t=>t.url.endsWith('settings.html')));
 const click=sel=>'document.querySelector('+JSON.stringify(sel)+').click()';
 const change=(sel,v)=>'(()=>{let el=document.querySelector('+JSON.stringify(sel)+');el.value='+JSON.stringify(v)+';el.dispatchEvent(new Event("change",{bubbles:true}));})()';
 await route.wait("Boolean(document.querySelector('h1'))");await route.val(click('#layout'));
 await s.wait("Boolean(document.querySelector('#bundlePick'))");
 await s.val(click('[data-page=buildPage]'));await s.val(click('#useFubgun'));await s.val(click('#mobaOpen'));
 await s.wait("document.querySelector('#bundleNotice').textContent.includes('Download Build File')");
 await s.val(change('#manualLevel','6'));await s.val(click('#bundlePick'));
 await s.wait("document.querySelector('#bundleNotice').textContent.includes('5개 구간')");
 let second;for(let i=0;i<45&&!second;i++){second=(await tabs()).find(t=>t.url.endsWith('index.html')&&t.id!==main.id);if(!second)await new Promise(r=>setTimeout(r,90));}
 t.ok(second);const b=await connect(second);
 const current=async label=>b.wait("document.querySelector('.build-range')?.textContent.includes("+JSON.stringify(label)+")");
 await current('Lv. 6–14');await b.val(click('#density'));
 await b.wait("document.querySelector('.build')?.textContent.includes('뇌진탕 덫')");
 await s.val(change('#buildName','BundleTester'));
 const boundaries=[['5','Lv. 1–5'],['6','Lv. 6–14'],['15','Lv. 15–30'],['31','Lv. 31–51'],['52','Lv. 52+']];
 for(const [lv,label] of boundaries){
  fs.appendFileSync(path.join(dir,'Client.txt'),'[INFO Client 123] : BundleTester (Shadow) is now level '+lv+'\n');
  await current(label);
 }
 await b.wait("document.querySelector('.build')?.textContent.includes('Cluster Trap')");
 await b.val(click('.build-tabs button:nth-child(2)'));await b.wait("document.querySelector('.build-gear-note')?.textContent.includes('단지 덫') && !document.querySelector('.build ul')?.textContent.includes('주 무기 · Clay Trap')");
 await b.val(click('.build-tabs button:first-child'));
 await s.val(change('#bundleVariant','0'));await current('Lv. 1–5');
 await s.val(change('#bundleVariant',''));await current('Lv. 52+');
 fs.appendFileSync(path.join(dir,'Client.txt'),'Generating level 10 area "g1_2" with seed 22222\n');
 await route.wait("document.querySelector('h1')?.textContent.includes('클리어펠')");
 for(const [client,file] of [[route,'act'],[b,'build'],[s,'settings']]){
  const i=await client.cmd('Page.captureScreenshot',{format:'png'});
  fs.writeFileSync(path.join(dir,file+'.png'),Buffer.from(i.data,'base64'));
 }
 console.log(JSON.stringify({actualFubgunZip:true,boundaries:boundaries.map(x=>+x[0]),twoWindows:true,manualOverrideAndRestore:true,routeUpdate:true}));
 await s.cmd('Browser.close').catch(()=>{});for(const c of [s,b,route])c.w.close();
})().catch(e=>{console.error(e);process.exit(1);});
