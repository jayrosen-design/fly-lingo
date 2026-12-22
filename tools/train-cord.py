"""Trains the walking controller in body/cord.js on the leg circuit that cord-graph.py cut out of the MaleCNS v1.0 connectome.

The wiring is never changed. Each neuron's excitability, gain and leak are trained, and how the senses reach the sensory and descending
neurons, and how the leg motor neurons move the joints their muscles act on. First it copies the hand-written gait. Then it walks the
physics fly itself, and learns what the gait would have done from wherever it got to (DAgger, Ross et al. 2011). Then --more does the same on the
page's own task, in sessions of 12 seconds: short walks alone left states in which it trod on the spot.

  python train-cord.py graph-folder out-folder [--glutamate -1|1] [--shuffle] [--updates 4500] [--seed 0]
  python train-cord.py graph-folder out-folder --updates 0 --more 1100    goes on with a trained controller
  python train-cord.py graph-folder out-folder --updates 0    writes a trained controller's files again

Needs numpy, gcc and node. body/cord.md describes the result.
"""
import argparse, ctypes, json, os, subprocess, sys, time
import numpy as np

ap = argparse.ArgumentParser(); ap.add_argument('graph'); ap.add_argument('out'); ap.add_argument('--glutamate', type=int, default=-1, choices=[-1, 1], help='1 excites, -1 inhibits')
ap.add_argument('--shuffle', action='store_true', help='rewire: every neuron keeps its number of inputs and outputs, within each pair of tiers, but not its partners')
ap.add_argument('--updates', type=int, default=4500); ap.add_argument('--more', type=int, default=0, help='updates to add on sessions as in the page'); ap.add_argument('--seed', type=int, default=0); ap.add_argument('--rate', type=float, default=3e-3); ap.add_argument('--copy', type=float, default=0.3, help='share of the updates spent copying the gait before walking itself')
a = ap.parse_args(); HERE = os.path.dirname(os.path.abspath(__file__)); os.makedirs(a.out, exist_ok=True); rng = np.random.default_rng(a.seed); say = lambda *x: print(*x, flush=True)
B, T, STEP, WIDE = 16, 64, 0.004, 147

# ---------- the network: who synapses on whom, with what sign, and which senses and motors attach where ----------
z = np.load(f'{a.graph}/graph.npz'); meta = json.load(open(f'{a.graph}/meta.json')); pre, post, count = (z[k].copy() for k in 'PQW'); n = len(meta); tier = np.array([m['tier'] for m in meta])
if a.shuffle:
    pair = np.char.add(tier[pre], tier[post])
    for p in np.unique(pair): k = np.flatnonzero(pair == p); pre[k] = pre[rng.permutation(k)]
SIGN = {'acetylcholine': 1, 'glutamate': a.glutamate, 'gaba': -1, 'histamine': -1}  # slow or unknown transmitters have no fast effect
sign = np.array([SIGN.get(m['nt'], 0) for m in meta], np.int8); total = np.maximum(np.bincount(post, count, n), 1)
o = np.lexsort((pre, post)); pre, post, count = pre[o].astype(np.int32), post[o], count[o]; first = np.searchsorted(post, np.arange(n + 1)).astype(np.int32); weight = (sign[pre] * count / total[post]).astype(np.float32)
SEGMENT = {'ProLN': 0, 'ProCN': 0, 'ProAN': 0, 'VProN': 0, 'DProN': 0, 'MesoLN': 1, 'MetaLN': 2}; JOINT = [('Ti ', [5]), ('Acc. ti', [5]), ('Tr ', [4]), ('Acc. tr', [4]), ('Sternotr', [4]), ('Tergotr', [4]), ('Fe ', [3]), ('Ta ', [6]), ('ltm', [6, 7]), ('Sternal', [0, 1, 2]), ('Tergopl', [0, 1, 2]), ('Pleural', [0, 1, 2])]
sto, sof, mto, mof = [], [], [], []
for i, m in enumerate(meta):
    if m['tier'] == 'S' and (m['rootSide'] or m['somaSide']) in ('L', 'R'):
        leg = 2 * SEGMENT[m['entryNerve']] + ((m['rootSide'] or m['somaSide']) == 'R'); own = range(15) if m['class'] == 'mechanosensory_proprioceptive' else [14]
        for c in own: sto.append(i); sof.append(15 * leg + c)
    if m['tier'] == 'D': sto += [i] * 5; sof += [90, 91, 92, 93, 94]
    if m['tier'] == 'M' and m['somaSide'] in ('L', 'R'):
        leg = 2 * ['fl', 'ml', 'hl'].index(m['subclass']) + (m['somaSide'] == 'R'); joints = next((j for k, j in JOINT if (m['type'] or '').startswith(k)), range(8))
        for j in joints: mto.append(8 * leg + j); mof.append(i)
