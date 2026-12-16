import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import {
  decideConsent,
  loadConsentRequest,
  scopeLabels,
  type ConsentLoad,
} from "../lib/oauth-consent";
import { supabase } from "../lib/supabase";
import EmptyState from "./paper/EmptyState";
import PaperButton from "./paper/PaperButton";
import PaperNotice from "./paper/PaperNotice";

type ViewState =
  | { kind: "loading" }
  | Exclude<ConsentLoad, { kind: "redirect" }>;

interface ViewProps {
  state: ViewState;
  nickname: string;
  busy: boolean;
  failed: boolean;
  onDecide: (decision: "approve" | "deny") => void;
}

export function OAuthConsentView({
  state,
  nickname,
  busy,
  failed,
  onDecide,
}: ViewProps) {
  return (
    <div className="flex min-h-dvh items-center justify-center bg-paper-bg px-4 py-10">
      <section
        aria-labelledby="consent-title"
        className="w-full max-w-sm rounded-paper-banner border border-paper-line bg-paper-card px-6 py-8 md:px-8"
      >
        {state.kind === "loading" && (
          <EmptyState kind="loading" title="요청을 확인하고 있어요" />
        )}
        {state.kind === "error" && (
          <EmptyState
            kind="error"
            title="연결 요청을 열 수 없어요"
            description="요청이 만료됐거나 올바르지 않아요. 연결하려던 앱에서 다시 시도해 주세요."
          />
        )}
        {state.kind === "details" && (
          <>
            <h1
              id="consent-title"
              className="font-paper-title text-[22px] leading-snug font-bold text-paper-ink"
            >
              <span className="break-words">{state.clientName}</span>이(가)
              <br />
              체크인에 연결하려고 해요
            </h1>
            <p className="mt-2 text-sm text-paper-soft">
              {nickname}님의 계정으로 아래 권한을 요청했어요.
            </p>
            <ul className="mt-5 space-y-2 rounded-paper-field border border-paper-line bg-paper-context px-4 py-3 text-sm text-paper-ink">
              {scopeLabels(state.scopes).map((label) => (
                <li key={label}>{label}</li>
              ))}
            </ul>
            <p className="mt-3 text-[13px] leading-relaxed text-paper-soft">
              허용하면 이 앱이 내 계정으로 체크인 글과 일정을 읽을 수 있어요.
              아는 앱일 때만 허용해 주세요.
            </p>
            {failed && (
              <div className="mt-4">
                <PaperNotice tone="error" title="처리하지 못했어요">
                  잠시 뒤에 다시 눌러 주세요.
                </PaperNotice>
              </div>
            )}
            <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <PaperButton
                variant="line"
                disabled={busy}
                onClick={() => onDecide("deny")}
              >
                거절
              </PaperButton>
              <PaperButton disabled={busy} onClick={() => onDecide("approve")}>
                허용
              </PaperButton>
            </div>
          </>
        )}
      </section>
    </div>
  );
}

export default function OAuthConsentPage({ nickname }: { nickname: string }) {
  const [params] = useSearchParams();
  const authorizationId = params.get("authorization_id");
  const [state, setState] = useState<ViewState>({ kind: "loading" });
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    void loadConsentRequest(supabase.auth.oauth, authorizationId).then(
      (result) => {
        if (cancelled) return;
        if (result.kind === "redirect") {
          window.location.assign(result.url);
          return;
        }
        setState(result);
      },
    );
    return () => {
      cancelled = true;
    };
  }, [authorizationId]);

  const onDecide = async (decision: "approve" | "deny") => {
    if (state.kind !== "details") return;
    setBusy(true);
    setFailed(false);
    const result = await decideConsent(
      supabase.auth.oauth,
      state.authorizationId,
      decision,
    );
    if (result.ok) {
      window.location.assign(result.url);
      return;
    }
    setBusy(false);
    setFailed(true);
  };

  return (
    <OAuthConsentView
      state={state}
      nickname={nickname}
      busy={busy}
      failed={failed}
      onDecide={(d) => void onDecide(d)}
    />
  );
}
