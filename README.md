# 🎨 마음 전시회 (Mood Gallery)

**성인 워크숍·퍼실리테이션용 실시간 기분 드로잉 아이스브레이킹.**
참여자는 스마트폰으로 4자리 방 코드를 입력해 입장하고, 60~120초 동안 지금의 기분을 한 장 그려 한 줄 제목을 붙입니다. 완성된 작품은 강사 화면(프로젝터)에 갤러리처럼 걸리고, 이모지 반응과 투표를 거쳐 3위부터 차례로 시상식까지 이어집니다.

| 1. 대기실 | 2. 그리기 | 3. 감상·투표 | 4. 시상식 |
| --- | --- | --- | --- |
| QR·방 코드로 입장, 실시간 인원 | 타이머와 함께 캔버스, 제출 즉시 액자로 | 😂 현실공감 · ☕ 힘내요 · 🔥 텐션굿 · 👏 찰떡 + 한 표 | 3위 → 2위 → 1위, 특별상 3종 |

- 참여자: 가입·설치 없이 모바일 웹 (세로 화면)
- 강사: 노트북·프로젝터용 와이드 화면 (`/host` 무대)
- 실시간 동기화: Firebase Firestore (30~200명 규모 설계)

---

## 0. 30초 요약

```bash
cd mood-gallery
npm install
npm run dev          # → http://localhost:5173
```

Firebase를 아직 연결하지 않아도 **데모 모드**로 전체 화면이 그대로 동작합니다.
(같은 브라우저의 다른 탭끼리 동기화되므로 강사 무대 + 참여자 화면을 바로 연습할 수 있어요.)

실제 수업에서 여러 기기가 함께 쓰려면 아래 **1. Firebase 연결** 5단계만 하면 됩니다.

---

## 1. Firebase 연결 (5단계 · 약 10분)

### ① 프로젝트 만들기
1. <https://console.firebase.google.com> 접속 → **프로젝트 추가**
2. 이름은 자유 (예: `mood-gallery`) → Google Analytics는 꺼도 됩니다.

### ② Firestore 데이터베이스 만들기
1. 왼쪽 메뉴 **빌드 → Firestore Database → 데이터베이스 만들기**
2. 위치: **asia-northeast3 (서울)** 권장
3. 모드는 **프로덕션 모드**로 시작 (규칙은 ④에서 붙여넣습니다)

### ③ 익명 로그인 켜기 (필수)
1. 왼쪽 메뉴 **빌드 → Authentication → 시작하기**
2. **Sign-in method → 익명(Anonymous)** → 사용 설정 → 저장

> 익명 로그인은 "강사가 방을 제어할 권한"을 구분하기 위해 씁니다. 참여자는 아무것도 가입하지 않습니다.

### ④ 웹 앱 설정 값 복사
1. 프로젝트 설정(⚙️) → **내 앱** → 웹 아이콘(`</>`)으로 앱 추가
2. 표시되는 `firebaseConfig` 값을 복사한 뒤, 아래 둘 중 하나로 넣습니다.

**방법 A — 파일 (가장 간단)**

```bash
cp src/firebase-config.example.json src/firebase-config.json
# 파일을 열어 apiKey, authDomain, projectId, appId … 를 붙여넣기
```

**방법 B — 환경변수**

```bash
cp .env.example .env.local
# VITE_FIREBASE_API_KEY=... 형태로 채우기
```

> 웹 앱 설정 값은 원래 공개되는 식별자입니다(비밀번호가 아님). 데이터 접근은 ⑤의 규칙이 지킵니다.

### ⑤ 보안 규칙 게시
1. Firestore Database → **규칙** 탭
2. 이 저장소의 [`firestore.rules`](./firestore.rules) 내용을 **전부** 붙여넣기 → **게시**

규칙 요약: 방·작품·반응은 읽기 공개, 쓰기는 자기 문서만, 단계 전환·초기화·삭제는 방을 만든 강사 계정만.

### 확인
앱 첫 화면 상단에 **`실시간 연결`** 배지가 보이면 성공입니다.
`데모 모드`가 보이면 설정 값이나 ③(익명 로그인)을 다시 확인해 주세요. 자세한 원인은 화면 상단 노란 배너에 나옵니다.

---

## 2. 배포

### GitHub Pages (자동 배포 포함)
이 저장소에는 `.github/workflows/deploy.yml` 이 들어 있어 `main` 브랜치에 푸시하면 자동 배포됩니다.

1. GitHub에서 새 저장소를 만들고 이 폴더를 올립니다.

   ```bash
   git init
   git add .
   git commit -m "마음 전시회 v1"
   git branch -M main
   git remote add origin https://github.com/<아이디>/mood-gallery.git
   git push -u origin main
   ```

