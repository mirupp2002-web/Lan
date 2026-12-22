# Ton Folge 4 "Hochzeit": Wiese, Gitarre, Stecker rastet ein, Kuss, Jubel, Hochzeitsmarsch (Mendelssohn, gemeinfrei) als Chiptune
import sys
import numpy as np
import dsp
import sfx
from dsp import SR, add_at
from liebe import Mix, hz

M = Mix()
dsp.reseed(404)
LINK, KISS, CROWD, WALK = 4.9, 8.1, 9.0, 11.3
M.breeze(.9)
M.birds([(.6, -.6, 3300), (2.4, .7, 2800), (5.6, -.3, 3600), (12.6, .6, 3000)])
ch = [[38, 57, 62, 66, 69], [45, 57, 61, 64, 69], [47, 59, 62, 66, 71], [42, 57, 61, 66, 69], [43, 59, 62, 67, 71], [38, 57, 62, 66, 69], [43, 59, 62, 67, 71], [45, 57, 61, 64, 69]]
bar = (CROWD - .3) / 8
for i, c in enumerate(ch):
    M.arp(c, .3 + i * bar, .3 + (i + 1) * bar, bar / 6, (0, 2, 3, 4, 3, 2), .36 + .02 * i, i)
    M.chord_pad([c[0] + 12] + c[1:], .3 + i * bar, .3 + (i + 1) * bar)
M.melody([(.3 + 2 * bar, 78), (.3 + 3 * bar, 76), (.3 + 5.5 * bar, 74), (.3 + 6 * bar, 79), (.3 + 6.5 * bar, 78), (.3 + 7 * bar, 76), (.3 + 7.5 * bar, 81)])
# Seiten des Handbuchs, Stecker rastet ein, Verbindung steht
M.rustle(1.4, .5, .03, 0, 1200, 6000)
add_at(M.room, sfx.click_dry(.9), LINK - .03, .32, 0)
add_at(M.room, sfx.click_dry(.6), LINK + .05, .22, .05)
for i, m in enumerate((74, 81, 86)):
    M.bell(m, LINK + .16 + i * .11, .06, -.1 + i * .1, 1.2)
for i in range(9):
    M.chip(98, LINK + .5 + i * .085, .02, .008, .1)
n = int(.10 * SR)
u = np.arange(n) / SR
add_at(M.dry, dsp.bp(dsp.white(n), 1300, 4800, 2) * (np.exp(-u / .010) + .7 * np.exp(-np.abs(u - .055) / .007)), KISS + .75, .09, 0)
M.voices(KISS + .1, 1.0, .030, 185, 4, -.1)
# Jubel, Applaus, Taschentuch
M.voices(CROWD + .05, 1.9, .085, 200, 12, .35)
M.claps(CROWD + .1, 14.2, 13, .055, 3)
M.rustle(CROWD + .1, 1.6, .030, .2, 2500, 9000)
for t0 in (2.0, 10.4):
    M.rustle(t0, .28, .05, -.5, 500, 1800)
# Marsch: Fanfare und Thema, 8-Bit mit Klavier
q = .27
t0 = CROWD + .25
F = [(0, 72, 1), (.67, 72, .33), (1, 72, .33), (1.33, 72, .33), (1.67, 72, .33), (2, 72, 1.6), (4, 72, .33), (4.33, 72, .33), (4.67, 72, .33), (5, 72, 1), (5.7, 72, .3), (6, 72, 1.5)]
for b, m, d in F:
    for k in (0, 4, 7) if b >= 2 else (0,):
        M.chip(m + k, t0 + b * q, d * q * .92, .022, -.2 + .2 * (k > 0))
T = [(0, 84, 1.5), (1.5, 83, .5), (2, 78, .5), (2.5, 81, .5), (3, 79, .5), (3.5, 77, .5), (4, 76, 1.5), (5.5, 74, .5), (6, 77, 1.5), (7.5, 74, .5), (8, 72, 2.6)]
q2 = .30
for b, m, d in T:
    M.chip(m, WALK + .02 + b * q2, d * q2 * .92, .032, .1)
    M.melody([(WALK + .02 + b * q2, m)], .20)
for b, c in ((0, [53, 57, 60, 65]), (2, [53, 57, 60, 65]), (4, [48, 55, 60, 64]), (6, [43, 55, 59, 65]), (8, [48, 52, 55, 60, 64, 67, 72])):
    M.strum(c, WALK + .02 + b * q2, .5, .02, 300 + b)
    M.chord_pad(c, WALK + b * q2, WALK + b * q2 + (2 * q2 if b < 8 else 1.3), .03)
M.grass_steps(WALK + .1, 14.3, .61, .035)
M.write(sys.argv[1], music=.095, a=1, e=14, room_rt=1.2)
