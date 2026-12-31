#!/usr/bin/env python3
"""Builds the home, music and privacy pages (Japanese and English), the scripts that every lesson page loads
(assets/site/bar.js and stats.js) and sitemap.xml, and refreshes the bar and footer of the lesson index pages.

  python3 _src/site/build.py

To feature another release, edit LATEST and add its cover as assets/site/<cover>-1000, -400 and -88.jpg.
learn/index.html and ja/learn/index.html are edited by hand;
only the parts between <!-- site:bar --> / <!-- site:foot --> markers are written here.
Run it after adding a page, so that sitemap.xml lists it.
"""
import html, json, pathlib, re

ROOT = pathlib.Path(__file__).resolve().parents[2]
SITE = 'https://kazufumi01.github.io/'
SP, AL, TR = ('https://open.spotify.com/%s/' % k for k in ('artist', 'album', 'track'))
JPK = SP + '30PV2gqUbDDwvuWtKaok0x'
APPLE = 'https://music.apple.com/us/artist/johan-plus-kei/519360150'
X, IG = 'https://x.com/johanpluskei', 'https://www.instagram.com/johanpluskei'
GH = 'https://github.com/kazufumi01/'
# Account name on GoatCounter (<name>.goatcounter.com). Nothing is counted while it is empty.
GOATCOUNTER = 'johanpluskei'

# The one song shown at the top of the home and music pages and in the bar of every lesson page.
LATEST = dict(ja='秋風', en='秋風 Akikaze', cover='akikaze', url=TR + '643ZtRaY96NXmK0ZKfViY2',
              artists='Johan Plus Kei, Japone Tapes', feat='Kushiko', date=(2026, 10, 9))

ANNE, EMI = 'Anne', {'ja': 'えみうる羽', 'en': 'Emi Uruha'}
# cover, title ja, title en, artists as distributed, year, kind, link
RELEASES = [
    ('akikaze-400', '秋風', 'Akikaze', ['Johan Plus Kei', 'Japone Tapes'], 2026, '', AL + '7otwykDSIQuqWBWqmn8WgU'),
    ('bouquet-300', '明日からの花束', 'Bouquet from Tomorrow', [EMI, 'Johan Plus Kei'], 2026, '', AL + '6tI04MeJn1tujYB3dR1GPb'),
    ('sunset-300', 'Sunset Below the Waves', '', ['Lofi Code', 'Kaz.N', 'Johan Plus Kei'], 2025, '', AL + '70JPiWaTh3yZcyOz1abY0O'),
    ('frog-300', 'Midnight Frog', '', ['Kaz.N', 'Lofi Code', 'Johan Plus Kei'], 2025, '', AL + '0JWIO4gnsmnWvPNeYENcZa'),
    ('zero-300', '0', '', ['Johan Plus Kei'], 2024, 'EP', AL + '6U55swuPTbuf9tHvZtmTSM'),
    ('anne-first-300', 'Anne First Lofi Vocal', '', [ANNE, 'Lofi Code', 'Johan Plus Kei'], 2023, 'Album', AL + '0GnQaPLcftvB3XcYy1HNCO'),
    ('what-should-i-do-300', 'What Should I Do?', '', ['Lofi Code', ANNE, 'Johan Plus Kei'], 2022, '', AL + '6erzdgvuXkG2QFPlYp1JlV'),
    ('fuwari-300', 'fuwari', '', [ANNE, 'Johan Plus Kei'], 2021, '', AL + '6zzWwMHiufVBzxCiMM3GqG'),
]
HOME_SONGS = [1, 2, 3, 5, 6, 7]
FIRST = [(1, {'ja': 'インディーポップ、ベッドルームポップ', 'en': 'Indie pop, bedroom pop'}, TR + '7dMYTS1xv8u15TfM51eFDU'),
         (2, {'ja': 'lofi', 'en': 'Lofi'}, None)]
MSN = [('010', 'Gain & Meter', 'MeterBridgeLab'), ('020', 'Cleanup', 'CleanupLab'), ('025', 'Dynamic Cleanup', 'CleanupLab'),
       ('030', 'Unmasking', 'MSN030Unmasking'), ('040', 'Dynamics', 'MSN040Dynamics'), ('050', 'Color', 'MSN050Color'),
       ('060', 'Balance', 'MixBalanceLab'), ('065', 'Pan & Width', 'PanWidthLab'), ('070', 'Ambience', 'MSN070Ambience'),
       ('080', 'Echo', 'MSN080Echo'), ('090', 'Bus', 'MSN090Bus')]
