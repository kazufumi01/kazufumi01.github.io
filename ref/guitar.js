/* 資料32 ギターの伴奏とリフ：簡易ギター音（Karplus-Strong方式）と各デモ。
   音量の基準：平均RMS −18 dBFS まで、ピーク −6 dBFS まで（厳しいほうに合わせる）。
   どのデモも、先に波形を計算して音量を測り、基準に収まるよう縮めてから鳴らす。 */
(function(){
'use strict';
var RMS_T=Math.pow(10,-18/20),PK_T=Math.pow(10,-6/20);
var OPEN=[40,45,50,55,59,64];                 /* 6弦→1弦の開放弦（MIDIノート。中央のド＝60） */
var NOTE=['C','C#','D','D#','E','F','F#','G','G#','A','A#','B'];
function hz(m){return 440*Math.pow(2,(m-69)/12)}
function $(i){return document.getElementById(i)}
function fmt(m){return NOTE[m%12]+(Math.floor(m/12)-1)}

/* 運指表：6弦→1弦。null＝弾かない。alt＝交互ベース用の音 [弦,フレット] */
var CH={
 C:{f:[null,3,2,0,1,0],alt:[4,2]},
 G:{f:[3,2,0,0,0,3],alt:[4,0]},
 D:{f:[null,null,0,2,3,2],alt:[5,0]},
 Em:{f:[0,2,2,0,0,0],alt:[5,2]},
 Am:{f:[null,0,2,2,1,0],alt:[4,2]},
 F:{f:[1,3,3,2,1,1],alt:[5,3],barre:1},
 E:{f:[0,2,2,1,0,0],alt:[5,2]}
};
var PW={C:[null,3,5,5,null,null],G:[3,5,5,null,null,null],D:[null,5,7,7,null,null],Em:[0,2,2,null,null,null],Am:[null,0,2,2,null,null],F:[1,3,3,null,null,null],E:[0,2,2,null,null,null]};

/* ---------- 発音：弦をはじいた音を計算で作る ---------- */
function rng(seed){var s=seed>>>0||1;return function(){s=(s*1664525+1013904223)>>>0;return s/4294967296}}
function pluck(out,L,sr,t,m,vel,pm,rnd,wrap,end){
 var f=hz(m),N=Math.max(2,Math.round(sr/f)),buf=new Float32Array(N),i,prev=0,
  tau=pm?0.10:1.3,g=Math.exp(-N/(sr*tau)),dur=pm?0.45:2.4,n=Math.floor(sr*dur),s0=Math.floor(t*sr),idx=0,k,y,j,fl=Math.floor(sr*0.025);
 if(end!==undefined)n=Math.min(n,Math.max(fl,Math.floor((end-t)*sr)));
 vel*=0.9+0.2*rnd();
 for(i=0;i<N;i++){var w=rnd()*2-1;prev=prev*0.55+w*0.45;buf[i]=prev}
 for(k=0;k<n;k++){
  y=buf[idx];j=s0+k;
  var o2=y*vel;if(k>n-fl)o2*=(n-k)/fl;
  if(wrap)out[j%L]+=o2;else if(j<L)out[j]+=o2;
  buf[idx]=0.5*(y+buf[(idx+1)%N])*g;idx=(idx+1)%N;
 }
}
function peakRms(d){var pk=0,s=0,i;for(i=0;i<d.length;i++){var a=Math.abs(d[i]);if(a>pk)pk=a;s+=d[i]*d[i]}return {pk:pk,rms:Math.sqrt(s/d.length)}}
/* 同じ弦の次の音、または小節の終わりで、前の音を止める（コードの響きが重ならないように） */
function choke(ev){
 var i,j,e,nx;
 for(i=0;i<ev.length;i++){
  e=ev[i];nx=e.b!==undefined?e.b+0.04:Infinity;
  for(j=0;j<ev.length;j++)if(ev[j].s===e.s&&ev[j].t>e.t+0.003&&ev[j].t<nx)nx=ev[j].t+0.01;
  if(nx<Infinity)e.end=nx;
 }
}
function tag(ev,from,bend){for(var i=from;i<ev.length;i++)ev[i].b=bend}
/* ev:[{t,m,v,pm}] → 音量調整済みの波形。drive>0 なら歪ませる */
function render(ev,len,sr,o){
 o=o||{};var L=Math.floor(len*sr),out=new Float32Array(L),rnd=rng(12345),i;
 choke(ev);
 ev.forEach(function(e){pluck(out,L,sr,e.t,e.m,e.v,e.pm,rnd,o.wrap,e.end)});
 var dr=o.drive===undefined?3:o.drive;
 if(dr){
  var p=peakRms(out).pk||1,y=0,a=dr>=10?0.35:0.5;
  for(i=0;i<L;i++){var x=Math.tanh(dr*out[i]/p);y+=a*(x-y);out[i]=y}
 }
 var st=peakRms(out),rt=o.rmsDb!==undefined?Math.pow(10,o.rmsDb/20):RMS_T,sc=st.rms?Math.min(rt/st.rms,PK_T/st.pk):0;
 for(i=0;i<L;i++)out[i]*=sc;
 return out;
}
function stats(d){var s=peakRms(d);return {peakDb:20*Math.log10(s.pk),rmsDb:20*Math.log10(s.rms)}}

/* ---------- 再生 ---------- */
var cx=null,cur=null,curBtn=null;
function C(){if(!cx){var A=window.AudioContext||window.webkitAudioContext;cx=new A()}if(cx.state==='suspended')cx.resume();return cx}
function stopCur(){
 if(cur){try{cur.onended=null;cur.stop()}catch(e){}cur=null}
 if(curBtn){curBtn.setAttribute('aria-pressed','false');if(curBtn.dataset.label)curBtn.textContent=curBtn.dataset.label;curBtn=null}
}
function playBuf(data,loop,btn){
 var c=C(),b=c.createBuffer(1,data.length,c.sampleRate);
 stopCur();b.getChannelData(0).set(data);
 var s=c.createBufferSource();s.buffer=b;s.loop=!!loop;s.connect(c.destination);
 s.onended=function(){if(cur===s)stopCur()};
 s.start();cur=s;
 if(btn){curBtn=btn;btn.setAttribute('aria-pressed','true');if(btn.dataset.label)btn.textContent='■ 停止'}
}
function sr(){return C().sampleRate}

/* ---------- 和音・ストローク・アルペジオのイベント ---------- */
function strum(ev,t,fr,dir,vel,pm){
 var idx=[],i,list;
 for(i=0;i<6;i++)if(fr[i]!=null)idx.push(i);
 list=dir==='D'?idx:idx.slice(-Math.min(4,idx.length)).reverse();
 var gap=dir==='D'?0.012:0.008;
 list.forEach(function(si,k){ev.push({t:t+k*gap,m:OPEN[si]+fr[si],v:vel,pm:pm,s:si})});
}
function one(ev,t,s,f,vel,pm){ev.push({t:t,m:OPEN[6-s]+f,v:vel,pm:pm,s:6-s})}
var STRUM={
 q:{name:'4分ダウン',p:['D','.','D','.','D','.','D','.']},
 e:{name:'8分ダウン・アップ',p:['D','u','d','u','D','u','d','u']},
 pop:{name:'定番（ダウン・ダウン・アップ・アップ・ダウン・アップ）',p:['D','.','d','U','.','U','D','U']},
 pmh:{name:'パームミュート＋開放ヒット（ロックの刻み）',p:['P','P','P','D','P','P','P','D']},
 pm:{name:'パームミュートの8分',p:['D','d','D','d','D','d','D','d'],pm:1},
 rock:{name:'開放で響かせる8分',p:['D','.','d','d','D','.','d','D']},
 a1:{name:'分散和音（8分）',arp:1,p:['b','3','2','1','2','3','2','1']},
 a2:{name:'親指ベース風（交互ベース）',arp:1,p:['b','c','a','c','b','c','a','c']}
};
var PROG={
 c:{name:'C調　C → Am → F → G',ch:['C','Am','F','G'],rn:'I–vi–IV–V'},
 g:{name:'G調　G → Em → C → D',ch:['G','Em','C','D'],rn:'I–vi–IV–V'},
 am:{name:'Am　Am → F → C → G',ch:['Am','F','C','G'],rn:'C調で見ると vi–IV–I–V'},
 em:{name:'Em　Em → C → G → D',ch:['Em','C','G','D'],rn:'G調で見ると vi–IV–I–V'}
};
function songEv(cfg){
 var beat=60/cfg.bpm,bar=4*beat,half=beat/2,sw=cfg.shuffle?(0.66-0.5)*beat:0,P=STRUM[cfg.pat],ev=[];
 PROG[cfg.prog].ch.forEach(function(name,b){
  var d=CH[name],fr=(cfg.power&&!P.arp)?PW[name]:d.f,n0=ev.length;
  P.p.forEach(function(tok,s){
   var t=b*bar+s*half+((s&1)?sw:0),i,low=-1;
   if(tok==='.')return;
   if(!P.arp){
    var dir=(tok==='D'||tok==='d'||tok==='P')?'D':'U',vel=(tok==='D'||tok==='U')?1:(tok==='P'?0.85:0.7);
    if(dir==='U')vel*=0.75;
    strum(ev,t,fr,dir,vel,!!P.pm||tok==='P');return;
   }
   for(i=0;i<6;i++)if(d.f[i]!=null){low=i;break}
   if(tok==='b')ev.push({t:t,m:OPEN[low]+d.f[low],v:1,pm:false,s:low});
   else if(tok==='a')one(ev,t,d.alt[0],d.alt[1],0.85,false);
   else if(tok==='c'){[3,2,1].forEach(function(n,k){one(ev,t+k*0.008,n,d.f[6-n],0.7,false)})}
   else one(ev,t,+tok,d.f[6-(+tok)],0.8,false);
  });
  tag(ev,n0,(b+1)*bar);
 });
 return {ev:ev,len:4*bar};
}

/* ---------- 自作リフ（[ステップ,弦,フレット,PM]。ステップ0〜7＝1小節の8分音符） ---------- */
function pc(st,s,f,pm){var a=[[st,s,f,pm],[st,s-1,f+2,pm]];if(s>=3)a.push([st,s-2,f+2,pm]);return a}
function cat(){return Array.prototype.concat.apply([],arguments)}
function chugs(root,pms,opens){var o=[];pms.forEach(function(k){o=o.concat(pc(k,root[0],root[1],1))});opens.forEach(function(k){o=o.concat(pc(k,root[0],root[1],0))});return o}
var RIFF={
 chord:{name:'①コード追従型（根音で刻む）',bpm:108,bars:[
  {c:'Em',n:chugs([6,0],[0,1,4,5],[3,7])},
  {c:'C',n:chugs([5,3],[0,1,4,5],[3,7])},
  {c:'G',n:chugs([6,3],[0,1,4,5],[3,7])},
  {c:'D',n:chugs([5,5],[0,1,4,5],[3,7])}]},
 pedal:{name:'②ルート固定型（低いEのペダル）',bpm:104,bars:[
  {c:'Em',n:cat([[0,6,0,1],[1,6,0,1],[3,6,0,1],[4,6,0,1],[5,6,0,1],[7,6,0,1]],pc(2,6,0,0),pc(6,6,0,0))},
  {c:'C',n:cat([[0,6,0,1],[1,6,0,1],[3,6,0,1],[4,6,0,1],[5,6,0,1],[7,6,0,1]],pc(2,5,3,0),pc(6,5,3,0))},
  {c:'D',n:cat([[0,6,0,1],[1,6,0,1],[3,6,0,1],[4,6,0,1],[5,6,0,1],[7,6,0,1]],pc(2,5,5,0),pc(6,5,5,0))},
  {c:'Em',n:cat([[0,6,0,1],[1,6,0,1],[3,6,0,1],[4,6,0,1],[5,6,0,1],[7,6,0,1]],pc(2,6,0,0),pc(6,6,0,0))}]},
 line:{name:'③ライン型（根音が下りる）',bpm:96,bars:[
  {c:'Am',n:chugs([5,0],[0,2,3,6,7],[4])},
  {c:'G',n:chugs([6,3],[0,2,3,6,7],[4])},
  {c:'F',n:chugs([6,1],[0,2,3,6,7],[4])},
  {c:'E',n:chugs([6,0],[0,2,3,6,7],[4])}]}
};
function riffEv(key,bpm,layer){
 var R=RIFF[key],beat=60/bpm,bar=4*beat,half=beat/2,ev=[];
 R.bars.forEach(function(b,i){
  var n0=ev.length;
  b.n.forEach(function(n){one(ev,i*bar+n[0]*half,n[1],n[2],n[3]?0.9:1,!!n[3])});
  if(layer)strum(ev,i*bar,CH[b.c].f,'D',0.55,false);
  tag(ev,n0,(i+1)*bar);
 });
 return {ev:ev,len:4*bar};
}
function tabHtml(key){
 var R=RIFF[key],names=['e','B','G','D','A','E'],out='',g,b,s,st;
 function pad(txt,w){while(txt.length<w)txt+=' ';return txt}
 for(g=0;g<R.bars.length;g+=2){
  var head='  ',pmL='  ',bt='  ',lines=names.map(function(n){return n+'|'});
  for(b=g;b<g+2;b++){
   var bar=R.bars[b],h='';
   head+=pad(bar.c,25);
   var pm='',bc='';
   for(st=0;st<8;st++){
    var hit=bar.n.filter(function(n){return n[0]===st&&n[3]})[0];
    pm+=hit?'PM ':'   ';
    bc+=(st%2===0)?' '+(st/2+1)+' ':' & ';
   }
   pmL+=pad(pm,25);bt+=pad(bc,25);
   for(s=1;s<=6;s++){
    var cells='';
    for(st=0;st<8;st++){
     var nn=bar.n.filter(function(n){return n[0]===st&&n[1]===s})[0],c='---';
     if(nn){var fs=String(nn[2]);c=fs.length===1?'-'+fs+'-':'-'+fs}
     cells+=c;
    }
    lines[s-1]+=cells+'|';
   }
  }
  out+=head+'\n'+pmL+'\n'+lines.join('\n')+'\n'+bt+'\n\n';
 }
 return out.replace(/\n+$/,'');
}

/* ---------- 図：コードフォーム ---------- */
function chordSvg(name){
 var d=CH[name],x0=16,dx=13,y0=30,dy=17,i,s='<svg viewBox="0 0 106 124" width="106" height="124" role="img" aria-label="'+name+'のコードフォーム">';
 s+='<text x="53" y="13" text-anchor="middle" font-size="15" font-weight="700" fill="#2a241d">'+name+'</text>';
 for(i=0;i<6;i++)s+='<line x1="'+(x0+i*dx)+'" y1="'+y0+'" x2="'+(x0+i*dx)+'" y2="'+(y0+5*dy)+'" stroke="#6f6455" stroke-width="1"/>';
 for(i=0;i<=5;i++)s+='<line x1="'+x0+'" y1="'+(y0+i*dy)+'" x2="'+(x0+5*dx)+'" y2="'+(y0+i*dy)+'" stroke="'+(i===0?'#2a241d':'#c9b994')+'" stroke-width="'+(i===0?3:1)+'"/>';
 if(d.barre)s+='<rect x="'+(x0-4)+'" y="'+(y0+dy*0.5-5)+'" width="'+(5*dx+8)+'" height="10" rx="5" fill="#2c4a6e"/>';
 d.f.forEach(function(f,k){
  var x=x0+k*dx;
  if(f===null)s+='<text x="'+x+'" y="'+(y0-6)+'" text-anchor="middle" font-size="11" fill="#9b3f24">×</text>';
  else if(f===0)s+='<circle cx="'+x+'" cy="'+(y0-9)+'" r="3.3" fill="none" stroke="#2a241d" stroke-width="1.2"/>';
  else if(!(d.barre&&f===1))s+='<circle cx="'+x+'" cy="'+(y0+(f-0.5)*dy)+'" r="5.2" fill="#2c4a6e"/>';
 });
 s+='<text x="53" y="'+(y0+5*dy+14)+'" text-anchor="middle" font-size="10" fill="#6f6455">'+d.f.map(function(f){return f===null?'x':f}).join(' ')+'</text></svg>';
 return s;
}
function chordEv(name,power){var ev=[];strum(ev,0,power?PW[name]:CH[name].f,'D',1,false);return ev}
function setupChords(){
 var box=$('chords');if(!box)return;
 ['C','G','D','Em','Am','F'].forEach(function(n){
  var b=document.createElement('button');b.type='button';b.className='cb';b.innerHTML=chordSvg(n)+'<span>▶ '+n+'</span>';
  b.setAttribute('aria-label',n+'を鳴らす');
  b.addEventListener('click',function(){playBuf(render(chordEv(n),2.6,sr()),false,null)});
  box.appendChild(b);
 });
}

/* ---------- 図：マイナー・ペンタトニック（Eの開放ポジション） ---------- */
var PENTA=[[6,0],[6,3],[5,0],[5,2],[4,0],[4,2],[3,0],[3,2],[2,0],[2,3],[1,0],[1,3]];
function setupPenta(){
 var f=$('pentafig');if(!f)return;
 var W=560,H=230,nut=70,fw=100,top=30,ds=30,s='<svg viewBox="0 0 '+W+' '+H+'" role="img" aria-label="Eマイナーペンタトニックの開放ポジション">',i;
 for(i=0;i<6;i++)s+='<line x1="'+(nut-34)+'" y1="'+(top+i*ds)+'" x2="'+(nut+4*fw)+'" y2="'+(top+i*ds)+'" stroke="#6f6455" stroke-width="'+(1+i*0.25)+'"/>';
 for(i=0;i<=4;i++)s+='<line x1="'+(nut+i*fw)+'" y1="'+top+'" x2="'+(nut+i*fw)+'" y2="'+(top+5*ds)+'" stroke="'+(i===0?'#2a241d':'#c9b994')+'" stroke-width="'+(i===0?4:1)+'"/>';
 for(i=1;i<=4;i++)s+='<text x="'+(nut+(i-0.5)*fw)+'" y="'+(top+5*ds+24)+'" text-anchor="middle" font-size="12" fill="#6f6455">'+i+'</text>';
 var names=['1弦 e','2弦 B','3弦 G','4弦 D','5弦 A','6弦 E'];
 for(i=0;i<6;i++)s+='<text x="4" y="'+(top+i*ds+4)+'" font-size="11" fill="#6f6455">'+names[i]+'</text>';
 PENTA.forEach(function(p){
  var y=top+(p[0]-1)*ds,x=p[1]===0?nut-18:nut+(p[1]-0.5)*fw,root=(OPEN[6-p[0]]+p[1])%12===4;
  s+='<circle cx="'+x+'" cy="'+y+'" r="10" fill="'+(root?'#9b3f24':'#2c4a6e')+'"/>';
  s+='<text x="'+x+'" y="'+(y+4)+'" text-anchor="middle" font-size="11" font-weight="700" fill="#f6f0e1">'+NOTE[(OPEN[6-p[0]]+p[1])%12].replace('#','♯')+'</text>';
 });
 f.insertAdjacentHTML('afterbegin',s+'</svg>');
 $('scalego').addEventListener('click',function(){
  if(curBtn===this){stopCur();return}
  var ev=[],bt=this;PENTA.slice().sort(function(a,b){return (OPEN[6-a[0]]+a[1])-(OPEN[6-b[0]]+b[1])}).forEach(function(p,k){one(ev,k*0.3,p[0],p[1],1,false)});
  playBuf(render(ev,12*0.3+2.2,sr()),false,bt);
 });
}

/* ---------- 伴奏プレーヤー ---------- */
var P={prog:'am',pat:'pmh',power:true,bpm:100,shuffle:false,playing:false};
var cache={};
function loopBuf(ev,len,o){return render(ev,len,sr(),{wrap:true,drive:o&&o.drive})}
function cfgKey(){return [P.prog,P.pat,P.power,P.bpm,P.shuffle].join('|')}
function playerInfo(){
 var p=STRUM[P.pat],s='',i;
 if(!p.arp){s=p.p.map(function(t){return {D:'↓',d:'↓',P:'m↓',U:'↑',u:'↑','.':'・'}[t]}).join(' ')}
 else s=p.p.map(function(t){return {b:'低',a:'交',c:'和','1':'1','2':'2','3':'3'}[t]}).join(' ');
 $('pnote').textContent=s;
 $('pcount').textContent='1 ＆ 2 ＆ 3 ＆ 4 ＆';
 $('prn').textContent=PROG[P.prog].rn+(P.bpm?'　／　BPM '+P.bpm:'');
 $('pvoicing').disabled=!!p.arp;
}
function startPlayer(btn){
 var key=cfgKey(),b=cache[key];
 if(!b){var s=songEv(P);b=cache[key]=loopBuf(s.ev,s.len)}
 playBuf(b,true,btn);P.playing=true;
}
function setupPlayer(){
 var g=$('pgo');if(!g)return;
 g.dataset.label='▶ 再生';
 function fill(sel,obj){var e=$(sel);Object.keys(obj).forEach(function(k){var o=document.createElement('option');o.value=k;o.textContent=obj[k].name;e.appendChild(o)})}
 fill('pprog',PROG);fill('ppat',STRUM);$('ppat').value=P.pat;$('pprog').value=P.prog;
 function upd(){playerInfo();if(cur&&curBtn===g)startPlayer(g)}
 $('pprog').addEventListener('change',function(){P.prog=this.value;upd()});
 $('ppat').addEventListener('change',function(){P.pat=this.value;upd()});
 $('pvoicing').addEventListener('change',function(){P.power=this.value==='power';upd()});
 $('pbpm').addEventListener('input',function(){P.bpm=+this.value;$('pbpmo').textContent=P.bpm;playerInfo()});
 $('pbpm').addEventListener('change',function(){upd()});
 $('pshuf').addEventListener('change',function(){P.shuffle=this.checked;upd()});
 g.addEventListener('click',function(){if(cur&&curBtn===g){stopCur();return}startPlayer(g)});
 playerInfo();
}

/* ---------- パワーコードと歪み ---------- */
function setupPower(){
 var box=$('pwbtn');if(!box)return;
 var E5=[0,2,2,null,null,null],EM=CH.E.f,defs=[
  ['E5（022）クリーン',E5,1.2],['E（022100）クリーン',EM,1.2],['E5（022）歪み',E5,14],['E（022100）歪み',EM,14]];
 defs.forEach(function(d){
  var b=document.createElement('button');b.type='button';b.textContent='▶ '+d[0];b.dataset.label=b.textContent;
  b.addEventListener('click',function(){
   if(curBtn===b){stopCur();return}
   var ev=[],k;
   for(k=0;k<2;k++)strum(ev,k*1.4,d[1],'D',1,false);
   playBuf(render(ev,3.4,sr(),{drive:d[2],rmsDb:-25}),false,b);
  });
  box.appendChild(b);
 });
}

/* ---------- リフ・プレーヤー ---------- */
var RP={key:'chord',layer:false,bpm:108};
function riffInfo(){
 $('rtab').textContent=tabHtml(RP.key);
 var R=RIFF[RP.key];$('rbpmo').textContent=RP.bpm;
}
function startRiff(btn){
 var k='r|'+RP.key+'|'+RP.layer+'|'+RP.bpm;
 if(!cache[k]){var r=riffEv(RP.key,RP.bpm,RP.layer);cache[k]=loopBuf(r.ev,r.len)}
 playBuf(cache[k],true,btn);
}
function setupRiff(){
 var g=$('rgo');if(!g)return;
 g.dataset.label='▶ 再生';
 Object.keys(RIFF).forEach(function(k){var o=document.createElement('option');o.value=k;o.textContent=RIFF[k].name;$('rsel').appendChild(o)});
 function upd(){riffInfo();if(cur&&curBtn===g)startRiff(g)}
 $('rsel').addEventListener('change',function(){RP.key=this.value;RP.bpm=RIFF[RP.key].bpm;$('rbpm').value=RP.bpm;upd()});
 $('rlayer').addEventListener('change',function(){RP.layer=this.checked;upd()});
 $('rbpm').addEventListener('input',function(){RP.bpm=+this.value;$('rbpmo').textContent=RP.bpm});
 $('rbpm').addEventListener('change',function(){upd()});
 g.addEventListener('click',function(){if(cur&&curBtn===g){stopCur();return}startRiff(g)});
 riffInfo();
}

/* ---------- 音量確認用（画面には出さない） ---------- */
window.guitarLevelTest=function(){
 var out=[],r=44100;
 function add(n,d){var s=stats(d);out.push({n:n,peakDb:+s.peakDb.toFixed(2),rmsDb:+s.rmsDb.toFixed(2)})}
 Object.keys(PROG).forEach(function(p){Object.keys(STRUM).forEach(function(q){
  [false,true].forEach(function(pw){
   var s=songEv({prog:p,pat:q,power:pw,bpm:100,shuffle:true});add('play '+p+' '+q+(pw?' power':''),render(s.ev,s.len,r,{wrap:true}))})})});
 Object.keys(RIFF).forEach(function(k){[false,true].forEach(function(l){var s=riffEv(k,RIFF[k].bpm,l);add('riff '+k+(l?' +chords':''),render(s.ev,s.len,r,{wrap:true}))})});
 ['C','G','D','Em','Am','F'].forEach(function(n){add('chord '+n,render(chordEv(n),2.6,r))});
 [1.2,14].forEach(function(dr){[[0,2,2,null,null,null],CH.E.f].forEach(function(f,i){var ev=[];strum(ev,0,f,'D',1,false);strum(ev,1.4,f,'D',1,false);add('pw '+i+' drive'+dr,render(ev,3.4,r,{drive:dr,rmsDb:-25}))})});
 return out;
};

document.addEventListener('DOMContentLoaded',function(){
 setupChords();setupPenta();setupPlayer();setupPower();setupRiff();
});
})();
