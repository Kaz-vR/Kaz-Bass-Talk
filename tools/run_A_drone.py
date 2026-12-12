import sys, os, json; sys.path.insert(0, os.path.dirname(__file__)); import rip, lt, fit, fit_one
fit.CLIP = lt.S + 'drone/fit.txt'; fit.SEGS = [(0.05, 1.5), (1.5, 5.0), (5.0, 6.9), (7.0, 11.0)]; fit.HELD = (1.5, 5.0)
fit_one.SPACE = [s for s in fit_one.SPACE if s[0] not in ('amp_env.attack', 'amp_env.release', 'mod_env.decay')] + [
    ('amp_env.attack', 0.5, 5000, 'log'), ('amp_env.release', 5, 6000, 'log'), ('mod_env.attack', 0.5, 5000, 'log'), ('mod_env.decay', 20, 8000, 'log')]
PICK = {'Drone bass': ['Drone', 'Drone_3', 'Low_Drone'],
        'Rumble Bass': ['DnB Bass Nice Rumble', 'Abgrund', 'Moogish Dark'],
        'Blade Runner Drone': ['Bladerunner', 'Blade_runner', 'zZ-CS-80'],
        'Pedal Drone': ['Motiondrone', 'Motiondrone2', 'Drone Simulator'],
        'Dark Pedal Sub': ['Ominous_Background_Sub', 'drone_1_carried_away', 'Brighton Sub']}
S = json.load(open(lt.S + 'drone/sources.json')); out = lt.S + 'drone/A.json'
R = json.load(open(out)) if os.path.exists(out) else []; done = {(r['slot'], r['name']) for r in R}
for slot, l in PICK.items():
    for i, name in enumerate(l):
        if (slot, name) in done: continue
        it = [s for s in S if s['name'] == name][0]
        try: r = rip.rip(it)
        except Exception as e: print('FAIL', slot, name, e, flush=True); continue
        r.update(slot=slot, key=f'A{i+1}', author=it.get('author', '')); R.append(r); json.dump(R, open(out, 'w'), indent=1, default=str)
        print(slot, r['key'], name, round(r['score'], 2), flush=True)
