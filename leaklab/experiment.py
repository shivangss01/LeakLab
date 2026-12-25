"""A reproducible teaching fixture. Feature timing is known by construction."""
import csv
from pathlib import Path
from random import Random

import numpy as np
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import accuracy_score, f1_score
from sklearn.model_selection import train_test_split
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import StandardScaler

SEED = 42
FEATURES = ("cgpa", "mock_interview", "project_count", "onboarding_email")
COLUMNS = ("student_id", *FEATURES, "placed")
N = 600
ROOT = Path(__file__).resolve().parents[1]


def synthetic_students(seed=SEED):
    """Fictional placement cohort. The email is generated AFTER the label."""
    rng = Random(seed)
    for i in range(N):
        cgpa = round(min(10, max(4, rng.gauss(7.3, 1.05))), 2)
        mock = round(min(100, max(0, rng.gauss(65, 16))))
        projects = rng.randrange(6)
        skill = 0.85 * (cgpa - 7.3) + 0.064 * (mock - 65) + 0.29 * (projects - 2.5)
        placed = int(skill + rng.gauss(0, 1.5) > 0)
        # Some successful applicants miss the email, some others get it by mistake.
        email = int(rng.random() < (0.96 if placed else 0.035))
        yield dict(zip(COLUMNS, (f"S{i+1:03}", cgpa, mock, projects, email, placed)))


def evaluate(rows, seed=SEED):
    """Score all 16 configurations once, always pairing the same test cases."""
    x = np.asarray([[row[f] for f in FEATURES] for row in rows], dtype=float)
    y = np.asarray([int(row["placed"]) for row in rows])
    train, test = train_test_split(np.arange(len(rows)), test_size=0.2, stratify=y,
                                   random_state=seed)
    runs = []
    for mask in range(1 << len(FEATURES)):
        selected = [i for i in range(len(FEATURES)) if mask & (1 << i)]
        if selected:
            model = make_pipeline(StandardScaler(), LogisticRegression(max_iter=1000))
            model.fit(x[train][:, selected], y[train])
            pred = model.predict(x[test][:, selected])
        else:
            # With nothing to learn from, predict the majority training class.
            pred = np.full(len(test), np.bincount(y[train]).argmax())
        runs.append({
            "features": [FEATURES[i] for i in selected],
            "accuracy": float(accuracy_score(y[test], pred)),
            "f1": float(f1_score(y[test], pred, zero_division=0)),
            "predictions": pred.tolist(),
        })
    return {
        "seed": seed, "training": len(train), "features": list(FEATURES),
        "students": [rows[int(i)] for i in test], "runs": runs,
    }


def example(seed=SEED):
    return evaluate(list(synthetic_students(seed)), seed)


def export_fixture(rows, destination):
    with Path(destination).open("w", encoding="utf-8", newline="") as stream:
        writer = csv.DictWriter(stream, fieldnames=COLUMNS)
        writer.writeheader()
        writer.writerows(rows)
