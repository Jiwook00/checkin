import { Link } from "react-router-dom";
import type { CssVars } from "../../record/cssVars";
import {
  checkoutPath,
  type CheckoutMember,
} from "../../../lib/checkout-members";
import { chapterHash, type SceneProps } from "../../../lib/checkout-story";

export type MembersData = {
  /** 나(로그인한 멤버)를 맨 앞, 나머지 가나다 순 (`checkoutMembers`) */
  members: CheckoutMember[];
  viewerId: string;
  /** 지금 보는 체크아웃의 주인 */
  me: { memberId: string };
};

/** 다른 멤버의 체크아웃: 이름과 나의 기록 이름만 두고, 누르면 그 사람의 첫 장부터 (#371, V143) */
export default function MembersChapter({ data }: SceneProps<MembersData>) {
  const { members, viewerId, me } = data;
  return (
    <div>
      <p className="rv text-[15px] leading-relaxed text-paper-soft">
        {members.length}명 모두 자기 체크아웃이 있어요. 누르면 그 사람의 첫
        장부터.
      </p>
      <ul className="mt-4 grid grid-cols-2 gap-2">
        {members.map((m, k) => {
          const current = m.memberId === me.memberId;
          return (
            <li
              key={m.memberId}
              className="rv"
              style={{ "--d": `${150 + k * 90}ms` } as CssVars}
            >
              <Link
                to={`${checkoutPath(m.memberId, viewerId)}${chapterHash(0)}`}
                aria-current={current ? "page" : undefined}
                className={`flex min-h-14 flex-col justify-center rounded-paper-card border bg-paper-card px-3.5 py-2.5 ${current ? "border-paper-ink outline-2 outline-paper-ink" : "border-paper-line"}`}
              >
                <b className="flex items-center gap-1.5 text-[16px] leading-snug">
                  {m.who}
                  {m.memberId === viewerId && (
                    <span className="rounded-[4px] bg-paper-ink px-1.5 text-[11px] leading-[18px] text-paper-white">
                      나
                    </span>
                  )}
                </b>
                {m.records.length > 0 && (
                  <small className="text-xs leading-snug text-paper-soft">
                    {m.records.join(" · ")}
                  </small>
                )}
              </Link>
            </li>
          );
        })}
      </ul>
      <p className="rv mt-3 text-[13px] text-paper-soft">
        남의 체크아웃에는 시간 투표 장과 이미지 저장이 없어요.
      </p>
    </div>
  );
}
