// 編曲アプリ用の曲データ（songs.js の NOTE・MEL_・mk を使う）。bars[i] = {m:[[midi,開始拍,長さ]…], c:[[コード,開始拍,長さ]…]}
// 歓喜の歌：songs.js の ode と同じ旋律を、原曲のニ長調（shift=2）へ移せる形にしたもの
const ODE_C=(()=>{const o=SONGS.ode;return {...o,id:'ode',shift:2,keyName:'D'}})();
