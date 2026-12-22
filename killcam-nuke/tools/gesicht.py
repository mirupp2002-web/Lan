# Foto -> Gesichtstextur: Merkmale auf das Kopfmodell legen, farbiges Licht herausrechnen, Haare durch Haut ersetzen (Haare kommen als Strähnen aus hd.js)
# Aufruf: python tools/gesicht.py   (liest faces/quelle/, schreibt faces/michi2.* und faces/thorsten2.*; nichts davon ins Repo)
import json, numpy as np
from PIL import Image, ImageDraw
from scipy.interpolate import RBFInterpolator
from scipy.ndimage import map_coordinates, gaussian_filter as gf
S = 2.0; W, H = int(600 * S), int(720 * S)          # Textur doppelt so fein wie das Merkmalraster 600x720
def lin(a): return np.clip(a, 0, 1) ** 2.2
def srgb(a): return np.clip(a, 0, 1) ** (1 / 2.2)
def poly(pts, blur):
    m = Image.new('L', (W, H)); ImageDraw.Draw(m).polygon([(x * S, y * S) for x, y in pts], fill=255); return gf(np.asarray(m, float) / 255, blur * S)
def flatten(img, skinmask, tone, keep, sig):       # weiche Beleuchtung (Farbe und Helligkeit) unter der Hautmaske abziehen
    L = np.log(np.maximum(lin(img), 1e-3)); w = gf(skinmask, sig * S)[..., None] + 1e-4
    low = np.stack([gf(L[..., c] * skinmask, sig * S) for c in range(3)], -1) / w
    lum = low.mean(-1, keepdims=True); mean = (lum * skinmask[..., None]).sum() / skinmask.sum()
    return srgb(np.exp(L - low + np.log(lin(np.array(tone) / 255)) + (lum - mean) * keep))
MODEL = dict(eR=(235, 321), eL=(365, 321), eRo=(205, 324), eRi=(265, 326), eLi=(335, 326), eLo=(395, 324), eRt=(235, 310), eLt=(365, 310), eRb=(235, 332), eLb=(365, 332), bR=(232, 288), bL=(368, 288), nT=(300, 393), nWR=(271, 398), nWL=(329, 398), nB=(300, 413), mR=(248, 456), mL=(353, 456), mU=(300, 443), mC=(300, 457), mD=(300, 474), ch=(300, 547), jR=(187, 457), jL=(415, 457), jR2=(222, 512), jL2=(380, 512), cR=(158, 330), cL=(442, 330), nBr=(300, 321))
# Merkmale im Ausschnitt (250,1450)-(1700,2800) des Fotos, auf 1000 px Breite
P = dict(eR=(305, 192), eL=(688, 183), eRo=(218, 200), eRi=(405, 210), eLi=(613, 200), eLo=(785, 188), eRt=(312, 160), eLt=(692, 150), eRb=(305, 232), eLb=(695, 222), bR=(270, 112), bL=(735, 88), nT=(512, 460), nWR=(382, 450), nWL=(645, 445), nB=(520, 527), mR=(358, 640), mL=(665, 635), mU=(525, 618), mC=(522, 640), mD=(520, 697), ch=(505, 892), jR=(150, 640), jL=(812, 640), jR2=(270, 800), jL2=(735, 800), cR=(62, 200), cL=(908, 190), nBr=(508, 190))
def michi():
    im = np.asarray(Image.open('faces/quelle/michi-neu.jpg').convert('RGB'), float) / 255; k = 1.45
    ks = list(MODEL); M = np.array([MODEL[a] for a in ks], float); F = np.array([P[a] for a in ks], float)
    a, b = F[0], F[1]; d = b - a; s = 130 / np.hypot(*d); th = -np.arctan2(d[1], d[0]); R = np.array([[np.cos(th), -np.sin(th)], [np.sin(th), np.cos(th)]])
    T = (F - (a + b) / 2) @ R.T * s + [300, 321]                               # Foto-Merkmale im Modellraster (nur gedreht und skaliert)
    G = {n: .8 for n in ks}; G.update(cR=0, cL=0, jR=0, jL=0, jR2=0, jL2=0, ch=.4, nT=.4, nB=.45, bR=.6, bL=.6, eR=0, eL=0, nBr=0, nWR=.3, nWL=.3); g = np.array([G[n] for n in ks])[:, None]
    D = M + (T - M) * g; D[:, 0] = np.clip(D[:, 0], 0, 600)
    f = RBFInterpolator(D, F, kernel='thin_plate_spline', smoothing=2.)
    yy, xx = np.mgrid[0:H, 0:W]; q = np.stack([xx.ravel() / S, yy.ravel() / S], 1); c = np.concatenate([f(x) for x in np.array_split(q, 24)])
    px, py = c[:, 0] * k + 250, c[:, 1] * k + 1450; t = np.stack([map_coordinates(gf(im[..., i], .6), [py, px], order=1, mode='nearest').reshape(H, W) for i in range(3)], -1)
    n = dict(zip(ks, D)); face = [(172, 300), (205, 279), (262, 287), (300, 300), (338, 285), (395, 270), (432, 300), (433, 380), n['jL'] - [8, 0], n['jL2'] - [6, 4], (345, n['ch'][1] - 10), (300, n['ch'][1] - 5), (255, n['ch'][1] - 10), n['jR2'] + [6, -4], n['jR'] + [8, 0], (167, 380)]
    fm = poly(face, 5); ex = np.zeros((H, W))
    for e in ('eR', 'eL'): x, y = n[e]; ex = np.maximum(ex, poly([(x - 38, y + 4), (x - 25, y - 16), (x + 25, y - 16), (x + 38, y + 4), (x + 20, y + 16), (x - 20, y + 16)], 2))
    for e in ('bR', 'bL'): x, y = n[e]; ex = np.maximum(ex, poly([(x - 48, y - 20), (x + 48, y - 20), (x + 48, y + 10), (x - 48, y + 10)], 2))
    ex = np.maximum(ex, poly([n['mR'] + [-6, 0], n['mU'] + [0, -6], n['mL'] + [6, 0], n['mD'] + [0, 5]], 2))
    tone = (206, 156, 136); sk = np.clip(poly(face, 1) - ex, 0, 1); o = flatten(t, sk, tone, .22, 15)
    nz = np.random.default_rng(3).normal(0, 1, (H, W)); base = np.array(tone) / 255 * (1 + .012 * gf(nz, 1.2)[..., None] * 3); o = o * fm[..., None] + base * (1 - fm[..., None])
    Image.fromarray((np.clip(o, 0, 1) * 255).astype('uint8')).save('faces/michi2.jpg', quality=95)
    st = poly([n['mR'] + [-20, -20], (300, n['nB'][1] + 6), n['mL'] + [20, -20], n['jL2'] - [22, 0], (300, n['ch'][1]), n['jR2'] + [22, 0]], 6) * (1 - ex)
    Image.fromarray(np.stack([st * 255, fm * 255, st * 0], -1).astype('uint8')).save('faces/michi2_m.png')
    json.dump(dict(src=(M / [600, 720]).tolist(), dst=(D / [600, 720]).tolist(), tone=tone, hair=[112, 82, 58], eye=[74, 46, 30]), open('faces/michi2.json', 'w'))
