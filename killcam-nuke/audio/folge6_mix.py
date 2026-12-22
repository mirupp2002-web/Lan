# Ton Folge 6 "Zusammen alt": Motiv der Serie langsam, Gehstöcke, Röhrenfernseher, Sieg, Abklatschen, Schnarchen
import sys
import numpy as np
import dsp
import sfx
from dsp import SR, add_at
from liebe import Mix, hz, THEME, TUNE

M = Mix()
dsp.reseed(606)
r = np.random.default_rng(6)
FRONT, SCREEN, WIN, FIVE, NAP, BACK = 4.0, 6.8, 7.9, 8.55, 9.6, 12.0
M.breeze(1.1)
M.birds([(.8, .5, 2700), (5.0, -.6, 2500), (13.2, .6, 2300)], .028)
M.crickets(.6, 9)
bar, t0 = (BACK - .3) / 5, .3
for b, c in enumerate(THEME + [THEME[0]]):
    M.arp(c, t0 + b * bar, t0 + (b + 1) * bar, bar / 8, gain=.34, seed=b)
    M.chord_pad([c[0] + 12] + c[1:], t0 + b * bar, t0 + (b + 1) * bar)
M.melody([(t0 + b * bar + e * bar / 8, m) for b, e, m in TUNE if b < 4], .24)
M.strum([38, 45, 50, 57, 62, 66, 69, 74], BACK, .52, .085)
M.chord_pad([50, 57, 62, 66], BACK, 15, .04)
M.melody([(BACK + .6, 78), (BACK + 1.25, 81), (BACK + 2.0, 86)], .20)
# langsame Schritte, Stöcke klopfen
M.grass_steps(.2, FRONT, .86, .045)
for k in range(5):
    for p, o in ((-.35, .0), (.35, .43)):
        n = int(.12 * SR)
        u = np.arange(n) / SR
        add_at(M.room, (np.sin(2 * np.pi * 210 * u) * np.exp(-u / .018) + dsp.bp(dsp.white(n), 500, 2500, 2) * np.exp(-u / .008) * .5), .30 + k * .86 + o, .11 if .30 + k * .86 + o < FRONT else 0, p)
M.rustle(3.7, .5, .035, 0)
x = FRONT + .15                                       # Tasten klicken gemütlich
while x < WIN:
    add_at(M.dry, sfx.click_dry(.4), x, r.uniform(.03, .08), r.choice([-.3, .3]))
    x += r.uniform(.07, .24)
for k in range(8):                                    # Spiel im alten Lautsprecher
    a = SCREEN + .1 + k * .14
    if a < WIN - .25:
        add_at(M.room, dsp.bp(dsp.white(int(.09 * SR)) * np.exp(-np.arange(int(.09 * SR)) / SR / .02), 500, 3000, 2), a, .05, 0)
for i, (m, d) in enumerate(((72, .10), (76, .10), (79, .10), (84, .22), (79, .10), (84, .45))):
    M.chip(m, WIN + .02 + sum((.10, .10, .10, .22, .10, .45)[:i]), d * .95, .040, 0)
    M.chip(m - 8 if m != 84 else 76, WIN + .02 + sum((.10, .10, .10, .22, .10, .45)[:i]), d * .95, .020, 0)
add_at(M.room, sfx.clap(1.0), FIVE, .30, 0)
M.voices(WIN + .15, .8, .035, 120, 8, .15)
for a in (10.35, 11.55, 12.95):                       # leises Schnarchen und Ausatmen
    n = int(.72 * SR)
    u = np.arange(n) / SR
    am = .5 + .5 * np.sign(np.sin(2 * np.pi * 27 * u)) * (.6 + .4 * np.sin(2 * np.pi * 3 * u))
    x = dsp.bp(dsp.pink(n), 160, 900, 2) * am * np.sin(np.pi * u / .72) ** 1.4
    add_at(M.dry, x / (np.std(x) + 1e-9), a, .022 if a < BACK else .012, -.2)
    n = int(.5 * SR)
    add_at(M.dry, dsp.bp(dsp.pink(n), 900, 2600, 2) * np.sin(np.pi * np.arange(n) / n) ** 2, a + .74, .03 if a < BACK else .015, -.2)
M.write(sys.argv[1], music=.095, a=1, e=14, room_rt=1.0)
