// 체크아웃 장은 글꼴이 준비된 뒤에 움직이기 시작한다 (#392, V150).
// Pretendard는 동적 서브셋이라 처음 쓰는 글자는 대체 글꼴로 먼저 그려졌다가 받아지면 모양·줄바꿈이 바뀐다.
// 그 사이에 낱말이 나타나면 글자가 껌벅이거나 자리가 흔들려 보인다.

/** 글꼴이 늦어도 이만큼만 기다리고 그냥 시작한다 */
export const FONT_WAIT_MS = 700;

const FAMILY = '"Pretendard Variable"';
const WEIGHTS = [400, 700, 900];

/** `text`를 그리는 데 쓰는 글꼴 조각이 받아지면(또는 기다리는 시간이 지나면) 끝나는 약속. 실패해도 막지 않는다 */
export function fontsFor(text: string): Promise<void> {
  const fonts = typeof document === "undefined" ? undefined : document.fonts;
  if (!fonts?.load || !text.trim()) return Promise.resolve();
  const loaded = Promise.all(
    WEIGHTS.map((weight) => fonts.load(`${weight} 16px ${FAMILY}`, text)),
  ).then(
    () => undefined,
    () => undefined,
  );
  return new Promise((resolve) => {
    const timer = setTimeout(resolve, FONT_WAIT_MS);
    void loaded.then(() => {
      clearTimeout(timer);
      resolve();
    });
  });
}
