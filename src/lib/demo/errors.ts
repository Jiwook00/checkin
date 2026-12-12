// 둘러보기(/demo)에서 서버로 나가려던 요청을 막았다는 표시 (#292)
export class DemoBlockedError extends Error {
  constructor() {
    super("둘러보기에서는 서버에 연결하지 않아요.");
    this.name = "DemoBlockedError";
  }
}
