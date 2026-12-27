from tx import *
CUT=[('t',0,641,'#070505'),('d',641,539,'#151213'),('h',1180,2585,'#070505'),('s',3765,465,'#151213')]; TH=4230
def slab(k,t,mid,g=1.4,cut=CUT):      # one light, running down the whole page, cut where the bands are
    yy=grid(TH)[0]; t=t*ss(0,360,yy)*(1-.9*ss(TH-190,TH,yy))
    for n,y,h,base in cut: jpg(f'{k}-{n}',ramp(np.clip(t[y:y+h],0,1),[(0,base)]+mid),g)
def tall(beta,s,ay=1,ax=1,sg=0): z=pn(TH+90,W,beta,s,ay,ax)[:TH]; return blur(z,sg) if sg else z
def blinds():
    y,x=grid(TH); per=58; u=((y-x*.26)/per)%1; soft=.10+.14*ss(1440,1040,x); b=ss(0,soft,u)*(1-ss(.52,.52+soft,u))
    amp=.62+.38*np.clip(tall(4.6,4,.4,1,20),-1.2,1.2); fall=ss(1120,1470,x)**1.5; t=(.60*b+.07)*fall*amp+.05*ss(900,1440,x); slab('bl',t,[(.3,'#6e1605'),(.6,'#ee3a14'),(1,'#ff8f66')])
    y,x=grid(763); u=((y-x*.26)/74)%1; b=ss(0,.22,u)*(1-ss(.52,.74,u)); k=ss(1100,1480,x)*.8+.2*ss(300,763,y)*ss(300,1300,x); jpg('bl-r',ramp(.5*(1-b)*k,[(0,'#ff3d17'),(.55,'#b32205'),(1,'#5a0f02')]),1.6)
def leaks():
    y,x=grid(TH); w1=tall(5,3,.35,1,22); w2=tall(4.8,13,.3,1,22); d=x/W+.05*w1; k=np.clip(.62+.42*w2,.1,1.05)
    t=(np.exp(-(np.clip(1.05-d,0,9)/.17)**1.7)+.10*np.exp(-((d-.80)/.045)**2))*k; slab('leak',t*.92,[(.3,'#3a0a03'),(.55,'#a82206'),(.78,'#ff3d17'),(1,'#ffa587')],1.5)
def reed():
    def field(h,s): 
        H=1024; y,x=grid(H); f=samp(pn(H,W,3.8,s,1.3,1.6),y,x+pn(H,W,3.6,s+1)*60); return f
    def glass(h,s,per,am,sh,cols,n):
        f=field(h,s); y,x=grid(h); u=(x/per)%1; xs=x+(u-.5)*am; t=samp(f,y,xs); sheen=np.cos((u-.32)*6.283)*sh+np.exp(-((u-.06)/.05)**2)*sh*1.4-np.exp(-((u-.97)/.04)**2)*sh*1.8; jpg(n,ramp(np.clip(.36+.24*t+sheen,0,1),cols),1.3)
    y,x=grid(TH); u=(x/24)%1; xs=x+(u-.5)*200; f=samp(tall(4.6,8,.5,1.2,16),y,xs); fall=ss(1080,1440,xs); sheen=(np.cos((u-.32)*6.283)*.07+np.exp(-((u-.06)/.05)**2)*.10-np.exp(-((u-.97)/.04)**2)*.10)*ss(980,1300,x)
    slab('reed',np.clip((.50+.32*f)*fall+sheen*(.35+np.clip(f,0,1.4)*fall),0,1),[(.3,'#4a0f04'),(.65,'#f03812'),(1,'#ff8a61')],1.3)
    glass(763,52,24,190,.05,[(0,'#dd2d0a'),(.35,'#f53912'),(.6,'#ff3d17'),(.85,'#ff6b45'),(1,'#ff9f82')],'reed-r')
def cold():
    y,x=grid(TH); f=blur(samp(tall(3.8,8,.9,1),y+tall(4.6,18,1,1)*70,x),6); w=tall(4.8,28,.3,1,20); t=(.60*np.exp(-((x/W-1.02)/.30)**2)*np.clip(.75+.5*w,.15,1.3)+.12*np.exp(-((x/W)/.3)**2)*np.clip(.6-.5*w,0,1))*(.85+.22*f)+.02
    slab('cold',.62*(1-np.exp(-t/.62)),[(.4,'#0d3a37'),(.7,'#1f7a70'),(1,'#7fd6c6')],1.5,[(n,a,h,'#040707' if b=='#070505' else '#0d1514') for n,a,h,b in CUT])
