import move as M, looks as K, numpy as np, cv2
from multiprocessing import Pool
W,H,F,N,S=M.W,M.H,M.F,M.N,M.S; X,Y,U,V=K.X,K.Y,K.U,K.V
# --- the hot wire: it lights at once and cools slowly behind the mesh
s=23.; a=np.stack([X/s,Y/s/1.7320508],-1); d1=a-np.round(a); d2=a-(np.floor(a)+.5); m2=np.array((1,3),F)
q=np.where(((d1**2*m2).sum(-1)<(d2**2*m2).sum(-1))[...,None],d1,d2); q=np.abs(q)*np.array((1,1.7320508),F); e=.5-np.maximum(q[...,0],q[...,0]*.5+q[...,1]*.8660254); MESH=1-K.smooth(.05,.15,e)
TEX=.86+.4*K.fbm(3,10,10,3); EDGE=(1-.75*K.smooth(.8,1.,np.abs(U*2-1)))[...,None]
REF=((np.exp(-((U-.045)/.008)**2)*70+np.exp(-((U-.965)/.004)**2)*46+np.exp(-((U-.075)/.02)**2)*12)*K.smooth(0,.12,V)*K.smooth(1,.85,V))[...,None]*np.array((1,.72,.66),F)
FL=1+np.random.default_rng(2).normal(0,.035,N+1)
def nixie(n):
    t=K.trace(S[n],9,.29); cool=np.zeros((H,W),F)
    for i in range(1,7):
        if n>=i: cool=np.maximum(cool,K.trace(S[n-i],7.5,.29)*.50*.68**(i-1))
    lit=np.maximum(t*TEX*1.12,cool); g=np.maximum(t,cool*.8); v=(lit+K.glow(g,(5,.6),(18,.7),(70,1.15)))*FL[n]+.035; halo=K.glow(g,(26,.9),(80,1.1))
    i=K.ramp(v*(1-.8*MESH*(1-np.clip(t*1.4,0,1)*.6)))+K.ramp(halo*MESH*.42+MESH*.05)*.95
    return K.grain(i*EDGE+REF+K.BG,3)
# --- sparks: thrown off the line, slowed by the air, pulled down, dying out. More of them where the line moves most
def sparks():
    r=np.random.default_rng(11); P=np.zeros((0,8),F); out=[]
    for n in range(-20,N):
        w=S[max(n,0)]; w0=S[max(n-1,0)]; p=np.abs(np.gradient(w))*34+np.abs(w-w0)*5+np.abs(w)*.9+.12; c=np.cumsum(p); m=int(min(9500,1500+c[-1]*5.5)); k=np.minimum(np.searchsorted(c,r.random(m)*c[-1]),W-1)
        sp=r.exponential(1.0,m)*(1.0+4.6*np.abs(w[k])+9*np.abs(w-w0)[k]); an=r.uniform(0,2*np.pi,m)
        new=np.stack([k+r.random(m),K.yy(w,.29)[k],np.cos(an)*sp*.8+.5,np.sin(an)*sp-.55*np.sign(w[k])*sp,np.zeros(m),r.uniform(4,20,m)*(1+(r.random(m)<.05)*1.6),r.uniform(.3,1,m),(r.random(m)<.014)],1).astype(F)
        P=np.r_[P,new]; P[:,0]+=P[:,2]; P[:,1]+=P[:,3]; P[:,2:4]*=.86; P[:,3]+=.16; P[:,4]+=1; P=P[(P[:,4]<P[:,5])&(P[:,0]>1)&(P[:,0]<W-2)&(P[:,1]>1)&(P[:,1]<H-2)]
        if n>=0: out.append(P.copy())
    return out
SP=sparks()
def dust(n):
    P=SP[n]; a=(1-P[:,4]/P[:,5])**1.3*P[:,6]; m=np.zeros((H,W),F)
    for f in (0,.5): np.add.at(m,((P[:,1]-P[:,3]*f).astype(int).clip(0,H-1),(P[:,0]-P[:,2]*f).astype(int).clip(0,W-1)),a*.75)
    big=np.zeros((H,W),F)
    for p,al in zip(P[P[:,7]>0],a[P[:,7]>0]): cv2.circle(big,(int(p[0]*8),int(p[1]*8)),13,float(al),-1,cv2.LINE_AA,3)
    l=K.trace(S[n],3.4,.29)*(.55+.75*K.fbm(40+n%7,14,14,2)); m=np.minimum(m,2.2); v=K.B(m,.65)*.85+K.glow(m,(5,.34),(26,.3),(80,.32))+big*.9+K.B(big,4)*.7+l+K.glow(l,(6,.5),(24,.4)); return K.grain(K.ramp(v)+K.BG,3)
def go(a):
    k,n=a; s=np.clip((nixie if k=='nixie' else dust)(n),0,255).astype(np.uint8)[:,:,::-1]; o=M.BASE.copy(); x,y,w,h=[round(v) for v in M.R[:4]]; o[y:y+h,x:x+w]=cv2.resize(s,(w,h),interpolation=cv2.INTER_AREA); cv2.imwrite(f'mv/{k}{n:03d}.png',o[:,M.X0:M.X0+1020])
if __name__=='__main__':
    with Pool(4) as p: p.map(go,[(k,n) for k in ('nixie','sparks') for n in range(N)],chunksize=5)
    cv2.imwrite('../z.png',np.vstack([np.hstack([cv2.imread(f'mv/{k}{n:03d}.png')[60:,480:] for n in (19,21,22,45,80)]) for k in ('nixie','sparks')]))
