# Klangerzeuger für den Party-Film (aus dem Nuke-Film übernommen) (alles synthetisch, numpy)
import numpy as np
import dsp
from dsp import SR, white, pink, brown, lp, hp, bp, expenv, sweep_phase, saw, narrow_noise, smooth_noise


def R():
    return dsp.rng


# ------------------------------------------------------------ Waffen
GUNS = {
    'ak':     dict(crack_hp=1500, crack_tau=.0035, body=(450, 3200), body_tau=.045, boom=(150, 52), boom_tau=.12, a=(.9, 1.0, 1.1), tail=.20, gain=1.00),
    'm4':     dict(crack_hp=2200, crack_tau=.0030, body=(900, 5200), body_tau=.030, boom=(185, 70), boom_tau=.07, a=(.9, .9, .7), tail=.12, gain=.85),
    'awp':    dict(crack_hp=900,  crack_tau=.0060, body=(300, 2600), body_tau=.10,  boom=(120, 36), boom_tau=.32, a=(1.0, 1.1, 1.5), tail=.55, gain=1.25),
    'smg':    dict(crack_hp=2800, crack_tau=.0025, body=(1200, 6500), body_tau=.022, boom=(230, 100), boom_tau=.05, a=(.8, .8, .45), tail=.09, gain=.62),
    'deagle': dict(crack_hp=1300, crack_tau=.0050, body=(500, 3600), body_tau=.07,  boom=(135, 48), boom_tau=.17, a=(1.0, 1.0, 1.2), tail=.30, gain=1.10),
}
WEAPON = {'michi': 'ak', 'loises': 'm4', 'xari': 'awp', 'lugga': 'smg', 'rupp': 'deagle', 'thorsten': 'm4'}


def gunshot(kind):
    P = GUNS[kind]
    n = int(.9 * SR)
    t = np.arange(n) / SR
    j = R().uniform(.93, 1.07)
    crack = hp(white(n), P['crack_hp'] * j, 2) * np.exp(-t / (P['crack_tau'] * j))
    body = bp(white(n), P['body'][0] * j, P['body'][1] * j, 2) * np.exp(-t / (P['body_tau'] * j))
    f = P['boom'][1] + (P['boom'][0] - P['boom'][1]) * np.exp(-t / .035)
    boom = np.sin(sweep_phase(f * j)) * np.exp(-t / P['boom_tau']) * np.minimum(1, t / .0015)
    rumble = lp(white(n), 380, 2) * np.exp(-t / P['tail']) * .3
    a = P['a']
    x = a[0] * crack + a[1] * body + a[2] * boom + rumble
    x = np.tanh(1.5 * x)
    x *= np.minimum(1, t / .0004)
    return x * P['gain']


def whiz(d):
    """Geschoss zischt vorbei; d = Abstand in m (nah = laut, hell, kurz)"""
    dur = float(np.clip(.12 + .05 * d, .12, .32))
    n = int(dur * SR)
    t = np.arange(n) / SR
    u = t / dur
    f = 1900 + 7000 * (1 - u) ** 1.3
    tone = np.sin(sweep_phase(f))
    nz = bp(white(n), 2200, 9500, 2)
    env = np.exp(-((u - .42) / .2) ** 2) * np.minimum(1, t / .004)
    x = (.55 * tone + .9 * nz) * env
    amp = 1.0 / (1.0 + 1.3 * d)
    return x * amp


def dirt_hit():
    n = int(.25 * SR)
    t = np.arange(n) / SR
    x = lp(white(n), 700, 2) * np.exp(-t / .035) + .5 * np.sin(2 * np.pi * 85 * t) * np.exp(-t / .05)
    x += bp(white(n), 900, 4000, 2) * np.exp(-t / .02) * .35
    return x * .5


# ------------------------------------------------------------ Foley
def cloth_swish(dur=.55, lo=450, hi=3200, peak=.35, skew=.4):
    n = int(dur * SR)
    x = bp(white(n), lo, hi, 2)
    u = np.linspace(0, 1, n)
    e = np.sin(np.pi * u ** (np.log(.5) / np.log(skew))) ** 2
    return x * e * peak


def air_rush(dur, f0, f1, peak=.3, bw=900):
    n = int(dur * SR)
    f = np.geomspace(f0, f1, n)
    x = narrow_noise(n, f, bw) + .5 * narrow_noise(n, f * 1.7, bw * 1.5)
    u = np.linspace(0, 1, n)
    e = np.sin(np.pi * u) ** 1.5
    return x * e * peak


