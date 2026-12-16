type Mark = {
  type: string;
  attrs?: { href?: string };
};

type Node = {
  type: string;
  text?: string;
  content?: Node[];
  marks?: Mark[];
  attrs?: {
    level?: number;
    start?: number;
    language?: string;
    checked?: boolean;
    alt?: string;
    src?: string;
  };
};

function escapeText(text: string): string {
  return text
    .replace(/[\\`*_~[\]#<>|&]/g, "\\$&")
    .replace(
      /(^|\n)([ \t]*)([-+=]|\d{1,9}[.)])(?=\s|$)/g,
      (_, line, indent, marker: string) =>
        `${line}${indent}${marker.slice(0, -1)}\\${marker.slice(-1)}`,
    )
    .replace(/(^|\n)([ \t]*)(-{2,}|={2,})(?=[ \t]*(?:\n|$))/g, "$1$2\\$3");
}

function destination(url: string): string {
  // Escape Markdown delimiters without changing the address the link points to.
  return url.replace(/[\\()]/g, "\\$&").replace(/[\s<>]/g, encodeURIComponent);
}

function backticks(text: string, minimum: number): string {
  const longest = (text.match(/`+/g) ?? []).reduce(
    (length, run) => Math.max(length, run.length),
    0,
  );
  return "`".repeat(Math.max(minimum, longest + 1));
}

function children(node: Node): Node[] {
  return Array.isArray(node.content)
    ? node.content.filter((child) => typeof child?.type === "string")
    : [];
}

function plainText(node: Node): string {
  if (typeof node.text === "string") return node.text;
  if (node.type === "hardBreak") return "\n";
  const content = children(node);
  return content
    .map(plainText)
    .join(
      content.every(
        (child) => child.type === "text" || child.type === "hardBreak",
      )
        ? ""
        : "\n\n",
    );
}

const markOrder = ["link", "bold", "italic", "strike", "code"];
const emphasis: Record<string, string> = {
  bold: "**",
  italic: "*",
  strike: "~~",
};

function renderInline(content: Node[]): string {
  const runs = content.map((node) => {
    const marks = Array.isArray(node.marks) ? node.marks : [];
    return {
      node,
      marks: markOrder.flatMap(
        (type) => marks.find((mark) => mark?.type === type) ?? [],
      ),
    };
  });

  function renderRuns(start: number, end: number, level: number): string {
    let output = "";
    // Keep a mark open over adjacent text nodes that share it, e.g. a link
    // with both plain and bold text.
    for (let index = start; index < end; ) {
      const { node, marks } = runs[index];
      const mark = marks[level];
      if (!mark) {
        output +=
          node.type === "hardBreak" ? "  \n" : escapeText(plainText(node));
        index++;
        continue;
      }
      let next = index + 1;
      while (
        next < end &&
        runs[next].marks[level]?.type === mark.type &&
        runs[next].marks[level]?.attrs?.href === mark.attrs?.href
      )
        next++;

      if (mark.type === "code") {
        const code = runs
          .slice(index, next)
          .map(({ node }) => plainText(node))
          .join("");
        const fence = backticks(code, 1);
        const padding = /^`|`$|^ .* $/.test(code) && code.trim() ? " " : "";
        output += `${fence}${padding}${code}${padding}${fence}`;
      } else {
        const inner = renderRuns(index, next, level + 1);
        if (mark.type === "link") {
          const href = mark.attrs?.href;
          output +=
            typeof href === "string" && href
              ? `[${inner}](${destination(href)})`
              : inner;
        } else {
          const delimiter = emphasis[mark.type];
          // Emphasis delimiters cannot open or close against whitespace.
          output += inner.replace(
            /^(\s*)(\S[\s\S]*?)(\s*)$/,
            `$1${delimiter}$2${delimiter}$3`,
          );
        }
      }
      index = next;
    }
    return output;
  }

  return renderRuns(0, runs.length, 0);
}

function renderBlocks(content: Node[]): string {
  return content.map(renderBlock).filter(Boolean).join("\n\n");
}

function renderList(node: Node): string {
  const start = node.attrs?.start;
  const first =
    typeof start === "number" && Number.isInteger(start) && start >= 0
      ? start
      : 1;
  return children(node)
    .map((item, index) => {
      const marker = node.type === "orderedList" ? `${first + index}. ` : "- ";
      const checkbox =
        node.type === "taskList"
          ? item.attrs?.checked === true
            ? "[x] "
            : "[ ] "
          : "";
      const body = children(item)
        .map((block, blockIndex) => {
          const separator =
            blockIndex === 0 ? "" : block.type.endsWith("List") ? "\n" : "\n\n";
          return separator + renderBlock(block);
        })
        .join("");
      const [line, ...rest] = body.split("\n");
      const indent = " ".repeat(marker.length);
      return [
        line ? marker + checkbox + line : (marker + checkbox).trimEnd(),
        ...rest.map((line) => (line ? indent + line : "")),
      ].join("\n");
    })
    .join("\n");
}

function renderBlock(node: Node): string {
  switch (node.type) {
    case "heading": {
      const level = node.attrs?.level;
      const count =
        typeof level === "number" &&
        Number.isInteger(level) &&
        level >= 1 &&
        level <= 6
          ? level
          : 1;
      return `${"#".repeat(count)} ${renderInline(children(node))}`;
    }
    case "paragraph":
      return renderInline(children(node));
    case "bulletList":
    case "orderedList":
    case "taskList":
      return renderList(node);
    case "blockquote":
      return renderBlocks(children(node))
        .split("\n")
        .map((line) => (line ? `> ${line}` : ">"))
        .join("\n");
    case "codeBlock": {
      const code = plainText(node);
      const fence = backticks(code, 3);
      const language = node.attrs?.language;
      const info =
        typeof language === "string"
          ? (language.match(/^[\w+#.-]+$/)?.[0] ?? "")
          : "";
      return `${fence}${info}\n${code}${code.endsWith("\n") ? "" : "\n"}${fence}`;
    }
    case "horizontalRule":
      return "---";
    case "image": {
      const { alt, src } = node.attrs ?? {};
      const label =
        typeof alt === "string" ? escapeText(alt.replace(/\n/g, " ")) : "";
      return typeof src === "string" && src
        ? `![${label}](${destination(src)})`
        : label;
    }
    default:
      return escapeText(plainText(node));
  }
}

/** Convert a stored Tiptap document, or return existing Markdown as-is after trimming. */
export function toMarkdown(content: string): string {
  const trimmed = content.trim();
  if (!trimmed.startsWith("{")) return trimmed;

  let doc: Node;
  try {
    doc = JSON.parse(trimmed);
  } catch {
    return trimmed;
  }
  if (
    doc.type !== "doc" ||
    (doc.content !== undefined && !Array.isArray(doc.content))
  )
    return trimmed;
  return renderBlocks(children(doc));
}
