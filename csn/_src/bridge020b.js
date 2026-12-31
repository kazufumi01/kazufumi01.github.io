// 4〜6段：5 MIX と曲（明日花）の間をつなぐ練習。メロディーはこの教材用のオリジナル
const BR=(name,mel,ref,alt)=>({name,bars:CSN020.parse(mel).map(b=>({m:b.map(n=>[n.midi,n.start,n.dur])})),orig:ref.split(' '),alt:alt.split(' ')});
const BRIDGE=[
 [BR('そよ風','E4:1.5 G4:.5 G4:1 E4:.5 D4:.5 | C4:1.5 D4:.5 E4:2 | A4:1.5 G4:.5 F4:1 C4:1 | D4:2 r:1 D4:.5 E4:.5 | E4:1.5 G4:.5 C5:1 B4:.5 G4:.5 | A4:2 E4:1.5 D4:.5 | F4:1 G4:.5 A4:.5 A4:1 D4:1 | C4:3 r:1','C Am F G Am Am Dm C','C Am F G C Am F C'),
  BR('帰り道','A4:1.5 A4:.5 C5:1 A4:.5 G4:.5 | B4:1.5 A4:.5 G4:2 | G4:1.5 F4:.5 E4:1 G4:1 | A4:2 r:1 C4:.5 D4:.5 | F4:1.5 E4:.5 D4:1 F4:.5 A4:.5 | G4:1.5 A4:.5 B4:1 D5:1 | E4:1 G4:.5 C5:.5 C5:1 B4:.5 A4:.5 | G4:3 r:1','F G Em Am Dm G C C','F G Em Am F G Am C')],
 [BR('夜明け','E4:2 C4:1 A4:1 | F4:2 D4:1 G4:1 | D4:2 G4:1 B4:1 | G4:2 E4:1 C4:1 | C4:1.5 D4:.5 F4:1 A4:1 | F4:1 G4:1 B4:1 D5:1 | B4:2 G4:1 E4:1 | E4:3 r:1','Fmaj7 G7 Em7 Am7 Dm7 G7 Cmaj7 Cmaj7','Fmaj7 G7 Em7 Am7 Fmaj7 G7 Cmaj7 Cmaj7'),
  BR('雨あがり','G4:1.5 E4:.5 G4:1 A4:1 | E4:2 F4:.5 E4:.5 C4:1 | B4:1.5 G4:.5 B4:1 C5:1 | F4:2 G4:1 D4:1 | G4:1.5 A4:.5 G4:1 E4:1 | C4:2 D4:1 F4:1 | F4:1 D4:1 B4:1 G4:1 | B4:1 G4:1 E4:2','Am7 Fmaj7 Cmaj7 G7 Am7 Dm7 G7 Cmaj7','Am7 Fmaj7 Em7 G7 Am7 Fmaj7 G7 Cmaj7')],
 [BR('下っていく道','E4:1.5 D4:.5 E4:1 G4:1 | D4:2 G4:1 D4:1 | C4:1.5 B3:.5 C4:1 E4:1 | E4:2 G4:2 | G4:1.5 A4:.5 G4:1 F4:1 | E4:2 G4:1 C5:1 | A4:1.5 G4:.5 F4:1 C5:1 | B4:2 G4:2','C G/B Am7 C/G Fadd9 C/E Dm7 G7','C G/B Am7 Em7 Fadd9 C/E Dm7 G7'),
  BR('坂の上','G4:1.5 A4:.5 G4:1 C5:1 | B4:1.5 C5:.5 D5:1 B4:1 | G4:1.5 E4:.5 G4:1 C5:1 | E4:2 G4:2 | A4:1 G4:1 F4:1 G4:1 | D4:2 G4:1 B4:1 | C5:2 G4:1 E4:1 | C4:3 r:1','Fadd9 G Am7 C/G Fadd9 G/B C C','Fadd9 G7 Am7 C/G Fmaj7 G7 C C')]];
