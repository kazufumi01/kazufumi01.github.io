#!/usr/bin/env python3
"""曲を完成させるCSN（045 弾き語り伴奏／055 ピアノソロ／057 クラシックのピアノソロ）を作る。
実行：python3 csn/_src/build_songs.py [出力先ディレクトリ]   既定は csn/045 csn/055 csn/057 （noindex、サイトのメニューには未掲載）
曲データは songs.js、エンジンは songapp.js、共通部分は ui030.js・common.js・tpl020.html のCSS。"""
import os,re,sys,json
from pathlib import Path
D=Path(__file__).resolve().parent;ROOT=D.parent.parent
rd=lambda n:(D/n).read_text('utf8')
css=rd('tpl020.html').split('<style>')[1].split('</style>')[0].replace('/*NAVCSS*/','')
shell=rd('shell030.html')
EXTRA='''#res .score{display:flex;align-items:baseline;flex-wrap:wrap;gap:6px;margin:0;padding:6px 10px;border:1px solid var(--target)}#res .score b{font-size:30px;color:var(--target);line-height:1}#res .score small{flex-basis:100%;color:var(--sub);font-size:12px}.stars{color:#FFC857;letter-spacing:1px}#chap{margin-right:6px}.song .bar .ch{font-size:12px;font-weight:700;text-align:center;color:#8BE9FF;min-height:15px;display:block}.song .bar .sl{display:block}#standin{margin:6px 12px;padding:8px 12px;font-size:12px;line-height:1.6;color:var(--sub);border-left:3px solid var(--target)}
.csn-nav{display:flex;flex-wrap:wrap;gap:2px 16px;align-items:center;padding:6px 12px;font-size:12px;line-height:1.5;color:var(--sub)}.csn-nav a{color:var(--sub);text-decoration:none}.csn-nav a:hover{color:var(--text);text-decoration:underline}.csn-nav a[aria-current]{color:var(--text);font-weight:700}.task .chip{flex:none}
.csn-foot{padding:14px 12px 20px;font-size:12px;color:var(--sub)}.csn-foot a{color:var(--sub)}'''
APPS=[('045','Song Backing','acc','practice','弾き語り伴奏'),('055','Song Solo','solo','practice','ピアノソロ'),('057','Classic Solo','solo','ode','クラシックのピアノソロ（編曲）'),('058','Classic Original','solo','elise','クラシックのピアノソロ（原曲）')]
BANNER={'elise':'曲：<b>エリーゼのために</b>（ベートーヴェン WoO 59、1810年。作曲者の著作権は消滅）の全曲。まず「1 テーマ」の章で1回完成させ、続きは上の章の選択で進みます（全6章）。右手のメロディーは原曲どおりで、左手を自分で作ります。音符はMutopia Project版（パブリックドメイン）。灰色の「お手本」は原曲の左手です。','bouquet':'曲：<b>明日からの花束</b>（Emi Uruha／Johan Plus Kei）。原曲のホ長調を、はじめは弾きやすい C に移して作り、最後の STEP でホ長調に戻します。メロディーは8分音符に丸めています。','practice':'曲：<b>Practice Song</b>（学習用のオリジナル8小節・仮）。『明日からの花束』の曲データが入るまでの練習用で、完成した仕組みはそのまま差し替えられます。',
 'ode':'曲：<b>歓喜の歌</b>（ベートーヴェン 交響曲第9番 第4楽章の主題、1824年。作曲者の著作権は消滅）。原曲のニ長調をハ長調にした学習用の独自編曲で、メロディーは原曲、伴奏はこのアプリで自分で作ります。'}
HOWTO='''<details id="standin" open style="margin-top:0"><summary style="cursor:pointer;font-weight:700;color:var(--text)">はじめての人へ：使い方（30秒）</summary><ol style="margin:6px 0 0 18px;padding:0">
<li><b>PLAY</b>（またはスペースキー）で曲を聴きます。上の「聴く」を押すと、2つの弾き方を聞き比べられます。</li>
<li>画面の下のボタンで、小節ごとに弾き方を選びます。選ぶたびに音と画面が変わります。迷ったら「<b>次の1手</b>」を押すと、いちばん効く1か所を教えます。</li>
<li><b>CHECK</b> で、いま開いている8小節だけを採点します（項目ごとに★1〜5と100点満点）。点が低い項目は、左のヒントの番号を読みます。わからないときは <b>REVEAL</b> で解答例を入れられます。</li>
<li><b>NEXT →</b> で次の区間、次のSTEPへ進みます。5 STEP終えると1曲が完成して、MIDIで書き出せます。</li>
<li><b>お手本</b>は、基本に忠実・判定に忠実・動きのあるアレンジなどから選んで聴き比べます。お手本が唯一の正解ではありません。<b>📖 ピアノ学習モード</b>では、落ちてくる音と楽譜で、実際に弾くイメージをつかめます。</li>
<li>作る順番は自由です。上の「章」はサビ（または主題）から始まります。区間の選択で、好きな8小節から作ってかまいません。</li></ol></details>'''
def nav(n):
    return '<nav class="csn-nav"><a href="/ja/#compose">← 作曲・編曲の目次</a>'+''.join(f'<a href="/csn/{a}/"{" aria-current=\"page\"" if a==n else ""}>CSN{a} {t}</a>' for a,t,*_ in APPS)+'</nav>'
