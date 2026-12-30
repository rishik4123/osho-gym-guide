"""Our own movements for the Osho Gym Guide, in the style of talktofit-3d-exercises.

Copy this file to motions/sets/z_osho.py in the library, then: python3 motions/build.py set:z_osho
The z puts it last, so it can start from the library's own movements. Notation: see motions/flow.py.
"""
from lib import *
import numpy as np
import mistakes
from mistakes import M, TEMPO, add, back, half, heels, knees, neck, pike, sag, shrug, slouch, tip
from gear import FRAME, STEEL, PAD, DARK, RUBBER, BLUE
from sets.a_squat import FEET, G, UP, touch_box
from sets.b_lunge import ON, SPLIT
from sets.c_legs import legpress, lie, sled
from sets.d_hinge import FLOORB, HM, NEAR, ONBACK, PALMS, dumb, down_
from sets.g_push import PU, bench_behind, bench_x, pushup
from sets.i_raise import SEATB, bench_seat
from sets.m_core import PLEG, SPK, UPARM, fore, matf, SP
from sets.r_cardio import CR, WALK, WALKM, both, on_deck, sin, cos

SLOW = [(0, 0), (.06, 0), (.36, 1), (.66, 1), (.94, 0), (1, 0)]
STILL = dict(fw=.075, fo=8, drop=.004)
WALL = 0xDDE2E6
HANDS = ('grip',)
SIDE = lambda k: -1 if k == 'L' else 1

MINE = {}
_of = mistakes.of
mistakes.of = lambda e: MINE[e['id']] if e['id'] in MINE else _of(e)

def mine(id_, name, muscle, keys, seconds, times, base, wrong, **kw):
    ex(name, muscle, keys, seconds, times, base, id=id_, **kw); MINE[id_] = wrong

def renamed(id_, name, wrong, **kw):
    """The movement a helper of the library just added, under a name of our own."""
    ALL[-1].update(id=id_, name=name, **kw); ALL[-1].pop('set', None); MINE[id_] = wrong

def find(id_): return next(e for e in ALL if e['id'] == id_)

# --- mobility
turn_ = lambda a: dict(look=a, nod=0)
mine('osho-neck-turns', 'Neck Turns', 'ne tp.35', [turn_(0), turn_(-58), turn_(58)], 8.0,
     [(0, 0), (.03, 0), (.20, 1), (.28, 1), (.45, 0), (.53, 0), (.70, 2), (.78, 2), (.97, 0), (1, 0)], {**STILL, **LOOSE},
     [M('body', 'Shoulders turn with the head', 'shoulders', 'home', lambda K, w: [k.update(twist=.45 * k['look'], look=.6 * k['look']) for k in K]), shrug(.05, 1.), TEMPO],
     root='high', rig='palm', camera=(.3, .12, 1))

def circle(j, n=24):
    """Once round to the left, then once round to the right, slow where it turns back."""
    a = 2 * np.pi * (.5 - .5 * np.cos(2 * np.pi * j / n)); x, z = .075 * np.sin(a), .065 * np.cos(a)
    return dict(hip=(x, 0, z), side=-x / .0085, pside=x / .016, lean=-z / .0085, drop=.012)
mine('osho-hip-circles', 'Standing Hip Circles', 'co ob.8 g.6 ad.4', [circle(j) for j in range(24)], 9.0, None, {**HIPS, 'fw': .10, 'fo': 12, 'kn': (.15, 0, 1)},
     [M('small', 'Circles are too small', 'hips', 'home', lambda K, w: [k.update(hip=tuple(.4 * np.array(k['hip'], float)), side=.4 * k['side'], pside=.4 * k['pside'], lean=.4 * k['lean']) for k in K]),
      slouch(24), TEMPO], flow=True, root='high', rig='palm', camera=(.5, .2, 1))

def on_wall(x, y, z):
    """Both hands open on a wall: out, up and forward for a 1.82 m body."""
    def arm(F, k, sd, sh, p, A):
        return V(sd * x, y, z) * F.S, (lambda axis: flat_hand(F.b, k, (0, 1, 0), (0, 0, 1))), unit(V(sd * .5, -1, -.2))
    return arm
