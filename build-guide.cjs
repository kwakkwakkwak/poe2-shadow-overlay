const milestones=[
 {from:1,to:5,title:'독 단검 시작',items:['단검을 준비하고 첫 스킬 젬으로 Viper Strike(독 근접)를 확인하세요.','덫 무기를 보조 세트에 두면 기본 Shrapnel Trap을 쓸 수 있어요.'],next:'다음: 제어가 필요하면 Freezing Trap, 위치 조정이 필요하면 Shroud를 확인.'},
 {from:6,to:14,title:'첫 보스와 장비 손보기',items:['보스는 덫을 먼저 두고 Viper Strike로 중독시킨 뒤 회피하세요.','상점에 이동속도 신발이 있으면 비교하고, 무기는 물리 피해와 명중부터 확인하세요.'],next:'다음: 3티어 미가공 젬을 얻으면 Pestilent Volley로 잡몹 중독 확산.'},
 {from:15,to:26,title:'잡몹 중독 확산',items:['3티어 이상 젬을 이미 얻었다면 Pestilent Volley를 확인하세요. 없으면 단검 세팅 유지.','단검 요구 능력치와 부족한 원소 저항을 반지에서 보완하세요.'],next:'다음: 바리야와 전직 입장 조건을 챙기고 보스에서 단검·덫 체감 비교.'},
 {from:27,to:39,title:'첫 전직 판단',items:['바리야와 입장 조건을 갖췄다면 첫 전직을 확인하세요. 단검이 잘 먹히면 Assassin 후보.','덫이 잡몹뿐 아니라 보스에서도 더 편할 때만 Infiltrator를 고민하세요.'],next:'다음: 새 구역에서 딜이 부족하면 단검 교체부터. 1.0 전직/패시브는 인게임 확인.'},
 {from:40,to:100,title:'후반 액트 정리',items:['생명력과 낮은 원소 저항부터 맞추고, 보스가 느리면 단검 물리 피해와 명중을 점검하세요.','진행 중 놓친 영구 보상은 가이드의 보상 위주 보기로 확인하세요.'],next:'다음: 1.0 패시브 포인트와 실제 젬 구성은 인게임 플래너에서 검증.'}
];
function chooseMilestone(level,act){if(Number.isInteger(level)&&level>=1&&level<=100)return milestones.find(m=>level>=m.from&&level<=m.to);return milestones[act===1?0:act===2?2:act===3?3:4];}
function parseLevel(line){
 const m=/\[INFO Client \d+\]\s*:\s*(.{1,80}?)\s*\([^)]+\)\s+is now level (\d{1,3})\b/i.exec(line);
 if(!m)return null;const level=Number(m[2]);return level>=1&&level<=100?{name:m[1].trim(),level}:null;
}
module.exports={milestones,chooseMilestone,parseLevel};
