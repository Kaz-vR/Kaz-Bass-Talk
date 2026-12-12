import json,sys,re
R=[json.loads(l) for l in open('index.jsonl')]
def isbass(r):
    return r['type']=='Bass' if r['src']=='arturia' else any(c.startswith('Bass') for c in r['cats'])
def tg(r):
    if r['src']=='arturia': return [r['subtype']]+sum(r['tags'].values(),[])
    return r['cats']+r['feats']
for pat in sys.argv[1:]:
    rx=re.compile(pat,re.I)
    hits=[r for r in R if isbass(r) and (rx.search(r['name']) or any(rx.search(t) for t in tg(r)))]
    print(f'## {pat}: {len(hits)}')
    for r in hits[:14]: print('  ',r['synth'],'|',r['name'],'|',r.get('subtype') or ','.join(r['cats']),'|',' '.join(tg(r)[1:9]))
