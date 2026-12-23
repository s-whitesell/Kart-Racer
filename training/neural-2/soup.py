"""python3 soup.py base.pkl out.pkl a.json b.json ... : a training state that starts from the mean of several exported networks"""
import sys, json, pickle, base64, numpy as np
def net(f):
    q = json.load(open(f)); raw = np.frombuffer(base64.b64decode(q['data']), 'i1'); k = 0; out = []
    for a, b in zip(q['sizes'], q['sizes'][1:]):
        m = np.zeros((a + 1, b), 'f')
        for i in range(a + 1): e = np.frombuffer(raw[k:k + 2].tobytes(), '<i2')[0]; m[i] = raw[k + 2:k + 2 + b] * (2 ** (e / 256) / 127); k += 2 + b
        out.append(m)
    return out
S = pickle.load(open(sys.argv[1], 'rb')); nets = [net(f) for f in sys.argv[3:]]; mean = [sum(q) / len(nets) for q in zip(*nets)]
IN = len(mean[0]) - 1; sd = np.maximum(np.sqrt(S['var'][:IN]), 0.05); pi = [[m[0].copy(), m[1:].copy()] for m in mean]
pi[0][0] += S['mean'][:IN] @ pi[0][1]; pi[0][1] *= sd[:, None]; S['p']['pi'] = [[b.astype('f'), w.astype('f')] for b, w in pi]
S['m'] = [np.zeros_like(q) for q in S['m']] if isinstance(S['m'], list) else S['m']; S['avg'] = None; pickle.dump(S, open(sys.argv[2], 'wb'))
