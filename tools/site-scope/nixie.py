import looks as K, numpy as np, cv2, json
from multiprocessing import Pool
W,H,F=K.W,K.H,K.F; X,Y,U,V=K.X,K.Y,K.U,K.V; w0=K.w0; B,glow,ramp,sm,grain,trace,poly=K.B,K.glow,K.ramp,K.smooth,K.grain,K.trace,K.poly
WARM=np.array((1,.74,.68),F)
def mesh(s,a,b):
    p=np.stack([X/s,Y/s/1.7320508],-1); d1=p-np.round(p); d2=p-(np.floor(p)+.5); m=np.array((1,3),F); q=np.abs(np.where(((d1**2*m).sum(-1)<(d2**2*m).sum(-1))[...,None],d1,d2))*np.array((1,1.7320508),F)
    e=.5-np.maximum(q[...,0],q[...,0]*.5+q[...,1]*.8660254); return 1-sm(a,b,e),e
def wire(t,m=0,tex=None,k=1.):
    tex=.86+.4*K.fbm(3,10,10,3) if tex is None else tex; v=t*tex*1.12+glow(t,(5,.6*k),(18,.7*k),(70,1.15*k))+.03; return v
def reflect(xs): return sum(np.exp(-((U-x)/s)**2)*a for x,s,a in xs)*sm(0,.12,V)*sm(1,.85,V)
def coil():
    x=np.linspace(-6,W+6,60000); y=np.interp(x,np.arange(W),K.yy(w0,.29)); dx=np.gradient(x); dy=np.gradient(y); L=np.cumsum(np.hypot(dx,dy)); q=np.hypot(dx,dy); nx,ny=-dy/q,dx/q; nx,ny=[np.convolve(np.pad(v,400,'edge'),np.ones(801)/801,'valid') for v in (nx,ny)]
    ph=L/10.5*2*np.pi; r=9.5; xs=x+nx*np.sin(ph)*r+(dx/q)*np.cos(ph)*3; ys=y+ny*np.sin(ph)*r+(dy/q)*np.cos(ph)*3
    fr=np.cos(ph)>0; t=poly(np.c_[xs,ys],2.3); front=np.zeros((H,W),F); idx=np.where(np.diff(fr.astype(int))!=0)[0]
    p=np.zeros((H*2,W*2),np.uint8); P=np.round(np.c_[xs,ys]*32).astype(np.int32)
    for a,b in zip(idx[:-1],idx[1:]):
        if fr[(a+b)//2]: cv2.polylines(p,[np.ascontiguousarray(P[a:b+1:3]).reshape(-1,1,2)],False,255,6,cv2.LINE_AA,4)
    front=cv2.resize(p,(W,H),interpolation=cv2.INTER_AREA).astype(F)/255; body=trace(w0,20,.29)
    v=t*.62+front*1.05+body*.16+glow(body,(7,.34),(24,.5),(80,.75))+.028; i=ramp(v)*(1-.7*sm(.8,1,np.abs(U*2-1)))[...,None]
    return grain(i+reflect(((.045,.008,60),(.965,.004,40)))[...,None]*WARM+K.BG,4)
def honey():
    t=trace(w0,15,.30); m,e=mesh(74.,.045,.075); g=glow(t,(10,.9),(34,1.1),(100,1.5)); lit=t*1.35+g*.75+.03
    i=ramp(lit)*(1-m)[...,None]; gx=cv2.Sobel(m,cv2.CV_32F,1,0); gy=cv2.Sobel(m,cv2.CV_32F,0,1); G=B(g,14); dx,dy=cv2.Sobel(G,cv2.CV_32F,1,0),cv2.Sobel(G,cv2.CV_32F,0,1); n=np.hypot(dx,dy)+1e-4
    rim=np.clip(-(gx*dx+gy*dy)/n,0,None); top=np.clip(gy,0,None)*m; metal=m[...,None]*(np.array((24,20,20),F)*(1.25-.7*V)[...,None])
    i=i+metal+ramp(np.clip(rim*.22,0,1.1)*np.clip(G*1.1,0,1))+(np.clip(gy,0,1)*9)[...,None]; return grain(i+ramp(B(t,40)*.35)*m[...,None]*.6,4)
def six():
    st=np.array(json.load(open('/home/user/Kaz-Bass-Talk/website/assets/scope/stills.json')),F).reshape(6,2720)/1e4; i=np.zeros((H,W,3),F)+K.BG; t=trace(w0,8,.29); gl=glow(t,(16,.5),(60,1.1)); i+=ramp(gl*.75+.03)
    for d,k in enumerate((0,3,2,5,4)):
        w=np.interp(np.linspace(300,2000,W),np.arange(2720),st[k]).astype(F); w/=np.abs(w).max(); off=(d-2)*.012; y=.5+off
        c=trace(w,6.5,.31,y); hi=trace(w,2.2,.31,y-.0035); sh=B(np.roll(c,6,0),4); near=np.clip(B(gl,6),0,1)
        i*=(1-.5*sh)[...,None]; i=i*(1-c[...,None])+c[...,None]*(np.array((62,50,47),F)*(.7+.14*d)+near[...,None]*np.array((92,20,9),F)); i+=(hi*(.8+near))[...,None]*np.array((100,74,68),F)
    v=t*(.9+.36*K.fbm(3,10,10,3))*1.1+glow(t,(5,.55),(18,.45)); i=i*(1-t[...,None])+ramp(v); i*=(1-.7*sm(.8,1,np.abs(U*2-1)))[...,None]
    return grain(i+reflect(((.045,.008,60),(.965,.004,40)))[...,None]*WARM,4)
def tubes():
    n=7; pw=W/n; out=np.zeros((H,W,3),F)+K.BG; t=trace(w0,9,.27); m,_=mesh(17.,.05,.17); full=ramp((wire(t))*(1-.62*m*(1-t)))+ramp(m*.05)
    for k in range(n):
        cx=(k+.5)*pw; rw=pw*.455; top,bot=H*.075,H*.90; dx=(X-cx)/rw; r=rw*.92; yt=np.where(Y<top+r,(top+r-Y)/r,0); d=np.maximum(np.abs(dx),np.hypot(dx,yt)); ins=sm(1.0,.975,d)*(Y<bot); 
        # the glass bends what is behind it towards the edges
        sx=cx+np.sign(dx)*np.abs(dx)**1.0*rw*(1+.22*np.clip(np.abs(dx),0,1)**3)*1.09; b=cv2.remap(full,sx.astype(F),Y,cv2.INTER_LINEAR)
        sh=1-.55*sm(.62,1,d); g=b*sh[...,None]+(np.exp(-((dx+.70)/.045)**2)*64*sm(top/H,.25,V)*sm(.88,.7,V)+np.exp(-((dx-.80)/.03)**2)*34*sm(.1,.3,V)*sm(.88,.6,V)+sm(.93,.985,d)*30+np.exp(-(((X-cx+rw*.3)/(rw*.24))**2+((Y-top-r*.42)/(r*.10))**2))*66)[...,None]*WARM
        out=out*(1-ins[...,None])+g*ins[...,None]
        cap=sm(1.02,.99,np.abs(dx))*((Y>=bot)&(Y<bot+H*.062)); c=(26+44*np.exp(-((dx+.5)/.22)**2)+20*np.exp(-((dx-.65)/.12)**2))*(1-.35*((Y//7)%2)); out=out*(1-cap[...,None])+(c*cap)[...,None]*WARM
    gl=B(t,60); return grain(out+ramp(gl*.55)*.35,4)
def bulb():
    cy=H*.47; rx,ry=W*.47,H*.385; n=3.1; d=(np.abs((X-W/2)/rx)**n+np.abs((Y-cy)/ry)**n)**(1/n); ins=sm(1.0,.99,d); w=w0*np.sin(np.linspace(0,np.pi,W))**.35; xs=np.linspace(W*.115,W*.885,W); yv=cy-w*H*.265
    t=poly(np.c_[xs,yv],7.5); post=np.maximum(poly([(W*.115,cy+ry*.93),(W*.115,yv[0])],6),poly([(W*.885,cy+ry*.93),(W*.885,yv[-1])],6)); 
    for k in range(1,5): post=np.maximum(post,poly([(W*(.115+.154*k),cy+ry*1.02),(W*(.115+.154*k),yv[int(W*.2*k)])],2.2)*.55)
    gl=glow(t,(22,.8),(75,1.35)); v=t*(.9+.36*K.fbm(3,10,10,3))*1.12+glow(t,(5,.6),(18,.55)); i=ramp(gl*.62+.035)*ins[...,None]+K.BG
    i=i*(1-(post*ins)[...,None])+(post*ins)[...,None]*(np.array((58,46,44),F)+np.clip(B(gl,3),0,1)[...,None]*np.array((130,40,24),F)); i=i*(1-t[...,None])+ramp(v)*ins[...,None]
    i*=(1-.35*sm(.8,1,d)*ins)[...,None]; edge=np.exp(-((d-.985)/.012)**2); i+=(edge*(46+110*np.clip(.5-(Y-cy)/ry*.6,0,1)))[...,None]*WARM
    hl=np.exp(-((d-.86)/.022)**2)*sm(.15,-.5,(Y-cy)/ry)*sm(.95,.4,np.abs((X-W*.36)/(W*.3))); i+=(hl*165+ins*7*sm(.6,-1,(Y-cy)/ry)+ins*sm(.72,1,d)*16)[...,None]*WARM; i+=(np.exp(-((d-.9)/.012)**2)*sm(.5,.9,(Y-cy)/ry)*sm(1,.4,np.abs((X-W*.68)/(W*.16)))*50)[...,None]*WARM
    yb=int(cy+ry*1.03); ref=cv2.flip(i[2*yb-H:yb],0); k=np.linspace(1,0,H-yb)[:,None,None]; ref=cv2.GaussianBlur(ref,(0,0),7,sigmaY=5); i[yb:]=np.array((9,6,6),F)+ref*.95*k**1.2; base=np.exp(-((Y-yb)/3.)**2)*sm(.5,.36,np.abs(U-.5)); return grain(i*(1-base[...,None]*.7),4)
def heat():
    h=np.abs(np.gradient(w0)); lv=.5*np.abs(w0)+.5*np.convolve(np.pad(1-h/h.max(),30,'edge'),np.ones(61)/61,'valid')*np.abs(w0)**.6; lv=np.clip(cv2.GaussianBlur(lv[None].astype(F),(0,0),9)[0]*1.35,.16,1.35); T=np.broadcast_to(lv[None],(H,W))
    t=trace(w0,13,.29); core=trace(w0,5,.29); gas=t*T; smoke=.55+.9*K.fbm(12,150,110,5); v=core*(.30+T*1.1)+t*T*.55+(glow(gas,(8,.55),(26,.9),(80,1.9))+B(gas,34,60)*.8)*smoke+.02
    return grain(ramp(v)*(1-.6*sm(.82,1,np.abs(U*2-1)))[...,None]+reflect(((.045,.008,60),(.965,.004,40)))[...,None]*WARM+K.BG,4)
L=[('Coiled wire',coil),('Big honeycomb',honey),('Six wires',six),('Row of tubes',tubes),('One glass bulb',bulb),('Heat',heat)]
def go(k): cv2.imwrite(f'nix/t{k+1}.png',np.clip(L[k][1](),0,255).astype(np.uint8)[:,:,::-1])
if __name__=='__main__':
    with Pool(4) as p: p.map(go,range(6),chunksize=1)
    cv2.imwrite('../z.png',np.vstack([np.hstack([cv2.resize(cv2.imread(f'nix/t{k}.png'),(800,550),interpolation=cv2.INTER_AREA) for k in r]) for r in ((1,2,3),(4,5,6))]))