def burn():
    h=763; H=1100; y,x=grid(h); n=pn(H,W,2.3,7)[:h]*15+pn(H,W,1.3,8)[:h]*4+pn(H,W,3.4,9)[:h]*16
    d=np.minimum(y-20,h-20-y)+n-6+16*np.exp(-(((x-300)/110)**4+((y-40)/34)**4))                              # distance from the burnt edge
    r=rng(12); bub=np.zeros((h,W))
    for _ in range(170):
        cx=r.uniform(0,W); top=r.random()<.5; cy=(r.exponential(26)+8) if top else h-(r.exponential(32)+8); R=r.exponential(7)+2.5
        if top and 150<cx<1250 and (cy>24 or cx<420): continue
        q=np.hypot(x-cx,y-cy)-R; bub=np.maximum(bub,np.exp(-(q/2.2)**2)*.8); d=np.where(q<0,np.minimum(d,q*1.0),d)
    t=ss(-3,3,d); o=ramp(np.clip(d/46,0,1),[(0,'#3a0b02'),(.10,'#8f1c04'),(.30,'#ff5a30'),(.42,'#ff8a60'),(.62,'#ff4c25'),(1,'#ff3d17')])*(1+.03*pn(H,W,2.4,10)[:h])[...,None]
    edge=np.exp(-(d/2.4)**2)[...,None]*np.array([255,120,70])*.55; o=o*t[...,None]+hx('#070505')*(1-t[...,None])+edge; o-=bub[...,None]*np.array([70,40,20])*t[...,None]; jpg('burn-r',o,2,94)
    def glow(h,s,where,base):
        y,x=grid(h); n=pn(1024,W,2.6,s)[:h]; q=(h-y if where else y)+n*26; t=np.exp(-np.clip(q,0,999)/34)*.62; return ramp(np.clip(t,0,1),[(0,base),(.3,'#4a0d03'),(.7,'#e23410'),(1,'#ff9a72')])
    jpg('burn-t',glow(765,3,1,'#070505')*0+glow(765,3,0,'#070505'),1.6); jpg('burn-s',glow(465,4,1,'#151213'),1.6)
def surge():
    def st(h,s): 
        H=1024; a=pn(H,W,2.6,s,.09,1); b=pn(H,W,1.7,s+1,.045,1); y,x=grid(h); return samp(a*.8+b*.45,y,x)
    a=tall(2.5,41,.05,1); b=tall(1.7,42,.03,1); w=tall(4.8,43,.2,1,20); y,x=grid(TH); s=a*.75+b*.45; k=ss(1060+120*w,1480,x); t=np.clip(.30+.40*s,0,1.1)*k*(.62+.3*w); t=np.clip(t,0,1); t+=rng(5).standard_normal(t.shape)*.09*np.sqrt(t)
    slab('su',t,[(.25,'#5a1204'),(.5,'#ff3d17'),(1,'#ffe3d8')])
    y,x=grid(763); s=st(763,33); k=ss(150,763,y)*.75+.25; t=.5+.25*s*k; t+=rng(5).standard_normal(t.shape)*.05*k; jpg('su-r',ramp(np.clip(t,0,1),[(0,'#7d1502'),(.28,'#d62c09'),(.5,'#ff3d17'),(.72,'#ff7a57'),(1,'#ffe6dc')]),1.4)
def trails():
    from PIL import ImageDraw
    def T(h,s,bundles,base,n):
        k=2; acc=np.zeros((h*k,W*k)); r=rng(s)
        for (p0,p1,p2,p3,num,spr,al) in bundles:
            for i in range(num):
                o=r.normal(0,1); im=Image.new('F',(W*k,h*k)); d=ImageDraw.Draw(im); t=np.linspace(0,1,140)[:,None]; P=[np.array(p,float)+np.array([o*spr*q,o*spr*.55*q])+r.normal(0,2,2) for p,q in ((p0,.35),(p1,.7),(p2,1.1),(p3,1.6))]
                c=(1-t)**3*P[0]+3*(1-t)**2*t*P[1]+3*(1-t)*t*t*P[2]+t**3*P[3]; c=c*k; a=al*r.uniform(.25,1); d.line([tuple(q) for q in c],fill=float(a),width=int(r.choice([1,2,2,3,5]))); acc+=np.asarray(im)
        a=blur(acc,.9); a=a+blur(acc,9)*1.1+blur(acc,46)*1.5; a=a[::1].reshape(h,k,W,k).mean((1,3)); jpg(n,ramp(np.clip(a*.62,0,1),[(0,base),(.12,'#380a02'),(.4,'#d92d0a'),(.62,'#ff4a22'),(1,'#ffd8c8')]),1.2)
    k=1; acc=np.zeros((TH,W)); r=rng(11); T_=np.linspace(0,1,500)
    ky=np.array([-60,300,760,1250,1800,2300,2800,3300,3800,4300]); kx=np.array([1470,1335,1300,1415,1290,1390,1310,1420,1300,1180])
    from numpy import interp
    ys=np.linspace(-60,4300,700); q=np.polyfit(np.linspace(-1,1,10),kx,8); xs=np.polyval(q,np.linspace(-1,1,700)); tw=np.sin(ys/520)
    for i in range(34):
        o=r.normal(0,1); im=Image.new('F',(W*2,TH*2)); d=ImageDraw.Draw(im); X=xs+o*(20+16*tw)+9*np.sin(ys/610+o*2)+r.normal(0,1.5); d.line([(a*2,b*2) for a,b in zip(X,ys)],fill=float(.5*r.uniform(.2,1)),width=int(r.choice([1,2,2,3,4]))); acc+=np.asarray(im.resize((W,TH),Image.BOX))
    acc[:,:500]=0; a=blur(np.pad(acc,((0,90),(0,0))),.5)[:TH]; g=np.pad(acc,((0,90),(0,0))); a=a+blur(g,9)[:TH]*1.1+blur(g,46)[:TH]*1.4; y,x=grid(TH); a*=.55+.45*np.clip(tall(4.6,3,.3,1,20)+.4,0,1); a*=ss(800,1000,x); slab('tr',a*.62,[(.12,'#380a02'),(.4,'#d92d0a'),(.62,'#ff4a22'),(1,'#ffd8c8')],1.2)
