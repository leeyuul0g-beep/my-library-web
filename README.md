# 내 서재 (웹)

읽은 책과 밑줄 친 문장, 그때 든 생각을 책별로 모아 두는 개인 독서 기록 웹앱입니다.
오즈코딩스쿨 KDT **3차(최종) 프로젝트**입니다. 1차는 Expo 앱, 2차는 React 웹으로 옮겼고, 3차에서는 2차 발표 때 약속한 네 가지(로그인·서버 저장, 카메라 바코드와 카카오 책 검색, 기록 사진 첨부, 테스트와 PC 화면)를 모두 만들었습니다.

**바로 열어 보기:** https://leeyuul0g-beep.github.io/my-library-web/

| PC: 서재와 ‘읽는 중’ 칸 | PC: 책 상세 두 칸 배치 | 휴대폰: 사진 붙인 기록 |
| --- | --- | --- |
| ![PC 서재](docs/screenshots/pc-shelf.png) | ![PC 책 상세](docs/screenshots/pc-book.png) | ![휴대폰 기록](docs/screenshots/phone-records.png) |

휴대폰에서 사진을 붙여 기록을 저장하면, 같은 계정으로 로그인한 PC 화면에 약 3초 뒤 나타납니다(직접 재 본 값: 기록 2.8초, 사진 3.3초).

2차 때 화면:

| 서재와 서랍 | 책 검색 | ISBN 검색 | 기록 탭 |
| --- | --- | --- | --- |
| ![서랍](docs/screenshots/drawer.png) | ![검색](docs/screenshots/search.png) | ![ISBN](docs/screenshots/isbn.png) | ![기록](docs/screenshots/records.png) |

## 2차 → 3차

| 2차 발표 때 정한 3차 계획 | 3차 결과 |
| --- | --- |
| 로그인과 서버 저장 (다른 기기에서 같은 서재) | 완료: Supabase 이메일 로그인, 책·기록·사진을 서버에 저장, 다른 기기에서 바꾸면 실시간으로 반영 |
| 카메라로 바코드 찍어서 담기, 한국 책 검색 정확도 | 완료: 카메라로 책 뒷면 바코드를 읽어 ISBN 검색, 카카오 책 검색 → Google Books → Open Library 순서로 찾기 |
| 기록에 사진 첨부 | 완료: 밑줄 친 페이지 사진을 줄여서 붙이고, 로그인하면 다른 기기에서도 보임 |
| 테스트(Vitest)와 PC 화면 레이아웃 | 완료: 자동 테스트 57개, 넓은 화면은 위쪽 메뉴와 두 칸 배치 |

## 주요 기능

**3차에 새로 넣은 것**
- **로그인과 서버 저장**: 로그인하지 않아도 이 기기에 저장되고, 로그인하면 지금까지의 서재가 계정에 합쳐집니다. 휴대폰과 PC에서 같은 계정으로 로그인하면 같은 서재가 보이고, 한쪽에서 바꾸면 다른 쪽에 바로 나타납니다.
- **바코드 찍어 담기**: ‘바코드 찍기’를 누르고 책 뒷면을 비추면 ISBN을 읽어 그 책을 찾습니다. 카메라를 쓸 수 없으면 사진을 찍어서 읽습니다.
- **카카오 책 검색**: 한국 책을 정확하게 찾습니다. 카카오 API 키는 브라우저에 두지 않고 서버 함수(Supabase Edge Function)에 숨겼습니다.
- **기록에 사진 붙이기**: 사진은 긴 쪽 1280px JPEG로 줄여 브라우저(IndexedDB)에 두고, 로그인하면 서버 저장소에도 올립니다.
- **PC 화면**: 900px보다 넓으면 아래 탭 대신 위쪽 메뉴, 서재 옆 ‘읽는 중’ 칸, 책 상세·기록의 두 칸 배치로 바뀝니다.
- **쪽수 채우기**: 카카오 검색 결과에는 쪽수가 없어서, 담을 때 ISBN으로 Open Library와 Google Books에 쪽수를 물어봐 채웁니다. 그래도 없으면 책 상세의 ‘전체 쪽수 고치기’로 고칠 수 있습니다.

**2차까지 만든 것**
- 서재와 책등(쪽수만큼 두께), 줄 아래 서랍, 진도 슬라이더
- 책 검색·ISBN 검색·직접 입력, 기록 쓰기와 모아보기, 지난 기록 다시 만나기
- 흑백 모드, GitHub Pages 배포

