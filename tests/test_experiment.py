import csv
import json
import unittest

from leaklab.experiment import ROOT, FEATURES, evaluate, example, synthetic_students
from leaklab.report import render


class PlacementExperiment(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.data = example()
        cls.runs = cls.data["runs"]
        cls.truth = [s["placed"] for s in cls.data["students"]]

    def test_split(self):
        self.assertEqual(self.data["training"], 480)
        self.assertEqual(len(self.truth), 120)
        self.assertEqual(len({s["student_id"] for s in self.data["students"]}), 120)

    def test_exported_dataset_reproduces_results(self):
        with (ROOT / "examples/placements.csv").open(encoding="utf-8", newline="") as f:
            rows = list(csv.DictReader(f))
        self.assertEqual(evaluate(rows)["runs"], self.runs)

    def test_all_models_and_metrics(self):
        self.assertEqual(len(self.runs), 16)
        for mask, run in enumerate(self.runs):
            self.assertEqual(run["features"], [f for i, f in enumerate(FEATURES) if mask & (1<<i)])
            pred = run["predictions"]
            self.assertEqual(len(pred), len(self.truth))
            correct = sum(a == b for a,b in zip(pred, self.truth))
            hits = sum(a*b for a,b in zip(pred, self.truth))
            self.assertAlmostEqual(run["accuracy"], correct/len(pred))
            self.assertAlmostEqual(run["f1"], 2*hits/(sum(pred)+sum(self.truth)))

    def test_reference_counts(self):
        self.assertAlmostEqual(self.runs[15]["accuracy"], 117/120)
        self.assertAlmostEqual(self.runs[7]["accuracy"], 93/120)

    def test_no_indirect_use_of_email(self):
        rows = list(synthetic_students())
        for s in rows:
            s["onboarding_email"] = 1 - s["onboarding_email"]
        self.assertEqual(evaluate(rows)["runs"][:8], self.runs[:8])

    def test_report_matches_example(self):
        html = render(self.data)
        payload = html.split('id="data">')[1].split('</script>')[0]
        self.assertEqual(json.loads(payload), self.data)
        self.assertEqual(html, (ROOT / "LeakLab.html").read_text(encoding="utf-8"))


if __name__ == "__main__":
    unittest.main()
