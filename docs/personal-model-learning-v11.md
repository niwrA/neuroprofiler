# V11 — Personal model learning (exploratory)

V11 uses the validated-record pairing policy introduced in v10. It does not redefine the original instruments or fit a latent state-space or neurological model. The learning target is the next recorded ordinal response of the individual, conditional on a retrospectively eligible pair.

## Comparison

Five fixed candidates: persistence, smoothed personal outcome frequency, starting outcome category, state plus recorded setting/initial activity/interval band, and the same model with the candidate exposure category added. Conditional counts are shrunk toward the simpler model with a fixed prior weight of five; unseen combinations explicitly fall back. The candidate exposure includes all five ordinal categories. No training or sharing across individuals.

Pairs are chosen without examining the substantive exposure or outcome categories, using v10's complete-log adjacency and no-reuse policy. Cross-UTC-day pairs are omitted; the earliest floor(70% of eligible days) form training, the remaining days evaluation (with at least one day each when possible). Dates are determined before complete-case exclusions. Require at least 20 training and 10 evaluation pairs across at least 4 and 2 distinct days respectively. These are engineering display thresholds, not a power calculation. All models use identical complete test cases. The fitted probability vectors never use held-out outcomes. No model winner or automatically selected model, tuning or personal intervention.

Normalized ranked probability score (RPS) averages squared errors of cumulative probabilities across four ordered category thresholds. Lower is better, 0 is perfect, 1 maximal error. See Hyndman & Athanasopoulos, Forecasting: Principles and Practice (https://otexts.com/fpp3/tscv.html) for chronological evaluation, and scoringRules (https://cran.r-project.org/web/packages/scoringRules/scoringRules.pdf) for RPS. Report per-case and per-day average score, observed daily score range and exact training support for each conditional key. The probability distributions are exploratory estimates, not calibrated confidence bounds. Daily variability is not a statistical confidence interval.

## Interpretive limits

The v10 pair selection uses a known later check-in and its setting; the analysis is restricted to that retrospective subset. Actual future sampling time, setting and continued activity are unknown. Treat interval band as the evaluation horizon, not an observed predictor available for all real-world future moments. There is no causal inference, proof of mechanism, validated uncertainty interval, calibrated forecasting or physiological measurement. The test set can be inspected repeatedly or change as new data arrive; this is not a sealed prospective holdout. Missingness, clock accuracy, selective logging and dependence can bias results. A better score is not a reason to alter someone’s life.

## Integration

The functional model page contains a separate learning panel. Select the same candidate relation and setting as the v10 investigation; run the explicit comparison. The panel displays coverage, method limits, score comparisons and example actual holdout probability vectors with source timestamps. Results are derived locally in memory and not persisted. The methods export is definition-only. No private data is added to the existing profile export or sent to a service.

A future phase should specify a prospective sampling plan and freeze a model and evaluation window before collecting new observations, assess calibration and uncertainty using appropriately clustered procedures, and establish generalization against simple baselines before offering any real-time prediction.
