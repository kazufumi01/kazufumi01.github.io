#!/usr/bin/env python3
"""CSN（作曲・編曲）の練習アプリを組み立てる。実行：python3 csn/_src/build.py
  csn/030〜050/                 日本語版と英語版（shell030.html・ui030.js・app*.js、英訳 en_csn2.py）
  csn/020/, csn/025/            日本語版（tpl020.html・judge.js / shell025.html・ui.js・app025.js から）
  csn/020/en/, csn/025/en/      英語版（en_csn.py の対応表で置き換え）
  songcraft/key-finder-en.html  songcraft/key-finder.html から英語版を作る（en_kf.py）
日本語が英語版に残ったら止まる。日本語側の文を変えたら対応表も直す。"""
import re,sys
from pathlib import Path
D=Path(__file__).resolve().parent; ROOT=D.parent.parent; SITE='https://kazufumi01.github.io'
sys.path.insert(0,str(D)); sys.dont_write_bytecode=True
import en_csn,en_csn2,en_csn3,en_kf
rd=lambda n:(D/n).read_text('utf8')
JA=re.compile(r'[\u3000-\u30ff\u3400-\u9fff\uff01-\uff60]')
SONGS_PUB=(D/'songs_published').exists() # 曲を完成させるCSN（045/055）。公開の返事後に目印ファイルを置くと、メニューとページが出る
APPS=[('010','Key Finder'),('020','Chord Fit'),('025','Chord Motion'),
      ('030','Melody Maker'),('035','Scale Shift'),('040','Piano Backing')]+([('045','Song Backing')] if SONGS_PUB else [])+[('050','Piano Solo')]+([('055','Song Solo')] if SONGS_PUB else [])+[('chord-book','Chord Book')]
