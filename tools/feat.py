# Measures a render of the bass take (take.txt): one row of features per WAV.
import numpy as np, struct, sys, json
SR = 48000
def readwav(p):
    d = open(p, 'rb').read(); i = d.find(b'data'); n = struct.unpack('<I', d[i+4:i+8])[0]
    fmt = struct.unpack('<H', d[20:22])[0]; bits = struct.unpack('<H', d[34:36])[0]
    if fmt == 3: x = np.frombuffer(d[i+8:i+8+n], '<f4')
    else: x = np.frombuffer(d[i+8:i+8+n], '<i2').astype(np.float32) / 32768
    x = x[: len(x)//2*2].reshape(-1, 2).astype(np.float64)
    x[~np.isfinite(x)] = 0
    return x
def seg(x, a, b): return x[int(a*SR):int(b*SR)]
def db(v): return 10*np.log10(max(v, 1e-20))
def spec(m):
    w = np.hanning(len(m)); f = np.abs(np.fft.rfft(m*w))**2; fr = np.fft.rfftfreq(len(m), 1/SR); return fr, f
def bands(m):
    fr, f = spec(m); tot = f.sum() + 1e-20
    b = lambda lo, hi: f[(fr >= lo) & (fr < hi)].sum() / tot
    cen = (fr*f).sum()/tot
    return dict(sub=b(20, 90), low=b(90, 200), lowmid=b(200, 450), mid=b(450, 2000), harsh=b(2000, 5000), air=b(5000, 20000), centroid=cen)
def feats(p):
    x = readwav(p); m = x.mean(1)
    if len(m) < 30*SR: return None
    out = {}
    peak = np.abs(x).max(); out['peak_db'] = db(peak**2)
    held = seg(m, 12.3, 19.8); out['held_rms_db'] = db((held**2).mean())
    if (held**2).mean() < 1e-9: return {'silent': True}
    out['dc'] = float(abs(x.mean()))
    for k, v in bands(held).items(): out['A1_'+k] = v
    for k, v in bands(seg(m, 4.3, 5.8)).items(): out['C2_'+k] = v
    for k, v in bands(seg(m, 8.3, 9.8)).items(): out['G2_'+k] = v
    # movement on the long note: band envelopes every 20 ms
    hop = int(0.02*SR); fr_ = np.fft.rfftfreq(2048, 1/SR); E = []
    for i in range(int(12.2*SR), int(19.8*SR) - 2048, hop):
        f = np.abs(np.fft.rfft(m[i:i+2048]*np.hanning(2048)))**2
        E.append([f[(fr_>=lo)&(fr_<hi)].sum()+1e-12 for lo, hi in [(20,150),(150,600),(600,2500),(2500,10000)]])
    E = 10*np.log10(np.array(E))
    out['move_low'] = float(E[:,1].std()); out['move_mid'] = float(E[:,2].std()); out['move_high'] = float(E[:,3].std())
    # beating: dominant modulation rate of the 150-2500 Hz envelope
    env = np.log10(10**(E[:,1]/10) + 10**(E[:,2]/10)); env = env - env.mean()
    ms = np.abs(np.fft.rfft(env*np.hanning(len(env)))); mf = np.fft.rfftfreq(len(env), 0.02)
    k = (mf > 0.2) & (mf < 12); out['beat_hz'] = float(mf[k][ms[k].argmax()]) if k.any() else 0; out['beat_strength'] = float(ms[k].max()/ (ms[1:].sum()+1e-9)) if k.any() else 0
    # width
    hp = lambda s: s  # broadband
    L, R = seg(x[:,0], 12.3, 19.8), seg(x[:,1], 12.3, 19.8)
    out['corr'] = float(np.corrcoef(L, R)[0,1]) if L.std() > 0 and R.std() > 0 else 1.0
    # attack time on the first note (to 90 % of its max envelope)
    a = np.abs(seg(m, 0, 2.0)); env1 = np.convolve(a, np.ones(240)/240, 'same'); mx = env1.max()+1e-12
    out['attack_ms'] = float(np.argmax(env1 >= 0.9*mx)/SR*1000)
    # tail after the long note (time to fall 40 dB below its held level)
    t = seg(m, 20.0, 23.0); te = np.convolve(t**2, np.ones(480)/480, 'same'); lvl = (held**2).mean()
    below = np.where(te < lvl*1e-4)[0]; out['tail_ms'] = float(below[0]/SR*1000) if len(below) else 3000.0
    # touch: velocity 127 vs 60 levels (notes at 23 and 27)
    v127 = (seg(m, 23.05, 23.9)**2).mean(); v60 = (seg(m, 27.05, 27.9)**2).mean(); out['touch_db'] = db(v127) - db(v60)
    out['touch_bright'] = bands(seg(m, 23.05, 23.9))['centroid'] - bands(seg(m, 27.05, 27.9))['centroid']
    return out
if __name__ == '__main__':
    items = json.load(open(sys.argv[1])); res = {}
    for it in items:
        try: res[it['wav']] = feats(it['wav'])
        except Exception as e: res[it['wav']] = {'error': str(e)}
    json.dump(res, open(sys.argv[2], 'w'))
    print(len(res))
