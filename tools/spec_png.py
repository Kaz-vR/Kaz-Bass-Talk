import sys, os; sys.path.insert(0, os.path.dirname(__file__)); import fit, lt, numpy as np
import matplotlib; matplotlib.use('Agg'); import matplotlib.pyplot as plt
fs = sys.argv[2:]; fig, ax = plt.subplots(len(fs), 1, figsize=(12, 2.6*len(fs)))
for a, f in zip(np.atleast_1d(ax), fs):
    x = lt.readwav(f); M = fit.bandsum(fit.frames(x.mean(1))); a.imshow(10*np.log10(M.T), origin='lower', aspect='auto', vmin=-60+10*np.log10(M.max()), cmap='magma'); a.set_title(os.path.basename(f), fontsize=8)
plt.tight_layout(); plt.savefig(sys.argv[1], dpi=70)
