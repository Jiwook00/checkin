// Claude 커넥터 메뉴에 뜨는 미리 만든 요청문. 원문은 여기가 기준이고
// docs/mcp-connector.md의 "위젯 요청문"은 같은 내용을 옮겨 둔다 (src/lib/mcp-widget-prompt.test.ts가 지킨다)
// 새 요청문은 목록에 항목만 더한다. 런타임 import가 없어야 Vitest도 읽을 수 있다.
export type PromptDef = {
  name: string;
  title: string;
  description: string;
  text: string;
};

const WIDGET_TEXT = `체크인 커넥터의 get_open_poll, list_comments_on_my_posts 도구로 "체크인 댓글·투표" 위젯을 만들어줘. Small, Medium, Large 세 크기를 모두 지원해줘.

디자인: 배경은 체크인 종이 느낌의 따뜻한 베이지, 강조색은 진한 빨강, 카드는 둥글게.

Small: 맨 위에 "체크인"과 좌우 넘기기 화살표를 두고, 그 아래에 빨간 "일정 투표"와 내가 응답했으면 체크 표시, 투표 제목, 맨 아래에 "MM/DD 마감"을 보여줘. 화살표로 투표와 댓글을 넘겨 볼 수 있게 해줘.

Medium: 왼쪽에는 투표를 보여줘. 제목, 마감일, 응답 체크, 날짜별 득표 막대 3줄과 득표 숫자를 넣어줘. 오른쪽에는 "댓글" 목록 2개를 보여줘. 각 댓글에 작성자, 날짜(오늘이면 "오늘"), 한 줄 미리보기를 넣고, 넘기기와 새로고침 버튼도 넣어줘.

Large: 위쪽에는 투표를 보여줘. 제목, 응답했으면 "응답함" 표시, 설명, 날짜 칩들을 넣고, 가장 많이 받은 날짜는 빨간 칩에 별을 붙여줘. 아래쪽에는 "받은 댓글" 4개와 넘기기·새로고침 버튼을 넣어줘.

항목을 누르면 도구가 돌려준 각 항목의 url을 열어줘. 열린 투표가 없으면 투표 자리에 "진행 중인 일정 투표가 없어요"라고 보여줘.`;

export const prompts: PromptDef[] = [
  {
    name: "checkin-widget",
    title: "체크인 위젯 만들기",
    description:
      "내 회고에 달린 댓글과 열린 일정 투표를 보여주는 위젯(Small·Medium·Large)을 만듭니다.",
    text: WIDGET_TEXT,
  },
];

export const instructions = `체크인은 개발자 월간 회고 모임의 회고 서비스입니다. 도구는 로그인한 멤버 본인 권한으로만 동작합니다.
- list_comments_on_my_posts: 내 회고 글에 다른 멤버가 단 최근 댓글
- get_open_poll: 열린 일정 투표, 날짜별 득표, 내 응답 여부
- search_posts: 다른 멤버의 글 찾기
- submit_vote: 열린 일정 투표에 내 응답 남기기(쓰기). 사용자가 확인한 뒤에만 부른다
위젯을 만들 때는 도구가 돌려준 각 항목의 url을 눌러 체크인을 열게 한다.`;
