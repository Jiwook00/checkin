# 0016 - 운영 배포는 릴리즈 PR을 병합할 때만 한다

- 상태: 승인됨
- 날짜: 2026-12-07
- 관련 이슈: #139 (에픽 #138)

## 컨텍스트

지금은 main에 머지될 때마다 Vercel이 운영에 배포한다. 이 방식에 문제가 둘 있다.

- Vercel Hobby는 하루 배포 100회 제한이 있고, 프리뷰 배포도 센다. PR 브랜치에 push할 때마다 프리뷰가 생겨서, PR을 작게 나눌수록 한도에 가까워진다.
- 프리뷰에도 운영 환경변수가 들어 있어서, 기여자 브랜치의 코드가 운영 Supabase에 붙는다.

`release-please` 릴리즈 PR은 이미 배포된 것에 버전을 붙이는 일만 했다. 배포 시점과 릴리즈 시점이 따로 놀았다.

## 결정

- **배포 단위는 릴리즈 PR 병합이다.** release-please가 릴리즈를 만들면(`release_created`) 같은 워크플로우가 그 태그를 배포한다.
- **Vercel git 배포는 모두 끈다.** `vercel.json`의 `git.deploymentEnabled: false`. 프리뷰도 만들어지지 않는다.
- **배포는 GitHub Actions에서 Vercel CLI로 한다** (`.github/workflows/deploy.yml`). `vercel pull` → `vercel build --prod` → `vercel deploy --prebuilt --prod`. CLI는 git 연동과 무관해서 `deploymentEnabled`에 막히지 않고, 릴리즈 커밋 그대로를 배포하며, 끝날 때까지 기다려서 빌드가 실패하면 잡이 실패한다. 배포 뒤 `PRODUCTION_URL`에 요청을 보내 확인한다.
- **비상 탈출구**: `deploy.yml`은 `workflow_dispatch`로도 실행된다. `ref`에 태그·브랜치·커밋을 넣는다. 환경변수를 바꾼 뒤 다시 배포할 때도 이 방법을 쓴다 (git 자동 배포가 꺼져 있다).

필요한 운영 설정 (메인테이너가 한 번 한다):

- GitHub 시크릿 `VERCEL_TOKEN`, `VERCEL_ORG_ID`, `VERCEL_PROJECT_ID`
- GitHub 저장소 변수 `PRODUCTION_URL`
- Vercel Preview 환경변수에서 운영 Supabase 키 제거

## 대안

- **develop 브랜치.** 오래 사는 브랜치가 둘이 되고 동기화 머지가 생긴다. 릴리즈 PR이 이미 모아서 내보내는 지점이라 필요 없다.
- **Deploy Hook.** `deploymentEnabled`가 꺼진 상태에서의 동작이 문서에 없다. 요청만 보내고 끝나서 배포 뒤 확인을 믿을 수 없다. 릴리즈 커밋이 아니라 브랜치 head를 빌드한다.
- **지금처럼 머지마다 배포.** 100회 제한과 프리뷰 문제가 그대로다.

## 결과

- main이 운영보다 앞서간다. 머지한 변경은 릴리즈 PR을 병합해야 사용자에게 보인다.
- **main은 언제든 릴리즈할 수 있어야 한다.** 미완성 UI는 `/dev/*`에 둔다(`import.meta.env.DEV`일 때만 마운트되어 운영 빌드에 들어가지 않는다). 라우트·메뉴 연결은 기능을 끝내는 PR에서 한다. 마이그레이션은 추가형(하위 호환)으로 써서 적용을 미룰 수 있게 한다.
- 운영 DB 마이그레이션과 함수 배포는 릴리즈 PR 병합 직전에 한다.
- 급한 수정은 "고친 PR 병합 → 릴리즈 PR 병합"이다. 그 사이 main에 다른 변경이 있어 같이 나가기 싫으면 마지막 릴리즈 태그(`checkin-v1.3.0` 꼴)에서 브랜치를 따서 수정을 cherry-pick하고 `deploy.yml`을 그 ref로 수동 실행한다.
- Vercel 환경변수를 바꿔도 자동으로 다시 배포되지 않는다. `deploy.yml`을 수동 실행한다.
- `VERCEL_TOKEN`은 범위가 넓다. main push와 수동 실행 워크플로우에서만 쓰이고, fork의 PR에는 시크릿이 전달되지 않는다.
