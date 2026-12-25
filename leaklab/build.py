"""Assemble the offline data intake tool. No Node build or server required."""
from pathlib import Path
import json

ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / "leaklab" / "intake"


def page():
    fixture = {
        "csv": (ROOT / "examples" / "placements.csv").read_text(encoding="utf-8"),
        "iris": (ROOT / "examples" / "iris.csv").read_text(encoding="utf-8"),
        "bench": json.loads((ROOT / "benchmarks" / "results.json").read_text(encoding="utf-8")),
        "tickets": (ROOT / "examples" / "support.csv").read_text(encoding="utf-8"),
        "groups": (ROOT / "examples" / "repeat-students.csv").read_text(encoding="utf-8"),
        "demo": (ROOT / "LeakLab.html").read_text(encoding="utf-8"),
    }
    template = (SOURCE / "index.html").read_text(encoding="utf-8")
    for name in ("analysis", "lab", "reality", "mentor", "ui", "lesson", "explore", "paper"):
        template = template.replace("/*__" + name.upper() + "__*/",
                                    (SOURCE / (name + ".js")).read_text(encoding="utf-8"))
    template = template.replace("/*__PRINT__*/", (SOURCE / "print.css").read_text(encoding="utf-8"))
    template = template.replace("/*__WORKSPACE__*/", (SOURCE / "workspace.css").read_text(encoding="utf-8"))
    return template.replace("__FIXTURE__", json.dumps(fixture).replace("<", "\\u003c"))


if __name__ == "__main__":
    html = page()
    (ROOT / "LeakLab-Check.html").write_text(html, encoding="utf-8")
    (ROOT / "public").mkdir(exist_ok=True)
    (ROOT / "public" / "index.html").write_text(html, encoding="utf-8")