def thorsten():
    im = np.asarray(Image.open('faces/thorsten.jpg').convert('RGB').resize((W, H), 3), float) / 255; m = np.asarray(Image.open('faces/thorsten_m.png').convert('RGB').resize((W, H)), float) / 255
    hair = np.clip(gf(np.clip(m[..., 2] * 1.6, 0, 1), 4 * S) * 1.7, 0, 1); face = poly([(178, 200), (300, 150), (420, 200), (440, 330), (425, 440), (385, 520), (300, 552), (215, 520), (170, 430), (160, 330)], 7) * (1 - hair)
    ys = np.mgrid[0:H, 0:W][0] / S; top = np.clip((178 - ys) / 22, 0, 1); face = face * (1 - top)
    fore = poly([(200, 235), (400, 235), (400, 275), (200, 275)], 3) * (1 - hair); tone = (im * fore[..., None]).sum((0, 1)) / fore.sum()
    f2 = gf(face, 2); ex = np.zeros((H, W))
    for x in (235, 365): ex = np.maximum(ex, poly([(x - 48, 272), (x + 48, 272), (x + 42, 338), (x - 42, 338)], 3))
    ex = np.maximum(ex, np.clip(m[..., 0] * 1.5, 0, 1)); sk = np.clip(face - ex, 0, 1); tone = (176, 118, 95); o = flatten(im, sk, tone, .75, 34)
    mu = poly([(195, 418), (405, 418), (418, 520), (182, 520)], 7) * (1 - poly([(252, 456), (300, 446), (348, 456), (300, 476)], 3)); lum = o.mean(-1); t0 = np.mean(tone) / 255; mu = mu * np.clip((t0 * 1.02 - lum) / (t0 * .22), 0, 1) * .85; mu = gf(mu, 2 * S)[..., None]; o = o * (1 - mu) + np.array(tone) / 255 * .97 * mu  # Foto-Schnauzer weg, er kommt als Strähnen
    nz = gf(np.random.default_rng(5).normal(0, 1, (H, W)), 1.3)[..., None]; base = np.array(tone) / 255 * (1 + .035 * nz); o = o * f2[..., None] + base * (1 - f2[..., None])
    Image.fromarray((np.clip(o, 0, 1) * 255).astype('uint8')).save('faces/thorsten2.jpg', quality=95); Image.fromarray((m * 255).astype('uint8')).save('faces/thorsten2_m.png')
    json.dump(dict(tone=tone, hair=[62, 46, 32], beard=[70, 50, 34], eye=[78, 56, 38]), open('faces/thorsten2.json', 'w'))
michi(); thorsten()
