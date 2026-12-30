# 📸 Room9rock Stamp Cam

> 방구석 타임스탬프 카메라 — 사진에 날짜·시간 스탬프를 찍어 주는 PWA

- 라이브(예정): https://nal-365.github.io/Room9rock-Stamp-Cam/
- 아이폰 사파리에서 열고 **공유 → 홈 화면에 추가**를 누르면 앱처럼 전체 화면으로 쓸 수 있습니다.
- 사진과 스티커는 기기 밖으로 나가지 않습니다. 카메라 합성·저장 모두 브라우저 안에서만 이뤄집니다.

## 기능

- **두 가지 입력 방식**
  - 📷 실시간 카메라(`getUserMedia`) — 후면/전면 전환, 전면 미러링 토글, 비율 `3:4`(기본)·`1:1`·`9:16`
  - 🖼 사진 불러오기 — 갤러리 사진을 골라 같은 스탬프로 합성. 날짜·시간 직접 지정 가능
- **두 가지 스탬프 스타일** (스위치 한 번으로 전환)
  - 📅 기본형 — `모던 클린`(`2026.12.30 WED` / `00:12`) · `레트로 필름`(`'26 12 30  00:12`, 오렌지)
  - 🐹 감성형 — 손글씨(Gaegu) 타임스탬프 + Canvas 벡터 미니 스탬프(별·달·발자국·하트·네잎) + 내 캐릭터 PNG 스티커
- **스탬프 옵션** — 위치(좌상·우상·좌하·우하·중앙하·정가운데), 크기(소·중·대), 색상(화이트·크림·필름 오렌지·블랙),
  그림자·반투명 배지·초(:SS) 표시 토글, 날짜·시간 직접 지정
- **저장** — 결과 시트에서 `navigator.share({ files })` 공유를 우선 제공(아이폰 사진첩 저장),
  이미지 길게 눌러 저장 안내, PNG·JPG 다운로드 fallback. 고해상도 출력(3:4 `1440×1920`, 1:1 `1440×1440`, 9:16 `1080×1920`)
- **자동 저장** — `localStorage` 키 `r9sc.settings`(스타일·위치·크기·색상·비율 등), `r9sc.character`(캐릭터 스티커, 384px 이내로 축소 후 저장). 첫 로드는 읽기만 하고 아무것도 쓰지 않습니다.
- **PWA** — `manifest.webmanifest`, `apple-touch-icon.png`(180×180), `icon-192.png`, `icon-512.png`, `icon-maskable-512.png`, 오프라인 앱 껍데기 캐시(`sw.js`)

## 파일

```
index.html              앱 화면 (iPhone 390×844 우선, 데스크톱 2단 레이아웃)
styles.css              크림/세이지 톤 UI
app.js                  카메라·사진 불러오기·스탬프 캔버스 렌더러·저장
manifest.webmanifest    PWA 매니페스트
sw.js                   서비스 워커 (앱 껍데기 캐시)
icons/                  앱 아이콘 PNG 4종
fonts/Gaegu-Bold.woff2  감성형 손글씨 폰트 (SIL OFL 1.1, fonts/OFL.txt)
```

## 로컬에서 보기

```bash
# 저장소 폴더에서 정적 서버 실행 (카메라는 localhost 또는 HTTPS에서만 열립니다)
python3 -m http.server 8080
# → http://localhost:8080/
```

## 배포 메모 (다음 날)

- 새 저장소 `nal-365/Room9rock-Stamp-Cam`(public)을 만든 뒤 이 폴더를 `main`으로 푸시
  - Settings → Pages → Source: `Deploy from a branch`, Branch: `main` / `/ (root)`
- 또는 `nal-365/Room9rock-Studio` 저장소의 `cam/` 하위 폴더로 옮길 경우: 모든 경로가 상대 경로라 그대로 동작합니다.
  (서비스 워커 범위도 `cam/` 안으로 자동 한정됩니다.)
