"""Traces the wiring from a real fly's eye to its visual memory cells, in the MaleCNS v1.0 connectome, for the neural reader.

  python -I eye-wiring.py folder-with-the-downloads ../reader

Needs numpy, scipy and pyarrow, and the three files named in cord-graph.py. About four minutes. Writes, for each side of the head, one row for every
visual Kenyon cell and in it one signed number for brighter and one for darker at each of the reader's 750 ommatidia, plus a summary, wiring.json.

The visual Kenyon cells are the two types known to carry mostly vision, KCg-d and KCab-p (Ganguly et al., 2024). The path starts at the cells with one copy per column of the
eye that signal brighter (Mi1) or darker (Tm1, Tm2, Tm9), and passes through every neuron of the same optic lobe, the visual projection neurons and the
central brain, but not from Kenyon cell to Kenyon cell. Each step multiplies by the share of a neuron's synapses that the connection holds, and by −1 for
GABA, glutamate and histamine. All paths of up to eight steps are added up. That is a linear sketch of what each cell sees, not a recording.
"""
import json, re, sys
import numpy as np, pyarrow as pa, pyarrow.feather as feather, scipy.sparse as sp

raw, out = sys.argv[1:3]
WEAK, STEPS, EYE = 3, 8, 750  # fewest synapses in a connection; longest path; ommatidia of the reader
VISUAL = ('KCg-d', 'KCab-p')
KNOWN = ('Mi4', 'Mi9', 'Tm20', 'C3')
SOURCES = [('Mi1',), ('Tm1', 'Tm2', 'Tm9')]
SIGN = {'acetylcholine': 1, 'gaba': -1, 'glutamate': -1, 'histamine': -1}

keep = ['bodyId', 'superclass', 'class', 'type', 'somaSide', 'somaLocation', 'assignedOlHex1', 'assignedOlHex2']
rows = feather.read_table(f'{raw}/body-annotations-male-cns-v1.0-minconf-0.5.feather', columns=keep).to_pylist()
rows = sorted((r for r in rows if r['superclass'] in ('ol_intrinsic', 'ol_sensory', 'visual_projection', 'visual_centrifugal', 'cb_intrinsic') or r['class'] == 'Kenyon_Cell'), key=lambda r: r['bodyId'])
ids = np.array([r['bodyId'] for r in rows]); part, kind, cell, side = (np.array([r[k] or '' for r in rows]) for k in ('superclass', 'class', 'type', 'somaSide'))
hexes = np.array([[np.nan if r[k] is None else r[k] for k in ('assignedOlHex1', 'assignedOlHex2')] for r in rows], float)
nt = feather.read_table(f'{raw}/body-neurotransmitters-male-cns-v1.0.feather', columns=['body', 'consensus_nt']); nt = dict(zip(nt['body'].to_pylist(), nt['consensus_nt'].to_pylist()))
sign = np.array([SIGN.get(nt.get(int(i)), 0) for i in ids], np.float32)

edges = []
with pa.memory_map(f'{raw}/connectome-weights-male-cns-v1.0-minconf-0.5-traced-only.feather') as f:
    file = pa.ipc.open_file(f)
    for b in range(file.num_record_batches):
        pre, post, weight = (file.get_batch(b).column(k).to_numpy(zero_copy_only=False) for k in ('body_pre', 'body_post', 'weight'))
        i, j = (np.minimum(np.searchsorted(ids, k), len(ids) - 1) for k in (pre, post)); ok = (weight >= WEAK) & (ids[i] == pre) & (ids[j] == post)
        edges.append(np.stack([i[ok], j[ok], weight[ok]]).astype(np.int32))
pre, post, weight = np.concatenate(edges, 1); received = np.maximum(np.bincount(post, weight, len(ids)), 1); kenyon = kind == 'Kenyon_Cell'
onto = lambda mask: np.bincount(post[mask[pre]], weight[mask[pre]], len(ids))  # synapses each neuron gets from a group
visual = onto(part == 'visual_projection'); names = lambda *starts: np.array([t.startswith(starts) for t in cell])

# the reader's ommatidia, nearest the middle first, in the order of hexLattice in reader.js; two steps along its axes are (1, 0) and (0, 1)
R = 40; spots = [(q, r) for q in range(-R, R + 1) for r in range(-R, R + 1)]; far = lambda s: round(s[0] ** 2 + s[0] * s[1] + s[1] ** 2, 6)
spots = sorted(spots, key=lambda s: (far(s), s[1], s[0]))[:EYE]