def turing():
    n=360; u=np.ones((n,n)); v=np.zeros((n,n)); r=rng(2); 
    for _ in range(60): a,b=r.integers(0,n-12,2); u[a:a+10,b:b+10]=.5; v[a:a+10,b:b+10]=.25
    L=lambda z:np.roll(z,1,0)+np.roll(z,-1,0)+np.roll(z,1,1)+np.roll(z,-1,1)-4*z
    g=pn(n,n,3,5); F=.034+.0035*np.clip(g,-1.5,1.5); K=.0615
    for _ in range(9000): q=u*v*v; u+=.16*L(u)-q+F*(1-u); v+=.08*L(v)+q-(F+K)*v
    S=1440; v=np.asarray(Image.fromarray(np.tile(v,(2,2)).astype('f')).resize((S*2,S*2),Image.BICUBIC))[:S,:S]; v=(v-v.min())/(v.max()-v.min()); np.save('tx/v.npy',v)
    m=ss(.42,.52,v); hg=blur(np.sqrt(ss(.25,.95,v)),2.2)*26; gy,gx=np.gradient(hg); nz=1/np.sqrt(gx**2+gy**2+1); lx,ly,lz=-.55,-.65,.52; sp=np.clip((-gx*lx-gy*ly+lz)*nz,0,1); spec=sp**26
    h=763; y,x=grid(h); ed=np.minimum(x,W-x); k=np.clip(1-ss(60,300,ed)+ss(600,763,y)*0,0,1); M=m[:h]; tone=np.array([.80,.72,.68])
    red=hx('#ff3d17')*np.ones((h,W,3)); safe=np.exp(-(((x-730)/560)**6+((y-100)/110)**6)); in_=red*(1-(1-tone)*(.62*M*(1-.8*safe))[...,None]); blk=np.array([16,4,1.]); o=in_*(1-(M*k)[...,None])+blk*(M*k)[...,None]; o+=(spec[:h]*M*(.16+.84*k)*(1-.8*safe))[...,None]*np.array([255,205,190])*.9; jpg('tu-r',o,1.2,94)
    b=10+m*3; o=b[...,None]*np.array([1.1,.95,.93])+(spec*m)[...,None]*np.array([74,40,34])+(sp*m*7)[...,None]; jpg('tu-b',o,1,92); jpg('tu-l',o+np.array([9,8,8]),1,92)
def lines():
    from PIL import ImageDraw
    import json,os
    def R(h,s,n,base,gap,col,top,fade,inv=False,amp=54):
        k=2; im=Image.new('RGB',(W*k,h*k),base); d=ImageDraw.Draw(im); r=rng(s); x=np.linspace(0,W,720); env0=0
        f=pn(256,720,3.0,s,1.2,1); f2=pn(256,720,2.0,s+1,1.2,1); b=np.array(hx(base)); c=hx(col); i=0; y=top
        while y<h+amp*2:
            e=np.exp(-((x-W*(.70+.10*np.sin(i*.07+s)))/(W*.19))**2)+.55*np.exp(-((x-W*(.32-.08*np.sin(i*.05)))/(W*.13))**2); z=np.clip(.55+f[i%256]*.4,0,3)*e*amp+np.abs(f2[i%256])*e*4
            p=[(a*k,(y-q)*k) for a,q in zip(x,z)]; d.polygon(p+[(W*k,(y+40)*k),(0,(y+40)*k)],fill=base); a=fade(y/h); d.line(p,fill=tuple(int(v) for v in b+(c-b)*a),width=2); y+=gap; i+=1
        im=np.asarray(im.resize((W,h),Image.LANCZOS)).astype(float); X=np.arange(W)
        q={'ln-h':1-.75*np.exp(-((X-370)/190.)**6),'ln-s':1-.72*np.exp(-((X-680)/480.)**8)}.get(n,np.ones(W)); Image.fromarray(np.clip(b+(im-b)*q[None,:,None],0,255).astype('uint8')).save(f'tx/{n}.png')
    R(765,1,'ln-t','#070505',18,'#ff5a32',40,lambda t:.62,amp=70); R(539,2,'ln-d','#151213',18,'#ffffff',20,lambda t:.22,amp=60); R(465,3,'ln-s','#151213',18,'#ff5a32',10,lambda t:.55,amp=70); R(763,5,'ln-r','#ff3d17',18,'#160300',70,lambda t:.10+.62*max(0,t-.15),amp=80)
    R(2585,7,'ln-h','#070505',18,'#ffffff',10,lambda t:.20,amp=70)
