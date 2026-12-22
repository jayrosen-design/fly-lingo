"""Trains the memory in tutor/memory.js on the lessons written by tutor-data.mjs.

One mLSTM layer (the matrix-memory cell of xLSTM; Beck et al. 2024, arXiv 2405.04517) reads a fly's answers one by one and says, before each
answer, how likely the fly is to get it right. That is knowledge tracing. Compared with three simpler predictors on lessons held out.

  python train-memory.py lessons.json[,more.json] memory.json [--steps 4000]

Needs jax and numpy; no GPU.
"""
import argparse, base64, json, time
import jax, jax.numpy as jnp, numpy as np

WORDS = [['re-', 'count', '-able'], ['un-', 'lock', '-able'], ['pre-', 'view', '-ing'], ['dis-', 'agree', '-ment'], ['re-', 'play', '-ed'], ['mis-', 'read', '-ing']]
PARTS = ['re-', 'un-', 'pre-', 'dis-', 'mis-', 'count', 'lock', 'view', 'agree', 'play', 'read', '-able', '-ing', '-ment', '-ed']
LEVELS = 6
ap = argparse.ArgumentParser(); ap.add_argument('lessons'); ap.add_argument('out'); ap.add_argument('--steps', type=int, default=4000); ap.add_argument('--batch', type=int, default=32); ap.add_argument('--rate', type=float, default=3e-3)
ap.add_argument('--heads', type=int, default=4); ap.add_argument('--key', type=int, default=8); ap.add_argument('--hidden', type=int, default=48); a = ap.parse_args(); HEADS, KEY, HIDDEN = a.heads, a.key, a.hidden; ALL = HEADS * KEY

