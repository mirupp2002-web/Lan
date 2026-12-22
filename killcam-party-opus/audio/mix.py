# Ton für das Party-Video: selbst erzeugter House-Beat (128 BPM, Drop bei 15 s) + Gefecht + Effekte.  python3 mix.py party.wav
import json, os, sys
import numpy as np
import soundfile as sf
import dsp, sfx
from dsp import SR, add_at, tt, white, hp, lp, bp, saw, square_soft, sweep_phase

DUR, BEAT, DROP = 46.0, 60 / 128, 15.0
NF = int(DUR * SR)
bar = lambda n: DROP + n * 4 * BEAT
beat = lambda b: DROP + b * BEAT
E = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'events.json')))
hz = lambda m: 440 * 2 ** ((m - 69) / 12)
buf = lambda: np.zeros((NF, 2))
tr = {k: buf() for k in ('guns', 'foley', 'kick', 'drums', 'bass', 'chords', 'lead', 'fx', 'crowd')}

# ---------- Instrumente ----------
def stab(notes, dur, cut, level=1.0):
    n = int((dur + .12) * SR); t = np.arange(n) / SR; x = np.zeros(n)
    for m in notes:
        for d in (-11, 0, 11): x += saw(hz(m), n, d)
    x = lp(x, cut, 2) * np.exp(-t / (dur * .8)) * np.clip((dur + .1 - t) / .1, 0, 1) * np.minimum(1, t / .003)
    return x / (len(notes) * 1.6) * level
def pluck(m, dur=.2, bright=5200):
    n = int((dur + .15) * SR); t = np.arange(n) / SR
    x = square_soft(hz(m), n) + .7 * saw(hz(m), n, 9) + .7 * saw(hz(m), n, -9) + .35 * saw(hz(m + 12), n, 4)
    return lp(x, bright, 2) * np.exp(-t / (dur * 1.1)) * np.minimum(1, t / .002) * .32
def bassnote(m, dur, cut=900):
    n = int(dur * SR); t = np.arange(n) / SR
    x = .9 * np.sin(sweep_phase(np.full(n, hz(m)))) + .55 * lp(saw(hz(m), n) + saw(hz(m), n, 8), cut, 2)
    return np.tanh(1.5 * x) * np.minimum(1, t / .004) * np.clip((dur - t) / .02, 0, 1) * .7
def airhorn(dur):
    n = int(dur * SR); t = np.arange(n) / SR; b = 1 - .06 * np.exp(-t / .03) - .05 * np.clip((t - dur + .12) / .12, 0, 1)
    x = sum(saw(f * b, n, d) for f in (466, 554, 698) for d in (-7, 7))
    return np.tanh(bp(x, 350, 4500) * .5) * np.minimum(1, t / .008) * np.clip((dur - t) / .05, 0, 1)
def rim():
    t = tt(.06); return (np.sin(2 * np.pi * 1750 * t) + .6 * np.sin(2 * np.pi * 820 * t)) * np.exp(-t / .009) * .6
def click(f=2600):
    t = tt(.08); return (np.sin(2 * np.pi * f * t) * np.exp(-t / .006) + hp(white(len(t)), 3500) * np.exp(-t / .003) + .5 * np.sin(2 * np.pi * 420 * t) * np.exp(-t / .012))
def clunk():
    t = tt(.9); return np.tanh(2 * (np.sin(2 * np.pi * 62 * t) * np.exp(-t / .16) + .5 * np.sin(2 * np.pi * 310 * t) * np.exp(-t / .05) + .6 * lp(white(len(t)), 1800) * np.exp(-t / .02)))

# ---------- Harmonie: Am F C G (je Takt), eigene Hook ----------
CH = [(57, [69, 72, 76]), (53, [69, 72, 77]), (48, [67, 72, 76]), (55, [67, 71, 74])]
HOOK = [(0, 81), (.75, 81), (1.5, 84), (2, 83), (2.75, 79), (3.5, 76), (4, 81), (4.75, 81), (5.5, 88), (6, 86), (6.75, 84), (7.5, 81),
        (8, 79), (8.75, 79), (9.5, 84), (10, 83), (10.75, 79), (11.5, 76), (12, 74), (12.75, 76), (13.25, 79), (14, 83), (14.5, 84), (15, 86), (15.5, 88)]
kicks = []
def kick(b, p=1.0): kicks.append(beat(b)); add_at(tr['kick'], sfx.kick(p), beat(b), .95)

