import sys, numpy as np, soundfile as sf
import matplotlib; matplotlib.use('Agg')
import matplotlib.pyplot as plt
import scipy.signal as sg
sys.path.insert(0, '.')
from timeline import TK, M, CUTS, E
SR = 44100
path = sys.argv[1] if len(sys.argv) > 1 else 'nuke_mix.wav'
out = sys.argv[2] if len(sys.argv) > 2 else 'report.png'
x, sr = sf.read(path)
m = x.mean(1)
fig, axes = plt.subplots(4, 1, figsize=(18, 15), gridspec_kw=dict(height_ratios=[1.0, 1.6, 1.6, 1.6]))
# RMS Verlauf
w = int(.1 * SR)
rms = np.sqrt(np.convolve(m ** 2, np.ones(w) / w, mode='same'))
t = np.arange(len(m)) / SR
axes[0].plot(t[::200], 20 * np.log10(rms[::200] + 1e-6), lw=.8, color='k')
pk = np.abs(m)
axes[0].plot(t[::200], 20 * np.log10(np.maximum.reduceat(pk, np.arange(0, len(pk), 200)) + 1e-6)[:len(t[::200])], lw=.4, color='gray')
axes[0].set_ylim(-60, 0); axes[0].set_xlim(0, 45); axes[0].grid(alpha=.3)
marks = [('title', .7)] + [(f'i{i}', c) for i, c in enumerate(CUTS['intro'])] + [('thor', 6.5), ('volley', 8.06), ('orbit', 9.42), ('flip', 11.33), ('land', M['land']), ('shock', CUTS['shock']), ('neck', CUTS['neck']), ('run', M['run0'])]
marks += [(f'c{k["k"]+1}', k['t_c']) for k in TK] + [('jump', M['jump']), ('land', M['siuLand']), ('whistle', M['whistle']), ('card', M['card']), ('MVP', 42)]
for n, tm in marks:
    for a in axes: a.axvline(tm, color='r', lw=.4, alpha=.5)
    axes[0].text(tm, -3, n, rotation=90, fontsize=6, va='top', color='r')
# Spektrogramme
for i, (a, (t0, t1)) in enumerate(zip(axes[1:], [(0, 15), (15, 30), (30, 45)])):
    seg = m[int(t0 * SR):int(t1 * SR)]
    f, tt, Z = sg.spectrogram(seg, SR, nperseg=2048, noverlap=1536, window='hann')
    Zdb = 10 * np.log10(Z + 1e-12)
    a.pcolormesh(tt + t0, f, Zdb, vmin=-110, vmax=-30, shading='auto', cmap='magma')
    a.set_yscale('symlog', linthresh=200); a.set_ylim(20, 20000); a.set_xlim(t0, t1)
    for n, tm in marks:
        if t0 <= tm <= t1: a.axvline(tm, color='cyan', lw=.4, alpha=.7); a.text(tm, 18000, n, rotation=90, fontsize=6, va='top', color='cyan')
plt.tight_layout(); plt.savefig(out, dpi=70)
print('saved', out)
