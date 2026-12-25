# ForgeHacks development record

## Before the event • 17 December 2026

The pre-event starter contains a synthetic campus placement fixture, a Python reference experiment, a standalone interactive report showing saved predictions, a local API for the fixture, a CSV export and regression tests. The email field is known to leak information by construction. Its timing label is part of the lesson. The starter does not discover leaks automatically.

The [official overview](https://forgehacks-december-2026.devpost.com/#requirements) lists the build window from 20 December 2026 at 10:30 pm IST to 27 December 2026 at 10:30 pm IST. The [rules](https://forgehacks-december-2026.devpost.com/rules) require substantial work during the event. Disclose pre-existing work and describe the new implementation in the submission.

## During the event • 21 December 2026

The first milestone adds local file selection and drag and drop, a CSV parser, preview and schema profiling, target and timing controls, editable column roles, class balance, validation, duplicate counts, a five-fold single-column screen for binary classification, role revision and JSON report export. The standalone check embeds the original teaching demo. The FastAPI root now serves the intake page and the original demonstration remains available at /demo.

The six original tests cover the teaching example. Ten new tests cover the browser analysis logic. The single-column scores are exploratory. The proposed independent final evaluation and group-aware split are still outstanding.

## During the event • 22 December 2026

Version 0.3 adds an independent browser-side implementation of train/test splitting, group and input constraints, overlap evidence, local training and evaluation on uploaded binary classification data, and paired model comparisons. The training-only feature screen uses the selected training set. Grouped splits skip row-based screening. This release includes a second synthetic demonstration, matching row numbers, individual changed predictions, and report exports.

The test suite now includes 13 new split and model tests, plus an independent scikit-learn prediction check on the two synthetic examples. The split remains exploratory. Future-user testing and independent real-world validation remain open.

## Guided learning milestone • 22 December 2026

Version 0.4 adds an optional prediction exercise, personalised column advice, timing and overlap guidance, reversible feature tests and exact per-row contribution charts for both logistic fits. All inference is local. The advice uses explicit rules grounded in the audit. The timing description is supplied by the student. No third-party language model is used. Individual predictions and attribution vectors stay out of the report.

Validation now includes 34 JavaScript tests, six Python tests, a browser smoke test at three sizes and an independent scikit-learn cross-check on 336 synthetic predictions. These tests measure reproducibility and interface behaviour. Learning gains have not been measured in a user study.

## Core feature milestone • 22 December 2026

Version 0.5 adds fixed-model what-if experiments, performance comparisons by group, class-level precision, recall and F1, a confusion matrix and support for 3–30 classes alongside the original two-class workflow. The new support-ticket lesson demonstrates information that only becomes available after routing. A deliberately noisier chat channel shows why an overall accuracy score may hide differences between groups. These are synthetic results.

The release includes 44 JavaScript tests, six Python tests, two offline browser workflows at three widths and a scikit-learn comparison covering 636 predictions on three synthetic datasets. The next scheduled milestone on 23 December is benchmarking on real datasets. UI refinement and PDF reporting are planned for 24 December.

## Benchmark and report milestone • 24 December 2026

Version 0.6 adds a real Iris lesson, a benchmark viewer, a dedicated report preview, PDF printing and separate JSON export. The benchmark covers three public datasets and one overlapping subset. Independent scikit-learn fits matched 497 predictions. Artificial answer copies and near-copies passed the corresponding detection checks. Four weaker shortcuts were missed, and two legitimate measurements prompted review. See [methods, limits and credits](BENCHMARKS.md).

The release includes a static hosting copy, two example PDFs and regression tests for the viewer. Public hosting, recording the demo and Devpost submission remain separate steps.

## Release checks • 25 December 2026

Version 0.7 adds a responsive audit workspace, target distribution chart, easier access to audit controls and a return to the prediction setup. The example download now appears only when the matching example is selected. The static release is checked against the standalone build. Browser coverage includes drag and drop, report previews, exports, model changes and layouts down to 320 pixels wide.

## Roadmap • AI + Education

The main project will help a student audit an unfamiliar classification dataset and explain which inputs would be valid at prediction time. Steps 1–5 are implemented for classification with 2–30 outcomes. Synthetic tests cover the core cases. Step 6 now includes public datasets and controlled checks. Submission materials remain open.

| Day | Work | Demonstrable result |
|---|---|---|
| 1 | Local CSV intake and schema checks | A student sets the target, prediction time, identifiers and optional groups. Missing or invalid fields produce a clear message. |
| 2 | Data splitting and duplicate inspection | Identify repeated records across splits and display overlaps. Exclude identifiers from model inputs. |
| 3 | Candidate leakage detection | Estimate single-feature predictive power inside training folds. Ask about field timing and distinguish suspicion from confirmed future information. |
| 4 | Controlled re-evaluation | Rerun paired feature sets on identical rows. Separately label group-split changes that alter which rows are held out. |
| 5 | Teaching flow | Show supporting rows, let the student predict the effect of a fix, then reveal measured outcomes and explain the difference. |
| 6 | Validation | Test a clean dataset, a strong legitimate predictor, a deliberate future feature and repeated records. Record false alarms as well as detections. |
| 7 | Submission | Document results, disclose this starter, share source and record a public demo under three minutes. |

For a meaningful demonstration, include a case where a strong feature is actually available on time. A student should be able to keep that feature and explain why. Never auto-delete a column based solely on high correlation.