2. 저장소 **Settings → Pages → Build and deployment → Source: GitHub Actions**
3. (실시간 모드로 쓰려면) **Settings → Secrets and variables → Actions** 에 아래 6개를 추가
   `VITE_FIREBASE_API_KEY`, `VITE_FIREBASE_AUTH_DOMAIN`, `VITE_FIREBASE_PROJECT_ID`,
   `VITE_FIREBASE_STORAGE_BUCKET`, `VITE_FIREBASE_MESSAGING_SENDER_ID`, `VITE_FIREBASE_APP_ID`
   — 또는 `src/firebase-config.json` 을 그대로 커밋해도 됩니다.
4. 1~2분 뒤 `https://<아이디>.github.io/mood-gallery/` 에서 열립니다.
5. Firebase 콘솔 **Authentication → Settings → 승인된 도메인** 에 `<아이디>.github.io` 를 추가하세요. (빠뜨리면 참여자 입장이 막힙니다.)

> `vite.config.ts` 는 `base: './'` 이라 하위 경로(`/mood-gallery/`)와 Vercel 루트 모두에서 그대로 동작합니다.

### Vercel
1. <https://vercel.com/new> → 이 저장소 Import
2. Framework **Vite**, Build `npm run build`, Output `dist`
3. Environment Variables 에 `VITE_FIREBASE_*` 6개 입력 → Deploy
4. Firebase **승인된 도메인** 에 `xxx.vercel.app` 추가

---

## 3. 수업에서 쓰는 순서

1. 배포된 주소를 노트북에서 엽니다.
2. 첫 화면 오른쪽 **강사 · 새 무대 열기** 탭 →
   주제(`지금 내 뇌 상태` / `점심 후 텐션` / `오늘 수업 한 컷` / 직접 입력) · 제한 시간(60/90/120초) · 강사 비밀번호(비우면 `0000`) → **새 무대 열기**
3. **대기실** 화면에서 **QR 크게 보기**를 눌러 프로젝터에 띄웁니다. 참여자는 QR을 찍거나 `주소?room=1234` 링크로 바로 들어옵니다.
4. **그리기 시작** → 타이머가 돌고, 참여자 화면이 캔버스로 바뀝니다. 제출되는 즉시 액자가 하나씩 걸립니다.
5. **그리기 마감** → **감상·투표**: 액자를 클릭하면 크게 볼 수 있고, 참여자는 폰에서 이모지 반응과 한 표를 행사합니다. (프로젝터에서 투표 진행률이 실시간으로 찹니다.)
6. **시상식으로** → **3위 발표 → 2위 → 1위 → 특별상** 순서로 버튼을 누를 때마다 무대에 공개됩니다.
7. **새 라운드 시작**: 주제만 바꿔 반복 (참여자는 그대로, 이전 그림·투표·반응은 자동 삭제)
8. **방 종료 · 데이터 비우기**: 비밀번호 확인 후 방·그림·닉네임·투표가 모두 삭제됩니다.

### 운영 팁
- **방 코드**: 방을 열 때마다 새 4자리 코드가 만들어집니다. 코드 하나로 6시간 동안 유효.
- **동시 접속**: 30~60명은 무료(Spark) 한도 안에서 충분합니다. 100명 이상 예상되면 Blaze 요금제를 권장합니다.
- **QR은 배포 주소에서만** 폰으로 열립니다(`localhost` QR은 폰에서 열리지 않아요).
- **참여자가 늦게 들어와도** 문제없습니다. 다음 라운드부터 함께 하면 됩니다.
- **네트워크가 끊기면** 화면이 잠시 멈췄다가 자동으로 다시 맞춰집니다. 그림은 제출 시점에 저장됩니다.
- **작품 저장 형식**: 캔버스를 1000px WebP로 압축해 Firestore 문서 하나에 담습니다(장당 약 30~80KB).

---

## 4. 화면별 기능

### 랜딩 (`/`)
- 참여자 입장: 4자리 코드(QR이면 자동 입력) + 닉네임 → **전시회 입장**
- 강사: 주제 프리셋 · 제한 시간 · 강사 PIN → **새 무대 열기**

### 강사 무대 (`#/host/1234`)
- 상단: 방 코드(클릭 = QR 크게 보기), 실시간 인원·작품 수, 단계 표시, 타이머, **다음 단계**
- 메뉴: QR 크게 보기 / 새 라운드 시작 / 방 종료·데이터 비우기
- 대기실: 주제·진행 안내·QR·입장자 목록
- 그리기: 남은 시간(큰 타이머) + 제출 인원 진행률, 제출 전 참여자는 **"그리는 중..."** 빈 액자
- 감상·투표: 갤러리 월(출품순/득표순), 작품 클릭 시 확대 + 반응·투표 집계
- 시상식: 3위 → 2위 → 1위 → 특별상, 발표마다 연출

### 참여자 화면 (`#/play/1234`)
- 그리기 캔버스: 12색 팔레트 · 3단계 굵기 · 형광펜 · 지우개 · 되돌리기 · 전체 지우기
- 한 줄 제목(40자) → **작품 출품하기** (마감 전까지 다시 고칠 수 있음, 시간 종료 시 자동 출품)
- 감상·투표: 다른 작품에 4종 이모지 반응(토글) + **한 표**(다른 작품을 누르면 표 이동)
- 시상식: 무대와 같은 순서로 결과 공개