def footstep(hard=1.0):
    n = int(.22 * SR)
    t = np.arange(n) / SR
    thud = lp(white(n), 260, 2) * np.exp(-t / .035) + np.sin(2 * np.pi * (70 + 35 * np.exp(-t / .02)) * t) * np.exp(-t / .05) * .55
    crunch = bp(white(n), 1100, 5200, 2) * np.exp(-t / .022) * R().uniform(.30, .5)
    grit = hp(white(n), 3200, 2) * np.exp(-t / .010) * .22
    return (thud * .9 + crunch + grit) * hard * .6


def slide_scrape(dur=1.0):
    n = int(dur * SR)
    t = np.arange(n) / SR
    u = t / dur
    spray = hp(white(n), 2300, 2) * np.exp(-t / .11) * (1 - np.exp(-t / .008)) * .55
    body = bp(white(n), 220, 2300, 2) * (1 - np.exp(-t / .03)) * np.clip(1 - u ** 1.6, 0, 1) * .9
    imp = (R().random(n) < (520 / SR)).astype(float) * R().standard_normal(n)
    grit = bp(imp, 1500, 7000, 2) * np.clip(1 - u ** 1.3, 0, 1) * 2.2
    low = lp(white(n), 160, 2) * (1 - np.exp(-t / .04)) * np.clip(1 - u, 0, 1) * 1.0
    return (spray + body + grit + low) * .55


def body_impact(power=1.0, fs=1.0):
    """Treffer (Grätsche): fs>1 verschiebt alles nach oben (für Zeitlupen-Stellen, die später heruntergezogen werden)"""
    n = int(.8 * SR)
    t = np.arange(n) / SR
    thump = np.sin(sweep_phase((46 + 95 * np.exp(-t / .03)) * fs)) * np.exp(-t / .15)
    slap = bp(white(n), 450 * fs, 3600 * fs, 2) * np.exp(-t / .03)
    snap = hp(white(n), 2400 * fs, 2) * np.exp(-t / .006)
    air = lp(white(n), 650 * fs, 2) * np.exp(-t / .12) * .6
    x = 1.0 * thump + .85 * slap + .7 * snap + air
    return np.tanh(1.3 * x) * power


def body_fall(size=1.0):
    n = int(.9 * SR)
    t = np.arange(n) / SR
    thump = np.sin(sweep_phase(58 + 45 * np.exp(-t / .04))) * np.exp(-t / .13)
    noise = lp(white(n), 800, 2) * np.exp(-t / .10)
    cloth = bp(white(n), 300, 2600, 2) * np.exp(-t / .05) * .6
    dust = bp(white(n), 400, 3200, 2) * np.minimum(1, t / .03) * np.exp(-t / .26) * .4
    return np.tanh(1.2 * (thump + .6 * noise + cloth)) * .9 * size + dust * .5 * size


def gun_clatter():
    n = int(.8 * SR)
    out = np.zeros(n)
    times = [0, .105, .19, .26, .31, .345]
    amps = [1, .6, .42, .26, .15, .08]
    for tm, a in zip(times, amps):
        m = int(.25 * SR)
        t = np.arange(m) / SR
        hit = np.zeros(m)
        for _ in range(3):
            f = R().uniform(1300, 5200)
            hit += np.sin(2 * np.pi * f * t) * np.exp(-t / R().uniform(.012, .04)) * R().uniform(.4, 1)
        hit += hp(white(m), 3000, 2) * np.exp(-t / .004) * .8
        hit += np.sin(2 * np.pi * 120 * t) * np.exp(-t / .03) * .6
        i = int(tm * SR)
        out[i:i + m] += hit[:max(0, min(m, n - i))] * a
    return out * .35


def land_thud():
    n = int(1.0 * SR)
    t = np.arange(n) / SR
    x = np.sin(sweep_phase(40 + 40 * np.exp(-t / .05))) * np.exp(-t / .22)
    x += lp(white(n), 420, 2) * np.exp(-t / .12) * .8
    x += bp(white(n), 800, 4200, 2) * np.exp(-t / .03) * .35
    return np.tanh(1.2 * x) * .9


def dust_puff(dur=.6, peak=.3):
    n = int(dur * SR)
    t = np.arange(n) / SR
    x = bp(white(n), 350, 2600, 2) * np.minimum(1, t / .03) * np.exp(-t / (dur * .33))
    return x * peak


