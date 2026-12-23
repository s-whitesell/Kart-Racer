"""python3 widen.py old.pkl new.pkl old_inputs new_inputs : room for new inputs at the end of the list, which start without any influence"""
import sys, pickle, numpy as np
a, b, o, n = sys.argv[1], sys.argv[2], int(sys.argv[3]), int(sys.argv[4]); S = pickle.load(open(a, 'rb')); add = n - o
for k in 'pms':
    S[k]['pi'][0][1] = np.vstack([np.asarray(S[k]['pi'][0][1]), np.zeros((add, S[k]['pi'][0][1].shape[1]), 'f')])
    w = np.asarray(S[k]['v'][0][1]); S[k]['v'][0][1] = np.vstack([w[:o], np.zeros((add, w.shape[1]), 'f'), w[o:]])
for k, v in (('mean', 0.0), ('var', 0.05)): S[k] = np.concatenate([S[k][:o], np.full(add, v, 'f'), S[k][o:]]).astype('f')
pickle.dump(S, open(b, 'wb'))
