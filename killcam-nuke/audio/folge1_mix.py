# Ton Folge 1 "Kennenlernen": LAN-Halle, Schritte, Funken, Stromausfall, Romantik, Empörung
import sys
import numpy as np
import dsp
import sfx
from dsp import SR, add_at
from liebe import Mix, hz

M = Mix()
r = np.random.default_rng(5)
dsp.reseed(101)
TOUCH, FUSE, CROWD, END = 4.55, 5.0, 9.3, 11.3
t = M.t
on = np.clip((FUSE - t) / .05, 0, 1)
for c in (0, 1):                                  # Lüfter und Brummen der Rechner, reißt mit der Sicherung ab
    M.dry[:, c] += (sfx.hum(M.n) * .010 + dsp.bp(dsp.pink(M.n), 200, 1800, 2) * .030) * on
for _ in range(95):                               # Tastaturen und Mäuse im Hintergrund
    add_at(M.room, sfx.click_dry(.4), r.uniform(.1, FUSE), r.uniform(.03, .10), r.uniform(-.8, .8))
for k in range(16):                               # Spielgeräusche aus den Bildschirmen
    add_at(M.room, dsp.square_soft(hz(r.choice([72, 76, 79, 84])), int(.07 * SR)) * np.linspace(1, 0, int(.07 * SR)), .3 + k * .28 + r.uniform(0, .1), .012, r.uniform(-.8, .8))
for s, arr, ph in ((-1, 3.0, .1), (1, 3.15, .45)):  # Schritte auf Holz
    x = arr - .55
    while x > .1:
        M.step(x, .085, s * (.15 + .18 * (arr - x)))
        x -= .545
    M.step(arr - .1, .05, s * .15)
for t0, g in ((TOUCH, 1), (TOUCH + .22, .8), (TOUCH + .43, 1.2)):   # Funken
    n = int(.30 * SR)
    u = np.arange(n) / SR
    z = dsp.hp(dsp.white(n), 1500, 2) * np.exp(-u / .06) * (np.sin(2 * np.pi * 100 * u) > -.2) + sum(np.sin(2 * np.pi * f * u) for f in (100, 200, 300, 500)) * np.exp(-u / .08) * .25
    add_at(M.room, z, t0, .16 * g, r.uniform(-.1, .1))
    for _ in range(22):
        add_at(M.room, dsp.hp(dsp.white(int(.004 * SR)), 3000, 2), t0 + r.exponential(.16), r.uniform(.03, .12), r.uniform(-.5, .5))
add_at(M.room, sfx.click_dry(1.0), FUSE, .5, .3)
add_at(M.room, sfx.body_impact(.6), FUSE, .16, 0)
n = int(1.3 * SR)                                   # Strom geht aus: alles läuft herunter
u = np.arange(n) / SR
f = 420 * np.exp(-u / .38) + 28
add_at(M.room, (np.sin(2 * np.pi * np.cumsum(f) / SR) + .4 * np.sin(4 * np.pi * np.cumsum(f) / SR)) * np.exp(-u / .5), FUSE, .16, 0)
# leise Vorahnung, dann Romantik
M.arp([50, 62, 66, 69, 74], .35, 4.4, .29, gain=.16, seed=1)
ch = [[43, 59, 62, 67, 71], [45, 57, 61, 64, 69], [38, 57, 62, 66, 69], [43, 59, 62, 67, 71], [38, 57, 62, 66, 69]]
t0, bar = 5.75, 1.85
for b, c in enumerate(ch[:3]):
    M.arp(c, t0 + b * bar, t0 + (b + 1) * bar, bar / 8, gain=.40 + .05 * b, seed=2 + b)
    M.chord_pad([c[0] + 12] + c[1:], t0 + b * bar, t0 + (b + 1) * bar)
M.arp(ch[3], 11.3, 12.7, .23, gain=.46, seed=7)
M.chord_pad([55, 59, 62, 67], 11.3, 12.7)
M.strum([38, 45, 50, 57, 62, 66, 69, 74], 12.75, .55)
M.chord_pad([50, 57, 62, 66], 12.75, 15)
M.melody([(6.35, 74), (6.9, 78), (7.6, 76), (8.1, 73), (8.7, 74), (9.1, 76), (11.35, 79), (11.8, 78), (12.25, 76), (12.75, 78), (13.4, 81), (14.0, 86)])
# Empörung der anderen
for i in range(4):
    M.rustle(CROWD + .15 + i * .13, .6, .05, -.7 + i * .45, 300, 2600)
M.voices(CROWD + .55, 1.5, .10, 165, 3, .35)
M.voices(11.5, 1.6, .035, 150, 9, .1)
n = int(4.2 * SR)
add_at(M.room, dsp.bp(dsp.pink(n), 300, 1500, 2) * dsp.smooth_noise(n, 5, .8) * np.clip(np.arange(n) / SR / .4, 0, 1) * np.linspace(1, .2, n), CROWD + .5, .05, 0)
duck = np.interp(t, [0, CROWD, CROWD + .4, 10.8, 11.5, 15], [1, 1, .55, .55, 1, 1])
M.write(sys.argv[1], a=6, e=14.5, duck=duck, room_rt=1.6)
