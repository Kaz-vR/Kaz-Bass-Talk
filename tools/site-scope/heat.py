import move as M, nixie as Q, looks as K, numpy as np, cv2
from multiprocessing import Pool
W,H,F,N,S=M.W,M.H,M.F,M.N,M.S; U=K.U
G=max(np.abs(w).max() for w in S)
def level(w):   # how hot each part of the wire should be: loud and where the line lingers
    h=np.abs(np.gradient(w)); a=np.abs(w); l=.5*a+.5*np.convolve(np.pad(1-h/max(h.max(),1e-3),30,'edge'),np.ones(61)/61,'valid')*a**.6; return np.clip(cv2.GaussianBlur(l[None].astype(F),(0,0),9)[0]*1.35,.10,1.35)
T=[]; t=level(S[0])
for w in S: t=t+(level(w)-t)*np.where(level(w)>t,.6,.13); T.append(t.astype(F))   # heats up at once, cools slowly
SM=M.tall(12,130,5,3.2); REF=Q.reflect(((.045,.008,60),(.965,.004,40)))[...,None]*Q.WARM; EDGE=(1-.6*K.smooth(.82,1,np.abs(U*2-1)))[...,None]
def haze(n):   # the red haze hangs a little after the wire
    return sum(K.trace(S[max(n-i,0)],13,.29)*T[max(n-i,0)][None]*.62**i for i in range(6))*.5
def heat(n):
    tt=np.broadcast_to(T[n][None],(H,W)); t=K.trace(S[n],13,.29); core=K.trace(S[n],5,.29); old=np.zeros((H,W),F)
    for i in range(1,8):
        if n>=i: old=np.maximum(old,K.trace(S[n-i],5,.29)*T[n-i][None]*.55*.72**(i-1))
    o=int(3.2*n); smoke=.55+.9*SM[o:o+H]; g=haze(n); v=np.maximum(core*(.30+tt*1.1),old)+t*tt*.55+(K.glow(g,(8,.55),(26,.9),(80,1.9))+K.B(g,34,60)*.8)*smoke+.02
    return K.grain(K.ramp(v)*EDGE+REF+K.BG,3)
def go(n):
    s=np.clip(heat(n),0,255).astype(np.uint8)[:,:,::-1]; o=M.BASE.copy(); x,y,w,h=[round(v) for v in M.R[:4]]; o[y:y+h,x:x+w]=cv2.resize(s,(w,h),interpolation=cv2.INTER_AREA); cv2.imwrite(f'mv/heat{n:03d}.png',o[:,M.X0:M.X0+1020])
if __name__=='__main__':
    with Pool(4) as p: p.map(go,range(N),chunksize=5)
    f=[cv2.imread(f'mv/heat{n:03d}.png')[60:,480:] for n in (8,19,21,23,45,47,61,80)]; cv2.imwrite('../z.png',np.vstack([np.hstack(f[:4]),np.hstack(f[4:])]))
