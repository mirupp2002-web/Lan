# Ton Folge 7 "Abschied": Motiv der Serie am Klavier, Wind, zwei Glöckchenstimmen für die Schmetterlinge, Aufstieg und Neustart-Klang
import sys
import numpy as np
import dsp
import sfx
from dsp import SR, add_at
from liebe import Mix, hz, THEME, TUNE

M = Mix()
dsp.reseed(707)
STONE, RISE, SKY, TEXT = 4.2, 8.0, 11.2, 12.4
M.breeze(1.4)
M.crickets(.5, 1)
M.birds([(2.0, -.6, 2400), (9.2, .6, 2700), (12.0, -.4, 2900)], .024)
bar, t0 = (SKY - .4) / 4, .4
for b, c in enumerate(THEME):
    a = t0 + b * bar
    for k, m in ((0, c[0] + 12), (1, c[1]), (2, c[2]), (3, c[3]), (4, c[4]), (5, c[3])):
        M.melody([(a + k * bar / 6, m)], .17 if k else .24)
    M.chord_pad([c[0] + 12] + c[1:], a, a + bar, .026 + .006 * b)
M.melody([(t0 + (b - 1) * bar + e * bar / 8, m) for b, e, m in TUNE if b < 4], .30)
M.melody([(t0 + 3 * bar, 79), (t0 + 3.4 * bar, 81), (t0 + 3.75 * bar, 83)], .28)
# Schmetterlinge: zwei Stimmen, die sich antworten und beim Aufstieg zusammenfinden
for a, m, p in ((5.5, 86, .3), (5.65, 90, .3), (6.4, 93, -.3), (6.55, 90, -.3), (7.55, 86, .3), (7.62, 93, -.3)):
    M.bell(m, a, .026, p, 1.6)
r = np.random.default_rng(3)
for i, m in enumerate((74, 78, 81, 86, 90, 93, 98)):
    M.bell(m, RISE + .1 + i * .36, .020 + .002 * i, .4 - .8 * (i % 2), 1.6)
for a, d in ((5.2, .5), (6.1, .5), (7.7, .7), (8.3, .9)):  # Flügelschlag
    n = int(d * SR)
    u = np.arange(n) / SR
    add_at(M.dry, dsp.bp(dsp.pink(n), 900, 5000, 2) * np.clip(np.sin(2 * np.pi * 11 * u), 0, 1) ** 2 * np.sin(np.pi * u / d), a, .028, 0)
# Finale: voller Akkord, Fläche, aufsteigendes Arpeggio
M.strum([38, 45, 50, 57, 62, 66, 69, 74], SKY, .55, .08, 500)
M.chord_pad([38, 50, 57, 62, 66, 69], SKY, 15, .042)
M.melody([(SKY + .02, 78), (SKY + .6, 81), (SKY + 1.15, 86), (SKY + 1.9, 90)], .30)
for i, m in enumerate((74, 78, 81, 86, 90)):
    M.chip(m, TEXT + .15 + i * .11, .10 if i < 4 else .40, .012, 0)
    M.bell(m + 12, TEXT + .15 + i * .11, .018, -.3 + .15 * i, 1.6)
M.write(sys.argv[1], music=.10, a=1, e=14, room_rt=2.2, room_wet=.40, fade_in=1.0)
