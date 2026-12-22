# Ton Folge 2 "Spaghetti": Akkordeon-Walzer im Hof, Besteck, Schlürfen, Kuss, Jubel des Kochs (eigene Melodie)
import sys
import numpy as np
import dsp
import sfx
from dsp import SR, add_at
from liebe import Mix, hz

M = Mix()
r = np.random.default_rng(8)
dsp.reseed(202)
KISS, WIDE, B = 11.0, 12.5, .444                   # Schlaglänge des Walzers
t = M.t
M.crickets(.7)
M.breeze(.5)
bars = [[45, 57, 60, 64], [45, 57, 60, 64], [40, 56, 59, 62], [40, 56, 59, 62], [38, 57, 62, 65], [45, 57, 60, 64], [40, 56, 59, 64], [45, 57, 61, 64]]
t0 = .34
for i, c in enumerate(bars):                        # Bass und zwei Nachschläge
    a = t0 + i * 3 * B
    slow = 1.0
    M.strum([c[0]], a, .62, seed=i * 9)
    for k in (1, 2):
        M.strum(c[1:], a + k * B, .26, .012, seed=i * 9 + k)
    M.chord_pad(c[1:], a, a + 3 * B, .022)
mel = [(0, 76, 2), (2, 74, 1), (3, 72, 2), (5, 71, 1), (6, 71, 2), (8, 72, 1), (9, 74, 1), (10, 72, 1), (11, 71, 1), (12, 77, 2), (14, 76, 1), (15, 74, 1), (16, 72, 1), (17, 69, 1), (18, 71, 2), (20, 68, 1), (21, 69, 3)]
for b, m, d in mel:
    M.accordion(m, t0 + b * B, d * B * .94, .10)
    if d > 1:
        M.accordion(m - 5 if m % 12 in (4, 9) else m - 4, t0 + b * B, d * B * .94, .045)
# Kuss: Musik hält an, Glöckchen, dann Dur-Schluss
for i, m in enumerate((81, 85, 88, 93)):
    M.bell(m, KISS + .02 + i * .07, .035, -.3 + i * .2)
M.strum([45, 52, 57, 61, 64, 69, 73, 76], KISS + .05, .50, .07, 200)
M.chord_pad([57, 61, 64, 69], KISS, 15, .035)
for b, m, d in ((0, 81, 1), (1, 80, 1), (2, 81, 1), (3, 85, 3.0)):
    M.accordion(m, WIDE + .05 + b * .30, d * .30 * .95, .10)
    M.accordion(m - 4 if m != 85 else 81, WIDE + .05 + b * .30, d * .30 * .95, .05)
M.strum([45, 57, 61, 64, 69], WIDE + .95, .5, .03, 300)
# Besteck, Gläser
for x in np.arange(.5, 4.3, .21):
    if r.random() < .75:
        add_at(M.room, sfx.ping(r.uniform(2400, 4600), .25, .035, 1.0) + .5 * sfx.ping(r.uniform(5200, 7600), .25, .02, 1.0), x + r.uniform(0, .08), r.uniform(.006, .018), r.choice([-.2, .2]))
# Schlürfen: gefiltertes Rauschen mit steigender Tonhöhe
for a, d, g in ((6.0, .75, .05), (7.05, .7, .05), (8.05, .75, .06), (9.5, .95, .085)):
    n = int(d * SR)
    u = np.arange(n) / n
    x = dsp.narrow_noise(n, 700 + 2200 * u ** 1.6, 500) * (np.sin(np.pi * u ** .7) ** 1.2) * (.65 + .35 * np.sin(2 * np.pi * 27 * u * d))
    add_at(M.dry, x / (np.std(x) + 1e-9), a, g * .45, 0)
n = int(.05 * SR)                                   # Plopp am Ende der Nudel, Schmatzer
u = np.arange(n) / SR
add_at(M.dry, np.sin(2 * np.pi * (420 + 9000 * u) * u) * np.exp(-u / .012), KISS - .14, .16, 0)
n = int(.12 * SR)
u = np.arange(n) / SR
add_at(M.dry, dsp.bp(dsp.white(n), 1300, 4800, 2) * (np.exp(-u / .010) + .7 * np.exp(-np.abs(u - .055) / .007)), KISS + 1.25, .10, 0)
M.voices(KISS + .35, 1.3, .035, 190, 4, -.15)          # Koch und Musiker: "Ohhh"
for x in np.arange(WIDE + .15, 14.3, .19):
    add_at(M.room, sfx.clap(.6), x + r.uniform(0, .03), .05, .5 + r.uniform(-.1, .1))
M.write(sys.argv[1], music=.085, a=1, e=14, room_rt=1.1, room_wet=.25)
