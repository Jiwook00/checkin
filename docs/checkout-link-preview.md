# 체크아웃 링크 미리보기

단톡방(카카오톡)에 `https://monthly-checkin.vercel.app/checkout/2026`을 붙이면 미리보기 카드가 뜬다 (#316, 에픽 #307). 카드 정보는 **이 주소 하나에만** 있고, 다른 주소의 응답은 그대로다.

| 항목   | 값                                       |
| ------ | ---------------------------------------- |
| 제목   | 2026년, 체크아웃할 시간                  |
| 설명   | 8명 · 11번의 체크인 · 50편의 회고        |
| 이미지 | `public/og/checkout-2026.png` (1200×630) |

## 어떻게 동작하나

카카오톡·페이스북 같은 수집기는 JS를 실행하지 않는다. 그래서 이 주소를 요청하면 og 태그가 든 HTML이 바로 나와야 한다.

- `npm run build`가 `dist/index.html`을 복사해 og 태그를 넣은 `dist/checkout-2026.html`을 만든다 (`scripts/checkout-og.mjs`의 Vite 플러그인). 앱 스크립트는 같아서 사람이 열면 그대로 체크아웃 화면이 뜬다
- `vercel.json`의 rewrite가 `/checkout/2026`만 `checkout-2026.html`로 먼저 보내고, 나머지 주소는 지금처럼 `index.html`로 보낸다
- `npm run check:bundle`이 같은 빌드로 "`checkout-2026.html`에는 og 태그가 있고 `index.html`에는 없다"를 확인한다 (V58)

## 확인하기

배포한 주소(또는 `npm run build && npm run preview`)에서 수집기 흉내로 요청한다.

```bash
curl -s -A 'facebookexternalhit/1.1' https://monthly-checkin.vercel.app/checkout/2026 | grep -E 'og:|<title>'
curl -s -A 'facebookexternalhit/1.1' https://monthly-checkin.vercel.app/ | grep -c 'og:'   # 0이어야 한다
```

og 태그의 주소(`og:url`·`og:image`)는 운영 주소로 고정돼 있다(`scripts/checkout-og.mjs`의 `SITE_URL`). 미리보기 배포나 로컬 preview에서 확인하면 이미지 주소는 운영 것을 가리키므로, 이미지는 운영 배포 뒤에야 뜬다.

## 이미지·문구를 바꿀 때

1. 문구·숫자는 `scripts/checkout-og.mjs`의 `CHECKOUT_OG`와 `scripts/og/checkout-2026.html`을 같이 고친다 (숫자는 결산 데이터의 `stats`와 맞춘다)
2. `node scripts/og/render.mjs`로 `public/og/checkout-2026.png`를 다시 만든다 (Playwright Chromium, 글꼴을 받으므로 네트워크 필요)
3. 한 번 공유한 링크는 카카오가 카드를 저장해 두므로 아래 "카카오 캐시 지우기"를 한다. **이미지 파일 이름을 바꾸고(`checkout-2026-v2.png`) `image` 주소도 바꾸면** 캐시를 지우지 않아도 새 이미지가 뜬다

## 카카오 캐시 지우기

카카오톡은 링크 미리보기를 주소별로 저장한다. 이미지·문구를 바꾼 뒤에도 옛 카드가 보이면:

1. [카카오 개발자 공유 디버거](https://developers.kakao.com/tool/debugger/sharing)에 카카오 계정으로 로그인한다
2. 주소 칸에 `https://monthly-checkin.vercel.app/checkout/2026`을 넣고 **"디버그"**를 누른다. 수집기가 지금 응답을 다시 읽고 미리보기를 보여 준다
3. 옛 카드가 남아 있으면 같은 화면의 **"초기화"**(캐시 삭제)를 누르고 다시 디버그한다
4. 단톡방에는 **새로 붙여 넣은 링크**부터 새 카드가 뜬다. 이미 올라간 메시지의 카드는 바뀌지 않는다

> 디버거가 도메인 등록을 요구하면 카카오 개발자 앱의 "플랫폼 → Web → 사이트 도메인"에 위 도메인이 있어야 한다. 앱·계정은 메인테이너가 가진다. (출시 전에 실제로 해 보고 막히는 곳이 있으면 이 문서를 고친다)

다른 서비스(페이스북·슬랙·디스코드)도 각자 캐시가 있다. 디스코드는 링크 끝에 `?v=2`처럼 쿼리를 붙이면 새로 읽는다. 앱은 쿼리를 무시하고 같은 화면을 연다.
