# Port von killcam-nuke/src/timing.js: Weltzeit s <-> Filmzeit t
import numpy as np
T = dict(volley=8.0, dodgeEnd=11.4, run0=12.5, sl0=14.0, period=1.55, slideT=.85, contact=.27, lead=2.26)
keys = [[0,1],[7.5,1],[8.0,.8],[8.15,.5],[8.4,.3],[8.47,.07],[8.6,.07],[8.66,.4],[8.9,.6],[9.0,.75],[9.2,.75],[10.3,.65],[10.4,.25],[10.5,.1],[10.7,.1],[10.82,.4],[11.0,.6],[11.4,1.2],[12.5,1.0]]
for k in range(5):
    sl = T['sl0'] + k*T['period']; c = sl + T['contact']
    keys += [[sl-.3,1.05],[sl+.05,.85],[c-.1,.32],[c,.24],[c+.22,.3],[c+.5,.65],[c+.8,1.0],[c+1.1,1.05]]
keys += [[22.5,1.0],[40,1.0]]
def _sm(k):
    k = min(1.0, max(0.0, k)); return k*k*(3-2*k)
def speed(s):
    if s <= keys[0][0]: return keys[0][1]
    for i in range(1, len(keys)):
        if s <= keys[i][0]:
            a, b = keys[i-1], keys[i]
            return a[1] + (b[1]-a[1]) * _sm((s-a[0])/(b[0]-a[0]))
    return keys[-1][1]
DS = 1/480
_sgrid = np.arange(0, 40, DS)
_v = np.array([speed(s + DS/2) for s in _sgrid])
_ts = np.concatenate([[0], np.cumsum(DS/_v)])   # ts[i] = Filmzeit bei s = i*DS
def tOfS(s):
    x = np.maximum(0, np.asarray(s, float))/DS
    i = np.minimum(len(_ts)-2, np.floor(x).astype(int))
    return _ts[i] + (_ts[i+1]-_ts[i])*(x-i)
def sOfT(t):
    t = np.asarray(t, float)
    out = np.interp(t, _ts, np.arange(len(_ts))*DS)
    return np.where(t >= _ts[-1], 40 + (t-_ts[-1]), out)
def vOfT(t):
    # momentane Geschwindigkeit (Weltsekunden pro Filmsekunde) bei Filmzeit t
    s = sOfT(t); return np.array([speed(x) for x in np.atleast_1d(s)])
if __name__ == '__main__':
    for s in [7.5, 8.0, 8.47, 8.6, 8.9, 10.3, 10.7, 11.4, 12.5, 14.0, 21.05, 22.5, 22.9, 24.55, 24.9]:
        print(f's={s:6.2f}  t={float(tOfS(s)):7.3f}  v={speed(s):.2f}')