def flat_hand(b, k, fingers, palm):
    y = unit(V(*fingers)); z = V(*palm); z = unit(z - y * (z @ y)); return np.stack([np.cross(y, z), y, z], 1) @ b.p['gripR' + k].T
def wall_ahead(g):
    z = g.skin(HANDS).reshape(-1, 3)[:, 2].max() + .001; g.box([0, 1.0, z + .03], [1.3, 2.0, .06], WALL, .01)

mine('osho-wall-calf-stretch', 'Wall Calf Stretch', 'ca', [dict(hip=(0, 0, -.06), lean=8), dict(hip=(0, 0, .04), lean=11)], 6.0, SLOW,
     {'fw': .06, 'fo': 0, 'fzR': .26, 'fzL': -.46, 'knR': (.05, 0, 1), 'knL': (.02, 0, 1), 'drop': .045},
     [M('heels', 'Back heel lifts', 'feet', 'side', add(1, .2, 'L', fp=24)), M('soft', 'Back knee bends', 'knees', 'side', add(1, 0, drop=.09)), back(24, .6)],
     root='high', rig='palm', arm='own', own_arm=on_wall(.19, 1.44, .44), gear=wall_ahead, camera=(1, .16, -.30))
mine('osho-ankle-rocks', 'Standing Ankle Rocks', 'ca ti.5', [dict(hip=(0, 0, -.04), drop=.022, lean=2), dict(hip=(0, 0, .09), drop=.070, lean=6)], 3.4, REP,
     {'fw': .06, 'fo': 0, 'fzR': .22, 'fzL': -.30, 'fpL': 34, 'foR': 2, 'knR': (.06, 0, 1), 'knL': (.04, -.2, 1)},
     [M('heels', 'Front heel lifts', 'feet', 'side', add(1, 0, 'R', fp=18)), M('knees', 'Knee caves in', 'knees', 'home', add(1, 0, 'R', kn=(-.42, 0, 0))), TEMPO],
     root='high', rig='palm', arm='own', own_arm=on_wall(.19, 1.42, .42), gear=wall_ahead, camera=(1, .16, -.30))

# --- cool-down stretches
def rail(x, y=1.02):
    def g_(g):
        h = y * g.S; [g.beam([x * g.S, 0, z], [x * g.S, h, z], .045) for z in (-.40, .55)]; g.tube([x * g.S, h, -.48], [x * g.S, h, .63], .02, STEEL); [g.box([x * g.S, .02, z], [.36, .04, .07]) for z in (-.40, .55)]
    return g_
HOLDR = lambda x, z=.12, y=1.02: {'hR': (x, y, z), 'thR': (0, 0, 1), 'elR': (.6, -.3, -1)}
mine('osho-standing-quad-stretch', 'Standing Quad Stretch', 'q hf.6', [dict(hfL=10, kbL=132), dict(hfL=-6, kbL=141)], 6.0, SLOW,
     {'fwR': .03, 'foR': 4, 'knR': (.06, 0, 1), 'haL': 0, 'apL': 30, 'drop': .004, 'lean': 1, **HOLDR(.46), 'hL': (.11, -.13, -.33), 'thL': (1, 0, 0), 'elL': (.5, .2, -1)},
     [M('arch', 'Lower back arches', 'back', 'side', add(1, .3, bend=-20, lean=8)), M('open', 'Knee drifts out to the side', 'knees', 'front', add(1, .3, 'L', ha=22)), M('lean', 'Body tips forward', 'torso', 'side', add(1, .3, lean=20))],
     root='high', legL='fk', lf='w', stand='R', arm='ik', handR='w', hand='w', rig='grip', gear=rail(.46), camera=(-1, .16, .55), soft=True)