def body_crack():
    """Nacken-/Knochenknacken: 2-3 trockene Klicks"""
    n = int(.25 * SR)
    t = np.arange(n) / SR
    x = np.zeros(n)
    for tm, a in [(0, 1.0), (.022, .6), (.05, .35)]:
        i = int(tm * SR)
        m = n - i
        tt = np.arange(m) / SR
        c = bp(white(m), 900, 4800, 2) * np.exp(-tt / .004) + np.sin(2 * np.pi * R().uniform(260, 420) * tt) * np.exp(-tt / .012) * .6
        x[i:] += c * a
    return x * .7


def cloth_snap(dur=.18):
    """Karte wird gezogen / Stoff schnappt"""
    n = int(dur * SR)
    t = np.arange(n) / SR
    x = hp(white(n), 1800, 2) * np.exp(-t / .03) + bp(white(n), 300, 2500, 2) * np.exp(-t / .06) * .5
    return x * .6


# ------------------------------------------------------------ Film-Bus: Impact, Risers, Rhythmus
def sub_boom(dur=1.6, f0=78, f1=30, tau=.55, drive=2.2, k=.12):
    n = int(dur * SR)
    t = np.arange(n) / SR
    f = f1 + (f0 - f1) * np.exp(-t / k)
    x = np.sin(sweep_phase(f)) * np.exp(-t / tau) * np.minimum(1, t / .003)
    return np.tanh(drive * x) / np.tanh(drive)


def cymbal(dur=2.6, tau=.9, lo=4200):
    n = int(dur * SR)
    t = np.arange(n) / SR
    x = hp(white(n), lo, 2) * np.exp(-t / tau) * np.minimum(1, t / .002)
    # leicht metallische Teiltöne
    for f in (5320, 6870, 8210, 9640):
        x += .06 * np.sin(2 * np.pi * f * t + R().uniform(0, 6)) * np.exp(-t / (tau * .7))
    return x * .5


def reverse_cymbal(dur=1.2, lo=3000, power=3.0):
    n = int(dur * SR)
    u = np.linspace(0, 1, n)
    x = hp(white(n), lo, 2) * (u ** power)
    return x * .7


def riser(dur, f0=300, f1=5500, peak=.5, bw=700, power=2.0):
    n = int(dur * SR)
    u = np.linspace(0, 1, n)
    f = f0 * (f1 / f0) ** u
    x = narrow_noise(n, f, bw) + .7 * narrow_noise(n, f * 1.5, bw * 1.3) + .4 * narrow_noise(n, f * .5, bw * .6)
    x *= u ** power
    return x * peak / (np.std(x) * 4 + 1e-9)


def whoosh(dur, f0, f1, peak=.5, bw=1000, shape=1.5):
    n = int(dur * SR)
    u = np.linspace(0, 1, n)
    f = f0 * (f1 / f0) ** u
    x = narrow_noise(n, f, bw) + .6 * narrow_noise(n, f * 1.8, bw * 1.5)
    e = np.sin(np.pi * u) ** shape
    return x * e * peak / (np.std(x) * 3 + 1e-9)


def kick(power=1.0, long=False):
    n = int((.55 if long else .38) * SR)
    t = np.arange(n) / SR
    f = 44 + 120 * np.exp(-t / .018)
    x = np.sin(sweep_phase(f)) * np.exp(-t / (.24 if long else .15))
    x += hp(white(n), 2000, 2) * np.exp(-t / .003) * .3
    return np.tanh(1.6 * x) * power


def clap(power=1.0):
    n = int(.4 * SR)
    t = np.arange(n) / SR
    x = np.zeros(n)
    for tm in (0, .011, .022):
        i = int(tm * SR)
        m = n - i
        tt = np.arange(m) / SR
        x[i:] += bp(white(m), 1000, 5200, 2) * np.exp(-tt / .008) * .8
    x += bp(white(n), 900, 4800, 2) * np.exp(-t / .11) * .55 * np.minimum(1, t / .025)
    return x * power * .8


def hat(open_=False, power=1.0):
    n = int((.35 if open_ else .09) * SR)
    t = np.arange(n) / SR
    x = hp(white(n), 7000, 2) * np.exp(-t / (.12 if open_ else .022))
    return x * power * .45


def bass808(f, dur=.7, drive=3.0, tau=.6):
    n = int(dur * SR)
    t = np.arange(n) / SR
    fr = f * (1 + 1.6 * np.exp(-t / .018))
    x = np.sin(sweep_phase(fr)) * np.exp(-t / tau) * np.minimum(1, t / .002)
    rel = np.clip((dur - t) / .06, 0, 1)
    x = np.tanh(drive * x) / np.tanh(drive) * rel
    return x


