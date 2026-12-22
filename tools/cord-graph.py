"""Cuts the leg-walking circuit out of the MaleCNS v1.0 connectome for train-cord.py.

  python -I cord-graph.py folder-with-the-downloads graph-folder

Needs numpy and pyarrow, and three files from Janelia (CC-BY), 565 MB in all, from male-cns.janelia.org/download:
  body-annotations-male-cns-v1.0-minconf-0.5.feather
  body-neurotransmitters-male-cns-v1.0.feather
  connectome-weights-male-cns-v1.0-minconf-0.5-traced-only.feather

Taken: the legs' position and touch sensors, every neuron descending from the brain, the nerve cord's own and ascending neurons, and the leg
motor neurons. A connection counts from 10 synapses up. A neuron stays if it lies on some path from a sensor or a descending neuron to a motor neuron.
"""
import collections, json, os, sys
import numpy as np, pyarrow as pa, pyarrow.feather as feather

raw, out = sys.argv[1:3]; os.makedirs(out, exist_ok=True); AT_LEAST = 10; TIERS = 'SDAIM'  # sensory, descending, ascending, intrinsic, motor
SEGMENT = {'ProLN': 0, 'ProCN': 0, 'ProAN': 0, 'VProN': 0, 'DProN': 0, 'MesoLN': 1, 'MetaLN': 2}  # leg nerves, by the segment they enter
def tier(r):
    s = r['superclass']
    if s == 'vnc_motor' and r['subclass'] in ('fl', 'ml', 'hl'): return 'M'
    if s == 'vnc_sensory' and r['entryNerve'] in SEGMENT and r['class'] in ('mechanosensory_proprioceptive', 'mechanosensory_tactile'): return 'S'
    return {'descending_neuron': 'D', 'vnc_intrinsic': 'I', 'ascending_neuron': 'A'}.get(s)
COLUMNS = ['bodyId', 'superclass', 'class', 'subclass', 'type', 'entryNerve', 'somaNeuromere', 'rootSide', 'somaSide', 'somaLocation']
rows = {r['bodyId']: r for r in feather.read_table(f'{raw}/body-annotations-male-cns-v1.0-minconf-0.5.feather', columns=COLUMNS).to_pylist() if r['bodyId'] is not None and tier(r)}
ids = np.array(sorted(rows)); T = np.array([tier(rows[i]) for i in ids]); N = len(ids)
t = feather.read_table(f'{raw}/body-neurotransmitters-male-cns-v1.0.feather', columns=['body', 'consensus_nt', 'predicted_nt']); t = t.filter(np.isin(t.column(0).to_numpy(), ids))
nt = {r['body']: r['predicted_nt'] if r['consensus_nt'] in (None, 'unclear') else r['consensus_nt'] for r in t.to_pylist()}

P, Q, W, everything = [], [], [], 0
table = pa.ipc.open_file(pa.memory_map(f'{raw}/connectome-weights-male-cns-v1.0-minconf-0.5-traced-only.feather'))
for k in range(table.num_record_batches):
    x, y, w = (table.get_batch(k).column(c).to_numpy() for c in range(3)); everything += int(w.sum()); i, j = (np.searchsorted(ids, v).clip(0, N - 1) for v in (x, y))
    m = (ids[i] == x) & (ids[j] == y) & (w >= AT_LEAST) & (x != y); P.append(i[m]); Q.append(j[m]); W.append(w[m])
P, Q, W = map(np.concatenate, (P, Q, W)); m = (T[P] != 'M') & (T[Q] != 'S') & (T[Q] != 'D'); P, Q, W = P[m], Q[m], W[m]  # what reaches the inputs, or leaves the motor neurons, is not modelled
def reach(seen, a, b):
    while True:
        new = seen.copy(); new[b[seen[a]]] = True
        if (new == seen).all(): return seen
        seen = new
keep = reach(np.isin(T, ['S', 'D']), P, Q) & reach(T == 'M', Q, P) | (T == 'M'); m = keep[P] & keep[Q]; P, Q, W = P[m], Q[m], W[m]
order = np.flatnonzero(keep); order = order[np.argsort([TIERS.index(v) for v in T[order]], kind='stable')]; new = np.zeros(N, int); new[order] = np.arange(len(order)); P, Q = new[P], new[Q]; o = np.lexsort((P, Q))

# where each cell body sits in the app's brain panel: the brain and the cord each at one scale, 8 nm voxels in, panel units out
def place(r):
    if not r['somaLocation']: return None
    x, y, z = r['somaLocation']
    if tier(r) == 'D': return [(x - 48400) / 2600, 2.2 - (y - 27000) / 2600, -(z - 24000) / 2600]
    down = (z - 75600) / 4400; return [(x - 50000) / 4400, -14 - down, -2.6 - 0.18 * down + (y - 58000) / 4400]
neurons = [{'tier': tier(r), 'nt': nt.get(int(i)), 'class': r['class'], 'type': r['type'], 'subclass': r['subclass'], 'entryNerve': r['entryNerve'], 'rootSide': r['rootSide'], 'somaSide': r['somaSide'], 'neuromere': r['somaNeuromere'], 'place': place(r)} for i in ids[order] for r in [rows[i]]]
np.savez(f'{out}/graph.npz', P=P[o].astype(np.int32), Q=Q[o].astype(np.int32), W=W[o].astype(np.int32)); json.dump(neurons, open(f'{out}/meta.json', 'w'))
print(f'{len(neurons)} neurons of the {len(rows)} considered:', dict(collections.Counter(n['tier'] for n in neurons))); print(f'{len(P)} connections, {W.sum()} synapses of the {everything} between traced neurons'); print('transmitters', dict(collections.Counter(n['nt'] for n in neurons)))
