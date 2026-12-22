"""Trains the teacher models in tutor/ on the lessons written by tutor-data.mjs.

A Decoupled Decision Transformer (Wang et al. 2026, arXiv 2601.15953), small enough for a page: the Transformer reads the lesson so far,
and the latest return-to-go only scales and shifts its last layer norm. It learns to name the print size that was shown next, given the
return that followed. Asking it for a high return then makes it teach like the lessons that went well.

  python train-tutor.py lessons.json[,more.json] weights.json --aim learning|dopamine [--relative] [--discount 0.95] [--steps 2500]

Needs jax and numpy; no GPU. tutor/README.md describes what it learns and how well.
"""
import argparse, base64, json, time
import jax, jax.numpy as jnp, numpy as np

WORDS, LEVELS, TURNS = 6, 6, 96
WIDTH, HEADS, LAYERS, INNER = 48, 4, 2, 96

ap = argparse.ArgumentParser(); ap.add_argument('lessons'); ap.add_argument('out')
ap.add_argument('--aim', choices=['learning', 'dopamine'], required=True); ap.add_argument('--relative', action='store_true', help='measure each return against the average for flies with the same eyesight')
ap.add_argument('--value', action='store_true', help='replace the returns, which are mostly luck, by a learned estimate of what each size was worth to that fly at that moment, against the average size (after Yamagata et al. 2023, Q-learning Decision Transformer)')
ap.add_argument('--discount', type=float, default=1.0, help='how much the word after next counts, against the next one: credit goes to the choices that earned it')
ap.add_argument('--steps', type=int, default=2500); ap.add_argument('--batch', type=int, default=64); ap.add_argument('--rate', type=float, default=1e-3); ap.add_argument('--seed', type=int, default=0)
a = ap.parse_args()

lessons = [e for f in a.lessons.split(',') for e in json.load(open(f))]
N = len(lessons); word = np.tile(np.arange(TURNS) % WORDS, (N, 1)); level = np.array([e['level'] for e in lessons])
right = np.array([[[int(c) for c in w] for w in e['right']] for e in lessons], np.float32)
gain = np.array([e['dopamine' if a.aim == 'dopamine' else 'learned'] for e in lessons], np.float32)
eyes = np.array([e['distance'] for e in lessons]); togo = gain.copy()
for t in range(TURNS - 2, -1, -1): togo[:, t] += a.discount * togo[:, t + 1]
if a.relative:  # a sharp-eyed fly learns more whoever teaches it, so returns are compared within an eyesight, turn by turn
    for d in np.unique(eyes): togo[eyes == d] -= togo[eyes == d].mean(0)
