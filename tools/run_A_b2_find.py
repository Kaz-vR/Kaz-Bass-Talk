import os, json, glob, lt
def find(name):
    S = json.load(open(lt.S + 'b2/sources.json'))
    for s in S:
        if s['name'] == name: return s
    for p in glob.glob(os.path.expanduser('~/.u-he/TyrellN6/Presets/TyrellN6/*/*.h2p')):
        if os.path.basename(p)[:-4] == name: return {'src': 'n6', 'name': name, 'path': p, 'author': ''}
    for p in glob.glob(lt.S + 'vitaldl/**/*.vital', recursive=True):
        if os.path.basename(p)[:-6] == name:
            d = json.loads(open(p, 'rb').read().rstrip(b'\0')); return {'src': 'vital/' + p.split('/vitaldl/')[1].split('/')[0], 'name': name, 'path': p, 'author': d.get('author', '')}
    raise KeyError(name)
