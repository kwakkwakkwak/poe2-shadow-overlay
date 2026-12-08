const {milestones}=require('./starter-profile.json');
function chooseMilestone(level,act){if(Number.isInteger(level)&&level>=1&&level<=100)return milestones.find(m=>level>=m.from&&level<=m.to);return milestones[act===1?0:act===2?2:act===3?3:4];}
function parseLevel(line){
 const m=/\[INFO Client \d+\]\s*:\s*(.{1,80}?)\s*\([^)]+\)\s+is now level (\d{1,3})\b/i.exec(line);
 if(!m)return null;const level=Number(m[2]);return level>=1&&level<=100?{name:m[1].trim(),level}:null;
}
module.exports={milestones,chooseMilestone,parseLevel};
