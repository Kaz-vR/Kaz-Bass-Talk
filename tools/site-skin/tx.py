import numpy as np, sys
from PIL import Image
from multiprocessing import Pool
def rng(s): return np.random.default_rng(s)
def pn(h,w,beta,s,ay=1,ax=1,lo=0):          # tileable 1/f noise, unit variance; ay/ax stretch it
    fy=np.fft.fftfreq(h)[:,None]*h*ay; fx=np.fft.rfftfreq(w)[None]*w*ax*h/w
    f=np.sqrt(fy**2+fx**2); f[0,0]=1; a=f**(-beta/2); a[f<lo]=0; a[0,0]=0
    n=np.fft.irfft2(np.fft.rfft2(rng(s).standard_normal((h,w)))*a,(h,w)); return (n-n.mean())/n.std()
def ss(a,b,x): t=np.clip((x-a)/(b-a),0,1); return t*t*(3-2*t)
def blur(x,sy,sx=None):
    sx=sy if sx is None else sx; h,w=x.shape
    return np.fft.irfft2(np.fft.rfft2(x)*np.exp(-2*(np.pi*np.fft.fftfreq(h)[:,None]*sy)**2)*np.exp(-2*(np.pi*np.fft.rfftfreq(w)[None]*sx)**2),(h,w))
def samp(f,y,x):
    h,w=f.shape; y=y%h; x=x%w; y0=y.astype(int); x0=x.astype(int); a=y-y0; b=x-x0; y0%=h; x0%=w; y1=(y0+1)%h; x1=(x0+1)%w
    return (f[y0,x0]*(1-b)+f[y0,x1]*b)*(1-a)+(f[y1,x0]*(1-b)+f[y1,x1]*b)*a
def hx(c): return np.array([int(c[i:i+2],16) for i in (1,3,5)],float)
def ramp(t,stops): # colour ramp, stops [(pos,hex)]
    p=[a for a,_ in stops]; C=np.array([hx(c) for _,c in stops]); return np.stack([np.interp(t,p,C[:,i]) for i in range(3)],-1)
def dith(rgb,s=0,g=1.2): return rgb+rng(s).standard_normal(rgb.shape[:2])[...,None]*g
def jpg(n,rgb,g=1.2,q=93): Image.fromarray(np.clip(dith(rgb,1,g),0,255).astype('uint8')).save(f'tx/{n}.jpg',quality=q,subsampling=0)
def rgba(n,col,a): 
    h,w=a.shape; o=np.zeros((h,w,4)); o[...,:3]=col if np.ndim(col)==3 else np.array(col)[None,None]; o[...,3]=np.clip(a,0,1)*255
    Image.fromarray(np.clip(o,0,255).astype('uint8')).save(f'tx/{n}.png')
W=1440
def grid(h,w=W): return np.mgrid[0:h,0:w].astype(float)
def light(hgt,dx=-1,dy=-1,k=1): gy,gx=np.gradient(hgt); return -(gx*dx+gy*dy)*k
FIRE=[(0,'#070505'),(.25,'#2a0803'),(.5,'#8c1a05'),(.75,'#ff3d17'),(1,'#ff9a72')]

def grains():
    for n,sig,amp in (('g1',.55,.05),('g2',.6,.062),('g3',1.1,.15)):
        x=blur(rng(3).standard_normal((512,512)),sig); x/=x.std(); rgba(n,np.where(x[...,None]>0,255,0)*np.ones(3),np.abs(x)*amp)
    # dust and hairs, big sparse tile
    h=w=1400; a=np.zeros((h,w)); r=rng(8)
    for _ in range(150):
        y,x=r.integers(6,h-6),r.integers(6,w-6); s=r.exponential(.8)+.5; Y,X=np.ogrid[-5:6,-5:6]; a[y-5:y+6,x-5:x+6]+=np.exp(-(X**2+Y**2)/(2*s*s))*r.uniform(.2,.8)
    for _ in range(9):
        y,x=r.uniform(100,h-100),r.uniform(100,w-100); t=r.uniform(0,6.28); c=r.normal(0,.014)
        for _ in range(int(r.uniform(30,110))):
            x+=np.cos(t);y+=np.sin(t);t+=c+r.normal(0,.03); yi,xi=int(y),int(x); a[yi,xi]+=.35; a[yi+1,xi]+=.15
    for _ in range(7): x=r.integers(0,w-2); y0=r.integers(0,h-500); L=r.integers(200,500); a[y0:y0+L,x]+=r.uniform(.05,.16)*np.sin(np.linspace(0,3.14,L))
    rgba('dust',(255,236,226),np.clip(a,0,1)*.7)
