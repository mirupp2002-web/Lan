# Gemeinsame Klänge der Videoserie "Thorsten und Michi": Akkordbegleitung, Klavier, Fläche, Akkordeon, Geräusche, Abmischung
import numpy as np
import soundfile as sf
import dsp
import sfx
from dsp import SR, add_at
from sonne_mix import pluck, piano

hz = lambda m: 440.0 * 2 ** ((m - 69) / 12)


# Motiv der Serie (aus "Sonnenuntergang"): vier Akkorde und Melodie als (Takt, Achtel, Ton)
THEME = [[38, 57, 62, 66, 69], [37, 57, 61, 64, 69], [35, 57, 62, 66, 69], [43, 59, 62, 66, 71]]
TUNE = [(1, 0, 78), (1, 4, 76), (1, 6, 74), (2, 0, 73), (2, 3, 74), (2, 5, 76), (2, 6, 78), (3, 0, 79), (3, 3, 78), (3, 5, 74), (3, 6, 76), (4, 0, 78), (4, 3, 81), (4, 6, 86)]


class Mix:
    def __init__(self, dur=15.0):
        self.dur, self.n = dur, int(dur * SR)
        self.t = np.arange(self.n) / SR
        self.gtr, self.pno, self.pad, self.dry, self.room = (np.zeros((self.n, 2)) for _ in range(5))

    def arp(self, notes, t0, t1, step, pat=(0, 2, 3, 4, 3, 2, 3, 1), gain=.42, seed=0):
        t, i = t0, 0
        while t < t1 - .02:
            k = pat[i % len(pat)] % len(notes)
            add_at(self.gtr, pluck(hz(notes[k]), 3.0, .42 if i % 2 else .55, seed * 31 + i), t + .005 * ((i * 7) % 3), gain * (1.4 if k == 0 else 1), -.25 + .12 * k)
            t, i = t + step, i + 1

    def strum(self, notes, t, gain=.5, gap=.06, seed=90):
        for i, m in enumerate(notes):
            add_at(self.gtr, pluck(hz(m), 4.0, .5, seed + i), t + i * gap, gain * (1 - .06 * i), -.35 + .1 * i)

    def melody(self, notes, gain=.26):
        for t, m in notes:
            add_at(self.pno, piano(hz(m)), t, gain, .15)

    def chord_pad(self, notes, a, e, gain=.035):
        env = np.clip((self.t - a + .4) / .9, 0, 1) * np.clip((e + .5 - self.t) / .9, 0, 1)
        env = env * env * (3 - 2 * env)
        for m in notes:
            for d, s in ((-4, 0), (4, 1)):
                f = hz(m) * 2 ** (d / 1200)
                self.pad[:, s] += sum(np.sin(2 * np.pi * f * h * self.t + m * h + s) / h ** 1.9 for h in (1, 2, 3, 4)) * env * gain

    def accordion(self, m, t0, d, gain=.10, pan=-.35):
        """Zungenstimmen: zwei leicht verstimmte Reihen mit Balgdruck"""
        n = int((d + .06) * SR)
        t = np.arange(n) / SR
        x = np.zeros(n)
        for det in (-7, 0, 8):
            f = hz(m) * 2 ** (det / 1200)
            x += sum(np.sin(2 * np.pi * f * h * t + h * det) * a for h, a in ((1, 1), (2, .62), (3, .48), (4, .28), (5, .22), (6, .12), (7, .09), (9, .04)) if f * h < 9000)
        env = np.minimum(1, t / .035) * np.clip((d + .06 - t) / .07, 0, 1) * (.88 + .12 * np.sin(2 * np.pi * 5.2 * t))
        add_at(self.room, x * env / 5, t0, gain, pan)

    def step(self, t, gain=.10, pan=0.0, hard=1.0):
        add_at(self.room, sfx.footstep(hard), t, gain, pan)

    def rustle(self, t0, d, gain, pan=0.0, lo=500, hi=4200):
        n = int(d * SR)
        add_at(self.dry, dsp.bp(dsp.pink(n), lo, hi, 2) * np.sin(np.pi * np.arange(n) / n) ** 1.5 * dsp.smooth_noise(n, 14, .7), t0, gain, pan)

    def crickets(self, gain=1.0, a=0.0, e=99.0):
        gate2 = np.clip((self.t - a) / .8, 0, 1) * np.clip((e - self.t) / .4, 0, 1)
        for f, rate, g, pan, ph in ((4350, 2.1, .016, -.7, 0), (4720, 1.7, .012, .75, .4), (3980, 2.6, .008, .2, .8)):
            x = np.sin(2 * np.pi * f * self.t) * (.5 + .5 * np.sin(2 * np.pi * 31 * self.t)) ** 2
            add_at(self.dry, x * np.clip(np.sin(np.pi * rate * self.t + ph * 6) * 4, 0, 1) * gate2, 0, g * gain, pan)

    def breeze(self, gain=1.0):
        for c in (0, 1):
            self.dry[:, c] += (dsp.lp(sfx.wind(self.n), 900, 2) * .030 + dsp.bp(dsp.pink(self.n), 2200, 7000, 2) * .0065 * dsp.smooth_noise(self.n, .5, .85)) * gain

    def birds(self, calls, gain=.035):
        b = np.zeros((self.n, 2))
        r = dsp.rng
        for t0, pan, base in calls:
            tt = t0
            for _ in range(int(r.integers(3, 6))):
                d = r.uniform(.07, .16)
                n = int(d * SR)
                u = np.arange(n) / n
                f = base * (1 + r.uniform(-.12, .12) + r.uniform(-.22, .22) * u + .05 * np.sin(2 * np.pi * r.uniform(1, 3) * u))
                add_at(b, np.sin(2 * np.pi * np.cumsum(f) / SR) * np.sin(np.pi * u) ** 1.5, tt, r.uniform(.5, 1), pan)
                tt += d + r.uniform(.03, .12)
        self.dry += dsp.reverb(b * gain, rt60=1.8, wet=.9, seed=12)

    def bell(self, m, t, gain=.05, pan=.2, dur=1.6):
        add_at(self.room, sfx.ping(hz(m), dur, .4, 1.0), t, gain, pan)

    def voices(self, t0, d, gain, base=170, seed=0, rise=.2):
        """Viele Stimmen auf 'oh/ah', keine echten Aufnahmen"""
        r = np.random.default_rng(seed)
        n = int(d * SR)
        t = np.arange(n) / SR
        for i in range(7):
            f0 = base * r.choice([.75, 1, 1.12, 1.33, 1.5]) * (1 + rise * np.exp(-t / .25) * r.uniform(.4, 1.2) - .12 * t / d) * (1 + .012 * np.sin(2 * np.pi * r.uniform(4, 6) * t + i))
            ph = 2 * np.pi * np.cumsum(f0) / SR
            src = sum(np.sin(h * ph) / h for h in range(1, 22))
            f1, f2 = r.uniform(430, 760), r.uniform(850, 1250)
            x = dsp.bp(src, f1 * .85, f1 * 1.15, 1) + .6 * dsp.bp(src, f2 * .88, f2 * 1.12, 1) + .08 * dsp.bp(dsp.pink(n), 1500, 4000, 1)
            a = r.uniform(.04, .12)
            add_at(self.room, x * np.minimum(1, t / a) * np.clip((d - t) / (.35 * d), 0, 1), t0 + r.uniform(0, .22), gain * r.uniform(.6, 1), r.uniform(-.8, .8))

    def chip(self, m, t, d=.10, gain=.05, pan=0.0):
        """Pulswelle wie aus einem alten Spielgerät"""
        n = int(d * SR)
        x = dsp.square_soft(hz(m), n) * np.minimum(1, np.arange(n) / 60) * np.clip((n - np.arange(n)) / (.25 * n), 0, 1)
        add_at(self.room, x, t, gain, pan)

    def claps(self, t0, t1, rate, gain, seed=0):
        r = np.random.default_rng(seed)
        t = t0
        while t < t1:
            add_at(self.room, sfx.clap(.6), t, gain * r.uniform(.5, 1), r.uniform(-.7, .7))
            t += r.exponential(1 / rate)

    def grass_steps(self, t0, t1, step, gain=.04, pan=0.0):
        r = np.random.default_rng(int(t0 * 100) + 7)
        while t0 < t1:
            n = int(.22 * SR)
            u = np.arange(n) / n
            x = dsp.bp(dsp.pink(n), 700, 5200, 2) * np.sin(np.pi * u ** .6) ** 2 * (.7 + .3 * r.random(n)) + dsp.lp(dsp.pink(n), 160, 2) * np.exp(-u * 9) * .7
            add_at(self.dry, x, t0, gain * r.uniform(.8, 1.15), pan + r.uniform(-.1, .1))
            t0 += step

    def write(self, out, music=.105, a=1.0, e=14.0, rt=2.4, room_rt=1.3, room_wet=.28, fade_in=.5, duck=None):
        m = dsp.reverb(self.gtr * .78 + self.pno * .72, rt60=rt, predelay=.03, damp=4200, wet=.42, seed=4, tail_energy=.8) + dsp.reverb(self.pad, rt60=3.0, wet=.5, seed=8)
        w = m[int(a * SR):int(e * SR)]
        m = m / (np.sqrt(np.mean(w ** 2)) + 1e-9) * music
        if duck is not None:
            m *= duck[:, None]
        x = dsp.hp(m[:self.n] + self.dry + dsp.reverb(self.room, rt60=room_rt, wet=room_wet, seed=5)[:self.n], 35, 2)
        x = dsp.compress(x, thr_db=-16, ratio=1.8, attack=.02, release=.3, makeup_db=1.0)
        x *= (np.minimum(1, self.t / fade_in) * np.clip((self.dur - self.t) / 1.2, 0, 1) ** 1.2)[:, None]
        x = dsp.limiter(x, ceiling=.84, lookahead=.003, release=.08)
        sf.write(out, x.astype(np.float32), SR, subtype='PCM_24')
        rms = 20 * np.log10(np.sqrt(np.mean(x ** 2)) + 1e-9)
        print('wrote', out, x.shape, 'peak %.2f rms %.1f dB' % (np.max(np.abs(x)), rms))
