import numpy as np, json, random
E=np.load('E_full.npy').astype(np.float64)
V=json.load(open('kiwi_nng.json',encoding='utf8')); W=[w for _,w in V]; P={w:i for i,w in enumerate(W)}
prob=np.load('goodprob.npy')
sens_seed="섹스 성교 강간 성폭행 매춘 자살 시체 마약 포르노 누드 희롱 창녀 음란 성기 정액 자위 학살 고문 성매매 성추행 매음 음부 유방 항문 변태 동성애 학대 살해 참수 낙태 도박 히로뽕 대마초 필로폰 나체 알몸 성욕 정사 불륜 간통 첩 노예 흑인 백인 장애인 병신 쓰레기 똥 오줌 방귀 사체 시신 장례 암 에이즈 매독 임질 자해 투신 목매 독살".split()
sens=[P[w] for w in sens_seed if w in P]
S=E@E[sens].T
sensmax=S.max(1)
blocked=set(sens)
for j in sens:
    o=np.argsort(-S[:,sens.index(j)])[:12]
    blocked|=set(int(x) for x in o if S[x,sens.index(j)]>=0.66)
subs="미친 기형 호스티스 사형 꼰대 년 놈 첩 창부 기생 매국 빨갱이 섹스 강간 성폭 매춘 포르노 음란 성기 창녀 자살 깜둥 병신 성매 성추 마약 살해 시체 시신 학살 나체 알몸 불륜 간통 변태 오줌 똥 매독 에이즈 쪽바리 짱깨 양키 검둥 흑형 년놈 개새 새끼 씨발 좆 보지 자지 애미 애비 매춘 강도 살인 테러 고문 학대 노예".split()
for i,w in enumerate(W):
    if any(x in w for x in subs): blocked.add(i)
print(' '.join(sorted(W[i] for i in blocked if i<15000))[:3000])
single_ok=set("눈 비 꽃 집 별 달 해 산 강 불 물 빵 책 배 돈 옷 밥 술 손 발 귀 코 입 팔 몸 새 개 소 곰 말 쥐 닭 벌 꿀 떡 국 칼 총 공 길 섬 숲 땅 돌 금 꿈 잠 춤 빛 봄 차 왕 성 탑 문 창 줄 종 북 굴 늪 뱀 게 굴 콩 쌀 감 배 밤 귤 파 무 김 숯 솜 실 붓 활 덫 낫 삽 못 벽 담 방 절 탈 탑 키 침 피 땀 뼈 털 빗".split())
from kiwipiepy import Kiwi
_k=Kiwi(); nonnoun=set()
for _i in range(70488):
    _m=_k.morpheme(_i)
    if _m.tag in ('MAG','MM','NNB','XR','NP','NR','IC','MAJ','VA','VV'): nonnoun.add(_m.form)
def ok(i):
    if W[i] in nonnoun: return False
    w=W[i]
    if i in blocked: return False
    if len(w)==1: return w in single_ok
    if len(w)>5: return False
    return True
tiers={'easy':[], 'normal':[], 'hard':[]}
for i,w in enumerate(W):
    if not ok(i): continue
    if i<4500 and prob[i]>=0.68: tiers['easy'].append(w)
    elif 4500<=i<12000 and prob[i]>=0.6: tiers['normal'].append(w)
    elif 12000<=i<26000 and prob[i]>=0.55: tiers['hard'].append(w)
for k,v in tiers.items():
    print(k,len(v)); random.seed(3); print(' '.join(random.sample(v,min(150,len(v)))))
print('blocked',len(blocked))
json.dump(tiers,open('tiers.json','w',encoding='utf8'),ensure_ascii=False)
