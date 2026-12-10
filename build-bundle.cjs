const fs=require('node:fs'),{inflateRawSync,crc32}=require('node:zlib');
const {parseNative,toCard}=require('./native-build.cjs');
const maxFile=512*1024,maxZip=4*1024*1024,maxRows=32;
const bad=()=>new Error('공식 빌드 내보내기 ZIP 또는 .build 파일을 확인해 주세요.');
function mobaURL(value){
 if(typeof value!=='string'||value.length>512)return null;
 try{
  const u=new URL(value.trim());
  if(u.protocol!=='https:'||!['mobalytics.gg','www.mobalytics.gg'].includes(u.host)||u.username||u.password)return null;
  if(!/^\/(?:[a-z]{2}\/)?poe-2\/(?:profile\/[\w-]+\/)?builds\/[\w-]+\/?$/i.test(u.pathname))return null;
  return 'https://mobalytics.gg'+u.pathname;
 }catch{return null;}
}
function variantRange(name){
 const m=/(?:^|\b)(?:lvl\.?|lv\.?|level)\s*(\d{1,3})\s*(?:(?:-|–|~)\s*(\d{1,3})|(\+))/i.exec(name);
 if(!m)return null;
 const a=Number(m[1]),b=m[3]?100:Number(m[2]);
 return a>=1&&a<=b&&b<=100?[a,b]:null;
}
function parseBundle(data){
 if(!Buffer.isBuffer(data)||data.length<22||data.length>maxZip)throw bad();
 let end=-1;
 for(let i=data.length-22;i>=Math.max(0,data.length-65557);i--){
  if(data.readUInt32LE(i)===0x06054b50&&i+22+data.readUInt16LE(i+20)===data.length){end=i;break;}
 }
 if(end<0||data.readUInt16LE(end+4)||data.readUInt16LE(end+6))throw bad();
 const count=data.readUInt16LE(end+10),dir=data.readUInt32LE(end+16),span=data.readUInt32LE(end+12);
 if(count<1||count>maxRows||count!==data.readUInt16LE(end+8)||dir+span!==end)throw bad();
 const rows=[];
 let total=0;
 for(let at=dir,i=0;i<count;i++){
  if(at+46>end||data.readUInt32LE(at)!==0x02014b50)throw bad();
  const flags=data.readUInt16LE(at+8),method=data.readUInt16LE(at+10),crc=data.readUInt32LE(at+16),packed=data.readUInt32LE(at+20),plain=data.readUInt32LE(at+24);
  const nl=data.readUInt16LE(at+28),xl=data.readUInt16LE(at+30),cl=data.readUInt16LE(at+32),off=data.readUInt32LE(at+42);
  if(at+46+nl+xl+cl>end)throw bad();
  const filename=data.toString('utf8',at+46,at+46+nl).split(/[\\/]/).at(-1);
  at+=46+nl+xl+cl;
  if(!filename.toLowerCase().endsWith('.build')||filename.startsWith('._'))continue;
  if((flags&0x41)||![0,8].includes(method)||packed===0||plain>maxFile||!plain||(total+=plain)>maxZip||off+30>dir||data.readUInt32LE(off)!==0x04034b50||data.readUInt16LE(off+8)!==method)throw bad();
  const offData=off+30+data.readUInt16LE(off+26)+data.readUInt16LE(off+28);
  if(offData+packed>dir)throw bad();
  const raw=data.subarray(offData,offData+packed);
  const body=method===0?raw:inflateRawSync(raw,{maxOutputLength:plain});
  if(body.length!==plain||crc32(body)!==crc)throw bad();
  const entry=parseNative(body.toString('utf8')),range=variantRange(entry.title)||variantRange(filename);
  rows.push({filename:filename.slice(0,160),range,entry});
 }
 if(!rows.length)throw bad();
 return rows.sort((a,b)=>(a.range?.[0]??101)-(b.range?.[0]??101));
}
function readBundle(file){
 const f=fs.openSync(file,'r');
 try{
  if(!fs.fstatSync(f).isFile())throw bad();
  const b=Buffer.alloc(maxZip+1),n=fs.readSync(f,b,0,b.length);
  return parseBundle(b.subarray(0,n));
 }finally{fs.closeSync(f);}
}
const rangeLabel=r=>r?(r[1]===100?'Lv. '+r[0]+'+':'Lv. '+r[0]+'–'+r[1]):'레벨 구간 없음';
function selectVariant(rows,level,chosen=null){
 if(!rows.length)return null;
 const candidates=rows.filter(row=>row.range&&Number.isInteger(level)&&level>=row.range[0]&&level<=row.range[1]);
 if(Number.isInteger(chosen)&&rows[chosen])return rows[chosen];
 if(candidates.length===1)return candidates[0];
 if(rows.length===1||!Number.isInteger(level))return rows[0];
 return null;
}
function bundleCard(rows,level,chosen){
 const row=selectVariant(rows,level,chosen);
 if(!row)return null;
 const card=toCard(row.entry,level,40),index=rows.indexOf(row);
 const author=row.entry.author, fub=/^https:\/\/mobalytics\.gg\/poe-2\/builds\/shadow-league-starter-leveling-guide\/?$/.test(row.entry.link||'');
 const next=rows[index+1];
 const items=fub&&level>=11?card.items.filter(item=>!item.startsWith('장비 · 주 무기 · Clay Trap')):card.items;
 return {...card,title:fub?'펍건 쉐도우 덫 스타터':card.title,items,variant:rangeLabel(row.range),author,
  gearNote:fub?'펍건 본문 기준: Lv. 11 파편 덫은 드롭·상점에서, Lv. 16 단지 덫은 2홈을 목표로. 이후 Lv. 33·46 무기 점검.':'',
  next:card.next||(next?.range?'다음 구간 · '+rangeLabel(next.range):'')};
}
module.exports={mobaURL,variantRange,parseBundle,readBundle,selectVariant,rangeLabel,bundleCard};
