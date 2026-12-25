"""Optional local server. Uploaded data stays in the browser."""
from functools import lru_cache

from fastapi import FastAPI, Query
from fastapi.responses import HTMLResponse

from .build import page
from .experiment import SEED, example
from .report import render

app = FastAPI(title="LeakLab • dataset check", version="0.7.0")
cached_example = lru_cache(maxsize=8)(example)


@app.get("/api/example")
def get_example(seed: int = Query(default=SEED, ge=0, le=999999)):
    """Train on a synthetic cohort. Repeated seeds reuse the same result."""
    return cached_example(seed)


@app.get("/", response_class=HTMLResponse, include_in_schema=False)
def dataset_check():
    return page()


@app.get("/demo", response_class=HTMLResponse, include_in_schema=False)
def show_example(seed: int = Query(default=SEED, ge=0, le=999999)):
    return render(cached_example(seed))
