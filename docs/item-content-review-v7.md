# Item content review v7

## Intended use and scope
Neuroprofiler is an exploratory tool for understanding individual self-reported functioning, context, preferences and experience. It does not diagnose, rank people, measure intelligence or directly measure brain mechanisms. The design review is a preliminary source-based analysis, not a content-validity study conducted with independent experts or intended users.

## Method
Adapt relevance, comprehensiveness and comprehensibility principles from COSMIN (Terwee et al., 2018, https://doi.org/10.1007/s11136-018-1829-0; 2025 perspective, https://pubmed.ncbi.nlm.nih.gov/40562250/). COSMIN originated in outcome measurement, including clinical PROMs; it is used here as a conceptual guide, not a claim of COSMIN compliance. The National Academies overview (https://www.ncbi.nlm.nih.gov/books/NBK305233/) explains the importance of intended score interpretation and response processes.

Each of the 22 general items has a distinct critique in src/domain/item-review.js: observed scope, possible confounding facets, a proposed investigation and a cognitive-interview probe. The labels separate_facets and refine_scope are design priorities, not severity or confidence ratings. All formal content-validity judgments remain not_evaluated.

## Cross-cutting issues
The four ordinal response categories currently have 0–100 codes. Neither interval spacing nor comparisons between constructs are established. General items can combine preference, ability, experienced effort, behaviour and consequences. The six-month retrospective period may make state dependence difficult to reconstruct. Asking for an answer without special effort or support can undervalue effective accommodations. A future candidate instrument needs an explicit not-applicable/uncertain option that is never recoded as a low score.

The twelve contextual items require their own review, including whether the intended construct remains comparable across scenarios and whether context-dependent questions change the response process. The archive retains their exact templates, but v7 does not formally review each contextual instantiation.

## Next steps
Conduct concept-elicitation and cognitive interviews with diverse intended users, including people who use accommodations. Independently involve measurement and relevant cognitive-science experts. Record disagreements and revise item definitions before selecting a candidate questionnaire. Do not invent validation outcomes or assume that revised items inherit the meaning or measurement properties of old items. Preserve original versions and separate exploratory results from validated claims.

The live questionnaire and historical scores are intentionally unchanged. The review report exports only instrument content and methodology, never participant records.
