"""Kiran, the Autoprism mascot: one body, face and palette shared by every pose.

Regenerate the SVGs after a change:  python3 scripts/mascot.py public/brand/mascot
See docs/MASCOT.md for the name, poses and rules."""
import os, sys
OUT = sys.argv[1]
INK = '#0B1A47'
STOPS = [(0.12, '#4154F9'), (0.5, '#7B2FF0'), (0.8, '#DE1885'), (1, '#F68D4C')]
GLINT = '#FFB547'
CHEEK = '#FF8FB8'
TONGUE = '#FF6F91'

BODY = 'M100.5,57.4 Q120,18 139.5,57.4 L196.7,173.1 Q210,200 180,200 L60,200 Q30,200 43.3,173.1 Z'
SHEEN = 'M108.6,61.4 L51.4,177.1 L69.2,174.7 L105.9,77.9 Z'

def defs(gid):
    s = ''.join(f'<stop offset="{o}" stop-color="{c}"/>' for o, c in STOPS)
    return f'<defs><linearGradient id="{gid}" gradientUnits="userSpaceOnUse" x1="34" y1="96" x2="206" y2="176">{s}</linearGradient></defs>'

def arm(d, hand):
    hx, hy = hand
    return (f'<path d="{d}" fill="none" stroke="{INK}" stroke-width="9" stroke-linecap="round"/>'
            f'<circle cx="{hx}" cy="{hy}" r="7.5" fill="{INK}"/>')

ARMS = {
    'downL': arm('M60,152 Q40,155 30,169', (28, 172)),
    'downR': arm('M180,152 Q200,155 210,169', (212, 172)),
    'waveR': arm('M180,150 Q202,142 208,118', (209, 113)),
    'upL': arm('M60,150 Q38,134 34,108', (33, 103)),
    'upR': arm('M180,150 Q202,134 206,108', (207, 103)),
    'earL': arm('M60,150 Q48,138 60,126', (61, 123)),
    'oopsL': arm('M60,150 Q42,142 44,124', (44, 120)),
    'oopsR': arm('M180,150 Q198,142 196,124', (196, 120)),
    'shieldL': arm('M60,152 Q94,170 132,173', (133, 173)),
    'shieldR': arm('M180,150 Q192,160 180,170', (179, 171)),
    'lensR': arm('M180,150 Q190,152 190,146', (190, 145)),
}

EYES = {
    'open': (f'<ellipse cx="101" cy="122" rx="13" ry="15" fill="#fff"/><ellipse cx="139" cy="122" rx="13" ry="15" fill="#fff"/>'
             f'<circle cx="103" cy="125" r="8" fill="{INK}"/><circle cx="141" cy="125" r="8" fill="{INK}"/>'
             '<circle cx="106" cy="121" r="3" fill="#fff"/><circle cx="144" cy="121" r="3" fill="#fff"/>'),
    'look': (f'<ellipse cx="101" cy="122" rx="13" ry="15" fill="#fff"/><ellipse cx="139" cy="122" rx="13" ry="15" fill="#fff"/>'
             f'<circle cx="106" cy="119" r="8" fill="{INK}"/><circle cx="144" cy="119" r="8" fill="{INK}"/>'
             '<circle cx="109" cy="116" r="3" fill="#fff"/><circle cx="147" cy="116" r="3" fill="#fff"/>'
             f'<path d="M128,100 Q139,93 150,99" fill="none" stroke="{INK}" stroke-width="4" stroke-linecap="round"/>'),
    'happy': (f'<path d="M90,125 Q101,111 112,125" fill="none" stroke="{INK}" stroke-width="5.5" stroke-linecap="round"/>'
              f'<path d="M128,125 Q139,111 150,125" fill="none" stroke="{INK}" stroke-width="5.5" stroke-linecap="round"/>'),
    'worried': (f'<ellipse cx="101" cy="123" rx="12" ry="14" fill="#fff"/><ellipse cx="139" cy="123" rx="12" ry="14" fill="#fff"/>'
                f'<circle cx="101" cy="127" r="6.5" fill="{INK}"/><circle cx="139" cy="127" r="6.5" fill="{INK}"/>'
                '<circle cx="103" cy="124" r="2.4" fill="#fff"/><circle cx="141" cy="124" r="2.4" fill="#fff"/>'
                f'<path d="M89,107 Q99,104 111,99" fill="none" stroke="{INK}" stroke-width="4" stroke-linecap="round"/>'
                f'<path d="M151,107 Q141,104 129,99" fill="none" stroke="{INK}" stroke-width="4" stroke-linecap="round"/>'),
}

