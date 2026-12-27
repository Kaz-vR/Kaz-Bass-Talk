import numpy as np, cv2, json, sys
from multiprocessing import Pool
W,H=1012,696; F=np.float32
Y,X=np.mgrid[0:H,0:W].astype(F); U=X/W; V=Y/H
A=np.array(json.load(open('reese.json')),F)/1e4
def trig(at,reach=1400,L=48):
    s=np.convolve(A[at:at+reach+L],np.ones(L),'valid'); k=np.where((s[:-1]<0)&(s[1:]>=0))[0]; return at+(int(k[0])+1 if len(k) else 0)
def wave(at,n=W,span=1700,lock=True):
    f=trig(at) if lock else at; s=np.interp(np.linspace(0,span,n),np.arange(span+1),A[f:f+span+1]); return (s/np.abs(s).max()).astype(F)

def pick():
    e=np.sqrt(np.convolve(A**2,np.ones(425)/425,'same')); st=np.array(json.load(open('/home/user/Kaz-Bass-Talk/website/assets/scope/stills.json')),F)[2720:5440]/1e4; best=None
    s=np.convolve(st[:1048],np.ones(48),'valid'); k=np.where((s[:-1]<0)&(s[1:]>=0))[0][0]+1; ref=st[k:k+1701]; ref=ref/np.abs(ref).max()   # as close as the sound comes to the still that is on the site now
    for at in range(24000,112000,150):
        if e[at-7000:at+9000].min()<.35*e[at:at+1700].mean(): continue
        q=np.abs(wave(at,1701)-ref).mean()
        if best is None or q<best[0]: best=(q,at)
    return best
q_,AT=pick(); w0=wave(AT)
def poly(xy,lw,closed=False,fill=False,bright=None):
    k=2; m=np.zeros((H*k,W*k),np.uint8); p=np.round(np.asarray(xy)*k*16).astype(np.int32).reshape(-1,1,2)
    if fill: cv2.fillPoly(m,[p],255,cv2.LINE_AA,4)
    else: cv2.polylines(m,[p],closed,255,max(1,round(lw*k)),cv2.LINE_AA,4)
    return cv2.resize(m,(W,H),interpolation=cv2.INTER_AREA).astype(F)/255
def yy(w,amp=.31,mid=.5): return H*mid-w*H*amp
def trace(w,lw,amp=.31,mid=.5): return poly(np.c_[np.arange(len(w))*(W/(len(w)-1)),yy(w,amp,mid)],lw)
def B(m,s,sy=None): return cv2.GaussianBlur(m,(0,0),s,sigmaY=sy or s,borderType=cv2.BORDER_REFLECT)
def glow(m,*sw): return sum(B(m,s)*k for s,k in sw)
RED=[(0,(0,0,0)),(.18,(70,8,3)),(.45,(200,34,12)),(.7,(255,61,23)),(1,(255,120,88)),(1.35,(255,214,202)),(1.7,(255,250,248))]
TEAL=[(0,(0,0,0)),(.25,(2,40,42)),(.6,(12,150,140)),(.9,(70,235,212)),(1.4,(225,255,250))]
VIO=[(0,(0,0,0)),(.3,(38,20,90)),(.7,(120,84,240)),(1.1,(196,176,255)),(1.5,(250,248,255))]
def ramp(v,st=RED):
    x=[s[0] for s in st]; return np.stack([np.interp(v,x,[s[1][c] for s in st]) for c in range(3)],-1).astype(F)
def fbm(seed,sx,sy=None,o=5):
    r=np.random.default_rng(seed); out=np.zeros((H,W),F); a=1;t=0; sy=sy or sx
    for i in range(o):
        gx,gy=max(2,int(W/sx*2**i)+3),max(2,int(H/sy*2**i)+3); out+=a*cv2.resize(r.random((gy,gx)).astype(F),(W,H),interpolation=cv2.INTER_CUBIC); t+=a; a*=.5
    return out/t
