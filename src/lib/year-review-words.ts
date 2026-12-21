// 체크아웃 "자주 쓴 말": 글을 낱말·문장으로 나누고 사람마다 많이 쓴 말을 센다 (#328, 에픽 #307)
//
// 횟수는 AI가 아니라 여기서 센다. Deno 스크립트도 import하므로 타입 말고는 다른 모듈을 import하지 않는다.
//
// 형태소 분석기 대신, 낱말 끝의 조사와 "하다" 꼴을 떼어 같은 말로 센다. 떼고 남은 말이 명사로 쓰인 흔적(다른 곳에서
// 맨몸으로 나오거나 "를·가·의·에…"가 붙어 나옴)이 있을 때만 뗀다. 사람마다 글이 적어서 모임 전체 글을 흔적으로 본다.

import type { YearReviewSentence } from "./year-review.ts";

/** 원문 한 문장(자주 쓴 말의 문장·첫 문장·이어진 이야기의 처음·끝·주제 대표 문장) 상한 */
export const QUOTE_MAX = 80;
export const WORDS_TOP = 3;
export const WORD_MIN_COUNT = 2;
export const WORD_SENTENCES_MAX = 7;

/** 글자 수 (한글 한 글자 = 1, 공백 포함) */
export const charLength = (s: string) => [...s].length;
export const squashSpaces = (s: string) => s.replace(/\s+/g, " ").trim();
const len = charLength;

const words = (list: string) => list.split(/\s+/).filter(Boolean);
/** 명사 뒤에만 붙는 조사 (뗀 말이 명사라는 흔적) */
const NOUN_JOSA = words(
  "를 가 의 에 에서 에게 에겐 에는 에도 에서는 에서도 에서의 에선 엔 으로 로 으로는 로는 으로도 로도 으론 론 와 과 와는 과는 와도 과도 까지 부터 처럼 한테 이랑 랑 마다 이나 이라는 이란 이었다 였다 이다",
);
/** 동사 어미와 모양이 같아 흔적으로 보지 않지만 떼기는 하는 조사 */
const WEAK_JOSA = words(
  "은 는 을 이 도 만 보다 이랑 이고 이며 인 이지만 라고 이라고 라는 란 야 이야 예요 이에요 하고 께",
);
/** "운동했다"의 "했다" 같은 꼴. 앞말이 명사로 쓰인 흔적이 있을 때만 뗀다 */
const HADA = words(
  "하다 했다 한다 하고 하는 하며 하면 하면서 해서 해야 해도 했고 했는데 했지만 했던 했을 할 한 함 하기 하게 하지 하지만 해 했 합니다 했습니다 하려고 하러 하니 했어요 해요 해졌다 해보니 해봤다 해본 되다 됐다 되었다 된다 되고 되는 된 될 되면 돼서 되어 돼",
);
const JOSA = [...new Set([...NOUN_JOSA, ...WEAK_JOSA])];
const SUFFIXES = [
  ...new Set([...JOSA, ...JOSA.map((j) => `들${j}`), "들", ...HADA]),
].sort((a, b) => b.length - a.length);
const JOSA_ENDS = new RegExp(`(${JOSA.join("|")})$`);
/** 맨몸으로 나와도 명사로 보지 않는 끝 (동사·형용사 꼴) */
const PREDICATE_ENDS =
  /(다|요|죠|고|며|면|서|지|게|니|네|데|까|자|라|래|던|든|런|았|었|겠|였|했|해|돼|어|아|여|워|봐|줘|써|한|할|된|될|운|울|쁜|픈)$/;
/** 흔적으로 보지 않는 앞말 (관형형·연결형 꼴). "가"는 "있다가·있어서가"처럼 어미 뒤에도 붙어서 더 거른다 */
const NOT_NOUN_STEM = /(는|던|았|었|겠|했|였|해|돼|봐|줘|써)$/;
const NOT_NOUN_STEM_GA = /(다|서|고|면|지|라|며|게)$/;

