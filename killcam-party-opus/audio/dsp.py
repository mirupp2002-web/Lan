# Kleine DSP-Bibliothek für den Party-Film-Ton (numpy/scipy, 44,1 kHz)
import numpy as np
import scipy.signal as sg
from scipy.ndimage import maximum_filter1d, uniform_filter1d, map_coordinates

SR = 44100
rng = np.random.default_rng(20261218)


def reseed(s):
    global rng
    rng = np.random.default_rng(s)


def tt(dur):
    return np.arange(int(round(dur * SR))) / SR


def white(n):
    return rng.standard_normal(n)


def pink(n):
    X = np.fft.rfft(rng.standard_normal(n))
    f = np.arange(len(X), dtype=float)
    f[0] = 1
    X /= np.sqrt(f)
    x = np.fft.irfft(X, n)
    return x / (np.std(x) + 1e-12)


def brown(n):
    x = np.cumsum(rng.standard_normal(n))
    x = sg.sosfilt(sg.butter(2, 25, 'high', fs=SR, output='sos'), x)
    return x / (np.std(x) + 1e-12)


def lp(x, f, order=2):
    f = min(f, SR * .49)
    return sg.sosfilt(sg.butter(order, f, 'low', fs=SR, output='sos'), x, axis=0)


def hp(x, f, order=2):
    return sg.sosfilt(sg.butter(order, f, 'high', fs=SR, output='sos'), x, axis=0)


def bp(x, lo, hi, order=2):
    hi = min(hi, SR * .49)
    return sg.sosfilt(sg.butter(order, [lo, hi], 'band', fs=SR, output='sos'), x, axis=0)


def norm(x, peak=1.0):
    m = np.max(np.abs(x)) + 1e-12
    return x * (peak / m)


def expenv(n, tau, atk=0.0):
    t = np.arange(n) / SR
    e = np.exp(-t / tau)
    if atk > 0:
        e = e * np.minimum(1, t / atk)
    return e


def smooth_noise(n, rate_hz, depth=1.0):
    """langsame Zufallskurve 0..1 (Böen, Wellen)"""
    m = max(4, int(n / SR * rate_hz) + 4)
    pts = rng.random(m)
    x = np.linspace(0, m - 3, n)
    i = np.floor(x).astype(int)
    f = x - i
    f = f * f * (3 - 2 * f)
    y = pts[i] * (1 - f) + pts[i + 1] * f
    return (1 - depth) + depth * y


def sweep_phase(f_of_t):
    return 2 * np.pi * np.cumsum(f_of_t) / SR


def saw(f, n, detune_cents=0.0):
    """bandbegrenzte Säge über additive Summe (Grundton f Hz, Array oder Zahl)"""
    f = np.broadcast_to(np.asarray(f, float), (n,)) * 2 ** (detune_cents / 1200)
    ph = sweep_phase(f)
    out = np.zeros(n)
    nh = int(min(40, SR * .45 / max(f.max(), 1)))
    for k in range(1, nh + 1):
        out += np.sin(k * ph) / k
    return out * (2 / np.pi)


def square_soft(f, n):
    f = np.broadcast_to(np.asarray(f, float), (n,))
    ph = sweep_phase(f)
    out = np.zeros(n)
    nh = int(min(30, SR * .45 / max(f.max(), 1)))
    for k in range(1, nh + 1, 2):
        out += np.sin(k * ph) / k
    return out * (4 / np.pi) * .5


def narrow_noise(n, f_of_t, bw):
    """Schmalband-Rauschen um eine (gleitende) Mittenfrequenz: lp-Rauschen * Träger"""
    f = np.broadcast_to(np.asarray(f_of_t, float), (n,))
    nz = lp(white(n), bw, 2)
    nz /= np.std(nz) + 1e-12
    return nz * np.sin(sweep_phase(f))


def pan_gains(p):
    a = (p + 1) * np.pi / 4
    return np.cos(a), np.sin(a)


