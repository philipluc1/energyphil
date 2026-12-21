import Link from "next/link";
import { pageMeta } from "@/lib/seo";
import { ABOUT } from "@/lib/about";
import { GUIDES } from "@/lib/guides";
import SiteHeader from "../components/SiteHeader";
import SiteFooter from "../components/SiteFooter";
import styles from "../components/Comparator.module.css";
import home from "../home.module.css";
import g from "./guides.module.css";

export const metadata = pageMeta({
  title: "Guides to Victorian electricity bills and prices",
  description: "Plain answers to the questions Victorians ask about their power bill: how to read it, when prices change, and what happens when a contract ends. Checked against the regulator's rules.",
  path: "/guides",
});

export default function GuidesPage() {
  return (
    <>
      <SiteHeader active="learn" />
      <main className={styles.wrap}>
        <section className={home.pageHead}>
          <h1 className={g.h1}>Guides</h1>
          <p className={styles.lede}>Plain answers about Victorian power bills, by {ABOUT.founderName}, who spent years in pricing strategy for energy retailers. Each one is checked against the regulator&apos;s own rules.</p>
        </section>
        <ul className={g.list}>
          {GUIDES.map((x) => (
            <li key={x.slug}>
              <Link href={`/guides/${x.slug}`}>{x.title}</Link>
              <p>{x.answer}</p>
            </li>
          ))}
        </ul>
      </main>
      <SiteFooter />
    </>
  );
}
