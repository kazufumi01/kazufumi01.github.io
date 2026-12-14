// Study Note — course maps. `ready:false` = not built yet (shown, not linked).
self.SN_COURSE={
  basic:{
    root:'/sn/basic/',
    title:{ja:'簡易MIXを1曲通す',en:'Mix one song, start to finish'},
    label:{ja:'初級コース',en:'Basic course'},
    items:[
      {slug:'0-tracks',ja:'トラック整理',en:'Tidy tracks',ready:false},
      {slug:'1-gain',ja:'ゲイン',en:'Gain',ready:false},
      {slug:'2-prep',ja:'下ごしらえ',en:'Prep clean',ready:true},
      {slug:'3-balance',ja:'バランス',en:'Balance',ready:false},
      {slug:'4-cleaning',ja:'クリーニング',en:'Cleaning',ready:true},
      {slug:'5-comp',ja:'コンプ',en:'Comp',ready:true},
      {slug:'6-space-eq',ja:'棲み分け',en:'Make room',ready:true},
      {slug:'7-reverb',ja:'リバーブ',en:'Reverb',ready:false},
      {slug:'8-delay',ja:'ディレイ',en:'Delay',ready:false},
      {slug:'9-color',ja:'色付け',en:'Color',ready:true},
      {slug:'10-bus',ja:'バス処理',en:'Bus',ready:false}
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
  }
};
