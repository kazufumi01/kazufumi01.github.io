#!/usr/bin/env python3
"""POP theme for the Study Note pages: swap the paper-and-ink palette for bright colours, rounded type and
chunkier controls. Edits note-kit/sn.css and the colours hard-coded in note-kit/sn-*.js. Run from the repo root."""
import glob, re
MAP = {
 '#2b2722': '#1e1b3a',  # ink
 '#a5472a': '#ff4757',  # accent (red) -> hot pink
 '#2c4a6e': '#2f6bff', '#2f5d8a': '#2f6bff', '#3d5a80': '#2f6bff',  # blue -> electric blue
 '#3c7a3c': '#12b886', '#5d7a4a': '#12b886', '#6b8a3a': '#12b886',  # green -> mint
 '#8a5a2b': '#ff9f1c', '#b8922c': '#ff9f1c', '#d8b24a': '#ffb020', '#f0b35a': '#ffc857',
 '#776d60': '#6b6889', '#8a7f70': '#7a76a0', '#8a8073': '#8f8bb3', '#9c9282': '#9b97c0', '#c2b8a6': '#bdb7e3',
 '#aea493': '#b3acd9', '#c9bda6': '#c8c1ee', '#d9cfbb': '#d4cef3', '#c4ad82': '#b9b0f0', '#d2c6af': '#d9d3f5',
 '#e2d8c4': '#e3def8', '#e5dbc8': '#e8e4fb', '#e7dfcf': '#eeeafb', '#eee7d8': '#eeeafb', '#efe7d6': '#eeeafb',
 '#ece4d3': '#eeeafb', '#ebe2cf': '#eeeafb', '#efe8d8': '#ffffff', '#efe3bd': '#fff2a8', '#e2d2b0': '#ffe9f1',
 '#f4eee0': '#f6f4ff', '#f4ead0': '#fff6d6', '#f3dcc9': '#ffe1ec', '#f3dcd2': '#ffe1ec', '#f1ebdd': '#f1eeff',
 '#fbf8f0': '#ffffff', '#fffdf7': '#ffffff', '#f8f3e8': '#ffffff',
}
def recolor(s):
    return re.sub(r'#[0-9a-fA-F]{6}\b', lambda m: MAP.get(m.group(0).lower(), m.group(0)), s)

CSS_TOP = '@import url("https://fonts.googleapis.com/css2?family=Zen+Maru+Gothic:wght@500;700;900&family=M+PLUS+1+Code:wght@400;600&display=swap");\n'
CSS_POP = '''
/* ===== POP theme (2026-12-15) ===== */
:root{--paper:#f4f1ff;--page:#ffffff;--ink:#1e1b3a;--muted:#6b6889;--line:#d9d3f5;--rule:#ecE8ff;--blue:#2f6bff;--red:#ff4757;--hl:#fff2a8;--kraft:#ffe9f1;--kline:#b9b0f0;--solo:#ffb020;--mint:#12b886;
--serif:"Zen Maru Gothic","Hiragino Maru Gothic ProN","Hiragino Sans",system-ui,sans-serif;--ui:"Zen Maru Gothic","Hiragino Maru Gothic ProN","Hiragino Sans","Noto Sans JP",system-ui,sans-serif;--mono:"M PLUS 1 Code","IBM Plex Mono",ui-monospace,Menlo,monospace}
body{background:radial-gradient(circle at 8% 0%,#ffe1ec 0,transparent 32%),radial-gradient(circle at 100% 100%,#dff4ff 0,transparent 38%),var(--paper);font-weight:500}
.sn-head{background:#fff;border-bottom:3px solid var(--ink);box-shadow:0 3px 0 #ff4757}
.sn-course b{font-weight:900;font-size:16px}
.sn-flow li::before{border:2px solid var(--kline);font-weight:700}
.sn-flow li.cur::before{background:var(--red)!important;border-color:var(--ink)!important;color:#fff!important;transform:translateX(-50%) scale(1.25)}
.sn-flow li.done::before{background:var(--mint)!important;border-color:var(--mint)!important;color:#fff!important}
.sn-card{border:2.5px solid var(--ink)!important;border-radius:18px!important;box-shadow:5px 5px 0 var(--ink)!important;background:#fff!important}
.sn-card h1{font-weight:900;font-size:23px;letter-spacing:.01em}
.sn-eyebrow{display:inline-block;background:var(--ink);color:#fff;border-radius:999px;padding:1px 10px;letter-spacing:.06em}
.sn-goal{background:linear-gradient(90deg,#ffe1ec,#fff2a8);border-left:0;border-radius:12px;border:2px solid var(--ink)}
.sn-goal strong{color:var(--ink)}
.sn-goal b{background:linear-gradient(transparent 55%,#ffd23f 55%)}
.sn-note{border:2px dashed var(--kline);border-radius:12px;background:#f8f6ff}
.sn-step{border-radius:12px}
.sn-step .no{border:2px solid var(--ink);font-weight:700}
.sn-step.on .no{background:var(--red);color:#fff}
.sn-step.ok .no{background:var(--mint);color:#fff;border-color:var(--mint)}
.sn-row .v{border-radius:6px;font-weight:600}
.sn-btn{border:2px solid var(--ink)!important;border-radius:999px!important;font-weight:700;padding:4px 14px!important;box-shadow:2px 2px 0 var(--ink);transition:transform .08s,box-shadow .08s}
.sn-btn:active{transform:translate(2px,2px);box-shadow:none}
.sn-btn.pri,.sn-btn[aria-pressed="true"]{background:var(--red)!important;color:#fff!important}
.sn-btn.hot,.sn-knob.hot label{outline:3px solid #ffd23f;outline-offset:2px}
.sn-bar select{border:2px solid var(--ink);border-radius:999px;padding:3px 8px;font-weight:700}
.sn-bar h2{font-weight:900}
.sn-disp{border-radius:14px;overflow:hidden}
.sn-knob .val{font-weight:600}
.sn-back{border-width:2.5px;box-shadow:3px 3px 0 var(--ink);background:#fff2a8}
.sn-back:hover,.sn-back:focus-visible{background:var(--red);color:#fff}
.sn-foot{color:var(--muted)}
'''
css = 'note-kit/sn.css'
s = open(css).read()
if 'POP theme' not in s:
    s = CSS_TOP + recolor(s) + CSS_POP
    open(css, 'w').write(s)
n = 0
for p in sorted(glob.glob('note-kit/sn-*.js')):
    s = open(p).read(); t = recolor(s)
    if t != s: open(p, 'w').write(t); n += 1
print('recoloured', n, 'panel files')