def build(n,t,mode,song,jp,standalone=False,extra='',pub=False):
    songs=rd('songs.js')+extra
    snd=''
    if os.environ.get('CSN_SND_BASE'): # 公開版：音源モジュールだけ埋め込み、ピアノの音は別ファイルを後から読み込む
        snd=(D/'snd_module/csn-sound.js').read_text('utf8')+'\n'+(D/'snd_module/csn-midi.js').read_text('utf8')+f"\nconst CSN_SND_BASE='{os.environ['CSN_SND_BASE']}';\n"
    elif os.environ.get('CSN_SND'): # 非公開プレビュー用：音源とMIDI書出の共通モジュール＋ピアノ実サンプルを埋め込む（リポジトリには入れない）
        d=Path(os.environ['CSN_SND']);snd=(d/'csn-sound.js').read_text('utf8')+'\n'+(d/'csn-midi.js').read_text('utf8')+'\n'+Path(os.environ['CSN_SND_EMB']).read_text('utf8')+'\n'
    js=snd+f"const APP='CSN{n}',MODE='{mode}';\n"+songs+(f"\nconst SONG=BOUQUET;\n" if song=='bouquet' else f"\nconst SONG=SONGS['{song}'];\n")+rd('judge.js')+'\n'+rd('ui030.js')+rd('songapp.js').replace('/*COMMON*/',rd('common.js')).replace('%SK%',os.environ.get('CSN_SK','1'))
    s=shell.replace('%BRAND%','CSN'+n).replace('%BODY%','song arr m030').replace('%GEN%','↺ このSTEPをやり直す').replace('%RVTIP%','このSTEPで選べるものの解答例を入れて、判定まで表示します。今の選択は置き換わります。').replace('%HINT0%','まず聴いて、一度自分で選んでみましょう。').replace('/*SCRIPT*/',js).replace('/*CSS020*/',css).replace('/*NAVCSS*/',EXTRA)
    title=f'CSN{n} {t}｜{jp}'
    head=f'<title>{title}</title><meta name="robots" content="noindex"><meta name="theme-color" content="#0E1115"><link rel="icon" href="data:,">'
    if pub: # 公開サイト用：head・nav・footer は build.py が言語ごとに入れる（ここでは目印のまま）
        return s.replace('%NAV%','%NAV%'+f'<div id="standin">{BANNER[song]}</div>'+HOWTO)
    s=s.replace('%HEAD%',head).replace('%NAV%',nav(n)+f'<div id="standin">{BANNER[song]}</div>'+HOWTO).replace('%FOOT%','<footer class="csn-foot">by <a href="/ja/#after">Johan Plus Kei</a> · © Johan Plus Kei, Kazufumi Nishida'+('<br>ピアノ音源：Salamander Grand Piano（Alexander Holm、CC BY 3.0）。MIDI書出・音源モジュール：CSN共通' if (os.environ.get('CSN_SND') or os.environ.get('CSN_SND_BASE')) else '')+'</footer>')
    if standalone:
        s=s.replace('<script src="/assets/site/bar.js"></script>','').replace('<meta name="robots" content="noindex">','<meta name="claude:search" content="ピアノの伴奏やソロを、STEPを進めながら自分で選んで曲を完成させる練習アプリ。ピアノロールの画面で転回形・伴奏パターン・左手の形・右手の厚み・強弱を選び、音で聴いて判定し、最後にMIDIで書き出せる。暗い青黒の楽器風の画面。">')
    return s
if __name__=='__main__':
    out=Path(sys.argv[1]) if len(sys.argv)>1 else None
    if len(sys.argv)>2: # 非公開の曲データ（リポジトリに入れない）：python3 build_songs.py 出力先 bouquet.js
        ex=Path(sys.argv[2]).read_text('utf8')
        for a,t,mode,song,jp in APPS[:2]:
            p=out/f'csn{a}-bouquet.html';p.write_text(build(a,t,mode,'bouquet',jp,True,ex),'utf8');print('wrote',p)
        sys.exit()
    for a,t,mode,song,jp in APPS:
        if out: p=out/f'csn{a}.html';p.parent.mkdir(parents=True,exist_ok=True);p.write_text(build(a,t,mode,song,jp,True),'utf8')
        else: p=ROOT/f'csn/{a}/index.html';p.parent.mkdir(parents=True,exist_ok=True);p.write_text(build(a,t,mode,song,jp),'utf8')
        print('wrote',p,p.stat().st_size)
