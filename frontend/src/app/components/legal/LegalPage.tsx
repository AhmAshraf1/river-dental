import { Fragment, ReactNode, useEffect } from "react";
import type { LegalBlock, LegalDocument } from "../../../content/legal/types";

const LINK = /(https:\/\/[^\s,]+[^\s,.]|[\w.+-]+@[\w-]+(?:\.[\w-]+)+)/g;

/** Turns web and email addresses inside the legal text into links. */
function linkify(text: string): ReactNode {
  return text.split(LINK).map((part, i) =>
    i % 2 === 1
      ? <a key={i} href={part.startsWith("http") ? part : `mailto:${part}`} className="underline break-words" style={{ color: "#1A3A6B" }}>{part}</a>
      : <Fragment key={i}>{part}</Fragment>,
  );
}

function Block({ block }: { block: LegalBlock }) {
  if ("heading" in block) {
    return <h3 className="pt-2 font-semibold" style={{ color: "#0A1628" }}>{block.heading}</h3>;
  }
  if ("list" in block) {
    return (
      <ul className="space-y-2 pl-5" style={{ listStyle: "disc" }}>
        {block.list.map((item, i) => <li key={i}>{linkify(item)}</li>)}
      </ul>
    );
  }
  if (block.clause) {
    return (
      <div className="flex gap-3">
        <span className="flex-shrink-0 font-semibold tabular-nums" style={{ color: "#1A3A6B", minWidth: 40 }}>{block.clause}</span>
        <p className="min-w-0">{linkify(block.text)}</p>
      </div>
    );
  }
  return <p>{linkify(block.text)}</p>;
}

/** Shared layout for the terms and privacy pages: title band, contents list and numbered sections. */
export default function LegalPage({ doc, intro }: { doc: LegalDocument; intro: string }) {
  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: "instant" });
    const previous = document.title;
    document.title = `${doc.title} | River Dental Training`;
    return () => { document.title = previous; };
  }, [doc.title]);

  const contents = (
    <ol className="space-y-1.5 text-sm">
      {doc.sections.map((s) => (
        <li key={s.number}>
          <a href={`#section-${s.number}`} className="flex gap-2 py-0.5 hover:underline" style={{ color: "#4B5563" }}>
            <span className="tabular-nums" style={{ color: "#6B7280", minWidth: 22 }}>{s.number}.</span>
            <span>{s.title}</span>
          </a>
        </li>
      ))}
    </ol>
  );

  return (
    <div style={{ background: "#FAFBFF" }}>
      <section className="py-14 px-6" style={{ background: "linear-gradient(135deg, #0A1628 0%, #1A3A6B 100%)" }}>
        <div className="max-w-6xl mx-auto">
          <h1 className="text-white mb-3" style={{ fontSize: "clamp(1.7rem,4vw,2.6rem)", fontWeight: 800, letterSpacing: "-0.03em", lineHeight: 1.15 }}>
            {doc.title}
          </h1>
          <p className="mb-4" style={{ color: "rgba(255,255,255,0.75)", maxWidth: 620, lineHeight: 1.7 }}>{intro}</p>
          <p className="text-sm" style={{ color: "rgba(255,255,255,0.65)" }}>
            Effective {doc.effective} · Last updated {doc.updated}
          </p>
        </div>
      </section>

      <div className="max-w-6xl mx-auto px-6 py-10 lg:flex lg:gap-12">
        <details className="lg:hidden mb-8 rounded-xl border bg-white p-4" style={{ borderColor: "#E5E7EB" }}>
          <summary className="cursor-pointer text-sm font-semibold" style={{ color: "#0A1628" }}>Contents</summary>
          <nav aria-label="Contents" className="mt-3">{contents}</nav>
        </details>
        <aside className="hidden lg:block w-72 flex-shrink-0">
          <nav aria-label="Contents" className="sticky top-24 overflow-y-auto pr-2" style={{ maxHeight: "calc(100vh - 8rem)" }}>
            <p className="text-sm font-semibold mb-3" style={{ color: "#0A1628" }}>Contents</p>
            {contents}
          </nav>
        </aside>

        <article className="min-w-0 flex-1" style={{ maxWidth: 760 }}>
          {doc.sections.map((s) => (
            <section key={s.number} id={`section-${s.number}`} className="scroll-mt-24 mb-10">
              <h2 className="mb-4" style={{ color: "#0A1628", fontSize: "1.2rem", fontWeight: 700, letterSpacing: "-0.01em" }}>
                {s.number}. {s.title}
              </h2>
              <div className="space-y-3 text-sm leading-relaxed" style={{ color: "#374151" }}>
                {s.blocks.map((b, i) => <Block key={i} block={b} />)}
              </div>
            </section>
          ))}
          <div className="pt-6 border-t text-sm leading-relaxed" style={{ borderColor: "#E5E7EB", color: "#4B5563" }}>
            {doc.company.map((line, i) => (
              <p key={i} style={i === 0 ? { color: "#0A1628", fontWeight: 700 } : undefined}>{linkify(line)}</p>
            ))}
          </div>
        </article>
      </div>
    </div>
  );
}
