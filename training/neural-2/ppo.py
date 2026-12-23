"""Trains the network of js/neural.js by proximal policy optimisation: it races, and presses more often what turned out better than expected.
   python3 ppo.py out=runs/a [init=runs/b/state.pkl] minutes=60 ...      Stops and resumes freely: state.pkl in `out` is picked up again."""
import sys, os, json, subprocess, time, pickle, base64
import numpy as np, jax, jax.numpy as jnp
A = dict(out='runs/a', init='', minutes=60.0, workers=4, envs=6, T=128, lr=4e-4, lr_end=1e-4, std=0.45, std_end=0.2, ent=0.004, ent_end=0.0005, gamma=0.995, lam=0.95, epochs=3, batch=4608, clip=0.2, h1=128, h2=96,
         rail=0.25, spin=2.0, stun=0.5, box=1.0, wig=0.05, shape=0.0, near=0.0, dodge=0.0, dense=0.0, ask=0.0, hold=0.0, avg=0.997, norm=0.0025, heed=1.0, rolling=0.7, items=1.0, mixed=0.15, apart=0.5, maps='', seed=1, save=5.0, copy=0.0, warm=20)
for a in sys.argv[1:]:
    k, v = a.split('=', 1); A[k] = type(A[k])(v)
HERE = os.path.dirname(os.path.abspath(__file__)); os.makedirs(A['out'], exist_ok=True)
SHM = f"/dev/shm/kart{os.getpid()}"
W = [subprocess.Popen(['node', os.path.join(HERE, 'worker.js')], stdin=subprocess.PIPE, stdout=subprocess.PIPE, text=True) for _ in range(A['workers'])]
def ask(w, o): w.stdin.write(json.dumps(o) + '\n'); w.stdin.flush()
ask(W[0], dict(info=1)); info = json.loads(W[0].stdout.readline()); IN, EX = info['IN'], info['EX']; ROW = IN + EX; R = 9
sizes = [IN, A['h1'], A['h2'], 3]; crit = [ROW, 192, 128, 1]
def init(sizes, key, last):
    out = []
    for i, (a, b) in enumerate(zip(sizes, sizes[1:])):
        key, k = jax.random.split(key); m = np.array(jax.random.orthogonal(k, max(a, b))[:a, :b]) * (last if i == len(sizes) - 2 else 1.4); out.append([np.zeros(b, 'f'), m.astype('f')])
    return out
def mlp(p, x):
    for i, (b, w) in enumerate(p): x = x @ w + b; x = jnp.tanh(x) if i < len(p) - 1 else x
    return x
state_file = A['out'] + '/state.pkl'; src = state_file if os.path.exists(state_file) else A['init']
if src: S = pickle.load(open(src, 'rb'))
else:
    pa = init(sizes, jax.random.PRNGKey(A['seed']), 0.01); pa[-1][0][:] = [0, -1, -4]
    S = dict(p=dict(pi=pa, v=init(crit, jax.random.PRNGKey(A['seed'] + 1), 1.0)), mean=np.zeros(ROW, 'f'), var=np.ones(ROW, 'f'), count=1e-3, it=0, spent=0.0)
    S['m'] = jax.tree.map(np.zeros_like, S['p']); S['s'] = jax.tree.map(np.zeros_like, S['p']); S['k'] = 0
if src != state_file: S['spent'] = 0.0; S['seen'] = 0; S['warmed'] = 0
def loss(p, x, tip, a, lp0, adv, ret, std, ent, clip):
    y = mlp(p['pi'], x[:, :IN]); lp = logp(y, a, std); r = jnp.exp(jnp.clip(lp - lp0, -5, 5))
    pl = -jnp.mean(jnp.minimum(r * adv, jnp.clip(r, 1 - clip, 1 + clip) * adv))
    v = mlp(p['v'], x)[:, 0]; q = jax.nn.sigmoid(y[:, 1:]); H = jnp.mean(jnp.sum(jax.nn.softplus(y[:, 1:]) - y[:, 1:] * q, 1))
    over = jnp.mean(jnp.maximum(0, jnp.abs(y[:, 0]) - 1.1) ** 2) + 0.01 * jnp.mean(jnp.maximum(0, jnp.abs(y[:, 1:]) - 8) ** 2)
    past = (jnp.abs(y[:, 0]) > 1) & (y[:, 0] * tip[:, 1] > 0) & (jnp.abs(tip[:, 1]) >= 1)
    tips = jnp.mean(tip[:, 0] * (jnp.where(past, 0, (y[:, 0] - tip[:, 1]) ** 2) * 2 + jax.nn.softplus(y[:, 1]) - tip[:, 2] * y[:, 1]))
    return A['heed'] * tips + pl + 0.5 * jnp.mean((v - ret) ** 2) - ent * H + 0.05 * over, (pl, jnp.mean((v - ret) ** 2), H, jnp.mean(lp0 - lp))
