import numpy as np, json
exec(open('homeval.py',encoding='utf8').read().split("ZK=[")[0])
out={}
for line in open('/home/user/WORDPZ/tools/data-src/homonyms.txt',encoding='utf8'):
    line=line.strip()
    if not line or line.startswith('#'): continue
    parts=[p.split() for p in line.split('|')]
    w=parts[0][0]
    if w not in P: continue
    senses=[]
    for s in parts[1:]:
        ids=[P[x] for x in s if x in P and x!=w]
        if ids:
            v=Q[ids].mean(0); v/=np.linalg.norm(v)
            hs=float(np.sort(Q@v)[-10:].mean())
            senses.append({'a':ids,'h':round(hs,4)})
    if len(senses)>=1: out[P[w]]=senses
json.dump(out,open('/home/user/WORDPZ/src/data/homonyms.json','w'))
print(len(out))