place = lambda r: r['somaLocation'] and [round(v, 2) for v in ((r['somaLocation'][0] - 48400) / 2600, 2.2 - (r['somaLocation'][1] - 27000) / 2600, -(r['somaLocation'][2] - 24000) / 2600)]  # in the app's brain panel, as in cord-graph.py
summary = {'source': 'MaleCNS v1.0 (Berg et al., 2026; CC-BY), tools/eye-wiring.py', 'fewestSynapses': WEAK, 'steps': STEPS, 'sides': {}}
for s, name in (('R', 'right'), ('L', 'left')):
    here = side == s; column = here & np.isfinite(hexes[:, 0]); q, r = hexes[:, 0] - hexes[:, 1], hexes[:, 1]  # neighbouring columns differ by (1, 0), (0, 1) or (1, 1)
    columns = np.unique(np.stack([q[column], r[column]], 1), axis=0); x, y = columns[:, 0] + columns[:, 1] / 2, columns[:, 1] * 3 ** .5 / 2
    middle = columns[np.argmin((x - x.mean()) ** 2 + (y - y.mean()) ** 2)]; at = {tuple(c): k for k, c in enumerate((columns - middle).astype(int).tolist())}; n = len(columns)

    path = ((part == 'ol_intrinsic') & here | np.isin(part, ('visual_projection', 'visual_centrifugal', 'cb_intrinsic'))) & ~kenyon; mid = np.flatnonzero(path)
    index = np.full(len(ids), -1); index[mid] = np.arange(len(mid)); start = np.zeros((len(mid), 2 * n), np.float32)
    for channel, types in enumerate(SOURCES):
        for i in np.flatnonzero(column & np.isin(cell, types)): start[index[i], channel * n + at[(int(q[i] - middle[0]), int(r[i] - middle[1]))]] = 1
    ok = path[pre] & path[post] & ~start.any(1)[index[post]]  # the starting cells keep their own signal
    step = sp.csr_matrix((sign[pre[ok]] * weight[ok] / received[post[ok]].astype(np.float32), (index[post[ok]], index[pre[ok]])), shape=(len(mid), len(mid)))
    seen = start
    for _ in range(STEPS): seen = step @ seen + start

    # a check that can fail: cells whose column is published, but which the paths do not start from, should see most from that column or one beside it
    found = {}
    for t in KNOWN:
        i = np.flatnonzero(column & (cell == t)); look = np.abs(seen[index[i]]); best = columns[(look[:, :n] + look[:, n:]).argmax(1)]; dq, dr = best[:, 0] - q[i], best[:, 1] - r[i]
        found[t] = round(float((np.maximum(np.maximum(abs(dq), abs(dr)), abs(dq + dr)) <= 1).mean()), 3)

    cells = np.concatenate([c[np.argsort(-visual[c], kind='stable')] for c in (np.flatnonzero(here & (cell == t)) for t in VISUAL)]); row = np.full(len(ids), -1); row[cells] = np.arange(len(cells))
    ok = path[pre] & (row[post] >= 0); last = sp.csr_matrix((sign[pre[ok]] * weight[ok] / received[post[ok]], (row[post[ok]], index[pre[ok]])), shape=(len(cells), len(mid))); view = last @ seen
    spot = np.array([at.get(p, -1) for p in spots]); eye = np.where(np.concatenate([spot, spot]) >= 0, view[:, np.concatenate([spot, np.where(spot >= 0, spot + n, -1)])], 0)
    top = np.abs(eye).max(1, keepdims=True); assert (top > 0).all(); np.round(eye / top * 127).astype(np.int8).tofile(f'{out}/wiring-{name}.bin')

    count = lambda m: int(m.sum()); makes = lambda mask: sorted(((t, int(w)) for t, w in ((t, weight[(row[pre] >= 0) & mask[post] & (cell[post] == t)].sum()) for t in np.unique(cell[mask]))), key=lambda p: -p[1])
    summary['sides'][name] = {'cells': len(cells), 'kenyonCells': count(kenyon & here), 'types': {t: count(cell[cells] == t) for t in VISUAL}, 'columns': n, 'ommatidiaWithColumn': count(spot >= 0), 'columnFoundAgain': found, 'pathNeurons': len(mid), 'pathConnections': int(step.nnz),
        'weightInView': round(float(np.abs(eye).sum() / np.abs(view).sum()), 3), 'synapsesFromVisual': int(visual[cells].sum()), 'synapsesFromPAM': int(onto(names('PAM'))[cells].sum()), 'synapsesFromPPL1': int(onto(names('PPL1'))[cells].sum()), 'outputs': dict(makes(kind == 'MBON')[:8])}
    print(name, json.dumps(summary['sides'][name]), flush=True); summary['sides'][name]['cellBodies'] = [place(rows[i]) for i in cells]
with open(f'{out}/wiring.json', 'w') as f: f.write(re.sub(r'\[\s+(-?[\d.]+),\s+(-?[\d.]+),\s+(-?[\d.]+)\s+\]', r'[\1, \2, \3]', json.dumps(summary, indent=1)) + '\n')