def heartbeat(power=1.0):
    n = int(.6 * SR)
    t = np.arange(n) / SR
    def thump(t0, a, f):
        m = n
        tt = np.arange(m) / SR - t0
        e = (tt >= 0) * np.exp(-np.maximum(tt, 0) / .07) * np.minimum(1, np.maximum(tt, 0) / .004)
        return a * np.sin(2 * np.pi * (f + 25 * np.exp(-np.maximum(tt, 0) / .03)) * np.maximum(tt, 0)) * e
    x = thump(0, 1.0, 46) + thump(.23, .7, 42)
    x += lp(white(n), 160, 2) * (np.exp(-t / .05) + .6 * np.exp(-np.maximum(t - .23, 0) / .05) * (t >= .23)) * .35
    return np.tanh(1.6 * x) * power


def ring(dur=1.5, peak=.05):
    n = int(dur * SR)
    t = np.arange(n) / SR
    u = t / dur
    e = np.minimum(1, u / .1) * (1 - u) ** 1.2
    x = np.sin(2 * np.pi * 6100 * t) + .6 * np.sin(2 * np.pi * 4300 * t + 1.1) + .3 * np.sin(2 * np.pi * 8200 * t + 2.0)
    return x * e * peak


def pad(freqs, dur, cutoffs=((0, 300), (1, 2500)), detune=(-9, 0, 9), level=.3, atk=.5, rel=.8):
    """Säge-Pad mit Filterfahrt; cutoffs = ((t_rel, Hz), ...) wird per Crossfade mehrerer Tiefpässe angenähert"""
    n = int(dur * SR)
    t = np.arange(n) / SR
    x = np.zeros(n)
    for f in freqs:
        for d in detune:
            x += saw(f, n, d + R().uniform(-1.5, 1.5)) * (1 / len(detune))
    x /= max(1, len(freqs)) ** .5
    # Filterfahrt über 5 feste Tiefpässe
    cf = np.array([c[1] for c in cutoffs], float)
    ct = np.array([c[0] for c in cutoffs], float) * dur
    cur = np.interp(t, ct, cf)
    bank_f = np.geomspace(max(120, cf.min() * .7), min(9000, cf.max() * 1.4), 6)
    bank = [lp(x, f, 2) for f in bank_f]
    out = np.zeros(n)
    lc = np.log(cur)
    lf = np.log(bank_f)
    for i in range(len(bank_f)):
        # Dreiecksgewicht um jeweilige Filterstelle
        d = np.abs(lc - lf[i]) / (lf[1] - lf[0])
        w = np.clip(1 - d, 0, 1)
        out += bank[i] * w
    env = np.minimum(1, t / atk) * np.clip((dur - t) / rel, 0, 1)
    return out * env * level


def whistle(dur=.85, f=3050, level=.55):
    n = int(dur * SR)
    t = np.arange(n) / SR
    fr = f * (1 + .04 * np.exp(-t / .05)) * (1 + .004 * np.sin(2 * np.pi * 6 * t))
    ph = sweep_phase(fr)
    trill = .72 + .28 * np.sin(2 * np.pi * 36 * t)
    x = (np.sin(ph) + .8 * np.sin(sweep_phase(fr * 1.025)) * trill + .15 * np.sin(2 * ph)) * .6
    br = bp(white(n), 2200, 6500, 2) * .22
    env = np.minimum(1, t / .02) * np.clip((dur - t) / .06, 0, 1) * (.9 + .1 * np.sin(2 * np.pi * 3 * t))
    return (x + br) * env * level


def crowd_roar(dur, peak=.5, gust_rate=1.3):
    """Stadion-/Menschenrauschen: Rosa Rauschen, Formant-Band 300-2600, Böen"""
    n = int(dur * SR)
    x = bp(pink(n), 280, 2600, 2) + .35 * bp(pink(n), 90, 300, 2)
    x *= smooth_noise(n, gust_rate, .55)
    return x * peak / (np.std(x) * 3 + 1e-9)


FORMANTS = {'i': (270, 2290, 3010), 'u': (300, 870, 2240), 'a': (730, 1090, 2440)}


def _vowel(src, v, scale=1.0, q=(9, 12, 14), g=(1.0, .55, .25)):
    out = np.zeros_like(src)
    for fc, qq, gg in zip(FORMANTS[v], q, g):
        fc = min(fc * scale, SR * .45)
        bw = fc / qq
        out += bp(src, max(40, fc - bw / 2), fc + bw / 2, 2) * gg
    return out


