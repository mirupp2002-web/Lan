# Ton für "Sonnenuntergang" (Beamer-Video 8): gezupfte Gitarre, Klavier, Fläche, Wind, Grillen, Vögel, Schritte im Gras
# Aufruf: cd audio && python sonne_mix.py sonne_mix.wav   (Zeiten wie src/sonne/time.js)
import sys
import numpy as np
import soundfile as sf
import scipy.signal as sg
import dsp
import sfx
from dsp import SR, add_at

DUR, STOP, SIT, LAND, FINAL = 15.0, 9.5, 9.55, 8.0, 11.4
NF = int(DUR * SR)
T0, BAR = .3, (FINAL - .3) / 4                  # vier Takte, der Schlussakkord liegt auf dem letzten Schnitt
hz = lambda m: 440.0 * 2 ** ((m - 69) / 12)


def pluck(f, dur=2.6, bright=.45, seed=0):
    """Karplus-Strong-Saite, weich angezupft"""
    r = np.random.default_rng(seed)
    n, p = int(dur * SR), SR / f - .5
    k = int(p)
    fr = p - k
    exc = np.zeros(n)
    e = r.standard_normal(k + 1)
    exc[:k + 1] = sg.lfilter([bright], [1, bright - 1], e)
    exc[:k + 1] -= np.mean(exc[:k + 1])               # kein Gleichanteil, sonst brummt die Saite
    g = .5 ** (1 / (f * .55)) * .9992
    a = np.zeros(k + 3)                          # y[n] = x[n] + g * (Mittelwert und Bruchteil der verzögerten Saite)
    a[0] = 1
    c = np.convolve([.5, .5], [1 - fr, fr])
    a[k:k + 3] -= g * c
    y = sg.lfilter([1], a, exc)
    y = dsp.hp(dsp.lp(y, 4200, 1), .7 * f, 3)
    y *= np.minimum(1, np.arange(n) / (.002 * SR)) * np.exp(-np.arange(n) / SR / (dur * .5))
    return y / (np.max(np.abs(y)) + 1e-9)


def piano(f, dur=3.4):
    t = np.arange(int(dur * SR)) / SR
    y = sum(a * np.sin(2 * np.pi * f * h * np.sqrt(1 + .0004 * h * h) * t) * np.exp(-t * (.9 + .75 * h)) for h, a in ((1, 1), (2, .38), (3, .16), (4, .07), (5, .03)))
    return y * np.minimum(1, t / .009)


def music():
    g, p, pad = (np.zeros((NF, 2)) for _ in range(3))
    # D, A/Cis, h7, Gmaj7, D: Basston + Zupfmuster in Achteln
    ch = [[38, 57, 62, 66, 69], [37, 57, 61, 64, 69], [35, 57, 62, 66, 69], [43, 59, 62, 66, 71]]
    pat = [0, 2, 3, 4, 3, 2, 3, 1]
    for b, c in enumerate(ch):
        for i, k in enumerate(pat):
            t = T0 + b * BAR + i * BAR / 8 + (.006 * ((i * 7) % 3))
            add_at(g, pluck(hz(c[k]), 3.0, .42 if i % 2 else .55, b * 10 + i), t, (.62 if k == 0 else .40) * (.75 + .08 * b), -.25 + .12 * k)
    for i, m in enumerate([38, 45, 50, 57, 62, 66, 69, 74]):            # Schlussakkord als Arpeggio
        add_at(g, pluck(hz(m), 4.0, .5, 90 + i), FINAL + i * .085, .55 - .03 * i, -.35 + .1 * i)
    mel = [(1, 0, 78), (1, 4, 76), (1, 6, 74), (2, 0, 73), (2, 3, 74), (2, 5, 76), (2, 6, 78), (3, 0, 79), (3, 3, 78), (3, 5, 74), (3, 6, 76), (4, 0, 78), (4, 3, 81), (4, 6, 86)]
    for b, e, m in mel:
        add_at(p, piano(hz(m)), T0 + b * BAR + e * BAR / 8, .26 if (b, e) != (4, 6) else .15, .18)
        if e == 0:
            add_at(p, piano(hz(m - 12)), T0 + b * BAR, .12, .05)
    t = np.arange(NF) / SR
    for b, c in enumerate(ch + [[38, 57, 62, 66, 69]]):
        a, e = T0 + b * BAR, T0 + (b + 1) * BAR if b < 4 else DUR
        env = np.clip((t - a + .5) / 1.0, 0, 1) * np.clip((e + .5 - t) / 1.0, 0, 1)
        env = env * env * (3 - 2 * env)
        for m in c[1:] + [c[0] + 12]:
            for d, s in ((-4, 0), (4, 1)):
                f = hz(m) * 2 ** (d / 1200)
                w = sum(np.sin(2 * np.pi * f * h * t + m * h + s) / h ** 1.9 for h in (1, 2, 3, 4))
                pad[:, s] += w * env * .035 * (.45 + .55 * t / DUR)
    return dsp.reverb(g * .78 + p * .72, rt60=2.4, predelay=.03, damp=4200, wet=.42, seed=4, tail_energy=.8) + dsp.reverb(pad, rt60=3.0, wet=.5, seed=8)


