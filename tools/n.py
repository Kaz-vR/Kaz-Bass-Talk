import json,sys,re
R=[json.loads(l) for l in open('index.jsonl')]
def isbass(r): return r['type']=='Bass' if r['src']=='arturia' else any(c.startswith('Bass') for c in r['cats'])
for pat in sys.argv[1:]:
    rx=re.compile(pat,re.I); hits=[r for r in R if rx.search(r['name']) and (isbass(r) or pat.startswith('(?#all)'))]
    print(f'## {pat}: {len(hits)}')
    for r in hits[:12]: print('  ',r['synth'],'|',r['name'],'|',r.get('subtype') or ','.join(r['cats']),'|',' '.join(sum(r.get('tags',{}).values(),[]) if r['src']=='arturia' else r['feats'])[:90])
