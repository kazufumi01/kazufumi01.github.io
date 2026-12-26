// Study Note — course maps. `ready:false` = not built yet (shown, not linked).
self.SN_COURSE={
  basic:{
    root:'/sn/basic/',
    title:{ja:'簡易MIXを1曲通す',en:'Mix one song, start to finish'},
    label:{ja:'初級コース',en:'Basic course'},
    items:[
      {slug:'0-tracks',ja:'トラック整理',en:'Tidy tracks',ready:true},
      {slug:'1-gain',ja:'ゲイン',en:'Gain',ready:true},
      {slug:'2-prep',ja:'下ごしらえ',en:'Prep clean',ready:true},
      {slug:'3-balance',ja:'バランス',en:'Balance',ready:true},
      {slug:'4-cleaning',ja:'クリーニング',en:'Cleaning',ready:true},
      {slug:'5-comp',ja:'コンプ',en:'Comp',ready:true},
      {slug:'6-space-eq',ja:'棲み分け',en:'Make room',ready:true},
      {slug:'7-reverb',ja:'リバーブ',en:'Reverb',ready:true},
      {slug:'8-delay',ja:'ディレイ',en:'Delay',ready:true},
      {slug:'9-color',ja:'色付け',en:'Color',ready:true},
      {slug:'10-bus',ja:'バス処理',en:'Bus',ready:true}
    ]
  },
  // Mastering: finishing the 2-mix for streaming. Basic = working order, Intermediate = parameters and precision, Advanced = inside.
  mbasic:{
    root:'/sn/mastering/basic/',
    title:{ja:'配信向けに仕上げる',en:'Finish a mix for streaming'},
    label:{ja:'マスタリング 初級',en:'Mastering · Basic'},
    items:[
      {slug:'0-prep',ja:'準備',en:'Prepare',ready:true},
      {slug:'1-measure',ja:'測る',en:'Measure',ready:true},
      {slug:'2-target',ja:'配信の基準',en:'Targets',ready:true},
      {slug:'3-eq',ja:'ヨコ：EQ',en:'Spectrum: EQ',ready:true},
      {slug:'4-comp',ja:'タテ：コンプ',en:'Dynamics: comp',ready:true},
      {slug:'5-stereo',ja:'立体：幅と低域',en:'Space: width',ready:true},
      {slug:'6-limiter',ja:'リミッター',en:'Limiter',ready:true},
      {slug:'7-match',ja:'音量をそろえて比較',en:'Level-matched A/B',ready:true},
      {slug:'8-export',ja:'書き出し',en:'Export',ready:true}
    ]
  },
  mint:{
    root:'/sn/mastering/intermediate/',start:1,seq:false,
    title:{ja:'仕上げの精度を上げる',en:'Sharpen your finishing'},
    label:{ja:'マスタリング 中級',en:'Mastering · Intermediate'},
    items:[
      {slug:'1-measure',ja:'測定を読む',en:'Reading meters',ready:true},
      {slug:'2-services',ja:'配信サービス別',en:'By service',ready:true},
      {slug:'3-eq',ja:'マスタリングEQ',en:'Mastering EQ',ready:true},
      {slug:'4-deess-mb',ja:'ディエッサー・マルチバンド',en:'De-esser & multiband',ready:true},
      {slug:'5-comp',ja:'マスターコンプ',en:'Master comp',ready:true},
      {slug:'6-ms',ja:'M/Sの使い方',en:'Using M/S',ready:true},
      {slug:'7-width',ja:'ステレオ幅の技術',en:'Width techniques',ready:true},
      {slug:'8-low-mono',ja:'低域モノ・位相',en:'Low mono & phase',ready:true},
      {slug:'9-limiter',ja:'リミッター設定',en:'Limiter settings',ready:true},
      {slug:'10-dynamics',ja:'ダイナミクスと音量',en:'Dynamics & level',ready:true},
      {slug:'11-codec',ja:'コーデック後の確認',en:'After the codec',ready:true},
      {slug:'12-export',ja:'書き出しと納品',en:'Export & delivery',ready:true}
    ]
  },
  madv:{
    root:'/sn/mastering/advanced/',start:1,seq:false,
    title:{ja:'仕上げの中身を見る',en:'Look inside mastering'},
    label:{ja:'マスタリング 上級',en:'Mastering · Advanced'},
    items:[
      {slug:'1-lufs',ja:'LUFSの計り方',en:'How LUFS is measured',ready:true},
      {slug:'2-truepeak',ja:'トゥルーピークの検出',en:'True-peak detection',ready:true},
      {slug:'3-limiter',ja:'リミッターの仕組み',en:'Inside a limiter',ready:true},
      {slug:'4-clipper',ja:'クリッパー',en:'Clippers',ready:true},
      {slug:'5-linear-eq',ja:'リニアフェイズEQ',en:'Linear-phase EQ',ready:true},
      {slug:'6-ms-inside',ja:'M/Sの計算と中身',en:'The maths inside M/S',ready:true},
      {slug:'7-widener',ja:'ワイドナーの仕組み',en:'Inside wideners',ready:true},
      {slug:'8-dither',ja:'ディザとノイズシェーピング',en:'Dither and noise shaping',ready:true},
      {slug:'9-codec',ja:'コーデックとピーク',en:'Codecs and peaks',ready:true},
      {slug:'10-src',ja:'サンプルレート変換',en:'Sample-rate conversion',ready:true},
      {slug:'11-normalization',ja:'ノーマライズの計算',en:'How normalization is calculated',ready:true}
    ]
  },
  // Intermediate: each note raises the precision of what the basic course did, plus parameter details and tips. Any order.
  intermediate:{
    root:'/sn/intermediate/',start:1,seq:false,
    title:{ja:'初級の精度を上げる',en:'Sharpen what you learned'},
    label:{ja:'中級コース',en:'Intermediate course'},
    items:[
      {slug:'1-eq',ja:'EQ',en:'EQ',ready:true},
      {slug:'2-resonance',ja:'レゾナンス',en:'Resonance',ready:true},
      {slug:'3-comp',ja:'コンプ',en:'Comp',ready:true},
      {slug:'4-sat',ja:'サチュ',en:'Saturation',ready:true},
      {slug:'5-delay',ja:'ディレイ',en:'Delay',ready:true},
      {slug:'6-reverb',ja:'リバーブ',en:'Reverb',ready:true},
      {slug:'7-delay-reverb',ja:'ディレイ×リバーブ',en:'Delay × reverb',ready:true},
      {slug:'8-stereo-phase',ja:'ステレオと位相',en:'Stereo & phase',ready:true},
      {slug:'9-modulation',ja:'モジュレーション',en:'Modulation',ready:true},
      {slug:'10-meters',ja:'メーター',en:'Meters',ready:true}
    ]
  },
  // Advanced: what happens inside. Any order.
  advanced:{
    root:'/sn/advanced/',start:1,seq:false,
    title:{ja:'中の仕組みを見る',en:'Look inside'},
    label:{ja:'上級コース',en:'Advanced course'},
    items:[
      {slug:'1-eq',ja:'EQの仕組み',en:'Inside EQ',ready:true},
      {slug:'2-phase',ja:'位相とオールパス',en:'Phase & all-pass',ready:true},
      {slug:'3-ms',ja:'M/S処理',en:'M/S',ready:true},
      {slug:'4-comp',ja:'コンプの仕組み',en:'Inside comp',ready:true},
      {slug:'5-sidechain',ja:'サイドチェーン',en:'Sidechain',ready:true},
      {slug:'6-multiband',ja:'マルチバンド',en:'Multiband',ready:true},
      {slug:'7-transient',ja:'トランジェント',en:'Transient',ready:true},
      {slug:'8-sat',ja:'サチュの仕組み',en:'Inside sat',ready:true},
      {slug:'9-aliasing',ja:'エイリアシング',en:'Aliasing',ready:true},
      {slug:'11-delay',ja:'ディレイの仕組み',en:'Inside delay',ready:true},
      {slug:'12-reverb',ja:'リバーブの仕組み',en:'Inside reverb',ready:true},
      {slug:'13-room',ja:'ルームモード',en:'Room modes',ready:true}
    ]
  }
};
// The EQ each track carries from earlier steps, so later notes start where the learner left off.
self.SN_CHAIN={
  // Mastering notes start from the finished mix: each track's EQ and the lead / drum compressors from the basic course.
  base(){return {tracks:SN_CHAIN.eq(6),mix:SN_CHAIN.mix(10),strips:{lead:{comp:{on:true,thr:-18,ratio:3,att:10,rel:150,knee:6,makeup:3}},drums:{comp:{on:true,thr:-18,ratio:4,att:30,rel:150,knee:6,makeup:0}}}};},
  eq(upto,extra){
    const L=(f,s,n)=>({type:'lc',f,slope:s||12,label:[`ローカット（${n}）`,`Low cut (${n})`]}),B=(f,g,q,n)=>({type:'bell',f,g,q,label:[`ベル（${n}）`,`Bell (${n})`]});
    const t={drums:[],hats:[],bass:[],keys:[],lead:[]};
    if(upto>=2){t.lead.push(L(100,12,2));t.keys.push(L(120,18,2));t.hats.push(L(250,18,2));t.bass.push(L(30,12,2));}
    if(upto>=4){t.keys.push(B(250,-2,1.2,4));t.lead.push(B(3500,-3,3,4));}
    if(upto>=6){t.keys.push(B(2500,-3,1.4,6));t.lead.push(B(2500,2,1,6));t.bass.push(B(60,-3,2,6));}
    for(const k in (extra||{}))t[k]=t[k].concat(extra[k]);
    return t;
  },
  // the mixer each note starts from: buses from 0, faders and pans from 3
  mix(upto){
    const m={route:{drums:'drbus',hats:'drbus',bass:'inbus',keys:'inbus'},vol:{},pan:{},trim:{}};
    if(upto>=3){m.vol={drums:-3,hats:-5,bass:-7,keys:-9,lead:-3};m.pan={keys:-0.35,hats:0.25};}
    return m;
  }
};