sto, sof, mto, mof = (np.array(v, np.int32) for v in (sto, sof, mto, mof)); say(f'{n} neurons, {len(pre)} edges, {count.sum()} synapses, {len(sto)} sense and {len(mto)} motor attachments')

class Net(ctypes.Structure): _fields_ = [(k, ctypes.c_int) for k in ('n', 'edges', 'senses', 'motors', 'channels', 'outs')] + [(k, ctypes.c_void_p) for k in ('first', 'pre', 'w', 'to', 'of', 'mto', 'mof')]
subprocess.run(['gcc', '-O3', '-march=native', '-ffast-math', '-shared', '-fPIC', '-o', f'{a.out}/kernel.so', f'{HERE}/cord-kernel.c', '-lm', '-lmvec'], check=True); lib = ctypes.CDLL(f'{a.out}/kernel.so'); at = lambda v: v.ctypes.data_as(ctypes.c_void_p)
net = Net(n, len(pre), len(sto), len(mto), 95, 48, *[v.ctypes.data for v in (first, pre, weight, sto, sof, mto, mof)])
X, R = (np.zeros((T + 1, n, B), np.float32) for _ in range(2)); S = np.zeros((T, n, B), np.float32); Y = np.zeros((T, 48, B), np.float32); A, C = (np.zeros((n, B), np.float32) for _ in range(2))

# ---------- what is trained. Gains and leaks are kept positive by training their logarithm and logit ----------
P = {'excite': rng.normal(0.1, 0.1, n), 'gain': np.log(rng.uniform(1.5, 3, n)), 'leak': np.log(STEP / 0.02 / (1 - STEP / 0.02)) + rng.normal(0, 0.3, n), 'by': rng.normal(0, 0.15, len(sto)), 'mby': rng.normal(0, 0.02, len(mto)), 'rest': np.zeros(48)}
P = {k: v.astype(np.float32) for k, v in P.items()}; M = {k: np.zeros_like(v) for k, v in P.items()}; V = {k: np.zeros_like(v) for k, v in P.items()}; updates = 0
logistic = lambda v: 1 / (1 + np.exp(-v)); real = lambda: (P['excite'], np.exp(P['gain']), logistic(P['leak']).astype(np.float32), P['by'], P['mby'], P['rest'])