# Sections of the lesson index. Old links to these on the home page are sent on.
OLD_IDS = 'plugins notes compose tools after p-mix p-anatomy p-reverb p-eq p-dyn p-delay csn songcraft reading'.split()
# Names used in the access counts for links to Spotify artists.
ARTISTS = {'Johan Plus Kei': '30PV2gqUbDDwvuWtKaok0x', 'Lofi Code': '0hN7R2V5fDcUeUkX8rcuE5', 'Kaz.N': '16zM3JC9ppUXzjYwxOyCOL',
           'Japone Tapes': '7KaFLK820wlTFBZoLO5mNf', 'Anne': '0eQNxyftmN6F08MZBYMhng', 'Emi Uruha': '7D2V0VxOvhPEprqA4EnmAr'}
ALT_ROOM = {'ja': '雨の夜の部屋。電気スタンドに照らされた机に、シンセサイザーとヘッドフォンがある',
            'en': 'A room on a rainy night. A desk lamp lights a synthesizer and headphones'}

e = html.escape


class Page:
    def __init__(self, lang, kind):
        self.ja, self.lang, self.kind = lang == 'ja', lang, kind
        self.dir = ('ja/' if self.ja else '') + ('' if kind == 'home' else kind + '/')
        self.other = ('' if self.ja else 'ja/') + self.dir.removeprefix('ja/')
        self.r = '../' * self.dir.count('/')

    def to(self, path):
        """Relative link to a page of the site, given from the root."""
        return (self.r + path) or './'

    def own(self, path=''):
        """Same, inside the language of this page."""
        return self.to(('ja/' if self.ja else '') + path)

    def t(self, ja, en):
        return ja if self.ja else en

    def img(self, name, alt='', w=None, h=None, lazy=True):
        size = f' width="{w}" height="{h or w}"' if w else ''
        return f'<img src="{self.to("assets/site/" + name + ".jpg")}" alt="{e(alt)}"{size}{" loading=lazy" if lazy else ""}>'

    # ---- shared parts
    def bar(self):
        nav = [('Music', self.own('music/'), 'music'), ('Mix', self.own('learn/#notes'), ''), ('Compose', self.own('learn/#compose'), ''),
               ('Library', self.to('ref/') if self.ja else self.own('learn/#tools'), '')]
        links = ''.join(f'<a href="{u}"{" aria-current=page" if k == self.kind else ""}>{n}</a>' for n, u, k in nav)
        lang = f'<a class="jb-l" href="{self.to(self.other)}" hreflang="{self.t("en", "ja")}" lang="{self.t("en", "ja")}">{self.t("English", "日本語")}</a>'
        # The home and music pages open with the song itself; the lesson index carries it in the bar, as the lessons do.
        song = '' if self.kind != 'learn' else (
            f'<a class="jb-s" href="{LATEST["url"]}" target="_blank" rel="noopener" aria-label="{self.t("新曲「" + LATEST["ja"] + "」を Spotify で聴く", "Play the new single " + LATEST["en"] + " on Spotify")}">{self.img(LATEST["cover"] + "-88", "", 44, lazy=False)}'
            f'<small>{self.t("制作者の新曲", "The author’s new single")}</small><span>{LATEST[self.lang]}</span><i></i></a>')
        if song:
            song = (f'<a class="jb-s jb-q" href="https://open.spotify.com/album/6tI04MeJn1tujYB3dR1GPb" target="_blank" rel="noopener" aria-label="{self.t("「明日からの花束」を Spotify で聴く", "Play Bouquet from Tomorrow on Spotify")}">{self.img("bouquet-300", "", 44, lazy=False)}'
                    f'<small>{self.t("参考曲", "Reference song")}</small><span>{self.t("明日花", "Bouquet")}</span><i></i></a>') + song
        more = f'<a href="https://open.spotify.com/album/6tI04MeJn1tujYB3dR1GPb" target="_blank" rel="noopener">▶ {self.t("参考曲 明日花を聴く", "Play Bouquet (reference song)")}</a>' if song else ''
        return (f'<header class="jb"><div class="jb-in"><a class="jb-b" href="{self.own()}">Johan Plus Kei</a>'
                f'<nav aria-label="{self.t("サイト内", "Site")}">{links}</nav>{song}{lang}<details><summary>Menu</summary><div>{links}{more}</div></details></div></header>')

    def foot(self):
        b = f'{btn("Spotify", JPK, "hot")}{btn("Apple Music", APPLE)}{btn("X", X)}{btn("Instagram", IG)}'
        side = self.t(f'<p>教材はすべて無料、広告なし、登録不要です。</p><p><a href="https://jpk.seesaa.net/">機材の記事（Seesaaブログ、広告を含みます）</a></p><p><a href="{self.to("support/#ja")}">開発を支援する</a></p><p><a href="{self.own("privacy/")}">アクセス計測と送信される情報</a></p>',
                      f'<p>All lessons, apps and plug-ins are free. No ads, no sign-up.</p><p><a href="{self.to("support/")}">Support the work</a></p><p><a href="{self.own("privacy/")}">Privacy and access counts</a></p>')
        # Loaded with the footer, so that the hand-edited lesson index gets it too.
        stats = f'<script src="{self.to("assets/site/stats.js")}" defer></script>'
        return (f'<footer class="ft"><div class="in"><div><strong>{self.t("新しい曲と教材のお知らせ", "New music and new lessons")}</strong><div class="btns">{b}</div></div>'
                f'<div>{side}<p>© 2026 Johan Plus Kei, Kazufumi Nishida</p></div></div></footer>{stats}')

    def shell(self, title, desc, body, extra=''):
        url = SITE + self.dir
        return f'''<!doctype html>
<html lang="{self.lang}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
{extra}<title>{e(title)}</title>
<meta name="description" content="{e(desc)}">
<meta name="theme-color" content="#2B3542">
<meta property="og:type" content="website">
<meta property="og:locale" content="{self.t("ja_JP", "en_US")}">
<meta property="og:site_name" content="Johan Plus Kei">
<meta property="og:title" content="{e(title)}">
<meta property="og:description" content="{e(desc)}">
<meta property="og:url" content="{url}">
<meta property="og:image" content="{SITE}assets/site/ogp.jpg">
<meta name="twitter:card" content="summary_large_image">
<link rel="canonical" href="{url}">
<link rel="alternate" hreflang="{self.lang}" href="{url}">
<link rel="alternate" hreflang="{self.t("en", "ja")}" href="{SITE + self.other}">
<link rel="alternate" hreflang="x-default" href="{SITE + (self.other if self.ja else self.dir)}">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=IBM+Plex+Mono:wght@400;500&amp;family=Inter:wght@400;700;800&amp;family=Zen+Kaku+Gothic+New:wght@400;500;700&amp;display=swap">
<link rel="stylesheet" href="{self.to("assets/site/site.css")}">
{ld()}
</head>
<body>
{self.bar()}
<main>
{body}
</main>
{self.foot()}
</body>
</html>
'''

    # ---- music data
    def names(self, artists):
        return ', '.join(a if isinstance(a, str) else a[self.lang] for a in artists)

    def title(self, r):
        return r[1] if self.ja or not r[2] else r[2]

    def cover(self, i):
        r = RELEASES[i]
        year = f'{r[4]} {r[5]}'.strip()
        return f'<a class="cov" href="{r[6]}">{self.img(r[0], "", 300)}<b>{e(self.title(r))}</b><span>{e(self.names(r[3]))}</span><span>{year}</span></a>'

    def play(self):
        return (btn('▶ ' + self.t('Spotify で聴く', 'Play on Spotify'), LATEST['url'], 'big hot') + btn(self.t('フォロー', 'Follow'), JPK, 'big') + btn('Apple Music', APPLE, 'big'))

    # ---- pages
    def home(self):
        t, L = self.t, LATEST
        y, m, d = L['date']
        hero = f'''<section class="hero"><picture><source media="(max-width:760px)" srcset="{self.to("assets/site/room-phone.jpg")}"><img src="{self.to("assets/site/room-1600.jpg")}" srcset="{self.to("assets/site/room-1600.jpg")} 1600w, {self.to("assets/site/room-2660.jpg")} 2660w" sizes="100vw" width="2660" height="1140" alt="{e(ALT_ROOM[self.lang])}" fetchpriority="high"></picture>
<div class="in"><div><h1>Johan <br>Plus Kei</h1><p class="tag">{t("人と機械が紡ぐ音楽。", "Music woven by humans and machines.")}</p><p class="lead">{t("インディーポップ、ベッドルームポップ、lofiの曲と、曲づくりを学べる無料の教材を、同じ部屋から公開しています。", "Indie pop, bedroom pop and lofi from Japan. Free lessons and plug-ins for making music come from the same room.")}</p></div>
<div class="now">{self.img(L["cover"] + "-400", t("秋風 のジャケット", "Akikaze cover art"), 112, lazy=False)}<div class="t"><small>{t(f"最新シングル {y}.{m:02}.{d:02}", f"New single, {d} October {y}")}</small><strong>{L[self.lang]}</strong><span>{L["artists"]}</span></div><div class="btns">{self.play()}</div></div></div></section>'''
        shot = self.to('assets/site/' + t('csn020-main', 'csn020-main-en') + '-1280.jpg')
        doors = f'''<div class="in doors"><article class="door"><div><h2>{t("MIXを学ぶ", "Learn mixing")}</h2><p>{t("音量、EQ、コンプ、空間、マスタリング。記事で手順を知り、判定つきのプラグインで練習します。", "Level, EQ, compression, space and mastering. Read each step in a note, then practise in a plug-in that checks your answer.")}</p><div class="btns">{btn(t("MIXの一覧", "All mixing"), self.own("learn/#notes"))}{btn(t("初級コースを始める", "Start the Basic Course"), self.to("sn/basic/0-tracks/" + t("", "en/")), "hot")}{btn(t("プラグイン", "Plug-ins"), self.own("learn/#plugins"))}</div></div><img src="{self.to("assets/site/msn040-main-1280.jpg")}" alt="{t("MSN040 Dynamics の画面", "MSN040 Dynamics")}" width="1280" height="786" loading="lazy"></article>
<article class="door"><div><h2>{t("作曲・編曲を学ぶ", "Learn composing and arranging")}</h2><p>{t("キーを見つけ、メロディーにコードを付け、曲に仕上げます。メロディーを入力できれば始められます。", "Find the key, fit chords to a melody and finish a song. If you can enter a melody, you can start.")}</p><div class="btns">{btn(t("作曲・編曲の一覧", "All composing"), self.own("learn/#compose"))}{btn(t("CSN010 から始める", "Start with CSN010"), self.to("songcraft/" + t("key-finder", "key-finder-en") + ".html"), "hot")}{btn(t("曲作りアプリ", "Songwriting apps"), self.own("learn/#songcraft"))}{btn(t("読みもの", "Reading"), self.own("learn/#reading"))}</div></div><img src="{shot}" alt="{t("CSN020 Chord Fit の画面", "CSN020 Chord Fit")}" width="1280" height="672" loading="lazy"></article></div>'''
        songs = f'''<section class="sec alt"><div class="in"><div class="h"><h2>{t("曲", "Music")}</h2><span>{t("別名義とコラボの作品も", "Including other names and collaborations")}</span></div><div class="covers">{"".join(self.cover(i) for i in HOME_SONGS)}</div><div class="more">{btn(t("音楽ページへ", "All music"), self.own("music/"))}</div></div></section>'''
        chain = ''.join(f'<a class="msn" href="{GH}{r}"><span>MSN{n}</span><strong>{e(b)}</strong></a>' for n, b, r in MSN)
        plugs = f'''<section class="sec"><div class="in"><div class="h"><h2>{t("MSNプラグイン", "MSN plug-ins")}</h2><span>{t("信号の流れ順に11本。無料の VST3 / AU", "Eleven free VST3 / AU plug-ins, in signal-flow order")}</span></div><div class="chain">{chain}<a class="msn all" href="{GH}MixStudyNote/releases/latest">{t("全部まとめて入れる", "Install them all")}</a></div></div></section>'''
        return self.shell(t('Johan Plus Kei — 音楽と、MIX・作曲を学べる無料の教材', 'Johan Plus Kei — indie pop, bedroom pop and lofi, and free music lessons'),
                          t('インディーポップ、ベッドルームポップ、lofiのプロデューサー Johan Plus Kei の公式サイト。最新曲「秋風」と、MIX・作曲・編曲を学べる無料の教材、アプリ、VST3 / AU プラグイン。',
                            'Official site of Johan Plus Kei: indie pop, bedroom pop and lofi from Japan, with free lessons, web apps and VST3 / AU plug-ins for mixing and composing.'),
                          hero + '\n' + doors + '\n' + songs + '\n' + plugs + '\n' + self.index(), self.forward())

    def forward(self):
        ids = '|'.join(OLD_IDS)
        return f'<script>/* old links to the lesson index */if(/^#({ids})$/.test(location.hash))location.replace("learn/"+location.hash)</script>\n'

    def index(self):
        t = self.t
        n = counts(self.lang)
        learn = lambda x: self.own('learn/' + x)
        row = lambda a, k, d, u: f'<a class="row" href="{u}"><strong>{a}</strong><em>{k}</em><span>{d}</span></a>'
        cols = [
            (t('スタディノート（MIX）', 'Study notes (mixing)'), [
                (t('初級コース', 'Basic'), n['basic'], t('作業の流れ順に、簡易MIXを1曲', 'One simple mix, in working order'), learn('?course=basic#notes')),
                (t('中級コース', 'Intermediate'), n['intermediate'], t('パラメーターの意味とTips', 'What the parameters mean, with tips'), learn('?course=intermediate#notes')),
                (t('上級コース', 'Advanced'), n['advanced'], t('エフェクターの内部構造', 'How effects work inside'), learn('?course=advanced#notes')),
                (t('マスタリング編', 'Mastering'), n['mastering'], t('2MIXを配信用に仕上げる', 'Finish a stereo mix for streaming'), learn('?course=mastering#notes'))]),
            (t('作曲・編曲とエフェクター', 'Composing and effects'), [
                (t('練習 CSN', 'Practice: CSN'), n['csn'], t('キー、コード付け、メロディー、ピアノ', 'Key, chords, melody, piano'), learn('#csn')),
                (t('曲作り Songcraft', 'Songwriting: Songcraft'), n['songcraft'], t('8小節から1コーラスへ。MIDIで書き出し', 'From 8 bars to a chorus, with MIDI export (in Japanese)'), learn('#songcraft')),
                (t('読みもの', 'Reading'), n['comp'] + n['arr'] + n['vox'], t('コード、メロディー、編曲、ボーカル', 'Chords, melody, arranging, vocals (in Japanese)'), learn('#reading')),
                ('Anatomy Lab', n['anatomy'], t('リバーブ、EQ、コンプ、ディレイの中身を見る', 'Look inside reverb, EQ, compression and delay'), learn('#p-anatomy'))]),
            (t('資料', 'Reference (in Japanese)'), [
                (t('録音と機材', 'Recording and gear'), n['rec'], t('マイク、スピーカー、ケーブル', 'Microphones, speakers, cables'), learn('#tools')),
                (t('音の基礎と単位', 'Sound basics and units'), n['basicref'], t('デジタル、音量、倍音、音律', 'Digital audio, loudness, harmonics, tuning'), learn('#tools')),
                (t('音色と空間', 'Tone and space'), n['tone'], t('シンセ、立体音響', 'Synths and spatial audio'), learn('#tools')),
                (t('用語・AI・歴史', 'Terms, AI and history'), n['misc'], t('用語の違い、AIの権利、機材史', 'Terminology, AI and rights, gear history'), learn('#tools'))])]
        body = ''.join(f'<div><h3>{h}</h3>{"".join(row(*r) for r in rows)}</div>' for h, rows in cols)
        return f'<section class="sec alt" id="index"><div class="in"><div class="h"><h2>{t("全教材の一覧", "Everything to learn from")}</h2></div><div class="idx">{body}</div></div></section>'

    def music(self):
        t, L = self.t, LATEST
        y, m, d = L['date']
        big = f'''<div class="alt" style="background:#11161E"><div class="in lead2">{self.img(L["cover"] + "-1000", t("秋風 のジャケット", "Akikaze cover art"), 1000, lazy=False)}<div><h1>Johan Plus Kei</h1><p class="bio">{t("インディーポップ、ベッドルームポップ、lofiを作る日本のプロデューサー。人と機械が紡ぐ音楽。", "Indie pop, bedroom pop and lofi from Japan. Music woven by humans and machines.")}</p><span class="new">{t(f"最新シングル {y}.{m:02}.{d:02}", f"New single, {d} October {y}")}</span><strong>{L[self.lang]}</strong><span class="cr">{L["artists"]}<br>feat. {L["feat"]}</span><div class="btns">{self.play()}</div></div></div></div>'''
        def first(i, genre, url):
            r = RELEASES[i]
            return f'<article class="first">{self.img(r[0], self.title(r) + t(" のジャケット", " cover art"), 300)}<div><small>{genre[self.lang]}</small><strong>{e(self.title(r))}</strong><span>{e(self.names(r[3]))} {r[4]}</span>{btn("▶ " + t("Spotify で聴く", "Play on Spotify"), url or r[6])}</div></article>'
        start = f'''<section class="sec"><div class="in"><div class="h"><h2>{t("最初に聴く2曲", "Start here")}</h2><span>{t("歌ものとlofi、2つの面から", "Two tracks, two sides")}</span></div><div class="two">{"".join(first(*f) for f in FIRST)}</div><div class="follow"><p>{t("気に入ったら Johan Plus Kei をフォローしてください。新しい曲が Spotify に届きます。", "Like what you hear? Follow Johan Plus Kei and new songs will reach you on Spotify.")}</p>{btn(t("Spotify でフォロー", "Follow on Spotify"), JPK, "hot")}</div></div></section>'''
        disc = f'''<section class="sec alt"><div class="in"><div class="h"><h2>{t("作品", "Releases")}</h2></div><div class="covers disc">{"".join(self.cover(i) for i in range(len(RELEASES)))}</div><div class="more">{btn(t("すべての作品を Spotify で見る", "See all releases on Spotify"), JPK)}</div></div></section>'''
        who = lambda n, dsc, img, u: f'<a class="who" href="{u}">{self.img(img, "", 72)}<span><strong>{n}</strong><span>{dsc}</span></span></a>'
        ppl = f'''<section class="sec"><div class="in ppl"><div><div class="h"><h2>{t("別名義", "Also releasing as")}</h2></div>{who("Lofi Code", "chillhop / lofi", "sunset-300", SP + "0hN7R2V5fDcUeUkX8rcuE5")}{who("Kaz.N", "Midnight Frog", "frog-300", SP + "16zM3JC9ppUXzjYwxOyCOL")}{who("Japone Tapes", t("秋風", "Akikaze"), "akikaze-400", SP + "7KaFLK820wlTFBZoLO5mNf")}</div><div><div class="h"><h2>{t("コラボレーション", "Collaborations")}</h2></div>{who("Anne", "fuwari, What Should I Do?, Anne First Lofi Vocal", "anne-first-300", SP + "0eQNxyftmN6F08MZBYMhng")}{who(t("えみうる羽 Emi Uruha", "Emi Uruha えみうる羽"), t("明日からの花束", "Bouquet from Tomorrow"), "bouquet-300", SP + "7D2V0VxOvhPEprqA4EnmAr")}</div></div></section>'''
        dl = [(t('ジャンル', 'Genre'), t('インディーポップ、ベッドルームポップ、lofi', 'Indie pop, bedroom pop, lofi')),
              (t('まず聴く曲', 'Listen first'), t('秋風、Sunset Below the Waves', 'Akikaze, Sunset Below the Waves')),
              (t('連絡先', 'Contact'), f'<a href="{X}">X @johanpluskei</a> / <a href="{IG}">Instagram @johanpluskei</a>')]
        epk = f'''<section class="epk sec" id="press"><div class="in">{self.img("avatar-900", t("夕暮れの街が見える窓辺に置かれたシンセサイザー", "A synthesizer by a window overlooking the city at dusk"), 900)}<div><h2>{t("レーベル、メディアの方へ", "For labels and press")}</h2><p>{t("Johan Plus Kei は、日本のプロデューサー、ミックスエンジニア、音楽テクノロジー講師 Kazufumi Nishida のメインプロジェクトです。このサイトで公開している無料のMIX・作曲ツールも制作しています。", "Johan Plus Kei is the main project of Kazufumi Nishida, a producer, mix engineer and music technology teacher in Japan. Kazufumi also builds the free mixing and composition tools on this site.")}</p><dl>{"".join(f"<dt>{a}</dt><dd>{b}</dd>" for a, b in dl)}</dl><div class="btns">{btn(t("教材とツールを見る", "See the studio tools"), self.own("learn/"))}</div></div></div></section>'''
        return self.shell(t('Music — Johan Plus Kei', 'Music — Johan Plus Kei'),
                          t('Johan Plus Kei の作品一覧。最新シングル「秋風」、最初に聴く2曲、別名義の Lofi Code・Kaz.N・Japone Tapes、Anne・えみうる羽とのコラボレーション。',
                            'Music by Johan Plus Kei: the new single Akikaze, two tracks to start with, releases as Lofi Code, Kaz.N and Japone Tapes, and work with Anne and Emi Uruha.'),
                          '\n'.join((big, start, disc, ppl, epk)))

    def privacy(self):
        t = self.t
        link = lambda text, url: f'<a href="{url}">{text}</a>'
        goat = link('GoatCounter', 'https://www.goatcounter.com/help/privacy')
        parts = [
            (t('アクセス数の計測', 'Counting visits'), t(
                f'<p>どのページと曲が役に立っているかを知るために、{goat} で訪問を数えています。Cookie は使いません。</p>'
                '<ul><li>送る情報：ページのアドレスと題名、どこから来たか、画面の幅、ブラウザの種類、IPアドレス。</li>'
                '<li>曲、SNS、ブログ、支援、ダウンロードへのリンクを押したときは、そのリンクの種類も送ります。</li>'
                '<li>IPアドレスは、国の判定と、同じ人を二重に数えないために使われます。GoatCounter の説明では、メモリーに最長8時間置かれ、保存はされません。</li></ul>',
                f'<p>To learn which pages and songs are useful, visits are counted with {goat}. It uses no cookies.</p>'
                '<ul><li>What is sent: the page address and title, where you came from, your screen width, your browser type and your IP address.</li>'
                '<li>When you follow a link to music, a social profile, the blog, a tip or a download, the kind of link is sent too.</li>'
                '<li>The IP address is used to work out the country and to avoid counting one person twice. GoatCounter states that it is held in memory for up to eight hours and never stored.</li></ul>')
             + f'<p id="count-state" role="status"></p><div class="btns"><button class="btn" id="count-switch" type="button">{t("このブラウザを数えない", "Do not count this browser")}</button></div>'),
            (t('ほかのサービスに送られる情報', 'What other services receive'), t(
                f'<ul><li>文字の表示：{link("Google Fonts", "https://policies.google.com/privacy?hl=ja")} から書体を読み込むため、IPアドレスとブラウザの種類が Google に届きます。</li>'
                f'<li>Spotify の再生画面：教材の一覧と支援のページに埋め込んでいます。表示すると {link("Spotify", "https://www.spotify.com/legal/privacy-policy/")} に接続し、Spotify が Cookie を使うことがあります。</li>'
                f'<li>サイトの置き場所：{link("GitHub Pages", "https://docs.github.com/en/pages/getting-started-with-github-pages/what-is-github-pages")} は、安全のために訪問者のIPアドレスを記録します。</li></ul>',
                f'<ul><li>Fonts: typefaces are loaded from {link("Google Fonts", "https://policies.google.com/privacy")}, so Google receives your IP address and browser type.</li>'
                f'<li>Spotify player: it is embedded in the lesson index and the support page. Showing it connects to {link("Spotify", "https://www.spotify.com/legal/privacy-policy/")}, which may use cookies.</li>'
                f'<li>Hosting: {link("GitHub Pages", "https://docs.github.com/en/pages/getting-started-with-github-pages/what-is-github-pages")} logs visitors’ IP addresses for security.</li></ul>')),
            (t('このブラウザの中だけに残るもの', 'What stays in your browser'), t(
                '<p>練習の記録、作った曲、言語などの設定は、このブラウザの中に保存します。教材やアプリで開いた音声ファイルやMIDIファイル、マイクの音も、このブラウザの中で処理し、送信しません。</p>',
                '<p>Practice records, songs you make and settings such as language are saved in this browser. Audio and MIDI files you open in the lessons and apps, and microphone input, are processed in this browser and not sent anywhere.</p>')),
            (t('問い合わせ', 'Contact'), f'<p>{link("X @johanpluskei", X)}{t("、", " or ")}{link("Instagram @johanpluskei", IG)}</p>')]
        body = ''.join(f'<h2>{h}</h2>{b}' for h, b in parts)
        words = json.dumps({'on': t('いまは、このブラウザの訪問を数えています。', 'Visits from this browser are being counted.'),
                            'off': t('いまは、このブラウザの訪問を数えていません。', 'Visits from this browser are not counted.'),
                            'stop': t('このブラウザを数えない', 'Do not count this browser'), 'start': t('このブラウザも数える', 'Count this browser again')}, ensure_ascii=False)
        # 'skipgc' is the key that GoatCounter's own script checks before it counts.
        script = f'''<script>(function(){{var W={words},b=document.getElementById("count-switch"),p=document.getElementById("count-state");
function off(){{try{{return localStorage.getItem("skipgc")==="t"}}catch(e){{return false}}}}
function show(){{p.textContent=off()?W.off:W.on;b.textContent=off()?W.start:W.stop}}
b.onclick=function(){{try{{off()?localStorage.removeItem("skipgc"):localStorage.setItem("skipgc","t")}}catch(e){{}}show()}};show()}})()</script>'''
        head = t('アクセス計測と送信される情報', 'Privacy and access counts')
        return self.shell(f'{head} — Johan Plus Kei',
                          t('Johan Plus Kei のサイトが送信する情報と、アクセス計測の止め方。', 'What this site sends, to whom, and how to opt out of access counting.'),
                          f'<div class="in doc"><h1>{head}</h1>{body}<p class="d">{t("2026年12月", "December 2026")}</p></div>{script}')


