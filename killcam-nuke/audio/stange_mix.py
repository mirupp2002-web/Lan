# Ton für "Stange" (Beamer-Video 7): Gefecht, Stille, Stange fährt aus, Party-Beat mit Zeitlupe
# Aufruf: node tools/events.js audio/stange_events.json stange.html && cd audio && python stange_mix.py stange_mix.wav
import json, os, sys
import numpy as np
import soundfile as sf
import dsp
import sfx
from dsp import SR, add_at, add_stereo_at

E = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'stange_events.json')))
TL = E['TL']
DUR = float(TL['dur'])
NF = int(DUR * SR)
BT = 60.0 / TL['bpm']
BEAT0 = TL['beat']
PAN = dict(michi=.3, loises=.8, xari=.4, lugga=-.5, rupp=-.8, thorsten=0.0)
KIND = dict(michi='ak', loises='m4', xari='awp', lugga='smg', rupp='deagle', thorsten='ak')


def dance_time():
    """wie time.js: während des Spezialmoves läuft alles in Zeitlupe"""
    s0, s1, rate, ramp = 30.4, 34.9, .34, .45
    t = np.arange(NF) / SR
    a = np.clip((t - s0 + ramp) / ramp, 0, 1)
    b = np.clip((t - s1) / ramp, 0, 1)
    v = 1 - (1 - rate) * a * (1 - b)
    return np.concatenate([[0], np.cumsum(v)[:-1]]) / SR


