const fs=require('node:fs'), t=require('node:assert/strict');
const endpoint=process.env.POE2_TEST_CDP||'http://127.0.0.1:9256';
async function connect(tab){
 const w=new WebSocket(tab.webSocketDebuggerUrl);await new Promise((r,j)=>{w.onopen=r;w.onerror=j;});
 let i=0;const handlers=new Map();w.onmessage=e=>{const msg=JSON.parse(e.data),h=handlers.get(msg.id);if(!h)return;handlers.delete(msg.id);if(msg.error)h.j(msg.error);else h.r(msg.result);};
 const cmd=(method,params={})=>new Promise((r,j)=>{const id=++i;handlers.set(id,{r,j});w.send(JSON.stringify({id,method,params}));});
 const val=async(expression)=>{const r=await cmd('Runtime.evaluate',{expression,returnByValue:true});if(r.exceptionDetails)throw Error(JSON.stringify(r.exceptionDetails));return r.result.value;};
 const wait=async(e)=>{for(let n=0;n<40;n++){if(await val(e))return;await new Promise(r=>setTimeout(r,65));}t.fail(tab.title+': '+e);};
 return {cmd,val,wait,w};
}
(async()=>{
 const [workingBuild,publishedBuild,officialBuild,outDir='/tmp']=process.argv.slice(2);
 const tabs=await(await fetch(endpoint+'/json/list')).json();
 const obs=await connect(tabs.find(t=>t.url.endsWith('index.html'))), set=await connect(tabs.find(t=>t.url.endsWith('settings.html')));
 const click=sel=>'document.querySelector('+JSON.stringify(sel)+').click()';
 const change=(sel,v)=>'(()=>{let e=document.querySelector('+JSON.stringify(sel)+');e.value='+JSON.stringify(v)+';e.dispatchEvent(new Event("change",{bubbles:true}));})()';
 await obs.wait("document.querySelector('h1')?.textContent.includes('데샤르') && window.innerWidth===292");
 await obs.wait("document.querySelector('main')?.className==='compact' && !document.querySelector('.build')");
 fs.copyFileSync(publishedBuild,workingBuild);
 await set.wait("Boolean(document.querySelector('#pickBuild'))");
 await set.val(click('[data-page=buildPage]'));await set.val(change('#manualLevel','29'));
 await set.val(click('#pickBuild'));
 await obs.wait("document.querySelector('.build h2')?.textContent.includes('쉐도우 독 단검') && document.querySelector('.build-lvl')?.textContent.includes('29') && window.innerHeight<218");
 const compact=await obs.val("[window.innerWidth,window.innerHeight]");
 t.ok(!await obs.val("Boolean(document.querySelector('.map'))"));
 const i1=await obs.cmd('Page.captureScreenshot',{format:'png'});fs.writeFileSync(outDir+'/PoE2-Compact-Actual-Build-v0.3.1.png',Buffer.from(i1.data,'base64'));
 await obs.val(click('#density'));await obs.wait("document.querySelector('main').className==='detail' && Boolean(document.querySelector('.map')) && window.innerHeight>400");
 const detail=await obs.val("[window.innerWidth,window.innerHeight]");
 t.ok(await obs.val("document.querySelector('.build').textContent.includes('Shroud') && document.querySelector('.build').textContent.includes('신발')"));
 t.ok(detail[1]>compact[1]+190);t.equal(detail[0],compact[0]);
 const i2=await obs.cmd('Page.captureScreenshot',{format:'png'});fs.writeFileSync(outDir+'/PoE2-Detail-Actual-Build-v0.3.1.png',Buffer.from(i2.data,'base64'));
 // Hot reload of the same selected .build path should pick up a genuine published export.
 fs.copyFileSync(officialBuild,workingBuild);
 await obs.wait("document.querySelector('.build h2')?.textContent==='Titan Warrior' && document.querySelector('.build').textContent.includes('Fast Forward')");
 const officialNotes=await obs.val("document.querySelector('.build').textContent.includes('BEFORE')");
 t.ok(officialNotes);
 // A broken or removed file releases the space, with no stale build card.
 fs.unlinkSync(workingBuild);await obs.wait("!document.querySelector('.build') && Boolean(document.querySelector('.map'))");
 await set.val(click('[data-page=display]'));await set.val(click('#compactSize'));await obs.wait("document.querySelector('main').className==='compact' && window.innerWidth===292");
 console.log(JSON.stringify({compact,detail,officialTitanParsed:true,removedBuildCollapses:true}));
 await set.cmd('Browser.close').catch(()=>{});set.w.close();obs.w.close();
})().catch(e=>{console.error(e);process.exit(1);});
