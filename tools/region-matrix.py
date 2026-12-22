"""Counts the synapses between the 16 regions the app draws, in the MaleCNS v1.0 connectome, for Dashboard 2's matrix.

  python -I region-matrix.py folder-with-the-downloads ../body/regions.js

Needs numpy and pyarrow, and the annotations and weights files named in cord-graph.py. Each neuron belongs to one region, by its published cell
type and side, or for the nerve cord by its body segment (a sensory neuron: by the nerve it comes in through). Its synapses count for that region
wherever they lie, so this is wiring between groups of cells, not between volumes of the brain.
"""
import json, sys
import numpy as np, pyarrow as pa, pyarrow.feather as feather

raw, out = sys.argv[1:3]
NAMES = ['OL-L', 'OL-R', 'CB', 'MB-L', 'MB-R', 'CX', 'AL-L', 'AL-R', 'LH-L', 'LH-R', 'SEZ', 'DN', 'T1', 'T2', 'T3', 'AB']  # as REG_SHORT in index.html
NERVE = {'ProLN': 'T1', 'ProCN': 'T1', 'ProAN': 'T1', 'PrN': 'T1', 'VProN': 'T1', 'DProN': 'T1', 'MesoLN': 'T2', 'ADMN': 'T2', 'PDMN': 'T2', 'MetaLN': 'T3', 'DMetaN': 'T3'}
def region(r):
    s, c, t = r['superclass'] or '', r['class'] or '', r['type'] or ''
    side = {'L': 0, 'R': 1}.get(r['somaSide'] or r['rootSide'])
    if s.startswith('ol_') or s == 'visual_projection': name = 'OL'
    elif c in ('Kenyon_Cell', 'MBON') or t.startswith(('PAM', 'PPL1', 'APL', 'DPM')): name = 'MB'
    elif c == 'CX': return 'CX'
    elif c in ('ALPN', 'ALLN', 'ALIN', 'ALON', 'olfactory', 'thermosensory', 'hygrosensory'): name = 'AL'
    elif s == 'cb_intrinsic' and t.startswith('LH'): name = 'LH'
    elif c in ('SEZPN', 'gustatory') or t.startswith(('GNG', 'PRW')) and s == 'cb_intrinsic': return 'SEZ'
    elif s == 'descending_neuron': return 'DN'
    elif s in ('cb_intrinsic', 'visual_centrifugal'): return 'CB'
    elif s in ('vnc_intrinsic', 'ascending_neuron', 'vnc_motor', 'vnc_efferent'): n = r['somaNeuromere'] or ''; return 'AB' if n.startswith('A') else n if n in NAMES else None
    elif s in ('vnc_sensory', 'sensory_ascending'): n = r['entryNerve'] or ''; return 'AB' if n.startswith('Ab') else NERVE.get(n)
    else: return None
    return None if side is None else f'{name}-{"LR"[side]}'

keep = ['bodyId', 'superclass', 'class', 'type', 'somaSide', 'rootSide', 'somaNeuromere', 'entryNerve']
rows = feather.read_table(f'{raw}/body-annotations-male-cns-v1.0-minconf-0.5.feather', columns=keep).to_pylist()
where = {r['bodyId']: NAMES.index(region(r)) for r in rows if region(r)}
ids = np.array(sorted(where)); at = np.array([where[i] for i in ids]); cells = np.bincount(at, minlength=16)

count = np.zeros((16, 16)); total = 0
with pa.memory_map(f'{raw}/connectome-weights-male-cns-v1.0-minconf-0.5-traced-only.feather') as f:
    file = pa.ipc.open_file(f)
    for b in range(file.num_record_batches):
        pre, post, weight = (file.get_batch(b).column(k).to_numpy(zero_copy_only=False) for k in ('body_pre', 'body_post', 'weight'))
        i, j = (np.minimum(np.searchsorted(ids, k), len(ids) - 1) for k in (pre, post)); ok = (ids[i] == pre) & (ids[j] == post); total += int(weight.sum())
        count += np.bincount(at[i[ok]] * 16 + at[j[ok]], weights=weight[ok], minlength=256).reshape(16, 16)
print('neurons', dict(zip(NAMES, cells.tolist())), 'synapses', int(count.sum()), 'of', total)
with open(out, 'w') as f:
    f.write('// Made by tools/region-matrix.py from the MaleCNS v1.0 connectome (Berg et al., 2026; CC-BY): how many neurons each region has here, and the synapses\n// from each region (row) to each region (column), in the order of REG_SHORT.\n')
    f.write(f'export default {json.dumps(dict(neurons=cells.tolist(), synapses=count.astype(int).tolist()), separators=(",", ":"))};\n')