def music():
    """Beat in Tanz-Zeit; wird danach auf die Filmzeit verzerrt (Tonhöhe sackt in der Zeitlupe ab)"""
    drums = np.zeros((NF, 2))
    tones = np.zeros((NF, 2))
    roots = [55.0, 43.65, 65.41, 49.0]                       # A F C G
    chords = [[220, 261.6, 329.6], [174.6, 220, 261.6], [261.6, 329.6, 392], [196, 246.9, 293.7]]
    lead = [0, 2, 1, 2, 0, 1, 2, 1]
    nbeats = int((DUR - BEAT0) / BT) + 1
    for i in range(nbeats):
        t = BEAT0 + i * BT
        bar = (i // 4) % 4
        add_at(drums, sfx.kick(1.0), t, .95)
        if i % 2 == 1:
            add_at(drums, sfx.clap(1.0), t, .55)
        add_at(drums, sfx.hat(True, 1.0), t + BT / 2, .5, .25)
        add_at(drums, sfx.hat(False, 1.0), t + BT / 4, .3, -.3)
        add_at(drums, sfx.hat(False, 1.0), t + 3 * BT / 4, .3, -.3)
        add_at(tones, sfx.bass808(roots[bar], BT * .48, 3.0, .3), t + BT / 2, .5)
        if i % 4 in (0, 2):
            add_at(tones, sfx.stab(chords[bar], .45, 1.0, 5200, 900, .2), t + BT / 2, .2, .2 if i % 4 else -.2)
        if i >= 8:
            for k in range(2):
                f = chords[bar][lead[(2 * i + k) % 8]] * 2
                add_at(tones, sfx.ping(f, .3, .09, 1.0), t + k * BT / 2, .13, .5 if k else -.5)
        if i % 16 == 0:
            add_at(drums, sfx.cymbal(2.2, .8), t, .35)
    return drums + dsp.reverb(tones, rt60=1.0, wet=.18, seed=5)


def build():
    guns = np.zeros((NF, 2))
    fx = np.zeros((NF, 2))
    amb = np.zeros((NF, 2))
    crowd = np.zeros((NF, 2))
    r = dsp.rng
    # ---- Gefecht
    for who, times in E['FIRE'].items():
        for t in times:
            add_at(guns, sfx.gunshot(KIND[who]), t, .28, PAN[who])
    for i in range(34):
        t = TL['fight0'] + r.uniform(.3, TL['click'] - TL['fight0'])
        add_at(fx, sfx.whiz(r.uniform(.3, 1.5)), t, .5, r.uniform(-.9, .9))
    add_at(fx, sfx.sub_boom(1.6), .35, .5)
    add_at(fx, sfx.cymbal(2.0, .6), .35, .25)
    # leeres Magazin, Waffe weg
    for i, t in enumerate((TL['click'], TL['click'] + .3, TL['click'] + .55)):
        add_at(fx, sfx.click_dry(1.0), t, .9)
    add_at(fx, sfx.whoosh(.55, 500, 2400, .6), TL['throwGun'], .8, -.3)
    add_at(fx, sfx.gun_clatter(), TL['throwGun'] + .75, .7, -.6)
    for who, t in TL['drop'].items():
        add_at(fx, sfx.gun_clatter(), t + .42, .5, PAN[who])
    # ---- Stille: Herzschlag, dann fährt die Stange aus
    for t in (14.25, 14.95, 15.6):
        add_at(fx, sfx.kick(.7, True), t, .6)
        add_at(fx, sfx.kick(.5, True), t + .2, .6)
    d = TL['rise1'] - TL['rise0']
    add_at(fx, sfx.riser(d, 90, 900, .5, 240, 1.0), TL['rise0'], .8)
    add_at(fx, sfx.slide_scrape(d), TL['rise0'], .35)
    add_at(fx, sfx.body_impact(1.0), TL['rise1'], .6)
    add_at(fx, sfx.bell(880, 2.0, .7, 1.0), TL['rise1'], .12)
    add_at(fx, sfx.sub_boom(1.2), TL['lightsOut'], .55)
    add_at(fx, sfx.click_dry(1.0), TL['lightsOut'] + .38, 1.0)
    add_at(fx, sfx.reverse_cymbal(1.2), BEAT0 - 1.2, .55)
    for i in range(12):
        add_at(fx, sfx.clap(.6), BEAT0 - .94 + .94 * (i / 12) ** .8, .2 + .03 * i)
    add_at(fx, sfx.sub_boom(1.6), BEAT0, .6)
    # ---- Spezialmove: Drehzahl steigt
    a, b = TL['special0'] + .8, TL['special1'] - 1.0
    n = int((b - a) * SR)
    u = np.linspace(0, 1, n)
    f = 55 * (1 + 3.2 * u ** 1.4) * (1 + .02 * np.sin(2 * np.pi * np.cumsum(9 + 20 * u) / SR))
    rev = dsp.lp(dsp.saw(f, n) + .6 * dsp.saw(f * 1.503, n), 2400, 2)
    rev *= np.minimum(1, u / .08) * np.minimum(1, (1 - u) / .05) * (.4 + .6 * u)
    add_at(fx, rev, a, .7)
    add_at(fx, sfx.riser(b - a, 300, 6000, .5), a, .7)
    for t in (34.5, 34.72, 34.94):
        add_at(fx, sfx.ping(1760, .2, .08, 1.0), t, .28)
    for t in (30.3, 31.9, 33.5):
        add_at(fx, sfx.whoosh(1.1, 250, 1500, .8), t, .8, r.uniform(-.5, .5))
    # ---- Jubel
    add_at(crowd, sfx.crowd_roar(2.2, .5), TL['spinGrip'], .25)
    add_at(crowd, sfx.crowd_roar(1.8, .5), TL['invert'] + .5, .3)
    n = int((DUR - TL['special1'] + .4) * SR)
    roar = sfx.crowd_roar(n / SR, .5) * np.minimum(1, np.arange(n) / (.3 * SR))
    add_at(crowd, roar, TL['special1'] - .4, .75)
    add_at(fx, sfx.sub_boom(1.8), TL['special1'] - .3, .6)
    add_at(fx, sfx.cymbal(2.6, 1.0), TL['special1'] - .3, .5)
    for k, (t, dur) in enumerate(((36.0, .22), (36.3, .22), (36.6, .9))):          # Tröte
        add_at(fx, sfx.stab([466, 587, 698], dur, 1.0, 6000, 3000, 2.0), t, .3)
    add_at(fx, sfx.sub_boom(1.6), TL['end'], .55)
    add_at(fx, sfx.stab([220, 261.6, 329.6, 440], 2.4, 1.0, 5000, 800, 1.0), TL['end'], .4)
    # Grundrauschen der Halle
    h = dsp.lp(dsp.pink(NF), 600, 2)
    h /= np.std(h) + 1e-9
    t = np.arange(NF) / SR
    amb[:] = (h * .03 * np.clip(1 - (t - TL['beat']) / .5, 0, 1))[:, None]
    return guns, fx, amb, crowd


def main(out='stange_mix.wav'):
    dsp.reseed(20261222)
    guns, fx, amb, crowd = build()
    guns = dsp.reverb(guns, rt60=1.3, predelay=.02, wet=.28, seed=9)
    mus = music()
    st = dance_time()
    idx = np.minimum(st * SR, NF - 1)
    x = np.arange(NF)
    mus = np.stack([np.interp(idx, x, mus[:, c]) for c in (0, 1)], 1)
    t = x / SR
    mus *= (np.clip((t - BEAT0 + .01) / .02, 0, 1) * (1 - .55 * np.clip((t - TL['end'] - .3) / .8, 0, 1)))[:, None]
    mix = guns * .55 + fx * .5 + amb * .6 + crowd * .45 + mus * .42
    mix = dsp.hp(mix, 32, 4)
    mix = dsp.compress(mix, thr_db=-18, ratio=2.4, attack=.008, release=.2, makeup_db=2.0, sc_hp=140)
    mix *= (np.minimum(1, t / .04) * np.clip((DUR - t) / 1.2, 0, 1) ** 1.3)[:, None]
    mix = dsp.limiter(mix, ceiling=.86, lookahead=.003, release=.06)
    sf.write(out, mix.astype(np.float32), SR, subtype='PCM_24')
    print('wrote', out, mix.shape, 'peak', np.max(np.abs(mix)))


if __name__ == '__main__':
    main(sys.argv[1] if len(sys.argv) > 1 else 'stange_mix.wav')
