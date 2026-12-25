"""Reproduce LeakLab benchmarks from scikit-learn's bundled data, without networking."""
import csv
import hashlib
import io
import json
from pathlib import Path
import subprocess
import sys

import numpy as np
from sklearn.preprocessing import StandardScaler
from sklearn.linear_model import LogisticRegression
from sklearn.neighbors import NearestCentroid
from sklearn.metrics import accuracy_score, balanced_accuracy_score, f1_score

import sklearn
from sklearn.datasets import load_digits, load_iris, load_wine

ROOT = Path(__file__).resolve().parents[1]


def generate(dataset, binary=False):
    stream = io.StringIO()
    writer = csv.writer(stream, lineterminator="\n")
    columns = [v.replace(" (cm)", "_cm").replace(" ", "_") for v in dataset.feature_names]
    writer.writerow([*columns, "species" if "sepal_length_cm" in columns else "label"])
    for row, y in zip(dataset.data, dataset.target):
        if binary and y not in (3, 8):
            continue
        writer.writerow([*map(float, row), dataset.target_names[y]])
    return stream.getvalue()


def reference(text, row):
    # Rebuild preprocessing and fit on the complement of LeakLab's holdout.
    raw = np.array(list(csv.reader(io.StringIO(text)))[1:])
    x, labels = raw[:, :-1].astype(float), raw[:, -1]
    expected = row.pop("holdout")
    test = np.array([i for i, _ in expected])
    assert len(np.unique(test)) == len(test)
    train = np.setdiff1d(np.arange(len(labels)), test)
    x = x[:, np.ptp(x[train], axis=0) > 0]
    z = StandardScaler().fit(x[train]).transform(x).clip(-8, 8)
    if row["classes"] == 2:
        model = LogisticRegression(C=1/(.01*len(train)), max_iter=1000, tol=1e-10)
    else:
        model = NearestCentroid()
    pred = model.fit(z[train], labels[train]).predict(z[test])
    y = labels[test]
    matches = int(np.sum(pred == [v for _, v in expected]))
    assert matches == len(test), (matches, len(test))
    assert np.isclose(accuracy_score(y, pred), row["accuracy"])
    assert np.isclose(balanced_accuracy_score(y, pred), row["balanced_accuracy"])
    assert np.isclose(f1_score(y, pred, average="macro"), row["macro_f1"])
    row["reference_matches"] = matches


def main():
    result = {"sklearn": sklearn.__version__, "seed": 42, "datasets": {}}
    for name, loader in [("Iris",load_iris), ("Wine",load_wine), ("Digits",load_digits), ("Digits 3 vs 8",load_digits)]:
        text = generate(loader(),binary=name == "Digits 3 vs 8")
        raw = subprocess.check_output(["node","benchmarks/audit.js"], input=text.encode(), cwd=ROOT)
        r = json.loads(raw)
        reference(text, r)
        r["sha256"] = hashlib.sha256(text.encode()).hexdigest()
        result["datasets"][name] = r
        print(name, r["correct"], "/", r["test"], r["signals"], r["noise05"]["flag"],r["noise20"]["flag"], r["doubled"],flush=True)
        if name == "Iris":
            assert (ROOT/"examples/iris.csv").read_text(encoding="utf-8") == text
    path=ROOT/"benchmarks/results.json"
    output=json.dumps(result,indent=2)+"\n"
    if "--verify" in sys.argv:
        assert json.loads(path.read_text()) == result, "Benchmark differs from the saved release"
    else:
        path.write_text(output,encoding="utf-8")


if __name__ == "__main__":
    main()
