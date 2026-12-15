import os, re, json, sys
ROOT=sys.argv[1]; OUT=sys.argv[2]
def arturia(p, synth):
    raw=open(p,'rb').read().decode('latin-1')
    m=re.search(r'Characteristics \d+ (\S[^\n]*?); \d+ OriginalFactory', raw)
    tags={}
    m=re.search(r'\d+ Characteristics \d+ ([^ ]*(?: [^ ]+)*?;) ', raw)
    # length-prefixed: find "15 Characteristics N <N chars>"
    i=raw.find(' Characteristics ')
    while i>=0:
        j=i+len(' Characteristics ')
        k=raw.find(' ',j); n=raw[j:k]
        if n.isdigit():
            s=raw[k+1:k+1+int(n)]
            if ',' in s and ';' in s:
                for part in s.split(';'):
                    if ',' in part:
                        a,b=part.split(',',1); tags[a]=[x for x in b.split('|') if x]
                break
        i=raw.find(' Characteristics ',i+1)
    def field(key):
        k=raw.find(' %d %s '%(len(key),key))
        if k<0: return ''
        j=k+len(' %d %s '%(len(key),key)); e=raw.find(' ',j); n=raw[j:e]
        return raw[e+1:e+1+int(n)] if n.isdigit() else ''
    # params: after the header, "len Name value" pairs
    params={}
    for mm in re.finditer(r' \d+ ([A-Za-z][A-Za-z0-9_]*) (-?\d+(?:\.\d+)?(?:e-?\d+)?)(?= )', raw):
        params[mm.group(1)]=float(mm.group(2))
    return dict(src='arturia', synth=synth, name=os.path.basename(p), pack=field('OriginalPackName') or os.path.basename(os.path.dirname(p)),
        type=field('Type'), subtype=field('Subtype'), tags=tags, path=p, nparams=len(params))
def diva(p):
    t=open(p,'rb').read().decode('latin-1')
    meta=t.split('*/',1)[0]
    d={}
    for m in re.finditer(r"(\w[\w ]*):\s*\n'([^']*)'", meta): d[m.group(1).strip()]=m.group(2)
    return dict(src='diva', synth='Diva', name=os.path.basename(p)[:-4], pack=d.get('Bank',''), author=d.get('Author',''),
        cats=[x.strip() for x in d.get('Categories','').split(',') if x.strip()], feats=[x.strip() for x in d.get('Features','').split(',') if x.strip()],
        usage=d.get('Usage',''), path=p)
out=open(OUT,'w'); n=0
for dp,dn,fn in os.walk(ROOT):
    for f in fn:
        p=os.path.join(dp,f)
        if f.endswith('.h2p'): r=diva(p)
        elif f.endswith(('.xml','.json','.txt')): continue
        else:
            parts=p.split(os.sep); 
            try: synth=[x for x in parts if x.endswith((' V',' V2',' V3',' V4')) or x in('Tape MELLO-FI','Acid V','FactoryEdit')][0]
            except IndexError: synth=parts[len(ROOT.split(os.sep))+1] if len(parts)>2 else '?'
            try: r=arturia(p,synth)
            except Exception as e: print('ERR',p,e); continue
        out.write(json.dumps(r)+'\n'); n+=1
print(n)
