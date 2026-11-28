import json, numpy as np, random
W=open('/home/user/WORDPZ/src/data/words.txt',encoding='utf8').read().split('\n'); P={w:i for i,w in enumerate(W)}
sub=json.load(open('subcnt.json',encoding='utf8'))
prob=np.load('goodprob.npy')
old=json.load(open('tiers.json',encoding='utf8'))
allowed=set(old['easy'])|set(old['normal'])|set(old['hard'])  # 이미 부적절 단어·기능어가 걸러진 후보
# tiers2.py의 필터를 다시 쓰기 위해 넓은 후보도 생성
exec(open('tiers2.py',encoding='utf8').read().split("tiers={'easy'")[0])  # ok(), blocked, nonnoun 정의
cand=[i for i,w in enumerate(W) if ok(i)]
def sc(w): return sub.get(w,0)
easy=[W[i] for i in cand if sc(W[i])>=40 and prob[i]>=0.6 and i<8000]
normal=[W[i] for i in cand if 12<=sc(W[i]) and prob[i]>=0.58 and W[i] not in easy and i<15000]
hard=[W[i] for i in cand if W[i] in allowed and W[i] not in easy and W[i] not in normal and (sc(W[i])>=10 or i<9000) and prob[i]>=0.6]
for n,t in [('easy',easy),('normal',normal),('hard',hard)]:
    random.seed(5); print(n,len(t)); print(' '.join(random.sample(t,min(100,len(t)))))
json.dump({'easy':easy,'normal':normal,'hard':hard},open('tiers3.json','w',encoding='utf8'),ensure_ascii=False)
com=np.zeros(len(W),np.uint8)
for i,w in enumerate(W):
    c=sc(w)
    if c>=30 or i<1500: com[i]=2
    elif c>=10 or i<3500: com[i]=1
print('common2',int((com==2).sum()),'common1',int((com==1).sum()))
com.tofile('/home/user/WORDPZ/src/data/common.bin')
