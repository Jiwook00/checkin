import { comments } from "./comments.ts";
import { openPoll } from "./open-poll.ts";
import type { Tool } from "./shared.ts";
import { searchPosts } from "./search-posts.ts";

// 새 도구는 여기 한 줄만 더한다
export const tools: Tool[] = [comments, openPoll, searchPosts];