def fog():
    for n,h,s in (('fog-t',765,1),('fog-h',2585,2),('fog-s',465,3),('fog-d',539,4)):
        H=max(h,1024) if h<1024 else h
        q=pn(H,W,4.4,s,1,1.6); p=pn(H,W,4.4,s+20,1,1.6); y,x=grid(H); f=samp(blur(pn(H,W,3.6,s+40,1,1.5),5),y+q*50,x+p*90)[:h]; y=y[:h]/h; x=x[:h]/W
        if n=='fog-t': d=ss(0,.16,y)*np.exp(-((y-.14)/.17)**2)*.6+.55*ss(.45,1,y)*np.exp(-((x-.82)/.3)**2)
        elif n=='fog-h': d=.85*np.exp(-((y-.36)/.10)**2)+.75*np.exp(-((y-.65)/.08)**2)+.3*np.exp(-((x-1)/.22)**2)
        elif n=='fog-d': d=.8*ss(.35,1.05,y)
        else: d=.95*ss(.1,1.1,y)*(1-.45*np.exp(-((x-.42)/.28)**4))
        if n=='fog-h': d*=1-.6*np.exp(-((x-.25)/.13)**4)
        t=np.clip(d*(.42+.2*f),0,.72); jpg(n,ramp(t,FIRE),1.4)
    y,x=grid(763); y1,x1=y/763,x/W; f=samp(blur(pn(1024,W,3.6,71,1,1.5),6),y+pn(1024,W,4.4,72)[:763]*70,x)
    t=.75+.1*f-.42*ss(.45,1.1,y1)*(1-.6*np.exp(-((x1-.5)/.3)**2)); jpg('fog-r',ramp(np.clip(t,.4,.86),FIRE),1.6)
def leak():
    def L(h,s,side,amt):
        y,x=grid(h); X=x/W if side else 1-x/W; H=1024; w1=blur(pn(H,W,4.8,s,.55,1),14)[:h]; w2=blur(pn(H,W,4.8,s+9,.5,1),14)[:h]
        d=X+.035*w1; t=np.exp(-(np.clip(1.03-d,0,9)/(.17+.03*w2))**1.7)*1.0+.13*np.exp(-((d-.76)/.05)**2)*(.7+.3*w2); return np.clip(t*amt,0,1)
    P=[(0,'#070505'),(.3,'#3a0a03'),(.55,'#a82206'),(.78,'#ff3d17'),(1,'#ffa587')]; Q=[(0,'#151213')]+P[1:]
    0 and jpg('leak-t',ramp(L(641,5,1,.95),P),1.5); jpg('leak-d',ramp(L(539,15,0,.8),Q),1.5); jpg('leak-h',ramp(np.concatenate([L(911,25,1,.7),L(763,2,1,0),L(911,31,0,.75)]),P),1.5); jpg('leak-s',ramp(L(465,45,1,.9),Q),1.5)
    jpg('leak-r',ramp(np.clip(.0+L(763,55,1,1.0)+.25*L(763,65,0,1),0,1),[(0,'#ff3d17'),(.5,'#ff5a32'),(1,'#ffc2a8')]),2)
