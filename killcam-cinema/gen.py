import json, numpy as np, cv2, sys
LM=json.load(open('lm.json'))
TW,TH=1000,1200   # plane window x[-.15,.15] y[-.20,.16] (m rel. eye mid)
def px(x,y): return ((x+.15)/.30*TW, (.16-y)/.36*TH)
# Zielpunkte (m): Augen +-0.03, Mundmitte -0.085
DST=np.float32([px(.030,0),px(-.030,0),px(0,-.087)])   # linkes Auge (Bildrechts=Kopf-x+), rechtes, Mund
def pts(L,idx): return np.mean([L[i] for i in idx],axis=0)
for k,d in LM.items():
    L=d['p']; im=cv2.imread(f'src/{k}.png')
    # Fotoperson-linkes Auge erscheint im Bild rechts -> Mesh x+ (Kopf-linkes Auge bei +x? Mesh LeftEye x=+0.03)
    eyeA=pts(L,[362,263]); eyeB=pts(L,[33,133])   # Bild-rechts / Bild-links
    mouth=pts(L,[13,14])
    src=np.float32([eyeA,eyeB,mouth])
    M=cv2.getAffineTransform(src,DST)
    # Mesh schaut nach +z, Kamera von +z: Bild-rechts = Mesh +x?? Kamera schaut -z, Mesh+x erscheint links. Test per Render.
    w=cv2.warpAffine(im,M,(TW,TH),flags=cv2.INTER_CUBIC,borderMode=cv2.BORDER_REPLICATE)
    # Hauttonfarbe: Median Wange links/rechts (Landmarks 50 / 280) im Quellbild
    def patch(i):
        x,y=map(int,L[i]); r=int(abs(L[1][0]-L[152][0])*0+max(6,np.linalg.norm(np.array(eyeA)-np.array(eyeB))*.12))
        return im[max(0,y-r):y+r, max(0,x-r):x+r].reshape(-1,3)
    # Maske: Ellipse um Gesicht, weich
    yy,xx=np.mgrid[0:TH,0:TW].astype(np.float32)
    X=(xx/TW*.30-.15); Y=(.16-yy/TH*.36)
    e=np.sqrt((X/.082)**2+((Y+.045)/.125)**2)
    core=(e<.62)&~((np.abs(Y)<.02)&(np.abs(X)<.055))&~((np.abs(Y+.087)<.02)&(np.abs(X)<.04))
    skin=np.median(w[core],axis=0)
    m=np.clip((1.0-e)/.30,0,1); m=m*m*(3-2*m)
    # Michi: untere Gesichtshälfte (Trommelstöcke) verdecken -> Hautton, ab Nasenspitze
    if k=='michi':
        low=np.clip((-Y-.052)/.012,0,1)*np.clip(1-(np.abs(X)-.05)/.02,0,1)
        # Kinn/Mund aus Hautton, leichte Verlauf
        skinimg=np.ones_like(w,dtype=np.float32)*skin
        w=(w*(1-low[...,None])+skinimg*low[...,None]).astype(np.uint8)
    skin=skin*.94
    # Beleuchtung angleichen: grobe Helligkeitsunterschiede (Seitenlicht) teilweise herausrechnen
    lab=cv2.cvtColor(w,cv2.COLOR_BGR2LAB).astype(np.float32)
    Lc=lab[...,0]; wm=(e<.9).astype(np.float32)
    big=cv2.GaussianBlur(Lc*wm,(0,0),70)/np.maximum(cv2.GaussianBlur(wm,(0,0),70),1e-3)
    tgt=np.median(Lc[core])
    lab[...,0]=np.clip(Lc-(big-tgt)*.75,0,255)
    w=cv2.cvtColor(lab.astype(np.uint8),cv2.COLOR_LAB2BGR)
    skin=np.median(w[core],axis=0)*.94
    out=(w.astype(np.float32)*m[...,None]+skin*(1-m[...,None])).astype(np.uint8)
    cv2.imwrite(f'tex/{k}.jpg',out,[cv2.IMWRITE_JPEG_QUALITY,93]); print(k,skin)
