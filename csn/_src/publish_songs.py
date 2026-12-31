#!/usr/bin/env python3
"""CSN045/055 を公開サイトに出す準備（曲データは非公開なので、公開の返事をもらってから実行する）。
  1) touch csn/_src/songs_published
  2) BOUQUET=…/bouquet.js [CSN_SND=… CSN_SND_EMB=… CSN_SK=7] python3 csn/_src/build.py   → 045/055 の日英ページとメニュー
  3) python3 csn/_src/publish_songs.py   → トップのカード・sitemap・og画像（ページを開いて撮る）
二度実行しても重ならない。"""
import re,sys
from pathlib import Path
ROOT=Path(__file__).resolve().parent.parent.parent;S='https://kazufumi01.github.io'
CARD={'ja':('Webで開く',{'045':('Song Backing','「明日からの花束」の弾き語り伴奏を完成させる','サビから順に、転回形・伴奏パターン・ベース・強弱を選びます。お手本との聴き比べ、ピアノ学習モード、MIDI書き出し付き。'),
  '055':('Song Solo','「明日からの花束」のピアノソロを完成させる','サビから順に、左手の形・右手の厚み・盛り上げ・強弱を選びます。お手本との聴き比べ、ピアノ学習モード、MIDI書き出し付き。')}),
 'en':('Open in browser',{'045':('Song Backing','Finish an accompaniment for "Bouquet from Tomorrow"','Starting from the chorus, choose inversions, patterns, bass and dynamics. With Reference versions, a piano learning mode and MIDI export.'),
  '055':('Song Solo','Finish a piano solo of "Bouquet from Tomorrow"','Starting from the chorus, choose LH shapes, RH thickness, the climax and dynamics. With Reference versions, a piano learning mode and MIDI export.')})}
def card(l,n):
    op,d=CARD[l];t,sub,p=d[n];u=f'{S}/csn/{n}/'+('en/' if l=='en' else '');im=f'{S}/assets/csn{n}-main'+('-en' if l=='en' else '')+'.png'
    return f'''    <div class="csn"><a class="im" href="{u}" tabindex="-1" aria-hidden="true"><img src="{im}" alt="" loading="lazy"></a>
      <span class="no">CSN{n}</span><h4>{t}<small>{sub}</small></h4>
      <p>{p}</p>
      <ul class="links"><li><a class="main" href="{u}">{op}</a></li></ul></div>
'''
for l,f in (('ja','ja/learn/index.html'),('en','learn/index.html')):
    p=ROOT/f;s=p.read_text('utf8')
    for n,after in (('045','040'),('055','050')):
        if f'/csn/{n}/' in s: continue
        m=re.search(r'    <div class="csn"><a class="im" href="[^"]*/csn/%s/.*?</ul></div>\n'%after,s,re.S);assert m,(f,after)
        s=s[:m.end()]+card(l,n)+s[m.end():]
    p.write_text(s,'utf8')
import json,shutil # ピアノ音源（Salamander Grand Piano、CC BY 3.0）：csn/snd/ に置く。曲データは含まない
A=Path('/mnt/project-files/compose-apps/sound/assets')
if A.exists():
    man=json.loads((A/'manifest.json').read_text('utf8'));d=ROOT/'csn/snd';(d/'piano').mkdir(parents=True,exist_ok=True)
    pm=man['piano'];(d/'manifest.json').write_text(json.dumps({'piano':pm},ensure_ascii=False),'utf8')
    for f in pm['notes'].values(): shutil.copy(A/pm['dir']/f,d/pm['dir']/f)
    (d/'NOTICE.txt').write_text('Piano samples: Salamander Grand Piano by Alexander Holm, CC BY 3.0 (https://creativecommons.org/licenses/by/3.0/). Converted to mp3 for the web.\n','utf8')
sm=ROOT/'sitemap.xml';s=sm.read_text('utf8')
for n,after in (('045','040'),('055','050')):
    if f'/csn/{n}/' in s: continue
    k=f'<url><loc>{S}/csn/{after}/en/</loc></url>\n';assert k in s
    s=s.replace(k,k+f'<url><loc>{S}/csn/{n}/</loc></url>\n<url><loc>{S}/csn/{n}/en/</loc></url>\n')
sm.write_text(s,'utf8')
if '--images' in sys.argv: # og画像：公開ページの上部を1600x840で撮る（曲のコード名が写る＝曲データ公開の一部）。node と playwright が要る
    import subprocess,tempfile
    js="""const {chromium}=require('playwright');(async()=>{const b=await chromium.launch();
for(const n of ['045','055'])for(const [l,sub] of [['ja',''],['en','en/']]){const p=await b.newPage({viewport:{width:1600,height:840}});
await p.goto('file://%s/csn/'+n+'/'+sub+'index.html');await p.waitForTimeout(600);
await p.evaluate(()=>{document.querySelectorAll('#standin,#standin+details').forEach(e=>e.style.display='none')});
await p.screenshot({path:'%s/assets/csn'+n+'-main'+(l=='en'?'-en':'')+'.png'});await p.close()}
await b.close()})()"""%(ROOT,ROOT)
    f=Path(tempfile.mkdtemp())/'shot.js';f.write_text(js);subprocess.run(['node',str(f)],check=True)