DESC={
 ('010','ja'):('CSN010 Key Finder｜メロディーのキーを見つける','メロディーを聴いてキーを答える無料の練習アプリ。終わりの音・ドローン・使われている音・3度など、6つのヒントで判別の考え方を学ぶ。'),
 ('010','en'):('CSN010 Key Finder | Find the key of a melody','A free exercise: listen to a melody and name its key. Six hints teach the method, from the last note and a drone test to the scale and the 3rd.'),
 ('020','ja'):('CSN020 Chord Fit｜メロディーにコードを付ける','小節ごとにコードを選び、音で確かめて判定する無料の練習アプリ。3つの基本コードから、7th・セカンダリードミナント・分数コード・テンションまで6段階。'),
 ('020','en'):('CSN020 Chord Fit | Add chords to a melody','A free exercise: choose a chord for each bar, hear it, and check it. Six levels, from basic triads to 7ths, secondary dominants, slash chords and tensions.'),
 ('025','ja'):('CSN025 Chord Motion｜コードの響きを覚えて動かす','sus4・add9・aug・dim を聴き分け、ツーファイブやセカンダリードミナントで進行を作り替える無料の練習アプリ。'),
 ('030','ja'):('CSN030 Melody Maker｜コードにメロディーを付ける','コード進行の上に自分でメロディーを置いて判定する無料の練習アプリ。コードトーン、経過音、マイナー、ペンタトニック、モチーフと終止の5段階。'),
 ('030','en'):('CSN030 Melody Maker | Write a melody over chords','A free exercise: put your own melody over a chord progression and check it. Five steps: chord tones, passing notes, minor, pentatonic, motif and ending.'),
 ('035','ja'):('CSN035 Scale Shift｜コードに合わせて音階を使い分ける','セカンダリードミナント、モーダルインターチェンジ、チャーチモード、ブルース、都節・琉球の上でメロディーを作る無料の練習アプリ。'),
 ('035','en'):('CSN035 Scale Shift | Change scales with the chords','A free exercise: write melodies over secondary dominants, modal interchange, church modes, blues, and the Japanese Miyako-bushi and Ryukyu scales.'),
 ('040','ja'):('CSN040 Piano Backing｜ピアノ伴奏を作る','転回形、右手の音域、伴奏パターンを選び、音で確かめて判定する無料の練習アプリ。5段階。MIDIで書き出し。'),
 ('040','en'):('CSN040 Piano Backing | Arrange a piano accompaniment','A free exercise: choose inversions, register and patterns, hear the result and check it. Five steps, with MIDI export.'),
 ('045','ja'):('CSN045 Song Backing｜「明日からの花束」の弾き語り伴奏を完成させる','サビから順に、転回形・伴奏パターン・ベース・強弱を選んで、「明日からの花束」の弾き語り伴奏を完成させる無料の練習アプリ。お手本との聴き比べ、ピアノ学習モード、MIDI書き出し付き。'),
 ('045','en'):('CSN045 Song Backing | Finish a piano accompaniment for "Bouquet from Tomorrow"','A free exercise: starting from the chorus, choose inversions, patterns, bass and dynamics to finish a piano-and-vocal accompaniment for "Bouquet from Tomorrow". With Reference versions, a piano learning mode and MIDI export.'),
 ('055','ja'):('CSN055 Song Solo｜「明日からの花束」のピアノソロを完成させる','サビから順に、左手の形・右手の厚み・盛り上げ・強弱を選んで、「明日からの花束」のピアノソロを完成させる無料の練習アプリ。お手本との聴き比べ、ピアノ学習モード、MIDI書き出し付き。'),
 ('055','en'):('CSN055 Song Solo | Finish a piano solo of "Bouquet from Tomorrow"','A free exercise: starting from the chorus, choose LH shapes, RH thickness, the climax and dynamics to finish a piano solo of "Bouquet from Tomorrow". With Reference versions, a piano learning mode and MIDI export.'),
 ('050','ja'):('CSN050 Piano Solo｜ピアノソロに編曲する','左手の形と右手の厚みを選んで、メロディーをピアノソロにする無料の練習アプリ。5段階。MIDIで書き出し。'),
 ('050','en'):('CSN050 Piano Solo | Turn a melody into a piano solo','A free exercise: choose the left-hand shape and right-hand thickness to arrange a melody for solo piano. Five steps, with MIDI export.'),
 ('025','en'):('CSN025 Chord Motion | Learn chord colours and make them move','A free exercise: tell sus4, add9, aug and dim apart by ear, then rework progressions with ii–V, secondary dominants and passing chords.')}
NAVCSS='''.csn-nav{display:flex;flex-wrap:wrap;gap:2px 16px;align-items:center;padding:6px 12px;font-size:12px;line-height:1.5;color:var(--sub)}.csn-nav a{color:var(--sub);text-decoration:none}.csn-nav a:hover{color:var(--text);text-decoration:underline}.csn-nav a[aria-current]{color:var(--text);font-weight:700}.csn-nav .lg{margin-left:auto}
.task .chip{flex:none}
.csn-foot{padding:14px 12px 20px;font-size:12px;color:var(--sub)}.csn-foot a{color:var(--sub)}'''
def url(n,l):
    return (f'/songcraft/key-finder{"-en" if l=="en" else ""}.html' if n=='010' else f'/csn/{n}/{"en/" if l=="en" else ""}')
def nav(n,l):
    home,t=('/#compose','← Composing &amp; arranging') if l=='en' else ('/ja/#compose','← 作曲・編曲の目次')
    o='ja' if l=='en' else 'en'
    links=''.join(f'<a href="{url(a,l)}"{" aria-current=\"page\"" if a==n else ""}>{"CSN"+a if a[0].isdigit() else "CSN"} {t2}</a>' for a,t2 in APPS)
    name=dict(APPS)[n]; label=('CSN'+n if n[0].isdigit() else 'CSN')+' '+name
    rec=f'<script>try{{localStorage.setItem("csn:last",JSON.stringify({{url:"{url(n,l)}",name:"{label}",t:Date.now()}}))}}catch(e){{}}</script>'
    return f'<nav class="csn-nav" aria-label="CSN"><a href="{home}">{t}</a>{links}<a class="lg" href="{url(n,o)}" hreflang="{o}" lang="{o}">{"日本語" if o=="ja" else "English"}</a></nav>{rec}'
