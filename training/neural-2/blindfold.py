"""python3 blindfold.py in.pkl out.pkl : forget every reaction to other karts (their inputs lose all influence), to learn it afresh"""
import sys, pickle, numpy as np
S = pickle.load(open(sys.argv[1], 'rb')); idx = [*range(128, 148), *range(199, 256)]
for k in 'pms': w = np.array(S[k]['pi'][0][1]); w[idx] = 0; S[k]['pi'][0][1] = w
pickle.dump(S, open(sys.argv[2], 'wb'))
