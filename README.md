# 🎴 히든 워드 (Hidden Word)

AI가 계산한 **단어 유사도 점수**만을 단서로 상대의 비밀 단어를 추리하고, 내 단어는 끝까지 숨기는 3~6인 온라인 추리·심리 게임입니다.

- 배포 주소 (GitHub Pages 설정 후): **https://0611gareddug.github.io/WORDPZ/**
- 방 초대 링크 형식: `https://0611gareddug.github.io/WORDPZ/#방코드`

---

## 📁 폴더 구조

```
WORDPZ/
├─ docs/                    ← GitHub Pages로 배포되는 폴더 (난독화된 결과물)
│  ├─ index.html
│  ├─ firebase-config.js    ← ★ Firebase 설정값을 넣는 파일 (빌드 없이 바로 수정 가능)
│  ├─ assets/               ← 번들·난독화된 JS, 압축된 CSS
│  └─ data/                 ← 한국어 명사 사전(38,434개)·의미 벡터·관계 보정표·봉투 단어
├─ src/                     ← 원본 소스 (유지보수용, 난독화 전)
│  ├─ index.html, firebase-config.js
│  ├─ css/style.css
│  ├─ js/                   ← main, room(방·출석·방장 승계), host(게임 진행 엔진), dict(채점),
│  │                           views(화면), tutorial(모션 튜토리얼), audio(효과음·BGM), protect(소스 보호) …
│  └─ data/                 ← 사전 데이터 원본
├─ firebase/database.rules.json  ← Firebase 보안 규칙
├─ tools/
│  ├─ build.mjs             ← src → docs 빌드 (번들 + 난독화)
│  ├─ serve.mjs             ← 로컬 확인용 서버
│  └─ data-src/             ← 사전 데이터 생성 스크립트 (Python)
└─ package.json
```

> ⚠️ GitHub Pages(무료)는 **공개 저장소**에서만 동작하므로 `src/` 원본 코드도 공개됩니다.
> 원본을 숨기려면 `src/`, `tools/`를 별도의 **비공개 저장소**에 보관하고, 이 저장소에는 `docs/`만 올리세요.

---

## 🚀 1단계: GitHub Pages 배포

1. GitHub 저장소 → **Settings → Pages**
2. **Source**: `Deploy from a branch`
3. **Branch**: 배포할 브랜치(예: `main`) / 폴더 **`/docs`** 선택 → Save
4. 1~2분 후 `https://0611gareddug.github.io/WORDPZ/` 접속

Firebase를 연결하기 전에는 **로컬 테스트 모드**로 열립니다. 같은 브라우저의 여러 탭끼리만 방이 연결되며, 화면 하단에 안내 문구가 표시됩니다.

## 🔥 2단계: Firebase 연결 (온라인 멀티플레이)

1. https://console.firebase.google.com → **프로젝트 추가** (Google 애널리틱스는 꺼도 됨)
2. 왼쪽 메뉴 **빌드 → Authentication → 시작하기 → 로그인 방법 → `익명` 사용 설정**
3. **빌드 → Realtime Database → 데이터베이스 만들기** (위치: `asia-southeast1` 권장, **잠금 모드**로 시작)
4. Realtime Database → **규칙** 탭 → `firebase/database.rules.json` 내용을 붙여넣고 **게시**
5. **프로젝트 설정(⚙️) → 일반 → 내 앱 → 웹 앱(`</>`) 추가** → 표시되는 `firebaseConfig` 값 확인
6. `docs/firebase-config.js`를 열어 값을 채운 뒤 커밋·푸시:

```js
window.HW_FIREBASE_CONFIG = {
  apiKey: 'AIza…',
  authDomain: '프로젝트ID.firebaseapp.com',
  databaseURL: 'https://프로젝트ID-default-rtdb.asia-southeast1.firebasedatabase.app',
  projectId: '프로젝트ID',
  appId: '1:…:web:…',
};
```

> 이 값은 공개되어도 괜찮은 웹 앱 식별자예요. 데이터 보호는 4번의 보안 규칙이 담당합니다.
> 같은 값을 `src/firebase-config.js`에도 넣어 두면 다음 빌드 때도 유지됩니다(빌드는 기존 `docs/firebase-config.js` 값을 보존합니다).