def head(n,l):
    t,d=DESC[n,l]
    return f'''<title>{t}</title>
<meta name="description" content="{d}">
<meta name="theme-color" content="#0E1115">
<meta property="og:type" content="website"><meta property="og:site_name" content="Audio Anatomy Labs">
<meta property="og:title" content="{t}"><meta property="og:description" content="{d}">
<meta property="og:url" content="{SITE}{url(n,l)}"><meta property="og:image" content="{SITE}/assets/csn{n}-main{"-en" if l=="en" else ""}.png">
<meta name="twitter:card" content="summary_large_image">
<link rel="canonical" href="{SITE}{url(n,l)}">
<link rel="alternate" hreflang="ja" href="{SITE}{url(n,'ja')}"><link rel="alternate" hreflang="en" href="{SITE}{url(n,'en')}">
<link rel="icon" href="data:,">'''
def foot(l):
    return f'<footer class="csn-foot">by <a href="{"/" if l=="en" else "/ja/"}#after">Johan Plus Kei</a> · © Johan Plus Kei, Kazufumi Nishida</footer>'
def english(s,pairs,name):
    s=re.sub(r'/\*(?:(?!\*/).)*?\*/',lambda m:'' if JA.search(m[0]) else m[0],s,flags=re.S)
    s=re.sub(r'(?m)(^|[ ;{}])//[^\n]*$',lambda m:m[1] if JA.search(m[0]) else m[0],s)
    unused=[]
    for ja,en in sorted(pairs,key=lambda p:-len(p[0])):
        if ja in s: s=s.replace(ja,en)
        else: unused.append(ja)
    s=s.replace('<html lang="ja">','<html lang="en">')
    left=[(i+1,l) for i,l in enumerate(s.split('\n')) if JA.search(l.replace('>日本語</a>',''))]
    if unused: print(name,'対応表の未使用:',*unused,sep='\n  ')
    if left:
        for i,l in left: print(name,i,[l[max(0,m.start()-30):m.end()+30] for m in list(JA.finditer(l))[:1]])
        sys.exit('英語版に日本語が残っています')
    return s
def out(p,s): p=ROOT/p; p.parent.mkdir(parents=True,exist_ok=True); p.write_text(s,'utf8'); print('wrote',p.relative_to(ROOT),len(s))
def page(s,n,l): return s.replace('%HEAD%',head(n,l)).replace('%NAV%',nav(n,l)).replace('%FOOT%',foot(l)).replace('/*NAVCSS*/',NAVCSS)

tpl=rd('tpl020.html'); css=tpl.split('<style>')[1].split('</style>')[0].replace('/*NAVCSS*/','')
s020=tpl.replace('/*JUDGE*/',rd('judge.js'))
s025=rd('shell025.html').replace('%BRAND%','CSN025').replace('%BODY%','m025').replace('%GEN%','∞ このSTEPの問題を作る').replace('%RVTIP%','このSTEPの解答例を入れて、判定まで表示します。今の選択は置き換わります。').replace('%HINT0%','まず聴いて一度答えてみましょう。').replace('/*SCRIPT*/',rd('ui.js')+rd('app025.js')).replace('/*CSS020*/',css)
def arr(num,body,rvtip,hint0,script):
    return rd('shell030.html').replace('%BRAND%','CSN'+num).replace('%BODY%',body).replace('%GEN%','∞ このSTEPの問題を作る').replace('%RVTIP%',rvtip).replace('%HINT0%',hint0).replace('/*SCRIPT*/',script).replace('/*CSS020*/',css)
ui=rd('ui030.js'); common=rd('common.js')
note_tip='全項目○になるメロディーの例をロールに入れて、判定まで表示します。自分で置いた音は置き換わります。'
pick_tip='全項目○になる組み合わせの例を入れて、判定まで表示します。今の選択は置き換わります。'
EXTRA=[]
for n,body,p in (('030','m030',en_csn2.C030),('035','m030 m035',en_csn2.C035)):
    EXTRA.append((n,arr(n,body,note_tip,'まずコードを聴いて、音を置いてみましょう。',ui+rd(f'app{n}.js').replace('/*COMMON*/',common)),en_csn2.UI+p))