// ===== Flat Instrument theme (html.flat): the panels are written with paper colours; remap them to the plugin palette at the DOM boundary. =====
(function(){
if(!document.documentElement.classList.contains('flat'))return;
const M={'#a5472a':'#ff6b5e','#a5472b':'#ffb84d','#776d60':'#a3b1c2','#aea493':'#a3b1c2','#8a7f70':'#6b7a8d','#8a8073':'#6b7a8d','#6f6658':'#6b7a8d','#9c9282':'#6b7a8d','#b7ab97':'#4b5a6e','#bcae8f':'#4b5a6e',
 '#efe7d6':'#1c242e','#ebe2cf':'#1c242e','#eee7d8':'#1c242e','#e7dfcf':'#1c242e','#e5dbc8':'#1c242e','#e2d8c4':'#1c242e','#e2d9c6':'#1c242e','#e9e2d2':'#1c242e','#ece4d3':'#1c242e','#f1ebdd':'#1c242e',
 '#c4ad82':'#2b3542','#d2c6af':'#2b3542','#c9bda6':'#2b3542','#c2b8a6':'#2b3542','#cfc4b0':'#2b3542','#efe8d8':'#222a35','#fbf8f0':'#151a21','#ffffff':'#151a21','#fff':'#0e1115',
 '#2c4a6e':'#5b9dff','#2f5d8a':'#5b9dff','#3d5a80':'#5b9dff','#5d7a4a':'#6fe0a0','#3c7a3c':'#6fe0a0','#b0741c':'#ffb84d','#8a5a2b':'#c98a4b','#f0b35a':'#ffb84d','#f2c94c':'#ffb84d','#b8922c':'#ffb84d','#f3dcc9':'#3a2326','#6b8a3a':'#6fe0a0','#b9ad98':'#4b5a6e'};
self.SN_FLATMAP=s=>typeof s!=='string'||s.indexOf('#')<0?s:s.replace(/#aea493" opacity="\.35"/g,'#a3b1c2" opacity=".14"').replace(/rgba\(44,74,110,\.35\)/g,'rgba(139,233,255,.3)').replace(/fill="#2b2722" opacity="\.35"/g,'fill="#a3b1c2" opacity=".3"').replace(/stroke="#2b2722"/g,'stroke="#8be9ff"').replace(/#[0-9a-fA-F]{3,6}\b/g,m=>{m=m.toLowerCase();return M[m]||(m==='#2b2722'?'#e8eaed':m);});
const map=self.SN_FLATMAP,d=Object.getOwnPropertyDescriptor(Element.prototype,'innerHTML');
Object.defineProperty(Element.prototype,'innerHTML',{get:d.get,set(v){d.set.call(this,map(v));},configurable:true});
for(const k of ['fillStyle','strokeStyle']){const g=Object.getOwnPropertyDescriptor(CanvasRenderingContext2D.prototype,k);Object.defineProperty(CanvasRenderingContext2D.prototype,k,{get:g.get,set(v){g.set.call(this,typeof v==='string'?map(v):v);},configurable:true});}
const sa=Element.prototype.setAttribute;Element.prototype.setAttribute=function(n,v){return sa.call(this,n,(n==='fill'||n==='stroke'||n==='style')&&typeof v==='string'?map(v):v);};
// arc knob (no body), as in the plugins: track, value arc (.face, turns amber when hot), pointer. size = viewBox (52, or 40 for the mixer)
self.SN_KNOB=(r,vb)=>{const c=(vb||52)/2,R=(vb||52)*22/52,a0=-225*Math.PI/180,a=(-225+270*r)*Math.PI/180,e=Math.PI*0.75,l=(a-a0)>Math.PI?1:0,P=t=>`${(c+R*Math.cos(t)).toFixed(2)} ${(c+R*Math.sin(t)).toFixed(2)}`,k=c/26;
 return `<svg viewBox="0 0 ${vb||52} ${vb||52}" tabindex="0" role="slider"><path d="M${P(a0)} A${R} ${R} 0 1 1 ${P(e)}" fill="none" stroke="#3b485a" stroke-width="${4*k}"/><path class="face" d="M${P(a0)} A${R} ${R} 0 ${l} 1 ${P(a)}" fill="none" stroke="#e8eaed" stroke-width="${4*k}"/><line x1="${c+6*k*Math.cos(a)}" y1="${c+6*k*Math.sin(a)}" x2="${c+15*k*Math.cos(a)}" y2="${c+15*k*Math.sin(a)}" stroke="#e8eaed" stroke-width="${2.4*k}"/></svg>`;};
})();