def grid(a=.06,b=.16):
    g=np.zeros((H,W),F); h=round(H*.82); y0=(H-h)//2
    for k in range(11): x=round(16+k*(W-32)/10); g[y0:y0+h,x-1:x+1]=np.maximum(g[y0:y0+h,x-1:x+1],b if k==5 else a)
    for k in range(9): y=round(y0+k*h/8); g[y-1:y+1,16:W-16]=np.maximum(g[y-1:y+1,16:W-16],b if k==4 else a)
    return g
BG=np.array((7,5,5),F)
def grain(i,a,seed=1): return i+np.random.default_rng(seed).normal(0,a,(H,W,1)).astype(F)*(.35+np.clip(i.max(-1,keepdims=True)/255,0,1))
def smp(img,mx,my): return cv2.remap(img,mx.astype(F),my.astype(F),cv2.INTER_CUBIC,borderMode=cv2.BORDER_CONSTANT)
def smooth(a,b,x): t=np.clip((x-a)/(b-a),0,1); return t*t*(3-2*t)

def phosphor():
    t=trace(w0,5,.29); old=sum(trace(wave(AT-i*1400),3,.29)*.16*.75**i for i in range(5))
    v=t*1.1+old+glow(t,(5,.7),(16,.75),(60,.9))+grid(.16,.3)*.8+.09*(1-((U-.5)**2+(V-.5)**2)*2.2)
    v*=.86+.14*np.cos(Y*np.pi*2/4)
    cx,cy=U*2-1,V*2-1; r=cx*cx*.6+cy*cy*.5; k=1+.075*r
    i=ramp(v,TEAL); i=smp(i,(cx*k+1)*W/2*1.0,(cy*k+1)*H/2)
    q=np.maximum(np.abs(cx)-.80,0)**2*(W/H)**0+0; d=(np.abs(cx)**5.5+np.abs(cy)**5.5)**(1/5.5); m=1-smooth(.965,.985,d); i*=(m*(1-.55*smooth(.55,1,d)))[...,None]
    i+=((1-m)*(7+9*smooth(1.2,.97,d)))[...,None]*np.array((.8,1,1),F)
    ref=smooth(.0,.5,.62-V-.55*U)*m*smooth(.95,.7,d)*10; return grain(i+ref[...,None]*np.array((.7,1,1),F),4)
