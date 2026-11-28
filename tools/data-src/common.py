import json, numpy as np
W=open('/home/user/WORDPZ/src/data/words.txt',encoding='utf8').read().split('\n'); P={w:i for i,w in enumerate(W)}
cnt={}
for rank,line in enumerate(open('dl/ko_50k.txt',encoding='utf8')):
    w,c=line.split()
    if w in P and w not in cnt: cnt[w]=(int(c),rank)
print('vocab words in subtitles:',len(cnt))
cs=sorted(cnt.items(),key=lambda x:-x[1][0])
for th in (200,100,50,20,10):
    print(th, sum(1 for w,(c,r) in cnt.items() if c>=th))
print([w for w,_ in cs[2000:2040]])
print([w for w,_ in cs[5000:5040]])
print([w for w,_ in cs[8000:8040]])
json.dump({w:c for w,(c,r) in cnt.items()},open('subcnt.json','w',encoding='utf8'),ensure_ascii=False)
