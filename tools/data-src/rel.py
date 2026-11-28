import json, numpy as np, re, collections, random
E=np.load('E_full.npy').astype(np.float32)
V=json.load(open('kiwi_nng.json',encoding='utf8')); W=[w for _,w in V]; P={w:i for i,w in enumerate(W)}
def term(c):
    p=c.split('/'); 
    if len(p)<4: return None,None
    return p[2],p[3].replace('_',' ')
en2ko=collections.defaultdict(set)
for line in open('cn_koen.tsv',encoding='utf8'):
    r,a,b=line.rstrip('\n').split('\t')
    if r not in ('/r/Synonym','/r/RelatedTo'): continue
    la,ta=term(a); lb,tb=term(b)
    ko,en=(ta,tb) if la=='ko' else (tb,ta)
    if ko in P: en2ko[en].add(P[ko])
en2ko={e:k for e,k in en2ko.items() if len(k)<=3}
print('en words with ko',len(en2ko))
pairs={}
RW={'/r/PartOf':'part','/r/HasA':'part','/r/MadeOf':'made','/r/IsA':'isa','/r/AtLocation':'loc','/r/UsedFor':'use'}
for line in open('cn_enrel.tsv',encoding='utf8'):
    r,a,b=line.rstrip('\n').split('\t')
    _,ta=term(a); _,tb=term(b)
    if ta in en2ko and tb in en2ko:
        for x in en2ko[ta]:
            for y in en2ko[tb]:
                if x!=y: pairs[(min(x,y),max(x,y))]=RW[r]
# direct ko-ko
for line in open('cn_ko.tsv',encoding='utf8'):
    r,a,b=line.rstrip('\n').split('\t')
    _,ta=term(a); _,tb=term(b)
    if ta in P and tb in P and ta!=tb and r in ('/r/IsA','/r/PartOf','/r/Synonym','/r/SimilarTo','/r/Antonym','/r/RelatedTo'):
        x,y=P[ta],P[tb]; pairs[(min(x,y),max(x,y))]=r[3:].lower()
print('raw pairs',len(pairs))
keep=[]
for (x,y),r in pairs.items():
    c=float(E[x]@E[y])
    if len(W[x])<2 or len(W[y])<2: continue
    th={'isa':0.5,'loc':0.47,'use':0.47,'part':0.42,'made':0.42}.get(r,0.42)
    if c>=th: keep.append((x,y,r,c))
print('kept',len(keep), collections.Counter(r for *_,r,_ in keep).most_common())
random.seed(2)
for x,y,r,c in random.sample(keep,40): print(W[x],W[y],r,round(c,2))
json.dump([(x,y) for x,y,_,_ in keep],open('rel_pairs.json','w'))
for w in ['자전거','바퀴','행복','우산','나무']:
    i=P[w]; print(w,[ (W[y if x==i else x],r) for x,y,r,c in keep if i in (x,y)][:15])
