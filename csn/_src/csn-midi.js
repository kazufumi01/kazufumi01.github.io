/* CSN 共通MIDI書出モジュール v0.1（試作・非公開）
 * 仕様 spec：
 *  { title:'Bouquet', bpm:92, ts:[4,4], key:{tonic:'E',minor:false}, ppq:480,
 *    markers:[{beat:0,text:'Chorus1'},...],            // 区間名（beat=四分音符単位）→ DAWのマーカー/テキスト
 *    parts:[{name:'Soprano', ch:0, program:52, drum:false, notes:[{midi,start,dur,vel}]}] }  // start/dur=四分音符単位
 * 出力（files(spec)）：
 *   <title>_ALL.mid   … Type1。1本目=テンポ・拍子・調・マーカー、以降パートごとに1トラック（トラック名=パート名）
 *   <title>_<n>_<part>.mid … パートごとのType0（テンポ等入り）。DAWの好きな音源トラックにそのまま貼れる
 * 方針：チャンネルはパートごとに別（ドラムのみch10）。名前はASCII（DAW間の文字化け対策）。日本語名は name_ja でファイル名にだけ使わない。
 * save(files,{say})：Claude画面内はZIP、通常はZIP（複数ファイルのため）を保存。
 */
(function(g){
const SF={C:0,G:1,D:2,A:3,E:4,B:5,'F#':6,'C#':7,F:-1,Bb:-2,Eb:-3,Ab:-4,Db:-5,Gb:-6,Cb:-7,
 Am:0,Em:1,Bm:2,'F#m':3,'C#m':4,'G#m':5,'D#m':6,'A#m':7,Dm:-1,Gm:-2,Cm:-3,Fm:-4,Bbm:-5,Ebm:-6,Abm:-7};
const be=(n,l)=>{const a=[];for(let i=l-1;i>=0;i--)a.push((n>>(8*i))&255);return a};
const vl=n=>{const a=[n&127];while(n>>=7)a.unshift((n&127)|128);return a};
const txt=s=>Array.from(new TextEncoder().encode(s));
const chunk=(id,d)=>[...txt(id),...be(d.length,4),...d];
const meta=(dt,type,data)=>[...vl(dt),255,type,...vl(data.length),...data];
const ascii=s=>String(s).replace(/[^\x20-\x7e]/g,'').trim()||'Part';
const safe=s=>ascii(s).replace(/[^A-Za-z0-9._-]+/g,'_');
function conductor(S,ppq){const d=[];d.push(...meta(0,3,txt(ascii(S.title))));
 const us=Math.round(6e7/S.bpm);d.push(...meta(0,0x51,be(us,3)));
 const [n,dn]=S.ts||[4,4];d.push(...meta(0,0x58,[n,Math.log2(dn),24,8]));
 if(S.key){const k=S.key.tonic+(S.key.minor?'m':''),sf=SF[k];if(sf!==undefined)d.push(...meta(0,0x59,[(sf+256)&255,S.key.minor?1:0]))}
 let t=0;(S.markers||[]).slice().sort((a,b)=>a.beat-b.beat).forEach(m=>{const tk=Math.round(m.beat*ppq);d.push(...meta(tk-t,6,txt(ascii(m.text))));t=tk});return{d,t}}
function partTrack(P,ch,ppq,withName){const ev=[];(P.notes||[]).forEach(n=>{const on=Math.round(n.start*ppq),off=Math.max(on+1,Math.round((n.start+n.dur)*ppq)),v=Math.max(1,Math.min(127,Math.round(n.vel||80)));ev.push([on,1,0x90|ch,n.midi,v],[off,0,0x80|ch,n.midi,0])});
 ev.sort((a,b)=>a[0]-b[0]||a[1]-b[1]);const d=[];if(withName)d.push(...meta(0,3,txt(ascii(P.name))));
 if(!P.drum&&P.program!=null)d.push(0,0xC0|ch,P.program&127);let t=0;ev.forEach(e=>{d.push(...vl(e[0]-t),e[2],e[3],e[4]);t=e[0]});return{d,t}}
function chans(S){let c=0;return S.parts.map(P=>{if(P.drum)return 9;if(P.ch!=null&&P.ch!==9)return P.ch&15;if(c===9)c++;return(c++)&15})}
const end=d=>[...d,0,255,47,0];
function build(S){const ppq=S.ppq||480,cs=chans(S),c=conductor(S,ppq),tr=[chunk('MTrk',end(c.d))];
 S.parts.forEach((P,i)=>tr.push(chunk('MTrk',end(partTrack(P,cs[i],ppq,true).d))));
 return new Uint8Array(chunk('MThd',[...be(1,2),...be(tr.length,2),...be(ppq,2)]).concat(...tr))}
function buildPart(S,i){const ppq=S.ppq||480,cs=chans(S),P=S.parts[i];
 // Type0：テンポ等とノートを1トラックに時刻順で統合（ここでは先頭にメタ、マーカーは時刻順マージ）
 const c=[];c.push(...meta(0,3,txt(ascii(S.title+' '+P.name))));c.push(...meta(0,0x51,be(Math.round(6e7/S.bpm),3)));
 const [n,dn]=S.ts||[4,4];c.push(...meta(0,0x58,[n,Math.log2(dn),24,8]));
 if(S.key){const k=S.key.tonic+(S.key.minor?'m':''),sf=SF[k];if(sf!==undefined)c.push(...meta(0,0x59,[(sf+256)&255,S.key.minor?1:0]))}
 const ev=[];(S.markers||[]).forEach(m=>ev.push({t:Math.round(m.beat*ppq),o:0,b:[255,6,...vl(ascii(m.text).length),...txt(ascii(m.text))]}));
 (P.notes||[]).forEach(x=>{const on=Math.round(x.start*ppq),off=Math.max(on+1,Math.round((x.start+x.dur)*ppq)),v=Math.max(1,Math.min(127,Math.round(x.vel||80)));ev.push({t:on,o:2,b:[0x90|cs[i],x.midi,v]},{t:off,o:1,b:[0x80|cs[i],x.midi,0]})});
 ev.sort((a,b)=>a.t-b.t||a.o-b.o);if(!P.drum&&P.program!=null)c.push(0,0xC0|cs[i],P.program&127);let t=0;ev.forEach(e=>{c.push(...vl(e.t-t),...e.b);t=e.t});
 return new Uint8Array(chunk('MThd',[...be(0,2),...be(1,2),...be(ppq,2)]).concat(chunk('MTrk',end(c))))}
function files(S){const base=safe(S.title),out=[{name:base+'_ALL.mid',bytes:build(S)}];
 S.parts.forEach((P,i)=>out.push({name:`${base}_${String(i+1).padStart(2,'0')}_${safe(P.name)}.mid`,bytes:buildPart(S,i)}));return out}
const CRC=(()=>{const t=[];for(let n=0;n<256;n++){let c=n;for(let k=0;k<8;k++)c=c&1?0xEDB88320^(c>>>1):c>>>1;t[n]=c>>>0}return b=>{let c=0xFFFFFFFF;for(const x of b)c=t[(c^x)&255]^(c>>>8);return(c^0xFFFFFFFF)>>>0}})();
function zip(fs){const le=(n,l)=>be(n,l).reverse(),loc=[],cen=[];let off=0;
 fs.forEach(f=>{const nm=txt(f.name),c=CRC(f.bytes),h=[0x50,0x4b,3,4,...le(20,2),...le(0x0800,2),...le(0,2),...le(0,2),...le(0x21,2),...le(c,4),...le(f.bytes.length,4),...le(f.bytes.length,4),...le(nm.length,2),...le(0,2),...nm];
  loc.push(h,f.bytes);cen.push([0x50,0x4b,1,2,...le(20,2),...le(20,2),...le(0x0800,2),...le(0,2),...le(0,2),...le(0x21,2),...le(c,4),...le(f.bytes.length,4),...le(f.bytes.length,4),...le(nm.length,2),...le(0,2),...le(0,2),...le(0,2),...le(0,2),...le(0,4),...le(off,4),...nm]);off+=h.length+f.bytes.length});
 const cd=[].concat(...cen),eo=[0x50,0x4b,5,6,0,0,0,0,...le(fs.length,2),...le(fs.length,2),...le(cd.length,4),...le(off,4),...le(0,2)];
 return new Uint8Array([].concat(...loc.map(x=>Array.from(x)),cd,eo))}
async function save(S,o){o=o||{};const say=o.say||(()=>{}),fs=files(S),name=safe(S.title)+'_MIDI.zip',bytes=zip(fs);
 const dl=window.claude&&window.claude.use?await window.claude.use('downloads'):null;
 try{if(dl){await dl.save({filename:name,data:bytes})}else{const url=URL.createObjectURL(new Blob([bytes],{type:'application/zip'})),a=document.createElement('a');a.href=url;a.download=name;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),4000)}
  say(name+' を書き出しました（'+fs.length+'ファイル：全パート1つ＋パート別）')}catch(e){say(e&&e.code==='declined'?'保存をキャンセルしました':'保存できませんでした。少し待ってもう一度押してください')}}
g.CSNMidi={build,buildPart,files,zip,save,SF}})(typeof window!=='undefined'?window:globalThis);
