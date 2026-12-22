# Ton Folge 5 "Kinder": fröhliches Zupfen, "Hui" beim Schwingen, Spielkonsole, Beitritts-Signal
import sys
import numpy as np
import dsp
import sfx
from dsp import SR, add_at
from liebe import Mix, hz

M = Mix()
dsp.reseed(505)
r = np.random.default_rng(5)
FACE, FLY, PLAY, BACK, TEXT = 3.6, (6.9, 8.6), 9.9, 12.2, 12.8
M.breeze(.8)
M.birds([(.5, .6, 3500), (3.0, -.7, 3000), (5.4, .4, 3300), (9.0, -.5, 2800), (13.6, .6, 2700)])
b = .30                                              # Achtel, hüpfend
ch = [[48, 60, 64, 67, 72], [55, 59, 62, 67, 71], [57, 60, 64, 69, 72], [53, 60, 65, 69, 72], [48, 60, 64, 67, 72], [55, 59, 62, 67, 71], [53, 60, 65, 69, 72], [55, 59, 62, 65, 71]]
for i, c in enumerate(ch):
    a = .3 + i * 5 * b
    if a > BACK - .1:
        break
    M.strum([c[0]], a, .55, 0, i * 7)
    for k in (1, 2, 3, 4):
        M.strum(c[1:4] if k % 2 else c[2:], a + k * b + (.03 if k % 2 else 0), .24, .010, i * 7 + k)
mel = [(0, 76), (1, 79), (2, 84), (3, 83), (4, 79), (5, 83), (6, 81), (7, 79), (9, 74), (10, 76), (11, 81), (12, 84), (13, 83), (14, 81), (15, 81), (16, 77), (17, 81), (18, 84), (20, 79), (21, 76), (22, 79), (23, 84), (25, 83), (26, 79), (27, 74), (30, 77), (31, 81), (32, 84), (35, 83), (36, 86), (37, 83)]
for k, m in mel:
    if .3 + k * b < BACK - .2:
        M.bell(m, .3 + k * b, .030, .25 - .5 * (k % 2), .7)
M.grass_steps(.15, FACE, .19, .045, .2)
M.grass_steps(.25, FACE, .20, .040, -.2)
for i in range(2):                                    # Porträt: zweimal "Pling" für die Schnauzer
    M.chip(88 + 4 * i, 3.95 + i * .30, .09, .030, .3 - .6 * i)
    M.chip(95 + 4 * i, 4.04 + i * .30, .13, .026, .3 - .6 * i)
M.grass_steps(6.3, PLAY, .60, .04)


def hui(t0, d, gain, base):
    """Kinderjauchzer: gleitender Ton mit hellen Formanten, vollständig synthetisch"""
    n = int(d * SR)
    t = np.arange(n) / SR
    u = t / d
    f = base * (1 + .75 * np.sin(np.pi * np.clip(u * 1.05, 0, 1)) ** 1.2) * (1 + .015 * np.sin(2 * np.pi * 6.5 * t))
    ph = 2 * np.pi * np.cumsum(f) / SR
    src = sum(np.sin(h * ph) / h ** 1.1 for h in range(1, 12))
    v = np.clip((u - .12) / .25, 0, 1)
    x = (1 - v) * dsp.bp(src, 380, 900, 1) + v * (.6 * dsp.bp(src, 380, 700, 1) + dsp.bp(src, 2100, 3100, 1)) + .05 * dsp.hp(dsp.pink(n), 2000, 1)
    add_at(M.room, x * np.minimum(1, t / .06) * np.clip((d - t) / .22, 0, 1), t0, gain, 0)


for k, a in enumerate(FLY):
    hui(a + .05, 1.15, .12, 430 + 40 * k)
    hui(a + .18, .95, .05, 520)
    n = int(1.2 * SR)
    add_at(M.dry, dsp.bp(dsp.pink(n), 300, 1600, 2) * np.sin(np.pi * np.arange(n) / n) ** 2, a, .06, 0)
for t0, m in ((1.0, 480), (2.5, 540)):
    hui(t0, .8, .045, m)
x = PLAY + .1                                         # Zocken: Knöpfe und kleine Spieltöne
while x < BACK - .1:
    add_at(M.dry, sfx.click_dry(.4), x, r.uniform(.03, .09), r.uniform(-.7, .7))
    if r.random() < .30:
        M.chip(int(r.choice([72, 76, 79, 84, 88])), x, .06, .016, r.uniform(-.6, .6))
    x += r.uniform(.03, .10)
for i, m in enumerate((72, 76, 79, 84)):
    M.chip(m, 11.55 + i * .09, .08 if i < 3 else .35, .028, 0)
# Schluss: Akkord, Melodie, zweimal "beigetreten"
M.strum([36, 48, 55, 60, 64, 67, 72, 76], BACK + .02, .55, .07, 400)
M.chord_pad([48, 55, 60, 64, 67], BACK, 15, .04)
M.melody([(BACK + .7, 79), (BACK + 1.3, 76), (BACK + 1.75, 84), (BACK + 2.3, 79)], .22)
for i in (0, 1):
    for k, m in enumerate((79, 84)):
        M.bell(m + 3 * i * 0, TEXT + .05 + i * .42 + k * .10, .05, .3 - .6 * i, 1.0)
M.crickets(.8, BACK)
M.write(sys.argv[1], music=.095, a=1, e=14, room_rt=1.0)
