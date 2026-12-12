import type { ReactNode } from "react";
import { useLocation } from "react-router-dom";
import type { Member } from "../hooks/useAuth";
import { IS_DEMO } from "../lib/demo/mode";
import DemoBar from "./DemoBar";
import IconRail from "./record/IconRail";
import MobileTopBar from "./record/MobileTopBar";
import { RECORD_NAV_ITEMS } from "./record/navItems";

interface LayoutProps {
  children: ReactNode;
  member: Member;
  record: boolean;
  reading: boolean;
  fullBleed?: boolean;
  noPadding?: boolean;
}

export default function Layout({
  children,
  member,
  record,
  reading,
  fullBleed,
  noPadding,
}: LayoutProps) {
  const { pathname } = useLocation();
  const admin = pathname.startsWith("/admin/");
  const navigation = {
    activePath: record || fullBleed ? "/" : admin ? "/admin" : pathname,
    items: RECORD_NAV_ITEMS.filter(
      (item) =>
        (!IS_DEMO || !item.hideInDemo) && (member.is_admin || !item.adminOnly),
    ),
  };

  return (
    <div className={IS_DEMO ? "[--demo-bar:36px]" : undefined}>
      {IS_DEMO && <DemoBar />}
      <div
        className={`flex flex-col md:flex-row ${record ? "min-h-app bg-paper-bg" : "h-app overflow-hidden bg-paper-bg"}`}
      >
        <IconRail {...navigation} member={member} />
        <MobileTopBar {...navigation} hidden={reading} />
        <div
          className={`min-w-0 flex-1 ${record ? "" : "min-h-0 overflow-y-auto"}`}
        >
          {record || fullBleed ? (
            children
          ) : (
            <div
              className={
                noPadding
                  ? "pb-20"
                  : "mx-auto max-w-4xl px-4 pt-4 pb-20 md:px-10 md:pt-10"
              }
            >
              {children}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
