"""python3 tojson.py state.pkl net.json : the game's file for a saved training state"""
import sys, json, pickle, base64, numpy as np
def dump(S, file):
    IN = S['p']['pi'][0][1].shape[0]; sd = np.maximum(np.sqrt(S['var'][:IN]), 0.05); num = []; sizes = [IN]
    for i, (b, w) in enumerate(S['p']['pi']):
        b, w = np.array(b), np.array(w); sizes.append(len(b))
        if i == 0: w = w / sd[:, None]; b = b - S['mean'][:IN] @ w
        for row in np.vstack([b[None], w]): e = int(np.ceil(np.log2(np.abs(row).max() + 1e-9) * 256)); num.append(np.array([e], '<i2').tobytes() + np.clip(np.round(row / (2 ** (e / 256) / 127)), -127, 127).astype('i1').tobytes())
    json.dump(dict(sizes=sizes, data=base64.b64encode(b''.join(num)).decode()), open(file, 'w'))
if __name__ == '__main__': dump(pickle.load(open(sys.argv[1], 'rb')), sys.argv[2])
