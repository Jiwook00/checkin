import { useState, type ReactNode } from "react";
import FaceX from "./FaceX";
import {
  BASE_FACE,
  BROWS,
  CHEEKS,
  COLOR_FILL,
  COLORS,
  countCombos,
  EXTRAS,
  EYES,
  MOUTHS,
  NOSES,
  randomFace,
  SHAPES,
  type Face,
  type Opt,
} from "./options";

// /dev/faces — 이달의 얼굴 파츠 확장 시안 (#210)

type AxisKey = Exclude<keyof Face, "color">;

const AXES: {
  key: AxisKey;
  title: string;
  opts: Opt<string>[];
  // 그 축이 잘 보이게 나머지를 고정한 얼굴
  base: Partial<Face>;
}[] = [
  { key: "shape", title: "모양", opts: SHAPES, base: {} },
  { key: "eyes", title: "눈", opts: EYES, base: {} },
  { key: "brows", title: "눈썹", opts: BROWS, base: { eyes: "dots" } },
  { key: "nose", title: "코", opts: NOSES, base: {} },
  { key: "mouth", title: "입", opts: MOUTHS, base: {} },
  { key: "cheeks", title: "볼", opts: CHEEKS, base: { eyes: "happy" } },
  { key: "extra", title: "소품", opts: EXTRAS, base: { color: "teal" } },
];

const fmt = (n: number) => n.toLocaleString("ko-KR");

function NewBadge() {
  return (
    <span className="absolute -right-1 -top-1 rounded-full bg-primary px-1.5 text-[9px] font-bold leading-4 text-on-primary">
      NEW
    </span>
  );
}

function Tile({
  selected,
  onClick,
  label,
  isNew,
  children,
  size = "md",
}: {
  selected?: boolean;
  onClick?: () => void;
  label: string;
  isNew?: boolean;
  children: ReactNode;
  size?: "sm" | "md";
}) {
  return (
    <button
      type="button"
      title={label}
      onClick={onClick}
      className={`relative flex shrink-0 flex-col items-center justify-center rounded-[8px] border transition-all ${
        size === "md" ? "h-[76px] w-[64px] gap-1" : "h-11 w-11"
      } ${
        selected
          ? "border-ink bg-surface-strong"
          : "border-hairline bg-surface-card hover:border-muted"
      }`}
    >
      {children}
      {size === "md" && (
        <span className="text-[10px] leading-none text-muted">{label}</span>
      )}
      {isNew && <NewBadge />}
    </button>
  );
}

function Section({
  title,
  desc,
  children,
}: {
  title: string;
  desc?: string;
  children: ReactNode;
}) {
  return (
    <section className="space-y-4">
      <div>
        <h2 className="text-lg font-bold text-ink">{title}</h2>
        {desc && <p className="mt-1 text-sm text-muted">{desc}</p>}
      </div>
      {children}
    </section>
  );
}

// ── 1. 파츠 갤러리 ─────────────────────────────────────────

