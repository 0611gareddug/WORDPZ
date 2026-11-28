import json, numpy as np, sys, os
out=sys.argv[1]; os.makedirs(out,exist_ok=True)
E=np.load('E_full.npy').astype(np.float64)
V=json.load(open('kiwi_nng.json',encoding='utf8')); W=[w for _,w in V]; P={w:i for i,w in enumerate(W)}
sc=np.abs(E).max(1,keepdims=True)
Q=np.round(E/sc*127).astype(np.int8)
Q.tofile(f'{out}/vec.bin')
open(f'{out}/words.txt','w',encoding='utf8').write('\n'.join(W))
rel=json.load(open('rel_pairs.json'))
np.array(rel,dtype=np.uint16).tofile(f'{out}/rel.bin')
t=json.load(open('tiers.json',encoding='utf8'))
json.dump({k:[P[w] for w in v] for k,v in t.items()},open(f'{out}/tiers.json','w'))
print(len(W),Q.shape,len(rel))
