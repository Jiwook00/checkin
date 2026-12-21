import { DEMO_MEMBERS } from "../demo/members";
import { DEMO_BASENAME } from "../lib/demo/mode";
import { IS_LOCAL_SUPABASE, LOCAL_SEED_ACCOUNTS } from "../lib/local-dev";
import { getRecordToday } from "../lib/record";
import EmotionBlob from "./EmotionBlob";
import PaperButton from "./paper/PaperButton";
import { paperButtonClass } from "./paper/paper-button";
import type { CssVars } from "./record/cssVars";

interface LoginPageProps {
  onLogin: () => void;
  onLocalLogin: (email: string) => void;
  error?: string;
  /** 체크아웃 주소로 들어온 비로그인(#370, V145) */
  checkout?: boolean;
  /** 이번 달 색을 정하는 시각. 테스트에서만 넘긴다 */
  now?: Date;
}

export default function LoginPage({
  onLogin,
  onLocalLogin,
  error,
  checkout = false,
  now = new Date(),
}: LoginPageProps) {
  const month = Number(getRecordToday(now).slice(5, 7));

  return (
    <div className="flex min-h-dvh flex-col items-center justify-center gap-6 bg-paper-bg px-4 py-10">
      <section
        data-login-card
        aria-labelledby="login-title"
        style={{ "--mc": `var(--color-month-${month})` } as CssVars}
        className="w-full max-w-sm overflow-hidden rounded-paper-banner border border-paper-line bg-paper-card"
      >
        <div aria-hidden="true" className="h-2 bg-(--mc)" />
        <div className="px-8 pt-9 pb-8 md:px-10">
          <div className="mb-8 flex flex-col items-center text-center">
            <div
              aria-hidden="true"
              className="mb-4 grid size-14 place-items-center rounded-paper-menu bg-paper-ink pt-1 font-paper-display text-[34px] leading-none text-paper-white"
            >
              C
            </div>
            <h1
              id="login-title"
              className="font-paper-title text-[26px] leading-tight font-bold tracking-tight text-paper-ink"
            >
              Checkin
            </h1>
            <p className="mt-1.5 font-paper-ui text-[15px] text-paper-soft">
              {checkout ? "2026 체크아웃" : "개발자 월간 회고 모임"}
            </p>
            {checkout && (
              <p className="mt-3 font-paper-ui text-[14px] text-paper-ink">
                모임 멤버만 자기 체크아웃을 볼 수 있어요
              </p>
            )}
          </div>

          {error && (
            <div
              role="alert"
              className="mb-5 rounded-paper-field border border-error/30 bg-error/10 px-4 py-3 font-paper-ui text-sm text-error"
            >
              {error}
            </div>
          )}

          <PaperButton onClick={onLogin} className="w-full min-h-12! gap-3">
            <span
              aria-hidden="true"
              className="grid size-6 place-items-center rounded-full bg-paper-white"
            >
              <svg
                xmlns="http://www.w3.org/2000/svg"
                viewBox="0 0 24 24"
                width="16"
                height="16"
              >
                <path
                  fill="#4285F4"
                  d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                />
                <path
                  fill="#34A853"
                  d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                />
                <path
                  fill="#FBBC05"
                  d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l3.66-2.84z"
                />
                <path
                  fill="#EA4335"
                  d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
                />
              </svg>
            </span>
            Google로 로그인
          </PaperButton>
          {!checkout && (
            <>
              <div
                aria-hidden="true"
                className="my-3 flex items-center gap-2.5 font-paper-ui text-xs text-paper-faint before:h-px before:flex-1 before:bg-paper-line after:h-px after:flex-1 after:bg-paper-line"
              >
                또는
              </div>
              <a
                href={DEMO_BASENAME}
                className={`${paperButtonClass("line")} w-full min-h-12!`}
              >
                로그인 없이 둘러보기
              </a>
              <div className="mt-[18px]">
                <div className="flex justify-center pl-2.5">
                  {DEMO_MEMBERS.map(({ id, avatar }) => (
                    <span
                      key={id}
                      data-demo-face
                      className="-ml-2.5 first:ml-0 [&>svg]:size-[34px] max-md:[&>svg]:size-[30px]"
                    >
                      <EmotionBlob avatar={avatar} size={34} outline />
                    </span>
                  ))}
                </div>
                <p className="mt-2 text-center font-paper-ui text-[12.5px] text-paper-soft">
                  가상 멤버 5명이 쓴 1년 치 회고를 먼저 읽어 볼 수 있어요
                </p>
              </div>
            </>
          )}
          <p className="mt-5 text-center font-paper-ui text-[13px] text-paper-faint">
            회고 멤버 전용 서비스예요
          </p>
        </div>
      </section>

      {IS_LOCAL_SUPABASE && (
        <div
          data-login-seeds
          className="w-full max-w-sm text-center font-paper-ui"
        >
          <p className="mb-3 text-xs text-paper-soft">
            로컬 Supabase · 시드 계정으로 로그인
          </p>
          <div className="flex flex-wrap justify-center gap-2">
            {LOCAL_SEED_ACCOUNTS.map((account) => (
              <PaperButton
                key={account.email}
                variant="line"
                size="sm"
                onClick={() => onLocalLogin(account.email)}
              >
                {account.nickname}
              </PaperButton>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
