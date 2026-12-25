# LeakLab 0.7 | What the checks can miss

The benchmark uses the same JavaScript that runs in the standalone app. All four tasks use seed 42. Train/test splits are stratified by label. The Digits subset shares records with the ten-class task.

| Task | Rows | Inputs | Training | Test correct | Accuracy | Balanced accuracy | Macro F1 |
|---|---:|---:|---:|---:|---:|---:|---:|
| Iris | 150 | 4 | 120 | 25/30 | 83.3% | 83.3% | 0.829 |
| Wine | 178 | 13 | 142 | 34/36 | 94.4% | 95.2% | 0.949 |
| Digits | 1,797 | 61 | 1,438 | 323/359 | 90.0% | 89.9% | 0.900 |
| Digits 3 vs 8 | 357 | 54 | 285 | 71/72 | 98.6% | 98.6% | 0.986 |

Constant columns are ignored. We fit nearest centroids for the multiclass tasks and logistic regression for 3 vs 8. A separate scikit-learn implementation reconstructed the training set from the held-out row indices, refit the preprocessing and models, and matched all 497 test predictions. That measures agreement between implementations. Accuracy is the share that matches the true label, shown separately above.

## Controlled tests

For each task we ran five conditions. The first used the original observations. The next three each added one artificial field. The last doubled the original rows.

1. **Unmodified inputs.** Petal length and width in Iris exceeded the 90% review threshold. In this lesson the prediction follows measurement. Both fields are legitimate. No other original input triggered the strong-signal rule.
2. **An exact answer copy.** All four copies matched the target cell for cell. The exact-copy rule detected them even where adding the feature left accuracy unchanged.
3. **A strong shortcut.** We encoded the target as a category and changed roughly 5% of labels. A deterministic shuffle with seed 711 selected the changed rows. The replacement was the next class in file order, wrapping at the end. All four injections triggered a strong-signal review.
4. **A weaker shortcut.** Changing roughly 20% of labels caused all four injected fields to fall below the threshold. They still contain information obtained after the outcome. Ask about timing even when no warning appears.
5. **Duplicated records.** Duplicating each row once created matches in 54/60, 57/71, 573/719 and 101/143 random test rows. Keeping matching inputs together reduced these to 0/60, 0/72, 0/718 and 0/142. The two splits can hold out different records.

For the three injected conditions the added field has the **Test removal** role. This requests a paired comparison without declaring when the field was collected. The benchmark counts only exact-copy and strong-signal flags. It verifies that removing the field restores the original row IDs and predictions. Results are exploratory. The four tasks are too few to establish reliability on arbitrary CSV files. No student learning gains or production performance were measured.

## Reproduce

From the source folder, use Python 3.12 with the dependencies in `requirements.txt` and Node 20 or later.

```sh
python benchmarks/run.py --verify
```

The script reads the bundled scikit-learn datasets locally. It compares every result with `benchmarks/results.json`, which contains data fingerprints, screen scores, paired accuracies, counts and overlap totals. Running without `--verify` regenerates the JSON. Run `python -m leaklab.build` after updating the results.

## Sources

- R. A. Fisher, [Iris](https://doi.org/10.24432/C56C76), UCI Machine Learning Repository, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). The offline example uses the [scikit-learn Iris version](https://scikit-learn.org/stable/modules/generated/sklearn.datasets.load_iris.html) with corrected measurements, renamed columns, centimetre units and text labels.
- [Wine](https://scikit-learn.org/stable/modules/generated/sklearn.datasets.load_wine.html) and [Digits](https://scikit-learn.org/stable/modules/generated/sklearn.datasets.load_digits.html) come from scikit-learn 1.8.0. The app embeds only aggregate results for these two datasets.
