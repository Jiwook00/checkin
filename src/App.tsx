import {
  lazy,
  Suspense,
  useEffect,
  useMemo,
  useState,
  useSyncExternalStore,
} from "react";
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
  RetrospectiveBody,
  RetrospectiveEngagement,
  SessionQuestions,
  VotePoll,
} from "./types";
import {
  deactivateAnnouncement,
  fetchActiveAnnouncement,
  saveAnnouncement,
} from "./lib/announcements";
import { appNow } from "./lib/clock";
import { IS_DEMO } from "./lib/demo/mode";
import { assertCanWrite } from "./lib/demo/write-guard";
import { useDemoGuard } from "./hooks/useDemoGuard";
import EditArticleModal from "./components/EditArticleModal";
import { getActivePoll } from "./lib/vote";
import EmptyState from "./components/paper/EmptyState";
import PaperNotice from "./components/paper/PaperNotice";
import { fetchSessionQuestions } from "./lib/session-questions";
import { parseErrorMessage } from "./lib/parse-errors";
import { detectSourceType } from "./lib/source-type";
import { saveUploadedImages } from "./lib/article-images";
import { CHECKOUT_PATH } from "./lib/checkout-members";
import {
  refreshArticle,
  type ArticleRefreshStatus,
} from "./lib/article-refresh";
import Layout from "./components/Layout";
import AddArticleModal from "./components/AddArticleModal";
import LoginPage from "./components/LoginPage";
import { takeOAuthReturnPath, useAuth, type AuthApi } from "./hooks/useAuth";
import RecordPage from "./components/record/RecordPage";
import { getMeetingMonth, makeRecordPreview } from "./lib/record";
import {
  loadAdminAnnouncements,
  loadAdminNavigation,
  loadAdminReminders,
  loadPhotoAlbumPage,
  loadProfilePage,
  loadUpdatesPage,
  loadVotePage,
  loadWritePage,
  preloadOnIdle,
} from "./lib/screens";
import {
  createRetrospectiveBodyCache,
  deleteRetrospective,
  fetchRetrospectiveEngagement,
  fetchRetrospectiveList,
} from "./lib/retrospectives";
import {
  LEGACY_RECORD_ROUTE,
  parseRecordPath,
  recordPath,
} from "./lib/record-route";

// 첫 화면(기록 달 보기)에 필요 없는 화면은 따로 받는다 (#280)
const VotePage = lazy(loadVotePage);
const UpdatesPage = lazy(loadUpdatesPage);
const ProfilePage = lazy(loadProfilePage);
const PhotoAlbumPage = lazy(loadPhotoAlbumPage);
const WritePage = lazy(loadWritePage);
const CheckoutPage = lazy(() => import("./components/checkout/CheckoutPage"));
const OAuthConsentPage = lazy(() => import("./components/OAuthConsentPage"));
const DemoApp = IS_DEMO
  ? lazy(async () => {
      const [{ useDemoAuth }, { default: DemoGuardProvider }] =
        await Promise.all([
          import("./hooks/useDemoAuth"),
          import("./components/DemoGuardProvider"),
        ]);
      return {
        default: function DemoSession() {
          const auth = useDemoAuth();
          return (
            <DemoGuardProvider>
              <AppSession key={auth.sessionUserId} {...auth} />
            </DemoGuardProvider>
          );
        },
      };
    })
  : null;
const AdminRemindersPage = lazy(loadAdminReminders);
const AdminAnnouncementsPage = lazy(loadAdminAnnouncements);
const AdminHome = lazy(() =>
  loadAdminNavigation().then((m) => ({ default: m.AdminHome })),
);
const AdminSection = lazy(() =>
  loadAdminNavigation().then((m) => ({ default: m.AdminSection })),
);

