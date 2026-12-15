#!/usr/bin/env python3
"""Study Note themes: rounded POP layout + one of several palettes.
usage: theme.py <theme> <src_note_kit_dir> <dst_note_kit_dir>
Colours in the panels are mapped by role (ink, red accent, blue, green, orange, grey, lines, faces), so the
colour names used in the notes (赤・青・緑・灰・黒) stay true in every palette."""
import glob, os, re, shutil, sys

ROLES = {
 'ink': ['#2b2722'], 'red': ['#a5472a'], 'blue': ['#2c4a6e', '#2f5d8a', '#3d5a80'],
 'green': ['#3c7a3c', '#5d7a4a', '#6b8a3a'], 'orange': ['#8a5a2b', '#b8922c', '#d8b24a', '#f0b35a'],
 'muted': ['#776d60', '#8a7f70', '#8a8073'], 'grey': ['#9c9282', '#c2b8a6', '#aea493'],
 'line2': ['#c9bda6', '#d9cfbb', '#c4ad82', '#d2c6af'],
 'line': ['#e2d8c4', '#e5dbc8', '#e7dfcf', '#eee7d8', '#efe7d6', '#ece4d3', '#ebe2cf', '#f1ebdd'],
 'card': ['#efe8d8', '#fbf8f0', '#fffdf7', '#f8f3e8'], 'tint': ['#f4eee0'],
 'hl': ['#efe3bd', '#f4ead0'], 'goal1': ['#e2d2b0'], 'redtint': ['#f3dcc9', '#f3dcd2'],
}
THEMES = {
 'paper': dict(name='元の配色（紙とインク）', paper='#efe8d8', bg1='#f6efdf', bg2='#e9e0cc', ink='#2b2722', red='#a5472a', blue='#2c4a6e', green='#5d7a4a',
               orange='#b8922c', muted='#776d60', grey='#9c9282', line2='#c9bda6', line='#e7dfcf', card='#fbf8f0', tint='#f4eee0',
               hl='#efe3bd', goal1='#e2d2b0', goal2='#efe3bd', redtint='#f3dcc9', marker='#e8c66a', shadow='#2b2722', head='#a5472a'),
 'lavender': dict(name='ラベンダー×赤', paper='#f4f1ff', bg1='#ffe1ec', bg2='#dff4ff', ink='#1e1b3a', red='#ff4757', blue='#2f6bff', green='#12b886',
               orange='#ff9f1c', muted='#6b6889', grey='#9b97c0', line2='#c8c1ee', line='#eeeafb', card='#ffffff', tint='#f6f4ff',
               hl='#fff2a8', goal1='#ffe1ec', goal2='#fff2a8', redtint='#ffe1ec', marker='#ffd23f', shadow='#1e1b3a', head='#ff4757'),
 'mint': dict(name='ミント×コーラル', paper='#e9faf3', bg1='#fff0e8', bg2='#d6f5ff', ink='#11283b', red='#ff5a4e', blue='#1f7aec', green='#0fa37f',
               orange='#ffa62b', muted='#5b7080', grey='#98aab3', line2='#b9dccf', line='#dff2ea', card='#ffffff', tint='#f1fbf7',
               hl='#fff3a3', goal1='#d4f7e8', goal2='#fff3a3', redtint='#ffe3df', marker='#ffd84d', shadow='#11283b', head='#0fa37f'),
 'retro': dict(name='クリーム×レトロポップ', paper='#fff4dc', bg1='#ffd9e4', bg2='#cdeefb', ink='#1b2a4a', red='#ef476f', blue='#118ab2', green='#06a77d',
               orange='#f4a300', muted='#6e6a5e', grey='#a9a28f', line2='#e6d3a8', line='#f5e9cc', card='#fffaf0', tint='#fff7e6',
               hl='#ffe08a', goal1='#ffd9e4', goal2='#ffe08a', redtint='#ffdbe5', marker='#ffd166', shadow='#1b2a4a', head='#118ab2'),
 'sky': dict(name='スカイ×オレンジ', paper='#eaf4ff', bg1='#fff1d6', bg2='#dcecff', ink='#0f1e3d', red='#ff4d4d', blue='#3a6dff', green='#1fb5a0',
               orange='#ff9500', muted='#5d6b85', grey='#9aa8c0', line2='#bfd3f2', line='#e3eefc', card='#ffffff', tint='#f3f8ff',
               hl='#ffe9a3', goal1='#dcecff', goal2='#ffe9a3', redtint='#ffe0e0', marker='#ffc83d', shadow='#0f1e3d', head='#ff9500'),
}
FONTS = '@import url("https://fonts.googleapis.com/css2?family=Zen+Maru+Gothic:wght@500;700;900&family=M+PLUS+1+Code:wght@400;600&display=swap");\n'
POP = '''
/* ===== POP layout + palette: {name} ===== */
:root{{--paper:{paper};--page:{card};--ink:{ink};--muted:{muted};--line:{line2};--rule:{line};--blue:{blue};--red:{red};--hl:{hl};--kraft:{goal1};--kline:{line2};--solo:{orange};--mint:{green};
--serif:"Zen Maru Gothic","Hiragino Maru Gothic ProN","Hiragino Sans",system-ui,sans-serif;--ui:"Zen Maru Gothic","Hiragino Maru Gothic ProN","Hiragino Sans","Noto Sans JP",system-ui,sans-serif;--mono:"M PLUS 1 Code","IBM Plex Mono",ui-monospace,Menlo,monospace}}
body{{background:radial-gradient(circle at 8% 0%,{bg1} 0,transparent 32%),radial-gradient(circle at 100% 100%,{bg2} 0,transparent 38%),var(--paper);font-weight:500}}
.sn-head{{background:{card};border-bottom:3px solid var(--ink);box-shadow:0 3px 0 {head}}}
.sn-course b{{font-weight:900;font-size:16px}}
.sn-flow li::before{{border:2px solid var(--kline);font-weight:700}}
.sn-flow li.cur::before{{background:var(--red)!important;border-color:var(--ink)!important;color:#fff!important;transform:translateX(-50%) scale(1.25)}}
.sn-flow li.done::before{{background:var(--mint)!important;border-color:var(--mint)!important;color:#fff!important}}
.sn-card{{border:2.5px solid var(--ink)!important;border-radius:18px!important;box-shadow:5px 5px 0 {shadow}!important;background:{card}!important}}
.sn-card h1{{font-weight:900;font-size:23px;letter-spacing:.01em}}
.sn-eyebrow{{display:inline-block;background:var(--ink);color:#fff;border-radius:999px;padding:1px 10px;letter-spacing:.06em}}
.sn-goal{{background:linear-gradient(90deg,{goal1},{goal2});border-radius:12px;border:2px solid var(--ink)}}
.sn-goal strong{{color:var(--ink)}}
.sn-goal b{{background:linear-gradient(transparent 55%,{marker} 55%)}}
.sn-note{{border:2px dashed var(--kline);border-radius:12px;background:{tint}}}
.sn-step{{border-radius:12px}}
.sn-step .no{{border:2px solid var(--ink);font-weight:700}}
.sn-step.on .no{{background:var(--red);color:#fff}}
.sn-step.ok .no{{background:var(--mint);color:#fff;border-color:var(--mint)}}
.sn-row .v{{border-radius:6px;font-weight:600}}
.sn-btn{{border:2px solid var(--ink)!important;border-radius:999px!important;font-weight:700;padding:4px 14px!important;box-shadow:2px 2px 0 var(--ink);transition:transform .08s,box-shadow .08s;background:{card}}}
.sn-btn:active{{transform:translate(2px,2px);box-shadow:none}}
.sn-btn.pri,.sn-btn[aria-pressed="true"]{{background:var(--red)!important;color:#fff!important}}
.sn-btn.hot,.sn-knob.hot label{{outline:3px solid {marker};outline-offset:2px}}
.sn-bar select{{border:2px solid var(--ink);border-radius:999px;padding:3px 8px;font-weight:700;background:{card}}}
.sn-bar h2{{font-weight:900}}
.sn-disp{{border-radius:14px;overflow:hidden}}
.sn-knob .val{{font-weight:600}}
.sn-back{{border-width:2.5px;box-shadow:3px 3px 0 var(--ink);background:{hl}}}
.sn-back:hover,.sn-back:focus-visible{{background:var(--red);color:#fff}}
.sn-foot{{color:var(--muted)}}
'''