def logp(y, a, std): return -0.5 * ((a[:, 0] - y[:, 0]) / std) ** 2 + jnp.sum(a[:, 1:] * y[:, 1:] - jax.nn.softplus(y[:, 1:]), 1)
@jax.jit
def update(p, m, s, k, x, tip, a, lp0, adv, ret, lr, std, ent, clip):
    p0, m0, s0 = p, m, s
    (_, aux), g = jax.value_and_grad(loss, has_aux=True)(p, x, tip, a, lp0, adv, ret, std, ent, clip)
    n = jnp.sqrt(sum(jnp.sum(q * q) for q in jax.tree.leaves(g))); g = jax.tree.map(lambda q: q * jnp.minimum(1, 0.5 / (n + 1e-6)), g); k = k + 1
    m = jax.tree.map(lambda a, b: 0.9 * a + 0.1 * b, m, g); s = jax.tree.map(lambda a, b: 0.999 * a + 0.001 * b * b, s, g)
    p = jax.tree.map(lambda q, a, b: q - lr * (a / (1 - 0.9 ** k)) / (jnp.sqrt(b / (1 - 0.999 ** k)) + 1e-5), p, m, s)
    ok = jnp.isfinite(n); keep = lambda new, old: jax.tree.map(lambda a, b: jnp.where(ok, a, b), new, old); return keep(p, p0), keep(m, m0), keep(s, s0), k, aux      # a step that is not a number is not taken
@jax.jit
def warm(p, m, s, k, *a):
    q, m, s, k, aux = update(p, m, s, k, *a); z = lambda t: dict(pi=jax.tree.map(jnp.zeros_like, t['pi']), v=t['v']); return dict(pi=p['pi'], v=q['v']), z(m), z(s), k, aux
fwd = jax.jit(lambda p, x, a, std: (logp(mlp(p['pi'], x[:, :IN]), a, std), mlp(p['v'], x)[:, 0])); val = jax.jit(lambda p, x: mlp(p['v'], x)[:, 0])
VS = 20.0                                                       # the critic works in units of this
def baked():
    """the network with the input scaling worked into its first layer: [bias row, then a row per input] per layer"""
    sd = np.maximum(np.sqrt(S['var'][:IN]), 0.05); out = []
    for i, (b, w) in enumerate(S['p']['pi']):
        b, w = np.array(b), np.array(w)
        if i == 0: w = w / sd[:, None]; b = b - S['mean'][:IN] @ w
        out.append(np.vstack([b[None], w]).astype('f'))
    return out
def unbaked(net):
    sd = np.maximum(np.sqrt(S['var'][:IN]), 0.05); out = [[m[0].copy(), m[1:].copy()] for m in net]
    out[0][0] += S['mean'][:IN] @ out[0][1]; out[0][1] *= sd[:, None]; return [[b.astype('f'), w.astype('f')] for b, w in out]
def export(file):
    num = []
    for m in S.get('avg') or baked():                           # the running mean of the weights drives far better than the latest ones
        for row in m: e = int(np.ceil(np.log2(np.abs(row).max() + 1e-9) * 256)); e = max(-32000, min(32000, e)); num.append(np.array([e], '<i2').tobytes() + np.clip(np.round(row / (2 ** (e / 256) / 127)), -127, 127).astype('i1').tobytes())
    json.dump(dict(sizes=sizes, data=base64.b64encode(b''.join(num)).decode()), open(file, 'w'))
def save():
    S.pop('kind', None); S.pop('advice', None)
    S['p'], S['m'], S['s'] = [jax.tree.map(np.asarray, S[k]) for k in 'pms']; S['k'] = int(S['k'])
    pickle.dump(S, open(state_file + '.new', 'wb')); os.replace(state_file + '.new', state_file); export(A['out'] + '/net.json')