# Kampf (Takte -8 bis -2,2): treibend, dunkel
for b in np.arange(-32, -8.6, 1.0):
    if beat(b) < 0: continue
    kick(b, .8 if b % 2 == 0 else .55)
    if b % 2 == 1: add_at(tr['drums'], sfx.clap(.45), beat(b), .7)
    for k in range(4):
        m = 33 + (0, 0, 3, 0, 0, 5, 0, 1)[int((b * 4 + k) % 8)]
        add_at(tr['bass'], bassnote(m, BEAT / 4 * .85, 700 + 500 * (b + 32) / 24), beat(b + k / 4), .5)
        add_at(tr['drums'], sfx.hat(False, .5 if k % 2 else .8), beat(b + k / 4), .5, .25)
for b in range(-32, -9, 8): add_at(tr['chords'], stab([57, 60, 64], 2.4, 1500), beat(b), .5)

# Party
hall_part = lambda b: (32 <= b < 40)
for b in range(0, 64):
    B, full = b // 4, b >= 40; root, ch = CH[B % 4]
    if not hall_part(b):
        if b < 63: kick(b, 1.0)
        if b % 2 == 1: add_at(tr['drums'], sfx.clap(1.0), beat(b), .95)
        add_at(tr['drums'], sfx.hat(True, .8), beat(b + .5), .75, .2)
        if b >= 8:
            for k in range(4): add_at(tr['drums'], sfx.hat(False, .55 + .3 * (k == 2)), beat(b + k / 4), .5, -.3)
        if b >= 16 and b % 4 in (0, 2):
            for k in (.75, 1.25): add_at(tr['drums'], rim(), beat(b + k), .35, .45)
        for k, o in ((.5, 0), (.75, 12)) if b % 2 == 0 else ((.25, 0), (.5, 0), (.75, 12)):
            add_at(tr['bass'], bassnote(root - 12 + o - (12 if root > 54 else 0), BEAT / 4 * .9, 1300 if full else 850), beat(b + k), .95)
        for k in ((0, .75) if b % 2 == 0 else (.5,)):
            add_at(tr['chords'], stab(ch, .17, 5200 if full else 2300 + 90 * b), beat(b + k), .85, -.2)
        if b % 16 == 15 and b < 60:
            for k in range(4): add_at(tr['drums'], sfx.clap(.6 + .1 * k), beat(b + k / 4), .7)
for s in (16, 40, 56):
    for (p, m) in HOOK:
        b = s + p
        if b >= (32 if s == 16 else 56 if s == 40 else 64): continue
        hi = s != 16
        for e, g in ((0, 1), (.75, .38), (1.5, .18)): add_at(tr['lead'], pluck(m, .2, 5200 if hi else 3600), beat(b + e), g * (.9 if hi else .75), (.0, .5, -.5)[int(e / .75)])
        if hi: add_at(tr['lead'], pluck(m - 12, .22, 3800), beat(b), .5, .15)
# Zwischenteil: Dreh-Zeitlupe (Takte 8 und 9)
add_at(tr['chords'], sfx.pad([hz(m) for m in (45, 57, 64, 69, 72)], 4 * BEAT, ((0, 300), (1, 900)), level=.5, atk=.05, rel=.2), bar(8), .9)
add_at(tr['chords'], sfx.pad([hz(m) for m in (43, 55, 62, 67, 71)], 4 * BEAT, ((0, 900), (1, 5000)), level=.55, atk=.05, rel=.05), bar(9), .9)
add_at(tr['fx'], sfx.riser(8 * BEAT, 250, 7500, .5, 700, 2.2), bar(8), .9); add_at(tr['fx'], sfx.reverse_cymbal(4 * BEAT), bar(9), .6)
for i in range(4): add_at(tr['drums'], sfx.heartbeat(.7), beat(32 + i), .5)
b = 36.0; step = 1.0
while b < 39.75:
    add_at(tr['drums'], sfx.clap(.35 + .16 * (b - 36)), beat(b), .8); step = 1 if b < 37 else .5 if b < 38 else .25; b += step