def update(U, goal, mask, scale, rate):
    global updates
    e, g, l, by, mby, rest = real(); lib.forward(ctypes.byref(net), T, *map(at, (e, g, l, by, mby, rest, U, X, R, S, Y)))
    miss = (Y - goal) * scale[None, :, None] * mask[:, None]; loss = float((miss ** 2).sum() / max(mask.sum(), 1) / 48); D = (2 * miss * scale[None, :, None] / max(mask.sum(), 1) / 48).astype(np.float32); G = {k: np.zeros_like(v) for k, v in P.items()}
    lib.backward(ctypes.byref(net), T, *map(at, (e, g, l, by, mby, U, X, R, S, D, A, C, G['excite'], G['gain'], G['leak'], G['by'], G['mby'], G['rest'])))
    G['gain'] *= g; G['leak'] *= l * (1 - l); size = np.sqrt(sum(float((v ** 2).sum()) for v in G.values())); updates += 1
    if not np.isfinite(size): raise SystemExit('the slopes blew up')
    for k in P:
        d = G[k] * min(1, 1 / (size + 1e-9)); M[k] = 0.9 * M[k] + 0.1 * d; V[k] = 0.999 * V[k] + 0.001 * d * d; P[k] -= (rate * {'mby': 0.3, 'rest': 0.3}.get(k, 1) * M[k] / (1 - 0.9 ** updates) / (np.sqrt(V[k] / (1 - 0.999 ** updates)) + 1e-8)).astype(np.float32)
    return loss

# ---------- the model file for body/cord.js: edges grouped by the neuron that fires ----------
place = np.array([m['place'] or [-32.768] * 3 for m in meta]) * 1000  # thousandths of a brain panel unit; -32768 where the cell body is not known
region = np.array([11 if m['tier'] == 'D' else {'T1': 12, 'T2': 13, 'T3': 14, 'A': 15}.get((m['neuromere'] or '')[:1 if (m['neuromere'] or '').startswith('A') else 2], 255) for m in meta])  # the page's numbers for the regions
def save(name, usual, spread):
    e, g, l, by, mby, rest = real(); k = np.lexsort((post, pre)); used = k[sign[pre[k]] != 0]; parts, arrays, size = [], {}, 0
    for key, kind, v in [('from', 'u32', np.searchsorted(pre[used], np.arange(n + 1))), ('leak', 'f32', l), ('gain', 'f32', g / total), ('excite', 'f32', e), ('senseBy', 'f32', by), ('motorBy', 'f32', mby), ('rest', 'f32', rest), ('usual', 'f32', usual), ('spread', 'f32', spread), ('place', 'i16', place), ('region', 'u8', region), ('to', 'u16', post[used]), ('synapses', 'u16', count[used]), ('senseTo', 'u16', sto), ('senseOf', 'u8', sof), ('motorTo', 'u8', mto), ('motorOf', 'u16', mof), ('sign', 'i8', sign)]:
        v = np.ravel(v); b = v.astype({'u32': '<u4', 'u16': '<u2', 'i16': '<i2', 'u8': 'u1', 'i8': 'i1', 'f32': '<f4'}[kind]).tobytes(); arrays[key] = [kind, size, len(v)]; b += b'\0' * (-len(b) % 4); parts.append(b); size += len(b)
    open(f'{name}.bin', 'wb').write(b''.join(parts)); json.dump({'neurons': n, 'tiers': {t: int((tier == t).sum()) for t in 'SDAIM'}, 'edges': len(used), 'contacts': int(count[used].sum()), 'glutamate': a.glutamate, 'shuffled': a.shuffle, 'arrays': arrays}, open(f'{name}.json', 'w'))
def walk(seed, episodes, *more):
    f = f'{a.out}/walk.bin'; r = subprocess.run(['node', f'{HERE}/cord-rollout.mjs', '--out', f, '--seed', str(seed), '--episodes', str(episodes), *more], check=True, capture_output=True, text=True); return np.fromfile(f, '<f4').reshape(episodes, -1, WIDE), json.loads(r.stdout)['falls']

