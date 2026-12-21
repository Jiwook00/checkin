// 다른 멤버의 체크아웃 보기 (#371, docs/acceptance.md V140~V143)
//
// 주소(`/checkout/2026` = 나, `/checkout/2026/:memberId` = 그 멤버), 남의 것을 볼 때의 장 이름,
// 마지막 "다른 멤버의 체크아웃" 장의 멤버 순서를 여기서 정한다.

export const CHECKOUT_PATH = "/checkout/2026";

/** 멤버 고르기에 놓이는 한 사람. records는 그 사람이 받은 나의 기록 이름 */
export type CheckoutMember = {
  memberId: string;
  who: string;
  records: string[];
};

export function checkoutPath(memberId: string, viewerId: string): string {
  return memberId === viewerId ? CHECKOUT_PATH : `${CHECKOUT_PATH}/${memberId}`;
}

/** 이름 끝 글자에 받침이 있으면 `batchim`, 없으면 `plain`을 붙인다 (원과 · 케이트와) */
export function josa(word: string, batchim: string, plain: string): string {
  const code = word.charCodeAt(word.length - 1) - 0xac00;
  const has = code >= 0 && code <= 11171 && code % 28 !== 0;
  return word + (has ? batchim : plain);
}

/** 남의 체크아웃을 볼 때 장 이름의 "나의·내·나와"를 그 사람 이름으로 바꾼다. 해당 없는 이름은 그대로 */
export function otherTitle(title: string, who: string): string {
  if (title === "공통 질문의 내 답") return `공통 질문, ${who}의 답`;
  if (title.startsWith("나와 "))
    return `${josa(who, "과", "와")} ${title.slice(3)}`;
  if (title.startsWith("나의 ")) return `${who}의 ${title.slice(3)}`;
  return title;
}

/** 나(로그인한 멤버)를 맨 앞, 나머지는 이름 가나다 순 */
export function checkoutMembers(
  people: readonly CheckoutMember[],
  viewerId: string,
): CheckoutMember[] {
  const me = people.filter((p) => p.memberId === viewerId);
  const rest = people
    .filter((p) => p.memberId !== viewerId)
    .sort((a, b) => a.who.localeCompare(b.who, "ko"));
  return [...me, ...rest];
}
