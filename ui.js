'use strict';
const $=id=>document.getElementById(id), action=(k,v)=>window.hud.do(k,v);
let zones,cfg,previousZone='',buildTab='gems',mapHidden=false;
const mapViews=new Map();
const typeLabels={kill_boss:'보스',navigation:'이동',npc_quest:'퀘스트',optional:'선택',waypoint:'거점',reward:'보상',quest:'퀘스트',interact:'상호작용'};
const mk=(name,txt,cls)=>{const n=document.createElement(name);if(txt)n.textContent=txt;if(cls)n.className=cls;return n;};
function infoBox(z,variant){
 const m=maps[z.id]; if(!m)return null;
 const panel=mk('div');const ns='http://www.w3.org/2000/svg';
 const svg=(tag,attrs={})=>{const el=document.createElementNS(ns,tag);for(const [k,v] of Object.entries(attrs))el.setAttribute(k,v);return el;};
 const chart=svg('svg',{class:'map',viewBox:'0 0 290 138',role:'img','aria-label':'예시 도식 · 실제 미니맵 아님'});
 const state=mapViews.get(z.id)||{zoom:1,angle:0,labels:true};
 mapViews.set(z.id,state);
 const layer=svg('g',{transform:'translate(145 69) scale('+state.zoom+') rotate('+state.angle+') translate(-145 -69)'});
 const x=variant==='B'||variant==='BR',y=variant==='R'||variant==='BR';
 const group=svg('g',{transform:'translate('+(x?290:0)+' '+(y?138:0)+') scale('+(x?-1:1)+' '+(y?-1:1)+')'});
 const grid=svg('path',{d:'M15 69 H275 M145 12 V126',stroke:'#3e3527','stroke-dasharray':'3 5',fill:'none'});
 const track=svg('path',{d:m.shape,stroke:'#cfad76','stroke-width':2.5,'stroke-linecap':'round','stroke-linejoin':'round',fill:'none'});
 chart.append(grid,layer);layer.append(group);group.append(track);
 for(const [a,b,label,type] of m.points){
 const cx=x?290-a:a,cy=y?138-b:b;
 const color=type==='reward'?'#f3dba2':type==='boss'?'#e6948c':'#cfad76';
 layer.append(svg('circle',{cx,cy,r:4,fill:color,stroke:'#14120f','stroke-width':1}));
 const t=svg('text',{x:Math.min(260,Math.max(30,cx)),y:cy<28?cy+16:cy-8,'text-anchor':'middle'});t.textContent=label;if(state.labels)layer.append(t);
 }
 panel.append(chart);
 const row=mk('div',null,'variants'), states=[['A','기본'],['B','좌우'],['R','상하'],['BR','180°']];
 for(const [v,l] of states){const b=mk('button',l,variant===v?'active':'');b.onclick=()=>action('variant',v);row.append(b);}
 const control=(label,tooltip,fn)=>{const b=mk('button',label);b.title=tooltip;b.onclick=()=>{fn();render();};row.append(b);};
 control('−','지도 축소',()=>{state.zoom=Math.max(.75,state.zoom-.25);});
 control('+','지도 확대',()=>{state.zoom=Math.min(2,state.zoom+.25);});
 control('↻','지도를 90도 회전',()=>{state.angle=(state.angle+90)%360;});
 control(state.labels?'이름 표시':'이름 숨김','지점 이름 전환',()=>{state.labels=!state.labels;});
 control('초기화','지도 확대·회전 초기화',()=>{mapViews.delete(z.id);action('variant','A');});
 panel.append(row,mk('small','예시 도식 · 방향은 화면과 대조해서 직접 선택하세요.','hint'));return panel;
}
function buildBox(full){
 const b=cfg.build;
 const box=mk('section',null,'build'+(full?'':' mini-build')), head=mk('div',null,'build-head');
 head.append(mk('span',b.imported?'빌드 플래너':'쉐도우 가이드','build-kicker'),mk('span',cfg.level?'LV. '+cfg.level+' · '+cfg.levelSource:'레벨 미확인','build-lvl'));
 box.append(head,mk('h2',b.title));
 if(full){
  const card=mk('div',null,'character-card');card.append(mk('strong',cfg.buildName||'캐릭터'),mk('span',cfg.level?'Lv. '+cfg.level+' · '+cfg.levelSource:'레벨 미확인'));box.append(card);
 }
 if(b.variant)box.append(mk('span',[b.author,b.variant].filter(Boolean).join(' · '),'build-range'));
 const tabs=full&&Boolean(b.imported);
 let items=b.items;
 if(tabs){
  const nav=mk('div',null,'build-tabs');
  for(const [id,label] of [['gems','스킬·보조 젬'],['gear','장비'],['passives','패시브']]){
   const tab=mk('button',label,buildTab===id?'active':'');
   tab.setAttribute('aria-pressed',String(buildTab===id));
   tab.onclick=()=>{buildTab=id;render();};nav.append(tab);
  }
  box.append(nav);items=items.filter(x=>buildTab==='passives'?false:buildTab==='gear'?x.startsWith('장비 ·'):!x.startsWith('장비 ·'));
  if(buildTab==='gear'&&b.gearNote)box.append(mk('p',b.gearNote,'build-gear-note'));
 }
 if(tabs&&buildTab==='passives')box.append(mk('p','이 오버레이에서는 패시브 트리를 표시하지 않아요. 게임 내 빌드 플래너에서 확인하세요.','minor'));
 else if(tabs&&buildTab==='gems'&&items.length){
  const grid=mk('ul',null,'gem-grid');items.forEach((item,i)=>{
   const [title,supportString='']=item.replace(/^젬 · /,'').split(' / 보조: '),card=mk('li',null,'gem-card');
   card.append(mk('span',String(i+1).padStart(2,'0'),'gem-order'),mk('strong',title,'gem-title'));
   for(const support of supportString.split(', ').filter(Boolean))card.append(mk('span',support,'gem-support'));
   grid.append(card);
  });box.append(grid);
 } else if(items.length){const list=mk('ul');for(const item of full?items:items.slice(0,1)){const li=mk('li',item);li.title=item;list.append(li);}box.append(list);}
 else if(b.description)box.append(mk('p',b.description));
 else box.append(mk('p','이 파일에 표시할 안내가 없어요. 패시브 트리는 게임에서 확인하세요.','minor'));
 if(!full&&cfg.panel==='build')box.classList.add('keep-title');
 if(full&&b.next)box.append(mk('small',b.next,'build-next'));
 return box;
}
function render(){
 const panel=cfg.panel==='build';
 const opacity=$('opacityQuick');if(opacity&&document.activeElement!==opacity)opacity.value=cfg.opacity;
 if($('opacityQuickValue'))$('opacityQuickValue').textContent=cfg.opacity+'%';
 $('shell').classList.toggle('build-panel',panel);
 $('layout').setAttribute('aria-pressed',String(cfg.split));
 $('layout').title=cfg.split?'빌드와 액트를 한 창으로 합치기':'빌드와 액트를 두 창으로 나누기';
 $('layout').classList.toggle('active',cfg.split);
 $('layout').hidden=panel;
 $('hudTitle').textContent=panel?'빌드 가이드':'액트 가이드';
 if(panel){
  $('shell').className=cfg.mode+' build-panel';
  document.documentElement.style.fontSize=(14*cfg.scale/100)+'px';
  document.documentElement.style.setProperty('--background',cfg.opacity/100);
  $('tag').textContent=cfg.locked?'투과 잠금':'BUILD';
  $('density').dataset.mode=cfg.mode==='detail'?'compact':'detail';
  $('density').textContent=cfg.mode==='detail'?'간략':'자세히';
  $('bar').hidden=true;$('status').textContent='액트 창에서 지역 변경 · 헤더를 끌어 이동';
  const dest=$('route'),scroll=dest.scrollTop;dest.replaceChildren();
  if(cfg.build)dest.append(buildBox(cfg.mode==='detail'));
  dest.scrollTop=scroll;return;
 }
 const z=zones.find(z=>z.id===cfg.zone)||zones[0], act=zones.filter(v=>v.act===z.act), index=act.indexOf(z);
 const done=new Set(cfg.done), c=cfg.content; const steps=z.steps.filter(s=>c.optional||s.type!=='optional'); const next=steps.find(s=>!done.has(s.id));
 $('shell').className=cfg.mode;document.documentElement.style.fontSize=(14*cfg.scale/100)+'px';document.documentElement.style.setProperty('--background',cfg.opacity/100);
 $('tag').textContent=cfg.locked?'투과 잠금':cfg.demo?'데모':'ACT '+z.act;
 $('status').textContent=cfg.hotkeys?cfg.info:cfg.info+' · 단축키 충돌: 트레이에서 조작';
 $('density').dataset.mode=cfg.mode==='detail'?'compact':'detail';$('density').textContent=cfg.mode==='detail'?'간략':'자세히';
 $('bar').dataset.mode=cfg.mode==='bar'?'compact':'bar';$('bar').textContent=cfg.mode==='bar'?'+':'−';
 $('auto').classList.toggle('active',cfg.auto);$('auto').textContent=cfg.auto?'자동 연동':'수동 보기';

 for(const b of document.querySelectorAll('#menu [data-mode]'))b.classList.toggle('active',b.dataset.mode===cfg.mode);
 if($('act').value!=z.act){$('act').replaceChildren(...[1,2,3,4].map(v=>new Option(v+'장',v)));$('act').value=z.act;}
 if($('zone').dataset.act!=z.act){$('zone').replaceChildren(...act.map((v,i)=>new Option(names[z.act-1][i]||v.name,v.id)));$('zone').dataset.act=z.act;}
 $('zone').value=z.id;
 const dest=$('route'), scroll=previousZone===z.id?dest.scrollTop:0; previousZone=z.id;dest.replaceChildren();
 const buildVisible=c.build&&cfg.build&&!cfg.split, title=mk('h1',(names[z.act-1][index]||z.name)+'  '), map=maps[z.id];
 if(cfg.mode==='detail'&&map)title.append(mk('span',map.certainty,'badge'));
 if(cfg.mode==='detail')dest.append(mk('div', 'ACT '+z.act+'  /  '+String(index+1).padStart(2,'0')+'구역','zone-kicker'));
 dest.append(title);
 if(cfg.unknownArea){dest.append(mk('p','현재 구역은 안내 범위 밖이거나 미인식입니다. 위 이름은 마지막 안내예요.','banner'));return;}
 if(cfg.mode==='bar'){if(c.objectives)dest.append(mk('p',next?.description||'이 구역 체크 완료'));return;}
 if(cfg.mode==='compact'){
   const hint=next?.layoutTip||z.steps.find(s=>s.layoutTip)?.layoutTip;
   if(c.objectives&&next){
     const row=mk('div',null,'mini-goal'), line=mk('p',next.description,'mini-task');
     line.title=next.description;
     const check=mk('button','✓');check.title='현재 단계 완료 체크';check.setAttribute('aria-label','현재 단계 완료 체크');check.onclick=()=>action('done',next.id);
     row.append(line,check);dest.append(row);
   }else if(c.objectives)dest.append(mk('p','이 구역 체크 완료','mini-task'));
   if(hint&&c.hints&&!buildVisible){const p=mk('p',hint,'hint mini-hint');p.title=hint;dest.append(p);}
   if(buildVisible)dest.append(buildBox(false));
   return;
 }

 const hint=next?.layoutTip||z.steps.find(s=>s.layoutTip)?.layoutTip;
 const progress=mk('div',null,'way-progress'), pos=zones.indexOf(z);
 const move=(label,idx)=>{const b=mk('button',label);b.disabled=!zones[idx];b.onclick=()=>action('zone',zones[idx].id);progress.append(b);};
 move('‹',pos-1);
 const finish=mk('button','✓ 완료하고 다음','way-primary');finish.onclick=()=>action('finish-zone');progress.append(finish);
 move('›',pos+1);
 if(c.map&&maps[z.id]){const b=mk('button',mapHidden?'맵 펼치기':'맵 접기');b.onclick=()=>{mapHidden=!mapHidden;render();};progress.append(b);}
 dest.append(progress);
 const grid=mk('div',null,'way-route-grid'),copy=mk('section',null,'way-route-copy');
 grid.append(copy);dest.append(grid);
 const chart=c.map&&!mapHidden?infoBox(z,cfg.variant[z.id]||'A'):null;
 if(chart){const pane=mk('section',null,'way-map-pane');pane.append(chart);grid.append(pane);}
 if(hint&&c.hints)copy.append(mk('p',hint,'banner'));
 if(c.objectives)copy.append(mk('h2','목표  '+steps.filter(s=>done.has(s.id)).length+' / '+steps.length));
 for(const s of steps.filter(s=>c.objectives||c.rewards&&s.reward)){
   const label=mk('label',null,'step'), input=mk('input'), wrap=mk('span');input.type='checkbox';input.checked=done.has(s.id);
   input.onchange=()=>action('done',s.id);
   const kind=mk('b',typeLabels[s.type]||'안내',s.type==='kill_boss'?'boss':s.reward?'reward':'hint');
   wrap.append(kind,document.createTextNode('  '+s.description));
   if(s.reward&&c.rewards)wrap.append(mk('small','보상 · '+s.reward,'reward'));
   const more=[s.hint,c.optional?s.optionalNote:null,s.layoutTip===hint?null:s.layoutTip].filter(Boolean).join(' · ');
   if(more&&c.hints)wrap.append(mk('small',more));
   label.append(input,wrap);copy.append(label);
 }
 const notes=mk('details');notes.append(mk('summary','구역 메모'));const note=mk('textarea');note.value=cfg.memo[z.id]||'';note.maxLength=1200;note.setAttribute('aria-label','구역 메모');note.oninput=()=>{cfg.memo[z.id]=note.value;action('memo',{id:z.id,text:note.value});};notes.append(note);if(c.memo)copy.append(notes);
 if(buildVisible)dest.append(buildBox(true));
 dest.scrollTop=scroll;
}
window.addEventListener('DOMContentLoaded',async()=>{
 const start=await window.hud.get();zones=start.zones;cfg=start.cfg; window.hud.on(s=>{if(JSON.stringify(s)===JSON.stringify(cfg))return;cfg=s;render();});render();
 document.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;if(b.dataset.mode)action('mode',b.dataset.mode);if(b.dataset.key)action(b.dataset.key);});

 if($('opacityQuick'))$('opacityQuick').oninput=e=>{
  if($('opacityQuickValue'))$('opacityQuickValue').textContent=e.target.value+'%';
  document.documentElement.style.setProperty('--background',Number(e.target.value)/100);
  action('opacity',Number(e.target.value));
 };
 $('act').onchange=e=>action('zone',zones.find(z=>z.act===Number(e.target.value)).id);$('zone').onchange=e=>action('zone',e.target.value);

 for(const el of document.querySelectorAll('[data-drag]')){
  el.onpointerdown=e=>{if(e.button!==0)return;el.setPointerCapture(e.pointerId);action('drag-start',el.dataset.drag);};
  el.onpointermove=e=>{if(el.hasPointerCapture(e.pointerId))action('drag-move');};
  el.onlostpointercapture=()=>action('drag-end');
 }
 let height=0;
 const fit=()=>{const d=$('route');const h=Math.max(76,Math.ceil($('shell').getBoundingClientRect().height)+Math.max(0,d.scrollHeight-d.clientHeight));if(height!==h){height=h;action('fit',h);}};
 const ro=new ResizeObserver(fit);ro.observe($('shell'));ro.observe($('route'));
 new MutationObserver(fit).observe($('shell'),{childList:true,subtree:true,attributes:true});
});