mine('osho-seated-hamstring-stretch', 'Seated Hamstring Stretch', 'h ca.4', [dict(lean=4, hR=(.12, .66, .02), hL=(.12, .66, -.02)), dict(lean=36, hR=(.12, .58, .28), hL=(.14, .665, .10))], 6.0, SLOW,
     {**SEATB, 'fw': .075, 'fo': 4, 'fzL': .10, 'fzR': .50, 'fpR': -28, 'knR': (.03, 1, .2), 'knL': (.1, .4, 1), 'th': (-1, .1, .3), 'el': (.7, -.4, -.6)},
     [back(34, 0., -6), M('soft', 'Knee bends', 'knees', 'side', add(1, 1, 'R', fz=-.14)), TEMPO],
     root='fix', arm='ik', hand='w', rig='palm', gear=bench_seat, camera=(1, .18, .55), soft=True)

def on_frame(F, k, sd, sh, p, A):
    return V(sd * .50, 1.56, .10) * F.S, (lambda axis: flat_hand(F.b, k, (0, 1, 0), (0, 0, 1))), unit(V(sd * .7, -1, -.1))
def doorway(g):
    q = g.skin(('grip', 'fore')).reshape(-1, 3); z = q[:, 2].max() + .002; x = .50 * g.S
    for s in (-1, 1): g.box([s * (x + .035), 1.05, z + .05], [.16, 2.10, .10], WALL, .008)
    g.box([0, 2.14, z + .05], [2 * x + .23, .12, .10], WALL, .008)
mine('osho-doorway-chest-stretch', 'Doorway Chest Stretch', 'ch fd.7 bi.3', [dict(hip=(0, 0, -.06)), dict(hip=(0, 0, .09))], 6.0, SLOW,
     {'fw': .06, 'fo': 4, 'fzR': .26, 'fzL': -.26, 'fpL': 24, 'drop': .035, 'lean': 3, 'knR': (.05, 0, 1), 'knL': (.04, 0, 1)},
     [M('arch', 'Lower back arches', 'back', 'side', add(1, .3, bend=-20, lean=8)), shrug(.05, 1.), neck(28, .5, 'Head pokes forward')],
     root='high', rig='palm', arm='own', own_arm=on_frame, gear=doorway, camera=(.30, .12, 1))

# --- cardio
on_deck('Flat Treadmill Walk', 1.12, 0, WALKM, **WALK); renamed('osho-flat-treadmill-walk', 'Flat Treadmill Walk', _of(find('incline-treadmill-walk')))
_run = find('treadmill-run'); ALL[-1]['gear'] = _run['gear']; ALL[-1]['spec']['modes']['raised'] = _run['spec']['modes']['raised']

HUB = V(0, .50, .22)       # the crank of the recumbent bike, in front of the seat
def pedal(q): return HUB + V(0, CR * cos(q), CR * sin(q))
def ride(p):
    out = {}
    for k, q in (('L', p), ('R', p + .5)):
        a = np.radians(66 + 9 * cos(q)); up, toes = V(0, np.cos(a), -np.sin(a)), V(0, np.sin(a), np.cos(a)); at = pedal(q) + up * .128 - toes * .115
        out['ft' + k] = (.125, *(at - V(0, .56, -.56))[1:]); out['fp' + k] = -np.degrees(a)
    return out
def recumbent(g):
    S = g.S; hub = HUB * S + V(0, .56 - .56 * S, -.56 + .56 * S) * 0; n = g.M[0][g.J.index('chest')][:, :3] @ Z
    b = g.pad(('chest', 'pelvis'), unit(n * V(0, 1, 1)), (.40, .62, .07), slide=.02); s = g.pad(('pelvis', 'thigh'), UPW, (.42, .36, .07), centre=g.at('hips') + V(0, 0, .04))
    g.beam([0, .09, -.86], [0, .09, .62], .11, .07); g.box([0, .03, -.84], [.56, .06, .08]); g.box([0, .03, .62], [.56, .06, .08])
    g.beam([0, .10, s[2]], [0, s[1] - .07, s[2]], .08); g.beam([0, s[1] - .10, s[2] - .10], [0, b[1] - .10, b[2] - .07], .05)
    g.box([0, .36 * S, hub[2] + .13], [.10, .62 * S, .52], 0x3B4248, .045); g.fix(0, .26, .26, FRAME, hub - V(.056, 0, 0), hub + V(.056, 0, 0))
    top = V(0, 1.12 * S, hub[2] + .10); g.beam([0, .60 * S, hub[2] + .20], top, .06); g.box(top + V(0, .05, -.02), [.30, .20, .05], DARK, .02); g.box(top + V(0, .055, -.048), [.20, .11, .008], 0x6FA8C9, .003)
    for s_, k in ((-1, 'L'), (1, 'R')):
        a = g.grip(k, 0); g.tube(a - V(0, 0, .09), a + V(0, 0, .09), .017, RUBBER); g.beam(a - V(0, .0, .09), [s_ * .16, s[1] - .06, s[2] - .06], .03)
        q = 0. if k == 'L' else .5; pd = lambda i, q=q, s_=s_: hub + V(s_ * .066, CR * S * cos(i / g.n + q), CR * S * sin(i / g.n + q))
        g.move(1, .032, .018, STEEL, lambda i, s_=s_: hub + V(s_ * .066, 0, 0), pd); foot = lambda i, z, k=k: g.sole(k, i, .014, .045 + z); g.rod(pd, lambda i, p=pd, k=k: V(g.at('ankle' + k, i)[0], 0, 0) + p(i) * V(0, 1, 1), .009, STEEL)
        g.move(1, .10, .020, DARK, lambda i, f=foot: f(i, -.05), lambda i, f=foot: f(i, .05))
