function readMidi(buf){
 const d=new Uint8Array(buf);let p=0;const str=n=>String.fromCharCode(...d.slice(p,p+=n)),num=n=>{let v=0;while(n--)v=v*256+d[p++];return v},vl=()=>{let v=0,b;do{b=d[p++];v=v*128+(b&127)}while(b&128&&p<d.length);return v};
 if(str(4)!=='MThd')throw new Error('MIDIファイルではありません');const hl=num(4),h0=p;num(2);const nt=num(2),div=num(2);p=h0+hl;if(div&0x8000)throw new Error('この形式の時間単位には対応していません');
 const tracks=[];
 for(let t=0;t<nt&&p<d.length;t++){const id=str(4),len=num(4),end=p+len;if(id!=='MTrk'){p=end;continue}
  let time=0,st=0,title='';const on={},notes=[];
  while(p<end){time+=vl();let b=d[p];if(b&128){p++;if(b<240)st=b}else b=st;
   if(b===255){const kind=d[p++],l=vl();if(kind===3)title=String.fromCharCode(...d.slice(p,p+l));p+=l}else if(b===240||b===247){const l=vl();p+=l}
   else{const c=b>>4,ch=b&15,a=d[p++],v=(c===12||c===13)?0:d[p++];if(ch===9)continue;const k=ch+':'+a;
    if(c===9&&v)on[k]=time;else if(c===8||c===9){if(on[k]!==undefined){notes.push({midi:a,start:on[k]/div,dur:(time-on[k])/div});delete on[k]}}}}
  p=end;if(notes.length){notes.title=title;tracks.push(notes)}}
 if(!tracks.length)throw new Error('音符が見つかりません');
 const q=x=>Math.round(x*2)/2,src=(tracks.find(t=>t.title==='Melody')||tracks.sort((a,b)=>b.length-a.length)[0]).map(n=>({midi:n.midi,start:q(n.start),dur:Math.max(.5,q(n.dur))})).sort((a,b)=>a.start-b.start||b.midi-a.midi);
 const shift=Math.floor(src[0].start/4)*4,out=[];
 for(const n of src){const s=n.start-shift,l=out[out.length-1];if(s>=32)break;if(l&&l.start===s)continue;if(l&&l.start+l.dur>s)l.dur=s-l.start;out.push({midi:n.midi,start:s,dur:Math.min(n.dur,32-s)})}
 const last=out[out.length-1];return {bars:last.start+last.dur>16?8:4,notes:out};
}
function detectKey(my){
 let best={score:-1e9,off:0,mode:'C'};const ns=my.notes.slice().sort((a,b)=>a.start-b.start);
 for(const mode of ['C','Am'])for(let o=-5;o<=6;o++){let sc=0;const pc=n=>(((n.midi-o)%12)+12)%12,tonic=mode==='C'?0:9,tri=CHORDS[mode];
  for(const n of ns)sc+=n.dur*([0,2,4,5,7,9,11].includes(pc(n))?1:mode==='Am'&&pc(n)===8?.5:-2);
  if(ns.length){const L=ns[ns.length-1];sc+=pc(L)===tonic?4:tri.includes(pc(L))?1:0;sc+=pc(ns[0])===tonic?1:0}
  sc-=Math.abs(o)*.01;if(sc>best.score)best={score:sc,off:o,mode}}
 return best;
}
