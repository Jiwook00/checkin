import { useEffect, useState } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import EmptyState from "./paper/EmptyState";
import PageHeader from "./paper/PageHeader";

interface GithubRelease {
  id: number;
  tag_name: string;
  name: string;
  body: string;
  published_at: string;
  html_url: string;
}

export default function UpdatesPage() {
  const [releases, setReleases] = useState<GithubRelease[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  useEffect(() => {
    fetch("https://api.github.com/repos/Jiwook00/checkin/releases")
      .then((res) => {
        if (!res.ok) throw new Error();
        return res.json();
      })
      .then((data: GithubRelease[]) => {
        setReleases(data);
      })
      .catch(() => setError(true))
      .finally(() => setLoading(false));
  }, []);

  return (
    <section className="px-4 pt-4 pb-8 md:px-7 md:pt-6">
      <PageHeader title="업데이트" />
      {loading ? (
        <EmptyState kind="loading" title="불러오는 중..." />
      ) : error ? (
        <EmptyState kind="error" title="업데이트 정보를 불러오지 못했습니다." />
      ) : releases.length === 0 ? (
        <EmptyState kind="empty" title="아직 올라온 업데이트가 없어요." />
      ) : (
        <div className="space-y-4">
          {releases.map((release) => (
            <article
              key={release.id}
              className="rounded-paper-card bg-paper-card p-5 md:p-6"
            >
              <header className="mb-3 flex flex-wrap items-baseline gap-x-3 gap-y-1">
                <h2 className="font-paper-title text-lg font-bold text-paper-ink">
                  {release.name || release.tag_name}
                </h2>
                <time
                  dateTime={release.published_at}
                  className="text-[13px] text-paper-soft"
                >
                  {new Date(release.published_at).toLocaleDateString("ko-KR", {
                    year: "numeric",
                    month: "long",
                    day: "numeric",
                  })}
                </time>
              </header>
              <div className="prose prose-sm max-w-none font-paper-ui text-paper-ink wrap-anywhere prose-headings:font-paper-title prose-headings:text-paper-ink prose-a:text-paper-ink prose-a:underline prose-strong:text-paper-ink prose-code:font-normal prose-code:text-paper-ink prose-li:marker:text-paper-faint">
                <ReactMarkdown remarkPlugins={[remarkGfm]}>
                  {release.body}
                </ReactMarkdown>
              </div>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