def add_at(buf, snd, t0, gain=1.0, pan=0.0):
    """Mono-Klang snd in Stereo-Puffer buf (N,2) bei t0 Sekunden addieren"""
    i0 = int(round(t0 * SR))
    if i0 >= buf.shape[0] or i0 + len(snd) <= 0:
        return
    a = max(0, -i0)
    b = min(len(snd), buf.shape[0] - i0)
    gl, gr = pan_gains(pan)
    seg = np.array(snd[a:b], dtype=float) * gain
    m = min(len(seg), int(.006 * SR))
    if m > 8 and b == len(snd):          # kurzes Ausblenden am Ende (kein Klick)
        seg[-m:] *= .5 * (1 + np.cos(np.linspace(0, np.pi, m)))
    buf[i0 + a:i0 + b, 0] += seg * gl
    buf[i0 + a:i0 + b, 1] += seg * gr


def add_stereo_at(buf, snd, t0, gain=1.0):
    i0 = int(round(t0 * SR))
    a = max(0, -i0)
    b = min(len(snd), buf.shape[0] - i0)
    if b <= a:
        return
    buf[i0 + a:i0 + b] += snd[a:b] * gain


def make_ir(rt60, predelay=0.0, damp=4500, early=(), length=None, width=1.0, seed=1, tail_energy=.6):
    """synthetische Stereo-Impulsantwort: direkt (1.0) + frühe Echos + diffuser Schweif.
    tail_energy = Energie des Schweifs relativ zum Direktschall (1.0 = gleich viel)."""
    r = np.random.default_rng(seed)
    length = length or (rt60 * 1.15 + predelay + .1)
    n = int(length * SR)
    t = np.arange(n) / SR
    ir = np.zeros((n, 2))
    ir[0, :] = 1.0
    for (dt, g) in early:
        i = int(dt * SR)
        if i < n:
            for c in range(2):
                j = min(n - 1, i + int(.0013 * SR * c * (1 + r.random())))
                ir[j, c] += g * (1 + .25 * (r.random() - .5))
    for c in range(2):
        nz = r.standard_normal(n)
        env = np.exp(-6.91 * np.maximum(0, t - predelay) / rt60)
        env *= np.clip((t - predelay) / .015, 0, 1)
        tail = lp(nz * env, damp, 2)
        tail *= np.sqrt(tail_energy / (np.sum(tail ** 2) + 1e-12))
        ir[:, c] += tail
    if width < 1:
        m = ir.mean(1, keepdims=True)
        ir = m + (ir - m) * width
    return ir


def convolve_stereo(x, ir):
    """x: (N,) oder (N,2); ir (M,2) -> (N,2) (gekürzt auf N+M)"""
    if x.ndim == 1:
        x = np.stack([x, x], 1)
    out = np.zeros((x.shape[0] + ir.shape[0] - 1, 2))
    for c in range(2):
        out[:, c] = sg.fftconvolve(x[:, c], ir[:, c])
    return out


def reverb(x, rt60=1.5, predelay=.02, damp=5000, wet=.3, early=(), seed=3, tail_energy=.6):
    """x (N,2) -> (N,2) trocken + wet * Hall; Länge bleibt N"""
    ir = make_ir(rt60, predelay, damp, early, seed=seed, tail_energy=tail_energy)
    ir_wet = ir.copy()
    ir_wet[0, :] = 0
    y = convolve_stereo(x, ir_wet)[:x.shape[0]]
    return x + wet * y


def limiter(x, ceiling=.97, lookahead=.004, release=.08):
    """einfacher Look-ahead-Peak-Limiter (Stereo-gekoppelt)"""
    pk = np.max(np.abs(x), axis=1)
    la = int(lookahead * SR)
    env = maximum_filter1d(pk, size=2 * la + 1)
    env = uniform_filter1d(env, size=la * 2 + 1)
    # Release: Hüllkurve langsam abklingen lassen
    rel = np.exp(-1 / (release * SR))
    out = np.empty_like(env)
    g = 0.0
    # vektorisiert über scipy lfilter: max(env, g*rel) -> iterativ, aber blockweise schnell genug
    out = _release_follow(env, rel)
    gain = np.minimum(1.0, ceiling / (out + 1e-9))
    return x * gain[:, None]


