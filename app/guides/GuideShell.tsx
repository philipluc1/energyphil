import Link from "next/link";
import type { ReactNode } from "react";
import { ABOUT } from "@/lib/about";
import { SITE_NAME, SITE_URL } from "@/lib/site";
import { GUIDES, guideDay, type Guide } from "@/lib/guides";
import SiteHeader from "../components/SiteHeader";
import SiteFooter from "../components/SiteFooter";
import styles from "../components/Comparator.module.css";
import home from "../home.module.css";
import g from "./guides.module.css";

export interface Source { name: string; url: string }

// The frame every guide shares (21 Dec 2026): the answer first, who wrote it and when it was
// checked, the guide itself, the regulator pages it was checked against, and the free check.
export default function GuideShell({ guide, sources, children }: { guide: Guide; sources: Source[]; children: ReactNode }) {
  const path = `/guides/${guide.slug}`;
  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Article",
        "@id": `${SITE_URL}${path}#article`,
        headline: guide.title,
        description: guide.answer,
        inLanguage: "en-AU",
        datePublished: guide.checked,
        dateModified: guide.checked,
        mainEntityOfPage: `${SITE_URL}${path}`,
        author: { "@type": "Person", name: ABOUT.founderName, jobTitle: `${ABOUT.founderRole}, ${SITE_NAME}` },
        publisher: { "@id": `${SITE_URL}/#organization` },
        citation: sources.map((s) => s.url),
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: SITE_NAME, item: SITE_URL },
          { "@type": "ListItem", position: 2, name: "Guides", item: `${SITE_URL}/guides` },
          { "@type": "ListItem", position: 3, name: guide.title, item: `${SITE_URL}${path}` },
        ],
      },
    ],
  };
  const others = GUIDES.filter((x) => x.slug !== guide.slug);
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
      <SiteHeader active="learn" />
      <main className={styles.wrap}>
        <article className={g.article}>
          <header className={home.pageHead}>
            <p className={g.kicker}><Link href="/guides">Guides</Link></p>
            <h1 className={g.h1}>{guide.title}</h1>
            <p className={g.answer}>{guide.answer}</p>
            <p className={g.byline}>
              By {ABOUT.founderName}, {ABOUT.founderRole.toLowerCase()} of {SITE_NAME}, after years in pricing strategy for energy retailers · Checked{" "}
              <time dateTime={guide.checked}>{guideDay(guide.checked)}</time>
            </p>
          </header>
          <div className={g.body}>{children}</div>
          <section className={g.cta} aria-label="Check your own bill">
            <h2>Rather not do it by hand?</h2>
            <p>Snap your bill and {SITE_NAME} reads it for you, then prices every plan we track on your own usage and rates. Free, about a minute.</p>
            <div className={g.ctaBtns}>
              <Link href="/check" className={g.primary}>Check my bill, free</Link>
              <Link href="/electricity" className={g.ghost}>Cheapest plans today</Link>
            </div>
          </section>
          <section className={g.sources} aria-labelledby="sources">
            <h2 id="sources">Where this comes from</h2>
            <ul>
              {sources.map((s) => (
                <li key={s.url}><a href={s.url} rel="noopener">{s.name}</a></li>
              ))}
            </ul>
            <p>Rules change. This guide was checked against these pages on {guideDay(guide.checked)}; if something here doesn&apos;t match your bill, the regulator&apos;s page is the final word.</p>
          </section>
          <p className={g.more}>
            More guides: {others.map((x, i) => (<span key={x.slug}><Link href={`/guides/${x.slug}`}>{x.title}</Link>{i < others.length - 1 ? " · " : ""}</span>))}
          </p>
        </article>
      </main>
      <SiteFooter />
    </>
  );
}
