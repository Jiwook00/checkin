---
name: source-command-issue-new
description: 현재 작업 내용을 바탕으로 이슈 템플릿(합격 기준·작업 모델)을 채워 GitHub 이슈를 만든다.
---

Create a new GitHub issue based on the current conversation context or diff.

## Steps

1. **컨텍스트 수집**

   다음을 함께 확인:
   - 현재 대화에서 논의된 문제나 기능 요구사항
   - `git diff HEAD` (변경사항이 있다면)
   - `gh label list` — 사용 가능한 라벨 목록
   - 이슈 템플릿 — 버그면 `.github/ISSUE_TEMPLATE/bug_report.md`, 그 밖(기능·chore)은 `.github/ISSUE_TEMPLATE/feature_request.md`
   - `.github/CONTRIBUTING.md`의 "작업 모델" 표

2. **이슈 초안 작성**

   템플릿의 제목과 순서를 그대로 두고 칸을 채운다. 안내 주석(`<!-- -->`)은 지운다. 아래 형식으로 초안을 보여주기:

   ```
   제목: <한국어, 50자 이내>
   라벨: <type: bug / type: feature / type: chore 중 하나> + <phase: 라벨 있으면 추가>

   본문:
   (템플릿을 채운 본문)
   ```

   ### 작성 규칙
   - **합격 기준**: "무엇이 통과해야 끝인가"를 확인할 수 있는 문장으로 쓴다. 테스트로 확인할 것과 사람이 눈으로 확인할 것을 나눈다. `docs/acceptance.md`에 이미 있는 기준이면 ID를 적는다. 문구·스타일·문서만 바꾸는 이슈는 테스트 없이 확인할 방법을 적는다.
   - **버그**: 합격 기준에 "이 버그를 재현하는 테스트가 고치기 전에 실패하고 고친 뒤 통과한다"를 넣는다.
   - **작업 모델**: CONTRIBUTING의 표를 보고 역할별로 Claude와 Codex 모델을 같이 적는다.
   - **정할 것**: 대화에서 아직 정하지 않은 것을 적는다. 없으면 칸을 지운다.
   - 에픽의 하위 이슈면 본문 첫 줄에 `상위: #번호`를 적는다.

3. **확인 요청**

   > 이 이슈를 생성할까요? (y / edit / cancel)
   - `y` → `gh issue create --title "..." --body "..." --label "..."` 실행 후 이슈 URL 출력
   - `edit` → 수정할 부분 물어보고 다시 보여준 뒤 재확인
   - `cancel` → 중단