def rim():
    def arc(h,cx,cy,R,s,amt,ang):
        y,x=grid(h); dx,dy=x-cx,y-cy; r=np.hypot(dx,dy)-R; th=np.cos(np.arctan2(dy,dx)-ang); g=np.clip(th,0,1)**1.6
        t=np.where(r>0,np.exp(-r/6)*.75+np.exp(-r/60)*.45+np.exp(-r/210)*.22,np.exp(r/1.6)*.7)*g*amt; return np.clip(t,0,1)
    F=[(0,'#050304'),(.25,'#350a03'),(.6,'#d9300f'),(.8,'#ff4d28'),(1,'#ffd9cb')]
    jpg('rim-t',ramp(arc(765,960,385,372,0,.95,-.2)[:641]*ss(0,150,grid(641)[0]),F),1.2); jpg('rim-s',ramp(arc(465,1440,455,318,0,.9,-2.1),F),1.2)
    jpg('rim-h',ramp(np.concatenate([arc(911,880,500,452,0,.85,-.35),np.zeros((763,W)),arc(911,880,430,452,0,.85,.35)]),F),1.2)
    y,x=grid(763); e=np.hypot(np.clip(np.abs(x-720)-470,0,None),np.clip(np.abs(y-470)-245,0,None)); t=.30+.70*np.exp(-e/95)*ss(120,330,y)+.62*(1-ss(150,330,y)); jpg('rim-r',ramp(np.clip(t,0,1),[(0,'#7a1502'),(.5,'#e02f0b'),(.8,'#ff3d17'),(1,'#ff6d49')]),1.6)
def concrete():
    h,w=1200,1440; b=pn(h,w,2.2,11)*.9+pn(h,w,1.2,12)*.5+pn(h,w,3,13)*1.2
    pits=np.clip(blur(rng(5).standard_normal((h,w)),2.2)*7-1.55,0,1); hg=b*1.3-pits*7; l=light(hg,-1,-1,1)
    base=21+pn(h,w,2.8,14)*3.2+np.clip(l,-3.2,3.2)*4.6; rgb=base[...,None]*np.array([1.03,1,.985]); jpg('conc',rgb,1.0,92); jpg('conc-l',rgb*1.32+2,1.0,92); c=(rgb/rgb.mean()-1)[180:943]; jpg('conc-r',hx('#ff3d17')*(1+.42*c)+np.clip(c,0,1)*60,1.2,94)
    # crack: a walk that forks, drawn as a groove with a lit lip
    def crack(H,Wd,paths,s,wid):
        r=rng(s); m=np.zeros((H,Wd))
        def go(x,y,t,L,wd,dep):
            d=t
            for i in range(int(L)):
                d+=r.normal(0,.34); d=d*.86+t*.14; x+=np.cos(d);y+=np.sin(d); 
                if not(4<=x<Wd-4 and 4<=y<H-4): 
                    if y<0 or y>H+5: return
                    continue
                q=wd*(1-(i/L)**3)*(.7+.5*abs(np.sin(i*.05+dep))); k=int(q)+1; Y,X=np.ogrid[-k:k+1,-k:k+1]; yy,xx=int(y),int(x)
                a=max(0,yy-k);b0=max(0,xx-k); sl=m[a:yy+k+1,b0:xx+k+1]; ker=np.clip(q+.5-np.hypot(X,Y),0,1)[:sl.shape[0],:sl.shape[1]]; np.maximum(sl,ker,out=sl)
                if dep<2 and r.random()<.006: go(x,y,t+r.choice([-1,1])*r.uniform(.5,1.1),r.uniform(40,220),wd*.5,dep+1)
        for x,y,t,L in paths: go(x,y,t,L,wid,0)
        return np.clip(blur(m,.6),0,1)
    for n,H,P,s,wd in (('crk-h',2585,[(1335,0,1.6,1000),(1290,1650,1.6,1100)],4,2.6),('crk-r',763,[(1330,0,1.72,900),(96,763,-1.35,500)],9,3.4),('crk-s',465,[(1330,0,1.8,560)],14,2.6)):
        m=crack(H,W,P,s,wd); sh=np.roll(m,(2,2),(0,1)); lip=np.clip(sh-m,0,1); 
        col=np.where((m>lip*.9)[...,None],np.array([2.,1,1]),np.array([255.,214,200])); rgba(n,col,np.maximum(m*.96,lip*(.30 if n!='crk-r' else .5)))