rng = np.random.default_rng(A['seed'] + S['it']); T, E = A['T'], A['envs']; 
log = open(A['out'] + '/log.txt', 'a'); start = time.time(); spent0 = S['spent']; saved = time.time(); acc = []; hist = []
print(IN, 'inputs, from', src or 'scratch', file=log, flush=True)
def orders(**k):
    np.concatenate([m.ravel() for m in baked()]).tofile(SHM + '.w')
    for i, w in enumerate(W): ask(w, dict(dict(weights=SHM + '.w', sizes=sizes, T=T, n=E, seed=A['seed'] * 1000 + S['it'] * 10 + i, out=f'{SHM}.{i}', mixed=A['mixed'], ask=A['ask'], hold=A['hold'], dense=A['dense'], apart=A['apart'], rolling=A['rolling'], items=A['items'], maps=[float(q) for q in A['maps'].split(',')] if A['maps'] else None, rewards={k: A[k] for k in ('rail', 'spin', 'stun', 'box', 'wig', 'shape', 'near', 'dodge')}), **k))
    stat = [json.loads(w.stdout.readline()) for w in W]
    D = np.concatenate([np.fromfile(f'{SHM}.{i}', 'f') for i in range(len(W))]); return stat, D
def cut(D, E):
    one = (T + 1) * R * ROW + T * R * 7 + R; D = D.reshape(-1, one); n = len(D); c1 = (T + 1) * R * ROW; c2 = c1 + T * R * 3; kind = D[:, -R:].reshape(-1); live = kind > 0; S['kind'] = kind[live]
    pick = lambda q: np.moveaxis(q, 0, 1).reshape(q.shape[1], n * R, -1)[:, live]
    c3 = c2 + T * R; S['advice'] = pick(D[:, c3:-R].reshape(n, T, R, 3)).reshape(-1, 3); return pick(D[:, :c1].reshape(n, T + 1, R, ROW)), pick(D[:, c1:c2].reshape(n, T, R, 3)), pick(D[:, c2:c3].reshape(n, T, R, 1))[..., 0]
scaled = lambda X: np.clip((X - S['mean']) / np.maximum(np.sqrt(S['var']), 0.05), -12, 12).astype('f')
# ---- first copy the 150cc planner: it drives, then the network does while the planner says what it would have done ----
def bc_loss(p, x, a):
    y = mlp(p['pi'], x[:, :IN]); past = (jnp.abs(y[:, 0]) > 1) & (y[:, 0] * a[:, 0] > 0) & (jnp.abs(a[:, 0]) >= 1)
    return jnp.mean(jnp.where(past, 0, (y[:, 0] - a[:, 0]) ** 2) * 2) + 0.02 * jnp.mean(jnp.maximum(0, jnp.abs(y[:, 0]) - 1.1) ** 2) + jnp.mean(jax.nn.softplus(y[:, 1:]) - a[:, 1:] * y[:, 1:]) * 2
@jax.jit
def bc_step(p, m, s, k, x, a, lr):
    l, g = jax.value_and_grad(bc_loss)(p, x, a); k = k + 1; m = jax.tree.map(lambda a, b: 0.9 * a + 0.1 * b, m, g); s = jax.tree.map(lambda a, b: 0.999 * a + 0.001 * b * b, s, g)
    return jax.tree.map(lambda q, a, b: q - lr * (a / (1 - 0.9 ** k)) / (jnp.sqrt(b / (1 - 0.999 ** k)) + 1e-6), p, m, s), m, s, k, l
if A['copy'] and not S['it']:
    XS, AS = [], []; m = jax.tree.map(np.zeros_like, S['p']); s = m; k = 0; rounds = 5
    for q in range(rounds):
        t0 = time.time(); teach = [1.0, 0.6, 0.4, 0.25, 0.25][q]
        while time.time() - t0 < A['copy'] * 60 / rounds:
            S['it'] += 1; stat, D = orders(teach=teach, n=2, teacher=dict(W=32, wb=28, wc=22, wh=2), std=0.15 if q else 0.3); X, a, _ = cut(D, 2); XS.append(X[:T].reshape(-1, ROW)); AS.append(a.reshape(-1, 3))
        X = np.concatenate(XS); a = np.concatenate(AS)
        if q == 0: S['mean'], S['var'], S['count'] = X.mean(0), X.var(0), 400
        steps = [2500, 2000, 2000, 2000, 5000][q]; ls = []
        for i in range(steps): j = rng.integers(0, len(X), 2048); S['p'], m, s, k, l = bc_step(S['p'], m, s, k, scaled(X[j]), a[j], 1.5e-3 * (1 - 0.9 * i / steps if q == rounds - 1 else 1)); ls.append(l)
        print(f'copy {q} n {len(X)} loss {np.mean([float(l) for l in ls[-200:]]):.3f}', {k: round(sum(z[k]["prog"] for z in stat if k in z) / sum(z[k]["n"] for z in stat if k in z) * 20, 1) for k in {k for z in stat for k in z}}, f'{time.time() - t0:.0f}s', file=log, flush=True)
    del XS, AS, X, a; save(); export(A['out'] + '/net-copy.json')
    start = time.time(); it0 = S['it']