# Motor + Luftschläge zur Drehzahl (Kurve wie RATE in moves.js, ca. 0,9 Tanz-Beats je Sekunde)
t = np.arange(int(8 * BEAT * SR)) / SR; bb = 32 + t * .896
rate = np.interp(bb, [32, 32.8, 33.5, 34.3, 35, 35.7], [.22, .45, .85, 1.7, 2.7, 3.1]) * .896; turns = np.cumsum(rate) / SR
f = 38 + 62 * rate; ph = sweep_phase(f); eng = sum(np.sin(k * ph + k) / k ** .8 for k in range(1, 9)) * (1 + .4 * np.sin(sweep_phase(f / 2)))
eng = np.tanh(lp(eng, 1500) * .6) * np.interp(t, [0, .3, 3.4, 3.74, 3.75], [0, .35, .95, 1, 0]); add_at(tr['fx'], eng, bar(8), .42)
for k in np.arange(0, turns[-1], .5):
    i = np.searchsorted(turns, k); d = float(np.clip(.34 / max(rate[i], .3), .09, .5)); add_at(tr['fx'], sfx.whoosh(d, 350 + 200 * rate[i], 900 + 700 * rate[i], .5), bar(8) + i / SR - d / 2, .55, .7 if int(k * 2) % 2 else -.7)

# ---------- Gefecht ----------
PAN = dict(michi=-.5, loises=.1, xari=.45, lugga=-.35, rupp=.4, thorsten=0)
HERO = [('michi', 2.8, 4.5), ('lugga', 4.5, 6.2), ('xari', 6.2, 8.3), ('rupp', 8.3, 10.2), ('thorsten', 10.2, 12.1)]
for s in E['shots']:
    hero = any(i == s['id'] and a <= s['t'] < b for i, a, b in HERO); add_at(tr['guns'], sfx.gunshot(sfx.WEAPON[s['id']]), s['t'], .62 if hero else .17 if s['t'] > 10.2 else .24, PAN[s['id']] * (.4 if hero else 1))
for k in range(14): add_at(tr['foley'], sfx.whiz(dsp.rng.uniform(.4, 2.5)), .5 + k * .72, .7, dsp.rng.uniform(-.8, .8))
n = int(1.7 * SR); tq = np.arange(n) / SR   # quietschender Bürostuhl
add_at(tr['foley'], np.sin(sweep_phase(1150 + 260 * np.sin(2 * np.pi * 2.7 * tq))) * (.5 + .5 * np.sin(2 * np.pi * 5.4 * tq)) ** 3 * .10 + bp(white(n), 180, 900) * .10, 4.5, .9)
add_at(tr['foley'], sfx.whoosh(1.2, 900, 260, .6), 6.9, .9); add_at(tr['foley'], sfx.whiz(.25), 7.36, 1.3)
add_at(tr['foley'], sfx.whoosh(.5, 300, 1200, .5), 9.5, .8); add_at(tr['foley'], sfx.body_fall(1.0), 10.02, .8)
for d in (10.98, 11.16, 11.30): add_at(tr['foley'], click(), d, .75)
add_at(tr['foley'], sfx.whoosh(.45, 500, 1700, .5), 11.62, .8); add_at(tr['foley'], sfx.gun_clatter(), 12.62, .9, -.3)
# Stange fährt aus: Hydraulik + Gleiten + Glockenton
n = int(.85 * SR); tq = np.arange(n) / SR
add_at(tr['foley'], clunk(), 12.12, .6); add_at(tr['fx'], (lp(saw(np.linspace(70, 260, n), n), 1400) * .25 + bp(white(n), 900, 5000) * .10) * np.minimum(1, tq / .05) * np.clip((.85 - tq) / .1, 0, 1), 12.3, .9)
add_at(tr['fx'], sfx.bell(1568, 2.2, .8, .3) if hasattr(sfx, 'bell') else click(), 13.06, .9)
for k, p in enumerate((-.7, .6, .2, -.4, .75)): add_at(tr['foley'], click(1700 + 150 * k), 13.22 + k * .085, .42, p)
add_at(tr['foley'], sfx.heartbeat(.8), 13.75, .7); add_at(tr['foley'], clunk(), 14.55, .85)
for k, dt in (('rupp', .65), ('lugga', .55), ('xari', .55), ('loises', .55), ('michi', 1.5)): add_at(tr['foley'], sfx.gun_clatter(), E['drops'][k] + dt, .5)
# Drops, Publikum, Tröte
for bt, g in ((0, 1), (40, 1.1), (56, .7)): add_at(tr['fx'], sfx.sub_boom(1.5, 80, 32), beat(bt), .5 * g); add_at(tr['fx'], sfx.cymbal(2.6), beat(bt), .7 * g)
for bt in (16, 24, 48): add_at(tr['fx'], sfx.cymbal(2.0, .6), beat(bt), .4)
for bt, d in ((40, .16), (40.5, .16), (41, .16), (41.5, .75), (60, .16), (60.5, .16), (61, .75)): add_at(tr['fx'], airhorn(d), beat(bt), .30)
roar = sfx.crowd_roar(12.2, .5); roar *= np.interp(np.arange(len(roar)) / SR, [0, .15, 2, 6, 7.6, 8.2, 11.2, 12.2], [0, 1, .6, .35, .5, .85, .8, 0]); add_at(tr['crowd'], roar, bar(10), .8)
def woo(f0, f1, dur):
    n = int(dur * SR); u = np.linspace(0, 1, n); f = f0 + (f1 - f0) * np.sin(np.pi * u ** .7); s = saw(f * (1 + .012 * np.sin(2 * np.pi * 6 * u * dur)), n); return (bp(s, 280, 800) + .4 * bp(s, 900, 1700)) * np.sin(np.pi * u) ** .6 * .35
