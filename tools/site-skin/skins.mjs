const u=(n,e='jpg')=>`url(/skin/tx/${n}.${e})`, G=n=>`${u('g'+n,'png')} 0 0/256px`;
const bands=(k,c1='#070505',c2='#151213',g=1)=>`.tr{background:${G(g)},${u(k+'-t')} 50% 0/cover ${c1}}.de{background:${G(g)},${u(k+'-d')} 50% 0/cover ${c2}}.how{background:${G(g)},${u(k+'-h')} 50% 0/100% 100% ${c1}}.sp{background:${G(g)},${u(k+'-s')} 50% 0/cover ${c2}}`;
// the finish every version shares: machined edges on the pictures, buttons with a lit top edge, hover, press and focus states
export const FINISH=`
.trailer,.scope{box-shadow:0 0 0 1px #ffffff14,0 1px 0 #ffffff1c inset,0 24px 60px -24px #000}
.st img{box-shadow:0 0 0 1px #ffffff1a,0 -1px 0 #ffffff24,0 22px 50px -18px #000,0 60px 90px -50px #000}
.btn{box-shadow:0 1px 0 #ffffff59 inset,0 -1px 0 #5a120059 inset;transition:background .18s,box-shadow .25s,transform .12s}
.btn:hover{background:#fff;box-shadow:0 0 0 1px #fff,0 0 34px #ff3d17a6}.btn:active{transform:translateY(1px)}
.snd button{box-shadow:0 1px 0 #ffffff0d inset,0 -1px 0 #0008 inset;transition:background .18s,box-shadow .18s}.snd button:hover{box-shadow:3px 0 0 var(--red) inset,0 1px 0 #ffffff14 inset}
.snd.pick button{box-shadow:0 1px 0 #ffffff59 inset,0 -1px 0 #5a120059 inset}.snd-i{transition:border-color .18s,background .18s}.snd button:hover .snd-i{border-color:#fff}
.links a{transition:color .18s}:focus-visible{outline:2px solid #fff;outline-offset:4px}`;
const MIX=`
.tr{background:${G(2)},${u('leak-t')} 50% 0/cover #070505}
.de{background:${G(1)},${u('fog-d')} 50% 0/cover #070505}.sp{background:${G(1)},${u('fog-s')} 50% 0/cover #070505}.snd button{background:#0b0706e0}
h1,h2{-webkit-mask:${u('wear','png')} 0 0/760px;mask:${u('wear','png')} 0 0/760px}
.btn,.snd.pick button{background:${u('paint-b')} 50%/100% 100%}.btn:hover{background:#fff}.nav .btn{background-size:120% 160%}
.how{background:${u('crk-h','png')} 50% 0/1440px,${u('conc')} 50% 0/1440px}.rn{background:${u('crk-r','png')} 50% 0/1440px 100%,${u('conc-r')} 50%/cover}
.st img{box-shadow:0 0 0 1px #000,0 1px 0 1px #ffffff1f,0 30px 60px -20px #000}.rn h3{text-shadow:0 1px 0 #ff8a6a80}`;
export const S=[
['35mm','fine film grain, a red bleed around bright letters, darker corners, a little dust',`
body{position:relative}body::after{content:'';position:absolute;inset:0;z-index:15;pointer-events:none;background:${u('dust','png')} 0 0/1100px,${G(2)}}
.tr,.how{background:radial-gradient(90% 420px at 50% 330px,#1a0f0c,#070505 80%)}.de,.sp{background:radial-gradient(80% 100% at 50% 40%,#1e1817,#110d0d 90%)}
h1,h2,.st h3,.price{color:#fff6f0;text-shadow:0 0 2px #ff5a3299,0 0 22px #ff3d1773}.btn,.snd.pick button{box-shadow:0 0 30px #ff3d1759}
.rn{background:radial-gradient(75% 90% at 50% 45%,#ff4a26,#f43510 62%,#c92506)}.scope,.trailer{box-shadow:0 0 0 1px #ffffff12,0 0 70px #ff3d1724}`],
['Light leak','warm light spilling in from the edge of the film, soft and grainy',`${bands('leak',undefined,undefined,2)}
.hero-p::after{background:linear-gradient(#0009,#0000 18%),linear-gradient(250deg,#ff6a4470,#ff3d1700 26%)}.rn{background:${G(2)},${u('leak-r')} 50%/cover}
h1,h2{text-shadow:0 0 26px #ff3d174d}.btn{background:linear-gradient(100deg,#ff3d17 55%,#ff8a6a)}.snd.pick button{background:linear-gradient(100deg,#ff3d17 60%,#ff7d5a)}`],
['Eclipse','everything lit from behind: a thin burning rim on black',`
.hero-t{background:#050304}.tr{background:${u('rim-t')} 50% 0/cover}.how{background:${u('rim-h')} 50% 0/cover}.de{background:#0d0a0b}.sp{background:${u('rim-s')} 50% 0/cover}.rn{background:${u('rim-r')} 50%/cover}
h1,h2,.st h3,.price{background:linear-gradient(100deg,#fff 40%,#d9cfcb);-webkit-background-clip:text;background-clip:text;color:#0000}
.trailer,.st img,.scope{box-shadow:1px 0 0 #ff7c5a,0 0 0 1px #ff3d1733,26px 0 70px -26px #ff3d1799}
.snd button{background:linear-gradient(90deg,#120c0b,#0b0808);box-shadow:-1px 0 0 #ff5a3266 inset}.snd.pick button{background:linear-gradient(90deg,#ff3d17,#ff5230);box-shadow:-2px 0 0 #ffc6b4 inset,14px 0 44px -10px #ff3d17b3}
.btn{box-shadow:-1px 0 0 #ffd0c0 inset,0 -1px 0 #ffb19a inset,8px 8px 36px -8px #ff3d1799}.rn img{box-shadow:0 0 0 1px #ffb39c,0 0 90px #ff8a6680}`],
['Red fog','the fog from the header drifts down through the whole page',`
.hero-t{background:linear-gradient(#070505,#1c0703)}${bands('fog','#070505','#070505')}.rn{background:${G(1)},${u('fog-r')} 50%/cover}
.snd button{background:#0b0706e0}.st p,.tabs{color:#e6dcd8}.trailer,.st img{box-shadow:0 0 0 1px #ffffff14,0 40px 90px -30px #000,0 0 60px #000a}`],
['Worn paint','red paint chipped down to black steel, lettering worn at the edges',`
.hero-t,.how{background:${u('steel')} 50% 0/1440px}.tr{background:${u('steel')} 50% -124px/1440px}.de,.sp{background:${u('steel-l')} 50% 0/1440px}.rn{background:${u('paint-r')} 50%/100% 100%}
h1,h2,.rn h3{-webkit-mask:${u('wear','png')} 0 0/760px;mask:${u('wear','png')} 0 0/760px}
.btn,.snd.pick button{background:${u('paint-b')} 50%/100% 100%}.btn:hover{background:#fff}.nav .btn{background-size:120% 160%}.snd button{background:#0c0a09}.snd-i{border-color:#ffffff59}`],
['Cracked concrete','bands cast in dark concrete with one crack running down the page',`
.hero-t{background:${u('conc')} 50% 0/1440px}.tr{background:${u('conc')} 50% -124px/1440px}.de{background:${u('conc-l')} 50% 0/1440px}.how{background:${u('crk-h','png')} 50% 0/1440px,${u('conc')} 50% 0/1440px}.sp{background:${u('crk-s','png')} 50% 0/1440px,${u('conc-l')} 50% 300px/1440px}
.rn{background:${u('crk-r','png')} 50% 0/1440px 100%,${u('conc-r')} 50%/cover}
.snd button{background:#0b0a0acc;box-shadow:0 2px 5px #000a inset,0 1px 0 #ffffff17}.scope,.trailer,.st img{box-shadow:0 0 0 1px #000,0 1px 0 1px #ffffff1f,0 30px 60px -20px #000}
.rn h3{text-shadow:0 1px 0 #ff8a6a80}h1,h2{text-shadow:0 2px 3px #000}`],
['Phosphor','an old tube screen: scanlines, a faint grid, letters that glow',`
.tr,.how,.hero-t{background:radial-gradient(80% 60% at 50% 40%,#170a07,#0000),repeating-linear-gradient(90deg,#ff3d1714 0 1px,#0000 1px 48px),repeating-linear-gradient(#ff3d1714 0 1px,#0000 1px 48px),#070505}
.de,.sp{background:repeating-linear-gradient(#0000 0 2px,#0000004d 2px 4px),radial-gradient(70% 90% at 50% 45%,#2a1511,#120d0d)}
h1,h2,.price,.st h3{text-shadow:-1px 0 1px #ff2a00cc,1px 0 1px #4ad9ff80,0 0 18px #ffffff40}
.rn{background:repeating-linear-gradient(#0000 0 3px,#a81c0040 3px 5px),linear-gradient(#0000 8%,#ff8b6a47 20%,#0000 34%),radial-gradient(90% 100% at 50% 45%,#ff4d29,#ff3d17 50%,#cf2805)}
.snd.pick button,.btn{background:repeating-linear-gradient(#0000 0 2px,#a81c0040 2px 4px),#ff3d17;box-shadow:0 0 26px #ff3d1766}.btn:hover{background:#fff}
.scope{box-shadow:0 0 0 1px #ff3d1759,0 0 60px #ff3d1740}.trailer{box-shadow:0 0 0 1px #ffffff1a,0 0 80px #ff3d1726}.st b{text-shadow:0 0 14px #ff3d17}`],
['Blinds','slats of sunset falling across the dark bands',`${bands('bl')}.rn{background:${G(1)},${u('bl-r')} 50%/cover}
.hero-t{background:linear-gradient(90deg,#070505 60%,#1a0804)}.snd button{background:#0f0b0aeb}h1,h2{text-shadow:0 0 24px #00000099}.trailer,.st img{box-shadow:0 0 0 1px #ff8a661f,0 34px 70px -24px #000}`],
['Ribbed glass','red light moving behind ribbed glass',`${bands('reed')}.rn{background:${u('reed-r')} 50%/cover}
.snd button{background:linear-gradient(#ffffff0f,#ffffff05),#0e0a0ae6;box-shadow:0 1px 0 #ffffff24 inset,0 0 0 1px #ffffff0a inset}.scope{background:#070505}
.trailer,.st img,.scope{box-shadow:0 0 0 1px #ffffff24,0 0 0 7px #ffffff0a,0 40px 80px -30px #000}.btn{background:linear-gradient(#ff6040,#ff3d17 45%,#f2330d)}.btn:hover{background:#fff}`],
['Cold room','petrol shadows against the red, like a night scene',`:root{--mut:#bcd0cc}.hero-t{background:linear-gradient(90deg,#071110,#040707)}${bands('cold','#040707','#0d1514',2)}
.hero-p::after{background:linear-gradient(#0009,#0000 18%),linear-gradient(#0000 76%,#0a2b2a99)}.snd button{background:#050b0bd9;box-shadow:0 1px 0 #9ff5e614 inset}.snd button:hover{background:#0f2422}.scope{background:#040808;box-shadow:0 0 0 1px #7fd6c62e}
.trailer,.st img{box-shadow:0 0 0 1px #7fd6c626,0 -1px 0 #a9f0e33d,0 40px 80px -24px #000}.rn{background:${G(2)},radial-gradient(80% 110% at 50% 40%,#ff4722,#ff3d17 55%,#d42b08)}.ft-p::after{background:linear-gradient(90deg,#040707,#0000 38%)}.ft{background:#040707}h1,h2{color:#f1fbf9}`],
['Burnt film','the red step burning through, scorched edges and glowing embers',`
.hero-t,.how{background:${G(1)},#070505}.tr{background:${G(1)},#070505}.de{background:${G(1)},#151213}.sp{background:${G(2)},${u('burn-s')} 50% 100%/cover}
.rn{background:${u('burn-r')} 50%/100% 100%;box-shadow:0 0 110px #ff3d1740}.how{background:linear-gradient(#0000 24%,#2b0a03 35%,#0000 36% 64%,#2b0a03 65%,#0000 76%),#070505}
h1,h2{color:#fff3ee;text-shadow:0 0 22px #ff3d1766}.trailer,.st img,.scope{box-shadow:0 0 0 1px #ff6a4826,0 26px 60px -20px #ff3d1726,0 30px 60px -20px #000}.btn{background:radial-gradient(120% 160% at 50% 0,#ff5a34,#ff3d17 55%,#dd2c08)}.btn:hover{background:#fff}`],
['Echo','titles that repeat and fade like a delay',(()=>{const e=(n,dx,dy,c,f)=>Array.from({length:n},(_,i)=>`${(dx*(i+1)).toFixed(2)}px ${(dy*(i+1)).toFixed(2)}px 0 ${c}${Math.round(255*f(i/n)).toString(16).padStart(2,'0')}`).join(',');
const mix=(a,b,t)=>'#'+[1,3,5].map(i=>Math.round(parseInt(a.slice(i,i+2),16)*(1-t)+parseInt(b.slice(i,i+2),16)*t).toString(16).padStart(2,'0')).join('');
const steps=(n,dx,dy,a,b,t0)=>Array.from({length:n},(_,i)=>`${dx*(i+1)}px ${dy*(i+1)}px 0 ${mix(a,b,t0+(1-t0)*(i+1)/n)}`).join(',');
return `.hero-t,.tr,.how{background:${G(1)},#070505}.de,.sp{background:${G(1)},#151213}
h1{text-shadow:${steps(7,2,2,'#ff3d17','#070505',.12)}}h2{text-shadow:${steps(6,2,2,'#ff3d17','#070505',.12)}}.st h3{text-shadow:none}.de h2,.sp h2{text-shadow:${steps(6,2,2,'#ff3d17','#151213',.12)}}
.rn{background:${G(2)},#ff3d17}.rn h3{text-shadow:${steps(18,3,3,'#8f1902','#ff3d17',0)}}.ft h2{text-shadow:${steps(8,3,3,'#ff3d17','#070505',.1)}}
.trailer,.scope{box-shadow:8px 8px 0 -1px #2a0c05,16px 16px 0 -2px #180805}.st img{box-shadow:0 0 0 1px #ffffff1f,7px 7px 0 #2a0c05,14px 14px 0 #180805}.rn img{box-shadow:10px 10px 0 #c42705,20px 20px 0 #e2330e}.btn{box-shadow:5px 5px 0 #ff3d1759}`})()],
['Signal tear','the picture tears into red static along the edge',`${bands('su')}.rn{background:${u('su-r')} 50%/cover}
.rn b,.rn p{color:#120200}.snd button{background:#0f0b0aeb}.trailer,.st img,.scope{box-shadow:0 0 0 1px #ffffff1a,0 0 50px #000}`],
['Light trails','one long-exposure trail running down the whole page',`${bands('tr')}.rn{background:linear-gradient(100deg,#0000 62%,#ff7a5673 76%,#0000 90%),linear-gradient(100deg,#0000 20%,#ffffff14 24%,#0000 40%),${G(1)},linear-gradient(#ff4520,#f2340f)}
.snd button{background:#0f0b0af0}.snd.pick button,.btn{background:linear-gradient(90deg,#ff3d17,#ff5a36 70%,#ff8463)}.btn:hover{background:#fff}.trailer,.st img{box-shadow:0 0 0 1px #ff8a6624,0 34px 80px -24px #000}h1,h2{text-shadow:0 0 30px #ff3d1740}`],
['Black liquid','glossy black rubber, wet and organic, in the red step and the bands',`.de,.sp{background:${u('tu-l')} 50% 0/1100px}.sp{background:linear-gradient(90deg,#13101100 8%,#131011d9 18% 72%,#13101100 86%),${u('tu-l')} 50% 0/1100px}.rn{background:${u('tu-r')} 50%/cover}
.hero-t{background:${u('tu-b')} 50% 0/1100px}.how{background:linear-gradient(90deg,#0705050d 10%,#070505d9 18% 34%,#07050500 42%),${u('tu-b')} 50% 0/1100px}.tr{background:${u('tu-b')} 50% -124px/1100px}.snd button{background:#070505f2;box-shadow:0 1px 0 #ffffff1c inset}.btn{background:linear-gradient(#ff7355,#ff3d17 22%,#f5360f 80%,#d82a07)}.btn:hover{background:#fff}.trailer,.st img,.scope{box-shadow:0 0 0 1px #ffffff21,0 0 0 6px #070505,0 40px 80px -20px #000}`],
['Signal lines','stacked waveforms rolling behind the page',`.tr{background:${u('ln-t','png')} 50% 0/cover}.de{background:${u('ln-d','png')} 50% 0/cover}.how{background:${u('ln-h','png')} 50% 0/cover}.sp{background:${u('ln-s','png')} 50% 0/cover}.rn{background:${u('ln-r','png')} 50%/cover}
.snd button{background:#0c0909}.scope{background:#070505}.trailer,.st img,.scope{box-shadow:0 0 0 1px #ffffff29,0 0 0 9px #07050599}`],
['Wet floor','pictures and lights mirrored in a wet black floor',`.hero-t{background:linear-gradient(#160805,#070505)}.tr,.how{background:${u('wet','png')} 50% 0/1440px,linear-gradient(#070505,#0c0706)}.de{background:${u('wet','png')} 50% 0/1440px,linear-gradient(#151213,#0e0b0c)}.sp{background:${u('wet','png')} 50% 40%/1440px,linear-gradient(#0e0b0c,#171213)}
.st img{-webkit-box-reflect:below 2px linear-gradient(#0000 90%,#ffffff80)}.scope,.snd:last-child button{-webkit-box-reflect:below 2px linear-gradient(#0000 82%,#ffffff57)}.hero-t .btn{-webkit-box-reflect:below 2px linear-gradient(#0000 40%,#ffffff59)}
.rn{background:linear-gradient(#ff4822,#ff3d17 60%,#cf2a07)}.rn img{-webkit-box-reflect:below 2px linear-gradient(#0000 92%,#ffffff80)}  .trailer{box-shadow:0 0 0 1px #ffffff1f,0 46px 50px -26px #ff3d1759}.st img,.scope{box-shadow:0 0 0 1px #ffffff1f}`],
['Nixie','warm filament letters behind dark glass and wire mesh',`.hero-t,.tr,.how{background:radial-gradient(60% 40% at 50% 30%,#1d0b06,#070505)}.de,.sp{background:${u('hex','png')} 0 0/14px,radial-gradient(70% 100% at 50% 50%,#38130a,#170c0a 75%)}
h1,h2,.price{color:#ffe9e0;text-shadow:0 0 1px #ff7a55,0 0 8px #ff5a32cc,0 0 26px #ff3d17b3,0 0 60px #ff3d1766}.st b,.tabs .on{color:#ff8060;text-shadow:0 0 10px #ff3d17,0 0 26px #ff3d17}
.rn{background:${u('hex','png')} 0 0/14px,radial-gradient(60% 75% at 45% 40%,#ff5a35,#ff3d17 48%,#b92104);background-blend-mode:soft-light,normal}
.snd button{background:linear-gradient(#2a120ccc,#120807e6);box-shadow:0 1px 0 #ffb8a033 inset,0 0 0 1px #ff6a4814 inset}.snd.pick button,.btn{background:radial-gradient(90% 180% at 50% 50%,#ff6a48,#ff3d17 60%,#e8330d);box-shadow:0 1px 0 #ffd9cc99 inset,0 0 34px #ff3d1780}.btn:hover{background:#fff}
.scope{box-shadow:0 0 0 1px #ff8a6640,0 0 50px #ff3d1733}.trailer,.st img{box-shadow:0 0 0 1px #ff8a6626,0 0 70px #ff3d171f}`],
['Riso print','ink dots, rough ink and titles printed slightly out of line',`${bands('ri').replace(',url(/skin/tx/ri-h.jpg) 50% 0/cover','')}.hero-t{background:${G(2)},#070505}.rn{background:${u('ri-r')} 50%/cover}
h1,h2,.st h3,.price{text-shadow:2.5px 2px 0 #ff3d17}.rn h3{text-shadow:-4px 3px 0 #ff9a80}.snd button{background:#0c0908f2}.btn{box-shadow:4px 4px 0 #ffffff26}.snd.pick button{box-shadow:none}.trailer,.st img,.scope{box-shadow:5px 5px 0 #ff3d1773}.rn img{box-shadow:8px 8px 0 #160300}`],
['Machined','brushed black metal, cut edges and engraved labels, like the hardware',`.hero-t,.tr,.how{background:${u('al-d')} 50% 0/1440px}.de,.sp{background:linear-gradient(100deg,#0000 30%,#ffffff0a 48%,#0000 66%),${u('al-l')} 50% 0/1440px}
.hero-t,.tr,.de,.how,.sp{box-shadow:0 1px 0 #ffffff1f inset,0 -1px 0 #000 inset}.rn{background:${u('al-r')} 50%/cover;box-shadow:0 1px 0 #ffb39f inset,0 -2px 0 #8a1a02 inset}
.trailer,.scope,.st img{box-shadow:0 0 0 1px #000,0 0 0 6px #1b1919,0 0 0 7px #ffffff29,0 -7px 0 0 #ffffff14,0 26px 40px -14px #000}.rn img{box-shadow:0 0 0 1px #160300,0 0 0 6px #d82c08,0 0 0 7px #ffb09a80,0 26px 44px -10px #5a1400b3}
.snd button{background:linear-gradient(#262323,#171515);box-shadow:0 1px 0 #ffffff26 inset,0 -1px 0 #000 inset,0 2px 3px #0009}.snd-i{border-color:#000;background:#0b0909;box-shadow:0 1px 0 #ffffff29,0 2px 4px #000 inset}.snd.pick button,.btn{background:linear-gradient(#ff5633,#ff3d17 50%,#ea330d);box-shadow:0 1px 0 #ffc0ae inset,0 -1px 0 #8a1a02 inset,0 3px 6px #000a}.btn:hover{background:#fff}
h1,h2,.st h3,.price{background:linear-gradient(#fff 30%,#d6d0ce);-webkit-background-clip:text;background-clip:text;color:#0000}.rn h3{text-shadow:0 1.5px 0 #ff8d70}`],
['Mix','the owner\'s mix: 02 trailer, 04 presets and specifications, 05 titles and buttons, 06 steps',`
.tr{background:${G(2)},${u('leak-t')} 50% 0/cover #070505}
.de{background:${G(1)},${u('fog-d')} 50% 0/cover #070505}.sp{background:${G(1)},${u('fog-s')} 50% 0/cover #070505}.snd button{background:#0b0706e0}
h1,h2{-webkit-mask:${u('wear','png')} 0 0/760px;mask:${u('wear','png')} 0 0/760px}
.btn,.snd.pick button{background:${u('paint-b')} 50%/100% 100%}.btn:hover{background:#fff}.nav .btn{background-size:120% 160%}
.how{background:${u('crk-h','png')} 50% 0/1440px,${u('conc')} 50% 0/1440px}.rn{background:${u('crk-r','png')} 50% 0/1440px 100%,${u('conc-r')} 50%/cover}
.st img{box-shadow:0 0 0 1px #000,0 1px 0 1px #ffffff1f,0 30px 60px -20px #000}.rn h3{text-shadow:0 1px 0 #ff8a6a80}`],
...[['Shadow A','0 0 0 1px #000,0 1px 0 1px #ffffff1f,0 3px 6px #000000b3,0 14px 26px #000000b3','0 0 0 1px #2a0600,0 3px 6px #3a0a0080,0 14px 28px #3a0a0099'],
['Shadow B','0 0 0 1px #000,0 1px 0 1px #ffffff1f,5px 6px 8px #000000a6,16px 20px 30px #000000d9','0 0 0 1px #2a0600,5px 6px 8px #3a0a0073,18px 22px 32px #3a0a00a6'],
['Shadow C','0 0 0 1px #000,0 1px 0 1px #ffffff1f,0 6px 18px #000000a6,0 10px 64px 10px #000000e6','0 0 0 1px #2a0600,0 6px 18px #3a0a0066,0 10px 64px 10px #3a0a00a6']].map(([n,a,b])=>[n,'',S0()+`.st img{box-shadow:${a}}.rn{clip-path:inset(0)}.rn img{box-shadow:${b}}`])
];

function S0(){return MIX}