### 특별상 기준
| 상 | 기준 | 동점 처리 |
| --- | --- | --- |
| 🏆 현실공감상 | 😂 최다 | 득표 → 먼저 출품 |
| ✍️ 베스트 네이밍상 | 👏 최다 | 득표 → 먼저 출품 |
| 🎨 올해의 피카소상 | 🔥 최다(총 반응 가중) | 총 반응 → 득표 → 먼저 출품 |
| 1·2·3위 | 득표수 | 총 반응 → 먼저 출품 |

반응이 하나도 없는 상은 "해당 작품 없음"으로 표시됩니다.

---

## 5. 파일 구조

```
mood-gallery/
├─ index.html
├─ vite.config.ts              base: './' (Pages·Vercel 공용)
├─ firestore.rules             그대로 붙여넣는 보안 규칙
├─ .github/workflows/deploy.yml 자동 배포
├─ src/
│  ├─ main.tsx  App.tsx        해시 라우터(#/, #/host/1234, #/play/1234)
│  ├─ index.css                갤러리 톤 디자인 토큰(Tailwind v4)
│  ├─ screens/
│  │  ├─ Landing.tsx           입장 & 새 무대 열기
│  │  ├─ HostStage.tsx         프로젝터 무대 (4단계)
│  │  └─ ParticipantView.tsx   참여자 모바일 화면
│  ├─ components/              액자·반응·타이머·QR·시상식·캔버스
│  ├─ hooks/                   실시간 구독, 타이머
│  └─ lib/
│     ├─ types.ts              방·참여자·작품·투표·반응 모델
│     ├─ awards.ts             순위·특별상 계산
│     ├─ backend/              firestoreStore(실시간) / demoStore(로컬) 같은 인터페이스
│     ├─ config.ts             Firebase 설정 3중 로딩(env → json → 데모)
│     └─ utils.ts              코드 생성, PIN 해시, 캔버스 압축
└─ dist/                       npm run build 결과
```

### 데이터 모델

```
rooms/{roomId}                     roomId = 4자리 방 코드
  code, hostUid, hostPinHash, presetKey, topic, timerSeconds,
  phase(lobby|drawing|gallery|awards), round, revealStage,
  createdAt, updatedAt, phaseStartedAt, timerEndsAt

rooms/{roomId}/participants/{participantId}
  nickname, joinedAt, lastSeenAt, ownerUid

rooms/{roomId}/artworks/{participantId}       ← 문서 id = 참여자 id (1인 1작품)
  nickname, caption, imageData(WebP dataURL), createdAt, updatedAt, ownerUid

rooms/{roomId}/votes/{voterId}                ← 문서 id = 투표자 id (1인 1표)
  voterNickname, artworkId, createdAt, ownerUid

rooms/{roomId}/reactions/{artworkId__emoji__participantId}
  artworkId, emoji(relate|cheer|fire|clap), participantId, createdAt, ownerUid
```

### 보안에 대해 솔직히
- 방 코드는 **4자리**입니다. 수업용 편의를 위한 코드로, 알려지지 않은 주소를 비밀로 지키는 장치가 아닙니다. 민감한 내용은 그리지 마세요.
- 강사 PIN은 Firestore에 SHA-256 해시로 저장되고, 단계 전환·삭제 같은 강사 기능은 **Firebase 익명 로그인 계정(hostUid)** 으로 한 번 더 제한됩니다.
- 수업이 끝나면 **[방 종료 · 데이터 비우기]** 로 그림·닉네임을 실제 삭제하세요.

---

## 6. 문제 해결

| 증상 | 원인 / 해결 |
| --- | --- |
| 상단에 `데모 모드` | `src/firebase-config.json`(또는 `.env.local`) 값 확인 → 새로 고침 |
| `Firestore 규칙에서 이 작업이 막혔습니다` | `firestore.rules` 게시 여부, ③ 익명 로그인 켜짐 여부 확인 |
| 참여자 입장이 안 됨 | Firebase **승인된 도메인**에 배포 주소 추가 |
| QR을 찍었는데 빈 화면 | 배포 주소로 접속했는지 확인 (`localhost` QR은 폰에서 열리지 않음) |
| 호스트 버튼이 잠김(`관전 모드`) | 다른 브라우저/계정으로 무대를 열었을 때. 방을 연 브라우저에서 열어야 제어됩니다 |
| 빌드 오류 `tsc` | `npm install` 후 `npm run typecheck` 로 원인 확인 |

---

## 7. 개발 명령

```bash
npm run dev        # 개발 서버 (포트 5173)
npm run typecheck  # 타입 검사만
npm test           # 자동 테스트 (순위 계산 · 데모 백엔드 · 화면 흐름)
npm run build      # 타입 검사 + 프로덕션 빌드 (dist/)
npm run preview    # 빌드 결과 미리보기
```

포함된 라이브러리: React 19 · TypeScript · Vite 6 · Tailwind CSS 4 · Firebase 12 · lucide-react · qrcode.react
