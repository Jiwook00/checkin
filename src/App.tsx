import { useEffect, useMemo, useState } from "react";
import {
  Routes,
  Route,
  Navigate,
  Outlet,
  useNavigate,
  useLocation,
  useMatch,
} from "react-router-dom";
import { supabase } from "./lib/supabase";
import type {
  AddArticleForm,
  AddArticleResult,
  Announcement,
  AvatarConfig,
  Retrospective,
  RetrospectiveEngagement,
  SessionQuestions,
  VotePoll,
} from "./types";
import EditArticleModal from "./components/EditArticleModal";
import { getActivePoll } from "./lib/vote";
import { fetchSessionQuestions } from "./lib/session-questions";
import { parseErrorMessage } from "./lib/parse-errors";
import { detectSourceType } from "./lib/source-type";
import { saveUploadedImages } from "./lib/article-images";
import {
  refreshArticle,
  type ArticleRefreshStatus,
} from "./lib/article-refresh";
import Layout from "./components/Layout";
import AddArticleModal from "./components/AddArticleModal";
import LoginPage from "./components/LoginPage";
import VotePage from "./components/VotePage";
import UpdatesPage from "./components/UpdatesPage";
import { takeOAuthReturnPath, useAuth } from "./hooks/useAuth";
import ProfilePage from "./components/ProfilePage";
import PhotoAlbumPage from "./components/PhotoAlbumPage";
import WritePage from "./components/WritePage";
import AdminRemindersPage from "./components/admin/AdminRemindersPage";
import AdminAnnouncementsPage from "./components/admin/AdminAnnouncementsPage";
import { AdminHome, AdminSection } from "./components/admin/AdminNavigation";
import RecordPage from "./components/record/RecordPage";
import { getMeetingMonth } from "./lib/record";
import {
  LEGACY_RECORD_ROUTE,
  parseRecordPath,
  recordPath,
} from "./lib/record-route";

// parse-content와 upload-image 응답에서 이 화면이 읽는 필드.
type ParseContentResponse =
  | {
      success: true;
      data: Pick<Retrospective, "id" | "content_html" | "content_markdown"> & {
        updated_at: string | null;
      };
      image_urls: string[];
    }
  | { success: false; article_id: string | null; error_code: string }
  | { success: false; article_id?: never; error_code?: never };

type UploadImageResponse =
  | { success: true; original_url: string; storage_url: string }
  | { success: false; storage_url?: never };

const BUCKET_PREFIX = "/checkin-images/";
const ANNOUNCEMENT_COLUMNS = "*, checkin_members!created_by(nickname)";

function extractStorageImagePaths(
  html: string | null,
  markdown: string,
): string[] {
  const urls = new Set<string>();

  if (html) {
    const imgRegex = /<img[^>]+src="([^"]+)"/gi;
    let m: RegExpExecArray | null;
    while ((m = imgRegex.exec(html)) !== null) {
      if (m[1] !== undefined) urls.add(m[1]);
    }
  }

  const mdRegex = /!\[[^\]]*\]\(([^)]+)\)/g;
  let m: RegExpExecArray | null;
  while ((m = mdRegex.exec(markdown)) !== null) {
    if (m[1] !== undefined) urls.add(m[1]);
  }

  const paths: string[] = [];
  for (const url of urls) {
    const idx = url.indexOf(BUCKET_PREFIX);
    if (idx !== -1) paths.push(url.slice(idx + BUCKET_PREFIX.length));
  }
  return paths;
}

