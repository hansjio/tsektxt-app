export const brand = {
  name: "tsek.",
  descriptor: "TsekTxt research demo",
  tagline: "Think before you share.",
  description: "Local research demo of three Taglish election-misinformation models, side by side, with Integrated Gradients word highlights.",
  disclaimer:
    "Research demo, not a fact-checker. Labels follow the source (fact-checkers and news outlets), so a verdict says how a post resembles what those sources labelled, not whether it is true. Primary runs use seed 42 (plus a 3-seed check over seeds 42, 43, and 44); the models are shown side by side without ranking—on the 245-post Taglish set, RoBERTa-Tagalog outperformed XLM-RoBERTa significantly (Holm-adjusted p = 0.0004), while differences among RoBERTa-Tagalog, mBERT, and TF-IDF were not statistically significant.",
  // Clean human-readable preview for the home hero card (raw uncleaned samples stay in /checker presets).
  landingPreview:
    "Totoo ba na pinalitan na raw ang resulta ng bilangan sa precinct namin kagabi? Share niyo na agad ito bago nila burahin.",
  // INVENTED test text for trying the demo (intentionally uncleaned raw pastes). NOT real posts and not part of any dataset.
  samples: [
    "<p>Totoo ba na **pinalitan na raw** ang resulta ng   bilangan sa precinct namin kagabi?_x000D_ Share niyo na agad ito bago nila burahin.</p>",
    "<div>Ayon sa abiso ng election office,&nbsp;bukas ang voter\u00ad registration hanggang katapusan ng buwan.<br/>Dalhin ang **valid ID** sa inyong local office.</div>",
  ],
  demoPresets: [
    {
      label: "Colloquial Taglish",
      text: "<p>Yung   balita tungkol sa bagong ayuda&nbsp;sa barangay ay **mabilis kumalat** online kahapon.</p>",
    },
    {
      label: "Fact-check / Debunk",
      text: "LETâ€™S FACT-CHECK!_x000D_ **Hindi totoo** ang kumakalat na   balita na may libreng P10,000 ayuda mula sa DSWD ngayong linggo.",
    },
    {
      label: "Negated official claim",
      text: "**Hindi kumpirmado** ng DOH_x000D_\u200b ang bagong schedule ng   bakuna ayon kay Sec. Duque.",
    },
    {
      label: "Official notice",
      text: "<div>Ayon sa abiso ng election office,&nbsp;bukas ang voter\u00ad registration hanggang katapusan ng buwan.<br/>Dalhin ang **valid ID** sa inyong local office.</div>",
    },
  ],
};