/** 세지 않는 말. 횟수가 많아도 그 사람을 보여 주지 않는 말이다 */
export const STOPWORDS = new Set(
  words(`것 거 게 걸 건 겁 수 때 더 덜 잘 또 좀 꼭 안 못 다 그 이 저 나 내 너 날 난 제 저희 우리 뭐 왜 줄 중 등 및 번 개 명 분 시
  일 월 년 해 달 주 간 후 전 앞 뒤 위 속 밖 말 듯 뿐 적 만 채 쪽 편 점 식 하 되 있 없 같 많 좋 싶 보 가 오 알 데 대 바 터 곳 측 한 두 세 네
  생각 시간 사람 정도 부분 경우 이번 이번달 지난달 지난번 다음 다음달 오늘 어제 내일 요즘 최근 지금 이제 아직 올해 작년 내년 하루 이틀
  한달 매일 매번 항상 가끔 계속 다시 조금 많이 너무 정말 진짜 그냥 아주 매우 가장 제일 모두 다들 함께 같이 역시 결국 드디어 바로 이미
  벌써 아마 특히 사실 물론 그리고 그래서 하지만 그런데 근데 그러나 또한 그럼 그러니 그렇게 이렇게 저렇게 어떻게 그런 이런 저런 어떤 무슨
  다른 모든 여러 몇 각 이것 그것 저것 여기 거기 저기 이곳 그곳 자체 이후 이전 동안 사이 처음 마지막 끝 이야기 얘기 느낌 기분 마음
  덕분 때문 위해 통해 대해 관련 정리 회고 모임 이달 월간 글 내용 문제 이유 방법 상황 의미 자신 스스로 본인 서로 하나 둘 셋 한번 첫
  이상 이하 그때 이때 언제 어디 누구 무엇 뭔가 무언가 그게 이게 저게 그건 이건 등등 경험 결과 과정 상태 기간 순간 정말로 진심 이미
  하기 되기 보기 가기 오기 그거 이거 저거 이런저런 여러가지 가지 얼마 얼마나 대부분 전부 일단 우선 먼저 나중 요번 저번 이날 그날 매달
  한편 반면 다만 오히려 괜히 그나마 거의 별로 전혀 점점 훨씬 가득 혼자 직접 자주 항상 늘 잠깐 잠시 금방 다음주 이번주 지난주 주간
  달간 시기 당시 현재 미래 과거 오랜만 한동안 생활 모습 사람들 친구 뭐든 무엇보다 무엇이든 그중 이중 정말정말 너무너무
  있다 없다 한다 했다 된다 같다 아니다 원래 오래 실제 사용 시작 준비 진행 처리 질문 작업 개발 필요 이용 활용 정말루 나름 제대로 공통 만드 만들`),
);

type Token = { token: string; index: number };

