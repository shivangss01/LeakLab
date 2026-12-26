# LeakLab

**An interactive data leakage lab for students** · ForgeHacks · AI + Education · v0.7

**[Try LeakLab in your browser](https://leaklab-shivang-demo.shimmeringbuffalo16.chatgpt.site/lab)** · [Watch the narrated demo (1:59)](https://vimeo.com/1258029361) · [View the ForgeHacks submission](https://devpost.com/software/leaklab)

[Demo with chapters and transcript](https://leaklab-shivang-demo.shimmeringbuffalo16.chatgpt.site) · [Backup video on Google Drive](https://drive.google.com/file/d/11kQVccbpevTbZOAHaZp0rZQT0IkbKLZT/view?usp=drive_link)

Can an onboarding email help predict a job offer before the interview? In the placement example, that one field gives the model a clue from the future. LeakLab trains twice in your browser and compares the predictions on the same 120 students.

| Synthetic placement example | Correct | Accuracy |
|---|---:|---:|
| Including onboarding email | 115 / 120 | 95.8% |
| Using only pre-interview information | 97 / 120 | 80.8% |

Choose **Run audit** and open **Explain a row** to see where the prediction changed. You can also try an experiment on one input, inspect errors by group or upload your own classification CSV. The mentor uses explicit rules and measured contributions. You decide when each field was available.

[Read the benchmark](docs/LeakLab-benchmarks.pdf) · [See a sample report](docs/LeakLab-audit.pdf) · [Check methods and limitations](docs/BENCHMARKS.md) · [View the development record](docs/FORGEHACKS.md)

## Run locally

**Choose Code → Download ZIP, extract it and double-click LeakLab-Check.html.** Use a modern browser. No Python installation, internet access, login or API key is needed to check your data.

## Try a real dataset and save a report

1. Choose **Iris flowers**, then **Run audit**. The app flags two petal measurements because each predicts the species unusually well. In this lesson you measure the flower first, so both inputs are available in time. Keep them.
2. Click **PDF report** to preview the audit. Choose **Print / Save PDF** and select **Save as PDF** in your browser. Turn off browser headers and footers to keep local file paths off the page. The layout is designed for A4. Long field names or descriptions can add pages. Use **Back to lab** to keep exploring.
3. Use **Group check** before opening the report if you want the latest group comparison included. The PDF summarises up to four priority fields. The JSON download provides the complete column list. Both formats include column names and your timing description. Check those before sharing.
4. Open **Benchmarks** for the saved results on three datasets and one subset. These results are independent of the current upload. See [benchmark methods and attribution](docs/BENCHMARKS.md) to reproduce them.

## Start with the support-ticket example

1. Choose **Support tickets** and **Run audit**. You want to route each ticket to Billing, Access or Connectivity when it arrives. The resolving team is only known later. The first model includes that clue and gets 139 of 150 tickets right. Removing it drops the score to 110 of 150.
2. Under **LeakLab Mentor**, open **Group check** with `channel` selected. The revised model gets 25 of 49 chat tickets and 43 of 46 portal tickets right. The channel stays out of training. The example deliberately adds more noise to chat records. The gap is a prompt to check data quality and class mix. It cannot establish discrimination.
3. Select **What if?**, row 387 and **After removal**. Change `failed_logins` from 0 to 5 and click **Try value**. The predicted queue changes from Connectivity to Access. The simulator changes a single input for this prediction only. It leaves the underlying data, fitted model and audit results intact.
4. **Class errors** shows where the model sends each type of ticket. Read across the confusion matrix for each actual class. Recall measures the share of that class found correctly. Precision measures the share of predictions for that class that are right. F1 combines these two rates. Undefined rates appear as a dash.

For your own data, choose a comparison field with 2–20 distinct values. Set its role to **Ignore** before training if you want it excluded from the model. **Group check** hides groups with fewer than five test records and calculates the highest to lowest accuracy gap only when at least two groups remain. Even visible groups can be small. This display threshold does not guarantee anonymity.

## A 60-second placement lesson

1. In the placement example, guess whether accuracy will fall when the onboarding email is removed. Choose **Run audit** and read the feedback.
2. In **LeakLab Mentor**, open **Column advice**. An onboarding email is available after the offer decision. Even if it improves the score, a model used before interviews cannot read it.
3. Select **Explain a row**. The first changed example is row 211. The outcome was no offer. The model with the email assigns 13.0% to an offer. Choose **After removal** to see the new estimate of 73.5%. That prediction is wrong for this row. A realistic test can expose errors that the shortcut used to hide.
4. Expand **How the model adds these up**. The bars show each field's contribution to the selected fit, using the same scale across both fits for that row. Use the row list to inspect other test cases. A positive contribution raises the score for the displayed class. A negative one lowers it.
5. Pick another column and try **Test removing this column**. The audit marks it for a comparison and reruns. Use **Restore as input and rerun** if appropriate. A change in accuracy by itself cannot prove a timing problem.

## What powers the mentor

The classifier is trained in your browser. The local mentor chooses explanations from explicit rules using the fitted models, your timing decisions, checks for duplicates, class balance and overlap. No external language model or API is involved. The prediction time is descriptive. You must verify it against the source records. Set roles yourself for new CSV files.

For a binary fit the reference score is the mean training logit. A feature's contribution equals its weighted encoded value minus its average weighted training value. Numeric missingness indicators and one-hot categories are combined back into their source fields. A test value that cannot be parsed in a training-defined numeric field receives the neutral standardized value and the missingness indicator when one exists. Unseen categories have zero one-hot weights before centering.

The reference plus all contributions equals the fitted logit. Converting that sum with the logistic function yields the displayed estimate. For 0/1 labels the display focuses on 1. Otherwise it uses the second distinct label in file order. Contributions show how the model arrived at a score. They do not measure real-world causality. The explanation compares two separately fitted models. Do not interpret the difference between their probabilities as the effect of a single field.

For three or more labels, the chart compares the original winning class with the new winner or, when unchanged, the original runner-up. Both charts keep this pair fixed. The starting margin plus all input contributions equals the difference in class scores. The percentages are relative scores across all classes calculated with softmax. They are uncalibrated.

Model explanations require a feasible split. Unsupported or infeasible splits retain column guidance and diagnostic messages. Row values and individual contribution vectors stay in the browser tab. The JSON download contains per-class metrics and counts in the order labels first appear, aggregate mean absolute contributions for binary fits, advice, column names, your timing text and a small set of matching row numbers. If you open Group check, the report also records the last comparison field, counts of displayed and suppressed groups, and the gap. Group names, scenario edits and fitted weights are omitted. Review it before sharing.

## First run

1. Open **LeakLab-Check.html** and select **Run audit**. Predictions are needed before interviews. The email arrives afterwards, so the example marks it **Too late**.
2. Inspect the two accuracy cards and expand **Inspect changed predictions**. In the synthetic placement experiment, the model gets 115 of 120 predictions right with the email and 97 without it. Both models use the same training and test records. The change is 15 percentage points.
3. Click **Repeated students** and then **Run audit**. A synthetic second dataset contains 240 rows for 80 learners. The reference split places 45 of 48 test records alongside training data from the same learner. The selected group split reduces that to zero. Open the row numbers to inspect the matches. The two split methods can test different people. Model metrics always use only the selected split.
4. Click **Upload CSV**. Preview the first 10 rows, select your target, describe the prediction time and check each column's role. **Group** keeps a person or organisation on one side of the split. **ID** only excludes a field. Use **Too late** for fields known to be unavailable, or **Test removal** for any suspected input. Those fields are used only in the before model. **Ignore** excludes a column from both fits.
5. Run the audit. If any test inputs match training records, review the example pairs. Try **Keep identical inputs together** when appropriate. Identical values can be legitimate, especially when the inputs have few distinct values.
6. **JSON** downloads JSON with column names, settings, aggregate metrics and up to five matching row-number pairs per check. Row numbers count from the first data row. It omits individual cell values, predictions and target labels. Review your field names, row references and description before sharing.

The **Placement demo** button opens the historical pre-event teaching fixture. Its Python reference uses a different random split and regularisation setting. The scores in that separate demo (97.5% and 77.5%) should only be compared with one another.

## Evaluation method

- Split the data before fitting. The reference shuffles rows within each label with seed 42 and reserves about 20% per label. The optional constrained split links equal group keys and/or all identical retained inputs transitively. A deterministic search evaluates prefixes of up to 40 shuffled component orders, favouring similar class proportions and test sizes. This approximation can miss a feasible split. When the selected split fails, model scores are withheld and no random fallback is used.
- Overlap counts refer to test rows with at least one training match. Entire-row equality includes the target and ID. Retained-input equality uses all inputs together after removals. Keys are trimmed literal strings. Fuzzy matches, numerical equivalence of different spellings and chronological splitting are outside this release.
- For two labels and at least two training rows plus one test row per class, train local binary logistic regression. Numeric fields are standardised on training rows, clipped to plus or minus eight standard deviations and given a separate missingness indicator when needed. Categorical values are one-hot encoded with a training-only vocabulary. Unknown values use zero indicators. The optimiser performs 100 accelerated gradient steps with an L2 penalty coefficient of 0.01 and an unpenalised intercept. Convergence on arbitrary uploads is not guaranteed.
- For 3–30 labels, apply the same minimum class counts and preprocessing. The model averages training vectors for each class and chooses the nearest class average by Euclidean distance. Each class score is the input dot product with its centroid minus half the squared centroid length. Ties go to the first class in file order.
- Accuracy is the fraction correct. Balanced accuracy averages recall across classes. Macro F1 averages their F1 scores. With one or more fields marked for removal, fit two models from scratch. Both fits use the same training and test rows. The before score minus the after score is reported in percentage points. Without removals, fit only one model.
- The test set is exploratory. Repeatedly adjusting roles after inspecting scores can bias later estimates. Confirm the result on fresh data. A change in accuracy alone cannot establish leakage.

## What the checks mean

- CSV import accepts UTF-8 comma-separated text with a header. The limits are 5 MiB, 20,000 data rows, 100 columns, 500,000 cells including headers and 8,192 characters per value. Empty lines are skipped. Surrounding whitespace is trimmed. Blank cells count as missing. Text such as NA is literal.
- Choose a classification label with 2–30 distinct nonblank values. Only **Input** fields enter the proposed feature list. ID suggestions are heuristics, including ID-like names and unique text fields. Review them before running.
- Each input, future or removal candidate gets a separate screening score when training has at least five examples of each class and no grouping or matching constraint. The single-column screen uses only training rows. Field types and whole-file warnings are also shown for inspection. The same seeded stratified five folds are used for every column. For two classes each model learns a numeric threshold or a per-category majority rule from the other four folds using equal class weight. For more classes the screen chooses the nearest numeric class mean or the highest relative category frequency within a class. Blanks are a separate bucket. Unknown categories use the first class. Balanced accuracy is the mean recall over all classes.
- Scores at or above 90% invite review. Availability in time requires human confirmation. The score can miss leakage involving combinations of fields. Exact matches use trimmed text. Repeated rows are counted beyond the first occurrence, both across all columns and across proposed inputs alone. Repeated rows may inflate scores.
- Feature availability requires human judgement. The timing description is recorded for reference.
- CSV analysis runs locally in the browser. The optional FastAPI server provides the same page and the synthetic demonstration only.

## Development

Edit the template and scripts in `leaklab/intake/`. Run `python -m leaklab.build` to assemble the standalone file. With Node 20+ run `node --test tests/intake.test.js tests/reality.test.js tests/mentor.test.js tests/lab.test.js` for 44 JavaScript tests. After installing the Python dependencies, run `python tests/crosscheck.py` to independently compare 636 synthetic test predictions with scikit-learn. Python setup and reference tests are below.

Optional browser testing uses Playwright. Use `python tests/release_browser.py` to exercise the static version at 1440, 1024, 768, 390 and 320 pixel widths, including file drops, example downloads and the placement demo. Install it in your development environment with `python -m pip install playwright` and `python -m playwright install chromium`. Run `python tests/browser_smoke.py` and `python tests/lab_browser.py` to exercise the offline page at 1366, 390 and 320 pixel widths. For an existing Chrome executable, set CHROMIUM_PATH to its full path. The PDF checks in `python tests/reports_browser.py` additionally require `python -m pip install pymupdf`. Set REPORT_DIR to keep the rendered PDFs. Use `python benchmarks/run.py --verify` for the separate 497-prediction comparison on real datasets.

## How the original placement demo works

Can a model use onboarding email records to predict job offers before interviews begin?

This starter is a teaching experiment on 600 fictional applicants. It runs entirely on your computer. No data leaves the app. You need no API key.

### Try the demo in a minute

1. Extract the archive. Open **LeakLab.html** in Chrome, Edge or Firefox. There is no installation for this version.
2. Keep CGPA, mock interview and projects on. Turn **Onboarding email** off. Notice how the score and the coloured squares change.
3. Expand **Inspect predictions**. Each shaded row switched prediction when email was removed. Use **Export CSV** to check the results yourself.
4. Turn off all four fields. Can the model still score above 50%? Check the class counts in the training data. **Reset** restores the full model.

### Reading the experiment

The question is what we can predict *before* interviews. The generator draws an offer outcome using academic, practice and portfolio information plus random variation. It then assigns a fictional email flag to about 96% of placed applicants and 3.5% of others. The flag is unavailable at prediction time. Including this signal is an example of target leakage.

One fixed, stratified split puts 480 rows in training and 120 in testing. Each nonempty feature set gets its own training-only scaler and logistic regression fit. Student ID never enters the fit. A majority-class rule covers the empty set. The offline page includes all 16 sets of test predictions so switching inputs is instant.

| Seed 42 | Correct on test | Accuracy | F1 for placed |
|---|---:|---:|---:|
| All four inputs | 117/120 | 97.5% | 0.975 |
| Three pre-interview inputs | 93/120 | 77.5% | 0.765 |

The email changes 26 predictions, with a net gain of 24 correct. The 20 percentage point gap is an observation on a deliberately constructed dataset. A large gap by itself cannot establish leakage. You need evidence about when a feature was available. These scores have no bearing on any real applicant or college. Comparing many configurations on the same test set makes it exploratory. For a deployment estimate, reserve an untouched final set.

## Reproduce in Windows PowerShell

For development, install 64-bit Python 3.12. Open PowerShell in the extracted folder containing this README. The first installation needs internet for dependencies.

```powershell
py -3.12 -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
.\.venv\Scripts\python.exe -m leaklab.report
.\.venv\Scripts\python.exe -m leaklab.build
.\.venv\Scripts\python.exe -m unittest discover -s tests -v
.\.venv\Scripts\python.exe -m uvicorn leaklab.api:app --host 127.0.0.1 --port 8000
```

Open [the dataset check](http://127.0.0.1:8000/) or [try another placement cohort](http://127.0.0.1:8000/demo?seed=73). The local API provides [JSON predictions](http://127.0.0.1:8000/api/example) and [interactive documentation](http://127.0.0.1:8000/docs). Use Ctrl+C to stop. On macOS or Linux, create the environment with `python3.12 -m venv .venv` and use `.venv/bin/python` for each subsequent command.

## Static hosting

The complete app is in `LeakLab-Check.html`. The build also writes a copy to `public/index.html`. The generated page has no server or runtime dependency. The FastAPI endpoints are optional.

## Project map

- `leaklab/intake/paper.js` and `print.css` render audit and benchmark reports. The prebuilt PDF examples are in `docs/`.

- `leaklab/intake/lab.js` implements multiclass fitting, scenarios, group checks and per-class metrics. `explore.js` presents these tools.
- `examples/generate_support.py` rebuilds the 750 synthetic tickets in `examples/support.csv` with seed 108. `examples/repeat-students.csv` contains the group split example.
- `leaklab/intake/mentor.js` computes guidance and translates fitted scores into row explanations.
- `leaklab/intake/lesson.js` presents the mentor controls, prediction feedback and signed contribution chart.

- `leaklab/intake/reality.js` handles splitting, overlap, train-only encoding and paired fits.
- `leaklab/intake/analysis.js` parses CSVs and performs single-column screening.
- `leaklab/intake/index.html` and `ui.js` define the audit interface.
- `leaklab/build.py` assembles the offline app and embeds all four examples and the benchmark results.

- `examples/placements.csv` contains all 600 synthetic rows. In the email and placement columns, 0 means no and 1 means yes.
- `leaklab/experiment.py` builds the cohort, fixes the split and fits the models.
- `leaklab/report.html` is the interface template. Edit this file when developing the report.
- `leaklab/report.py` regenerates both the CSV and the standalone HTML. It overwrites these two generated files.
- `leaklab/api.py` serves the same experiment locally and accepts integer seeds from 0 to 999999.
- `tests/test_experiment.py` checks the split, all metrics, CSV, report and exclusion of the email feature.
- `docs/FORGEHACKS.md` distinguishes the pre-event starter from work completed during the event.

