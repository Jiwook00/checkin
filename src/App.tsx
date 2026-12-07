import { useEffect, useMemo, useState } from "react";
import {
  Routes,
  Route,
  Navigate,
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
import Layout from "./components/Layout";
import SessionBanner from "./components/SessionBanner";
import SessionFilter from "./components/SessionFilter";
import ArticleList from "./components/ArticleList";
import ArticleReader from "./components/ArticleReader";
import AddArticleModal from "./components/AddArticleModal";
import LoginPage from "./components/LoginPage";
import VotePage from "./components/VotePage";
import AnnouncementBanner from "./components/AnnouncementBanner";
import UpdatesPage from "./components/UpdatesPage";
import { useAuth } from "./hooks/useAuth";
import ProfilePage from "./components/ProfilePage";
import ArchivePage from "./components/ArchivePage";
import PhotoAlbumPage from "./components/PhotoAlbumPage";
import WritePage from "./components/WritePage";
import AdminRemindersPage from "./components/admin/AdminRemindersPage";
import RecordPage from "./components/record/RecordPage";
import { parseRecordPath, RECORD_ROUTE } from "./lib/record-route";

// parse-content와 upload-image 응답에서 이 화면이 읽는 필드.
type ParseContentResponse =
  | {
      success: true;
      data: Pick<Retrospective, "id" | "content_html" | "content_markdown">;
      image_urls: string[];
    }
  | { success: false; article_id: string | null; error_code: string }
  | { success: false; article_id?: never; error_code?: never };

type UploadImageResponse =
  | { success: true; original_url: string; storage_url: string }
  | { success: false; storage_url?: never };

const BUCKET_PREFIX = "/checkin-images/";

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
  const recordMatch = useMatch(RECORD_ROUTE);
  const isRecord = import.meta.env.DEV && recordMatch !== null;
  const recordRoute = parseRecordPath(recordMatch?.params["*"]);
  const isRecordList = isRecord && !recordRoute.id;
  const [articles, setArticles] = useState<Retrospective[]>([]);
  const [loading, setLoading] = useState(true);
  const [showAddModal, setShowAddModal] = useState(false);
  const [selectedSession, setSelectedSession] = useState(() => {
    const today = new Date();
    const d = new Date(today.getFullYear(), today.getMonth() - 1, 1);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
  });
  const [activePoll, setActivePoll] = useState<VotePoll | null>(null);
  const [announcement, setAnnouncement] = useState<Announcement | null>(null);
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

    if (!error && data) {
      setArticles(data);
    }
    setLoading(false);
  };

  // 글별 참여 신호(반응·댓글 수) 집계 — 목록 카드/상세 상단용
  const fetchEngagement = async () => {
    const { data } = await supabase
      .from("checkin_retrospective_engagement")
      .select("*")
      .overrideTypes<RetrospectiveEngagement[], { merge: false }>();
    if (data) {
      const map: Record<string, RetrospectiveEngagement> = {};
      for (const row of data) {
        map[row.retrospective_id] = row;
      }
      setEngagement(map);
    }
  };

  const fetchAnnouncement = async () => {
    const columns = "*, checkin_members!created_by(nickname)";
    const { data } = await supabase
      .from("checkin_announcements")
      .select<typeof columns, Announcement>(columns)
      .eq("is_active", true)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    setAnnouncement(data ?? null);
  };

  const memberId =
    authState.status === "authenticated" ? authState.member.id : null;

  useEffect(() => {
    if (!memberId) return;
    void fetchArticles();
    void getActivePoll().then(setActivePoll);
    void fetchAnnouncement();
    void fetchSessionQuestions().then(setSessionQuestions);
  }, [memberId]);

  // 목록으로 돌아올 때마다 참여 신호를 최신화 (상세에서 반응·댓글 남긴 뒤 반영)
  useEffect(() => {
    if (memberId && (location.pathname === "/" || isRecordList))
      void fetchEngagement();
  }, [location.pathname, isRecordList, memberId]);

  const handleAddAnnouncement = async (content: string) => {
    const { data: sessionData } = await supabase.auth.getSession();
    if (!sessionData.session) return;
    const { error } = await supabase.from("checkin_announcements").insert({
      content,
      created_by: sessionData.session.user.id,
    });
    if (error) throw new Error(error.message);
    await fetchAnnouncement();
  };

  const handleDeactivateAnnouncement = async (id: string) => {
    const { error } = await supabase
      .from("checkin_announcements")
      .update({ is_active: false })
      .eq("id", id);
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

  // 홈 배너가 가리키는 회고 회차 (SessionBanner 제목 "N월에 하는 (N-1)월 회고"와 같은 계산)
  const bannerSession = useMemo(() => {
    const today = new Date();
    const year = activePoll?.year ?? today.getFullYear();
    const month = activePoll?.month ?? today.getMonth() + 1;
    const d = new Date(year, month - 2, 1);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
  }, [activePoll]);

  // 최근 3개월 세션 목록 (동적 계산)
  const recentSessions = useMemo(() => {
    const today = new Date();
    return Array.from({ length: 3 }, (_, i) => {
      const d = new Date(today.getFullYear(), today.getMonth() - 1 - i, 1);
      return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
    });
  }, []);

  // 회차 내 정렬: presentation_order 높은 순, 없으면 등록 순
  const sortWithinSession = (arr: Retrospective[]): Retrospective[] =>
    [...arr].sort((a, b) => {
      if (a.session !== b.session) return b.session.localeCompare(a.session);
      if (a.presentation_order !== null && b.presentation_order !== null)
        return b.presentation_order - a.presentation_order;
      if (a.presentation_order !== null) return -1;
      if (b.presentation_order !== null) return 1;
      return (
        new Date(a.created_at).getTime() - new Date(b.created_at).getTime()
      );
    });

  // 필터링된 글 목록
  const filteredArticles = useMemo(() => {
    const filtered = articles.filter((a) => {
      if (!recentSessions.includes(a.session)) return false;
      if (selectedSession && a.session !== selectedSession) return false;
      return true;
    });
    return sortWithinSession(filtered);
  }, [articles, recentSessions, selectedSession]);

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
        let content_html: string = data.data.content_html ?? "";
        let content_markdown: string = data.data.content_markdown ?? "";

        for (const [original, uploaded] of urlMap) {
          content_html = content_html.replaceAll(
            `src="${original}"`,
            `src="${uploaded}"`,
          );
          content_markdown = content_markdown.replaceAll(
            `](${original})`,
            `](${uploaded})`,
          );
        }

        await supabase
          .from("checkin_retrospectives")
          .update({ content_html, content_markdown })
          .eq("id", data.data.id);
      }
    }

    // 목록 갱신
    await fetchArticles();
    return { articleId: data.data.id, parseError: null };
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

  // 글 수정
  const handleEditArticle = async (
    id: string,
    data: { title: string; session: string },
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

    const { error } = await supabase
      .from("checkin_retrospectives")
      .delete()
      .eq("id", id);
    if (error) throw new Error(error.message);
    setArticles((prev) => prev.filter((a) => a.id !== id));
  };

  if (authState.status === "loading") {
    return (
      <div className="flex min-h-screen items-center justify-center bg-stone-50">
        <p className="text-sm text-muted">로딩 중...</p>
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

  if (isRecord) {
    return (
      <>
        <RecordPage
          route={recordRoute}
          member={authState.member}
          articles={articles}
          loading={loading}
          sessionQuestions={sessionQuestions}
          engagement={engagement}
          onAddClick={() => setShowAddModal(true)}
          addModalOpen={showAddModal}
        />
        <AddArticleModal
          isOpen={showAddModal}
          onClose={() => setShowAddModal(false)}
          onSubmit={handleAddArticle}
          onSaveAvatar={handleSaveAvatar}
          defaultSession={defaultSession}
          sessionQuestions={sessionQuestions}
        />
      </>
    );
  }

  return (
    <Layout
      nickname={authState.member.nickname}
      isAdmin={authState.member.is_admin}
      onLogout={() => void signOut()}
      onAddClick={() => setShowAddModal(true)}
      fullBleed={
        location.pathname === "/archive" ||
        location.pathname.startsWith("/write")
      }
      noPadding={location.pathname === "/photos"}
    >
      <Routes>
        <Route
          path="/"
          element={
            <>
              <AnnouncementBanner
                announcement={announcement}
                onAdd={handleAddAnnouncement}
                onDeactivate={handleDeactivateAnnouncement}
              />
              <SessionBanner
                onAddClick={() => setShowAddModal(true)}
                activePoll={activePoll}
                question={sessionQuestions[bannerSession]}
              />
              <div className="hidden md:block">
                <SessionFilter
                  sessions={recentSessions}
                  selectedSession={selectedSession}
                  onSessionChange={setSelectedSession}
                />
              </div>
              {loading ? (
                <div className="py-20 text-center">
                  <p className="text-muted">불러오는 중...</p>
                </div>
              ) : (
                <ArticleList
                  articles={filteredArticles}
                  engagement={engagement}
                  onArticleClick={(article) =>
                    void navigate(`/articles/${article.id}`)
                  }
                  currentMemberId={authState.member.id}
                  onEdit={handleEditArticleAction}
                  onDelete={handleDeleteArticle}
                />
              )}
            </>
          }
        />
        <Route
          path="/articles/:id"
          element={
            <ArticleReader
              articles={articles}
              loading={loading}
              currentMemberId={authState.member.id}
              onEdit={handleEditArticleAction}
            />
          }
        />
        <Route path="/archive" element={<ArchivePage articles={articles} />} />
        <Route
          path="/vote"
          element={
            <>
              <AnnouncementBanner
                announcement={announcement}
                onAdd={handleAddAnnouncement}
                onDeactivate={handleDeactivateAnnouncement}
              />
              <VotePage
                memberId={authState.member.id}
                poll={activePoll}
                onPollChange={setActivePoll}
                isAdmin={authState.member.is_admin}
              />
            </>
          }
        />
        <Route
          path="/write"
          element={
            <WritePage
              memberId={authState.member.id}
              defaultSession={defaultSession}
              sessionQuestions={sessionQuestions}
              onSave={() => void fetchArticles()}
            />
          }
        />
        <Route
          path="/write/:id"
          element={
            <WritePage
              memberId={authState.member.id}
              defaultSession={defaultSession}
              sessionQuestions={sessionQuestions}
              onSave={() => void fetchArticles()}
            />
          }
        />
        <Route
          path="/admin/reminders"
          element={
            // 관리자만 들어온다. 서버(RLS · Edge Function)도 is_checkin_admin()으로 따로 막는다
            authState.member.is_admin ? (
              <AdminRemindersPage
                memberId={authState.member.id}
                articles={articles}
                sessionQuestions={sessionQuestions}
                defaultSession={bannerSession}
                onQuestionApproved={handleQuestionApproved}
              />
            ) : (
              <Navigate to="/" replace />
            )
          }
        />
        <Route path="/updates" element={<UpdatesPage />} />
        <Route path="/photos" element={<PhotoAlbumPage />} />
        <Route
          path="/profile"
          element={
            <ProfilePage
              member={authState.member}
              onAvatarUpdate={(url) => updateMember({ avatar_url: url })}
              onNotifyCommentDmChange={(preference, value) =>
                updateMember({ [preference]: value })
              }
            />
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