// parse-content와 upload-image 응답에서 이 화면이 읽는 필드.
type ParseContentResponse =
  | {
      success: true;
      data: RetrospectiveBody & {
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
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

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
  return DemoApp ? (
    <Suspense fallback={null}>
      <DemoApp />
    </Suspense>
  ) : (
    <LiveApp />
  );
}

function LiveApp() {
  const auth = useAuth();
  // 계정이 바뀌면 이전 계정에서 가져온 데이터도 함께 버린다.
  return <AppSession key={auth.sessionUserId} {...auth} />;
}

function AppSession({
  sessionUserId,
  authState,
  signInWithGoogle,
  signInAsLocalSeed,
  signOut,
  updateMember,
}: AuthApi) {
  const guard = useDemoGuard();
  const navigate = useNavigate();
  const location = useLocation();
  const { pathname, search, hash } = location;
  const recordRoute = parseRecordPath(pathname.slice(1));
  const isRecord =
    pathname === "/" || recordRoute.year !== null || recordRoute.month !== null;
  const legacyRecord = useMatch(LEGACY_RECORD_ROUTE);
  const legacyArticle = useMatch("/articles/:id");
  const checkoutRoute = useMatch("/checkout/2026/:memberId?");
  const consentRoute = useMatch("/oauth/consent");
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
  // 본문은 로그인한 계정의 앱 세션에서만 보관한다.
  const [bodyCache] = useState(createRetrospectiveBodyCache);

  // 글 목록 가져오기
  const fetchArticles = async () => {
    setLoading(true);
    try {
      setArticles(await fetchRetrospectiveList());
      setArticlesError(false);
    } catch {
      setArticlesError(true);
    }
    setLoading(false);
  };

  // 글별 참여 신호(반응·댓글 수) 집계 — 목록 카드/상세 상단용
  const fetchEngagement = async () => {
    const { data, error } = await fetchRetrospectiveEngagement();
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
    const { data, error } = await fetchActiveAnnouncement();
    setAnnouncement(error ? "error" : data);
  };

  const memberId =
    authState.status === "authenticated" ? authState.member.id : null;

  useEffect(() => {
    if (IS_DEMO || !memberId) return;
    const returnPath = takeOAuthReturnPath();
    if (returnPath && returnPath !== "/" && pathname === "/")
      void navigate(returnPath, { replace: true });
  }, [memberId, navigate, pathname]);

  useEffect(() => {
    if (!sessionUserId) return;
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
  }, [sessionUserId]);

  // 첫 화면을 그린 뒤 놀고 있을 때 자주 여는 화면의 코드를 미리 받는다 (#280)
  const firstScreenReady = !loading;
  useEffect(() => {
    if (sessionUserId && firstScreenReady) return preloadOnIdle();
  }, [sessionUserId, firstScreenReady]);

  // 주소의 글 id로 본문을 바로 받는다. 목록을 기다리지 않아 직접 링크도 목록과 함께 받는다.
  // id 모양이 아니면 없는 글이라 받지 않는다(RecordPage가 달 목록으로 돌려보낸다)
  const readingId =
    isRecord && recordRoute.id && UUID.test(recordRoute.id)
      ? recordRoute.id
      : null;
  const body = useSyncExternalStore(bodyCache.subscribe, () =>
    readingId ? bodyCache.get(readingId) : undefined,
  );
  useEffect(() => {
    bodyCache.watch(sessionUserId ? readingId : null);
    if (sessionUserId && readingId) void bodyCache.load(readingId);
  }, [sessionUserId, readingId, bodyCache]);

  // 목록으로 돌아올 때마다 참여 신호를 최신화 (상세에서 반응·댓글 남긴 뒤 반영)
  useEffect(() => {
    if (sessionUserId && (isRecordList || isProfile)) void fetchEngagement();
  }, [pathname, isRecordList, isProfile, sessionUserId]);

  const handleSaveAnnouncement = async (content: string, id?: string) => {
    if (!memberId) throw new Error("로그인이 필요해요.");
    setAnnouncement(await saveAnnouncement(content, memberId, id));
  };

  const handleDeactivateAnnouncement = async (id: string) => {
    await deactivateAnnouncement(id);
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
    const today = appNow();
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
    assertCanWrite();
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
    assertCanWrite();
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
      bodyCache.replace({ id, content_html, content_markdown });
      setArticles((prev) =>
        prev.map((article) =>
          article.id === id
            ? {
                ...article,
                preview: makeRecordPreview(content_markdown),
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
    assertCanWrite();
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
    // 목록에는 본문이 없다. 지운 글의 본문을 돌려받아 저장소 이미지 경로를 찾는다
    const deleted = await deleteRetrospective(id);
    const storagePaths = extractStorageImagePaths(
      deleted.content_html,
      deleted.content_markdown,
    );
    if (storagePaths.length > 0) {
      await supabase.storage.from("checkin-images").remove(storagePaths);
    }

    bodyCache.remove(id);
    setArticles((prev) => prev.filter((a) => a.id !== id));
  };

  if (authState.status === "loading") {
    return (
      <div className="flex min-h-dvh items-center justify-center bg-paper-bg px-4">
        <EmptyState kind="loading" title="불러오는 중이에요" />
      </div>
    );
  }

  if (authState.status === "unauthenticated") {
    return (
      <LoginPage
        onLogin={() => void signInWithGoogle()}
        onLocalLogin={(email) => void signInAsLocalSeed(email)}
        error={authState.error}
        checkout={!IS_DEMO && checkoutRoute !== null}
      />
    );
  }

  // OAuth 동의(#335): 로그인·화이트리스트 확인을 마친 멤버에게만 보인다. 둘러보기에는 없다
  if (consentRoute) {
    if (IS_DEMO) return <Navigate to="/" replace />;
    return (
      <Suspense
        fallback={<EmptyState kind="loading" title="요청을 확인하고 있어요" />}
      >
        <OAuthConsentPage nickname={authState.member.nickname} />
      </Suspense>
    );
  }

  if (!IS_DEMO && checkoutRoute) {
    return (
      <Suspense
        fallback={
          <EmptyState kind="loading" title="체크아웃을 불러오는 중이에요" />
        }
      >
        {checkoutRoute.params.memberId === authState.member.id ? (
          <Navigate to={{ pathname: CHECKOUT_PATH, hash }} replace />
        ) : (
          <CheckoutPage
            key={`${authState.member.id}-${checkoutRoute.params.memberId ?? ""}`}
            articles={articles}
            activePoll={pollError ? "error" : activePoll}
            viewerId={authState.member.id}
            memberId={checkoutRoute.params.memberId}
          />
        )}
      </Suspense>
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
      record={isRecord}
      reading={isRecord && !!recordRoute.id}
      fullBleed={isWriting}
      noPadding={pathname === "/photos"}
    >
      {authState.error && (
        <div className="fixed inset-x-4 top-4 z-50 mx-auto w-fit max-w-full">
          <PaperNotice tone="error" title={authState.error} />
        </div>
      )}
      {warnings.map((message) =>
        message ? (
          <div key={message} className="px-4 py-3">
            <PaperNotice tone="error" title={message} />
          </div>
        ) : null,
      )}
      <Suspense
        fallback={<EmptyState kind="loading" title="불러오는 중이에요" />}
      >
        <Routes>
          <Route path="/archive" element={<Navigate to="/" replace />} />
          <Route
            path="/articles/:id"
            element={
              articlesError ? (
                <EmptyState kind="error" title={articleLoadMessage} />
              ) : (
                <EmptyState kind="loading" title="불러오는 중이에요" />
              )
            }
          />
          <Route
            path="/vote"
            element={
              pollError ? (
                <EmptyState kind="error" title="일정을 불러오지 못했어요." />
              ) : activePoll === undefined ? (
                <EmptyState kind="loading" title="불러오는 중이에요" />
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
              IS_DEMO ? (
                <Navigate to="/" replace />
              ) : (
                <WritePage
                  key={pathname}
                  memberId={authState.member.id}
                  defaultSession={defaultSession}
                  sessionQuestions={sessionQuestions}
                  onSave={() => {
                    // 본문을 고쳤으니 받아 둔 본문을 버린다
                    bodyCache.clear();
                    void fetchArticles();
                  }}
                />
              )
            }
          />
          <Route
            path="/admin"
            element={
              // 관리자만 들어온다. 서버(RLS · Edge Function)도 is_checkin_admin()으로 따로 막는다
              !IS_DEMO && authState.member.is_admin ? (
                <Outlet />
              ) : (
                <Navigate to="/" replace />
              )
            }
          >
            <Route index element={<AdminHome />} />
            <Route element={<AdminSection />}>
              <Route
                path="reminders"
                element={
                  articlesError ? (
                    <EmptyState kind="error" title={articleLoadMessage} />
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
          <Route
            path="/photos"
            element={IS_DEMO ? <Navigate to="/" replace /> : <PhotoAlbumPage />}
          />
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
                  onAddClick={() => {
                    if (!guard()) setShowAddModal(true);
                  }}
                  onEdit={handleEditArticleAction}
                  onDelete={handleDeleteArticle}
                  refreshStatus={
                    recordRoute.id ? articleRefresh[recordRoute.id] : undefined
                  }
                  onRefresh={handleRefreshArticle}
                  body={body}
                  onRetryBody={() =>
                    readingId && void bodyCache.load(readingId)
                  }
                  onPrefetchBody={bodyCache.prefetch}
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
      </Suspense>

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