for n in ('040','050'):
    js="const APP='CSN%s';\n"%n+rd('judge.js')+'\n'+ui+rd('app040.js').replace('/*COMMON*/','const CHORDS=C;\n'+common)
    s=arr(n,'arr m030',pick_tip,'まず聴いて一度答えてみましょう。',js)
    EXTRA.append((n,s,en_csn2.UI+en_csn2.C040+[q for q in en_csn.C020 if q[0] in s]))
for n,s,p in [('020',s020,en_csn.C020),('025',s025,en_csn.C025)]+EXTRA:
    out(f'csn/{n}/index.html',page(s,n,'ja'))
    used=[q for q in en_csn.COMMON if q[0] in s] if n in ('020','025') else []
    out(f'csn/{n}/en/index.html',page(english(s,used+p,'CSN'+n),n,'en'))
# CSN020 の4〜7段（8小節の練習と曲）。共通UIは ui030.js、お手本の白枠は CSN045 と同じ描き方
def swap(s,a,b):
    if (b in s or "hand==='G'" in s) and a not in s: return s # ui030.js に取り込み済み（CSN045の白枠）
    assert s.count(a)==1,a; return s.replace(a,b)
gui=swap(ui,"L:'rgba(176,139,255,.85)'};","L:'rgba(176,139,255,.85)',G:'rgba(255,255,255,.2)'};")
gui=swap(gui,"all.sort((a,b)=>(a.hand==='M')-(b.hand==='M')).forEach(x=>{const px=KW+x.start*bw+1,w=x.dur*bw-2;","all.sort((a,b)=>((a.hand==='M')-(b.hand==='M'))||((a.hand==='G')-(b.hand==='G'))).forEach(x=>{const px=KW+x.start*bw+1,w=x.dur*bw-2;if(x.hand==='G'){g.fillStyle='rgba(255,255,255,.14)';g.fillRect(px,y(x.midi),w,ph-1);g.strokeStyle='#FFFFFF';g.lineWidth=1.5;g.strokeRect(px+.5,y(x.midi)+.5,w-1,ph-2);return}")
bcss=css+'\n.m030 .bar select{width:100%;background:var(--sel);color:var(--text);border:0;height:32px;text-align:center}#midiout{display:none}#demo{flex-wrap:wrap}#demo button{text-transform:none}#vsel{background:var(--sel);color:var(--text);border:0;height:32px;padding:0 6px}#vdesc{flex-basis:100%;font-size:12px;line-height:1.6;color:var(--sub);margin:2px 4px 4px}#vdesc b{color:var(--text)}.refc{font-size:11px;text-align:center;color:#fff;border:1px solid #fff;margin-top:3px;white-space:nowrap;overflow:hidden}'
bjs=rd('song-bouquet.js')+rd('judge.js')+'\n'+gui+rd('bridge020b.js')+rd('app020b.js')
b=rd('shell030.html').replace('%BRAND%','CSN020').replace('%BODY%','m030').replace('%GEN%','').replace('%RVTIP%','例を1つ入れて、判定まで表示します。正解は複数あり、これは一例です。今の選択は置き換わります。').replace('%HINT0%','まず耳で選んでみて、それから判定しましょう。').replace('/*CSS020*/',bcss).replace('/*SCRIPT*/',bjs)
BOUQ={'ja':('CSN020 Chord Fit｜8小節から実際の曲「明日花」へ','8小節、7th、分数コードの練習のあと、「明日からの花束」のメロディーにコードを付ける無料の練習アプリ。お手本の聴き比べ付き。'),
      'en':('CSN020 Chord Fit | From 8 bars to a real song','Practise 8 bars, 7th chords and slash chords, then add chords to the melody of Bouquet from Tomorrow. With model answers to compare.')}