while S['spent'] < A['minutes'] * 60:
    f = S['spent'] / (A['minutes'] * 60); mix = lambda a, b: a * (b / a) ** f
    lr, std, ent = mix(A['lr'], A['lr_end']), mix(A['std'], A['std_end']), mix(A['ent'], A['ent_end'])
    stat, D = orders(std=std); acc += stat; t1 = time.time(); X, a, r = cut(D, E); r = r / VS; tip = S.pop('advice')
    flat = X[::4].reshape(-1, ROW); c = S['count']; k = min(1.0, 1 / (c + 1)) if c < 400 else A['norm']            # running mean and spread of the inputs
    mu = flat.mean(0); S['mean'] = S['mean'] + k * (mu - S['mean']); S['var'] = S['var'] + k * (flat.var(0) + (mu - S['mean']) ** 2 - S['var']); S['count'] = c + 1
    X = scaled(X); M = X.shape[1]
    xf = X[:T].reshape(-1, ROW); af = a.reshape(-1, 3); lp0, v = fwd(S['p'], xf, af, std); v = np.asarray(v).reshape(T, M); vl = np.asarray(val(S['p'], X[T])); lp0 = np.asarray(lp0)
    adv = np.zeros_like(v); g = 0; nxt = vl
    for t in range(T - 1, -1, -1): d = r[t] + A['gamma'] * nxt - v[t]; g = d + A['gamma'] * A['lam'] * g; adv[t] = g; nxt = v[t]
    ret = (adv + v).reshape(-1); kinds = S.pop('kind')
    for q in np.unique(kinds): z = adv[:, kinds == q]; adv[:, kinds == q] = (z - z.mean()) / (z.std() + 1e-8)      # each kind of race for itself: luck with items must not drown out the driving
    adv = adv.reshape(-1); B = A['batch']
    for _ in range(A['epochs']):
        o = rng.permutation(len(xf))
        for i in range(0, len(o) - B + 1, B): j = o[i:i + B]; S['p'], S['m'], S['s'], S['k'], aux = (warm if S.get('warmed', 0) < A['warm'] else update)(S['p'], S['m'], S['s'], S['k'], xf[j], tip[j], af[j], lp0[j], adv[j], ret[j], lr, std, ent, A['clip'])
    if A['avg']: now = baked(); f = min(A['avg'], S.get('seen', 0) / (S.get('seen', 0) + 1)); S['avg'] = [f * a + (1 - f) * b for a, b in zip(S['avg'], now)] if S.get('avg') and S.get('seen') else now; S['seen'] = S.get('seen', 0) + 1
    S['warmed'] = S.get('warmed', 0) + 1; S['it'] += 1; hist.append([float(q) for q in aux] + [time.time() - t1]); S['spent'] = spent0 + time.time() - start
    if S['it'] % 50 == 0:
        tot = {}
        for q in acc:
            for m, s in q.items():
                e = tot.setdefault(m, dict.fromkeys(s, 0)); [e.__setitem__(k, e[k] + s[k]) for k in s]
        h = np.mean(hist, 0); per = ' '.join(f"{m[:4]} {s['prog'] / s['n'] * 20:.1f}" for m, s in sorted(tot.items())); al = {k: sum(s[k] for s in tot.values()) for k in ('n', 'rail', 'spin', 'stun', 'near', 'rew')}; mins = al['n'] / 1200
        print(f"{S['it']} {S['spent'] / 60:.1f}m {al['n'] // 50} decisions/it rew {al['rew'] / al['n']:.3f} | m/s {per} | per min rail {al['rail'] / 60 / mins:.2f}s spin {al['spin'] / mins:.2f} stun {al['stun'] / mins:.2f} near {al['near'] / mins:.1f} | vloss {h[1]:.4f} ent {h[2]:.3f} kl {h[3]:.4f} upd {h[4]:.2f}s", file=log, flush=True); acc = []; hist = []
    if time.time() - saved > A['save'] * 60:
        if A['avg']: S['p']['pi'] = unbaked(S['avg']); S['m'] = jax.tree.map(np.zeros_like, S['m'])      # go on from the mean
        save(); saved = time.time(); export(f"{A['out']}/net-{round(S['spent'] / 60):03d}m.json")
save(); print('done', S['it'], file=log, flush=True)
for w in W: w.kill()
for q in os.listdir('/dev/shm'):
    if q.startswith(os.path.basename(SHM)): os.remove('/dev/shm/' + q)
