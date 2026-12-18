# Mischung für "Nuke 5 gegen 1": Weltbus (Zeitlupe verzerrt) + Filmbus (Musik, Effekte), Master
import sys
import numpy as np
import scipy.signal as sg
import soundfile as sf
import dsp
import sfx
from dsp import SR, add_at, add_stereo_at
from timing import T, speed, tOfS, sOfT
from timeline import E, A, S, V, PAN, TK, M, REF, S_CEL, CUTS, END_CARD

DUR = 45.0
NF = int(DUR * SR)
NW = int(36 * SR)


SUB = .62


def sub(*a, **k):
    return sfx.sub_boom(*a, **k) * SUB


def rr(a, b):
    return dsp.rng.uniform(a, b)


# =====================================================================================
# 1) Weltbus: alles, was physisch in der Zeitlupe langsamer wird
# =====================================================================================
OUT_EARLY = [(.075, .30), (.14, .21), (.23, .15), (.36, .11), (.55, .07)]


def build_world():
    wg = np.zeros((NW, 2))      # Schüsse (bekommen Außenhall)
    wf = np.zeros((NW, 2))      # Foley, Zischer
    # ---- Schüsse
    for sh in sorted(E['shots'], key=lambda x: x['t']):
        s = S(sh['t'])
        kind = sfx.WEAPON[sh['id']]
        add_at(wg, sfx.gunshot(kind), s, gain=.55, pan=PAN[sh['id']] * .8)
    # ---- Geschoss-Zischer
    for w in E['whiz']:
        if w['d'] < 3.5:
            s = S(w['t'])
            g = 1.0 if w['d'] > .3 else 1.35
            add_at(wf, sfx.whiz(w['d']), s, gain=g, pan=rr(-.85, .85))
    # ---- Thorsten: Limbo, Flip (Luft), Landung nur als Scharren (Wumms kommt im Filmbus)
    add_at(wf, sfx.cloth_swish(.55, 380, 2600, .55, skew=.35), 8.1, 1.0, 0.0)
    add_at(wf, sfx.air_rush(.7, 260, 1100, .35), 8.12, 1.0, .1)
    add_at(wf, sfx.air_rush(1.3, 420, 1900, .55), 9.3, 1.0, -.15)
    add_at(wf, sfx.cloth_swish(.6, 500, 3000, .5, skew=.5), 9.4, 1.0, .1)
    # ---- Lauf Nr. 0 und Zwischenläufe
    st = []
    st += [12.62 + i * .245 for i in range(6)]
    for k in range(4):
        sl = TK[k]['sl']
        st += [sl + 1.02, sl + 1.25, sl + 1.47]
    st += [21.3 + i * .235 for i in range(7)]
    for s in st:
        add_at(wf, sfx.footstep(rr(.85, 1.15)), s + rr(-.01, .01), 1.0, rr(-.15, .15))
    # ---- die fünf Grätschen
    for k in TK:
        p = PAN[k['id']] * .5
        add_at(wf, sfx.slide_scrape(1.0), k['sl'], .95, p)
        add_at(wf, sfx.dust_puff(.9, .45), k['sl'] + .12, 1.0, p)
        add_at(wf, sfx.cloth_swish(.3, 500, 3000, .35), k['stop'] - .05, 1.0, p)   # Aufstehen
        # Treffer (hochgezogen, wird in der Zeitlupe nach unten gezogen)
        add_at(wf, sfx.body_impact(1.0, fs=2.2), k['c'] - .01, 1.0, p)
        add_at(wf, sfx.cloth_snap(.2), k['c'] + .02, .55, p)
        land = k['c'] + k['air']
        add_at(wf, sfx.body_fall(1.0), land, 1.05, p)
        add_at(wf, sfx.dust_puff(1.0, .55), land + .02, 1.0, p)
        add_at(wf, sfx.gun_clatter(), k['c'] + 1.02, .95, p)
    # ---- Siuuu-Sprung, Landung, Schiedsrichter
    add_at(wf, sfx.footstep(1.9), S(M['jump']) - .02, 1.0, 0.0)
    add_at(wf, sfx.cloth_swish(.65, 400, 2800, .45), S(M['jump']) + .05, 1.0, 0.0)
    ls = S(M['siuLand'])
    add_at(wf, sfx.land_thud(), ls, .55, 0.0)
    add_at(wf, sfx.dust_puff(.8, .5), ls + .02, 1.0, 0.0)
    add_at(wf, sfx.footstep(1.5), ls - .01, 1.0, 0.0)
    for i, s in enumerate([23.5, 23.8, 24.1]):
        add_at(wf, sfx.footstep(.5), s, 1.0, -.45 + .2 * i)
    # ---- Außenhall: Schüsse (Echos von den Hallen), Foley (kurz)
    ir_out = dsp.make_ir(1.25, predelay=.06, damp=3200, early=OUT_EARLY, seed=11, tail_energy=.55)
    ir_out[0, :] = 0
    wg2 = wg + dsp.convolve_stereo(wg, ir_out)[:NW]
    ir_f = dsp.make_ir(.55, predelay=.02, damp=4200, early=[(.05, .1)], seed=12, tail_energy=.12)
    ir_f[0, :] = 0
    wf2 = wf + dsp.convolve_stereo(wf, ir_f)[:NW]
    return wg2, wf2