for bt in (40.3, 41.1, 42.6, 47.2, 52.8, 56.2, 57.5): add_at(tr['crowd'], woo(dsp.rng.uniform(260, 420), dsp.rng.uniform(560, 900), dsp.rng.uniform(.5, .9)), beat(bt), .55, dsp.rng.uniform(-.8, .8))
# Schlusston genau auf Takt 16
add_at(tr['chords'], stab([57, 64, 69, 72, 76, 81], .9, 5000), beat(64), 1.1); add_at(tr['bass'], bassnote(33, .6), beat(64), .9); add_at(tr['kick'], sfx.kick(1.0, True), beat(64), 1.0); add_at(tr['fx'], sfx.cymbal(1.0, .5), beat(64), .7)

# ---------- Mischung ----------
duck = np.ones(NF); ts = np.arange(int(.30 * SR)) / SR; dip = 1 - .72 * np.exp(-ts / .09)
for k in kicks: i = int(k * SR); m = min(len(dip), NF - i); duck[i:i + m] = np.minimum(duck[i:i + m], dip[:m])
for k in ('bass', 'chords', 'lead'): tr[k] *= duck[:, None]
tr['guns'] = dsp.reverb(tr['guns'], 1.5, .02, 4200, .30); tr['foley'] = dsp.reverb(tr['foley'], 1.4, .02, 4500, .22); tr['chords'] = dsp.reverb(tr['chords'], 1.1, .015, 6000, .20); tr['lead'] = dsp.reverb(tr['lead'], 1.6, .025, 6500, .22); tr['drums'] = dsp.reverb(tr['drums'], .7, .005, 7000, .10); tr['crowd'] = dsp.reverb(tr['crowd'], 1.6, .02, 5000, .35)
G = dict(guns=.85, foley=.80, kick=.74, drums=.95, bass=.50, chords=1.0, lead=1.05, fx=.60, crowd=.60)
if '--table' in sys.argv:
    print('s   ' + ' '.join(f'{k:>7}' for k in tr)); [print(f'{s:3d} ' + ' '.join(f'{20 * np.log10(np.sqrt(np.mean((tr[k][s * SR:(s + 1) * SR] * G[k]) ** 2)) + 1e-6):7.1f}' for k in tr)) for s in range(46)]
mix = sum(tr[k] * G[k] for k in tr)
gate = np.ones(NF); T = np.arange(NF) / SR; gate *= np.interp(T, [14.72, 14.95, 14.998, 15.0], [1, .05, .05, 1]) # kurze Stille vor dem Drop
mix = dsp.hp(mix * gate[:, None], 30, 4); mix = dsp.compress(mix, -17, 2.0, .01, .2, 3, sc_hp=150)
mix *= (np.minimum(1, T / .04) * np.clip((DUR - T) / .7, 0, 1))[:, None]
try:
    out = sys.argv[1]
except IndexError: out = 'party.wav'
def lufs(x):  # grobe K-Bewertung reicht zum Angleichen, Endkontrolle mit ffmpeg ebur128
    y = hp(x, 60); return 10 * np.log10(np.mean(y[int(15 * SR):int(45 * SR)] ** 2) * 2 + 1e-12)
mix *= 10 ** ((-14.0 - lufs(mix)) / 20); mix = dsp.limiter(mix, .84, .003, .06); sf.write(out, mix, SR, subtype='PCM_16'); print('ok', out, round(lufs(mix), 1))
