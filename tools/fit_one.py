import sys, os, json; sys.path.insert(0, os.path.dirname(__file__)); import fit, n6, lt
SPACE = [('filter.cutoff', 60, 14000, 'log'), ('filter.resonance', 0.0, 0.9, 'lin'), ('osc1.level', 0.05, 1, 'lin'), ('osc2.level', 0.0, 1, 'lin'),
         ('sub.level', 0.0, 1, 'lin'), ('drive.amount', 0.0, 0.8, 'lin'), ('filter.env_amount', -0.3, 1.5, 'lin'),
         ('mod_env.decay', 20, 4000, 'log'), ('amp_env.attack', 0.5, 300, 'log'), ('amp_env.release', 5, 2000, 'log'), ('noise.level', 0, 0.3, 'lin')]
def space_for(o):
    sp = list(SPACE)
    if o.get('osc1.unison_voices', 1) > 1: sp.append(('osc1.unison_detune', 2, 120, 'log'))
    if o.get('osc2.level', 0) > 0 and abs(o.get('osc2.fine', 0)) > 0: sp.append(('osc2.fine', -40, 40, 'lin'))
    if o.get('chorus.on'): sp += [('chorus.mix', 0, 1, 'lin'), ('chorus.depth', 0, 1, 'lin')]
    for k in ('osc1', 'osc2'):
        if o.get(k + '.wave') == 'pulse' and o.get(k + '.level', 0) > 0: sp.append((k + '.pulse_width', 0.05, 0.5, 'lin'))
    for k in ('osc1', 'osc2'):
        if o.get(k + '.level', 0) > 0 and o.get(k + '.wave') not in ('sine', 'saw', 'pulse', 'triangle', 'square', None): sp.append((k + '.wt_pos', 0, 1, 'lin'))
    return sp
if __name__ == '__main__':
    base = json.load(open(sys.argv[1])); tgt = sys.argv[2]; out = sys.argv[3]
    o, sc = fit.fit(base, space_for(base), tgt, gens=int(sys.argv[4]) if len(sys.argv) > 4 else 14, log=sys.stdout)
    json.dump({'patch': o, 'score': sc}, open(out, 'w'), indent=1); print('final', sc)