def nature():
    r = dsp.rng
    out = np.zeros((NF, 2))
    t = np.arange(NF) / SR
    for c in (0, 1):
        w = sfx.wind(NF)
        out[:, c] += dsp.lp(w, 900, 2) * .030
        out[:, c] += dsp.bp(dsp.pink(NF), 2200, 7000, 2) * .0065 * dsp.smooth_noise(NF, .5, .85)      # Gräser rascheln
    for f, rate, g, pan, ph in ((4350, 2.1, .016, -.7, 0), (4720, 1.7, .012, .75, .4), (3980, 2.6, .008, .2, .8)):   # Grillen
        x = np.sin(2 * np.pi * f * t) * (.5 + .5 * np.sin(2 * np.pi * 31 * t)) ** 2
        gate = np.clip(np.sin(2 * np.pi * (rate / 2) * t + ph * 6) * 4, 0, 1) * (.4 + .6 * np.clip(t / 9, 0, 1))
        add_at(out, x * gate, 0, g, pan)
    birds = np.zeros((NF, 2))
    for t0, pan, base in ((.7, -.6, 3300), (2.6, .7, 2700), (4.9, -.2, 3700), (7.0, .5, 3100), (10.2, -.75, 2900), (12.9, .6, 2500)):   # Abendvögel
        tt = t0
        for _ in range(int(r.integers(3, 6))):
            d = r.uniform(.07, .16)
            n = int(d * SR)
            u = np.arange(n) / n
            f = base * (1 + r.uniform(-.12, .12) + r.uniform(-.22, .22) * u + .05 * np.sin(2 * np.pi * r.uniform(1, 3) * u))
            add_at(birds, np.sin(2 * np.pi * np.cumsum(f) / SR) * np.sin(np.pi * u) ** 1.5, tt, r.uniform(.5, 1), pan)
            tt += d + r.uniform(.03, .12)
    out += dsp.reverb(birds * .035, rt60=1.8, wet=.9, seed=12)
    # Schritte im Gras, Hinsetzen, Schmetterling
    st = np.zeros((NF, 2))
    step, k, ts = 1.22 / 2 / 1.02, 0, .22
    while ts < STOP:
        for pan, off, g in ((-.18, 0, 1), (.18, .035, .8)):
            n = int(.24 * SR)
            u = np.arange(n) / n
            x = dsp.bp(dsp.pink(n), 700, 5200, 2) * np.sin(np.pi * u ** .6) ** 2 * (.7 + .3 * r.random(n)) + dsp.lp(dsp.pink(n), 160, 2) * np.exp(-u * 9) * .7
            add_at(st, x, ts + off, .040 * g * r.uniform(.8, 1.15), pan)
        ts += step
    for t0, d, g in ((SIT + .35, .9, .045), (SIT + 1.15, .5, .060), (12.4, .8, .022)):
        n = int(d * SR)
        add_at(st, dsp.bp(dsp.pink(n), 500, 4200, 2) * np.sin(np.pi * np.arange(n) / n) ** 1.5 * dsp.smooth_noise(n, 14, .7), t0, g, 0)
    for i, m in enumerate((93, 98)):
        add_at(st, sfx.ping(hz(m), .9, .28, 1.0), LAND + .05 + i * .07, .028, .3)
    return out + st


def main(out='sonne_mix.wav'):
    dsp.reseed(20261223)
    m = music()
    m = m / np.sqrt(np.mean(m[int(2 * SR):int(13 * SR)] ** 2)) * .105
    mix = dsp.hp(m + nature() * 1.15, 35, 2)
    mix = dsp.compress(mix, thr_db=-16, ratio=1.8, attack=.02, release=.3, makeup_db=1.0)
    t = np.arange(NF) / SR
    mix *= (np.minimum(1, t / .5) * np.clip((DUR - t) / 1.4, 0, 1) ** 1.2)[:, None]
    mix = dsp.limiter(mix, ceiling=.84, lookahead=.003, release=.08)
    sf.write(out, mix.astype(np.float32), SR, subtype='PCM_24')
    print('wrote', out, mix.shape, 'peak', np.max(np.abs(mix)))


if __name__ == '__main__':
    main(sys.argv[1] if len(sys.argv) > 1 else 'sonne_mix.wav')