7. (선택) Authentication → 설정 → **승인된 도메인**에 `0611gareddug.github.io`가 있는지 확인

무료 요금제(Spark)로 동시 접속 100명까지 충분히 운영할 수 있어요.

---

## 🛠 수정 후 다시 빌드하기

```bash
npm install
```

```bash
npm run build
```

- `npm run build` : 배포용 (번들 + 난독화 + 소스 보호) → `docs/`에 생성
- `npm run build:dev` : 디버깅용 (난독화·보호 기능 끔)
- `npm run serve` : http://localhost:8080 에서 `docs/` 확인

---

## 🎮 게임 규칙 요약

| 항목 | 내용 |
|---|---|
| 인원 | 3~6명 (초과 인원은 관전) · 방 코드 6자리로 입장 |
| 준비 | 인원+2개의 봉투 중 하나 선택 (명사 5개, 난이도: 쉬움/보통/어려움) |
| 라운드 | 총 2라운드, 라운드마다 봉투 속 단어 1개를 히든 워드로 지정 (1R 단어 재사용 불가) |
| 출제 순서 | 1R 추첨 · 2R 점수 낮은 순 |
| 힌트 | 한글 명사만, 차수당 최대 10개·1분(방장 조절). 입력 중에는 점수만 공개 |
| 금지 힌트 | 히든 워드 자체, 히든 워드를 포함한 단어, 이미 쓴 힌트 |
| 95% 규칙 | 95% 이상 힌트가 나오면 즉시 종료. 95%가 없으면 AI가 가장 비슷한 단어(95% 미만) 1개 추가 공개 |
| 추리 | 1분 내 답안 동시 공개 · 피스 1개로 답안 1개 추가(차수당 1개) · 띄어쓰기 무시 |
| 차수 | 정답자가 없으면 2차, 최대 3차까지 |
| 득점 | 정답자 모두 +1 · 출제자: 1차 실패 +1, 2차 실패 +2, 3차 실패 +3 (누적, 최대 6) |
| 배수·감점 | 2라운드 승점 2배 · 힌트/답안을 하나도 내지 않으면 −1 (배수 없음) |
| 승리 | 최종 승점 최고 · 동점이면 남은 피스가 많은 사람 · 그래도 같으면 공동 순위 |

## 🧠 유사도 채점 방식

- **의미적 거리·문맥적 공생**: 한국어 형태소 분석기 Kiwi의 CoNg 언어 모델 임베딩(256차원)을 복원해, 명사 38,434개를 브라우저 안에서 비교합니다. 서버나 API 키는 필요 없어요.
- **쏠림 보정(CSLS)**: 드문 단어끼리 과하게 가까워지는 현상을 줄여, 흔한 단어도 자연스러운 점수를 받게 합니다.
- **관계적 구조**: ConceptNet의 부분↔전체, 상위↔하위, 재료, 장소, 용도 관계 15,209쌍으로 점수 하한선을 보정합니다.
- **점수 곡선**: 사전 전체에서의 순위를 0.0~99.9%로 변환합니다. 1위는 99.9%, 5위는 약 97%, 10위는 약 94.6%예요.

## 🔒 보안·공정성 메모

- 히든 워드 원문은 본인 기기와 본인만 읽을 수 있는 DB 경로(`sec/{uid}`)에만 저장됩니다. 정답 판정은 해시 비교로 합니다.
- 우클릭·개발자 도구 단축키·드래그를 차단하고, 개발자 도구 감지와 코드 난독화를 적용했습니다.
- 다만 채점이 브라우저 안에서 이루어지므로, 전문 지식이 있는 사람이 작정하고 분석하는 것까지 완전히 막을 수는 없어요. 친구끼리 즐기는 용도에 적합합니다.

## 📚 데이터 출처·라이선스

- 단어 임베딩·명사 목록: [Kiwi (kiwipiepy)](https://github.com/bab2min/kiwipiepy) 모델 (LGPL-3.0 / 모델 데이터 라이선스는 해당 저장소 참고)
- 관계 데이터: [ConceptNet 5.7](https://conceptnet.io) (CC BY-SA 4.0)
- 글꼴: Google Fonts (Noto Serif KR, Noto Sans KR, Cinzel)
