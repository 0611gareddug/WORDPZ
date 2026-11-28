import numpy as np
exec(open('homeval.py',encoding='utf8').read().split("ZK=[")[0])
# 뜻 벡터별 쏠림(이웃 밀집도)
def hubOf(v):
    s=Q@v; return float(np.sort(s)[-10:].mean())
HS={i:[hubOf(v) for v in sv] for i,sv in H.items()}
ZK=[(-6,.2),(-4,.8),(-2,2.6),(0,8),(2,22),(3,38),(4,57),(5,72),(6,82),(7,89),(8,93),(10,96.6),(13,98.6)]
def f(z):
    if z<=ZK[0][0]: return ZK[0][1]
    for (x0,y0),(x1,y1) in zip(ZK,ZK[1:]):
        if z<=x1: return y0+(y1-y0)*(z-x0)/(x1-x0)
    return 98.6
RF={1:97.6,2:96.6,3:95.6,4:94.4,5:93.4}
def zall(h,use):
    hv=[Q[h]]+(H.get(h,[]) if use else [])
    mask=np.array([W[h] not in x for x in W]); mask[h]=False
    Z=None
    for v in hv:
        adj=Q@v-0.5*hub
        mu,sd=adj[mask].mean(),adj[mask].std()
        z=(adj-mu)/sd
        if use:
            for i,svs in H.items():
                for sv,hs in zip(svs,HS[i]):
                    z[i]=max(z[i],(float(sv@v)-0.5*hs-mu)/sd)
        Z=z if Z is None else np.maximum(Z,z)
    Z[~mask]=-99
    return Z
def score(h,w,use):
    Z=zall(P[h],use); wi=P[w]; r=int((Z>Z[wi]).sum())+1
    return round(max(f(Z[wi]),RF.get(r,0)),1)
tests=[('겨울','눈'),('얼굴','눈'),('바다','배'),('과일','배'),('항구','배'),('강','다리'),('무릎','다리'),('녹차','차'),('운전','차'),('사죄','사과'),('과일','사과'),('저녁','밤'),('가을','밤'),('스님','절'),('인사','절'),('배','선박'),('배','과일'),('배','배꼽'),('눈','겨울'),('눈','안경'),('차','커피'),('차','도로'),('연필','눈'),('컴퓨터','배'),('냉장고','차'),('행복','밤'),('학교','말'),('의자','비')]
for h,w in tests: print(h,w,'기존',score(h,w,False),'→ 다의',score(h,w,True))
