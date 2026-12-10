# 오늘 밤의 용의자

친구 1~4명이 휴대폰 브라우저로 함께 하는 2D 실시간 머더미스터리 게임 (첫 플레이 가능 버전).

**플레이: https://tonight-suspect.onrender.com** (무료 서버라 첫 접속은 1분쯤 걸릴 수 있습니다)

## 실행

```bash
npm install
npm run dev          # 서버(3001) + 클라이언트(5173) 동시 실행
```

- PC: http://localhost:5173
- 휴대폰: 같은 와이파이에서 `http://<PC의 IP>:5173` (Vite가 터미널에 Network 주소를 보여 줌)
- 배포형 실행: `npm run build && npm start` → http://localhost:3001 하나로 서빙

### AI 증인
`server/.env.example`을 `server/.env`로 복사하고 `ANTHROPIC_API_KEY`를 넣으면 벨보이가 `claude-haiku-5-5`로 대답합니다.
키가 없거나 호출이 실패하면 사건 JSON의 키워드 답변(fallback)으로 대답하므로 키 없이도 게임이 돌아갑니다.
서버 시작 로그와 `GET /api/health`의 `witness` 값(`ai` / `fallback`)으로 어느 쪽인지 확인할 수 있습니다.

## 배포 (Render)
`render.yaml` 블루프린트로 배포합니다. Render 대시보드에서 이 저장소를 Blueprint로 연결하면
`npm install && npm run build` → `npm start`로 서버 하나가 게임 서버와 화면을 함께 서빙합니다.
`ANTHROPIC_API_KEY`는 배포 때 입력(비워 두면 fallback 답변). 무료 인스턴스는 15분간 접속이 없으면 잠들고,
깨어날 때 1분 정도 걸리며 진행 중이던 방은 사라집니다.
Render GitHub 앱이 이 저장소에 설치되어 있어서 `main`에 push하면 자동으로 다시 배포됩니다.

## 구조

```
shared/          서버·클라이언트 공용 타입(GameView 등)과 지도 규칙(이동·인접·경로)
server/
  cases/cheongun.json   사건 데이터 (지도·인물·증거·범인 행동·증인·되감기·진상)
  src/caseTypes.ts      사건 JSON 형식 + 로드 시 검증
  src/game.ts           Room: 진행·검증·플레이어별 view 생성
  src/witness.ts        AI 증인 (Anthropic SDK 스트리밍 + fallback)
  src/index.ts          Express + Socket.IO
client/src/
  App.tsx               연결·재접속·화면 전환
  components/           Entry, Lobby, RoleScreen, SearchScreen, MeetingScreen, VoteScreen, EndScreen, MapView …
```

## 설계 원칙
- **서버만 진행**: 클라이언트는 `move`, `investigate`, `witness:ask` 같은 의도만 보내고 서버가 검증.
- **비밀은 당사자에게만**: `Room.buildView(player)`가 플레이어마다 따로 view를 만듦. 남의 비밀·범인 여부·남이 찾은 증거 내용·다른 구역 사람 위치는 전송되지 않음.
- **재접속**: 같은 방 코드+닉네임으로 들어오면 자리 복구(브라우저가 기억해서 새로고침 시 자동). 방장이 끊기면 다른 사람에게 방장 이전.
- **사건 교체**: `CASE_ID=다른파일명 npm run dev`. 새 사건은 `cheongun.json`과 같은 형식이면 되고, 서버 시작 시 좌표·참조 오류를 검사함.

## 규칙 요약
lobby → role → 1차 수사(150초) → 회의(180초, 방장 넘기기 가능) → 2차 수사(150초) → 지목 → 진상 공개
- 증거 `?`는 같은 구역 8방향 인접에서 조사. 먼저 조사한 사람만 내용을 앎.
- 회의에서 공개한 증거만 모두에게 보임. 특정 증거가 공개되면 그 시각 되감기 장면이 열림.
- 증인은 수사마다 1인 1회. 답은 회의 때 모두에게 공개. 첫 질문자는 '벨보이 진술 메모'를 얻음.
- 최다 득표자가 범인이면 탐정단 승리, 아니면(동점 포함) 범인 승리.