UPW = V(0, 1, 0)
mine('osho-recumbent-bike', 'Recumbent Bike', 'q g.7 h.6 ca.5', [ride(j / 16) for j in range(16)], 1.0, None,
     {'hip': (0, .56, -.56), 'lean': -24, 'nod': 14, 'fo': 2, 'kn': (.10, 1, -.1), 'h': (.27, .60, -.42), 'th': (0, .1, 1), 'el': (.4, .1, -1)},
     [M('knees', 'Knees point outwards', 'knees', 'front', add(1, 1, kn=(.75, 0, 0))), slouch(26), shrug(.05, 1.)],
     flow=True, root='fix', leg='ik', arm='ik', hand='w', rig='grip', gear=recumbent, camera=(1, .18, .45), fast=95, soft=True)

# --- strength, the way the plan does them
mine('osho-goblet-squat-to-bench', 'Goblet Squat to Bench', 'q g.85 ad.5 h.35 co.35', [UP, dict(drop=.215, lean=30, hip=(0, 0, -.03))], 4.4, (.05, .46, .56, .92), G,
     [knees(), heels(), back(26, 0)], prop='goblet-dumbbell', arm='ik', af='c', load=.3, gear=touch_box)
mine('osho-split-squat-rail', 'Split Squat Holding a Rail', 'q g.9 h.45 ad.4 ca.3', [dict(drop=.035, lean=3), dict(drop=.165, lean=5)], 4.2, LOWER,
     {**ON, 'fw': .066, **SPLIT, **HIPS, **HOLDR(.40, .16)}, [knees(.36), tip(26, 'Torso tips over the front leg'), half('Back knee stays too high', 'knees', .5, 'side', only=('drop',))],
     root='high', armL='fk', armR='ik', hand='w', rig='grip', gear=rail(.40), camera=(-.9, .18, 1), soft=True)
dumb('Dumbbell Romanian Deadlift', HM, 58, .055, low=NEAR(.20)); ALL[-1]['set'] = 'd_hinge'; renamed('osho-dumbbell-rdl', 'Dumbbell Romanian Deadlift', _of(ALL[-1]))

A_ = 6; T_ = V(0, np.cos(np.radians(A_)), -np.sin(np.radians(A_)))
def ball_plate(g):
    """The sled of the leg press, with only the balls of the feet on the lower edge of its plate."""
    b = g.b; g.sole = lambda k, i, up=0., fwd=0.: g.W[i]['ankle' + k] + g.M[i][g.J.index('foot' + k)][:, :3] @ V(0, -b.p['ankle' + k][1] - .026, b.ball[2] - b.p['ankle' + k][2]) + T_ * .19
    lie(sled(A_, False), 62)(g)
