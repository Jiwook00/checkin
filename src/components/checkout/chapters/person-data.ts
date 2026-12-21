import type { AvatarConfig } from "../../../types";
import type { YearReviewPerson } from "../../../lib/year-review";

/**
 * 사람 한 명의 장들이 받는 데이터. 로그인한 멤버(또는 고른 멤버)의 `YearReviewPerson` 한 줄이다.
 * `faces`는 그 사람이 달마다 고른 이달의 얼굴(달 → 설정). 없는 달·값이 없으면 앱과 같은 회색 기본 얼굴이다.
 */
export type PersonData = {
  person: YearReviewPerson;
  faces?: Record<number, AvatarConfig | null>;
  /** false면 남의 체크아웃이라 문구의 "내"를 그 사람 이름으로 쓴다 */
  owner?: boolean;
};