def orbit():
    n=9000; f=AT; s=A[f:f+n+400]; s=np.convolve(s,np.ones(9)/9,'same'); m=np.abs(s).max()
    v=np.zeros((H,W),F)
    for c in range(9):
        a=c*1000; xs=s[a:a+1001]/m; ys=s[a+95:a+95+1001]/m; v+=poly(np.c_[W/2+xs*H*.52,H/2-ys*H*.41],2.6)*(.3+.09*c)
    ax=np.zeros((H,W),F); ax[H//2-1:H//2+1]=.5; ax[:,W//2-1:W//2+1]=.5
    for k in range(-40,41):
        L=12 if k%5==0 else 6; x=W//2+k*20; y=H//2+k*20
        if 0<x<W: ax[H//2-L:H//2+L,x-1:x+1]=.5
        if 0<y<H: ax[y-1:y+1,W//2-L:W//2+L]=.5
    da=((X%8<4)|(Y%8<4))
    for k in range(-5,6):
        x=W//2+k*100;y=H//2+k*100
        if 0<x<W and k: ax[:,x-1:x+1]=np.maximum(ax[:,x-1:x+1],.16*(Y[:,:2]%16<8))
        if 0<y<H and k: ax[y-1:y+1]=np.maximum(ax[y-1:y+1],.16*(X[:2]%16<8))
    vv=np.minimum(v,1.3)*1.0+glow(np.minimum(v,1.5),(5,.35),(18,.3),(60,.35)); return grain(ramp(vv)+ax[...,None]*150*(1-np.clip(vv,0,1))[...,None]+BG,4)
def exposure():
    v=np.zeros((H,W),F)
    for i in range(22): v+=trace(np.interp(np.arange(W)/W+.0045*i,np.arange(W)/W,w0*(1-.028*i)+.20*(i/22)*wave(AT-3000)).astype(F),2.4,.33)*(1. if i==0 else .40*(1-i/26))
    v=np.minimum(v,1.5); return grain(ramp(v+glow(v,(4,.35),(14,.28),(50,.4)))+BG+grid(.035,.08)[...,None]*255,5)
def nixie():
    w=w0; r=np.random.default_rng(4); t=trace(w,9,.29); fil=t*(.86+.4*fbm(3,10,10,3)); 
    back=sum(trace(wave(AT-1300*(i+1)),3,.29) for i in range(3))
    v=fil*1.12+glow(t,(5,.6),(18,.7),(70,1.15))+.035
    # hex mesh in front of the wire
    s=23.; a=np.stack([X/s,Y/s/1.7320508],-1); c1=np.round(a); c2=np.floor(a)+.5; m2=np.array((1,3),F)
    d1=a-c1; d2=a-c2; sel=((d1**2*m2).sum(-1)<(d2**2*m2).sum(-1))[...,None]; q=np.where(sel,d1,d2); q=np.stack([np.abs(q[...,0]),np.abs(q[...,1])*1.7320508],-1)
    e=.5-np.maximum(q[...,0],q[...,0]*.5+q[...,1]*.8660254); wire=1-smooth(.05,.15,e)
    halo=glow(t,(26,.9),(80,1.1)); i=ramp(v*(1-.8*wire*(1-np.clip(t*1.4,0,1)*.6)))+ramp(halo*wire*.42+wire*.05)*.95
    i+=(back*.09)[...,None]*np.array((190,150,140),F)
    cx=np.abs(U*2-1); g=1-.75*smooth(.8,1.,cx); i*=g[...,None]
    ref=(np.exp(-((U-.045)/.008)**2)*70+np.exp(-((U-.965)/.004)**2)*46+np.exp(-((U-.075)/.02)**2)*12)*smooth(0,.12,V)*smooth(1,.85,V); return grain(i+ref[...,None]*np.array((1,.72,.66),F)+BG,4)
def lines():
    n=30; out=np.zeros((H,W,3),F)+BG; env=np.exp(-((np.linspace(-1,1,W)))**2*5.5)
    for i in range(n):
        base=H*(.2+.75*i/(n-1)); w=wave(trig(AT)-(n-i)*48,lock=False); amp=H*.125*env*(.35+.65*np.sin(np.pi*(i+3)/(n+4))); y=base-(np.abs(w)*1.05+.02*w)*amp-2*np.sin(np.linspace(0,9,W)+i)
        xy=np.c_[np.arange(W),y]; f=poly(np.r_[xy,[[W,H+9],[0,H+9]]],0,fill=True)[...,None]; out=out*(1-f)+BG*f
        l=poly(xy,2.2); b=np.clip((base-y)/(H*.12),0,1)[None]; c=ramp(np.clip(.52+.95*b,0,1.6)); out=np.maximum(out,(l[...,None])*c); out+=B(l,7)[...,None]*c*.22
    return grain(out,3)
def eclipse():
    th=np.linspace(0,2*np.pi,2400,endpoint=False); f=trig(AT); s=np.interp(th/(2*np.pi)*3400,np.arange(3401),A[f:f+3401]); d=np.linspace(s[0],np.interp(3400,np.arange(3401),A[f:f+3401]),2400); s=s-(d-s[0]); s/=np.abs(s).max()
    R=H*.31+s*H*.052; cx,cy=W/2,H/2; xy=np.c_[cx+R*np.sin(th),cy-R*np.cos(th)]
    disc=poly(xy,0,fill=True); rim=poly(xy,4,True); a=np.arctan2(Y-cy,X-cx); lit=.10+.9*np.clip(.5+.5*np.cos(a+2.45),0,1)**2.2
    e=rim*lit; v=e*1.75+glow(e,(6,1.5),(18,1.5),(48,2.2),(110,3.2))*(1-disc*.93); v=v*(.85+.3*fbm(8,160))
    return grain(ramp(v)+BG,5)
def echo():
    out=np.zeros((H,W),F); r=np.random.default_rng(7); col=cv2.resize(r.random((1,64)).astype(F),(W,1),interpolation=cv2.INTER_CUBIC)[0]; ln=.2+1.0*np.clip(.5*col+.5*(w0*-.5+.5),0,1)**1.5
    n=46; top=.31
    for k in range(n-1,-1,-1):
        t=k/n; sh=k*10.5; sw=1+.0015*k; l=trace(w0,3.2 if k else 15,.2,top); l=np.roll(l,int(sh),0); l[:int(sh)]=0
        out=np.maximum(out,l*(np.clip(1-t/ln,0,1)**1.1)[None]*(.95 if k else 1))
    i=out[...,None]*np.array((244,238,234),F)+B(out,16)[...,None]*36; dirt=(fbm(2,5,5,2)>.73)*fbm(5,140); return grain(i+16+dirt[...,None]*22,8)
def static():
    r=np.random.default_rng(12); w=np.abs(w0); e=cv2.GaussianBlur(np.maximum(w,cv2.dilate(w[None],np.ones((1,9)))[0])[None],(0,0),2)[0]
    out=np.zeros((H,W,3),F)
    c=np.repeat(r.normal(0,1,W//4+1),4)[:W]; blk=np.repeat(r.normal(0,1,W//44+1),44)[:W]
    for ch,off in ((0,-7),(1,0),(2,8)):
        ee=np.roll(e,off); hi=(.02+ee*.36+.012*c+.02*blk*(ee>.4))*H; lo=(.02+np.roll(ee,5)*.33+.012*np.roll(c,9))*H; d=np.where(Y<H/2,(H/2-Y)/np.maximum(hi,2),(Y-H/2)/np.maximum(lo,2)); out[...,ch]=smooth(1.08,.86,d)
    core=out.min(-1); tail=np.zeros((H,W),F)
    for _ in range(170):
        x=int(r.integers(0,W//4)*4); y=int(r.integers(0,H//3)*3); h=int(r.integers(6,80)); 
        if abs(y-H/2)<H*.47: tail[y:y+3+h//14,x:x+4+int(r.integers(0,5))*8]=r.random()*.8
    col=out*np.array((255,250,255),F); red=np.array((255,61,23),F); fr=np.clip(out[...,0]-core,0,1)[...,None]*red+np.clip(out[...,2]-core,0,1)[...,None]*np.array((60,70,255),F)
    i=core[...,None]*np.array((250,247,250),F)*(.62+.2*(X%4<2))[...,None]+fr*1.2+tail[...,None]*np.where((X.astype(int)//32)%3==0,1.,.25)[...,None]*red
    v=B(core,30)*.55+B(core,90)*.5; i+=ramp(v*.7)*(1-core)[...,None]; i*=(.88+.12*(Y%4<2))[...,None]; return grain(i+BG,5)
def thermal():
    t=trace(w0,10,.29); n=fbm(5,120)-.5; v=glow(t,(9,6.),(24,5),(60,5.5),(130,6)); v=v/np.percentile(v,99.7); v=v**.8+n*.13; v+=.10
    st=[(0,(10,4,26)),(.16,(28,10,84)),(.34,(98,18,140)),(.52,(196,24,104)),(.68,(255,52,32)),(.84,(255,112,74)),(1,(255,232,224)),(1.2,(255,255,255))]
    q=np.round(v*26)/26; v=v*.55+q*.45; i=ramp(v,st); b=cv2.resize(cv2.resize(i,(W//4,H//4),interpolation=cv2.INTER_AREA),(W,H),interpolation=cv2.INTER_CUBIC); i=b*.8+i*.2
    k=int(np.argmax(w0)); x,y=k,int(yy(w0,.29)[k]); 
    for a,bb,c,d in ((x-26,x-9,y-1,y+1),(x+9,x+26,y-1,y+1),(x-1,x+1,y-26,y-9),(x-1,x+1,y+9,y+26)): i[max(0,c):d,a:bb]=255
    return grain(i,5)
def liquid():
    t0=trace(w0,3,.27); d=cv2.distanceTransform((t0<.4).astype(np.uint8),cv2.DIST_L2,5); r=np.random.default_rng(21)
    n=(fbm(17,150,150,3)-.5)*78+(fbm(23,60,60,2)-.5)*44; f=np.where(d<25,1.,np.cos((d+n*smooth(16,70,d))/52*2*np.pi)+.05); f=B(f.astype(F),5); m=smooth(-.10,.12,f)
    hole=np.zeros((H,W),F)
    for _ in range(520):
        x,yv=int(r.integers(4,W-4)),int(r.integers(4,H-4))
        if f[yv,x]>.55 and d[yv,x]>14: cv2.circle(hole,(x,yv),int(r.uniform(2,5)),1.,-1,cv2.LINE_AA)
    m*=1-B(hole,.8); near=np.exp(-d/190)
    h=np.zeros_like(m)
    for s in (2,4,8,13): h+=np.minimum(B(m,s),1)*m
    h=B(h,2.2); gx=cv2.Sobel(h,cv2.CV_32F,1,0,ksize=3)*.9; gy=cv2.Sobel(h,cv2.CV_32F,0,1,ksize=3)*.9; nz=1/np.sqrt(gx**2+gy**2+1); nx,ny=-gx*nz,-gy*nz
    L=np.array((-.45,-.68,.58)); L/=np.linalg.norm(L); hv=L+(0,0,1); hv/=np.linalg.norm(hv); sp=np.clip(nx*hv[0]+ny*hv[1]+nz*hv[2],0,1)**60; df=np.clip(nx*L[0]+ny*L[1]+nz*L[2],0,1); rim=np.clip(.55*nx+.6*ny,0,1)
    c=np.array((235,34,16),F)*(.38+.85*df)[...,None]; i=c*(m*(.16+.84*near))[...,None]+(sp*smooth(.3,.8,m)*(60+240*near))[...,None]; edge=B(m,3)*(1-m)
    i+=(edge*22)[...,None]*np.array((1,.5,.45),F); i*=(1-.5*rim*m)[...,None]; return grain(i+BG*(1-m)[...,None],3)
def burnt():
    e=yy(w0,.27,.5); n=(fbm(3,60)-.5)*30+(fbm(9,9,9,3)-.5)*20; f=poly(np.r_[np.c_[np.arange(W),e],[[W,H+99],[0,H+99]]],0,fill=True)
    d=cv2.distanceTransform((f>.5).astype(np.uint8),cv2.DIST_L2,5)-cv2.distanceTransform((f<=.5).astype(np.uint8),cv2.DIST_L2,5)+n
    st=[(-60,(7,5,5)),(-26,(20,6,4)),(-10,(72,10,4)),(0,(190,28,9)),(10,(255,61,23)),(26,(255,112,80)),(52,(255,196,178)),(95,(255,236,228))]
    i=ramp(d,st); i*=(1-.10*fbm(14,300)*smooth(20,90,d))[...,None]; sp=np.random.default_rng(3); ho=np.zeros((H,W),F)
    for _ in range(46):
        x=int(sp.integers(0,W)); y=int(e[x]+sp.exponential(38)+16); rad=sp.uniform(2,9); cv2.circle(ho,(x,y),int(rad),1.,-1,cv2.LINE_AA)
    a=B(ho,2.4); i=i*(1-a[...,None])+ramp(.55-.5*B(ho,1.5))*a[...,None]
    em=np.zeros((H,W),F)
    for _ in range(80):
        x=int(sp.integers(0,W)); y=int(e[x]-sp.exponential(46)-10); cv2.circle(em,(x*8,y*8),int(sp.uniform(5,16)),1.,-1,cv2.LINE_AA,3)
    return grain(i+ramp(em*.9+glow(em,(5,.9))),6)
def halftone():
    f=poly(np.r_[np.c_[np.arange(W),yy(w0,.3)],[[W,H],[0,H]]],0,fill=True); y=yy(w0,.3)[None]; tone=np.where(Y>y,.92-.95*(Y-y)/(H*.62),0.03+.10*V); tone=np.clip(tone,0,1)
    a=np.deg2rad(28); s=11.5; p,q=(X*np.cos(a)+Y*np.sin(a))/s,(-X*np.sin(a)+Y*np.cos(a))/s
    def nearest(t): return t
    px,py=(np.round(p)*np.cos(a)-np.round(q)*np.sin(a))*s,(np.round(p)*np.sin(a)+np.round(q)*np.cos(a))*s; T=smp(tone.astype(F),np.clip(px,0,W-1),np.clip(py,0,H-1)); d=np.hypot(p-np.round(p),q-np.round(q)); ink=smooth(.06,-.06,d-T*.74)
    l=trace(w0,13,.3); ink=np.maximum(ink,l); wear=smooth(.60,.70,fbm(6,14,14,4)); ink*=1-.55*wear
    paper=np.array((255,61,23),F)*(1-.05*fbm(2,200))[...,None]; return grain(paper*(1-ink[...,None])+np.array((20,3,0),F)*ink[...,None],6)
def blinds():
    n=15; p=(V*n+.15*U)%1; k=np.floor(V*n+.15*U); slat=smooth(.0,.10,p)*smooth(.86,.70,p); shade=.55+.6*(1-p)
    sil=B(poly(np.r_[np.c_[np.arange(W),yy(w0,.27,.52)],[[W,H],[0,H]]],0,fill=True),3.2)
    l=1.08*np.exp(-(((U-.62)/.55)**2+((V-.45)/.62)**2))+.10; light=l*slat*shade*(1-sil*.965); e=np.abs(cv2.Sobel(sil,cv2.CV_32F,0,1))*slat*l
    v=light+B(light,22)*.42+B(e,3)*.55; cord=np.exp(-((X-W*.2)/2.4)**2)+np.exp(-((X-W*.8)/2.4)**2); v*=1-.8*cord; return grain(ramp(v*.94)+BG,6)
def skyline():
    sky=smooth(1.05,.0,np.abs(V-.72)*1.25)*.62*(.8+.5*fbm(4,260,120)); out=ramp(sky+.10)
    r=np.random.default_rng(5)
    for lay,(at,amp,bw,base,dk,fog) in enumerate(((AT-6000,.40,17,.80,.42,.62),(AT-2500,.46,25,.92,.66,.38),(AT,.60,37,1.06,.97,.0))):
        w=np.abs(wave(at)); m=np.zeros((H,W),F); lights=np.zeros((H,W),F); x=-6
        while x<W:
            b=int(bw*r.uniform(.7,1.35)); hgt=w[max(0,x):min(W,max(1,x+b))].max() if x+b>0 else 0; t=int(H*(base-.08-amp*(.12+.88*hgt))); m[max(0,t):,max(0,x):max(0,x+b-3)]=1
            if hgt>.62 and r.random()<.3: m[max(0,t-int(26*r.random()+14)):t,max(0,x+b//2-1):x+b//2+1]=1
            if lay:
                for wy in range(t+12,H,14):
                    for wx in range(max(0,x)+5,min(W,x+b-7),8):
                        if r.random()<.03*lay: lights[wy:wy+4,wx:wx+3]=1
            x+=b
        fogc=ramp(np.full((H,W),.10,F)+fog*smooth(.25,1.0,V)*.62*(.75+.6*fbm(20+lay,200,90))); a=(m*dk)[...,None]*1. ; out=out*(1-m[...,None])+(fogc if fog else ramp(np.full((H,W),.035,F)+.10*smooth(.55,1.05,V)))*m[...,None]
        out+=ramp(lights*.95+glow(lights,(4,.7)))*.75
    out+=ramp(.20*smooth(.7,1,V)*fbm(33,240,60)); return grain(out,6)
def crack():
    c=cv2.imread('../skin/tx/conc.jpg')[:,:,::-1].astype(F); c=cv2.resize(c[:min(c.shape[0],c.shape[1]*H//W)],(W,H)) if 0 else c[100:100+H,60:60+W]; r=np.random.default_rng(9)
    j=np.convolve(r.normal(0,1,W+40),np.ones(5)/5,'same')[:W]*4+cv2.resize(r.normal(0,1,(1,60)).astype(F),(W,1),interpolation=cv2.INTER_LINEAR)[0]*5
    y=yy(w0,.29)+j; m=np.zeros((H,W),F); wd=2.2+6.5*np.clip(cv2.resize(r.random((1,50)).astype(F),(W,1))[0],0,1)*(1.05-.45*np.abs(w0))
    m=poly(np.r_[np.c_[np.arange(W),y-wd],np.c_[np.arange(W),y+wd+np.abs(np.roll(j,7))*.45][::-1]],0,fill=True)
    m=np.maximum(m,poly(np.c_[np.arange(W),y],4))
    for k in list(np.where((np.r_[0,np.diff(np.sign(np.diff(w0)))]!=0))[0])[::2]:
        x0,y0=float(k),float(y[k]); d=-1 if w0[k]>0 else 1; pts=[(x0,y0)]; a=r.uniform(-.7,.7)
        for s in range(int(r.integers(5,13))): a+=r.normal(0,.45); a*=.9; pts.append((pts[-1][0]+np.sin(a)*13,pts[-1][1]+d*np.cos(a)*13))
        for s in range(len(pts)-1): m=np.maximum(m,poly(pts[s:s+2],max(.8,3.6*(1-s/len(pts)))))
    up=np.roll(m,-3,0); lo=np.roll(m,3,0); i=c*1.25; i*=(1-.55*np.clip(B(m,5)*1.5,0,1))[...,None]; i+=(np.clip(lo-m,0,1)*70)[...,None]
    li=glow(m,(10,.9),(34,1.15),(100,1.6)); i=i*(1+0*li[...,None])+ramp(np.clip(li,0,1.0)*.85)*(.25+c/c.mean()*.62); hot=np.clip(m*(.72+.95*fbm(2,40,40,3)),0,1.55); i=i*(1-m[...,None])+ramp(hot+m*.25)*m[...,None]; return grain(i,4)
def matrix():
    p=11.5; nx,ny=W/p,H/p; gx,gy=np.floor(X/p),np.floor(Y/p); cxs=(gx+.5)*p; cys=(gy+.5)*p
    t=trace(w0,15,.3); old=sum(trace(wave(AT-1500*(i+1)),9,.3)*.32*.72**i for i in range(4)); v=np.maximum(t,old)+glow(t,(16,.35)); T=smp(cv2.blur(v,(12,12)),np.clip(cxs,0,W-1),np.clip(cys,0,H-1))
    T=np.floor(T*7+.5)/7; fx,fy=(X/p)%1-.5,(Y/p)%1-.5; d=np.maximum(np.abs(fx),np.abs(fy)); cell=smooth(.42,.34,(np.abs(fx)**4+np.abs(fy)**4)**.25); lit=T*cell
    i=ramp(lit*1.25)+(cell*(1-np.clip(T*2,0,1))*20)[...,None]*np.array((1,.72,.68),F)+ramp(glow(lit,(8,.35),(36,.4)))*.75; return grain(i+BG,3)
def ribbed():
    t=trace(w0,17,.31); src=glow(t,(7,1.2),(24,1.1),(70,1.5)); n=22; p=U*n; u=p%1-.5; c=(np.floor(p)+.5)/n; sx=(c+np.sin(u*2.6)*.098)*W; i=smp(src,np.clip(sx,1,W-2),Y+np.abs(u)*20); b=B(i,1.2,9)
    sh=.62+.55*np.cos(u*2.7)**1.3; v=b*sh; spec=np.exp(-((u+.33)/.035)**2)*(.05+.34*B(b,24)); dark=1-.62*np.exp(-((np.abs(u)-.5)/.035)**2); return grain(ramp(v*.66*dark+spec)+BG+4*sh[...,None],8)
def trails():
    v=np.zeros((H,W),F); n=150; r=np.random.default_rng(6); hd=np.zeros((H,W),F)
    for j in range(n):
        k=int((j+.5)/n*W); x,y=k,H*.36-w0[k]*H*.22; t=np.linspace(0,1,40); q=.35+.65*r.random()
        L=H*(.62+.35*r.random()); px=x-(t**2.1)*W*.42*(1.05-.35*x/W); py=y+t*L*1.1
        for a in range(0,36,4): v+=poly(np.c_[px,py][a:a+5],1.7)*q*(1-a/38)**1.4*.62
    h=trace(w0,4.2,.22,.36); v=v+h*1.2+glow(h,(5,.7),(20,.5)); return grain(ramp(np.minimum(v,1.7)+glow(np.minimum(v,1.3),(9,.22),(50,.32)))+BG,5)
def dust():
    r=np.random.default_rng(11); n=210000; k=r.integers(0,W,n); s=np.where(r.random(n)<.45,2.2,np.where(r.random(n)<.6,13,42))*(.35+1.1*np.abs(w0[k])); dr=r.exponential(1,n)*s; y=yy(w0,.29)[k]+r.normal(0,1,n)*s*.55-dr*.6*np.sign(w0[k]); x=k+r.normal(0,1,n)*s*.7+dr*.7
    m=np.zeros((H,W),F); ok=(x>1)&(x<W-1)&(y>1)&(y<H-1); np.add.at(m,(y[ok].astype(int),x[ok].astype(int)),r.uniform(.25,1,ok.sum())); m=np.minimum(m,2.4); big=np.zeros((H,W),F)
    for _ in range(260):
        k1=r.integers(0,W); y1=yy(w0,.29)[k1]+r.normal(0,60)*abs(w0[k1]); cv2.circle(big,(int(k1*8+r.normal(0,300)),int(y1*8)),int(r.uniform(5,17)),1.,-1,cv2.LINE_AA,3)
    v=B(m,.65)*.72+glow(m,(5,.32),(26,.3),(80,.32))+big*.6+B(big,4)*.5; return grain(ramp(v)+BG,4)
def beam():
    y=yy(w0,.17,.70); ax,ay=W*.70,-H*.22; e=H*1.02; t=trace(w0,3.6,.17,.70); fog=fbm(8,300,190,6); fog=np.clip((fog-.34)*2.6,0,1.25)
    # each pixel looks along its ray from the lamp to the wave: lit until the ray meets it
    v=np.zeros((H,W),F); s=np.linspace(0,1,260)[:,None]; xs=np.arange(0,W,.5); ys=np.interp(xs,np.arange(W),y); f=.55+.45*cv2.resize(np.random.default_rng(3).random((1,170)).astype(F),(len(xs),1),interpolation=cv2.INTER_CUBIC)[0]
    Px=ax+(xs-ax)*s; Py=ay+(ys-ay)*s; acc=np.zeros((H,W),F); ok=(Px>=0)&(Px<W-1)&(Py>=0)&(Py<H-1); val=np.broadcast_to(f/(.18+s),Px.shape)
    np.add.at(acc,(Py[ok].astype(int),Px[ok].astype(int)),val[ok]*np.broadcast_to(s,Px.shape)[ok]); acc=B(acc,3.2); acc/=np.percentile(acc,99); acc=np.clip(acc,0,1.2)
    v=acc*(.16+.72*fog)+t*1.45+glow(t,(5,.7),(20,.75),(70,1.2))+.05*fog; return grain(ramp(v)+BG,6)
L=[('Phosphor tube',phosphor),('Orbit',orbit),('Long exposure',exposure),('Nixie wire',nixie),('Signal lines',lines),('Eclipse',eclipse),('Echo',echo),('Static',static),('Thermal',thermal),('Red liquid',liquid),('Burnt film',burnt),('Halftone',halftone),('Blinds',blinds),('Red city',skyline),('Glowing crack',crack),('LED wall',matrix),('Ribbed glass',ribbed),('Light trails',trails),('Sparks',dust),('Laser in smoke',beam)]
def go(k): cv2.imwrite(f'tx{k+1}.png',np.clip(L[k][1](),0,255).astype(np.uint8)[:,:,::-1]); return k+1
if __name__=='__main__':
    print('at',AT,'diff',q_)
    ks=[int(a)-1 for a in sys.argv[1:]] or range(20)
    with Pool(4) as p: print(*p.imap_unordered(go,ks))
    o=np.zeros((4*356,5*516,3),np.uint8)
    for k in range(20):
        i=cv2.imread(f'tx{k+1}.png'); 
        if i is not None: y,x=k//5*356,k%5*516; o[y:y+348,x:x+506]=cv2.resize(i,(506,348),interpolation=cv2.INTER_AREA)
    cv2.imwrite('../z.png',o)
