#!/usr/bin/env python3
"""build_songs.py の英語版を作る（非公開プレビュー用）。実行：CSN_SND=… CSN_SND_EMB=… python3 build_songs_en.py 出力先 [bouquet.js]
日本語の文字列を対応表（en_songs_tr.py の index 表＋下の EXTRA、既存の en_csn*.py）で置き換え、日本語が残ったら止まる。"""
import re,sys,json
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parent))
import build_songs as B,en_csn,en_csn2
from en_songs_tr import T
D=B.D
JA=re.compile(r'[぀-ヿ㐀-鿿＀-￯]')
R=re.compile(r"[^\"'`\n<>{}$]+")
def segs(files):
    seg=[]
    for f in files:
        s=Path(f).read_text('utf8') if not isinstance(f,str) or '\n' not in f else f
        s=re.sub(r'/\*.*?\*/','',s,flags=re.S);s=re.sub(r'(?m)(^|\s)//[^\n]*$','',s)
        for m in R.finditer(s):
            if JA.search(m[0]) and m[0] not in seg: seg.append(m[0])
    return seg
def base_pairs():
    # T は /tmp/en/segs.json の順（songapp.js,songs.js,ui030.js,common.js,shell030.html,judge.js,bouquet.js）の通し番号
    seg=json.load(open(D/'en_songs_segs.json'))
    return [(seg[i],e) for i,e in T.items() if e is not None]