legpress('Seated Calf Press', 'ca', a=A_, recline=-28, lie_=62, hip=(0, .52, -.45), hi=.835, plates=False)
_leg = ALL[-1]['spec']['keys'][0]; ALL[-1]['spec']['keys'] = [{**_leg, 'fp': -90 - A_ - 16}, {**_leg, 'fp': -90 - A_ + 32}]; ALL[-1]['spec']['times'] = rep(REP); ALL[-1]['gear'] = ball_plate; ALL[-1]['seconds'] = 3.2; ALL[-1]['camera'] = (1, .16, .12)
renamed('osho-seated-calf-press', 'Seated Calf Press', [half('Only half of the way', 'feet', .45), TEMPO])

def wall_behind(g): z = g.skin(('chest', 'pelvis'))[:, 2].min() + .006; g.box([0, 1.0, z - .03], [1.3, 2.0, .06], WALL, .01)
mine('osho-half-wall-sit', 'Half-Depth Wall Sit', 'q g.6 ad.4 ca.3', [dict(), dict(bend=1)], 4.0, HOLD,
     {'nod': 7, 'hip': (0, .70, -.36), 'fw': .085, 'fo': 6, 'fz': .02, 'lean': -7, 'u': (.25, -1, .20), 'el': (.4, 0, -1), 'eb': 26, 'tw': 150},
     [tip(16, 'Back leaves the wall', 1.), knees(.27)], root='fix', gear=wall_behind)
mine('osho-bent-knee-dips', 'Bent-Knee Bench Dips', 'tr fd.6 ch.4', [dict(hip=(0, .512, .165), lean=-4), dict(hip=(0, .345, .19), lean=2)], 3.4, LOWER,
     {'h': (.24, .455, 0), 'th': (-1, 0, 0), 'el': (.25, .2, -1), 'fw': .075, 'fo': 5, 'fz': .62, 'fp': 0, 'kn': (.05, 1, .3), 'sh': (0, .0, 0)},
     [half('Only half of the way down', 'elbows', .45, 'side'), shrug(.05, .6), M('flare', 'Elbows flare out', 'elbows', 'high', mistakes.put(.9, .4, el=(1, 0, -.1)))],
     root='fix', arm='ik', hand='w', rig='palm', gear=bench_behind, camera=(1, .22, .5))

# --- Power Plate: a vibrating platform with a column and handles
PH = .20
def power_plate(z=0., column=.46, handles=True):
    def g_(g):
        S = g.S; g.box([0, .06, z + .08], [.80, .12, .98], 0x3B4248, .04); g.box([0, .12 + (PH * S - .12) / 2 - .004, z], [.74, PH * S - .12 + .008, .62], DARK, .02); g.box([0, PH * S - .004, z], [.68, .008, .56], 0x565E68, .003)
        c = z + column; g.beam([0, .10, c], [0, 1.18 * S, c + .02], .16, .12, 0xBAC1C2); g.box([0, 1.26 * S, c], [.30, .22, .08], DARK, .03); g.box([0, 1.265 * S, c - .043], [.20, .12, .008], 0x6FA8C9, .003)
        if handles:
            for s, k in ((-1, 'L'), (1, 'R')): a = g.grip(k, 0); g.tube(a - V(0, 0, .10), a + V(0, 0, .07), .017, RUBBER); g.beam(a + V(0, 0, .07), [s * .07, 1.12 * S, c], .035, color=0xBAC1C2)
    return g_
mine('osho-power-plate-squat', 'Power Plate Squat Hold', 'q g.7 ca.4 co.4', [dict(), dict(bend=1, lean=13)], 4.0, HOLD,
     {**FEET, 'fw': .085, 'fo': 8, 'fy': PH, 'drop': .055 - PH / 1.82, 'lean': 12, 'hip': (0, 0, -.06), 'h': (.27, 1.20, .27), 'th': (0, .1, 1), 'el': (.5, -1, -.4)},
     [M('lock', 'Knees are locked', 'knees', 'side', add(1, 1, drop=-.05, lean=-8)), M('lean', 'Leaning far forward', 'torso', 'side', add(1, 1, lean=22)), knees(.36)],
     root='high', arm='ik', hand='w', rig='grip', gear=power_plate(), camera=(1, .18, .55), soft=True)
