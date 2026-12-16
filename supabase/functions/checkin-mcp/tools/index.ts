import { getCommonQuestion, listCommonQuestions } from "./common-questions.ts";
import { comments } from "./comments.ts";
import { myPosts } from "./my-posts.ts";
import { openPoll } from "./open-poll.ts";
import { post } from "./post.ts";
import { scheduleStatus } from "./schedule-status.ts";
import type { Tool } from "./shared.ts";
import { searchPosts } from "./search-posts.ts";
import { myActivity } from "./my-activity.ts";
import { sessionBoard } from "./session-board.ts";
import { submitVote } from "./submit-vote.ts";

// 새 도구는 여기 한 줄만 더한다
export const tools: Tool[] = [
  comments,
  openPoll,
  searchPosts,
  submitVote,
  myPosts,
  post,
  listCommonQuestions,
  getCommonQuestion,
  scheduleStatus,
  sessionBoard,
  myActivity,
];
