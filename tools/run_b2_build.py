import sys, os; sys.path.insert(0, os.path.dirname(__file__)); import build_battle, b2_b, lt
T = {'Sine Sub': 'F', 'Supersaw Bass': 'A', '808': 'E', 'Cinematic Boom': 'D', 'Sync': 'B', 'FM': 'F', 'Ring-mod': 'A', 'Wavefold': 'A', 'Neurobass': 'A'}
G = [(lt.S + 'battle/audition.txt', ['Sine Sub', 'Supersaw Bass', 'Sync', 'FM', 'Ring-mod', 'Wavefold', 'Neurobass'], 'bat_bass.json'),
     (lt.S + 'b2/aud808.txt', ['808'], 'bat_808.json'), (lt.S + 'b2/audboom.txt', ['Cinematic Boom'], 'bat_boom.json')]
for aud, slots, out in G:
    R = build_battle.build(lt.S + 'b2', b2_b, aud, 'longbass', finish_kw=lambda s: {'dark': s == 'Cinematic Boom', 'wide': s == 'Supersaw Bass'}, template=lambda s: T[s], slots=slots, out=out)
    for j in R: print(j['slot'], j['key'], j['name'], j['stats'], flush=True)