def btn(text, href, kind=''):
    return f'<a class="{("btn " + kind).strip()}" href="{href}">{text}</a>'


def ld():
    data = {'@context': 'https://schema.org', '@type': 'MusicGroup', 'name': 'Johan Plus Kei', 'url': SITE,
            'genre': ['Indie pop', 'Bedroom pop', 'Lofi'], 'image': SITE + 'assets/site/avatar-900.jpg', 'sameAs': [JPK, APPLE, X, IG]}
    return '<script type="application/ld+json">' + json.dumps(data, ensure_ascii=False) + '</script>'


def counts(lang):
    """Counts taken from the site itself, so the list never goes stale."""
    notes = lambda pattern: sum('http-equiv="refresh"' not in f.read_text() for f in (ROOT / 'sn').glob(pattern))
    n = {c: notes(c + '/*/index.html') for c in ('basic', 'intermediate', 'advanced')}
    n['mastering'] = notes('mastering/*/*/index.html')
    page = (ROOT / Page(lang, 'learn').dir / 'index.html').read_text()
    for g, body in re.findall(r'data-group="(\w+)">(.*?)</p>', page, re.S):
        n['basicref' if g == 'basic' else g] = body.count('class="chip"')
    n['csn'] = page.count('<div class="csn">')
    n['songcraft'] = page.count('<a class="tool"')
    n['anatomy'] = page[page.index('id="p-anatomy"'):page.index('id="notes"')].count('<a class="app"')
    return n