function tokens(text: string): Token[] {
  const out: Token[] = [];
  const re =
    /[A-Za-z][A-Za-z0-9+#]*(?:[.\-'][A-Za-z0-9+#]+)*[가-힣]*|[가-힣]+|[0-9][0-9A-Za-z가-힣.,]*/g;
  for (const m of text.normalize("NFC").matchAll(re))
    out.push({ token: m[0], index: m.index });
  return out;
}

/** 명사로 쓰인 흔적: 맨몸으로 나온 말, 명사 조사가 붙어 나온 말의 앞부분 */
export function nounEvidence(texts: string[]): {
  bare: Set<string>;
  strong: Set<string>;
} {
  const bare = new Set<string>();
  const strong = new Set<string>();
  for (const text of texts)
    for (const { token } of tokens(text)) {
      if (!/^[가-힣]+$/.test(token)) continue;
      if (!JOSA_ENDS.test(token) && !PREDICATE_ENDS.test(token))
        bare.add(token);
      for (const j of NOUN_JOSA)
        for (const suffix of [j, `들${j}`]) {
          const stem = token.slice(0, -suffix.length);
          if (
            token.endsWith(suffix) &&
            stem &&
            !NOT_NOUN_STEM.test(stem) &&
            !(j === "가" && NOT_NOUN_STEM_GA.test(stem))
          )
            strong.add(stem);
        }
    }
  return { bare, strong };
}

type Evidence = ReturnType<typeof nounEvidence>;

/** 낱말 하나를 셀 말로 바꾼다. 셀 말이 아니면 null. 영어는 소문자 열쇠를 돌려준다 */
function stemOf(token: string, ev: Evidence): string | null {
  if (/^[0-9]/.test(token)) return null;
  const latin = /^([A-Za-z][A-Za-z0-9+#.\-']*)[가-힣]*$/.exec(token)?.[1];
  if (latin) return latin.length >= 2 ? latin.toLowerCase() : null;
  for (const suffix of SUFFIXES) {
    if (token.length <= suffix.length || !token.endsWith(suffix)) continue;
    const stem = token.slice(0, -suffix.length);
    // 한 글자 말은 명사 조사가 붙은 흔적이 있을 때만 (아이 → 아 같은 실수를 막는다)
    if (ev.strong.has(stem) || (stem.length > 1 && ev.bare.has(stem)))
      return stem;
  }
  if (ev.strong.has(token)) return token;
  if (JOSA_ENDS.test(token) || PREDICATE_ENDS.test(token)) return null;
  return token;
}

/**
 * 자주 쓴 말: 조사를 떼고 같은 말로 세어(같은 글 안의 반복도 센다) 의미 없는 말을 빼고 상위 3개.
 * 2번 미만인 말은 없다. corpus는 명사 흔적을 찾을 글(기본은 texts, 빌드에서는 모임 전체 글)
 */
export function frequentWords(
  texts: string[],
  corpus: string[] = texts,
  top = WORDS_TOP,
): { word: string; count: number }[] {
  const ev = nounEvidence(corpus);
  const counts = new Map<
    string,
    { count: number; forms: Map<string, number> }
  >();
  for (const text of texts)
    for (const { token } of tokens(text)) {
      const key = stemOf(token, ev);
      if (!key || STOPWORDS.has(key)) continue;
      const c = counts.get(key) ?? { count: 0, forms: new Map() };
      c.count += 1;
      // 영어는 글에 나온 모양 그대로 보여 준다 (가장 많이 쓴 모양)
      const form = /^[a-z]/.test(key)
        ? /^[A-Za-z][A-Za-z0-9+#.\-']*/.exec(token)![0]
        : key;
      c.forms.set(form, (c.forms.get(form) ?? 0) + 1);
      counts.set(key, c);
    }
  return [...counts.values()]
    .filter((c) => c.count >= WORD_MIN_COUNT)
    .map((c) => ({
      word: [...c.forms].sort((a, b) => b[1] - a[1])[0]![0],
      count: c.count,
    }))
    .sort((a, b) => b.count - a.count || a.word.localeCompare(b.word, "ko"))
    .slice(0, top);
}

/** 문장으로 나눈다. 줄바꿈과 마침표·물음표·느낌표 뒤 */
export function sentences(text: string): string[] {
  return text
    .split("\n")
    .flatMap((line) => line.split(/(?<=[.!?…])\s+/))
    .map((s) => squashSpaces(s))
    .filter(Boolean);
}

/** 문장 속 그 낱말의 글자(밑줄 칠 곳). 조사가 붙어 있어도 낱말 부분만 */
function markIn(sentence: string, word: string): string | null {
  const w = word.toLowerCase();
  for (const { token } of tokens(sentence)) {
    const t = token.toLowerCase();
    if (!t.startsWith(w)) continue;
    const rest = token.slice(word.length);
    if (!rest || SUFFIXES.includes(rest)) return token.slice(0, word.length);
  }
  return null;
}

/** 자주 쓴 말이 든 내 문장: 낱말마다 돌아가며(되도록 다른 달) 7개까지. 너무 짧거나 긴 문장은 뺀다 */
export function wordSentences(
  texts: { month: number; retroId: string; text: string }[],
  words: string[],
): (YearReviewSentence & { word: string; mark: string })[] {
  const pool = texts.flatMap((t) =>
    sentences(t.text)
      .filter((s) => len(s) >= 6 && len(s) <= QUOTE_MAX)
      .map((s) => ({ month: t.month, retroId: t.retroId, text: s })),
  );
  const queues = words.map((word) =>
    pool.flatMap((s) => {
      const mark = markIn(s.text, word);
      return mark ? [{ ...s, word, mark }] : [];
    }),
  );
  const used = new Set<string>();
  const months = words.map(() => new Set<number>());
  const out: (YearReviewSentence & { word: string; mark: string })[] = [];
  let progressed = true;
  while (out.length < WORD_SENTENCES_MAX && progressed) {
    progressed = false;
    queues.forEach((queue, i) => {
      if (out.length >= WORD_SENTENCES_MAX) return;
      const free = queue.filter((s) => !used.has(s.text));
      const pick = free.find((s) => !months[i]!.has(s.month)) ?? free[0];
      if (!pick) return;
      used.add(pick.text);
      months[i]!.add(pick.month);
      out.push(pick);
      progressed = true;
    });
  }
  return out;
}