held = np.arange(N) // 4 % 10 == 0  # eyesight repeats every four lessons, so whole fours are held out
def worth(steps=8000, batch=2048, hidden=96):  # Q-learning. It may see the fly's eyesight; the teacher never does.
    r = gain / gain.std(); eye = np.searchsorted(np.unique(eyes), eyes); rows = np.arange(N); seen = np.zeros((N, TURNS + 1, WORDS, LEVELS), np.float32); got = np.zeros_like(seen)
    for t in range(TURNS): seen[:, t + 1] = seen[:, t]; got[:, t + 1] = got[:, t]; seen[rows, t + 1, t % WORDS, level[:, t]] += 1; got[rows, t + 1, t % WORDS, level[:, t]] += right[:, t].mean(1)
    def state(i, t):
        s, g, k = seen[i, t], got[i, t], len(i); return np.concatenate([np.eye(4, dtype=np.float32)[eye[i]], np.eye(WORDS, dtype=np.float32)[t % WORDS], (t / TURNS)[:, None].astype(np.float32), np.sqrt(s).reshape(k, -1), np.where(s > 0, g / np.maximum(s, 1), 0.25).reshape(k, -1), np.sqrt(s[np.arange(k), t % WORDS]), np.sqrt(s.sum(1))], 1)
    ks = jax.random.split(jax.random.key(0), 3); lin = lambda k, i, o: {'w': jax.random.normal(k, (i, o)) / np.sqrt(i), 'b': jnp.zeros(o)}; size = state(rows[:1], np.zeros(1, int)).shape[1]
    p = [lin(ks[0], size, hidden), lin(ks[1], hidden, hidden), lin(ks[2], hidden, LEVELS)]; f = lambda x, l: x @ l['w'] + l['b']; Q = jax.jit(lambda p, x: f(jax.nn.gelu(f(jax.nn.gelu(f(x, p[0])), p[1])), p[2]))
    @jax.jit
    def step(p, slow, m, v, i, x, chosen, reward, after, last):
        goal = reward + a.discount * jnp.where(last, 0, Q(slow, after).max(-1)); d = jax.grad(lambda p: ((jnp.take_along_axis(Q(p, x), chosen[:, None], 1)[:, 0] - goal) ** 2).mean())(p); rate = 2e-3 * jnp.minimum(1, (i + 1) / 200) * (0.5 + 0.5 * jnp.cos(jnp.pi * i / steps))
        m = jax.tree.map(lambda s, z: 0.9 * s + 0.1 * z, m, d); v = jax.tree.map(lambda s, z: 0.999 * s + 0.001 * z * z, v, d); p = jax.tree.map(lambda w, s, z: w - rate * (s / (1 - 0.9 ** (i + 1)) / (jnp.sqrt(z / (1 - 0.999 ** (i + 1))) + 1e-8) + 1e-4 * w), p, m, v)
        return p, jax.tree.map(lambda s, w: 0.995 * s + 0.005 * w, slow, p), m, v
    slow = p; m = jax.tree.map(jnp.zeros_like, p); v = m; pick = np.random.default_rng(0); train = np.flatnonzero(~held)
    for i in range(steps): b, t = pick.choice(train, batch), pick.integers(0, TURNS, batch); p, slow, m, v = step(p, slow, m, v, i, state(b, t), level[b, t], r[b, t], state(b, t + 1), t == TURNS - 1)
    q = np.stack([np.asarray(Q(p, state(rows, np.full(N, t)))) for t in range(TURNS)], 1) * gain.std(); return np.take_along_axis(q, level[..., None], 2)[..., 0] - q.mean(2)
if a.value: togo = worth()
scale = float(togo.std()); togo = togo / scale

one = lambda i, n: np.eye(n, dtype=np.float32)[i]
shift = lambda x: np.concatenate([np.zeros_like(x[:, :1]), x[:, :-1]], 1)
X = np.concatenate([one(word, WORDS), shift(one(word, WORDS)), shift(one(level, LEVELS)), shift(right)], -1)

def start(key):
    keys = iter(jax.random.split(key, 100))
    lin = lambda i, o, s=1.0: {'w': jax.random.normal(next(keys), (i, o)) * s / np.sqrt(i), 'b': jnp.zeros(o)}
    ln = lambda: {'g': jnp.ones(WIDTH), 'b': jnp.zeros(WIDTH)}
    return {'input': lin(X.shape[-1], WIDTH), 'place': jax.random.normal(next(keys), (TURNS, WIDTH)) * 0.02,
            'layers': [{'norm1': ln(), 'norm2': ln(), 'q': lin(WIDTH, WIDTH), 'k': lin(WIDTH, WIDTH), 'v': lin(WIDTH, WIDTH), 'out': lin(WIDTH, WIDTH, 0.3), 'up': lin(WIDTH, INNER), 'down': lin(INNER, WIDTH, 0.3)} for _ in range(LAYERS)],
            'wish': lin(1, 32), 'steer': lin(32, 2 * WIDTH, 0.01), 'size': lin(WIDTH, LEVELS, 0.1)}