def mesh():
    s=4; w,h=14*s,int(14*1.732*s); y,x=np.mgrid[0:h,0:w].astype(float); a=14*s
    def hexd(px,py): px=np.abs(px);py=np.abs(py); return np.maximum(px*.5+py*.8660254,px)
    d1=hexd((x%a)-a/2,(y%h)-h/2); d2=hexd(((x+a/2)%a)-a/2,((y+h/2)%h)-h/2); d=np.minimum(d1,d2); l=ss(a/2-3.6,a/2-1.4,d); Image.fromarray(np.dstack([np.zeros((h,w,3)),l*255]).astype('uint8')).resize((w//2,h//2),Image.LANCZOS).save('tx/hex.png')
def riso():
    k=2;h=763; 
    def dots(h,t,per,ang,n,ink,paper,bold=1.0):
        y,x=grid(h*k,W*k); y/=k;x/=k; c,s_=np.cos(ang),np.sin(ang); u=(x*c+y*s_)/per; v=(-x*s_+y*c)/per; r=np.hypot(u-np.round(u),v-np.round(v)); T=np.repeat(np.repeat(t,k,0),k,1); R=np.sqrt(np.clip(T,0,1)/np.pi)*1.12; m=ss(R+.05,R-.05,r)*(T>.012)
        mott=pn(1600,W*k,1.6,3)[:h*k] if h*k<=1600 else pn(h*k,W*k,1.6,3); m*=1-.55*ss(1.3,1.9,mott); ink=hx(ink);paper=hx(paper)*(1+.03*np.clip(mott,-2,2))[...,None]; o=paper*(1-m[...,None])+ink*m[...,None]; Image.fromarray(np.clip(o,0,255).astype('uint8')).save(f'tx/{n}.jpg',quality=90,subsampling=0)
    y,x=grid(h); f=pn(1024,W,3.2,6)[:h]; dots(h,np.clip(.62*ss(230,820,y)+.4*ss(950,1500,x)*ss(150,500,y)+.05*f*ss(200,400,y),0,.72),7,.42,'ri-r','#160300','#ff3d17')
    for n,H,sd,b in (('ri-t',765,'r','#070505'),('ri-d',539,'r','#151213'),('ri-s',465,'r','#151213')):
        y,x=grid(H); t=(ss(1080,1600,x) if sd=='r' else ss(400,-140,x))*.62*(.75+.25*y/H)*(ss(0,330,y) if n=='ri-t' else 1-.9*ss(H-190,H,y) if n=='ri-s' else 1); dots(H,np.clip(t,0,.7),7,.42,n,'#ff3d17',b)
def metal():
    for n,b,s,a in (('al-d',16,1,2.3),('al-l',27,2,3.0)):
        z=pn(1024,W,.9,s,1,60)*a+pn(1024,W,.5,s+4,1,14)*a*.45; o=(b+z)[...,None]*np.array([1.03,1,.99]); jpg(n,o,.5,93)
    z=pn(1024,W,.9,9,1,60)*.045+pn(1024,W,.5,10,1,14)*.02; y,x=grid(763); sheen=.10*np.exp(-(((x*.92+y*.4)-1180)/150)**2)+.06*np.exp(-(((x*.92+y*.4)-260)/110)**2)-.10*ss(300,900,y); jpg('al-r',hx('#ff3d17')*(1+z[:763]+sheen)[...,None]+sheen.clip(0)[...,None]*np.array([0,150,140]),.6,94)
def rain():
    r=rng(3); h=1024; a=np.zeros((h,W))
    f=pn(h,W,2.3,5,1,7); g=pn(h,W,1.4,6,1,11); rgba('wet',(255,120,86),ss(.2,2.6,blur(pn(h,W,3.2,5,8,1),2,14))*.13)
JOBS2=[blinds,leaks,reed,cold,burn,surge,trails,turing,lines,mesh,riso,metal,rain]