MOUTHS = {
    'smile': (f'<path d="M108,145 Q120,162 132,145 Q120,149 108,145 Z" fill="{INK}" stroke="{INK}" stroke-width="2" stroke-linejoin="round"/>'
              f'<path d="M114,151.5 Q120,157 126,151.5 Q120,149.5 114,151.5 Z" fill="{TONGUE}"/>'),
    'big': (f'<path d="M104,142 Q120,172 136,142 Q120,147 104,142 Z" fill="{INK}" stroke="{INK}" stroke-width="2" stroke-linejoin="round"/>'
            f'<path d="M111,154 Q120,165 129,154 Q120,150 111,154 Z" fill="{TONGUE}"/>'),
    'hmm': f'<path d="M111,150 Q121,155 130,147" fill="none" stroke="{INK}" stroke-width="4.5" stroke-linecap="round"/>',
    'wavy': f'<path d="M107,152 Q113.5,145 120,152 Q126.5,159 133,152" fill="none" stroke="{INK}" stroke-width="4.5" stroke-linecap="round"/>',
}

def cheeks(op=0.6):
    return (f'<ellipse cx="85" cy="142" rx="8.5" ry="5" fill="{CHEEK}" opacity="{op}"/>'
            f'<ellipse cx="155" cy="142" rx="8.5" ry="5" fill="{CHEEK}" opacity="{op}"/>')

def glint(scale=1.0):
    return (f'<path d="M120,40 L120,24" stroke="{INK}" stroke-width="4" stroke-linecap="round"/>'
            f'<g transform="translate(120,14) scale({scale})"><path d="M0,-13 Q2.5,-2.5 13,0 Q2.5,2.5 0,13 Q-2.5,2.5 -13,0 Q-2.5,-2.5 0,-13 Z" fill="{GLINT}"/></g>')

def body(gid, feet=True):
    return ((f'<ellipse cx="120" cy="217" rx="72" ry="7" fill="{INK}" opacity="0.1"/>'
             f'<ellipse cx="90" cy="204" rx="17" ry="9" fill="{INK}"/><ellipse cx="150" cy="204" rx="17" ry="9" fill="{INK}"/>' if feet else '')
            + f'<path d="{BODY}" fill="url(#{gid})"/>'
            f'<path d="{SHEEN}" fill="#fff" opacity="0.2" stroke="#fff" stroke-opacity="0.2" stroke-width="6" stroke-linejoin="round"/>')

# Props
HEADSET = (f'<path d="M71,108 Q120,40 169,108" fill="none" stroke="{INK}" stroke-width="6" stroke-linecap="round"/>'
           f'<rect x="63" y="104" width="15" height="28" rx="7.5" fill="{INK}"/><rect x="162" y="104" width="15" height="28" rx="7.5" fill="{INK}"/>'
           f'<path d="M169,131 Q167,157 141,157" fill="none" stroke="{INK}" stroke-width="4" stroke-linecap="round"/>'
           f'<ellipse cx="137" cy="157" rx="6.5" ry="5.5" fill="{INK}"/>')
SHIELD = (f'<path d="M156,147 Q168,153 178,152 Q180,181 156,197 Q132,181 134,152 Q144,153 156,147 Z" fill="#fff" stroke="{INK}" stroke-width="4" stroke-linejoin="round"/>'
          '<path d="M145.5,171 L153,178.5 L167,163.5" fill="none" stroke="#1E9E5A" stroke-width="5.5" stroke-linecap="round" stroke-linejoin="round"/>')
LENS = (f'<path d="M193,140 L198,127" stroke="{INK}" stroke-width="8" stroke-linecap="round"/>'
        f'<circle cx="204" cy="111" r="16" fill="#E6EAFF" fill-opacity="0.75" stroke="{INK}" stroke-width="5"/>'
        '<path d="M196,104 Q199,99 205,98" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round"/>')
