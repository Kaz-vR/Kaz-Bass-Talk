import re
def parse(path):
    t = open(path, 'rb').read().decode('latin-1')
    body = t.split('*/', 1)[1] if '*/' in t else t
    body = body.split('\n?')[0] if '\n?' in body else body
    sec = None; out = {}
    for tok in re.split(r'\s+', body):
        if tok.startswith('#cm='): sec = tok[4:]; continue
        if '=' in tok and sec and not tok.startswith('#') and not tok.startswith('$'):
            k, v = tok.split('=', 1)
            try: v = float(v)
            except: pass
            out[sec + '.' + k] = v
        elif tok.startswith('#Chrs1='): out['Chrs1.on'] = float(tok[7:])
    return out
