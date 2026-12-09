import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { parseBlocks, parseInline, type Inline } from "@/lib/postMarkdown";

/**
 * Renders the small markdown subset the static blog posts use:
 * ## and ### headings, "- " and "1. " lists, "> " quotes, "---" rules,
 * standalone images, and inline **bold**, *italic* and [links](url).
 */

function renderInline(nodes: Inline[], key = "i"): ReactNode[] {
  return nodes.map((n, i) => {
    const k = `${key}-${i}`;
    switch (n.type) {
      case "text": return n.text;
      case "strong": return <strong key={k} className="font-semibold text-foreground">{renderInline(n.children, k)}</strong>;
      case "em": return <em key={k}>{renderInline(n.children, k)}</em>;
      case "link":
        return n.href.startsWith("/")
          ? <Link key={k} to={n.href} className="text-primary hover:underline">{renderInline(n.children, k)}</Link>
          : <a key={k} href={n.href} target="_blank" rel="noopener noreferrer" className="text-primary hover:underline">{renderInline(n.children, k)}</a>;
    }
  });
}

const inline = (text: string, key: string) => renderInline(parseInline(text), key);

export function PostMarkdown({ content }: { content: string }) {
  return (
    <>
      {parseBlocks(content).map((b, i) => {
        const k = `b${i}`;
        switch (b.type) {
          case "h2": return <h2 key={k} className="mt-12 mb-4 font-display text-2xl font-bold text-foreground">{inline(b.text, k)}</h2>;
          case "h3": return <h3 key={k} className="mt-8 mb-3 font-display text-xl font-bold text-foreground">{inline(b.text, k)}</h3>;
          case "p": return <p key={k} className="my-5 text-lg leading-relaxed text-muted-foreground">{inline(b.text, k)}</p>;
          case "quote": return <blockquote key={k} className="my-6 border-l-2 border-primary/60 pl-5 italic text-foreground/90">{inline(b.text, k)}</blockquote>;
          case "hr": return <hr key={k} className="my-10 border-border/50" />;
          case "ul": return <ul key={k} className="my-5 list-disc space-y-2 pl-6 text-lg leading-relaxed text-muted-foreground marker:text-primary">{b.items.map((t, j) => <li key={j}>{inline(t, `${k}-${j}`)}</li>)}</ul>;
          case "ol": return <ol key={k} className="my-5 list-decimal space-y-2 pl-6 text-lg leading-relaxed text-muted-foreground marker:text-primary">{b.items.map((t, j) => <li key={j}>{inline(t, `${k}-${j}`)}</li>)}</ol>;
          case "img":
            return (
              <figure key={k} className="my-8">
                <img src={b.src} alt={b.alt} className="w-full rounded-xl border border-border/50 shadow-lg" />
                {b.alt && <figcaption className="text-sm text-muted-foreground mt-3 text-center">{b.alt}</figcaption>}
              </figure>
            );
        }
      })}
    </>
  );
}