def fill(text, name, value):
    out, k = re.subn(rf'(<!-- site:{name} -->).*?(<!-- /site:{name} -->)', lambda m: m[1] + value + m[2], text, flags=re.S)
    assert k == 1, name
    return out


def bar_js():
    data = json.dumps({k: LATEST[k] for k in ('ja', 'en', 'cover', 'url')}, ensure_ascii=False)
    return (ROOT / '_src/site/bar.js').read_text().replace('/*LATEST*/{}', data)


def stats_js():
    names = {url.rsplit('/', 1)[-1]: ja if not en else en for _, ja, en, _, _, _, url in RELEASES}
    names |= {url.rsplit('/', 1)[-1]: RELEASES[i][2] or RELEASES[i][1] for i, _, url in FIRST if url}
    names |= {LATEST['url'].rsplit('/', 1)[-1]: next(r[2] or r[1] for r in RELEASES if r[1] == LATEST['ja'])}
    names |= {i: n + ' (artist)' for n, i in ARTISTS.items()}
    src = (ROOT / '_src/site/stats.js').read_text()
    return src.replace("/*CODE*/''", json.dumps(GOATCOUNTER)).replace('/*NAMES*/{}', json.dumps(names, ensure_ascii=False))


def sitemap():
    """Every page meant to be found: no drafts, redirects or pages marked noindex."""
    urls = []
    for f in ROOT.rglob('*.html'):
        path = f.relative_to(ROOT).as_posix()
        if any(part.startswith(('_', '.')) for part in path.split('/')) or path.startswith('reverb-lab-dev/'):
            continue
        text = f.read_text()
        if 'http-equiv="refresh"' in text or 'noindex' in text:
            continue
        urls.append(SITE + path.removesuffix('index.html'))
    rows = ''.join(f'<url><loc>{e(u)}</loc></url>\n' for u in sorted(urls))
    return f'<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n{rows}</urlset>\n'


if __name__ == '__main__':
    (ROOT / 'assets/site/bar.js').write_text(bar_js())
    (ROOT / 'assets/site/stats.js').write_text(stats_js())
    for lang in ('en', 'ja'):
        for kind in ('learn', 'home', 'music', 'privacy'):
            p = Page(lang, kind)
            f = ROOT / p.dir / 'index.html'
            if kind == 'learn':
                s = fill(fill(f.read_text(), 'bar', p.bar()), 'foot', p.foot())
            else:
                f.parent.mkdir(parents=True, exist_ok=True)
                s = getattr(p, kind)()
            f.write_text(s)
            print(p.dir + 'index.html', len(s))
    (ROOT / 'sitemap.xml').write_text(sitemap())