export default function App() {
  const {
    authState,
    signInWithGoogle,
    signInAsLocalSeed,
    signOut,
    updateMember,
  } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const { pathname, search, hash } = location;
  const recordRoute = parseRecordPath(pathname.slice(1));
  const isRecord =
    pathname === "/" || recordRoute.year !== null || recordRoute.month !== null;
  const legacyRecord = useMatch(LEGACY_RECORD_ROUTE);
  const legacyArticle = useMatch("/articles/:id");
  const isWriting = useMatch("/write/:id?") !== null;
  const isRecordList = isRecord && !recordRoute.id;
  const isProfile = pathname === "/profile";
  const [articles, setArticles] = useState<Retrospective[]>([]);
  const [articleRefresh, setArticleRefresh] = useState<
    Record<string, ArticleRefreshStatus | undefined>
  >({});
  const [loading, setLoading] = useState(true);
  const [articlesError, setArticlesError] = useState(false);
  const [engagementError, setEngagementError] = useState(false);
  const [pollError, setPollError] = useState(false);
  const [questionsError, setQuestionsError] = useState(false);
  const [showAddModal, setShowAddModal] = useState(false);
  const [activePoll, setActivePoll] = useState<VotePoll | null>();
  const [announcement, setAnnouncement] = useState<
    Announcement | null | "error"
  >();
  const [sessionQuestions, setSessionQuestions] = useState<SessionQuestions>(
    {},
  );
  const [engagement, setEngagement] = useState<
    Record<string, RetrospectiveEngagement>
  >({});
  const [editingArticle, setEditingArticle] = useState<Retrospective | null>(
    null,
  );

  // 글 목록 가져오기
  const fetchArticles = async () => {
    setLoading(true);
    const { data, error } = await supabase
      .from("checkin_retrospectives")
      .select("*, checkin_members!member_id(nickname, avatar_url)")
      .order("created_at", { ascending: false });

    setArticlesError(Boolean(error));
    if (data) setArticles(data);
    setLoading(false);
  };

  // 글별 참여 신호(반응·댓글 수) 집계 — 목록 카드/상세 상단용
  const fetchEngagement = async () => {
    const { data, error } = await supabase
      .from("checkin_retrospective_engagement")
      .select("*")
      .overrideTypes<RetrospectiveEngagement[], { merge: false }>();
    setEngagementError(Boolean(error));
    if (data) {
      const map: Record<string, RetrospectiveEngagement> = {};
      for (const row of data) {
        map[row.retrospective_id] = row;
      }
      setEngagement(map);
    }
  };

  const fetchAnnouncement = async () => {
    const { data, error } = await supabase
      .from("checkin_announcements")
      .select<typeof ANNOUNCEMENT_COLUMNS, Announcement>(ANNOUNCEMENT_COLUMNS)
      .eq("is_active", true)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    setAnnouncement(error ? "error" : data);
  };

  const memberId =
    authState.status === "authenticated" ? authState.member.id : null;

  useEffect(() => {
    if (!memberId) return;
    const returnPath = takeOAuthReturnPath();
    if (returnPath && returnPath !== "/" && pathname === "/")
      void navigate(returnPath, { replace: true });
  }, [memberId, navigate, pathname]);

  useEffect(() => {
    if (!memberId) return;
    void fetchArticles();
    void getActivePoll().then(
      (poll) => {
        setActivePoll(poll);
        setPollError(false);
      },
      () => setPollError(true),
    );
    void fetchAnnouncement();
    void fetchSessionQuestions().then(
      (questions) => {
        setSessionQuestions(questions);
        setQuestionsError(false);
      },
      () => setQuestionsError(true),
    );
  }, [memberId]);

  // 목록으로 돌아올 때마다 참여 신호를 최신화 (상세에서 반응·댓글 남긴 뒤 반영)
  useEffect(() => {
    if (memberId && (isRecordList || isProfile)) void fetchEngagement();
  }, [pathname, isRecordList, isProfile, memberId]);

  const handleSaveAnnouncement = async (content: string, id?: string) => {
    if (!memberId) throw new Error("로그인이 필요해요.");
    const table = supabase.from("checkin_announcements");
    const change = id
      ? table.update({ content }).eq("id", id).eq("is_active", true)
      : table.insert({ content, created_by: memberId });
    const { data, error } = await change
      .select<typeof ANNOUNCEMENT_COLUMNS, Announcement>(ANNOUNCEMENT_COLUMNS)
      .single();
    if (error) throw new Error(error.message);
    setAnnouncement(data);
  };

  const handleDeactivateAnnouncement = async (id: string) => {
    const { error } = await supabase
      .from("checkin_announcements")
      .update({ is_active: false })
      .eq("id", id)
      .eq("is_active", true)
      .select("id")
      .single();
    if (error) throw new Error(error.message);
    setAnnouncement(null);
  };

  // 관리자가 승인한 질문을 App의 공통 질문 맵에 반영해 배너·글 등록 화면이 바로 바뀌게 한다
  const handleQuestionApproved = (session: string, question: string) =>
    setSessionQuestions((prev) => ({ ...prev, [session]: question }));

  const defaultSession = useMemo(() => {
    if (!activePoll?.confirmed_date) return undefined;
    const retroYear =
      activePoll.month === 1 ? activePoll.year - 1 : activePoll.year;
    const retroMonth = activePoll.month === 1 ? 12 : activePoll.month - 1;
    return `${retroYear}-${String(retroMonth).padStart(2, "0")}`;
  }, [activePoll]);

  // 홈 배너가 가리키는 회고 회차 (제목 "N월에 하는 (N-1)월 회고"와 같은 계산)
  const bannerSession = useMemo(() => {
    const today = new Date();
    const year = activePoll?.year ?? today.getFullYear();
    const month = activePoll?.month ?? today.getMonth() + 1;
    const d = new Date(year, month - 2, 1);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
  }, [activePoll]);

  // 글 추가
  const handleAddArticle = async (
    form: AddArticleForm,
    setStatus: (s: string) => void,
  ): Promise<AddArticleResult> => {
    const { data: sessionData, error: refreshError } =
      await supabase.auth.refreshSession();
    if (refreshError || !sessionData.session) {
      throw new Error("세션이 만료되었습니다. 다시 로그인해주세요.");
    }
    const memberId = sessionData.session.user.id;

    setStatus("파싱 중...");
    // 규칙 파싱은 p95 0.84초 안에 끝난다. 1.5초를 넘기면 서버가 본문 위치를 다시 찾는 중
    // (LLM 폴백, 규칙 0.4~0.8초 + LLM 1.4~2.3초)일 가능성이 크다
    const slowTimer = setTimeout(
      () => setStatus("본문 위치를 찾는 중..."),
      1500,
    );
    const parseResult = await supabase.functions
      .invoke<ParseContentResponse>("parse-content", { body: form })
      .finally(() => clearTimeout(slowTimer));

    // 서버에 닿지 못한 경우(401, 함수 다운 등)만 프론트가 링크를 저장한다.
    // 서버가 응답했다면 파싱 실패 시 링크 저장은 서버가 이미 했다.
    if (parseResult.error) {
      const { data: linkRow, error: linkError } = await supabase
        .from("checkin_retrospectives")
        .insert({
          member_id: memberId,
          title: form.title || form.source_url,
          source_url: form.source_url,
          source_type: detectSourceType(form.source_url),
          content_markdown: "",
          content_html: null,
          parse_status: "failed",
          session: form.session,
          presentation_order: Math.floor(Math.random() * 1000) + 1,
        })
        .select("id")
        .single()
        .overrideTypes<Pick<Retrospective, "id">, { merge: false }>();
      if (linkError) throw new Error(linkError.message);
      await fetchArticles();
      return { articleId: linkRow.id, parseError: "UNREACHABLE" };
    }
    const { data } = parseResult;
    if (!data?.success) {
      if (!data?.article_id)
        throw new Error(parseErrorMessage(data?.error_code));
      await fetchArticles();
      return { articleId: data.article_id, parseError: data.error_code };
    }

    // 이미지 처리
    let imageSaveFailed = false;
    const imageUrls: string[] = data.image_urls ?? [];
    if (imageUrls.length > 0) {
      let processed = 0;
      setStatus(`이미지 처리 중... (0/${imageUrls.length})`);

      const results = await Promise.allSettled(
        imageUrls.map(async (url: string) => {
          const result = await supabase.functions.invoke<UploadImageResponse>(
            "upload-image",
            {
              body: { image_url: url },
            },
          );
          processed++;
          setStatus(`이미지 처리 중... (${processed}/${imageUrls.length})`);
          return result;
        }),
      );

      const urlMap = new Map<string, string>();
      for (const result of results) {
        if (result.status === "fulfilled" && result.value.data?.storage_url) {
          urlMap.set(
            result.value.data.original_url,
            result.value.data.storage_url,
          );
        }
      }

      if (urlMap.size > 0) {
        imageSaveFailed = !(await saveUploadedImages(data.data, urlMap));
      }
    }

    // 목록 갱신
    await fetchArticles();
    return { articleId: data.data.id, parseError: null, imageSaveFailed };
  };

  // 감정 아바타 저장
  const handleSaveAvatar = async (articleId: string, avatar: AvatarConfig) => {
    const { error } = await supabase
      .from("checkin_retrospectives")
      .update({ avatar })
      .eq("id", articleId);
    if (error) throw new Error(error.message);
    setArticles((prev) =>
      prev.map((a) => (a.id === articleId ? { ...a, avatar } : a)),
    );
  };

  const handleRefreshArticle = async (id: string) => {
    if (articleRefresh[id]?.phase === "pending") return;
    setArticleRefresh((prev) => ({ ...prev, [id]: { phase: "pending" } }));
    const result = await refreshArticle(id).catch(() => ({
      message: parseErrorMessage("UNREACHABLE"),
    }));
    if ("article" in result) {
      const { content_html, content_markdown, parse_status, updated_at } =
        result.article;
      setArticles((prev) =>
        prev.map((article) =>
          article.id === id
            ? {
                ...article,
                content_html,
                content_markdown,
                parse_status,
                updated_at,
              }
            : article,
        ),
      );
    }
    setArticleRefresh((prev) => ({
      ...prev,
      [id]:
        "article" in result
          ? { phase: "success" }
          : { phase: "failure", message: result.message },
    }));
  };

  // 글 수정
  const handleEditArticle = async (
    id: string,
    data: { title: string; session: string; avatar?: AvatarConfig },
  ) => {
    const { error } = await supabase
      .from("checkin_retrospectives")
      .update(data)
      .eq("id", id);
    if (error) throw new Error(error.message);
    await fetchArticles();
  };

  // 수정 진입점 분기: written → /write/:id, url → 모달
  const handleEditArticleAction = (article: Retrospective) => {
    if (article.content_type === "written") {
      void navigate(`/write/${article.id}`);
    } else {
      setEditingArticle(article);
    }
  };

  // 글 삭제
  const handleDeleteArticle = async (id: string) => {
    const { data, error } = await supabase
      .from("checkin_retrospectives")
      .delete()
      .eq("id", id)
      .select("id");
    if (error) throw new Error(error.message);
    if (data.length === 0) throw new Error("삭제한 글이 없어요.");

    const article = articles.find((a) => a.id === id);
    if (article) {
      const storagePaths = extractStorageImagePaths(
        article.content_html,
        article.content_markdown,
      );
      if (storagePaths.length > 0) {
        await supabase.storage.from("checkin-images").remove(storagePaths);
      }
    }

    setArticles((prev) => prev.filter((a) => a.id !== id));
  };

  if (authState.status === "loading") {
    return (
      <div className="flex min-h-dvh items-center justify-center bg-paper-bg">
        <p className="text-sm text-paper-soft">로딩 중...</p>
      </div>
    );
  }

  if (authState.status === "unauthenticated") {
    return (
      <LoginPage
        onLogin={() => void signInWithGoogle()}
        onLocalLogin={(email) => void signInAsLocalSeed(email)}
        error={authState.error}
      />
    );
  }

  if (legacyRecord) {
    const suffix = pathname.slice("/dev/record".length);
    const { year, month } = parseRecordPath(suffix.slice(1));
    return (
      <Navigate
        replace
        to={{
          pathname: year !== null || month !== null ? suffix : "/",
          search,
          hash,
        }}
      />
    );
  }

  if (legacyArticle && !loading && !articlesError) {
    const article = articles.find(({ id }) => id === legacyArticle.params.id);
    const month = article && getMeetingMonth(article.session);
    return (
      <Navigate
        replace
        to={
          article && month
            ? { pathname: recordPath(month, article.id), search, hash }
            : "/"
        }
      />
    );
  }

  const isReminders = pathname === "/admin/reminders";
  const articleLoadMessage = "글 목록을 불러오지 못했어요.";
  const warnings = [
    isRecord && announcement === "error" && "공지를 불러오지 못했어요.",
    (isRecordList || isProfile) &&
      engagementError &&
      "글의 반응과 댓글 수를 불러오지 못했어요.",
    (isRecord || isWriting || isReminders) &&
      questionsError &&
      "공통 질문을 불러오지 못했어요.",
  ];

  return (
    <Layout
      member={authState.member}
      onLogout={() => void signOut()}
      record={isRecord}
      reading={isRecord && !!recordRoute.id}
      fullBleed={isWriting}
      noPadding={pathname === "/photos"}
    >
      {authState.error && (
        <p
          role="alert"
          className="fixed inset-x-4 top-4 z-50 mx-auto w-fit rounded-[8px] bg-paper-card px-4 py-3 text-sm text-error shadow-lg"
        >
          {authState.error}
        </p>
      )}
      {warnings.map((message) =>
        message ? (
          <p
            key={message}
            role="alert"
            className="px-4 py-3 text-sm text-error"
          >
            {message}
          </p>
        ) : null,
      )}
      <Routes>
        <Route path="/archive" element={<Navigate to="/" replace />} />
        <Route
          path="/articles/:id"
          element={
            articlesError ? (
              <p role="alert" className="text-sm text-error">
                {articleLoadMessage}
              </p>
            ) : (
              <p className="text-paper-soft">불러오는 중...</p>
            )
          }
        />
        <Route
          path="/vote"
          element={
            pollError ? (
              <p role="alert" className="py-20 text-center text-sm text-error">
                일정을 불러오지 못했어요.
              </p>
            ) : activePoll === undefined ? (
              <p
                role="status"
                className="py-20 text-center text-sm text-paper-soft"
              >
                불러오는 중...
              </p>
            ) : (
              <VotePage
                memberId={authState.member.id}
                poll={activePoll}
                onPollChange={setActivePoll}
                isAdmin={authState.member.is_admin}
                articles={articles}
              />
            )
          }
        />
        <Route
          path="/write/:id?"
          element={
            <WritePage
              key={pathname}
              memberId={authState.member.id}
              defaultSession={defaultSession}
              sessionQuestions={sessionQuestions}
              onSave={() => void fetchArticles()}
            />
          }
        />
        <Route
          path="/admin"
          element={
            // 관리자만 들어온다. 서버(RLS · Edge Function)도 is_checkin_admin()으로 따로 막는다
            authState.member.is_admin ? <Outlet /> : <Navigate to="/" replace />
          }
        >
          <Route index element={<AdminHome />} />
          <Route element={<AdminSection />}>
            <Route
              path="reminders"
              element={
                articlesError ? (
                  <p role="alert" className="text-sm text-error">
                    {articleLoadMessage}
                  </p>
                ) : (
                  <AdminRemindersPage
                    memberId={authState.member.id}
                    articles={articles}
                    sessionQuestions={sessionQuestions}
                    defaultSession={bannerSession}
                    onQuestionApproved={handleQuestionApproved}
                  />
                )
              }
            />
            <Route
              path="announcements"
              element={
                <AdminAnnouncementsPage
                  announcement={announcement}
                  authorName={authState.member.nickname}
                  onRetry={() => {
                    setAnnouncement(undefined);
                    void fetchAnnouncement();
                  }}
                  onSave={handleSaveAnnouncement}
                  onDeactivate={handleDeactivateAnnouncement}
                />
              }
            />
          </Route>
        </Route>
        <Route path="/updates" element={<UpdatesPage />} />
        <Route path="/photos" element={<PhotoAlbumPage />} />
        <Route
          path="/profile"
          element={
            <ProfilePage
              member={authState.member}
              articles={articles}
              engagement={engagement}
              engagementError={engagementError}
              loading={loading}
              articlesError={articlesError}
              onAvatarUpdate={(url) => updateMember({ avatar_url: url })}
              onNotifyCommentDmChange={(preference, value) =>
                updateMember({ [preference]: value })
              }
              onLogout={() => void signOut()}
            />
          }
        />

        <Route
          path="*"
          element={
            isRecord ? (
              <RecordPage
                route={recordRoute}
                memberId={authState.member.id}
                isAdmin={authState.member.is_admin}
                articles={articles}
                loading={loading}
                articlesError={articlesError ? articleLoadMessage : null}
                sessionQuestions={sessionQuestions}
                engagement={engagement}
                onAddClick={() => setShowAddModal(true)}
                onEdit={handleEditArticleAction}
                onDelete={handleDeleteArticle}
                refreshStatus={
                  recordRoute.id ? articleRefresh[recordRoute.id] : undefined
                }
                onRefresh={handleRefreshArticle}
                addModalOpen={showAddModal || editingArticle !== null}
                announcement={
                  typeof announcement === "object" ? announcement : null
                }
              />
            ) : (
              <Navigate to="/" replace />
            )
          }
        />
      </Routes>

      <AddArticleModal
        isOpen={showAddModal}
        onClose={() => setShowAddModal(false)}
        onSubmit={handleAddArticle}
        onSaveAvatar={handleSaveAvatar}
        defaultSession={defaultSession}
        sessionQuestions={sessionQuestions}
      />

      <EditArticleModal
        isOpen={editingArticle !== null}
        article={editingArticle}
        onClose={() => setEditingArticle(null)}
        onSubmit={(data) => handleEditArticle(editingArticle!.id, data)}
      />
    </Layout>
  );
}