lessons = [e for f in a.lessons.split(',') for e in json.load(open(f))]; N = len(lessons); T = 3 * len(lessons[0]['level'])
part = np.array([[PARTS.index(p) for t in range(T // 3) for p in WORDS[t % 6]]] * N); level = np.repeat([e['level'] for e in lessons], 3, axis=1); right = np.array([[int(c) for w in e['right'] for c in w] for e in lessons], np.float32)
one = lambda i, n: np.eye(n, dtype=np.float32)[i]; shift = lambda x: np.concatenate([np.zeros_like(x[:, :1]), x[:, :-1]], 1)
X = np.concatenate([one(part, 15), one(level, LEVELS), shift(one(part, 15)), shift(one(level, LEVELS)), shift(np.stack([right, 1 - right], -1))], -1)  # this question; the last question and how it went
held = np.arange(N) // 4 % 10 == 0; train = np.flatnonzero(~held); test = np.flatnonzero(held)  # eyesight repeats every four lessons, so whole fours are held out

def start(key):
    ks = iter(jax.random.split(key, 20)); lin = lambda i, o, b=0.0: {'w': jax.random.normal(next(ks), (i, o)) / np.sqrt(i), 'b': jnp.full(o, b)}
    return {'embed': lin(X.shape[-1], HIDDEN), 'q': lin(HIDDEN, ALL), 'k': lin(HIDDEN, ALL), 'v': lin(HIDDEN, ALL), 'input': lin(HIDDEN, HEADS), 'forget': lin(HIDDEN, HEADS, 4.0), 'output': lin(HIDDEN, ALL), 'mix': lin(ALL + HIDDEN, HIDDEN), 'answer': lin(HIDDEN, 1)}
aff = lambda x, p: x @ p['w'] + p['b']
def run(p, x):  # one lesson: x is (T, features); returns the logit of a right answer before each one
    e = jax.nn.gelu(aff(x, p['embed'])); split = lambda z: z.reshape(-1, HEADS, KEY); q, k, v = (split(aff(e, p[c])) for c in 'qkv'); i, f = aff(e, p['input']), jax.nn.log_sigmoid(aff(e, p['forget'])); o = split(jax.nn.sigmoid(aff(e, p['output'])))
    def step(s, z):
        C, n, m = s; q, k, v, i, f, o = z; m2 = jnp.maximum(f + m, i); keep, add = jnp.exp(f + m - m2), jnp.exp(i - m2)  # the stabiliser m keeps the exponentials finite
        C = keep[:, None, None] * C + add[:, None, None] * v[:, :, None] * k[:, None]; n = keep[:, None] * n + add[:, None] * k
        return (C, n, m2), o * jnp.einsum('hab,hb->ha', C, q) / jnp.maximum(jnp.abs((n * q).sum(-1)), jnp.exp(-m2))[:, None]
    _, h = jax.lax.scan(step, (jnp.zeros((HEADS, KEY, KEY)), jnp.zeros((HEADS, KEY)), jnp.full(HEADS, -30.0)), (q, k, v, i, f, o)); return aff(jax.nn.gelu(aff(jnp.concatenate([h.reshape(-1, ALL), e], -1), p['mix'])), p['answer'])[:, 0]
many = jax.vmap(run, (None, 0)); bce = lambda z, y: jnp.maximum(z, 0) - z * y + jnp.log1p(jnp.exp(-jnp.abs(z))); loss = lambda p, x, y: bce(many(p, x), y).mean()
@jax.jit
def step(p, m, v, i, x, y):
    l, d = jax.value_and_grad(loss)(p, x, y); size = jnp.sqrt(sum((z ** 2).sum() for z in jax.tree.leaves(d))); d = jax.tree.map(lambda z: z * jnp.minimum(1, 1 / size), d); rate = a.rate * jnp.minimum(1, (i + 1) / 200) * (0.5 + 0.5 * jnp.cos(jnp.pi * i / a.steps))
    m = jax.tree.map(lambda s, z: 0.9 * s + 0.1 * z, m, d); v = jax.tree.map(lambda s, z: 0.999 * s + 0.001 * z * z, v, d); return jax.tree.map(lambda w, s, z: w - rate * (s / (1 - 0.9 ** (i + 1)) / (jnp.sqrt(z / (1 - 0.999 ** (i + 1))) + 1e-8) + 1e-4 * w), p, m, v), m, v, l
check = jax.jit(loss); p = start(jax.random.key(0)); m = jax.tree.map(jnp.zeros_like, p); v = m; pick = np.random.default_rng(0); t0 = time.time()
for i in range(a.steps):
    b = pick.choice(train, a.batch); p, m, v, l = step(p, m, v, i, X[b], right[b])
    if (i + 1) % 500 == 0 or i == 0: print(f'step {i + 1}: held-out loss {check(p, X[test], right[test]):.4f}, {time.time() - t0:.0f} s', flush=True)

# ---- how good is that? simpler predictors, fitted on the same training lessons
def auc(z, y):
    if np.ptp(z) == 0: return 0.5
    r = np.empty(z.size); o = np.argsort(z.ravel(), kind='stable'); r[o] = np.arange(z.size); y = y.ravel() > 0.5; return (r[y].mean() - (y.sum() - 1) / 2) / (~y).sum()
def logistic(F, cols):  # Newton's method on a design matrix (lessons, answers, features)
    A, y = F[train][..., cols].reshape(-1, len(cols)), right[train].ravel(); w = np.zeros(len(cols))
    for _ in range(25): q = 1 / (1 + np.exp(-A @ w)); w += np.linalg.solve((A * (q * (1 - q))[:, None]).T @ A + 1e-3 * np.eye(len(cols)), A.T @ (y - q) - 1e-3 * w)
    return F[test][..., cols] @ w
def counts(group, what):  # how often `what` has happened in the same group before each answer
    out, c, rows = np.zeros((N, T), np.float32), np.zeros((N, group.max() + 1), np.float32), np.arange(N)
    for t in range(T): out[:, t] = c[rows, group[:, t]]; c[rows, group[:, t]] += what[:, t]
    return out
same = part * LEVELS + level; ones = np.ones((N, T, 1), np.float32)
F = np.concatenate([ones, one(part, 15)[..., 1:], one(level, LEVELS)[..., 1:], np.stack([np.log1p(c) for c in (counts(part, right), counts(part, 1 - right), counts(same, right), counts(same, 1 - right))], -1)], -1)
rule = np.zeros((N, T), np.float32); mem = np.full((N, 15), 0.2, np.float32); rows = np.arange(N)
for t in range(T): rule[:, t] = mem[rows, part[:, t]]; mem[rows, part[:, t]] += 0.22 * (right[:, t] - mem[rows, part[:, t]])
R = np.concatenate([ones, rule[..., None]], -1); y = right[test]; out = {}
for name, z in [('Always the average', np.full_like(y, np.log(right[train].mean() / (1 - right[train].mean())))), ("The app's memory rule, one number for each part", logistic(R, [0, 1])), ('Counts of right and wrong for each part and size (performance factors)', logistic(F, list(range(F.shape[-1])))), ('The mLSTM', np.asarray(many(p, X[test])))]:
    out[name] = {'loss': round(float(bce(z, y).mean()), 4), 'auc': round(float(auc(z, y)), 4)}; print(f'{name}: loss {out[name]["loss"]}, AUC {out[name]["auc"]}')
pack = lambda z: {'f32': base64.b64encode(np.asarray(z, '<f4').tobytes()).decode()}
json.dump({'parts': PARTS, 'heads': HEADS, 'key': KEY, 'lessons': int(len(train)), 'held': int(len(test)), 'results': out, **jax.tree.map(pack, p)}, open(a.out, 'w'))
json.dump({'part': part[0].tolist(), 'level': level[0].tolist(), 'right': right[0].astype(int).tolist(), 'logit': np.asarray(run(p, X[0])).round(5).tolist()}, open(a.out.replace('.json', '-check.json'), 'w'))
