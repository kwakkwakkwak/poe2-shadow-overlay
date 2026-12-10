'use strict';
const el=id=>document.getElementById(id);
const act=(k,v)=>window.hud.do(k,v);
const keys={lock:'클릭 투과 잠금',hide:'숨기기 / 표시',mode:'간략 / 자세히',settings:'설정 창'};
let cached=null,dirty=false;
function render(s) {
 cached=s;
 el('splitLayout').setAttribute('aria-pressed',String(s.split));el('splitLayout').classList.toggle('on',s.split);
 el('splitLayout').textContent=s.split?'액트·빌드 한 창으로':'액트·빌드 창 분리';
 for(const k of ['mode','opacity','scale','width']){if(document.activeElement!==el(k))el(k).value=s[k];}
 for(const k of ['opacity','scale','width'])el(k+'Value').textContent=s[k]+(k==='width'?' px':'%');
 for(const k of ['auto','follow','locked','alwaysOnTop'])el(k).checked=s[k];
 for(const [k,v] of Object.entries(s.content))el(k).checked=v;
 const select=el('displayId'), displayKey=JSON.stringify(s.displays);
 if(select.dataset.list!==displayKey){select.replaceChildren(...s.displays.map(d=>new Option(d.label+' · '+d.w+'×'+d.h,d.id)));select.dataset.list=displayKey;}
 select.value=s.display;
 if(document.activeElement!==el('buildName'))el('buildName').value=s.buildName||'';if(document.activeElement!==el('manualLevel'))el('manualLevel').value=s.manualLevel||'';el('buildStatus').textContent=s.level?'현재 Lv. '+s.level+' · '+s.levelSource:s.buildSource==='file'?'현재 레벨 미확인 · 전체 레벨 항목만 표시':'현재 레벨 미확인 · 장 기준 추천';el('logStatus').textContent=s.info;el('logFile').textContent=s.log||'지정된 파일 없음';
 if(!dirty)for(const k of Object.keys(keys))el('key-'+k).value=s.keys[k];
 el('keyMessage').textContent=s.hotkeyNotice||'등록 조합: '+Object.values(s.keys).map(k=>'Ctrl+Alt+'+k).join(' / ');
 const autoStates={missing:'BuildPlanner 폴더가 아직 없어요.',unavailable:'BuildPlanner 폴더에 접근할 수 없어요.',empty:'유효한 .build 파일이 없어 길찾기만 표시해요.',one:'자동 연결 · '+s.buildFilename,many:'파일 '+s.plannerChoices.length+'개를 찾았어요. 표시할 빌드를 골라 주세요.','too-many':'파일이 너무 많아요. 파일을 직접 선택해 주세요.'};
 const bv=el('bundleVariant'),bkey=JSON.stringify(s.bundleChoices);
 if(bv.dataset.rows!==bkey){bv.replaceChildren(new Option('현재 레벨에 맞추기',''),...s.bundleChoices.map((c,i)=>new Option(c.name,i)));bv.dataset.rows=bkey;}
 bv.value=Number.isInteger(s.bundleVariant)?String(s.bundleVariant):'';el('bundleRow').hidden=s.buildSource!=='bundle'||!s.bundleChoices.length;el('bundleNotice').textContent=s.bundleNotice||'원본 페이지의 Download Build File을 이용하세요.';
 const n=s.buildSource==='bundle'?(s.bundleFilename+' · '+s.bundleChoices.length+'개 레벨 구간'+(!s.build?' · 표시할 구간 선택 필요':'')):s.buildSource==='auto'?autoStates[s.plannerState]:s.buildSource==='starter'?'내장 쉐도우 가이드 · '+s.build?.title:s.buildSource==='file'?(s.buildFilename+' · '+(s.build?'연결됨':'길찾기만 표시')):'현재 길찾기만 표시';
 el('sourceStatus').textContent=s.nativeNotice?n+' / '+s.nativeNotice:n;
 el('plannerDir').textContent=s.plannerDir||'기본 자동 검색은 Windows에서 지원해요.';
 const selected=el('plannerChoice'), state=JSON.stringify(s.plannerChoices);
 if(selected.dataset.items!==state){selected.replaceChildren(new Option('빌드 선택',''),...s.plannerChoices.map(c=>new Option(c.title+' · '+c.filename,c.filename)));selected.dataset.items=state;}
 selected.value=s.buildSource==='file'&&s.plannerChoices.some(c=>c.filename===s.buildFilename)?s.buildFilename:'';
 el('plannerPicker').hidden=s.plannerChoices.length===0||!['auto','file'].includes(s.buildSource);
 for(const b of document.querySelectorAll('[data-source]')){const on=b.dataset.source===s.buildSource;b.classList.toggle('on',on);b.setAttribute('aria-pressed',on);}
 el('pickBuild').classList.toggle('on',s.buildSource==='file'&&Boolean(s.build));
 el('sampleBuild').hidden=!s.build||!s.content.build||s.mode==='bar';
 el('sampleBuildTitle').textContent=s.build?.title||'';
 el('sample').style.background='rgba(45,46,57,'+s.opacity/100+')';el('sample').style.fontSize=s.scale*.14+'px';
 el('sampleHint').hidden=!s.content.hints||s.mode==='bar';
 el('sampleMap').hidden=!s.content.map||s.mode!=='detail';
 el('sampleReward').hidden=!s.content.rewards||s.mode!=='detail';
}
function page(id){for(const x of document.querySelectorAll('section'))x.hidden=x.id!==id;for(const x of document.querySelectorAll('nav button')){x.classList.toggle('on',x.dataset.page===id);x.setAttribute('aria-current',x.dataset.page===id?'page':'false');}}
window.addEventListener('DOMContentLoaded',async()=>{
 for(const [k,n] of Object.entries(keys)){const l=document.createElement('label'),i=document.createElement('input');i.id='key-'+k;i.type='text';i.maxLength=1;i.setAttribute('aria-label',n);i.oninput=()=>{dirty=true;};l.append('Ctrl + Alt · '+n,i);el('keyForm').append(l);}
 document.querySelectorAll('nav button').forEach(b=>{b.onclick=()=>page(b.dataset.page);});page('display');
 document.querySelectorAll('[data-pref]').forEach(e=>e.onchange=()=>act('pref',{k:e.id,value:e.checked}));
 document.querySelectorAll('[data-source]').forEach(b=>b.onclick=()=>act('build-source',b.dataset.source));el('pickBuild').onclick=()=>act('pick-build');el('rescanBuilds').onclick=()=>act('rescan-builds');el('plannerChoice').onchange=e=>{if(e.target.value)act('planner-choice',e.target.value);};
 document.querySelectorAll('[data-place]').forEach(b=>b.onclick=()=>act('place',b.dataset.place));
 document.querySelectorAll('[data-preset]').forEach(b=>b.onclick=()=>act('preset',b.dataset.preset));
 for(const k of ['opacity','scale','width'])el(k).oninput=e=>act(k,+e.target.value);
 el('mode').onchange=e=>act('mode',e.target.value);
 el('displayId').onchange=e=>act('monitor',e.target.value);
 el('locked').onchange=()=>act('locked');el('buildName').onchange=e=>act('character',e.target.value);el('manualLevel').onchange=e=>act('manual-level',+e.target.value);
 for(const [id,k] of Object.entries({show:'show-hud',hide:'hide-hud',referenceLayout:'reference-layout',compactSize:'compact-size',resetPlacement:'reset-placement',splitLayout:'layout',resetAppearance:'reset-appearance',pickLog:'log'}))el(id).onclick=()=>act(k);
 el('useFubgun').onclick=()=>{el('mobaURL').value='https://mobalytics.gg/poe-2/builds/shadow-league-starter-leveling-guide';el('mobaURL').focus();};
 el('mobaOpen').onclick=()=>act('source-link',el('mobaURL').value);
 el('bundlePick').onclick=()=>act('pick-bundle');
 el('bundleVariant').onchange=e=>act('bundle-variant',e.target.value===''?null:Number(e.target.value));
 el('saveKeys').onclick=()=>{const o={};for(const k of Object.keys(keys))o[k]=el('key-'+k).value.toUpperCase();dirty=false;act('keys',o);};
 el('defaultKeys').onclick=()=>{dirty=false;act('keys',{lock:'T',hide:'H',mode:'G',settings:'S'});};
 for(const k of ['opacity','scale','width'])el(k).onblur=()=>{if(cached)el(k).value=cached[k];};
 window.hud.on(render);render((await window.hud.get()).cfg);
});
