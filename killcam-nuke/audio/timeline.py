# Zeitleiste der Ereignisse (Filmzeit t und Weltzeit s)
import json, os
import numpy as np
from timing import T, speed, tOfS, sOfT

E = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'events.json')))
A = lambda s: float(tOfS(s))     # Welt -> Film
S = lambda t: float(sOfT(t))     # Film -> Welt
V = lambda t: float(speed(S(t)))  # Geschwindigkeit bei Filmzeit t

# Schützen, Panorama (Blick von Thorstens Seite)
PAN = {'rupp': -.7, 'lugga': -.35, 'xari': 0.0, 'loises': .35, 'michi': .7}
ORDER = ['rupp', 'lugga', 'xari', 'loises', 'michi']

M = E['misc']
TK = []
for k, tk in enumerate(E['tk']):
    sl = T['sl0'] + k * T['period']
    c = sl + T['contact']
    TK.append(dict(id=tk['id'], k=k, sl=sl, c=c, stop=sl + T['slideT'],
                   t_sl=tk['tSlide'], t_c=tk['tContact'], t_stop=tk['tStop']))
VY = {'rupp': 3.3, 'lugga': 3.4, 'xari': 5.4, 'loises': 3.6, 'michi': 5.6}
for k in TK:
    k['air'] = 2 * VY[k['id']] / 9.8       # Dauer bis Körper am Boden (Weltsek.)
    k['spin'] = k['id'] in ('xari', 'michi')

S_CEL = 22.9
REF = dict(t0=23.3, t1=24.4, whistle=24.55, card=24.9)

# Schnitte (Filmzeit)
CUTS = dict(
    intro=[3.4 + i * .62 for i in range(5)], thor=6.5, standoff=7.0,
    bt_side=A(8.0), orbit=A(8.47), flip=A(8.6) + .05, hero=A(10.35), shock=A(10.95), neck=A(11.4),
)
END_CARD = 42.0

if __name__ == '__main__':
    print('cuts', {k: (np.round(v, 2) if not isinstance(v, list) else np.round(v, 2).tolist()) for k, v in CUTS.items()})
    for k in TK:
        print(k['id'], 'film sl/c/stop', round(k['t_sl'], 2), round(k['t_c'], 2), round(k['t_stop'], 2),
              ' world', round(k['sl'], 2), round(k['c'], 2), 'fall@film', round(A(k['c'] + k['air']), 2), 'gun@film', round(A(k['c'] + 1.02), 2))
    print('misc', {k: round(v, 2) for k, v in M.items()})
    print('misc world', {k: round(S(v), 2) for k, v in M.items()})
    print('v at landing', V(M['land']), 'aerial', V(M['aerial']))
