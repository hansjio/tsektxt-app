import type { MentionsPayload } from "@/types/analysis";

export function VerifyNextSteps({ mentions }: { mentions?: MentionsPayload }) {
  const agencies = mentions?.categories?.institution ?? [];
  const outlets = mentions?.categories?.outlet_or_platform ?? [];
  const people = mentions?.categories?.person ?? [];

  const firstDetail =
    agencies.length > 0
      ? `Check official statements directly from ${agencies.slice(0, 3).join(", ")} rather than relying on forwarded screenshots or captions.`
      : outlets.length > 0
        ? `Confirm whether ${outlets.slice(0, 2).join(" or ")} actually published this exact wording, and cross-check Philippine fact-checkers (Vera Files, Tsek.ph, Rappler).`
        : "Compare election-related or public-aid claims directly with official agency advisories (COMELEC, DSWD, DOH) or Philippine fact-checkers (Vera Files, Tsek.ph).";

  const secondDetail =
    people.length > 0
      ? `For quotes attributed to ${people.slice(0, 2).join(" or ")}, confirm the date, full transcript, and original video or official release.`
      : "Confirm who originally posted it, when it was published, and whether primary evidence or a working source link is provided.";

  const steps = [
    {
      title: "Check official records and fact-checkers",
      text: firstDetail,
    },
    {
      title: "Verify source and date context",
      text: secondDetail,
    },
    {
      title: "Pause before sharing",
      text: "Treat any classifier verdict as a prompt to verify, never as proof that a claim is true or false.",
    },
  ];

  return (
    <ol className="w-full divide-y divide-border/70 border-y border-border/70 text-left">
      {steps.map((step, idx) => (
        <li key={step.title} className="py-3">
          <p className="text-sm font-semibold text-ink">
            {idx + 1}. {step.title}
          </p>
          <p className="mt-1 text-xs leading-relaxed text-muted">{step.text}</p>
        </li>
      ))}
    </ol>
  );
}