def warp_world(w):
    t = np.arange(NF) / SR
    sidx = np.asarray(sOfT(t)) * SR
    return dsp.warp(w, sidx)


# =====================================================================================
# 2) Filmbus
# =====================================================================================
STEMS = ['amb', 'drone', 'fx', 'beat', 'crowd']


class Bus:
    def __init__(self, n=NF + 4 * SR):
        self.dry = {k: np.zeros((n, 2)) for k in STEMS}
        self.send = {k: np.zeros((n, 2)) for k in STEMS}
        self.st = 'fx'

    def put(self, snd, t, g=1.0, pan=0.0, send=0.0, st=None):
        st = st or self.st
        add_at(self.dry[st], snd, t, g, pan)
        if send > 0:
            add_at(self.send[st], snd, t, g * send, pan)


def beat_grid():
    t0c = TK[0]['t_c']
    b = (TK[4]['t_c'] - TK[0]['t_c']) / 32.0
    return t0c, b


def build_film():
    B = Bus()
    t_all = np.arange(NF + 4 * SR) / SR

    # ---------------- Ambiente: Wind + Brummen
    nw = NF + 4 * SR
    wnd = sfx.wind(nw)
    hm = sfx.hum(nw)
    vv = np.array([speed(x) for x in np.asarray(sOfT(t_all[::441]))])
    vcurve = np.interp(t_all, t_all[::441], vv)
    wlow = dsp.lp(wnd, 700, 2)
    wsel = np.clip((vcurve - .25) / .6, 0, 1)
    wnd = wlow * (1 - wsel) + wnd * wsel
    gw = dsp.curve_env(nw, [(0, 0), (.6, .09), (6.4, .13), (7.3, .05), (8.0, .02), (9.4, .01), (17, .012), (18.4, .05), (19.4, .05),
                           (36.4, .04), (38.4, .03), (38.5, .015), (42, .03), (46, .01)])
    gh = dsp.curve_env(nw, [(0, .0), (1, .02), (7.6, .025), (8.2, .0), (18.5, 0), (19.4, .0), (36, 0), (38.6, .015), (42, .02), (46, 0)])
    amb = wnd * gw + hm * gh
    amb2 = np.stack([amb, np.roll(amb, 331)], 1) * 1.0
    B.dry['amb'] += amb2

    B.st = 'fx'
    # ---------------- Titel: umgekehrtes Becken, dann Wumms
    B.put(sfx.reverse_cymbal(.7, 2500, 2.5), 0.0, .28, 0, send=.4)
    B.put(sub(2.6, 88, 28, tau=1.0, drive=2.2), .70, .95, 0, send=.1)
    B.put(sfx.cymbal(2.4, tau=.6, lo=3800), .70, .35, 0, send=.55)
    ex = dsp.lp(dsp.white(int(1.6 * SR)), 900, 2) * dsp.expenv(int(1.6 * SR), .45)
    B.put(ex * .9, .70, .35, 0, send=.5)

    B.st = 'drone'
    # Drohnen-Pad der Kranfahrt und der Vorstellung (D-Moll), schließt sich beim Showdown
    d1 = sfx.pad([73.42, 110.0, 146.83, 174.61], 7.4, cutoffs=((0, 220), (.45, 800), (.9, 2100), (1, 700)), level=.24, atk=1.6, rel=.9)
    B.put(d1, .15, 1.0, 0, send=.35)
    n_sub = int(8.0 * SR)
    tsub = np.arange(n_sub) / SR
    sub_ = np.tanh(2.0 * np.sin(2 * np.pi * 36.71 * tsub)) * .5 *  np.minimum(1, tsub / 1.2) * np.clip((8.0 - tsub) / 1.0, 0, 1)
    B.put(sub_, .4, .3, 0, send=0)

    B.st = 'fx'
    # ---------------- Vorstellung: je Schütze Schlag + Ping + Whoosh
    pings = [587.3, 698.5, 880.0, 1046.5, 1174.7]
    for i, tc in enumerate(CUTS['intro']):
        pn = (i - 2) * .22
        B.put(sub(.5, 105, 52, tau=.11, drive=1.8), tc, .62, 0, send=.12)
        B.put(sfx.ping(pings[i], .8, .24, .5), tc + .005, .5, pn, send=.45)
        B.put(sfx.whoosh(.3, 500, 3800, .5, bw=900, shape=1.2), tc - .26, .55, 0, send=.2)
        B.put(sfx.click_dry(.25), tc + .01, .35, pn)
    tt = CUTS['thor']
    B.put(sfx.reverse_cymbal(.5, 3000, 2.5), tt - .5, .3, 0, send=.4)
    B.put(sub(1.9, 92, 36, tau=.7, drive=2.4), tt, .95, 0, send=.2)
    B.put(sfx.cymbal(2.0, tau=.55, lo=4500), tt, .22, 0, send=.5)

    B.st = 'fx'
    # ---------------- Patt-Situation: Herzschlag + Riser in die Salve
    B.put(sfx.riser(.95, 400, 4800, .8, 700, 2.3), 7.12, .85, 0, send=.25)
    B.st = 'drone'
    # Herzschlag (Takt 1.05 s -> 1.5 s)
    tb = 7.35
    hb_g = lambda t: float(np.interp(t, [7.3, 8.2, 16.7, 17.6], [0, .62, .66, 0]))
    while tb < 17.7:
        g = hb_g(tb)
        if g > .01:
            B.put(sfx.heartbeat(1.0), tb, g, 0, send=.1)
        tb += float(np.interp(tb, [7.3, 12, 17.7], [1.05, 1.2, 1.6]))

    B.st = 'drone'
    # ---------------- Bullet-Time: Drohne, Wooshes, Untermalung
    drone = sfx.pad([36.71, 55.0, 73.42, 110.0], 9.8, cutoffs=((0, 140), (.25, 520), (.6, 380), (1, 200)), level=.45, atk=1.2, rel=1.6)
    B.put(drone, 7.9, 1.0, 0, send=.25)
    B.st = 'fx'
    B.put(sfx.whoosh(1.25, 4200, 170, .75, bw=1100, shape=1.0), 8.15, .8, 0, send=.35)         # Zeit wird langsam
    B.put(sub(2.4, 62, 25, tau=1.1, drive=2.4), CUTS['orbit'], .9, 0, send=.25)       # Zeit fast stehen
    B.put(sfx.whoosh(1.8, 150, 1100, .5, bw=500, shape=1.0), CUTS['orbit'] + .1, .6, 0, send=.35)
    B.put(sfx.whoosh(1.0, 170, 5200, .8, bw=1000, shape=1.8), CUTS['flip'] - .85, .85, 0, send=.3)  # Zeit zieht wieder an
    B.put(sub(1.3, 82, 34, tau=.5, drive=2.0), CUTS['flip'], .6, 0, send=.2)
    # Zeitlupen-Begleiter für Schüsse (gedämpfter, gedehnter Knall)
    for sh in sorted(E['shots'], key=lambda x: x['t']):
        tf = sh['t']
        v = V(tf)
        if v < .45:
            x = sfx.gunshot(sfx.WEAPON[sh['id']])
            x = dsp.lp(x, 2400, 2)
            x = sfx.stretch(x, 2.2 if v > .2 else 3.0)
            B.put(x, tf, .42, PAN[sh['id']] * .7, send=.25)
    # Flip: Luftwoosh
    B.put(sfx.whoosh(1.1, 300, 2000, .55, bw=700, shape=1.2), M['aerial'] - .3, .6, 0, send=.2)
    # Landung (normale Geschwindigkeit, Wumms)
    B.put(sub(1.7, 72, 31, tau=.8, drive=2.3), M['land'], .88, 0, send=.2)
    B.put(sfx.land_thud(), M['land'], .45, 0, send=.2)
    B.put(sfx.dust_puff(1.2, .6), M['land'] + .03, .7, 0, send=.2)

    B.st = 'drone'
    # Ohrensausen nach der letzten Kugel, dann leeres Magazin
    B.put(sfx.ring(1.9, .05), 16.85, 1.0, 0, send=0)
    B.st = 'fx'
    B.put(sfx.click_dry(.5), 18.02, .55, .6)
    B.put(sfx.click_dry(.4), 18.20, .4, .5)
    # Nacken knacken
    B.put(sfx.cloth_swish(.35, 500, 2400, .3), 18.48, .6, 0)
    B.put(sfx.body_crack(), 18.64, .95, -.2, send=.08)
    B.put(sfx.body_crack(), 18.95, .72, .2, send=.08)

    B.st = 'fx'
    # ---------------- Anlauf (run0 19.43) -> Rhythmus
    B.put(sfx.riser(.9, 250, 6500, .9, 800, 2.6), 18.52, .8, 0, send=.25)
    B.put(sfx.reverse_cymbal(.55, 3200, 2.5), M['run0'] - .55, .35, 0, send=.3)
    B.put(sub(1.3, 84, 33, tau=.5, drive=2.2), M['run0'], .85, 0, send=.2)
    B.put(sfx.whoosh(.6, 900, 250, .6, bw=900, shape=1.2), M['run0'] - .05, .6, 0, send=.2)

    B.st = 'beat'
    t0c, b = beat_grid()
    half = b / 2
    roots = [73.42, 77.78, 82.41, 87.31, 92.50, 92.50]   # chromatisch aufwärts (D2, Es2, E2, F2, Fis2)
    kick_steps = {0, 3, 6, 10}
    clap_steps = {4, 12}
    j_min, j_max = -10, 80
    for j in range(j_min, j_max + 1):
        t = t0c + j * half
        if t < M['run0'] + .2 or t > 36.45:
            continue
        p = j // 16
        step = j % 16
        pn = min(max(p, 0), 4)
        lvl = .8 + .06 * pn
        # Kick + Bass
        if step in kick_steps:
            B.put(sfx.kick(.9, long=(step == 0)), t, lvl * .85, 0, send=.04)
            # Bassnote bis zum nächsten Kick
            nxt = [s for s in sorted(kick_steps) if s > step]
            dur_steps = (nxt[0] if nxt else 16) - step
            B.put(sfx.bass808(roots[pn], min(.38, dur_steps * half), drive=3.2, tau=.3), t, .34 + .02 * pn, 0)
        if step in clap_steps:
            B.put(sfx.clap(.8), t, .55 + .04 * pn, 0, send=.3)
        # Hi-Hats (Achtel, mit Akzenten), Rolls vor dem Kontakt
        hg = (.34 if step % 2 == 0 else .2) * (.8 + .05 * pn)
        if step == 15:
            B.put(sfx.hat(True, 1.0), t, hg * 1.1, .25)
        else:
            B.put(sfx.hat(False, 1.0), t, hg, .25 if step % 4 == 0 else -.25)
        if step in (13, 14, 15):
            B.put(sfx.hat(False, 1.0), t + half / 2, hg * .8, -.2)
    B.st = 'fx'
    # ---------------- Kontakte: Anstieg, Wumms
    for i, k in enumerate(TK):
        tc = k['t_c']
        B.put(sfx.riser(.75, 300, 5600, .6, 600, 2.4), tc - .78, .55, 0, send=.2)
        B.put(sub(1.5, 86, 31, tau=.6, drive=2.4), tc, .98, 0, send=.18)
        B.put(sfx.cymbal(1.8, tau=.5, lo=4200), tc, .32, 0, send=.4)
        B.put(sfx.whoosh(.5, 1800, 300, .5, bw=800, shape=1.0), tc + .02, .45, 0, send=.2)
    # ---------------- Schlussanstieg und Stille vor dem Sprung
    B.put(sfx.riser(1.6, 250, 7500, 1.0, 900, 3.0), A(S_CEL) - 1.55, .7, 0, send=.3)
    B.put(sub(1.0, 60, 28, tau=.4, drive=2.0), A(S_CEL) - .03, .55, 0, send=.1)

    B.st = 'crowd'
    # ---------------- Siuuu: Sprung, Menge, Stimmen, Landung
    tj, tl = M['jump'], M['siuLand']
    n_c = int(1.9 * SR)
    roar = sfx.crowd_roar(1.9, .9)
    env = dsp.curve_env(n_c, [(0, 0), (.25, .35), (.85, .9), (1.2, 1.0), (1.3, .95), (1.5, 1.0), (1.6, .04), (1.9, 0)])
    # abrupt beim Pfiff (38.48 = Beginn + 1.58): Rest ausblenden
    B.put(roar * env, 36.88, .9, 0, send=.35)
    voices = []
    for vi, (sc, fb_, pn, dt, g) in enumerate([(1.0, 148, -.55, 0.00, .9), (1.12, 172, .5, .03, .75), (.93, 134, -.2, .05, .7),
                                                 (1.18, 188, .3, -.02, .55), (1.06, 160, -.75, .07, .6), (.97, 142, .75, .04, .55), (1.24, 205, .0, .08, .45)]):
        v = sfx.siuuu_voice(1.5, fb_, sc, seed=vi + 5)
        B.put(v, 37.0 + dt, .2 * g, pn, send=.45)
    B.st = 'fx'
    B.put(sub(.8, 92, 40, tau=.25, drive=2.0), tj - .02, .6, 0, send=.1)
    B.put(sub(1.6, 82, 31, tau=.65, drive=2.3), tl, .9, 0, send=.2)
    B.put(sfx.cymbal(2.0, tau=.65, lo=4000), tl, .3, 0, send=.5)
    B.put(sfx.stab([146.83, 184.99, 220.0, 293.66], 1.1, .5, 4600, 1400, .7), tl, 1.0, 0, send=.4)

    B.st = 'fx'
    # ---------------- Schiedsrichter: Pfiff, Karte, Wumms
    tw, tcard = M['whistle'], M['card']
    B.put(sfx.whistle(.8, 3050, .7), tw, .95, .1, send=.10)
    B.put(sfx.cloth_snap(.2), tcard, .6, -.1, send=.1)
    B.put(sub(1.2, 62, 30, tau=.5, drive=2.0), tcard + .02, .7, 0, send=.2)
    B.put(sfx.stab([73.42, 110.0], 1.0, .55, 900, 300, .6), tcard + .02, .8, 0, send=.3)
    B.st = 'crowd'
    gasp = sfx.crowd_roar(1.2, .6)
    genv = dsp.curve_env(int(1.2 * SR), [(0, 0), (.12, 1), (.5, .5), (1.2, 0)])
    B.put(dsp.lp(gasp, 1800, 2) * genv, tcard + .04, .5, 0, send=.5)

    # ---------------- Reaktion, Spannung hin zur Karte
    B.st = 'crowd'
    mur = sfx.crowd_roar(3.6, .5, gust_rate=.7)
    menv = dsp.curve_env(int(3.6 * SR), [(0, 0), (.6, .55), (3.0, .75), (3.6, 0)])
    B.put(dsp.lp(mur, 1400, 2) * menv, 39.1, .22, 0, send=.5)
    B.st = 'drone'
    p2 = sfx.pad([73.42, 110.0, 130.81, 174.61], 3.3, cutoffs=((0, 300), (1, 1800)), level=.28, atk=.8, rel=.25)
    B.put(p2, 39.0, 1.0, 0, send=.4)
    B.st = 'fx'
    B.put(sfx.riser(1.6, 300, 6500, 1.0, 900, 3.2), END_CARD - 1.6, .7, 0, send=.3)
    B.put(sfx.reverse_cymbal(1.1, 3000, 3.0), END_CARD - 1.1, .38, 0, send=.4)

    # ---------------- Endkarte (MVP)
    B.put(sub(3.0, 82, 30, tau=1.3, drive=2.4), END_CARD, .95, 0, send=.25)
    B.put(sfx.cymbal(3.6, tau=1.3, lo=3600), END_CARD, .42, 0, send=.55)
    B.put(sfx.stab([146.83, 184.99, 220.0, 293.66, 369.99], 3.0, .62, 4800, 1300, 1.6), END_CARD, 1.0, 0, send=.45)
    B.st = 'drone'
    padm = sfx.pad([73.42, 110.0, 146.83, 220.0], 3.4, cutoffs=((0, 1200), (1, 500)), level=.3, atk=.15, rel=1.4)
    B.put(padm, END_CARD, .9, 0, send=.4)
    B.st = 'fx'
    for i, (f, d) in enumerate([(587.33, .12), (739.99, .22), (880.0, .32), (1174.66, .44)]):
        B.put(sfx.bell(f, 1.8, .6, .22), END_CARD + d, .5, (i - 1.5) * .25, send=.55)
    return B


