from kiwipiepy import Kiwi
import numpy as np, re, json
k=Kiwi()
H=re.compile(r'^[가-힣]{1,6}$')
V=[]
seen=set()
for i in range(70488):
    m=k.morpheme(i)
    if m.tag=='NNG' and H.match(m.form) and m.form not in seen:
        # default sense check: tokenizing the form alone yields this id
        V.append((i,m.form)); seen.add(m.form)
print('NNG vocab',len(V)); print(V[:30]); print(V[10000:10030]); print(V[-30:])
json.dump(V,open('kiwi_nng.json','w',encoding='utf8'),ensure_ascii=False)
A=[i for i,_ in V[:700]]
f=k.morpheme_similarity
S=np.array([[f(a,b) if a!=b else 1.0 for b in A] for a in A])
w=np.linalg.eigvalsh(S)[::-1]
print('eig',np.round(w[:5],2), [ (j,round(float(w[j]),4)) for j in (50,100,150,200,250,300,350,400,500,600,699)])