## 실행 방법

```sh
npm install
npm run dev      # http://localhost:5173
npm test         # 자동 테스트 (Vitest)
```

`.env`에 Supabase 주소와 공개 키(publishable key)가 있으면 로그인과 서버 저장이 켜집니다. 없으면 로그인 없이 이 기기에만 저장됩니다(`.env.example` 참고). 공개 키는 브라우저에 보여도 되는 키이고, 데이터는 DB의 행 수준 보안(RLS)으로 사용자마다 막혀 있습니다.

## 서버 (Supabase)

- `supabase/schema.sql`: `books`·`records` 테이블, 행 수준 보안(내 행만 읽고 쓰기), 오래된 내용으로 덮어쓰지 않게 막는 트리거, 실시간 알림, 사진 저장소(`photos` 버킷, 내 폴더만)
- `supabase/functions/book-search`: 카카오 책 검색을 대신 불러 주는 Edge Function (비밀 값 `KAKAO_REST_API_KEY`)

### 두 기기 맞추기(동기화) 방식

1. 책과 기록마다 고친 시각(`updatedAt`)을 둡니다. 지운 것도 `deletedAt`을 달아 남깁니다.
2. 로그인하면 서버의 내 책·기록을 받아 같은 id끼리 비교하고, **나중에 고친 쪽이 이깁니다.**
3. 이 기기 쪽이 새것인 것만 올립니다. 사진은 기록보다 먼저 올립니다.
4. 다른 기기에서 바꾸면 Supabase Realtime이 알려 줘서 바로 다시 맞춥니다. 화면으로 돌아올 때와 1분마다도 맞춥니다.

## 기술 스택

- React 18, Vite, React Router (화면 5개: 서재 `/`, 책 담기 `/add`, 책 상세 `/books/:id`, 기록 `/records`, 계정 `/account`)
- Context API + 직접 만든 훅 (`useLocalStorage`, `useBookSearch`, `useCloudSync`, `usePhoto`, `useMediaQuery`)
- Supabase: Auth(이메일 로그인), Postgres + RLS, Storage, Realtime, Edge Functions
- 바코드: 브라우저의 BarcodeDetector, 없으면(아이폰 등) ZXing을 그때 불러와서 사용
- 테스트: Vitest, Testing Library, fake-indexeddb
- GitHub Pages 배포 (`npm run deploy` → gh-pages 브랜치)

## 폴더 구조

```
src/
├─ App.jsx                 라우팅, 흑백 모드, PC/휴대폰 배치
├─ api/
│  ├─ bookSearch.js        카카오 → Google Books → Open Library 검색, 쪽수 채우기
│  └─ cloud.js             Supabase 읽기·쓰기, 사진 올리기·받기
├─ lib/
│  ├─ isbn.js              ISBN 검증(검증 숫자), 10→13자리, 책 바코드 판별
│  ├─ barcode.js           바코드 읽기 도구 고르기 (BarcodeDetector / ZXing)
│  ├─ merge.js             이 기기와 서버 목록 합치기 (나중에 고친 쪽이 이김)
│  ├─ photoStore.js        사진 보관 (IndexedDB)
│  ├─ imageResize.js       사진 줄이기
│  └─ supabase.js          Supabase 연결
├─ hooks/                  AuthContext, LibraryContext, useCloudSync 등
├─ pages/                  ShelfPage, AddBookPage, BookPage, RecordsPage, AccountPage
├─ components/             Header, TabBar, Spine, Drawer, BarcodeScanner, PhotoPicker, RecordCard …
└─ test/                   테스트 준비 파일, 테스트용 바코드 그림 생성기
supabase/                  DB 설계 SQL, Edge Function
```

## 테스트

`npm test`로 57개 테스트를 돌립니다.

- ISBN 검증과 바코드 판별, 실제 EAN-13 바코드 그림을 ZXing으로 읽기
- 검색처별 결과 정리, 앞 검색처가 실패하면 다음 검색처로 넘어가기, ISBN으로 쪽수 채우기
- 이 기기·서버 합치기 규칙(새것이 이김, 지운 것 전하기, 시간 표기 차이)
- 사진 보관함(IndexedDB), DB 행 변환
- 화면 흐름: 책 담기, 바코드로 담기, 기록·사진 저장, 기록 검색, 쪽수 고치기, 휴대폰/PC 배치
