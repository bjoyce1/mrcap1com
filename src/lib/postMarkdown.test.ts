import { describe, expect, it } from "vitest";
import { blogPosts } from "@/data/blogPosts";
import { parseBlocks, parseInline, type Inline } from "./postMarkdown";

const flat = (nodes: Inline[]): string =>
  nodes.map((n) => (n.type === "text" ? n.text : flat(n.children))).join("");

describe("PostMarkdown", () => {
  it("turns bold, italic and links into nodes", () => {
    const nodes = parseInline('Mr. CAP is an **Original Member** of *SPC*, see [music](/music).');
    expect(nodes.map((n) => n.type)).toEqual(["text", "strong", "text", "em", "text", "link", "text"]);
    expect(flat(nodes)).toBe("Mr. CAP is an Original Member of SPC, see music.");
  });

  it("groups list lines and reads quotes, headings and rules", () => {
    const blocks = parseBlocks("## Title\n\n- one\n- **two**\n\n1. a\n2. b\n> said\n---\n### Sub");
    expect(blocks.map((b) => b.type)).toEqual(["h2", "ul", "ol", "quote", "hr", "h3"]);
    expect(blocks[1]).toEqual({ type: "ul", items: ["one", "**two**"] });
  });

  it("leaves no raw markdown in any static post", () => {
    for (const post of blogPosts) {
      for (const block of parseBlocks(post.content)) {
        const texts = "text" in block ? [block.text] : "items" in block ? block.items : [];
        for (const t of texts) {
          const shown = flat(parseInline(t));
          expect(shown, post.slug).not.toMatch(/\*\*|^#{1,6} |^[-*] |^> /);
        }
      }
    }
  });
});