def hall(B, rt=2.6):
    ir = dsp.make_ir(rt, predelay=.03, damp=5200, early=[(.021, .22), (.037, .17), (.052, .12)], seed=21, tail_energy=.9)
    ir[0, :] = 0
    out = {}
    for k in STEMS:
        out[k] = B.dry[k].copy()
        if np.any(B.send[k]):
            out[k] += .85 * dsp.convolve_stereo(B.send[k], ir)[:B.send[k].shape[0]]
    return out


# =====================================================================================
# 3) Master
# =====================================================================================
GAIN = dict(guns=.24, foley=.30, amb=.40, drone=.40, fx=.38, beat=.30, crowd=.60)


def master(parts):
    mix = np.zeros((NF, 2))
    for k, x in parts.items():
        mix += x[:NF] * GAIN[k]
    mix = dsp.hp(mix, 32, 4)
    mix = dsp.low_shelf(mix, 95, -3.0)
    mix = dsp.lp(mix, 17500, 2)
    mix = dsp.compress(mix, thr_db=-19, ratio=2.2, attack=.01, release=.25, makeup_db=3.0, sc_hp=160)
    t = np.arange(NF) / SR
    g = np.minimum(1, t / .04) * np.clip((DUR - t) / 1.1, 0, 1) ** 1.5
    mix = mix * g[:, None]
    mix = dsp.limiter(mix, ceiling=.86, lookahead=.003, release=.06)
    return mix


