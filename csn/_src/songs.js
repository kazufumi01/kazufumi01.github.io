// 曲データ。bars[i] = {m:[[midi,start,dur]…], c:[[コード名,開始拍,長さ]…]}（4/4・1小節4拍）
// sections: 画面の切り替え単位。first=最初のメロディーの区間、peak=盛り上がりの区間（対比と強弱の判定に使う）
const NOTE=(s)=>{const m=s.match(/^([A-G])([b#]?)(-?\d)$/);return 12*(+m[3]+1)+{C:0,D:2,E:4,F:5,G:7,A:9,B:11}[m[1]]+(m[2]==='#'?1:m[2]==='b'?-1:0)};
const MEL_=s=>s?s.split(',').map(t=>{const [n,a,d]=t.trim().split(' ');return [NOTE(n),+a,+d]}):[];
const mk=(m,c)=>({m:MEL_(m),c});
const SONGS={
 // 学習用のオリジナル8小節（ハ長調）。『明日からの花束』のデータが届くまでの仮の曲
 practice:{id:'practice',title:'Practice Song',sub:'学習用のオリジナル（仮）',key:'C',
  sections:[{n:'A',a:0,b:4},{n:'B',a:4,b:8}],first:0,peak:1,
  bars:[
   mk('G4 0 1.5,E4 1.5 .5,G4 2 2',[['C',0,4]]),
   mk('D5 0 1,B4 1 1,G4 2 2',[['G',0,4]]),
   mk('A4 0 1.5,C5 1.5 .5,E5 2 2',[['Am',0,4]]),
   mk('D5 0 1,B4 1 1,G4 2 2',[['Em',0,4]]),
   mk('A4 0 1,C5 1 1,A4 2 1,F4 3 1',[['F',0,4]]),
   mk('E4 0 1,G4 1 1,C5 2 2',[['C',0,4]]),
   mk('F4 0 1,A4 1 1,B4 2 1,D5 3 1',[['Dm',0,2],['G',2,2]]),
   mk('C5 0 4',[['C',0,4]])]},
 // ベートーヴェン「歓喜の歌」（交響曲第9番 第4楽章の主題、1824年。著作権は消滅）。原曲D→Cに移調した学習用の独自編曲
 ode:{id:'ode',title:'歓喜の歌',sub:'ベートーヴェン 交響曲第9番 第4楽章の主題',key:'C',
  sections:[{n:'Intro',a:0,b:2,intro:true},{n:'A',a:2,b:6},{n:"A'",a:6,b:10},{n:'B',a:10,b:14},{n:"A''",a:14,b:18}],first:1,peak:4,
  bars:(()=>{
   const a1='E4 0 1,E4 1 1,F4 2 1,G4 3 1',a2='G4 0 1,F4 1 1,E4 2 1,D4 3 1',a3='C4 0 1,C4 1 1,D4 2 1,E4 3 1',
    a4='E4 0 1.5,D4 1.5 .5,D4 2 2',a8='D4 0 1.5,C4 1.5 .5,C4 2 2',
    b1='D4 0 1,D4 1 1,E4 2 1,C4 3 1',b2='D4 0 1,E4 1 .5,F4 1.5 .5,E4 2 1,C4 3 1',b3='D4 0 1,E4 1 .5,F4 1.5 .5,E4 2 1,D4 3 1',b4='C4 0 1,D4 1 1,G3 2 2';
   const w=c=>[[c,0,4]],sp=(x,y)=>[[x,0,2],[y,2,2]];
   return [mk('',w('C')),mk('',w('G7')),
    mk(a1,w('C')),mk(a2,w('G7')),mk(a3,w('C')),mk(a4,sp('C','G7')),
    mk(a1,w('C')),mk(a2,w('G7')),mk(a3,w('C')),mk(a8,sp('G7','C')),
    mk(b1,sp('G','C')),mk(b2,sp('G7','C')),mk(b3,w('G7')),mk(b4,sp('C','G7')),
    mk(a1,w('C')),mk(a2,w('G7')),mk(a3,w('C')),mk(a8,sp('G7','C'))]})()}
};