t0 = time.time(); spent = lambda: (time.time() - t0) / 60; gait = f'{a.graph}/gait.npy'; bank = np.load(gait) if os.path.exists(gait) else walk(9000, 48)[0]; np.save(gait, bank); feel = bank[..., :90].reshape(-1, 90); usual, spread = feel.mean(0), feel.std(0) + 1e-3; goal = bank[..., 95:143].reshape(-1, 48); P['rest'][:] = goal.mean(0)
joint = np.where(np.arange(48) % 8 == 7, 0.35, 1 / np.maximum(goal.std(0), 0.05)); scale = joint.astype(np.float32)
bank = [bank[i] for i in range(len(bank))]; log, rounds = [], 0
if not a.updates: P = dict(np.load(f'{a.out}/state.npz')); log = [0]
def study(pick, rate):
    E = np.stack(pick, -1); X[0] = 0
    for s in range(0, E.shape[0] - T + 1, T):
        U = E[s:s + T, :95].copy(); U[:, :90] = np.clip((U[:, :90] - usual[None, :, None]) / spread[None, :, None], -4, 4); U[:, 90:92] *= 10; mask = (E[s:s + T, 144] > 0.7).astype(np.float32)
        log.append(update(np.ascontiguousarray(U), E[s:s + T, 95:143], mask, scale, rate)); X[0] = X[T]
say(f'{len(bank)} walks by the gait, {spent():.1f} min')
while updates < a.updates:
    done = updates / a.updates
    fresh = len(bank) > 48; pick = [bank[i] for i in (np.concatenate([rng.integers(0, 48, B // 4), rng.integers(max(48, len(bank) - 160), len(bank), B - B // 4)]) if fresh else rng.integers(0, len(bank), B))]
    study(pick, a.rate * min(1, (updates + 1) / 100) * (1 if done < 0.7 else max(0.05, (1 - done) / 0.3)))
    if updates % 110 == 0: say(f'{spent():.1f} min, {updates} updates, miss {np.mean(log[-110:]):.4f}, mean rate {R[1:].mean():.3f}')
    if done > a.copy + 0.033 * rounds and rounds < 20:
        save(f'{a.out}/cord', usual, spread); lead = max(0, 0.6 - 0.15 * rounds); new, falls = walk(20000 + 100 * a.seed + rounds, 16, '--cord', f'{a.out}/cord', '--lead', f'{lead:.2f}', '--noise', '0.02'); bank += list(new); rounds += 1
        say(f'{spent():.1f} min, round {rounds}, gait leads {lead:.2f}: {falls} of 16 fell')
if a.more:  # every other pass is on short walks, so that it forgets nothing
    save(f'{a.out}/cord', usual, spread); own = ['--cord', f'{a.out}/cord', '--noise', '0.02']; bank += list(walk(40000 + 100 * a.seed, 16, *own)[0]); page = []
    while updates < a.more:
        if updates >= a.more * rounds / 6:
            save(f'{a.out}/cord', usual, spread); new, falls = walk(50000 + 100 * a.seed + rounds, 8, '--page', '--seconds', '12', *own); page += list(new); rounds += 1; say(f'{spent():.1f} min, {updates} updates, session round {rounds}: {falls} of 8 fell, miss {np.mean(log[-110:]):.4f}')
        done = updates / a.more; rate = a.rate / 3 * min(1, (updates + 1) / 100) * min(1, max(0.05, (1 - done) / 0.4))
        study([page[i] for i in rng.integers(max(0, len(page) - 24), len(page), B)], rate); study([bank[i] for i in rng.integers(0, len(bank), B)], rate)
save(f'{a.out}/cord', usual, spread); np.savez(f'{a.out}/state.npz', **P); say(f'done, {updates} updates, miss {np.mean(log[-110:]):.4f}')
e, g, l, by, mby, rest = real(); X[0] = 0; U = np.zeros((T, 95, B), np.float32); s = bank[-1][:T, :95]; U[:] = np.round(s, 5)[:, :, None]; U[:, :90] = np.clip((U[:, :90] - usual[None, :, None]) / spread[None, :, None], -4, 4); U[:, 90:92] *= 10
lib.forward(ctypes.byref(net), T, *map(at, (e, g, l, by, mby, rest, U, X, R, S, Y))); json.dump({'feel': np.round(s[:25], 5).tolist(), 'goal': np.round(Y[:25, :, 0].astype(float), 6).tolist()}, open(f'{a.out}/cord-check.json', 'w'))