def _release_follow(env, rel):
    # y[n] = max(env[n], y[n-1]*rel)  (Peak-Hold mit exponentiellem Abfall)
    y = np.empty_like(env)
    acc = 0.0
    # Blockweise: innerhalb eines Blocks von 64 Samples mit numpy-Näherung
    B = 64
    n = len(env)
    for i in range(0, n, B):
        seg = env[i:i + B]
        k = np.arange(len(seg))
        dec = acc * rel ** (k + 1)
        # Näherung: pro Block Maximum aus Abfall und Eingang (Eingang ist bereits geglättet)
        yy = np.maximum(seg, dec)
        y[i:i + B] = yy
        acc = yy[-1]
    return y


def low_shelf(x, f0=100.0, gain_db=-3.0):
    """RBJ-Tiefenregler (Shelf), S=1"""
    A = 10 ** (gain_db / 40)
    w0 = 2 * np.pi * f0 / SR
    cw, sw = np.cos(w0), np.sin(w0)
    alpha = sw / 2 * np.sqrt(2)
    b0 = A * ((A + 1) - (A - 1) * cw + 2 * np.sqrt(A) * alpha)
    b1 = 2 * A * ((A - 1) - (A + 1) * cw)
    b2 = A * ((A + 1) - (A - 1) * cw - 2 * np.sqrt(A) * alpha)
    a0 = (A + 1) + (A - 1) * cw + 2 * np.sqrt(A) * alpha
    a1 = -2 * ((A - 1) + (A + 1) * cw)
    a2 = (A + 1) + (A - 1) * cw - 2 * np.sqrt(A) * alpha
    return sg.lfilter([b0 / a0, b1 / a0, b2 / a0], [1, a1 / a0, a2 / a0], x, axis=0)


def compress(x, thr_db=-18, ratio=3.0, attack=.01, release=.15, makeup_db=0.0, sc_hp=None):
    """einfacher Feed-forward-Kompressor (Stereo-gekoppelt, RMS-ähnlich); sc_hp: Sidechain-Hochpass (Hz)"""
    det = hp(x, sc_hp, 2) if sc_hp else x
    lvl = np.sqrt(uniform_filter1d(np.mean(det ** 2, axis=1), size=int(.02 * SR)) + 1e-12)
    ldb = 20 * np.log10(lvl + 1e-9)
    over = np.maximum(0, ldb - thr_db)
    gr = -over * (1 - 1 / ratio)
    # Glätten: Attack/Release über zwei Ein-Pol-Filter
    a = np.exp(-1 / (attack * SR))
    r = np.exp(-1 / (release * SR))
    # Näherung: Release-Glättung mit lfilter (Ein-Pol), Attack über gleitenden Mittelwert
    gr_s = sg.lfilter([1 - r], [1, -r], gr)
    gr_s = np.minimum(gr_s, gr)  # nie weniger Reduktion als nötig
    g = 10 ** ((gr_s + makeup_db) / 20)
    return x * g[:, None]


def warp(x, s_of_t_samples):
    """Zeitverzerrung: x (N,2) in Weltzeit; s_of_t_samples[i] = Weltzeit (in Samples) für Ausgabe-Sample i"""
    out = np.zeros((len(s_of_t_samples), x.shape[1]))
    for c in range(x.shape[1]):
        out[:, c] = map_coordinates(x[:, c], [s_of_t_samples], order=3, mode='constant', cval=0.0, prefilter=True)
    return out


def fade(x, t0, t1, a0, a1, curve='lin'):
    """Lautstärke-Rampe (a0 -> a1) zwischen t0 und t1 Sekunden auf ganzen Puffer anwenden (vor t0: a0, nach t1: a1)"""
    n = x.shape[0]
    t = np.arange(n) / SR
    u = np.clip((t - t0) / max(1e-6, (t1 - t0)), 0, 1)
    if curve == 'smooth':
        u = u * u * (3 - 2 * u)
    g = a0 + (a1 - a0) * u
    return x * (g[:, None] if x.ndim == 2 else g)


def curve_env(n, pts, kind='lin'):
    """Hüllkurve aus (t_sec, wert)-Punkten"""
    t = np.arange(n) / SR
    xs = [p[0] for p in pts]
    ys = [p[1] for p in pts]
    return np.interp(t, xs, ys)


def to_db(x):
    return 20 * np.log10(np.abs(x) + 1e-12)
