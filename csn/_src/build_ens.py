#!/usr/bin/env python3
"""編曲のCSN（070 合唱・弦楽四重奏／080 オーケストラ／090 ビッグバンド）を作る。非公開の試作（noindex、サイトのメニューには未掲載）。
実行：python3 csn/_src/build_ens.py 出力先ディレクトリ [bouquet.js]
  bouquet.js（非公開の曲データ）を渡すと、明日からの花束版 csnNNN-bouquet.html も作る。
元：ens_core.js（共通）、ens070.js（合唱・弦四）、ens_layers.js（080/090）、songs.js・songs_ens.js（曲）、ui030.js・shell030.html・tpl020.html（画面）"""
import sys
from pathlib import Path
D=Path(__file__).resolve().parent
rd=lambda n:(D/n).read_text('utf8')
css=rd('tpl020.html').split('<style>')[1].split('</style>')[0].replace('/*NAVCSS*/','')
shell=rd('shell030.html')
EXTRA='''#res .score{display:flex;align-items:baseline;flex-wrap:wrap;gap:6px;margin:0;padding:6px 10px;border:1px solid var(--target)}#res .score b{font-size:30px;color:var(--target);line-height:1}#res .score small{flex-basis:100%;color:var(--sub);font-size:12px}.stars{color:#FFC857;letter-spacing:1px}.ens .bar .ch{font-size:12px;font-weight:700;text-align:center;color:#8BE9FF;min-height:15px;display:block}.ens .bar .sl{display:block}#standin{margin:6px 12px;padding:8px 12px;font-size:12px;line-height:1.6;color:var(--sub);border-left:3px solid var(--target)}
.csn-nav{display:flex;flex-wrap:wrap;gap:2px 16px;align-items:center;padding:6px 12px;font-size:12px;line-height:1.5;color:var(--sub)}.csn-nav a{color:var(--sub);text-decoration:none}.csn-nav a:hover{color:var(--text);text-decoration:underline}.csn-nav a[aria-current]{color:var(--text);font-weight:700}.task .chip{flex:none}
.ens #ed button,.ens .bar button{text-transform:none}.ens #ed .seg{flex-wrap:wrap;max-width:100%}.ens #ed .seg>button{min-width:0}.ens .bar .col{flex:1;min-width:0}.ens .bar .cols{display:flex;gap:3px}.ens .bar button{min-width:0;overflow:hidden;white-space:nowrap}@media (max-width:600px){.ens .bar button{font-size:9px;padding:0}.ens .bar .sl{font-size:9px}}
.csn-foot{padding:14px 12px 20px;font-size:12px;color:var(--sub)}.csn-foot a{color:var(--sub)}'''
APPS=[('070','Chorus & Quartet','sat','ens070.js','合唱・弦楽四重奏の編曲'),('080','Orchestra','orc','ens_layers.js','オーケストラの編曲'),('090','Big Band','bb','ens_layers.js','ビッグバンドの編曲')]
SONGS={'070':['ode','bouquet'],'080':['ode','bouquet'],'090':['ode','bouquet']}
def banner(n,song):
    if song=='bouquet':
        return '曲：<b>明日からの花束</b>（Emi Uruha／Johan Plus Kei）。非公開の試作です。原曲のホ長調を、はじめは弾きやすい C にして作り、最後の STEP でホ長調に戻します。メロディーは8分音符に丸めてあります。'
    k={'070':'原曲のニ長調','080':'原曲のニ長調','090':'ビッグバンドで定番の Bb'}[n]
    return f'曲：<b>歓喜の歌</b>（ベートーヴェン 交響曲第9番 第4楽章の主題、1824年。作曲者の著作権は消滅）。メロディーは原曲、編曲はこのアプリで自分で作ります。はじめは弾きやすい C にして作り、最後の STEP で{k}に移します。'
HOWTO='''<details id="howto" open style="margin:6px 12px;font-size:12px;line-height:1.7;color:var(--sub)"><summary style="cursor:pointer;font-weight:700;color:var(--text)">はじめての人へ：使い方（30秒）</summary><ol style="margin:6px 0 0 18px;padding:0">
<li>まず、いま開いている区間（サビやテーマ）を作ります。<b>判定はこの区間だけ</b>です。終わったら右上の「区間」から好きな区間を選んで広げます（前から順番でなくてかまいません）。</li>
<li><b>PLAY</b>（またはスペースキー）で曲を聴きます。上の「聴く」を押すと、2つの形を聞き比べられます。「聴く声」「聴く役」で、ひとつの声や楽器だけも聴けます。</li>
<li>下のボタンで、小節（または区間）ごとに選びます。選ぶたびに音と画面が変わります。迷ったら「<b>次の1手</b>」を押すと、いちばん効く1か所を教えます。</li>
<li><b>CHECK</b> で判定します。△や×の項目は、左のヒントの番号を読みます。わからないときは <b>REVEAL</b> で解答例を入れられます。</li>
<li><b>NEXT →</b> で次の区間、次のSTEPへ進みます。5 STEP終えると1曲が完成して、MIDIで書き出せます。</li><li><b>MIDI書出</b>：ZIPに、全パート入りの _ALL.mid と、パートごとのファイルが入ります。Live は複数チャンネルを1つにまとめるので、パート別のファイルを1本ずつ別トラックに貼って、好きな音源を選んでください。</li></ol></details>'''
def nav(n):
    return '<nav class="csn-nav"><a href="/ja/#compose">← 作曲・編曲の目次</a>'+''.join(f'<a href="/csn/{a}/"{" aria-current=\"page\"" if a==n else ""}>CSN{a} {t}</a>' for a,t,*_ in APPS)+'</nav>'
