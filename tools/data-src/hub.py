import numpy as np
Q=np.fromfile('/home/user/WORDPZ/src/data/vec.bin',dtype=np.int8).reshape(-1,256).astype(np.float32)
Q/=np.linalg.norm(Q,axis=1,keepdims=True)
W=open('/home/user/WORDPZ/src/data/words.txt',encoding='utf8').read().split('\n'); P={w:i for i,w in enumerate(W)}
N=len(W); K=10
r=np.zeros(N,np.float32)
for a in range(0,N,2000):
    S=Q[a:a+2000]@Q.T
    for j in range(S.shape[0]): S[j,a+j]=-9
    part=np.partition(S,-K,axis=1)[:,-K:]
    r[a:a+2000]=part.mean(1)
np.save('rk10.npy',r)
print('r stats',np.percentile(r,[1,25,50,75,99]))
for lam in [0.5,1.0]:
  print('== lam',lam)
  for h in ['바다','몽둥이','학교','행복','의사','자전거','비','사과']:
    s=Q@Q[P[h]] - lam*r
    s[P[h]]=-9
    bad=[i for i,w in enumerate(W) if h in w]; s[bad]=-9
    order=np.argsort(-s); rk=np.empty(N,int); rk[order]=np.arange(1,N+1)
    print(h,'TOP',' '.join(W[i] for i in order[:14]))
    print('   ',[(w,int(rk[P[w]])) for w in ['사람','물','하늘','나무','파도','학생','사랑','우산','바퀴'] if w in P])