function PartsGallery() {
  return (
    <div className="space-y-6">
      <div>
        <p className="mb-2 text-xs font-medium text-muted">
          색 <span className="text-muted-soft">({COLORS.length})</span>
        </p>
        <div className="flex flex-wrap gap-2">
          {COLORS.map((c) => (
            <Tile key={c.value} label={c.label} isNew={c.isNew}>
              <span
                className="h-8 w-8 rounded-full"
                style={{ backgroundColor: COLOR_FILL[c.value] }}
              />
            </Tile>
          ))}
        </div>
      </div>
      {AXES.map((axis) => (
        <div key={axis.key}>
          <p className="mb-2 text-xs font-medium text-muted">
            {axis.title}{" "}
            <span className="text-muted-soft">
              ({axis.opts.length}
              {axis.opts.some((o) => o.isNew) &&
                ` · 새 ${axis.opts.filter((o) => o.isNew).length}`}
              )
            </span>
          </p>
          <div className="flex flex-wrap gap-2">
            {axis.opts.map((o) => (
              <Tile key={o.value} label={o.label} isNew={o.isNew}>
                <FaceX
                  size={40}
                  face={{ ...BASE_FACE, ...axis.base, [axis.key]: o.value }}
                />
              </Tile>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

// ── 2. 랜덤 조합 ─────────────────────────────────────────

function makeFaces(n: number) {
  return Array.from({ length: n }, randomFace);
}

function RandomGrid() {
  const [faces, setFaces] = useState(() => makeFaces(30));
  return (
    <div className="space-y-5">
      <button
        type="button"
        onClick={() => setFaces(makeFaces(30))}
        className="rounded-[8px] bg-primary px-4 py-2 text-sm font-medium text-on-primary hover:bg-primary-active"
      >
        🎲 다시 섞기
      </button>
      <div className="grid grid-cols-5 gap-4 sm:grid-cols-10">
        {faces.map((f, i) => (
          <div key={i} className="flex justify-center">
            <FaceX face={f} size={56} />
          </div>
        ))}
      </div>
      <div>
        <p className="mb-2 text-xs font-medium text-muted">
          작은 크기 (배너·카드 24px)에서 뭉개지는지
        </p>
        <div className="flex flex-wrap gap-2 rounded-[8px] bg-surface-strong p-3">
          {faces.map((f, i) => (
            <FaceX key={i} face={f} size={24} />
          ))}
        </div>
      </div>
    </div>
  );
}

// ── 3. 고르기 UI 3안 ─────────────────────────────────────────

const PICK_AXES = {
  shape: { title: "모양", opts: SHAPES },
  eyes: { title: "눈", opts: EYES },
  brows: { title: "눈썹", opts: BROWS },
  nose: { title: "코", opts: NOSES },
  mouth: { title: "입", opts: MOUTHS },
  cheeks: { title: "볼", opts: CHEEKS },
  extra: { title: "소품", opts: EXTRAS },
} satisfies Record<AxisKey, { title: string; opts: Opt<string>[] }>;

function ColorRow({
  face,
  onChange,
  scroll,
}: {
  face: Face;
  onChange: (f: Face) => void;
  scroll?: boolean;
}) {
  return (
    <div
      className={`flex gap-2 ${scroll ? "overflow-x-auto pb-1" : "flex-wrap"}`}
    >
      {COLORS.map((c) => (
        <button
          key={c.value}
          type="button"
          title={c.label}
          onClick={() => onChange({ ...face, color: c.value })}
          className={`h-7 w-7 shrink-0 rounded-full border-2 transition-all ${
            face.color === c.value
              ? "scale-110 border-ink"
              : "border-transparent hover:scale-105"
          }`}
          style={{ backgroundColor: COLOR_FILL[c.value] }}
        />
      ))}
    </div>
  );
}

function AxisTiles({
  axis,
  face,
  onChange,
  scroll,
}: {
  axis: AxisKey;
  face: Face;
  onChange: (f: Face) => void;
  scroll?: boolean;
}) {
  return (
    <div
      className={`flex gap-2 ${scroll ? "overflow-x-auto pb-1" : "flex-wrap"}`}
    >
      {PICK_AXES[axis].opts.map((o) => (
        <Tile
          key={o.value}
          size="sm"
          label={o.label}
          selected={face[axis] === o.value}
          onClick={() => onChange({ ...face, [axis]: o.value })}
        >
          <FaceX size={34} face={{ ...face, [axis]: o.value }} />
        </Tile>
      ))}
    </div>
  );
}

function PickerShell({
  face,
  onChange,
  children,
}: {
  face: Face;
  onChange: (f: Face) => void;
  children: ReactNode;
}) {
  return (
    <div className="w-full max-w-[358px] rounded-[12px] bg-canvas p-5 shadow-xl">
      <h3 className="mb-1 text-lg font-bold text-ink">이번 달 나의 감정은?</h3>
      <p className="mb-4 text-xs text-muted">
        글에 표시될 캐릭터를 자유롭게 꾸며보세요
      </p>
      <div className="relative flex justify-center border-b border-hairline pb-4 pt-2">
        <FaceX face={face} size={80} />
        <button
          type="button"
          title="아무렇게나"
          onClick={() => onChange(randomFace())}
          className="absolute bottom-4 right-0 rounded-full border border-hairline bg-surface-card px-2.5 py-1 text-xs text-body hover:border-muted"
        >
          🎲 아무렇게나
        </button>
      </div>
      {children}
      <button
        type="button"
        className="mt-5 w-full rounded-[8px] bg-primary py-2.5 text-sm font-medium text-on-primary"
      >
        완료
      </button>
    </div>
  );
}

const TABS: { label: string; axes: (AxisKey | "color")[] }[] = [
  { label: "얼굴", axes: ["eyes", "brows", "nose", "mouth"] },
  { label: "꾸미기", axes: ["cheeks", "extra"] },
  { label: "색·모양", axes: ["color", "shape"] },
];

function AxisBlock({
  axis,
  face,
  onChange,
  scroll,
}: {
  axis: AxisKey | "color";
  face: Face;
  onChange: (f: Face) => void;
  scroll?: boolean;
}) {
  return (
    <div>
      <p className="mb-2 text-xs font-medium text-muted">
        {axis === "color" ? "색상" : PICK_AXES[axis].title}
      </p>
      {axis === "color" ? (
        <ColorRow face={face} onChange={onChange} scroll={scroll} />
      ) : (
        <AxisTiles
          axis={axis}
          face={face}
          onChange={onChange}
          scroll={scroll}
        />
      )}
    </div>
  );
}

function PickerTabs() {
  const [face, setFace] = useState<Face>(BASE_FACE);
  const [tab, setTab] = useState(0);
  return (
    <PickerShell face={face} onChange={setFace}>
      <div className="mt-3 flex gap-1 rounded-[8px] bg-surface-strong p-1">
        {TABS.map((t, i) => (
          <button
            key={t.label}
            type="button"
            onClick={() => setTab(i)}
            className={`flex-1 rounded-[6px] py-1.5 text-xs font-medium transition-colors ${
              tab === i ? "bg-canvas text-ink shadow-sm" : "text-muted"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>
      <div className="max-h-[300px] space-y-4 overflow-y-auto pt-4">
        {(TABS[tab]?.axes ?? []).map((a) => (
          <AxisBlock key={a} axis={a} face={face} onChange={setFace} />
        ))}
      </div>
    </PickerShell>
  );
}

function PickerStack() {
  const [face, setFace] = useState<Face>(BASE_FACE);
  const order: (AxisKey | "color")[] = [
    "color",
    "shape",
    "eyes",
    "brows",
    "nose",
    "mouth",
    "cheeks",
    "extra",
  ];
  return (
    <PickerShell face={face} onChange={setFace}>
      <div className="max-h-[340px] space-y-4 overflow-y-auto pt-3">
        {order.map((a) => (
          <AxisBlock key={a} axis={a} face={face} onChange={setFace} />
        ))}
      </div>
    </PickerShell>
  );
}

function PickerRows() {
  const [face, setFace] = useState<Face>(BASE_FACE);
  const order: (AxisKey | "color")[] = [
    "color",
    "shape",
    "eyes",
    "brows",
    "nose",
    "mouth",
    "cheeks",
    "extra",
  ];
  return (
    <PickerShell face={face} onChange={setFace}>
      <div className="space-y-3 pt-3">
        {order.map((a) => (
          <AxisBlock key={a} axis={a} face={face} onChange={setFace} scroll />
        ))}
      </div>
    </PickerShell>
  );
}

function PickerOptions() {
  const variants = [
    {
      label: "A. 탭형",
      desc: "얼굴 / 꾸미기 / 색·모양 세 탭으로 나눈다. 한 번에 보이는 양이 적어 폰에서 덜 부담스럽다.",
      el: <PickerTabs />,
    },
    {
      label: "B. 세로 나열 (현행 확장)",
      desc: "지금처럼 위에서 아래로 모두 나열하고 눈썹·볼·소품 칸을 더한다. 가장 단순하지만 스크롤이 길어진다.",
      el: <PickerStack />,
    },
    {
      label: "C. 가로 줄형",
      desc: "축마다 한 줄, 옆으로 넘긴다. 모든 축이 한 화면에 들어오고 스크롤 없이 훑을 수 있다.",
      el: <PickerRows />,
    },
  ];
  return (
    <div className="grid gap-8 lg:grid-cols-3">
      {variants.map((v) => (
        <div key={v.label} className="min-w-0 space-y-3">
          <div>
            <p className="font-semibold text-ink">{v.label}</p>
            <p className="text-xs text-muted">{v.desc}</p>
          </div>
          <div className="flex justify-center rounded-[12px] bg-black/50 px-2 py-6 sm:px-4">
            {v.el}
          </div>
        </div>
      ))}
    </div>
  );
}

export default function FacesPreview() {
  return (
    <div className="min-h-screen bg-surface-soft px-4 py-10 sm:px-8">
      <div className="mx-auto max-w-6xl space-y-14">
        <header>
          <a href="/dev" className="text-xs text-muted hover:text-body">
            ← Design Preview
          </a>
          <h1 className="mt-2 text-2xl font-black text-ink">
            이달의 얼굴 — 파츠 확장 시안
          </h1>
          <p className="mt-2 text-sm text-body">
            조합 수 <b>{fmt(countCombos(false))}</b> →{" "}
            <b>{fmt(countCombos(true))}</b>. 새 축은 <b>눈썹·볼·소품</b>, 기존
            축에는 <b>모양 4·색 3</b>을 더했다. 저장된 얼굴은 새 축이 없으니
            &ldquo;없음&rdquo;으로 보면 그대로 그려진다.
          </p>
        </header>

        <Section
          title="1. 새 파츠 후보"
          desc="NEW가 붙은 것이 후보. 빼고 싶은 것·더 넣고 싶은 것을 골라 주세요."
        >
          <PartsGallery />
        </Section>

        <Section
          title="2. 아무렇게나 조합"
          desc="꾸미기 축은 절반쯤 '없음'이 나오게 섞었다. 과한 얼굴이 많은지 본다."
        >
          <RandomGrid />
        </Section>

        <Section
          title="3. 고르기 화면 3안"
          desc="선택지가 늘어난 만큼 고르기 화면을 어떻게 나눌지. 세 안 모두 실제로 눌러볼 수 있고, 🎲로 아무 얼굴에서 시작할 수 있다."
        >
          <PickerOptions />
        </Section>
      </div>
    </div>
  );
}
