const fs=require('node:fs'),path=require('node:path');
const LIMIT=512*1024;
const clean=(v,n)=>typeof v==='string'?v.trim().slice(0,n):'';
const label={Weapon1:'주 무기',Weapon2:'보조 무기',Helm:'투구',BodyArmour:'갑옷',Gloves:'장갑',Boots:'신발',Ring:'반지',Ring2:'반지',Amulet:'목걸이',Belt:'허리띠'};
function range(v){
 if(v===undefined)return [1,100];
 if(!Array.isArray(v)||v.length!==2||!v.every(n=>Number.isInteger(n)&&n>=1&&n<=100)||v[0]>v[1])return null;
 return v;
}
function parseNative(text){
 const d=JSON.parse(text.replace(/^\uFEFF/,''));const title=clean(d?.name,100);
 if(!title||!d||Array.isArray(d)||!['skills','inventory_slots','passive_skill_tree','passive_skills','passive_nodes','passive_tree'].some(k=>Object.hasOwn(d,k)))throw Error('PoE2 .build 형식을 확인해 주세요.');
 const goals=[];
 for(const [array,kind] of [[d.skills,'젬'],[d.inventory_slots,'장비']]){
  if(!Array.isArray(array))continue;
  for(const row of array.slice(0,150)){
   if(!row||typeof row!=='object')continue;
   const limits=range(row.level_interval);if(!limits)continue;
   const raw=kind==='젬'?clean(row.id,160):clean(row.inventory_id,38);if(!raw)continue;
   const note=clean(row.additional_text,210);
   const name=kind==='젬'?clean(row.name,55)||raw.split('/').pop().replace(/^SkillGem/,''):label[raw]||raw;
   if(kind==='장비'&&!note)continue;
   goals.push({from:limits[0],to:limits[1],line:name+(note?' · '+note:''),kind});
  }
 }
 return {title,description:clean(d.description,300),goals};
}
function readNative(filepath){
 if(typeof filepath!=='string'||path.extname(filepath).toLowerCase()!=='.build')throw Error('.build 파일을 선택해 주세요.');
 const s=fs.statSync(filepath);if(!s.isFile()||s.size>LIMIT)throw Error('512KB 이하의 .build 파일을 선택해 주세요.');
 const fd=fs.openSync(filepath,'r');try{const b=Buffer.alloc(s.size+1),n=fs.readSync(fd,b);if(n!==s.size)throw Error('파일이 변경되는 중이에요. 다시 선택해 주세요.');return parseNative(b.subarray(0,n).toString('utf8'));}
 finally{fs.closeSync(fd);}
}
function toCard(dataset,level){
 if(!dataset)return null;
 const shown=dataset.goals.filter(g=>level?level>=g.from&&level<=g.to:g.from===1&&g.to===100);
 const next=level?dataset.goals.filter(g=>g.from>level).sort((a,b)=>a.from-b.from)[0]:null;
 // Show the current tasks without assuming a gem was cut or gear equipped.
 return {title:dataset.title,items:shown.slice(0,5).map(g=>g.kind+' · '+g.line),next:next?'다음 Lv. '+next.from+' · '+next.line:'',description:dataset.description,imported:true};
}
module.exports={parseNative,readNative,toCard};