def paint():
    def chips(h,w,s,edge,mx=1):   # 1 where the paint is gone; edge: field that says where wear gathers
        n=pn(1200,w,1.75,s)[:h]+.55*pn(1200,w,1.0,s+1)[:h]; v=n+edge; return ss(1.75,1.86,v)*mx
    h=763; y,x=grid(h); ed=np.minimum(np.minimum(y,h-y)/60,np.minimum(x,W-x)/150); e=2.3*np.exp(-ed*1.15)
    safe=np.exp(-(((x-730)/560)**4+((y-105)/95)**4)); m=chips(h,W,31,e-.45-2.2*safe)
    r=rng(3); scr=np.zeros((h,W))
    for _ in range(46):
        x0,y0,t,L=r.uniform(0,W),r.uniform(0,h),r.normal(-.35,.3),r.exponential(90)+20
        for i in np.arange(0,L,.5):
            a,b=int(y0+np.sin(t)*i),int(x0+np.cos(t)*i)
            if 0<=a<h and 0<=b<W: scr[a,b]=max(scr[a,b],r.uniform(.15,.5)*(1-abs(2*i/L-1)))
    scr*=1-safe*.9; mott=pn(1200,W,2.4,41)[:h]; fine=pn(1200,W,.9,42)[:h]
    red=hx('#ff3d17')*(1+.035*mott+.03*fine)[...,None]; metal=(24+7*fine+6*mott)[...,None]*np.array([1.15,1,.95])
    m2=blur(m,.5); lip=light(m2,-1,-1,1); o=red*(1-m2[...,None])+metal*m2[...,None]; o=o*(1-.45*scr[...,None])+np.clip(-lip,0,1)[...,None]*np.array([110,80,70])*1.2-np.clip(lip,0,1)[...,None]*120
    jpg('paint-r',o,1.2,94)
    # scuffed black steel for the page and the bands
    h=1200; b=pn(h,W,2.6,51); f=pn(h,W,.8,52); k=chips(h,W,53,-.35*np.ones((h,W)),1); o=(13+2.6*b+1.6*f)[...,None]*np.array([1.08,1,1.01]); o+=np.clip(light(blur(k,.6)),-1,1)[...,None]*16+k[...,None]*np.array([20,9,5]); jpg('steel',o,1,92); jpg('steel-l',o*1.15+9,1,92)
    # wear mask for the lettering: 1 = ink stays
    a=pn(512,1024,1.3,61); m=1-ss(1.55,1.75,a+.5*pn(512,1024,.7,62))*.85; rgba('wear',(0,0,0),m)
    # a painted button and row
    h,w=112,1100; y,x=grid(h,w); ed=np.minimum(np.minimum(y,h-y)/7,np.minimum(x,w-x)/12); m=ss(1.75,1.86,pn(1100,w,1.5,71)[:h]+.4*pn(1100,w,.8,72)[:h]+2.7*np.exp(-ed)-.7); jpg('paint-b',(hx('#ff3d17')*(1+.03*pn(1100,w,2,73)[:h])[...,None])*(1-m[...,None])+20*m[...,None],1,94)
JOBS1=[grains,fog,leak,rim,concrete,paint]
if __name__=='__main__':
    import tx2; J=JOBS1+tx2.JOBS2; 
    if len(sys.argv)>1: J=[j for j in J if j.__name__ in sys.argv[1:]]
    with Pool(8) as p: [r.get() for r in [p.apply_async(j) for j in J]]