def build(n,t,mode,eng,jp,song,extra=''):
    songs=rd('songs.js')+rd('songs_ens.js')+extra
    obj={'ode':'ODE_C','bouquet':'BOUQUET'}[song]
    ui=rd('ui030.js').replace('bus=ac.createGain();bus.connect(ac.destination);','bus=ac.createGain();bus.connect(limiter(ac));').replace("const color={M:'#8BE9FF',R:'rgba(255,184,77,.75)',L:'rgba(176,139,255,.85)'}","const color={M:'#8BE9FF',R:'rgba(255,184,77,.75)',L:'rgba(176,139,255,.85)',A:'rgba(255,184,77,.85)',T:'rgba(176,139,255,.85)',B:'rgba(120,220,160,.85)',...(window.HCOL||{})}")
    js=f"const APP='CSN{n}',MODE='{mode}';\n"+songs+f"\nconst SONG={obj};\n"+rd('judge.js')+'\n'+ui+rd(eng)+'\n'+rd('ens_core.js')+'\n'+rd('csn-sound.js')+'\n'+rd('csn-midi.js')+'\n'+rd('ens_snd.js')
    s=shell.replace('%BRAND%','CSN'+n).replace('%BODY%','ens arr m030').replace('%GEN%','↺ このSTEPをやり直す').replace('%RVTIP%','このSTEPで選べるものの解答例を入れて、判定まで表示します。今の選択は置き換わります。').replace('%HINT0%','まず聴いて、一度自分で選んでみましょう。').replace('/*SCRIPT*/',js).replace('/*CSS020*/',css).replace('/*NAVCSS*/',EXTRA)
    DESC={'070':'合唱と弦楽四重奏の編曲を、STEPを進めながら自分で選んで完成させる練習アプリ。メロディーは固定で、ベース・声の広げ方・内声を選び、平行5度などを判定して聴き比べ、MIDIで書き出せる。暗い青黒の楽器風の画面。','080':'オーケストラの編曲を、楽器を割り当てながら学ぶ練習アプリ。区間ごとにメロディー・和音・低音の楽器を選び、音域とバランスを判定し、聴き比べてMIDIで書き出せる。暗い青黒の楽器風の画面。','090':'ビッグバンドの編曲を、サックス・ブラス・リズム隊を割り当てながら学ぶ練習アプリ。スイングの有無を聴き比べ、音域とバランスを判定し、MIDIで書き出せる。暗い青黒の楽器風の画面。'}
    head=f'<title>CSN{n} {t}｜{jp}</title><meta name="robots" content="noindex"><meta name="theme-color" content="#0E1115"><link rel="icon" href="data:,"><meta name="claude:search" content="{DESC[n]}">'
    s=s.replace('%HEAD%',head).replace('%NAV%',nav(n)+f'<div id="standin">{banner(n,song)}</div>'+HOWTO).replace('%FOOT%','<footer class="csn-foot">by <a href="/ja/#after">Johan Plus Kei</a> · © Johan Plus Kei, Kazufumi Nishida</footer>')
    return s.replace('<script src="/assets/site/bar.js"></script>','')
if __name__=='__main__':
    out=Path(sys.argv[1]);out.mkdir(parents=True,exist_ok=True)
    ex=Path(sys.argv[2]).read_text('utf8') if len(sys.argv)>2 else None
    for a,t,mode,eng,jp in APPS:
        for song in SONGS[a]:
            if song=='bouquet':
                if not ex: continue
                p=out/f'csn{a}-bouquet.html';p.write_text(build(a,t,mode,eng,jp,song,ex),'utf8')
            else:
                p=out/(f'csn{a}.html' if song==SONGS[a][0] else f'csn{a}-{song}.html');p.write_text(build(a,t,mode,eng,jp,song),'utf8')
            print('wrote',p,p.stat().st_size)