WAVE = ('<path d="M219,99 Q226,107 224,118" fill="none" stroke="#9AA3C7" stroke-width="3" stroke-linecap="round"/>'
        '<path d="M214,90 Q221,92 226,97" fill="none" stroke="#9AA3C7" stroke-width="3" stroke-linecap="round"/>')
SWEAT = '<path d="M172,84 Q180,97 172,104 Q164,97 172,84 Z" fill="#8EC5FF"/>'
CONFETTI = ''.join(
    f'<rect x="{x - w / 2}" y="{y - 3}" width="{w}" height="6" rx="2" fill="{c}" transform="rotate({r} {x} {y})"/>'
    for x, y, w, c, r in [(26, 70, 12, '#4154F9', -30), (58, 34, 10, '#DE1885', 25), (186, 36, 12, '#F68D4C', -20),
                          (216, 72, 10, '#7B2FF0', 35), (20, 120, 9, '#1E9E5A', 60), (222, 128, 9, '#FFB547', -50),
                          (88, 18, 8, '#7B2FF0', 70), (156, 14, 9, '#1E9E5A', -65)]
) + ''.join(f'<circle cx="{x}" cy="{y}" r="3.5" fill="{c}"/>' for x, y, c in [(40, 48, '#FFB547'), (202, 52, '#DE1885'), (14, 94, '#F68D4C'), (230, 100, '#4154F9')])

POSES = {
    # name: (arms behind body, arms in front, eyes, mouth, props behind, props in front, glint scale, title)
    'hello':  (['downL', 'waveR'], [], 'open', 'smile', '', WAVE, 1.0, 'Kiran says hello'),
    'call':   (['downR'], ['earL'], 'open', 'smile', '', HEADSET, 1.0, 'Kiran on a call'),
    'shield': ([], ['shieldR', 'shieldL'], 'open', 'smile', '', SHIELD, 1.0, 'Kiran: your car is covered'),
    'cheer':  (['upL', 'upR'], [], 'happy', 'big', CONFETTI, '', 1.25, 'Kiran celebrates'),
    'search': (['downL'], ['lensR'], 'look', 'hmm', '', LENS, 1.0, 'Kiran is looking'),
    'oops':   (['oopsL', 'oopsR'], [], 'worried', 'wavy', '', SWEAT, 0.85, 'Kiran: something went wrong'),
}

def pose(name):
    back, front, eyes, mouth, pb, pf, gs, title = POSES[name]
    gid = f'kiran-{name}'
    # shield: arm L goes in front of the shield, so draw shield before the front arms
    inner = (pb + ''.join(ARMS[a] for a in back) + body(gid) + glint(gs) + EYES[eyes] + MOUTHS[mouth] + cheeks(0.75 if name == 'cheer' else 0.6))
    if name == 'shield':
        inner += SHIELD + ''.join(ARMS[a] for a in front)
    else:
        inner += ''.join(ARMS[a] for a in front) + pf
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 240" role="img" aria-label="{title}"><title>{title}</title>'
            f'{defs(gid)}<g transform="translate(0,6)">{inner}</g></svg>\n')

def badge():
    gid = 'kiran-badge'
    inner = body(gid, feet=False) + glint(1.0) + EYES['open'] + MOUTHS['smile'] + cheeks()
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 240" role="img" aria-label="Kiran"><title>Kiran</title>{defs(gid)}'
            f'<clipPath id="kiran-badge-clip"><circle cx="120" cy="120" r="120"/></clipPath>'
            f'<g clip-path="url(#kiran-badge-clip)"><circle cx="120" cy="120" r="120" fill="#EEF0FF"/>'
            f'<g transform="translate(120,144) scale(1.14) translate(-120,-122)">{inner}</g></g></svg>\n')

os.makedirs(OUT, exist_ok=True)
for n in POSES:
    open(os.path.join(OUT, f'kiran-{n}.svg'), 'w').write(pose(n))
open(os.path.join(OUT, 'kiran-badge.svg'), 'w').write(badge())
print('wrote', len(POSES) + 1)
