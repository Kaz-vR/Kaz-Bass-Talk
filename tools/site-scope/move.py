import looks as K, numpy as np, cv2, sys, json
from multiprocessing import Pool
W,H,F=K.W,K.H,K.F; A=K.A; N=110; T0=2400; ST=960; G=np.abs(A).max(); XS=np.arange(W,dtype=F)
def seq():
    out=[]; prev=None
    for n in range(N+1):
        at=T0+n*ST; s=np.convolve(A[at:at+1300+48],np.ones(48),'valid'); c=np.where((s[:-1]<0)&(s[1:]>=0))[0]+1; c=c if len(c) else [0]; best=None
        for k in c:   # of the places where the line may start, the one most like the frame before: it stands still
            a=A[at+k:at+k+1701]; w=np.interp(np.linspace(0,1700,W),np.arange(1701),a).astype(F); w/=max(np.abs(w).max(),.4*G); q=0 if prev is None else np.abs(w-prev).mean()
            if best is None or q<best[0]: best=(q,w)
        prev=best[1]; out.append(prev if not out else out[-1]*.35+prev*.65)
    return out
S=seq(); past=lambda t:(lambda a,b,f:S[a]*(1-f)+S[b]*f)(int(max(t,0)),min(int(max(t,0))+1,N),max(t,0)%1)
def long(n):
    v=np.zeros((H,W),F)
    for i in range(22): w=past(n-i*.30); v+=K.trace(np.interp(XS/W+.0045*i,XS/W,w*(1-.028*i)).astype(F),2.4,.33)*(1. if i==0 else .40*(1-i/26))
    v=np.minimum(v,1.5); return K.grain(K.ramp(v+K.glow(v,(4,.35),(14,.28),(50,.4)))+K.BG+K.grid(.035,.08)[...,None]*255,3)
def tall(seed,s,o,sp):
    r=np.random.default_rng(seed); h=H+int(sp*N)+8; out=np.zeros((h,W),F); a=1;t=0
    for i in range(o): out+=a*cv2.resize(r.random((int(h/s*2**i)+3,int(W/s*2**i)+3)).astype(F),(W,h),interpolation=cv2.INTER_CUBIC); t+=a; a*=.5
    return out/t
N1,N2=tall(3,70,3,7),tall(9,10,3,11)
E_=[]; e0=S[0]
for w in S: e0=e0*.45+w*.55; E_.append(e0)
r=np.random.default_rng(3); SP=[(r.integers(0,W),r.exponential(44)+20,r.uniform(2,8),r.uniform(0,60),r.uniform(26,60)) for _ in range(16)]; EM=[(r.integers(0,W),r.uniform(0,40),r.uniform(18,40),r.uniform(3,8),r.uniform(-1.6,1.6),r.uniform(5,15)) for _ in range(130)]
def burnt(n):
    e=K.yy(E_[n],.27,.5); o1,o2=int(7*n),int(11*n); no=(N1[o1:o1+H]-.5)*34+(N2[o2:o2+H]-.5)*22; f=K.poly(np.r_[np.c_[XS,e],[[W,H+99],[0,H+99]]],0,fill=True)
    d=cv2.distanceTransform((f>.5).astype(np.uint8),cv2.DIST_L2,5)-cv2.distanceTransform((f<=.5).astype(np.uint8),cv2.DIST_L2,5)+no
    st=[(-60,(7,5,5)),(-26,(20,6,4)),(-10,(72,10,4)),(0,(190,28,9)),(10,(255,61,23)),(26,(255,112,80)),(52,(255,196,178)),(95,(255,236,228))]; i=K.ramp(d,st)
    ho=np.zeros((H,W),F)
    for x,dy,rad,ph,L in SP:   # small burns that open and close
        t=((n+ph)%L)/L; q=rad*np.sin(np.pi*t)
        if q>1: cv2.circle(ho,(int(x),int(H*.62+dy*2.2)),int(q),1.,-1,cv2.LINE_AA)
    a=K.B(ho,2.4); i=i*(1-a[...,None])+K.ramp(.55-.5*K.B(ho,1.5))*a[...,None]; em=np.zeros((H,W),F)
    for x,ph,L,v,dx,sz in EM:
        m=n+ph; t=(m%L); b=max(0,int(n-t)); y=K.yy(E_[b],.27,.5)[int(x)]-t*v; xx=x+dx*t+5*np.sin(m*.3+x)
        cv2.circle(em,(int(xx*8),int(y*8)),int(sz*(1-t/L)+2),float(1-t/L),-1,cv2.LINE_AA,3)
    return K.grain(i+K.ramp(em*1.0+K.glow(em,(5,.9))),3)
BASE=cv2.imread('base.png'); R=json.load(open('rect.json')); X0=210
def go(a):
    k,n=a; s=np.clip((long if k=='long' else burnt)(n),0,255).astype(np.uint8)[:,:,::-1]; o=BASE.copy(); x,y,w,h=[round(v) for v in R[:4]]; o[y:y+h,x:x+w]=cv2.resize(s,(w,h),interpolation=cv2.INTER_AREA); cv2.imwrite(f'mv/{k}{n:03d}.png',o[:,X0:X0+1020])
if __name__=='__main__':
    print('change per frame',[round(float(np.abs(a-b).mean()),2) for a,b in zip(S,S[1:])])
    with Pool(4) as p: p.map(go,[(k,n) for k in ('long','burnt') for n in range(N)],chunksize=5)
    o=np.vstack([np.hstack([cv2.imread(f'mv/{k}{n:03d}.png')[:,480:] for n in t]) for k,t in (('long',(20,21,22,45,80)),('burnt',(20,21,22,45,80)))]); cv2.imwrite('../z.png',o); print(o.shape)
