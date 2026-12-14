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
      {slug:'10-mastering',ja:'マスタリング',en:'Mastering',ready:true}
    ]
  },
  // Advanced: what happens inside. Any order.
  advanced:{
    root:'/sn/advanced/',start:1,seq:false,
    title:{ja:'中の仕組みを見る',en:'Look inside'},
    label:{ja:'上級コース',en:'Advanced course'},
    items:[
      {slug:'1-eq',ja:'EQの仕組み',en:'Inside EQ',ready:false},
      {slug:'2-phase',ja:'位相とオールパス',en:'Phase & all-pass',ready:false},
      {slug:'3-ms',ja:'M/S処理',en:'M/S',ready:false},
      {slug:'4-comp',ja:'コンプの仕組み',en:'Inside comp',ready:false},
      {slug:'5-sidechain',ja:'サイドチェーン',en:'Sidechain',ready:false},
      {slug:'6-multiband',ja:'マルチバンド',en:'Multiband',ready:false},
      {slug:'7-transient',ja:'トランジェント',en:'Transient',ready:false},
      {slug:'8-sat',ja:'サチュの仕組み',en:'Inside sat',ready:false},
      {slug:'9-aliasing',ja:'エイリアシング',en:'Aliasing',ready:false},
      {slug:'10-limiter',ja:'リミッター・クリッパー',en:'Limiter & clipper',ready:true},
      {slug:'11-delay',ja:'ディレイの仕組み',en:'Inside delay',ready:false},
      {slug:'12-reverb',ja:'リバーブの仕組み',en:'Inside reverb',ready:false},
      {slug:'13-room',ja:'ルームモード',en:'Room modes',ready:false},
      {slug:'14-dither',ja:'ディザ',en:'Dither',ready:false}
    ]
  }
};
// The EQ each track carries from earlier steps, so later notes start where the learner left off.
self.SN_CHAIN={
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
