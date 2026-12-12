import sys, os, json; sys.path.insert(0, os.path.dirname(__file__)); import rip, lt
PICK = {'Classic Reese': [('n6', 'Reese Bass'), ('vital/discord', 'SR501_-_Simple_reese'), ('vital/vitalpresets', 'Reese and Garage')],
        'Wide Reese': [('vital/aquanode', 'Remakes Phaeleh Numb Reese Bass'), ('vital/discord', 'Monster_Reese'), ('vital/aquanode', 'DnB Reese Bass')],
        'Dark Reese': [('vital/discord', 'basic_lowpassed_reese'), ('vital/discord', 'Ghost_Reese_3.1'), ('n6', 'Bioethics')],
        'Detroit Reese': [('vital/discord', 'Just_Want_Another_Reese'), ('vital/discord', 'Just_Want_Yet_Another_Reese'), ('n6', 'Destroyt Michigan Bass')],
        'Jungle Reese (Terrorist-style)': [('vital/vitalpresets', 'Reese Terrorist'), ('vital/vitalpresets', 'Reese Terrorist 2'), ('vital/vitalpresets', 'Reese Terrorist 4')]}
S = json.load(open(lt.S + 'pilot/src_all.json')); out = lt.S + 'battle/A.json'
R = json.load(open(out)) if os.path.exists(out) else []
done = {(r['slot'], r['name']) for r in R}
for slot, l in PICK.items():
    for i, (src, name) in enumerate(l):
        if (slot, name) in done: continue
        it = [s for s in S if s['src'] == src and s['name'] == name][0]
        try: r = rip.rip(it)
        except Exception as e: print('FAIL', slot, name, e, flush=True); continue
        r.update(slot=slot, key=f'A{i+1}', author=it.get('author', '')); R.append(r); json.dump(R, open(out, 'w'), indent=1, default=str)
        print(slot, r['key'], name, round(r['score'], 2), r['meta'], flush=True)