LITE = """
/* ===== POP lite: 元のデザイン＋少しメリハリ ===== */
.sn-head{border-bottom:2px solid var(--ink)}
.sn-flow li.cur::before{transform:translateX(-50%) scale(1.15)}
.sn-flow li.done::before{background:#5d7a4a;border-color:#5d7a4a;color:#fff}
.sn-card{border:1.5px solid #b9ab8f;border-radius:8px}
.sn-card h1{font-size:23px;letter-spacing:.02em}
.sn-goal{border-left-width:5px;border-radius:0 6px 6px 0}
.sn-goal strong{font-size:13px}
.sn-goal b{background:linear-gradient(transparent 60%,#e8c66a 60%)}
.sn-step .no{border-width:1.5px}
.sn-step.on .no{transform:scale(1.12)}
.sn-step.ok .no{background:#5d7a4a;border-color:#5d7a4a;color:#fff}
.sn-btn{border-color:#a89a80;border-radius:4px;font-weight:600}
.sn-btn.pri{background:var(--red);border-color:var(--red);color:#fff}
.sn-row .v{border-radius:3px;font-weight:600}
.sn-disp{background:#fff}
"""

def mapping(t):
    m = {}
    for role, olds in ROLES.items():
        for o in olds: m[o] = t[role]
    return m

