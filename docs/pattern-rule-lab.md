# Pattern Rule Lab

A separate, voluntary interpretation of the existing pattern task (Discover → Recognize patterns → Open Pattern Rule Lab). The historical pattern protocol, recording and History are unchanged. This branch proposes an exploratory game variant, not a diagnosis, screening scale, norm or ability estimate.

## Three observations in one run

| Stage | What the person sees | What the outcome can describe |
| --- | --- | --- |
| Find the rule | Four labelled examples cover all combinations of one/two features matching. Select one of four candidate rules or Not sure. | Constrained rule identification on these examples; not open-ended induction. |
| Use the stated rule | The rule is disclosed only after the discovery answer is committed. Four new cards use new symbols and amounts, and show the rule. | Application when instructed; not independent discovery. |
| Try a different version | Four new routes compare direction and length rather than symbol and number. The correspondence between features is cued before the route cards, but the rule is not restated on them. | Cued transfer across representations; not spontaneous or far transfer. |

Each answer is explicitly committed; no correct/incorrect or result counts are shown until all nine choices are submitted. The planned rule disclosure between stages is instruction rather than a correctness signal. It makes later stages conditional on having seen the same instruction, so their scores are not independent measurements. Keyboard and touch use the same controls; symbols, amounts and route features have text equivalents. There is no clock or speed score. Run invalidation/discard and profile changes don't convert incomplete activity into a zero.

Generation `pattern-rule-lab.1` is deterministic for the same unsigned 32-bit seed. Each completed start samples a new seed, rule, examples and card order. Across runs some examples can recur. Each stage contains all four feature-match combinations; match frequency differs by rule (one match for “both”, two for the others). Item equivalence, order effects and comparability are not established. Results give the observed correct, unsure and total counts for each stage; there is no percentage combined across stages, saving, exposure telemetry or effect on the personal model.

The headless namespace `game.pattern-transfer.*` supplies run start, answer, continue and cancel, and a read-only complete-score replay. Only the current stage and a single-use token are returned during play; stale or out-of-sequence actions fail. The score replay uses a supplied synthetic seed, not a way to retrieve a person's active run. A second renderer can use the same operations.

## Next questions

Test whether route direction/distance builds useful transfer without imposing avoidable reading or spatial demands. Consider alternative surfaces with changed administration labels, predeclared matched rules, multiple identification items, and a separate unrelated-rule foil. Generators may add repeated patterns or longer rules as distinct families, not as interchangeable forms of this task. Review on actual touch, zoom and assistive technology before a participant study. Track this under Hidden Rule (GAME-041).
