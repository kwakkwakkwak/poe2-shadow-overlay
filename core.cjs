const guide = require('./guide.json');
const zones=[];
for (const a of guide.acts) for (const s of a.steps) {
  let z=zones.find(z=>z.id===s.zoneId);
  if (!z) {z={id:s.zoneId,act:a.actNumber,name:s.zone,steps:[]};zones.push(z);}
  z.steps.push(s);
}
function parseArea(line) {
 const m=/\bGenerating level \d+ area "([A-Za-z0-9_]+)" with seed \d+/i.exec(line);
 return m?m[1].toLowerCase():null;
}
function feed(state,chunk){const lines=(state.rest+chunk).split(/\r?\n/);state.rest=lines.pop().slice(-4096);return lines.map(parseArea).filter(Boolean);}
function bounded(n,a,b,f){return typeof n==='number'&&Number.isFinite(n)?Math.round(Math.max(a,Math.min(b,n))):f;}
function crop(b,a){const w=Math.min(Math.max(270,b.width),a.width),h=Math.min(Math.max(76,b.height),a.height);return {width:w,height:h,x:Math.round(Math.min(a.x+a.width-w,Math.max(a.x,b.x))),y:Math.round(Math.min(a.y+a.height-h,Math.max(a.y,b.y)))};}
module.exports={zones,parseArea,feed,bounded,crop};
