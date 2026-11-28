import json
W=open('/home/user/WORDPZ/src/data/words.txt',encoding='utf8').read().split('\n'); P={w:i for i,w in enumerate(W)}
t=json.load(open('tiers3.json',encoding='utf8'))
ban=set("마누라 신음 인질 병장 미군 마담 게이 공산주의자 벙어리 앉은뱅이 거지 수감자 범행 카지노 솔로 블랙 서부 성인 아가씨 이것저것 저번 큰일 예기 영주 타자 장정 분신 불경 세례 제물 원초 유희 겉보기 도적 양주 일류 숙녀 독일인 로마인 한국인 미인 미모 시누이 시부모 황태자 타선 특급 조롱 반항 우라늄 광물 장엄 평론가 기업가 콩쿠르 명물 공동체 생태 통신 사회 인류 인간 도착 사고 기도 주인 리더 고급 성벽 배역 시각 생애 출판 설교 레이저 그래픽 액체 지도자 매장 고교 컨디션 터치 클래식 라이트 실리콘 자막 시청자 소방 질주 묘지 군복 혼란 이륙 헬스".split())
out={k:[P[w] for w in v if w not in ban] for k,v in t.items()}
print({k:len(v) for k,v in out.items()})
json.dump(out,open('/home/user/WORDPZ/src/data/tiers.json','w'))
