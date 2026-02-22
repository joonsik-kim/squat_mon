# 스쿼트 다마고치 배틀 앱

## 프로젝트 목표
웹앱으로 스쿼트를 MediaPipe로 실시간 인식하고,
운동 횟수를 경험치로 변환해서 펫을 키우고 진화시켜
다른 유저와 턴제 배틀을 하는 서비스.

## 기술 스택
- 자세 인식: MediaPipe Pose (JavaScript)
- 프론트엔드: React + Vite + Tailwind CSS
- 백엔드: Node.js + Express
- 데이터 저장: localStorage (1단계)
- 언어: JavaScript (TypeScript 사용 금지)

## 폴더 구조
squat-pet-app/
├── frontend/
│   └── src/
│       ├── components/
│       │   ├── Camera.jsx
│       │   ├── SquatCounter.jsx
│       │   ├── Pet.jsx
│       │   └── Battle.jsx
│       ├── game/
│       │   ├── petSystem.js
│       │   ├── battleSystem.js
│       │   └── expSystem.js
│       └── App.jsx
├── backend/
│   ├── routes/
│   └── server.js
├── docs/
│   └── README.md
└── CLAUDE.md

## 게임 스펙

### 스쿼트 인식
- MediaPipe Pose CDN 사용
- 무릎 각도 165도 이상 = 서있음
- 무릎 각도 90도 이하 = 스쿼트 완료
- 내려갔다 올라와야 1회 카운트

### 경험치
- 스쿼트 1회 = 10 XP
- 자세 정확도 90% 이상 = +5 XP 보너스
- 레벨업 필요 XP: 레벨 x 100

### 펫 (이모지)
- 레벨 1~5: 알
- 레벨 6~15: 아기
- 레벨 16~30: 성장기
- 레벨 31~50: 성숙기
- 레벨 51+: 완전체

### 배틀 스탯
- HP = 레벨 x 50
- 공격력 = 누적 스쿼트 횟수 / 10
- 방어력 = 연속 운동일수 x 5
- 속도 = 평균 스쿼트 정확도

## 실행 방법
- 백엔드: cd backend && node server.js (포트 3001)
- 프론트엔드: cd frontend && npm run dev (포트 5173)

## 주의사항
- 외부 이미지 사용 금지 (이모지만)
- 각자 담당 폴더 외 수정 금지
- 작업 완료 후 동작 확인 후 보고
