import type { MentionsPayload } from "@/types/analysis";

const CATEGORY_LABELS: Record<string, string> = {
  person: "People / Figures",
  institution: "Institutions & Agencies",
  outlet_or_platform: "News Outlets & Platforms",
  law_or_citation: "Laws, Orders & Citations",
  url: "URLs",
  hashtag_or_handle: "Handles & Hashtags",
  capitalized_entity: "Other Capitalized Entities",
};

const DISPLAY_ORDER = [
  "person",
  "institution",
  "outlet_or_platform",
  "law_or_citation",
  "url",
  "hashtag_or_handle",
  "capitalized_entity",
];

/** Descriptive post-hoc summary of recognized mentions. */
export function MentionsSummary({ mentions }: { mentions?: MentionsPayload }) {
  const entries = DISPLAY_ORDER
    .map((key) => ({ key, items: mentions?.categories?.[key] ?? [] }))
    .filter((entry) => entry.items.length > 0);

  return (
    <div className="w-full space-y-3 text-left">
      {entries.length === 0 ? (
        <p className="text-sm text-muted">No named people, institutions, outlets, citations, URLs, or handles detected in this text.</p>
      ) : (
        <dl className="divide-y divide-border/70 border-y border-border/70 text-xs">
          {entries.map(({ key, items }) => (
            <div key={key} className="flex flex-col gap-1 py-2.5 sm:flex-row sm:items-baseline sm:justify-between sm:gap-4">
              <dt className="shrink-0 font-medium text-muted">{CATEGORY_LABELS[key] ?? key}</dt>
              <dd className="break-words text-ink sm:text-right">{items.join(", ")}</dd>
            </div>
          ))}
        </dl>
      )}

      <p className="text-xs italic leading-relaxed text-muted">
        {mentions?.disclaimer ??
          "Descriptive context only: named entities, outlets, institutions, and citations never change model predictions or indicate credibility."}
      </p>
    </div>
  );
}