def build(key, src, dst):
    if key.startswith('lite'):  # 元の sn.css ＋ LITE（lite-font は新書体も入れる）
        if os.path.abspath(src) != os.path.abspath(dst):
            shutil.rmtree(dst, ignore_errors=True); shutil.copytree(src, dst)
        css = os.path.join(dst, 'sn.css'); s = open(css).read().split('\n/* ===== POP')[0]
        if s.startswith('@import'): s = s.split('\n', 1)[1]
        font = ''
        if key == 'lite-font':
            s = FONTS + s
            font = ':root{--serif:"Zen Maru Gothic","Hiragino Maru Gothic ProN",system-ui,sans-serif;--ui:"Zen Maru Gothic","Hiragino Maru Gothic ProN","Hiragino Sans","Noto Sans JP",system-ui,sans-serif;--mono:"M PLUS 1 Code","IBM Plex Mono",ui-monospace,Menlo,monospace}\nbody{font-weight:500}\n'
        open(css, 'w').write(s + LITE + font)
        for p in glob.glob(os.path.join(dst, 'sn-*.js')):  # グラフ内の生成り色を白に
            j = open(p).read(); open(p, 'w').write(re.sub(r'#(fbf8f0|fffdf7|f4eee0)\b', '#ffffff', j, flags=re.I))
        return
    flat = key.endswith('-flat'); key = key.replace('-flat', '')
    t = THEMES[key]; m = mapping(t)
    rc = lambda s: re.sub(r'#[0-9a-fA-F]{6}\b', lambda x: m.get(x.group(0).lower(), x.group(0)), s)
    if os.path.abspath(src) != os.path.abspath(dst):
        shutil.rmtree(dst, ignore_errors=True); shutil.copytree(src, dst)
    css = os.path.join(dst, 'sn.css'); s = open(css).read()
    s = s.split('\n/* ===== POP')[0]
    if s.startswith('@import'): s = s.split('\n', 1)[1]
    pop = POP.format(**t)
    if flat:  # 影なし：オフセット影・押下時の沈み込みを外す
        pop = pop.replace(';transition:transform .08s,box-shadow .08s', '')
        pop = re.sub(r';?box-shadow:[^;}]+', '', pop)
        pop = pop.replace('.sn-btn:active{transform:translate(2px,2px)}\n', '')
    open(css, 'w').write(FONTS + rc(s) + pop)
    for p in glob.glob(os.path.join(dst, 'sn-*.js')):
        s = open(p).read(); open(p, 'w').write(rc(s))

if __name__ == '__main__':
    build(sys.argv[1], sys.argv[2], sys.argv[3])