burl=lambda l:f'/csn/020/{"en/" if l=="en" else ""}bouquet/'
def bpage(s,l):
    t,d=BOUQ[l];o='ja' if l=='en' else 'en'
    h=head('020',l).replace(DESC['020',l][0],t).replace(DESC['020',l][1],d).replace(SITE+url('020','ja'),SITE+burl('ja')).replace(SITE+url('020','en'),SITE+burl('en'))
    n=swap(nav('020',l),f'class="lg" href="{url("020",o)}"',f'class="lg" href="{burl(o)}"')
    return s.replace('%HEAD%',h).replace('%NAV%',n).replace('%FOOT%',foot(l)).replace('/*NAVCSS*/',NAVCSS)
out('csn/020/bouquet/index.html',bpage(b,'ja'))
pairs=en_csn3.B020+en_csn2.UI
pairs+=[q for q in en_csn.C020 if q[0] in b and q[0] not in {p[0] for p in pairs}]
out('csn/020/en/bouquet/index.html',bpage(english(b,pairs,'CSN020B'),'en'))
kf=(ROOT/'songcraft/key-finder.html').read_text('utf8')
bar=re.compile(r'<!--csn-nav-->.*?<!--/csn-nav-->',re.S)
hd=re.compile(r'<!--csn-head-->.*?<!--/csn-head-->',re.S)
assert bar.search(kf) and hd.search(kf)
H=lambda l:'<!--csn-head-->'+head('010',l)+'<!--/csn-head-->'
wrap=lambda l:'<!--csn-nav--><style>'+NAVCSS.replace('var(--sub)','#A3B1C2').replace('var(--text)','#E8EAED').split('\n')[0]+'</style>'+nav('010',l)+'<!--/csn-nav-->'
kf2=hd.sub(lambda m:H('ja'),bar.sub(lambda m:wrap('ja'),kf))
if kf2!=kf: out('songcraft/key-finder.html',kf2)
out('songcraft/key-finder-en.html',hd.sub(lambda m:H('en'),bar.sub(lambda m:wrap('en'),english(hd.sub('<!--csn-head--><!--/csn-head-->',bar.sub('<!--csn-nav--><!--/csn-nav-->',kf2)),[p for p in en_kf.P if p[0]!='← Audio Anatomy Labs 目次'],'KF'))))

if SONGS_PUB: # 045/055：曲データ（非公開）が要る。BOUQUET=/path/to/bouquet.js python3 csn/_src/build.py
    import os,build_songs as BS,build_songs_en as BE
    bq=os.environ.get('BOUQUET')
    if not bq: sys.exit('songs_published があるので BOUQUET=（bouquet.jsのパス）が必要です')
    ex=Path(bq).read_text('utf8')
    os.environ.setdefault('CSN_SND_BASE','/csn/snd/');os.environ.setdefault('CSN_SK','7') # 公開版は実サンプル（別ファイルで後読み）
    for a,t,mode,song,jp in BS.APPS[:2]:
        h=BS.build(a,t,mode,'bouquet',jp,False,ex,pub=True)
        if os.environ.get('CSN_SND_BASE'): foot_extra={'ja':'<br>ピアノ音源：Salamander Grand Piano（Alexander Holm、CC BY 3.0）','en':'<br>Piano samples: Salamander Grand Piano (Alexander Holm, CC BY 3.0)'}
        else: foot_extra={'ja':'','en':''}
        h=h.replace('<script src="/assets/site/bar.js"></script>','<script src="/assets/site/bar.js"></script>') 
        eh,_=BE.english(h,'CSN'+a)
        ja=page(h,a,'ja').replace('</footer>',foot_extra['ja']+'</footer>')
        en=page(eh,a,'en').replace('</footer>',foot_extra['en']+'</footer>')
        if JA.search(en.replace('>日本語</a>','')): sys.exit('英語版に日本語が残っています：'+a)
        out(f'csn/{a}/index.html',ja);out(f'csn/{a}/en/index.html',en)
