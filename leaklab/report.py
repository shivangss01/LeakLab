"""Package the computed predictions in a local, self-contained teaching report."""
import json
from pathlib import Path

from .experiment import ROOT, evaluate, export_fixture, synthetic_students


def render(results):
    template = Path(__file__).with_name("report.html").read_text(encoding="utf-8")
    data = json.dumps(results, separators=(",", ":"), allow_nan=False).replace("<", "\\u003c")
    return template.replace("__EXPERIMENT_DATA__", data)


def build():
    rows = list(synthetic_students())
    export_fixture(rows, ROOT / "examples" / "placements.csv")
    results = evaluate(rows)
    (ROOT / "LeakLab.html").write_text(render(results), encoding="utf-8")
    print(f"Saved LeakLab.html. All features {results['runs'][15]['accuracy']:.1%}, "
          f"pre-interview only {results['runs'][7]['accuracy']:.1%}.")


if __name__ == "__main__":
    build()