EXTRA=[('CSN045 Song Backing｜弾き語り伴奏','CSN045 Song Backing | Piano & vocal accompaniment'),('CSN055 Song Solo｜ピアノソロ','CSN055 Song Solo | Piano solo'),
('CSN057 Classic Solo｜クラシックのピアノソロ（編曲）','CSN057 Classic Solo | Classical piano solo (arrangement)'),('CSN058 Classic Original｜クラシックのピアノソロ（原曲）','CSN058 Classic Original | Classical piano solo (original)'),
('ピアノの伴奏やソロを、STEPを進めながら自分で選んで曲を完成させる練習アプリ。ピアノロールの画面で転回形・伴奏パターン・左手の形・右手の厚み・強弱を選び、音で聴いて判定し、最後にMIDIで書き出せる。暗い青黒の楽器風の画面。','A practice app for finishing a song: choose piano accompaniment or solo parts STEP by STEP on a piano roll (inversions, patterns, LH shapes, RH thickness, dynamics), listen, get judged, and export MIDI.'),
('← 作曲・編曲の目次','← Composition & arrangement index'),('曲：','Song: '),
('（Emi Uruha／Johan Plus Kei）。非公開の試作です。原曲のホ長調を、はじめは弾きやすい C に移して作り、最後の STEP でホ長調に戻します。メロディーは8分音符に丸めています。',' (Emi Uruha / Johan Plus Kei). A private prototype. We build in the easy key of C first and return to the original E major in the last STEP. The melody is rounded to eighth notes.'),
('はじめての人へ：使い方（30秒）','New here? How to use (30 sec)'),
('（またはスペースキー）で曲を聴きます。上の「聴く」を押すと、2つの弾き方を聞き比べられます。',' (or the space bar) to hear the song. Press "Compare" above to hear two ways of playing side by side.'),
('画面の下のボタンで、小節ごとに弾き方を選びます。選ぶたびに音と画面が変わります。迷ったら「','Use the buttons below the roll to choose how to play each bar. The sound and screen change each time. If unsure, press "'),
('」を押すと、いちばん効く1か所を教えます。','" and it suggests the one change that helps most.'),
(' で、いま開いている8小節だけを採点します（項目ごとに★1〜5と100点満点）。点が低い項目は、左のヒントの番号を読みます。わからないときは ',' scores only the 8 bars you have open (★1–5 per item, 100 points). For a low item, read the numbered hint on the left. If stuck, '),
(' で解答例を入れられます。',' puts in an example answer.'),
(' で次の区間、次のSTEPへ進みます。5 STEP終えると1曲が完成して、MIDIで書き出せます。',' moves to the next section or STEP. After 5 STEPs the song is finished and can be exported as MIDI.'),
('は、基本に忠実・判定に忠実・動きのあるアレンジなどから選んで聴き比べます。お手本が唯一の正解ではありません。',' lets you choose and compare versions: faithful to basics, faithful to the judge, a moving arrangement and more. The Reference is not the only right answer.'),
('📖 ピアノ学習モード','📖 Piano learning mode'),('では、落ちてくる音と楽譜で、実際に弾くイメージをつかめます。',' shows falling notes and a score so you can picture real playing.'),
('作る順番は自由です。上の「章」はサビ（または主題）から始まります。区間の選択で、好きな8小節から作ってかまいません。','You can build in any order. The chapters above start from the chorus (or theme). Pick any 8 bars with the section menu.'),
('↺ このSTEPをやり直す','↺ Redo this STEP'),('まず聴いて、一度自分で選んでみましょう。','Listen first, then try choosing once yourself.'),
('このSTEPで選べるものの解答例を入れて、判定まで表示します。今の選択は置き換わります。','Fills in an example answer for this STEP and shows the judging. Your current choices are replaced.'),
('ピアノ音源：Salamander Grand Piano（Alexander Holm、CC BY 3.0）。MIDI書出・音源モジュール：CSN共通','Piano samples: Salamander Grand Piano (Alexander Holm, CC BY 3.0). MIDI export and sound module: shared CSN'),
(' を書き出しました（',' exported ('),('ファイル：全パート1つ＋パート別','files: all parts in one + per part'),
('（ベートーヴェン 交響曲第9番 第4楽章の主題、1824年。作曲者の著作権は消滅）。原曲のニ長調をハ長調にした学習用の独自編曲で、メロディーは原曲、伴奏はこのアプリで自分で作ります。',' (Beethoven, Symphony No. 9, Mov. 4 theme, 1824; the composer\'s copyright has expired). A study arrangement moved from D major to C major: the melody is the original, and you build the accompaniment in this app.'),
('（ベートーヴェン WoO 59、1810年。作曲者の著作権は消滅）の全曲。まず「1 テーマ」の章で1回完成させ、続きは上の章の選択で進みます（全6章）。右手のメロディーは原曲どおりで、左手を自分で作ります。音符はMutopia Project版（パブリックドメイン）。灰色の「お手本」は原曲の左手です。',' (Beethoven WoO 59, 1810; the composer\'s copyright has expired), the complete piece. Finish chapter "1 Theme" first, then continue with the chapter menu above (6 chapters). The RH melody is as in the original; you build the LH. Notes are from the Mutopia Project edition (public domain). The gray "Reference" is the original LH.'),
('弾き語り伴奏','Piano & vocal accompaniment'),('ピアノソロ','Piano solo'),
('明日からの花束','Bouquet from Tomorrow'),('エリーゼのために','Für Elise'),('歓喜の歌','Ode to Joy'),
('曲：<b>','Song: <b>'),
("SOL=['ド','ド#','レ','ミb','ミ','ファ','ファ#','ソ','ラb','ラ','シb','シ']","SOL=['Do','Do#','Re','Mib','Mi','Fa','Fa#','Sol','Lab','La','Sib','Si']"),
('MIDI書出','MIDI export'),('/キー/.test','/key/.test'),
]
PUNCT=[('「','"'),('」','"'),('（',' ('),('）',')'),('、',', '),('。','. '),('：',': '),('｜',' | '),('〜','–'),('・','·'),('！','!'),('？','?'),('　',' ')]
def english(s,name):
    pairs=[(j,e if "'" in j else e.replace("'",'’')) for j,e in base_pairs()+EXTRA]+en_csn2.UI+en_csn2.C040+en_csn.COMMON+en_csn.C020+en_csn2.C030
    s=re.sub(r'/\*(?:(?!\*/).)*?\*/',lambda m:'' if JA.search(m[0]) else m[0],s,flags=re.S)
    s=re.sub(r'(?m)(^|[ ;{}])//[^\n]*$',lambda m:m[1] if JA.search(m[0]) else m[0],s)
    seen=set()
    for ja,en in sorted(pairs,key=lambda p:-len(p[0])):
        if ja in seen: continue
        seen.add(ja)
        if ja in s: s=s.replace(ja,en)
    for a,b in PUNCT: s=s.replace(a,b)
    s=s.replace('“Listen”','“Compare”').replace('<html lang="ja">','<html lang="en">')
    left=[(i+1,l) for i,l in enumerate(s.split('\n')) if JA.search(l)]
    for i,l in left:
        print(name,i,[l[max(0,m.start()-40):m.end()+40] for m in list(JA.finditer(l))[:2]])
    return s,len(left)
if __name__=='__main__':
    out=Path(sys.argv[1]);ex=Path(sys.argv[2]).read_text('utf8') if len(sys.argv)>2 else ''
    bad=0
    for a,t,mode,song,jp in B.APPS[:2] if ex else B.APPS:
        h=B.build(a,t,mode,'bouquet' if ex else song,jp,True,ex)
        h=h.replace('href="/ja/#compose"','href="/#compose"').replace('/ja/#after','/#after')
        h,n=english(h,a);bad+=n
        p=out/(f'csn{a}-bouquet-en.html' if ex else f'csn{a}-en.html');p.write_text(h,'utf8');print('wrote',p,n)
    sys.exit(1 if bad else 0)
