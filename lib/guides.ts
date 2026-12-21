// 21 Dec 2026 (Phil: "I want to win through Google search and AI when customers search").
// The guides: a few plain answers to questions Victorians actually ask about their power bill,
// written under Phil's first name and checked against the regulator's own pages (each guide
// lists its sources). Not a blog: there is no posting schedule. A guide is added when there is
// a question worth answering, and its "checked" date moves when the rules are checked again.

export interface Guide {
  slug: string;
  title: string;
  /** The answer in a sentence or two: the page's first paragraph and its search description. */
  answer: string;
  /** When the facts were last checked against the sources, ISO. Update it when you re-check. */
  checked: string;
}

export const GUIDES: Guide[] = [
  {
    slug: "how-to-read-your-electricity-bill",
    title: "How to read your Victorian electricity bill",
    answer:
      "Your bill is two charges: a daily supply charge for being connected, and a usage charge for each kilowatt hour you use. Everything else on the page either explains those two numbers or takes money off them.",
    checked: "2026-12-21",
  },
  {
    slug: "when-electricity-prices-change",
    title: "When do electricity prices change in Victoria?",
    answer:
      "Twice, close together. The Victorian Default Offer changes on 1 July each year. Most market plans change about a month later, around 1 August, and a retailer can only raise your price once a year.",
    checked: "2026-12-21",
  },
  {
    slug: "when-your-energy-contract-ends",
    title: "What happens when your energy discount or contract ends?",
    answer:
      "In Victoria a discount can no longer run out part-way through a contract. What ends is the contract itself. If you do nothing at the end of a fixed-term electricity contract, your retailer moves you onto the Victorian Default Offer, which is rarely the cheapest price you can get.",
    checked: "2026-12-21",
  },
];

export const findGuide = (slug: string): Guide => {
  const g = GUIDES.find((x) => x.slug === slug);
  if (!g) throw new Error(`No guide called ${slug}`);
  return g;
};

export const guideDay = (iso: string) => new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-AU", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
