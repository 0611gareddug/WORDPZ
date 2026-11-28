import json, numpy as np, random, time
from multiprocessing import Pool
V=json.load(open('kiwi_nng.json',encoding='utf8'))
ids=[i for i,_ in V]
random.seed(7)
A=sorted(random.sample(ids[:20000],384)+ids[:128])
A=sorted(set(A))
k=None
def init():
    global k
    from kiwipiepy import Kiwi
    k=Kiwi()
def row(i):
    f=k.morpheme_similarity
    return [1.0 if i==a else f(i,a) for a in A]
if __name__=='__main__':
    t=time.time()
    with Pool(4,initializer=init) as p:
        SVA=np.array(p.map(row,ids,chunksize=200),dtype=np.float64)
    print('SVA',SVA.shape,time.time()-t)
    pos={i:n for n,i in enumerate(ids)}
    SAA=SVA[[pos[a] for a in A]]
    SAA=(SAA+SAA.T)/2
    w,U=np.linalg.eigh(SAA)
    keep=w>1e-3
    print('kept dims',keep.sum())
    E=SVA@U[:,keep]/np.sqrt(w[keep])
    np.save('E_full.npy',E.astype(np.float32))
    # check
    init()
    errs=[]
    for _ in range(3000):
        a,b=random.sample(range(len(ids)),2)
        t1=k.morpheme_similarity(ids[a],ids[b])
        errs.append(abs(t1-float(E[a]@E[b])))
    print('abs err mean',np.mean(errs),'max',np.max(errs))
    print('norms',np.percentile(np.linalg.norm(E,axis=1),[1,50,99]))