aff = lambda x, p: x @ p['w'] + p['b']
def norm(x): m = x.mean(-1, keepdims=True); return (x - m) / jnp.sqrt(((x - m) ** 2).mean(-1, keepdims=True) + 1e-5)
def scores(p, x, g, key=None):
    drop = lambda v, k: v if key is None else v * jax.random.bernoulli(jax.random.fold_in(key, k), 0.9, v.shape) / 0.9
    B, T, _ = x.shape; mask = jnp.tril(jnp.ones((T, T), bool)); h = aff(x, p['input']) + p['place'][:T]
    for i, L in enumerate(p['layers']):
        n = norm(h) * L['norm1']['g'] + L['norm1']['b']; q, k, v = (aff(n, L[c]).reshape(B, T, HEADS, -1).transpose(0, 2, 1, 3) for c in 'qkv')
        e = jnp.where(mask, q @ k.transpose(0, 1, 3, 2) / np.sqrt(WIDTH // HEADS), -1e9)
        h = h + drop(aff((jax.nn.softmax(e) @ v).transpose(0, 2, 1, 3).reshape(B, T, WIDTH), L['out']), 2 * i)
        h = h + drop(aff(jax.nn.gelu(aff(norm(h) * L['norm2']['g'] + L['norm2']['b'], L['up'])), L['down']), 2 * i + 1)
    c = aff(jax.nn.gelu(aff(g[..., None], p['wish'])), p['steer'])
    return aff(norm(h) * (1 + c[..., :WIDTH]) + c[..., WIDTH:], p['size'])
def loss(p, x, g, y, key=None): return -jnp.take_along_axis(jax.nn.log_softmax(scores(p, x, g, key)), y[..., None], -1).mean()

@jax.jit
def step(p, m, v, i, x, g, y, key):
    l, d = jax.value_and_grad(loss)(p, x, g, y, key); size = jnp.sqrt(sum((z ** 2).sum() for z in jax.tree.leaves(d))); d = jax.tree.map(lambda z: z * jnp.minimum(1, 1 / size), d)
    rate = a.rate * jnp.minimum(1, (i + 1) / 200) * (0.5 + 0.5 * jnp.cos(jnp.pi * i / a.steps))
    m = jax.tree.map(lambda s, z: 0.9 * s + 0.1 * z, m, d); v = jax.tree.map(lambda s, z: 0.999 * s + 0.001 * z * z, v, d)
    p = jax.tree.map(lambda w, s, z: w - rate * (s / (1 - 0.9 ** (i + 1)) / (jnp.sqrt(z / (1 - 0.999 ** (i + 1))) + 1e-8) + 1e-3 * w), p, m, v)
    return p, m, v, l
check = jax.jit(loss)

key = jax.random.key(a.seed); p = start(key); zero = lambda: jax.tree.map(jnp.zeros_like, p); m, v = zero(), zero(); pick = np.random.default_rng(a.seed); train = np.flatnonzero(~held); t0 = time.time()
for i in range(a.steps):
    b = pick.choice(train, a.batch); p, m, v, l = step(p, m, v, i, X[b], togo[b], level[b], jax.random.fold_in(key, i))
    if (i + 1) % 1000 == 0 or i == 0:
        t = np.flatnonzero(held); mix = pick.permutation(t)
        print(f'step {i + 1}: held-out loss {check(p, X[t], togo[t], level[t]):.4f}, with another lesson\'s return {check(p, X[t], togo[mix], level[t]):.4f}, {time.time() - t0:.0f} s', flush=True)

pack = lambda z: {'f32': base64.b64encode(np.asarray(z, '<f4').tobytes()).decode()}
q = np.quantile(togo, [0.5, 0.75, 0.9, 0.97], axis=0)
json.dump({'aim': a.aim, 'relative': a.relative, 'value': a.value, 'discount': a.discount, 'lessons': N, 'width': WIDTH, 'heads': HEADS, 'unit': scale, **jax.tree.map(pack, p), 'wanted': {n: pack(r) for n, r in zip(['0.5', '0.75', '0.9', '0.97'], q)}}, open(a.out, 'w'))
x, g = X[:2], togo[:2]; json.dump({'x': [{'word': word[i].tolist(), 'level': level[i].tolist(), 'right': right[i].astype(int).tolist()} for i in range(2)], 'togo': np.asarray(g).tolist(), 'scores': np.asarray(scores(p, x, g)).tolist()}, open(a.out.replace('.json', '-check.json'), 'w'))