def siuuu_voice(dur=1.5, f_base=150, scale=1.0, seed=0):
    """eine 'Siuuu'-Stimme: s-Rauschen, dann /i/ steigend, dann langes /u/"""
    r = np.random.default_rng(seed)
    n = int(dur * SR)
    t = np.arange(n) / SR
    # Tonhöhenverlauf
    f0 = np.interp(t, [0, .10, .30, .55, 1.0, dur], [f_base * .85, f_base * .9, f_base * 1.32, f_base * 1.42, f_base * 1.30, f_base * 1.18])
    vib = 1 + .012 * np.sin(2 * np.pi * (5.2 + r.uniform(-.5, .5)) * t + r.uniform(0, 6)) * np.minimum(1, t / .5)
    src = saw(f0 * vib, n, r.uniform(-6, 6))
    src += lp(white(n), 5000, 1) * .15
    vi = _vowel(src, 'i', scale)
    vu = _vowel(src, 'u', scale)
    mix = np.clip((t - .20) / .18, 0, 1)
    v = vi * (1 - mix) + vu * mix
    env = np.interp(t, [0, .06, .14, .30, .55, dur - .25, dur], [0, .0, .65, .9, 1.0, .8, 0])
    sib = hp(white(n), 4500, 2) * np.exp(-((t - .06) / .05) ** 2) * .55
    return (v * env * 4.4 + sib * .22)


# ------------------------------------------------------------ weitere Bausteine
def ping(f, dur=.5, tau=.18, level=.2):
    n = int(dur * SR)
    t = np.arange(n) / SR
    x = np.sin(2 * np.pi * f * t) + .35 * np.sin(2 * np.pi * f * 2.76 * t) * np.exp(-t / (tau * .5))
    return x * np.exp(-t / tau) * np.minimum(1, t / .002) * level


def bell(f, dur=1.6, tau=.55, level=.2):
    n = int(dur * SR)
    t = np.arange(n) / SR
    x = np.sin(2 * np.pi * f * t) + .5 * np.sin(2 * np.pi * f * 2.0 * t) * np.exp(-t / (tau * .6)) + .3 * np.sin(2 * np.pi * f * 3.01 * t) * np.exp(-t / (tau * .4))
    return x * np.exp(-t / tau) * np.minimum(1, t / .003) * level


def stab(freqs, dur=1.4, level=.4, cut0=4200, cut1=900, tau=.9):
    """Akkord-Stoß: Säge-Chor mit schnell schließendem Tiefpass"""
    n = int(dur * SR)
    t = np.arange(n) / SR
    x = np.zeros(n)
    for f in freqs:
        for d in (-11, -4, 4, 11):
            x += saw(f, n, d + R().uniform(-2, 2)) * .25
    x /= max(1, len(freqs)) ** .5
    fs_ = np.geomspace(cut1, cut0, 5)
    bank = [lp(x, f, 2) for f in fs_]
    cur = cut1 + (cut0 - cut1) * np.exp(-t / .22)
    lc, lf = np.log(cur), np.log(fs_)
    out = np.zeros(n)
    for i in range(len(fs_)):
        w = np.clip(1 - np.abs(lc - lf[i]) / (lf[1] - lf[0]), 0, 1)
        out += bank[i] * w
    env = np.exp(-t / tau) * np.minimum(1, t / .006) * np.clip((dur - t) / .1, 0, 1)
    return out * env * level


def click_dry(level=.4):
    """leeres Magazin: metallisches Klicken"""
    n = int(.12 * SR)
    t = np.arange(n) / SR
    x = bp(white(n), 1800, 6500, 2) * np.exp(-t / .006) + np.sin(2 * np.pi * 1350 * t) * np.exp(-t / .02) * .5 + np.sin(2 * np.pi * 240 * t) * np.exp(-t / .04) * .4
    return x * level


def wind(n):
    x = bp(pink(n), 90, 1700, 2)
    x *= smooth_noise(n, .32, .8)
    x += hp(pink(n), 2600, 2) * .06 * smooth_noise(n, .5, .7)
    return x / (np.std(x) + 1e-9)


def hum(n):
    t = np.arange(n) / SR
    x = np.sin(2 * np.pi * 100 * t) * .6 + np.sin(2 * np.pi * 200.3 * t) * .25 + np.sin(2 * np.pi * 50.1 * t) * .3
    x *= .6 + .4 * smooth_noise(n, .2, 1.0)
    x += lp(brown(n), 140, 2) * .5
    return x / (np.std(x) + 1e-9)


def stretch(x, f):
    """Zeitdehnung durch Neuabtastung (Tonhöhe sinkt um 1/f)"""
    n = int(len(x) * f)
    pos = np.arange(n) / f
    return np.interp(pos, np.arange(len(x)), x)
