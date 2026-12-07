import type { ReactNode } from "react";

// 아이콘 메뉴 줄과 폰 서랍이 같이 쓰는 메뉴. 이 이슈에서는 모양만이고 이동은 라우트 이슈에서 붙인다.
export interface RecordNavItem {
  label: string;
  icon: ReactNode;
  adminOnly?: boolean;
}

export const RECORD_NAV_ITEMS: RecordNavItem[] = [
  {
    label: "기록",
    icon: (
      <>
        <path d="M4 5.5c2.5-1 5.5-1 8 .5 2.5-1.5 5.5-1.5 8-.5V19c-2.5-1-5.5-1-8 .5-2.5-1.5-5.5-1.5-8-.5z" />
        <path d="M12 6v13.5" />
      </>
    ),
  },
  {
    label: "일정",
    icon: (
      <>
        <rect x="4" y="5" width="16" height="15" rx="3" />
        <path d="M8 3v4M16 3v4M4 10h16M9 15l2 2 4-4" />
      </>
    ),
  },
  {
    label: "사진첩",
    icon: (
      <>
        <rect x="4" y="5" width="16" height="14" rx="3" />
        <circle cx="9" cy="10" r="1.6" />
        <path d="M5 17l4.5-4.5 3 3 2.5-2.5 4 4" />
      </>
    ),
  },
  {
    label: "업데이트",
    icon: (
      <>
        <path d="M12 4l1.8 4.7 4.7 1.8-4.7 1.8L12 17l-1.8-4.7-4.7-1.8 4.7-1.8z" />
        <path d="M18 15.5l.7 1.8 1.8.7-1.8.7-.7 1.8-.7-1.8-1.8-.7 1.8-.7z" />
      </>
    ),
  },
  {
    label: "관리",
    adminOnly: true,
    icon: (
      <>
        <circle cx="12" cy="12" r="3" />
        <path d="M12 4v2M12 18v2M4 12h2M18 12h2M6.3 6.3l1.4 1.4M16.3 16.3l1.4 1.4M6.3 17.7l1.4-1.4M16.3 7.7l1.4-1.4" />
      </>
    ),
  },
];

export const CURRENT_NAV_LABEL = "기록";