def rms_table(parts, step=1.0):
    names = list(parts)
    print('t   ' + ' '.join(f'{n[:6]:>6s}' for n in names))
    for i in range(int(DUR / step)):
        a, b = int(i * step * SR), int((i + 1) * step * SR)
        row = []
        for n in names:
            seg = parts[n][a:b] * GAIN[n]
            row.append(20 * np.log10(np.sqrt(np.mean(seg ** 2)) + 1e-6))
        print(f'{i * step:4.0f} ' + ' '.join(f'{r:6.1f}' for r in row))


def main(out='nuke_mix.wav', table=False):
    dsp.reseed(20261218)
    wg, wf = build_world()
    parts = {'guns': warp_world(wg)[:NF], 'foley': warp_world(wf)[:NF]}
    B = build_film()
    H = hall(B)
    for k in STEMS:
        parts[k] = H[k][:NF]
    np.savez('/tmp/stems.npz', **{k: v.astype(np.float32) for k, v in parts.items()})
    if table:
        rms_table(parts)
    mix = master(parts)
    sf.write(out, mix.astype(np.float32), SR, subtype='PCM_24')
    print('wrote', out, mix.shape, 'peak', np.max(np.abs(mix)))


if __name__ == '__main__':
    main(sys.argv[1] if len(sys.argv) > 1 else 'nuke_mix.wav', table=('--table' in sys.argv))