mine('osho-power-plate-bridge', 'Power Plate Glute Bridge', 'g h.8 co.4', [down_(0), down_(24)], 4.8, [(0, 0), (.05, 0), (.28, 1), (.80, 1), (.96, 0), (1, 0)],
     {**FLOORB, **PALMS, 'fy': PH, 'fz': .02, 'fp': 0}, [half('Hips stop too low', 'hips', .5, 'side'), M('arch', 'Lower back arches', 'back', 'side', add(1, 0, bend=-20, nod=26))],
     rig='palm-flat', gear=lambda g: (g.mat(-1.45, -.34), power_plate(.10, .46, False)(g)), **ONBACK)

_a = np.degrees(np.arcsin((PH + .042 + .235 - .06) / .955))
mine('osho-power-plate-plank', 'Power Plate Incline Plank', 'co fd.4 g.3 q.3', [dict(lean=90 - _a), dict(lean=90 - _a, bend=1)], 4.0, HOLD,
     {**PLEG, **fore(0), 'tw': 180, 'pin': (0, PH + .072, 0), 'kb': _a + 3, 'ap': 52}, [sag(), pike(), neck(28, 1.)],
     root='pin', at='elbows', leg='fk', gear=lambda g: (g.mat(-1.30, -.42), power_plate(.10, .46, False)(g)), camera=(1, .22, .4))
pushup('Bench Plank', PU, hy=.44, sec=4.0, times=HOLD, gear=bench_x(.44), keys=lambda k: [k[0], {**k[0], 'bend': 1}])
renamed('osho-bench-plank', 'Plank With Hands on a Bench', [sag(), pike(), neck(28, 1.)], muscles=muscles('co fd.5 tr.3 g.3 q.3'))

# --- the side of the body
mine('osho-side-plank-knees', 'Side Plank From the Knees', 'ob co.8 ab.5 g.4', [dict(), dict(side=-1.5)], 4.0, HOLD,
     {'pside': 66, **SP, **UPARM, 'kb': 88, 'ap': 62, 'pin': (.30, .080, 0)},
     [M('sag', 'Hips drop', 'hips', 'front', add(1, 1, side=14, pside=-8)), M('roll', 'Chest rolls forward', 'torso', 'home', add(1, 1, twist=26)), M('neck', 'Head drops forward', 'neck', 'home', add(1, 1, nod=30))],
     **{**SPK, 'at': 'kneeL'})
mine('osho-standing-calf-raise', 'Standing Calf Raise at a Rail', 'ca', [dict(fp=0, drop=.004), dict(fp=34, drop=-.048)], 2.8, REP,
     {'fw': .055, 'fo': 5, 'kn': (.05, 0, 1), 'h': (.20, 1.05, .34), 'th': (-1, 0, 0), 'el': (.6, -.4, -1)},
     [half('Heels rise only half of the way', 'feet', .45, 'side'), M('soft', 'Body rocks forward', 'torso', 'side', add(1, 0, lean=16)), TEMPO],
     root='high', arm='ik', hand='w', rig='grip', camera=(1, .18, .6), soft=True,
     gear=lambda g: (lambda c: (g.tube([-.55, c[1], c[2]], [.55, c[1], c[2]], .02, STEEL), [(g.beam([x, 0, c[2]], [x, c[1], c[2]], .045), g.box([x, .02, c[2]], [.07, .04, .40])) for x in (-.50, .50)]))(g.mid(0)))

# --- the library's own movements with other muscles marked, checked against MoveKit's exercise data (CC BY 4.0) and the plan's cues
def marked(old, muscle):
    e = find(old); ALL.append({k: v for k, v in e.items() if k != 'set'}); renamed('osho-' + old, e['name'], _of(e), muscles=muscles(muscle))
marked('freestyle-swim', 'la ub.6 fd.6 ch.6 tr.6 g.4 q.4 co.5')
marked('breaststroke-swim', 'ch la.8 ad.8 q.7 fd.6 g.6 h.5 tr.5 co.4')
marked('glute-bridge', 'g h.7 co.4')
marked('bird-dog', 'co lb.9 g.8 fd.4')
marked('incline-machine-chest-press', 'ch fd.8 tr.6')
marked('cable-pallof-press', 'ob co.9 fd.3 ch.3 tr.3')
